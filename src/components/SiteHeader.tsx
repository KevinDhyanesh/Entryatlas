import { AppearanceControls } from './AppearanceControls'
import type { Theme } from '../lib/displayPreferences'

type SiteHeaderProps = {
  route: string
  canReview: boolean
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
          <img className="brand-logo" src="/entryatlas-logo.jpeg" alt="" />
          <span className="brand-name">EntryAtlas</span>
        </a>
        <div className="header-actions">
          {canReview && (
            <button className="header-link" type="button" onClick={() => onNavigate(route === 'reviewer' ? 'directory' : 'reviewer')}>
              {route === 'reviewer' ? 'Campus directory' : 'Reviewer inbox'}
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
