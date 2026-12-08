import { IconMinus, IconMoon, IconPlus, IconSun } from '@tabler/icons-react'

type AppearanceControlsProps = {
  theme: 'light' | 'dark'
  zoom: number
  onThemeChange: (theme: 'light' | 'dark') => void
  onZoomChange: (zoom: number) => void
}

export function AppearanceControls({ theme, zoom, onThemeChange, onZoomChange }: AppearanceControlsProps) {
  return (
    <div className="appearance-controls" role="group" aria-label="Display settings">
      <button
        className="appearance-button"
        type="button"
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')}
      >
        {theme === 'dark' ? <IconSun size={18} stroke={1.75} aria-hidden="true" /> : <IconMoon size={18} stroke={1.75} aria-hidden="true" />}
      </button>
      <span className="appearance-divider" aria-hidden="true" />
      <button
        className="appearance-button"
        type="button"
        aria-label="Make text smaller"
        title="Make text smaller"
        disabled={zoom <= 0.85}
        onClick={() => onZoomChange(Math.max(0.85, Number((zoom - 0.05).toFixed(2))))}
      >
        <IconMinus size={18} stroke={1.75} aria-hidden="true" />
      </button>
      <span className="zoom-value" aria-live="polite" aria-label={`Text size ${Math.round(zoom * 100)}%`}>{Math.round(zoom * 100)}%</span>
      <button
        className="appearance-button"
        type="button"
        aria-label="Make text larger"
        title="Make text larger"
        disabled={zoom >= 1.2}
        onClick={() => onZoomChange(Math.min(1.2, Number((zoom + 0.05).toFixed(2))))}
      >
        <IconPlus size={18} stroke={1.75} aria-hidden="true" />
      </button>
    </div>
  )
}
