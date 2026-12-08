// Turns errors from Supabase (database, auth or network) into plain sentences.
// Raw messages such as "new row violates row-level security policy" or a
// check-constraint name mean nothing to a visitor, so they never reach the page.

export const reportLimits = {
  messageMin: 3,
  messageMax: 1000,
  sourceDescriptionMax: 240,
  sourceUrlMax: 2000,
} as const

type ErrorShape = { code?: unknown; message?: unknown; name?: unknown; status?: unknown }

// Check constraints from supabase/migrations, by name.
const constraintMessages: Record<string, string> = {
  correction_message_length: `Describe what you observed in ${reportLimits.messageMin} to 1,000 characters.`,
  report_source_description_length: 'Keep "How you know" under 240 characters.',
  report_source_url_length: 'That link is too long. Use a link under 2,000 characters.',
  report_source_url_is_web_url: 'Enter a full link starting with https:// or http://.',
  report_verification_note_length: 'Keep the verification note under 1,000 characters.',
  report_verification_url_is_web_url: 'The verification link must start with http:// or https://.',
}

// Messages our own SQL functions raise. They are written for people already;
// anything else from the database is treated as technical.
const plainDatabaseMessages: Record<string, string> = {
  'Reviewer access required': 'Only reviewers can do this. Sign in with a reviewer account.',
  'Report not found': 'This report no longer exists. Refresh the inbox.',
  'This entrance feature does not exist': 'This entrance feature no longer exists. Reload the page and try again.',
}
const plainDatabasePrefixes = [
  'You have sent 10 reports in the last hour',
  'A newer review of this feature has already replaced this report',
  'This report has already been reviewed',
  'Keep the verification note under',
  'The verification link must start with',
  'Add your own verification note',
  'This feature is already Verified',
]

const authMessages: Record<string, string> = {
  invalid_credentials: 'That email and password do not match an account. Check them and try again.',
  email_not_confirmed: 'Confirm your email address first. Open the link we sent you, then sign in.',
  user_already_exists: 'An account with this email already exists. Sign in instead.',
  email_exists: 'An account with this email already exists. Sign in instead.',
  weak_password: 'Choose a stronger password: at least 8 characters, and not a common one.',
  email_address_invalid: 'Enter a valid email address.',
  validation_failed: 'Check the email address and password, then try again.',
  over_request_rate_limit: 'Too many attempts. Wait a minute, then try again.',
  over_email_send_rate_limit: 'Too many emails sent to this address. Wait a few minutes, then try again.',
  signup_disabled: 'New accounts are turned off at the moment.',
  session_expired: 'Your session has ended. Sign in again.',
  session_not_found: 'Your session has ended. Sign in again.',
  refresh_token_not_found: 'Your session has ended. Sign in again.',
}

const networkPattern = /failed to fetch|networkerror|network request failed|load failed|fetch failed/i

function asShape(error: unknown): ErrorShape {
  return typeof error === 'object' && error !== null ? (error as ErrorShape) : {}
}

export function friendlyErrorMessage(error: unknown, fallback: string): string {
  const { code, message, name, status } = asShape(error)
  const text = typeof message === 'string' ? message.trim() : ''
  const codeText = typeof code === 'string' ? code : ''

  if (networkPattern.test(text) || name === 'AuthRetryableFetchError') {
    return 'Could not reach EntryAtlas. Check your connection and try again.'
  }

  // Auth errors carry a stable code.
  if (codeText && authMessages[codeText]) return authMessages[codeText]
  if (name === 'AuthApiError' || name === 'AuthWeakPasswordError') {
    if (/invalid login credentials/i.test(text)) return authMessages.invalid_credentials
    if (/email not confirmed/i.test(text)) return authMessages.email_not_confirmed
    if (/already registered/i.test(text)) return authMessages.user_already_exists
    if (status === 429) return authMessages.over_request_rate_limit
    return fallback
  }

  if (plainDatabaseMessages[text]) return plainDatabaseMessages[text]
  if (plainDatabasePrefixes.some((prefix) => text.startsWith(prefix))) return text

  const constraint = Object.keys(constraintMessages).find((key) => text.includes(`"${key}"`))
  if (constraint) return constraintMessages[constraint]

  // Row-level security or missing grants: the session is gone or lacks access.
  if (codeText === '42501' || /row-level security|permission denied/i.test(text)) {
    return 'You do not have permission to do this. Sign in again and retry.'
  }
  if (codeText === 'PGRST301' || /jwt expired/i.test(text) || status === 401) {
    return 'Your session has ended. Sign in again.'
  }
  if (codeText === '54000') return 'Too many reports in a short time. Please try again later.'

  return fallback
}

export type ReportDraft = {
  suggestedValue: string
  message: string
  sourceDescription: string
  sourceUrl: string
}

export type ReportField = 'value' | 'message' | 'source' | 'sourceUrl'

// Mirrors the database checks on correction_reports, so the form says what is
// wrong before sending instead of showing a database error afterwards.
export function validateReportDraft(draft: ReportDraft): { field: ReportField; message: string } | null {
  if (!draft.suggestedValue) {
    return { field: 'value', message: 'Choose what you observed.' }
  }
  const message = draft.message.trim()
  if (!message) {
    return { field: 'message', message: 'Describe what you observed.' }
  }
  if (message.length < reportLimits.messageMin) {
    return { field: 'message', message: `Describe what you observed in at least ${reportLimits.messageMin} characters.` }
  }
  if (message.length > reportLimits.messageMax) {
    return { field: 'message', message: 'Keep the description under 1,000 characters.' }
  }
  if (draft.sourceDescription.trim().length > reportLimits.sourceDescriptionMax) {
    return { field: 'source', message: 'Keep "How you know" under 240 characters.' }
  }
  const url = draft.sourceUrl.trim()
  if (url && !/^https?:\/\//i.test(url)) {
    return { field: 'sourceUrl', message: 'Enter a full link starting with https:// or http://.' }
  }
  if (url.length > reportLimits.sourceUrlMax) {
    return { field: 'sourceUrl', message: 'That link is too long. Use a link under 2,000 characters.' }
  }
  return null
}
