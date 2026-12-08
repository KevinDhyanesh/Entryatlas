import { IconMinus, IconMoon, IconPlus, IconSun } from '@tabler/icons-react'
import { MAX_TEXT_SCALE, MIN_TEXT_SCALE, stepTextScale, type Theme } from '../lib/displayPreferences'

type AppearanceControlsProps = {
  theme: Theme
  textScale: number
  onThemeToggle: () => void
  onTextScaleChange: (textScale: number) => void
}

export function AppearanceControls({ theme, textScale, onThemeToggle, onTextScaleChange }: AppearanceControlsProps) {
  const otherTheme = theme === 'dark' ? 'light' : 'dark'
  return (
    <div className="appearance-controls" role="group" aria-label="Display settings">
      <button
        className="appearance-button"
        type="button"
        aria-label={`Switch to ${otherTheme} mode`}
        title={`Switch to ${otherTheme} mode`}
        onClick={onThemeToggle}
      >
        {theme === 'dark' ? <IconSun size={18} stroke={1.75} aria-hidden="true" /> : <IconMoon size={18} stroke={1.75} aria-hidden="true" />}
      </button>
      <span className="appearance-divider" aria-hidden="true" />
      <button
        className="appearance-button"
        type="button"
        aria-label="Make text smaller"
        title="Make text smaller"
        disabled={textScale <= MIN_TEXT_SCALE}
        onClick={() => onTextScaleChange(stepTextScale(textScale, -1))}
      >
        <IconMinus size={18} stroke={1.75} aria-hidden="true" />
      </button>
      <span className="zoom-value" aria-live="polite"><span className="visually-hidden">Text size </span>{Math.round(textScale * 100)}%</span>
      <button
        className="appearance-button"
        type="button"
        aria-label="Make text larger"
        title="Make text larger"
        disabled={textScale >= MAX_TEXT_SCALE}
        onClick={() => onTextScaleChange(stepTextScale(textScale, 1))}
      >
        <IconPlus size={18} stroke={1.75} aria-hidden="true" />
      </button>
    </div>
  )
}
