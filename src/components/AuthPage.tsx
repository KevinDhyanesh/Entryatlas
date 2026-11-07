import { useState, type FormEvent } from 'react'
import { IconArrowRight, IconEye, IconEyeOff, IconLock, IconMail } from '@tabler/icons-react'

export type AuthMode = 'login' | 'signup'

type AuthPageProps = {
  mode: AuthMode
  busy: boolean
  configured: boolean
  message: string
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

  return (
    <section className="auth-page" aria-labelledby="auth-title">
      <div className="auth-copy">
        <p className="eyebrow">CEDAR BAY UNIVERSITY</p>
        <h1>Know the entrance before you arrive.</h1>
        <p>Find useful building and entrance details before you set out, with information designed around access needs.</p>
        <div className="auth-trust-note">
          <span className="auth-trust-mark" aria-hidden="true">EA</span>
          <span>Clear access details. Better prepared visits.</span>
        </div>
      </div>

      <div className="auth-card">
        <div className="auth-card-heading">
          <p className="eyebrow">ENTRYATLAS ACCOUNT</p>
          <h2 id="auth-title">{isSignup ? 'Create your account' : 'Welcome back'}</h2>
          <p>{isSignup ? 'Sign up to explore campus entrance information.' : 'Sign in to continue to the campus directory.'}</p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" role="tab" aria-selected={!isSignup} onClick={() => onModeChange('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={isSignup} onClick={() => onModeChange('signup')}>Create account</button>
        </div>

        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <label htmlFor="account-email">Email address</label>
          <div className="auth-input-wrap">
            <IconMail size={18} aria-hidden="true" />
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
            <IconLock size={18} aria-hidden="true" />
            <input
              id="account-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'}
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
              {showPassword ? <IconEyeOff size={18} aria-hidden="true" /> : <IconEye size={18} aria-hidden="true" />}
            </button>
          </div>

          {isSignup && <p className="auth-hint">Use a password with at least 8 characters.</p>}
          {!configured && <p className="auth-message auth-message--error" role="alert">Account access needs Supabase settings in the local environment before anyone can sign in.</p>}
          {message && <p className="auth-message" role="status">{message}</p>}

          <button className="auth-submit" type="submit" disabled={!configured || busy}>
            {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
            {!busy && <IconArrowRight size={18} aria-hidden="true" />}
          </button>
        </form>
        <p className="auth-privacy">Your password is handled securely by Supabase Auth and is never saved in this browser as readable text.</p>
      </div>
    </section>
  )
}
