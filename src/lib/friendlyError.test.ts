import { describe, expect, it } from 'vitest'
import { friendlyErrorMessage, validateReportDraft } from './friendlyError'

const fallback = 'Fallback text.'

function dbError(code: string, message: string) {
  return Object.assign(new Error(message), { code })
}

describe('friendlyErrorMessage', () => {
  it('hides row-level security errors', () => {
    const message = friendlyErrorMessage(
      dbError('42501', 'new row violates row-level security policy for table "correction_reports"'),
      fallback,
    )
    expect(message).toBe('You do not have permission to do this. Sign in again and retry.')
    expect(message).not.toMatch(/row-level/)
  })

  it('maps check-constraint names to the limit they enforce', () => {
    expect(friendlyErrorMessage(
      dbError('23514', 'new row for relation "correction_reports" violates check constraint "correction_message_length"'),
      fallback,
    )).toBe('Describe what you observed in 3 to 1,000 characters.')
    expect(friendlyErrorMessage(
      dbError('23514', 'new row for relation "correction_reports" violates check constraint "report_source_url_length"'),
      fallback,
    )).toMatch(/under 2,000 characters/)
  })

  it('keeps the plain messages our own SQL functions raise', () => {
    const rateLimit = 'You have sent 10 reports in the last hour. Please try again later.'
    expect(friendlyErrorMessage(dbError('54000', rateLimit), fallback)).toBe(rateLimit)
    const verified = 'This feature is already Verified. Mark the report Verified with your own check, or reject it.'
    expect(friendlyErrorMessage(dbError('23514', verified), fallback)).toBe(verified)
    expect(friendlyErrorMessage(dbError('42501', 'Reviewer access required'), fallback))
      .toBe('Only reviewers can do this. Sign in with a reviewer account.')
  })

  it('uses the fallback for other technical errors', () => {
    expect(friendlyErrorMessage(dbError('22023', 'Unsupported review decision'), fallback)).toBe(fallback)
    expect(friendlyErrorMessage(dbError('42883', 'function public.nope() does not exist'), fallback)).toBe(fallback)
    expect(friendlyErrorMessage('not an error', fallback)).toBe(fallback)
    expect(friendlyErrorMessage(null, fallback)).toBe(fallback)
  })

  it('explains network failures', () => {
    expect(friendlyErrorMessage(new TypeError('Failed to fetch'), fallback)).toMatch(/Check your connection/)
  })

  it('maps auth error codes', () => {
    const authError = Object.assign(new Error('Invalid login credentials'), {
      name: 'AuthApiError',
      code: 'invalid_credentials',
      status: 400,
    })
    expect(friendlyErrorMessage(authError, fallback)).toMatch(/do not match an account/)
    const unknownAuth = Object.assign(new Error('Some internal auth detail'), { name: 'AuthApiError', status: 500 })
    expect(friendlyErrorMessage(unknownAuth, fallback)).toBe(fallback)
  })
})

describe('validateReportDraft', () => {
  const valid = { suggestedValue: 'no', message: 'Step at the door', sourceDescription: '', sourceUrl: '' }

  it('accepts a complete report', () => {
    expect(validateReportDraft(valid)).toBeNull()
  })

  it('requires a choice of value instead of defaulting to Available', () => {
    expect(validateReportDraft({ ...valid, suggestedValue: '' })).toEqual({ field: 'value', message: 'Choose what you observed.' })
  })

  it('says so when the message is blank or only spaces', () => {
    expect(validateReportDraft({ ...valid, message: '' })?.message).toBe('Describe what you observed.')
    expect(validateReportDraft({ ...valid, message: '    ' })?.message).toBe('Describe what you observed.')
  })

  it('mirrors the database length limits', () => {
    expect(validateReportDraft({ ...valid, message: ' ab ' })?.field).toBe('message')
    expect(validateReportDraft({ ...valid, message: 'abc' })).toBeNull()
    expect(validateReportDraft({ ...valid, message: 'a'.repeat(1000) })).toBeNull()
    expect(validateReportDraft({ ...valid, message: 'a'.repeat(1001) })?.field).toBe('message')
    expect(validateReportDraft({ ...valid, sourceDescription: 'a'.repeat(241) })?.field).toBe('source')
    expect(validateReportDraft({ ...valid, sourceUrl: `https://${'a'.repeat(2000)}` })?.field).toBe('sourceUrl')
  })

  it('requires web links', () => {
    expect(validateReportDraft({ ...valid, sourceUrl: 'ftp://example.org' })?.field).toBe('sourceUrl')
    expect(validateReportDraft({ ...valid, sourceUrl: 'https://example.org/door' })).toBeNull()
  })
})
