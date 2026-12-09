import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AppearanceControls } from './components/AppearanceControls'
import {
  loadDisplayPreferences,
  resolveTheme,
  saveDisplayPreferences,
  systemPrefersDark,
  toggleThemeChoice,
  type Theme,
} from './lib/displayPreferences'
import { AuthPage, type AuthMode, type FormNotice } from './components/AuthPage'
import { EvidenceMark } from './components/EvidenceMark'
import { StatusLegend } from './components/StatusLegend'
import { FeatureReportForm, type FeatureReport } from './components/FeatureReportForm'
import { NeedsSelector, type AccessNeed } from './components/NeedsSelector'
import { demoBuildings, type DemoBuilding, type DemoFeature } from './data/buildings'
import {
  checkReviewerAccess,
  loadReviewerReports,
  loadSharedDirectory,
  reviewSharedReport,
  signOutReviewer,
  submitSharedReport,
  subscribeToSharedFeatureChanges,
  type ReviewDecision,
  type ReviewerCheck,
} from './lib/entryAtlasData'
import { supabase, supabaseConfigured } from './lib/supabaseClient'
import { summarizeNeedEvidence } from './lib/needEvidence'
import { friendlyErrorMessage } from './lib/friendlyError'
import {
  IconChevronRight,
  IconDoor,
  IconBallBasketball,
  IconBed,
  IconBook,
  IconBowlSpoon,
  IconBuilding,
  IconBuildingCommunity,
  IconBuildingHospital,
  IconMapPin,
  IconMicroscope,
  IconPalette,
  IconSearch,
  IconTheater,
  IconUsers,
} from '@tabler/icons-react'
import './styles.css'

const needFeatureLabels: Record<AccessNeed, string> = {
  stepFree: 'Step-free access',
  steps: 'Steps or raised threshold',
  ramp: 'Ramp',
  handrail: 'Handrails',
  lift: 'Lift access',
  automaticDoor: 'Automatic door',
  tactileWayfinding: 'Tactile wayfinding',
  audioInformation: 'Audio information',
}

const accessValueLabels: Record<NonNullable<DemoFeature['value']>, string> = {
  yes: 'Available',
  no: 'Not available',
  limited: 'Limited or conditional',
  unknown: 'Not recorded',
}

const reviewStatusLabels: Record<FeatureReport['reviewStatus'], string> = {
  pending: 'Pending',
  reported: 'Reported',
  verified: 'Verified',
  rejected: 'Rejected',
  superseded: 'Closed',
}

const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))

function SiteFooter() {
  return (
    <footer className="site-footer">
      <span>EntryAtlas</span>
      <span>Fictional campus information, not for planning a real visit</span>
    </footer>
  )
}

const buildingImages: Record<string, string> = {
  'north-library': '/images/north-library.jpg',
  'arts-hall': '/images/arts-hall.jpg',
  'science-annex': '/images/student-union.jpg',
  'science-center': '/images/science-center.jpg',
  'health-center': '/images/health-center.jpg',
  'cedar-commons': '/images/cedar-commons.jpg',
  'west-auditorium': '/images/west-auditorium.jpg',
  'east-residence': '/images/east-residence.jpg',
  'athletics-pavilion': '/images/athletics-pavilion.jpg',
  'student-services': '/images/student-services.jpg',
}

function getNeedEvidence(
  building: DemoBuilding,
  need: AccessNeed,
  displayFeature: (entranceId: string, feature: DemoFeature) => DemoFeature,
) {
  const featureLabel = needFeatureLabels[need]
  const records = building.entrances.flatMap((entrance) =>
    entrance.features
      .filter((feature) => feature.label === featureLabel)
      .map((feature) => displayFeature(entrance.id, feature)),
  )
  return summarizeNeedEvidence(records)
}

function normalizeFeatureReport(value: unknown): FeatureReport | null {
  if (typeof value !== 'object' || value === null) return null

  const report = value as Record<string, unknown>
  if (
    typeof report.id !== 'string' ||
    typeof report.buildingId !== 'string' ||
    typeof report.entranceId !== 'string' ||
    typeof report.featureLabel !== 'string' ||
    typeof report.message !== 'string' ||
    !['pending', 'accepted', 'reported', 'verified', 'rejected', 'superseded'].includes(String(report.reviewStatus))
  ) return null

  const featureKey = typeof report.featureKey === 'string'
    ? report.featureKey
    : report.featureLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const oldStatus = String(report.reviewStatus)
  return {
    id: report.id,
    buildingId: report.buildingId,
    entranceId: report.entranceId,
    featureKey,
    featureLabel: report.featureLabel,
    suggestedValue: ['yes', 'no', 'limited', 'unknown'].includes(String(report.suggestedValue))
      ? report.suggestedValue as FeatureReport['suggestedValue']
      : 'yes',
    message: report.message,
    sourceDescription: typeof report.sourceDescription === 'string' ? report.sourceDescription : null,
    sourceUrl: typeof report.sourceUrl === 'string' ? report.sourceUrl : null,
    reviewStatus: oldStatus === 'accepted' ? 'reported' : oldStatus as FeatureReport['reviewStatus'],
    submittedAt: typeof report.submittedAt === 'string' ? report.submittedAt : new Date().toISOString(),
    reviewedAt: typeof report.reviewedAt === 'string' ? report.reviewedAt : null,
    verificationNote: typeof report.verificationNote === 'string' ? report.verificationNote : null,
    verificationUrl: typeof report.verificationUrl === 'string' ? report.verificationUrl : null,
    supersededBy: typeof report.supersededBy === 'string' ? report.supersededBy : null,
  }
}

function loadFeatureReports(): FeatureReport[] {
  try {
    const savedReports = window.localStorage.getItem('entryatlas-feature-reports')
    if (!savedReports) return []

    const parsedReports: unknown = JSON.parse(savedReports)
    return Array.isArray(parsedReports)
      ? parsedReports.map(normalizeFeatureReport).filter((report): report is FeatureReport => report !== null)
      : []
  } catch {
    return []
  }
}


function ReviewReportItem({
  report,
  buildings,
  busy,
  onReview,
}: {
  report: FeatureReport
  buildings: DemoBuilding[]
  busy: boolean
  onReview: (reportId: string, decision: ReviewDecision, check: ReviewerCheck) => Promise<void>
}) {
  const [verificationNote, setVerificationNote] = useState('')
  const [verificationUrl, setVerificationUrl] = useState('')
  const building = buildings.find((item) => item.id === report.buildingId)
  const entrance = building?.entrances.find((item) => item.id === report.entranceId)
  const buildingName = building?.name ?? 'Unknown building'
  const entranceName = entrance?.label ?? 'Entrance'
  // An unchecked report must not replace a Verified value; the database enforces this too.
  const featureIsVerified = entrance?.features.some(
    (feature) => feature.key === report.featureKey && feature.status === 'verified',
  ) ?? false
  const submittedDate = formatDate(report.submittedAt)
  const noteFieldId = `verification-note-${report.id}`
  const urlFieldId = `verification-url-${report.id}`
  const titleId = `report-title-${report.id}`
  const placeId = `report-place-${report.id}`
  // Each button says which feature and building it acts on, so a screen
  // reader does not hear "Accept as Reported" many times with no context.
  const describedBy = `${titleId} ${placeId}`
  const hasNote = verificationNote.trim().length > 0
  const check = { note: verificationNote, url: verificationUrl }

  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!busy && hasNote) void onReview(report.id, 'verified', check)
  }

  return (
    <li className="review-report" aria-busy={busy}>
      <div className="review-report-head">
        <div>
          <h2 className="review-report-title" id={titleId}>{report.featureLabel}</h2>
          <p className="review-report-place" id={placeId}>{buildingName}, {entranceName}</p>
          <p className="review-report-date">Submitted {submittedDate}</p>
        </div>
        <span className={`review-status review-status--${report.reviewStatus}`}>{reviewStatusLabels[report.reviewStatus]}</span>
      </div>
      <dl className="review-report-details">
        <div><dt>Reported value</dt><dd>{accessValueLabels[report.suggestedValue]}</dd></div>
        <div><dt>What they saw</dt><dd>{report.message}</dd></div>
        {report.sourceDescription && <div><dt>Their source</dt><dd>{report.sourceDescription}</dd></div>}
        {report.sourceUrl && <div><dt>Their link</dt><dd><a href={report.sourceUrl} target="_blank" rel="noreferrer">Open the reporter's source link</a></dd></div>}
        {report.verificationNote && <div><dt>Reviewer's note</dt><dd>{report.verificationNote}</dd></div>}
        {report.verificationUrl && <div><dt>Reviewer's link</dt><dd><a href={report.verificationUrl} target="_blank" rel="noreferrer">Open the reviewer's check link</a></dd></div>}
      </dl>
      {report.reviewStatus === 'superseded' && (
        <p className="review-report-note">Closed because another report on this feature was applied first.</p>
      )}
      {featureIsVerified && report.reviewStatus === 'pending' && (
        <p className="review-report-note">This feature is already Verified, so the report can't be accepted as Reported. Mark it Verified after your own check, or reject it.</p>
      )}
      {report.reviewStatus === 'pending' && (
        <form className="review-check" onSubmit={verify}>
          <label htmlFor={noteFieldId}>Your verification note <span>needed to mark Verified</span></label>
          <textarea
            id={noteFieldId}
            value={verificationNote}
            maxLength={1000}
            disabled={busy}
            placeholder="What you checked yourself, and how. For example: visited the side door on 8 Dec and measured the ramp."
            onChange={(event) => setVerificationNote(event.target.value)}
          />
          <label htmlFor={urlFieldId}>Link to your evidence <span>optional</span></label>
          <input
            id={urlFieldId}
            type="url"
            inputMode="url"
            value={verificationUrl}
            maxLength={2000}
            disabled={busy}
            placeholder="https://"
            onChange={(event) => setVerificationUrl(event.target.value)}
          />
          <div className="review-actions">
            <button className="button button--primary" type="button" aria-describedby={describedBy} disabled={busy || featureIsVerified} onClick={() => void onReview(report.id, 'reported', check)}>Accept as Reported</button>
            <button className="button" type="submit" aria-describedby={describedBy} disabled={busy || !hasNote}>Mark Verified</button>
            <button className="button button--quiet" type="button" aria-describedby={describedBy} disabled={busy} onClick={() => void onReview(report.id, 'rejected', check)}>Reject report</button>
            {busy && <span className="review-saving" role="status">Saving…</span>}
          </div>
        </form>
      )}
    </li>
  )
}

function renderReports(
  reports: FeatureReport[],
  buildings: DemoBuilding[],
  reviewingReportId: string | null,
  onReview: (reportId: string, decision: ReviewDecision, check: ReviewerCheck) => Promise<void>,
) {
  if (reports.length === 0) {
    return (
      <div className="empty-state" role="status">
        <p className="empty-state-title">No reports to review</p>
        <p>New corrections from visitors will appear here as they come in.</p>
      </div>
    )
  }

  return (
    <ul className="review-report-list">
      {reports.map((report) => (
        <ReviewReportItem
          key={report.id}
          report={report}
          buildings={buildings}
          busy={reviewingReportId !== null}
          onReview={onReview}
        />
      ))}
    </ul>
  )
}

function App() {
  const initialRoute = window.location.hash.replace(/^#\/?/, '')
  const displayPreferences = loadDisplayPreferences()
  // The directory is public, so it is the default page. Sign-in is only needed
  // to suggest a correction or to review reports.
  const [route, setRoute] = useState(initialRoute || 'directory')
  const [authReady, setAuthReady] = useState(!supabaseConfigured)
  const [authBusy, setAuthBusy] = useState(false)
  const [authMessage, setAuthMessage] = useState<FormNotice | null>(null)
  const [themeChoice, setThemeChoice] = useState<Theme | null>(displayPreferences.themeChoice)
  const [systemTheme, setSystemTheme] = useState<Theme>(() => (systemPrefersDark() ? 'dark' : 'light'))
  const [textScale, setTextScale] = useState(displayPreferences.textScale)
  const theme = resolveTheme(themeChoice, systemTheme)
  const [searchText, setSearchText] = useState('')
  const [buildings, setBuildings] = useState<DemoBuilding[]>(supabaseConfigured ? [] : demoBuildings)
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(
    demoBuildings[0]?.id ?? null,
  )
  const [selectedNeeds, setSelectedNeeds] = useState<AccessNeed[]>([])
  const [featureReports, setFeatureReports] = useState<FeatureReport[]>(loadFeatureReports)
  const [reviewerUser, setReviewerUser] = useState<{ id: string; email?: string } | null>(null)
  const [reviewerAccess, setReviewerAccess] = useState(false)
  const [reviewerMessage, setReviewerMessage] = useState<FormNotice | null>(null)
  const [remoteLoading, setRemoteLoading] = useState(supabaseConfigured)
  const [remoteError, setRemoteError] = useState('')

  async function refreshSharedData() {
    if (!supabaseConfigured) return
    try {
      const nextBuildings = await loadSharedDirectory()
      setBuildings(nextBuildings)
      setRemoteError('')
    } catch (error) {
      setRemoteError(friendlyErrorMessage(error, 'Something went wrong on our side.'))
    } finally {
      setRemoteLoading(false)
    }
  }

  // Each auth change starts a new reviewer check. A check that finishes after a
  // newer one has started (for example, the user signed out mid-check) is stale
  // and must not apply its result.
  const reviewerCheckRef = useRef(0)
  // The report whose review is being saved. The ref blocks a second click
  // before React re-renders; the state disables the buttons.
  const [reviewingReportId, setReviewingReportId] = useState<string | null>(null)
  const reviewInFlightRef = useRef(false)

  async function syncReviewer(user: { id: string; email?: string } | null) {
    const checkId = ++reviewerCheckRef.current
    const isCurrent = () => checkId === reviewerCheckRef.current
    setReviewerUser(user)
    setReviewerAccess(false)
    setReviewerMessage(null)
    if (!user || !supabaseConfigured) {
      if (supabaseConfigured) setFeatureReports([])
      setAuthReady(true)
      return
    }
    try {
      const allowed = await checkReviewerAccess(user)
      if (!isCurrent()) return
      setReviewerAccess(allowed)
      if (allowed) {
        const reports = await loadReviewerReports()
        if (!isCurrent()) return
        setFeatureReports(reports)
      }
    } catch (error) {
      if (!isCurrent()) return
      setReviewerMessage({ tone: 'error', text: friendlyErrorMessage(error, 'Could not check reviewer access. Reload the page to try again.') })
    } finally {
      if (isCurrent()) setAuthReady(true)
    }
  }

  useEffect(() => {
    const onHashChange = () => {
      const nextRoute = window.location.hash.replace(/^#\/?/, '') || 'directory'
      setRoute(nextRoute)
    }
    window.addEventListener('hashchange', onHashChange)
    if (!supabaseConfigured || !supabase) {
      setAuthReady(true)
      return () => window.removeEventListener('hashchange', onHashChange)
    }
    let active = true
    // onAuthStateChange fires INITIAL_SESSION on subscribe, so a separate
    // getSession() call would only run the reviewer check twice.
    const { data: authData } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (active) void syncReviewer(session?.user ?? null)
      }, 0)
    })
    return () => {
      active = false
      window.removeEventListener('hashchange', onHashChange)
      authData.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystemTheme(query.matches ? 'dark' : 'light')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.setProperty('--text-scale', String(textScale))
  }, [theme, textScale])

  useEffect(() => {
    saveDisplayPreferences(themeChoice, textScale)
  }, [themeChoice, textScale])

  // Anyone can read the directory, signed in or not.
  useEffect(() => {
    if (!supabaseConfigured) return
    void refreshSharedData()
    return subscribeToSharedFeatureChanges(() => { void refreshSharedData() })
  }, [])

  useEffect(() => {
    if (!authReady) return
    if (reviewerUser && (route === 'login' || route === 'signup')) {
      navigate('directory')
    } else if (!reviewerUser && supabaseConfigured && route === 'reviewer') {
      navigate('login')
    }
  }, [authReady, reviewerUser?.id, route])

  function navigate(nextRoute: string) {
    window.location.hash = `/${nextRoute}`
    setRoute(nextRoute)
    setAuthMessage(null)
  }

  useEffect(() => {
    if (!supabase || !reviewerAccess) return
    const client = supabase
    let active = true
    const reloadQueue = () => {
      void loadReviewerReports()
        .then((reports) => { if (active) setFeatureReports(reports) })
        .catch((error: unknown) => {
          if (active) setReviewerMessage({ tone: 'error', text: friendlyErrorMessage(error, 'Could not refresh the report inbox. Reload the page to try again.') })
        })
    }
    const channel = client
      .channel('entryatlas-review-reports')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'correction_reports' }, reloadQueue)
      .subscribe()
    return () => {
      active = false
      void client.removeChannel(channel)
    }
  }, [reviewerAccess])

  useEffect(() => {
    if (supabaseConfigured) return
    try {
      window.localStorage.setItem(
        'entryatlas-feature-reports',
        JSON.stringify(featureReports),
      )
    } catch {
      console.warn('Could not save reports in this browser.')
    }
  }, [featureReports])

  async function reviewReport(reportId: string, decision: ReviewDecision, check: ReviewerCheck) {
    if (reviewInFlightRef.current) return
    reviewInFlightRef.current = true
    setReviewingReportId(reportId)
    try {
      if (supabaseConfigured) {
        try {
          await reviewSharedReport(reportId, decision, check)
          await refreshSharedData()
          setFeatureReports(await loadReviewerReports())
          setReviewerMessage({ tone: 'success', text: 'Review saved to the shared directory.' })
        } catch (error) {
          setReviewerMessage({ tone: 'error', text: friendlyErrorMessage(error, 'The review could not be saved. Try again.') })
        }
        return
      }

      const note = check.note.trim() || null
      const url = check.url.trim() || null
      if (decision === 'verified' && !note) {
        setReviewerMessage({ tone: 'error', text: 'Add your own verification note before marking this Verified.' })
        return
      }
      setFeatureReports((reports) => {
        const reviewed = reports.find((report) => report.id === reportId && report.reviewStatus === 'pending')
        if (!reviewed) return reports
        const now = new Date().toISOString()
        const applied = decision !== 'rejected'
        return reports.map((report) => {
          if (report.id === reportId) {
            return { ...report, reviewStatus: decision, reviewedAt: now, verificationNote: note, verificationUrl: url }
          }
          // Applying a report closes the other pending reports on the same feature.
          if (
            applied &&
            report.reviewStatus === 'pending' &&
            report.entranceId === reviewed.entranceId &&
            report.featureKey === reviewed.featureKey
          ) {
            return { ...report, reviewStatus: 'superseded', reviewedAt: now, supersededBy: reportId }
          }
          return report
        })
      })
    } finally {
      reviewInFlightRef.current = false
      setReviewingReportId(null)
    }
  }

  function getDisplayedFeature(
    buildingId: string,
    entranceId: string,
    originalFeature: DemoFeature,
  ): DemoFeature {
    if (supabaseConfigured || originalFeature.status !== 'unknown') return originalFeature
    const reviewedReport = featureReports.find(
      (report) =>
        report.buildingId === buildingId &&
        report.entranceId === entranceId &&
        report.featureKey === (originalFeature.key ?? originalFeature.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) &&
        ['reported', 'verified'].includes(report.reviewStatus),
    )
    if (!reviewedReport) return originalFeature
    return {
      ...originalFeature,
      status: reviewedReport.reviewStatus === 'verified' ? 'verified' : 'reported',
      value: reviewedReport.suggestedValue,
      observation: reviewedReport.message,
      sourceDescription: reviewedReport.sourceDescription,
      sourceUrl: reviewedReport.sourceUrl,
      verificationNote: reviewedReport.reviewStatus === 'verified' ? reviewedReport.verificationNote : null,
      verificationUrl: reviewedReport.reviewStatus === 'verified' ? reviewedReport.verificationUrl : null,
      reportedAt: reviewedReport.reviewedAt,
      checkedAt: reviewedReport.reviewStatus === 'verified' ? reviewedReport.reviewedAt : null,
    }
  }

  // On narrow screens the profile sits below the list, so move focus to it
  // after a choice. Otherwise the change happens out of sight.
  const profileTitleRef = useRef<HTMLHeadingElement>(null)
  function selectBuilding(buildingId: string) {
    setSelectedBuildingId(buildingId)
    if (window.matchMedia('(max-width: 53.75em)').matches) {
      window.requestAnimationFrame(() => profileTitleRef.current?.focus())
    }
  }

  const normalizedSearch = searchText.trim().toLowerCase()
  const filteredBuildings = buildings.filter((building) =>
    building.name.toLowerCase().includes(normalizedSearch),
  )
  const selectedBuilding =
    filteredBuildings.find((building) => building.id === selectedBuildingId) ??
    filteredBuildings[0] ??
    null

  async function handleAuth(email: string, password: string, mode: AuthMode) {
    if (!supabase) return
    setAuthBusy(true)
    setAuthMessage(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        navigate('directory')
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
        })
        if (error) throw error
        if (data.session) {
          navigate('directory')
        } else {
          navigate('login')
          setAuthMessage({ tone: 'success', text: 'Account created. Check your email to confirm your address, then sign in.' })
        }
      }
    } catch (error) {
      setAuthMessage({ tone: 'error', text: friendlyErrorMessage(error, mode === 'login' ? 'Could not sign you in. Please try again.' : 'Could not create the account. Please try again.') })
    } finally {
      setAuthBusy(false)
    }
  }

  const buildingIcons: Record<string, typeof IconBuilding> = {
    'north-library': IconBook,
    'arts-hall': IconPalette,
    'science-annex': IconUsers,
    'science-center': IconMicroscope,
    'health-center': IconBuildingHospital,
    'cedar-commons': IconBowlSpoon,
    'west-auditorium': IconTheater,
    'east-residence': IconBed,
    'athletics-pavilion': IconBallBasketball,
    'student-services': IconBuildingCommunity,
  }

  async function handleSignOut() {
    await signOutReviewer()
    setReviewerUser(null)
    setReviewerAccess(false)
    setFeatureReports([])
    navigate('directory')
  }

  // Demo mode (no Supabase settings) has no accounts: reports and reviews stay
  // in this browser, so the demo reviewer inbox is open to whoever runs it.
  const demoMode = !supabaseConfigured
  const canReview = demoMode || (reviewerUser !== null && reviewerAccess)

  const shell = (content: ReactNode, footer = true) => (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      {header}
      <main id="main-content" tabIndex={-1}>{content}</main>
      {footer && <SiteFooter />}
    </div>
  )

  const header = (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand-lockup" href="#/directory" aria-label="EntryAtlas home" onClick={() => navigate('directory')}>
          <img className="brand-logo" src="/entryatlas-logo.jpeg" alt="" />
          <span className="brand-name">EntryAtlas</span>
        </a>
        <div className="header-actions">
          {canReview && (
            <button className="header-link" type="button" onClick={() => navigate(route === 'reviewer' ? 'directory' : 'reviewer')}>
              {route === 'reviewer' ? 'Campus directory' : 'Reviewer inbox'}
            </button>
          )}
          {reviewerUser ? (
            <button className="header-link" type="button" onClick={() => void handleSignOut()}>
              Sign out
            </button>
          ) : supabaseConfigured && route !== 'login' && route !== 'signup' && (
            <button className="header-link" type="button" onClick={() => navigate('login')}>
              Sign in
            </button>
          )}
          <AppearanceControls
            theme={theme}
            textScale={textScale}
            onThemeToggle={() => setThemeChoice((choice) => toggleThemeChoice(choice, systemTheme))}
            onTextScaleChange={setTextScale}
          />
          <span className="campus-name">Cedar Bay University</span>
        </div>
      </div>
    </header>
  )

  const needsAuthCheck = route === 'login' || route === 'signup' || route === 'reviewer'
  if (!authReady && needsAuthCheck) {
    return shell(
      <div className="app-loading" role="status">
        <span className="spinner" aria-hidden="true" />
        Checking your sign-in…
      </div>,
      false,
    )
  }

  if (route === 'login' || route === 'signup' || (route === 'reviewer' && !demoMode && !reviewerUser)) {
    const mode: AuthMode = route === 'signup' ? 'signup' : 'login'
    return shell(
        <AuthPage
          key={mode}
          mode={mode}
          busy={authBusy}
          configured={supabaseConfigured}
          message={authMessage}
          onModeChange={(nextMode) => navigate(nextMode)}
          onSubmit={handleAuth}
        />,
    )
  }

  if (route === 'reviewer') {
    const pendingCount = featureReports.filter((report) => report.reviewStatus === 'pending').length
    return shell(
        <section className="reviewer-page" aria-labelledby="reviewer-title">
          {!canReview ? (
            <div className="reviewer-denied" role="status">
              <h1 id="reviewer-title">This account is not a reviewer</h1>
              <p>You are signed in, but this account has not been given the reviewer role. Ask an EntryAtlas admin to add it.</p>
              <button className="button" type="button" onClick={() => navigate('directory')}>Back to directory</button>
            </div>
          ) : <>
          <div className="reviewer-page-heading">
            <div>
              <p className="eyebrow">{demoMode ? 'Demo reviewer, saved only in this browser' : `Signed in as ${reviewerUser?.email ?? ''}`}</p>
              <h1 id="reviewer-title">Reviewer inbox</h1>
              <p className="reviewer-note">
                {pendingCount === 1 ? '1 report is' : `${pendingCount} reports are`} waiting for review. Accept a report to publish it as <strong>Reported</strong>. Mark it <strong>Verified</strong> only after you have checked it yourself, and say how in your note.
              </p>
            </div>
            <button className="button" type="button" onClick={() => navigate('directory')}>Back to directory</button>
          </div>
          {reviewerMessage && (
            <p className={`notice notice--${reviewerMessage.tone}`} role={reviewerMessage.tone === 'error' ? 'alert' : 'status'}>{reviewerMessage.text}</p>
          )}
          {renderReports(featureReports, buildings, reviewingReportId, reviewReport)}
          </>}
        </section>,
    )
  }

  return shell(
    <>
      <section className="intro-tools" aria-label="Find entrance information">
        <div className="intro-copy-block">
          <p className="eyebrow">Cedar Bay University</p>
          <h1>Know the entrance before you arrive</h1>
          <p className="intro-copy">Steps, ramps, doors and lifts at each building entrance, and how sure we are about each one.</p>
        </div>
        <div className="directory-controls">
          <label className="search-box" htmlFor="building-search">
            <IconSearch aria-hidden="true" size={20} stroke={1.75} />
            <span className="visually-hidden">Search buildings</span>
            <input
              id="building-search"
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search buildings"
            />
          </label>
          <NeedsSelector selectedNeeds={selectedNeeds} onChange={setSelectedNeeds} />
        </div>
      </section>

      {(supabaseConfigured || remoteError) && (
        <div className={`connection-note${remoteError ? ' connection-note--error' : ''}`} role={remoteError ? 'alert' : 'status'}>
          {remoteError
            ? <>The shared directory could not be loaded. {remoteError} <button className="link-button" type="button" onClick={() => { setRemoteLoading(true); void refreshSharedData() }}>Try again</button></>
            : remoteLoading
              ? 'Loading shared entrance information…'
              : 'Shared directory. Reports a reviewer accepts update this information for everyone.'}
        </div>
      )}
      {!supabaseConfigured && (
        <div className="connection-note" role="status">
          Demo mode. Reports and reviewer decisions are saved only in this browser. Open the reviewer inbox from the header to try a review.
        </div>
      )}

      <div className="workspace">
        <aside className="directory-pane" aria-labelledby="buildings-title">
          <section className="building-directory" aria-labelledby="buildings-title">
            <div className="directory-heading">
              <h2 id="buildings-title">Buildings</h2>
              <span className="count">{filteredBuildings.length}<span className="visually-hidden"> shown</span></span>
            </div>

            {remoteLoading && buildings.length === 0 ? (
              <ul className="building-list" aria-busy="true" aria-label="Loading buildings">
                {[0, 1, 2, 3, 4].map((index) => (
                  <li className="building-list-item building-list-item--loading" key={index} aria-hidden="true">
                    <span className="skeleton skeleton--icon" />
                    <span className="skeleton-lines"><span className="skeleton" /><span className="skeleton skeleton--short" /></span>
                  </li>
                ))}
              </ul>
            ) : filteredBuildings.length > 0 ? (
              <ul className="building-list">
                {filteredBuildings.map((building) => {
                  const BuildingIcon = buildingIcons[building.id] ?? IconBuilding
                  return (
                  <li className="building-list-item" key={building.id}>
                    <button
                      type="button"
                      className="building-row"
                      aria-pressed={selectedBuilding?.id === building.id}
                      onClick={() => selectBuilding(building.id)}
                    >
                      <BuildingIcon className="building-symbol" aria-hidden="true" size={20} stroke={1.75} />
                      <span className="building-row-copy">
                        <span className="building-row-name">{building.name}</span>
                        <span className="building-row-area">{building.description}</span>
                      </span>
                      <IconChevronRight className="building-arrow" aria-hidden="true" size={18} stroke={1.75} />
                    </button>

                    {selectedNeeds.length > 0 && (
                      <div className="need-evidence-list" role="group" aria-label={`Information for ${building.name}`}>
                        {selectedNeeds.map((need) => (
                          <p className="need-evidence-row" key={need}>
                            <strong>{needFeatureLabels[need]}</strong>
                            <span>{getNeedEvidence(building, need, (entranceId, feature) => getDisplayedFeature(building.id, entranceId, feature))}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </li>
                  )
                })}
              </ul>
            ) : (
              <div className="empty-state" role="status">
                {buildings.length === 0 ? (
                  <>
                    <p className="empty-state-title">No buildings yet</p>
                    <p>Buildings will appear here once they are added to the shared directory.</p>
                  </>
                ) : (
                  <>
                    <p className="empty-state-title">No building matches “{searchText.trim()}”</p>
                    <p>Check the spelling, or search for part of the name.</p>
                    <button className="button" type="button" onClick={() => setSearchText('')}>
                      Clear search
                    </button>
                  </>
                )}
              </div>
            )}
          </section>

        </aside>

        <section className="profile-pane" aria-labelledby="profile-title">
          {selectedBuilding ? (
            <>
              <div className="profile-heading profile-reveal" key={`heading-${selectedBuilding.id}`}>
                <p className="eyebrow"><IconMapPin aria-hidden="true" size={16} stroke={1.75} />{selectedBuilding.area}</p>
                <h2 id="profile-title" ref={profileTitleRef} tabIndex={-1}>{selectedBuilding.name}</h2>
                <p className="profile-area">{selectedBuilding.description}</p>
              </div>
              <figure className="profile-image-figure">
                <img key={selectedBuilding.id} className="profile-image profile-reveal" src={buildingImages[selectedBuilding.id]} alt={`Illustration of ${selectedBuilding.name} exterior`} />
              </figure>

              {selectedBuilding.entrances.length > 0 && <StatusLegend />}

              {selectedBuilding.entrances.length === 0 ? (
                <div className="empty-state empty-state--inline" role="status">
                  <p className="empty-state-title">No entrance details yet</p>
                  <p>Nothing has been recorded for this building. This is missing information, not a judgment about access.</p>
                </div>
              ) : (
                selectedBuilding.entrances.map((entrance) => (
                  <article className="entrance-section" key={entrance.id} aria-labelledby={`entrance-${entrance.id}`}>
                    <div className="entrance-heading">
                      <span className="entrance-glyph" aria-hidden="true"><IconDoor size={24} stroke={1.75} /></span>
                      <div>
                        <h3 id={`entrance-${entrance.id}`}>{entrance.label}</h3>
                        <p className="entrance-location">{entrance.locationDescription}</p>
                      </div>
                    </div>

                    <div className="features-heading">
                      <h4 className="features-title">What this entrance has</h4>
                    </div>
                    <ul className="feature-list">
                      {entrance.features.map((feature) => {
                        const displayedFeature = getDisplayedFeature(
                          selectedBuilding.id,
                          entrance.id,
                          feature,
                        )
                        const accessValueLabel = accessValueLabels[displayedFeature.value ?? 'unknown']
                        const checkedDate = displayedFeature.checkedAt ? formatDate(displayedFeature.checkedAt) : null
                        const reportedDate = displayedFeature.reportedAt ? formatDate(displayedFeature.reportedAt) : null
                        const reviewedDate = displayedFeature.lastReviewedAt ? formatDate(displayedFeature.lastReviewedAt) : null

                        return (
                          <li className="feature-row" key={displayedFeature.key ?? feature.label}>
                            <span className="feature-name">{displayedFeature.label}</span>
                            <span className="feature-status">
                              <span className="visually-hidden">Status: </span>
                              <EvidenceMark status={displayedFeature.status} />
                            </span>
                            <span className={`feature-value feature-value--${displayedFeature.value ?? 'unknown'}`}>{accessValueLabel}</span>
                            {displayedFeature.observation && <span className="feature-observation">{displayedFeature.observation}</span>}
                            <span className="feature-meta">
                              {displayedFeature.sourceDescription && <span>Source: {displayedFeature.sourceDescription}</span>}
                              {displayedFeature.sourceUrl && <span><a href={displayedFeature.sourceUrl} target="_blank" rel="noreferrer">Source link</a></span>}
                              {displayedFeature.status === 'verified' && displayedFeature.verificationNote && <span>Reviewer's check: {displayedFeature.verificationNote}</span>}
                              {displayedFeature.status === 'verified' && displayedFeature.verificationUrl && <span><a href={displayedFeature.verificationUrl} target="_blank" rel="noreferrer">Check link</a></span>}
                              <span>
                                {checkedDate
                                  ? `Checked ${checkedDate}`
                                  : reportedDate
                                    ? `Reported ${reportedDate}${reviewedDate ? `, reviewed ${reviewedDate}` : ''}; not independently checked`
                                    : 'No check date'}
                              </span>
                            </span>
                          </li>
                        )
                      })}
                    </ul>

                    <details className="correction-disclosure">
                      <summary>Suggest a correction</summary>
                      {!demoMode && !reviewerUser ? (
                        <p className="correction-signin">
                          {authReady
                            ? <>You need an account to suggest a correction, so reviewers can follow up. <a href="#/login" onClick={(event) => { event.preventDefault(); navigate('login') }}>Sign in</a> or <a href="#/signup" onClick={(event) => { event.preventDefault(); navigate('signup') }}>create an account</a>.</>
                            : 'Checking your sign-in…'}
                        </p>
                      ) : (
                      <FeatureReportForm
                        entranceId={entrance.id}
                        features={entrance.features.map((feature) => ({
                          key: feature.key ?? feature.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                          label: feature.label,
                        }))}
                        onSubmit={async (report) => {
                          if (supabaseConfigured) {
                            await submitSharedReport({
                              ...report,
                              buildingId: selectedBuilding.id,
                              entranceId: entrance.id,
                            })
                            return
                          }
                          setFeatureReports((reports) => [
                            ...reports,
                            {
                              id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                              buildingId: selectedBuilding.id,
                              entranceId: entrance.id,
                              ...report,
                              reviewStatus: 'pending',
                              submittedAt: new Date().toISOString(),
                              reviewedAt: null,
                            },
                          ])
                        }}
                      />
                      )}
                    </details>
                  </article>
                ))
              )}
            </>
          ) : (
            <div className="profile-empty-state">
              <h2 id="profile-title">Choose a building</h2>
              <p>Pick a building from the list to see its entrances.</p>
            </div>
          )}
        </section>
      </div>
    </>,
  )
}

export default App
