import { AppearanceControls } from './AppearanceControls'
import type { Theme } from '../lib/displayPreferences'
import { isDirectoryRoute } from '../hooks/useRoute'

type SiteHeaderProps = {
  route: string
  canReview: boolean
  // Signed in, or demo mode: someone with reports of their own to look at.
  canSeeOwnReports: boolean
  signedIn: boolean
  showSignIn: boolean
  theme: Theme
  textScale: number
  onNavigate: (route: string) => void
  onSignOut: () => void
  onThemeToggle: () => void
  onTextScaleChange: (scale: number) => void
}

export function SiteHeader({
  route,
  canReview,
  canSeeOwnReports,
  signedIn,
  showSignIn,
  theme,
  textScale,
  onNavigate,
  onSignOut,
  onThemeToggle,
  onTextScaleChange,
}: SiteHeaderProps) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand-lockup" href="#/directory" aria-label="EntryAtlas home" onClick={() => onNavigate('directory')}>
          <img className="brand-logo" src="/entryatlas-logo-small.webp" alt="" width={56} height={44} />
          <span className="brand-name">EntryAtlas</span>
        </a>
        <div className="header-actions">
          {!isDirectoryRoute(route) && (
            <button className="header-link" type="button" onClick={() => onNavigate('directory')}>
              Campus directory
            </button>
          )}
          {canReview && route !== 'reviewer' && (
            <button className="header-link" type="button" onClick={() => onNavigate('reviewer')}>
              Reviewer inbox
            </button>
          )}
          {canSeeOwnReports && route !== 'my-reports' && (
            <button className="header-link" type="button" onClick={() => onNavigate('my-reports')}>
              My reports
            </button>
          )}
          {signedIn ? (
            <button className="header-link" type="button" onClick={onSignOut}>
              Sign out
            </button>
          ) : showSignIn && (
            <button className="header-link" type="button" onClick={() => onNavigate('login')}>
              Sign in
            </button>
          )}
          <AppearanceControls
            theme={theme}
            textScale={textScale}
            onThemeToggle={onThemeToggle}
            onTextScaleChange={onTextScaleChange}
          />
          <span className="campus-name">Cedar Bay University</span>
        </div>
      </div>
    </header>
  )
}
