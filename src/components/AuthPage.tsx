import { useState, type FormEvent, type MouseEvent } from 'react'
import { IconEye, IconEyeOff, IconLock, IconMail } from '@tabler/icons-react'
import { EvidenceMark } from './EvidenceMark'

export type AuthMode = 'login' | 'signup'

export type FormNotice = { tone: 'error' | 'success'; text: string }

type AuthPageProps = {
  mode: AuthMode
  busy: boolean
  configured: boolean
  message: FormNotice | null
  onModeChange: (mode: AuthMode) => void
  onSubmit: (email: string, password: string, mode: AuthMode) => Promise<void>
}

export function AuthPage({ mode, busy, configured, message, onModeChange, onSubmit }: AuthPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await onSubmit(email.trim(), password, mode)
    setPassword('')
  }

  const isSignup = mode === 'signup'

  function switchMode(event: MouseEvent<HTMLAnchorElement>, nextMode: AuthMode) {
    event.preventDefault()
    onModeChange(nextMode)
  }

  return (
    <section className="auth-page" aria-labelledby="auth-title">
      <div className="auth-copy">
        <p className="eyebrow">Cedar Bay University</p>
        <h1>Know the entrance before you arrive</h1>
        <p>Steps, ramps, doors and lifts at each building entrance, and how sure we are about each one.</p>
        <ul className="auth-legend" aria-label="How each detail is labelled">
          <li><EvidenceMark status="verified" /><span>A reviewer checked it and recorded when</span></li>
          <li><EvidenceMark status="reported" /><span>Someone shared it, not checked yet</span></li>
          <li><EvidenceMark status="unknown" /><span>No reliable information, so not a yes or a no</span></li>
        </ul>
      </div>

      <div className="auth-card">
        <div className="auth-card-heading">
          <h2 id="auth-title">Your EntryAtlas account</h2>
          <p>Sign in or create an account to suggest a correction or review reports. You can <a href="#/directory">read the campus directory</a> without one.</p>
        </div>

        {/* Two plain links, one per page. Tabs would need a tab panel and arrow-key handling. */}
        <nav className="auth-tabs" aria-label="Account access">
          <a href="#/login" aria-current={isSignup ? undefined : 'page'} onClick={(event) => switchMode(event, 'login')}>Sign in</a>
          <a href="#/signup" aria-current={isSignup ? 'page' : undefined} onClick={(event) => switchMode(event, 'signup')}>Create account</a>
        </nav>

        <form
          className="auth-form"
          aria-label={isSignup ? 'Create account' : 'Sign in'}
          onSubmit={(event) => void submit(event)}
        >
          <label htmlFor="account-email">Email</label>
          <div className="auth-input-wrap">
            <IconMail size={18} stroke={1.75} aria-hidden="true" />
            <input
              id="account-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              disabled={!configured || busy}
            />
          </div>

          <label htmlFor="account-password">Password</label>
          <div className="auth-input-wrap">
            <IconLock size={18} stroke={1.75} aria-hidden="true" />
            <input
              id="account-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby={isSignup ? 'password-hint' : undefined}
              minLength={isSignup ? 8 : undefined}
              required
              disabled={!configured || busy}
            />
            <button
              className="password-visibility"
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              disabled={!configured || busy}
            >
              {showPassword ? <IconEyeOff size={18} stroke={1.75} aria-hidden="true" /> : <IconEye size={18} stroke={1.75} aria-hidden="true" />}
            </button>
          </div>

          {isSignup && <p className="auth-hint" id="password-hint">At least 8 characters</p>}
          {!configured && <p className="notice notice--error" role="alert">Sign-in is off because this copy runs in demo mode. Add the Supabase settings to the local environment to turn it on, or go back to the directory to try the demo.</p>}
          {message && (
            <p className={`notice notice--${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>{message.text}</p>
          )}

          <button className="button button--primary button--wide" type="submit" disabled={!configured || busy}>
            {busy ? (isSignup ? 'Creating account…' : 'Signing in…') : isSignup ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-privacy">Supabase Auth handles your password. This browser never stores it as readable text.</p>
      </div>
    </section>
  )
}
