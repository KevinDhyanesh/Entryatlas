import { useEffect, type ReactNode } from 'react'
import { AuthPage, type AuthMode } from './components/AuthPage'
import { SiteFooter } from './components/SiteFooter'
import { SiteHeader } from './components/SiteHeader'
import { useAuth } from './hooks/useAuth'
import { useBuildingSearch, useDirectory } from './hooks/useDirectory'
import { useDisplayPreferences } from './hooks/useDisplayPreferences'
import { useReviewInbox, useReviewQueueUpdates } from './hooks/useReviewInbox'
import { useRoute } from './hooks/useRoute'
import { supabaseConfigured } from './lib/supabaseClient'
import { DirectoryPage } from './pages/DirectoryPage'
import { ReviewerPage } from './pages/ReviewerPage'
import './styles.css'

function App() {
  const { route, navigate: setRoute } = useRoute()
  const display = useDisplayPreferences()
  const directory = useDirectory()
  const search = useBuildingSearch(directory.buildings)
  const inbox = useReviewInbox(directory.refresh)
  const auth = useAuth({
    navigate: setRoute,
    setFeatureReports: inbox.setFeatureReports,
    setReviewerMessage: inbox.setReviewerMessage,
  })
  useReviewQueueUpdates(auth.reviewerAccess, inbox.setFeatureReports, inbox.setReviewerMessage)

  // Demo mode (no Supabase settings) has no accounts: reports and reviews stay
  // in this browser, so the demo reviewer inbox is open to whoever runs it.
  const demoMode = !supabaseConfigured
  const canReview = demoMode || (auth.user !== null && auth.reviewerAccess)

  function navigate(nextRoute: string) {
    setRoute(nextRoute)
    auth.setAuthMessage(null)
  }

  // Signed-in people have no use for the sign-in pages, and the reviewer inbox
  // needs an account once Supabase is set up.
  useEffect(() => {
    if (!auth.authReady) return
    if (auth.user && (route === 'login' || route === 'signup')) {
      navigate('directory')
    } else if (!auth.user && supabaseConfigured && route === 'reviewer') {
      navigate('login')
    }
  }, [auth.authReady, auth.user?.id, route])

  async function signOut() {
    await auth.signOut()
    navigate('directory')
  }

  const shell = (content: ReactNode, footer = true) => (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <SiteHeader
        route={route}
        canReview={canReview}
        signedIn={auth.user !== null}
        showSignIn={supabaseConfigured && route !== 'login' && route !== 'signup'}
        theme={display.theme}
        textScale={display.textScale}
        onNavigate={navigate}
        onSignOut={() => void signOut()}
        onThemeToggle={display.toggleTheme}
        onTextScaleChange={display.setTextScale}
      />
      <main id="main-content" tabIndex={-1}>{content}</main>
      {footer && <SiteFooter />}
    </div>
  )

  const needsAuthCheck = route === 'login' || route === 'signup' || route === 'reviewer'
  if (!auth.authReady && needsAuthCheck) {
    return shell(
      <div className="app-loading" role="status">
        <span className="spinner" aria-hidden="true" />
        Checking your sign-in…
      </div>,
      false,
    )
  }

  if (route === 'login' || route === 'signup' || (route === 'reviewer' && !demoMode && !auth.user)) {
    const mode: AuthMode = route === 'signup' ? 'signup' : 'login'
    return shell(
      <AuthPage
        key={mode}
        mode={mode}
        busy={auth.authBusy}
        configured={supabaseConfigured}
        message={auth.authMessage}
        onModeChange={(nextMode) => navigate(nextMode)}
        onSubmit={auth.submitAuth}
      />,
    )
  }

  if (route === 'reviewer') {
    return shell(
      <ReviewerPage
        canReview={canReview}
        demoMode={demoMode}
        email={auth.user?.email}
        reports={inbox.featureReports}
        buildings={directory.buildings}
        reviewingReportId={inbox.reviewingReportId}
        message={inbox.reviewerMessage}
        onReview={inbox.reviewReport}
        onNavigate={navigate}
      />,
    )
  }

  return shell(
    <DirectoryPage
      demoMode={demoMode}
      buildings={directory.buildings}
      loading={directory.loading}
      loadError={directory.error}
      onRetry={directory.retry}
      searchText={search.searchText}
      onSearchChange={search.setSearchText}
      selectedNeeds={search.selectedNeeds}
      onNeedsChange={search.setSelectedNeeds}
      filteredBuildings={search.filteredBuildings}
      selectedBuilding={search.selectedBuilding}
      onSelectBuilding={search.selectBuilding}
      profileTitleRef={search.profileTitleRef}
      canSuggest={demoMode || auth.user !== null}
      authReady={auth.authReady}
      displayFeature={inbox.displayFeature}
      onNavigate={navigate}
      onSubmitReport={inbox.submitReport}
    />,
  )
}

export default App
