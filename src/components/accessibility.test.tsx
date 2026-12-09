import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AppearanceControls } from './AppearanceControls'
import { AuthPage } from './AuthPage'
import { NeedsSelector } from './NeedsSelector'
import { StatusLegend } from './StatusLegend'

const noop = async () => {}

const renderAuth = (mode: 'login' | 'signup') =>
  renderToStaticMarkup(
    <AuthPage mode={mode} busy={false} configured message={null} onModeChange={() => {}} onSubmit={noop} />,
  )

describe('AuthPage', () => {
  it('switches between sign in and sign up with plain links, not half-built tabs', () => {
    const html = renderAuth('login')
    expect(html).not.toContain('role="tab')
    expect(html).toContain('<nav class="auth-tabs" aria-label="Account access">')
    expect(html).toContain('<a href="#/login" aria-current="page">Sign in</a>')
    expect(html).toContain('<a href="#/signup">Create account</a>')
  })

  it('marks the sign-up link as the current page on the sign-up form', () => {
    const html = renderAuth('signup')
    expect(html).toContain('<a href="#/signup" aria-current="page">Create account</a>')
    expect(html).toContain('aria-label="Create account"')
  })

  it('links back to the public directory, since reading needs no account', () => {
    expect(renderAuth('login')).toContain('<a href="#/directory">read the campus directory</a>')
  })
})

describe('NeedsSelector', () => {
  it('does not hide information in title tooltips', () => {
    const html = renderToStaticMarkup(<NeedsSelector selectedNeeds={[]} onChange={() => {}} />)
    expect(html).not.toContain('title=')
  })
})

describe('AppearanceControls', () => {
  it('announces the text size with real text, not an aria-label on a span', () => {
    const html = renderToStaticMarkup(
      <AppearanceControls theme="light" textScale={1.1} onThemeToggle={() => {}} onTextScaleChange={() => {}} />,
    )
    expect(html).toContain('role="group" aria-label="Display settings"')
    expect(html).toContain('<span class="zoom-value" aria-live="polite"><span class="visually-hidden">Text size </span>110%</span>')
  })
})

describe('StatusLegend', () => {
  it('shows all three status meanings as visible text', () => {
    const html = renderToStaticMarkup(<StatusLegend />)
    expect(html).not.toContain('role="tooltip"')
    expect(html).toContain('aria-labelledby="status-legend-title"')
    for (const label of ['Verified', 'Reported', 'Unknown']) expect(html).toContain(label)
    expect(html).toContain('This does not mean yes or no.')
  })
})
