/*
 * Display preferences: colour theme and text size.
 *
 * Theme: with no saved choice the page follows the operating system's light or
 * dark setting, and keeps following it if it changes. Pressing the theme button
 * saves a choice; pressing it back to whatever the system shows clears the
 * choice, so the page follows the system again.
 *
 * Text size: a scale on the root font size. Every font size in the stylesheet is
 * in rem, so the scale (and the browser's own default text size) resizes the
 * text and the layout reflows, instead of zooming the whole page.
 */

export type Theme = 'light' | 'dark'

export const THEME_KEY = 'entryatlas-theme'
export const TEXT_SCALE_KEY = 'entryatlas-text-scale'
/** Saved by earlier versions, which zoomed the whole page (0.85 to 1.2). */
export const LEGACY_ZOOM_KEY = 'entryatlas-zoom'

export const TEXT_SCALES = [0.9, 1, 1.1, 1.25, 1.4, 1.6] as const

export function parseThemeChoice(value: string | null): Theme | null {
  return value === 'light' || value === 'dark' ? value : null
}

export function resolveTheme(choice: Theme | null, systemTheme: Theme): Theme {
  return choice ?? systemTheme
}

/** The saved choice after the theme button is pressed. */
export function toggleThemeChoice(choice: Theme | null, systemTheme: Theme): Theme | null {
  const next: Theme = resolveTheme(choice, systemTheme) === 'dark' ? 'light' : 'dark'
  return next === systemTheme ? null : next
}

/** Snaps a saved value to the nearest step; anything unreadable is 100%. */
export function parseTextScale(value: string | null): number {
  const scale = Number(value)
  if (value === null || value === '' || !Number.isFinite(scale) || scale <= 0) return 1
  return TEXT_SCALES.reduce((best, step) => (Math.abs(step - scale) < Math.abs(best - scale) ? step : best), 1)
}

export function stepTextScale(scale: number, direction: 1 | -1): number {
  const index = TEXT_SCALES.indexOf(parseTextScale(String(scale)) as (typeof TEXT_SCALES)[number])
  const next = Math.min(TEXT_SCALES.length - 1, Math.max(0, index + direction))
  return TEXT_SCALES[next]
}

export const MIN_TEXT_SCALE = TEXT_SCALES[0]
export const MAX_TEXT_SCALE = TEXT_SCALES[TEXT_SCALES.length - 1]

export function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false
}

export function loadDisplayPreferences(): { themeChoice: Theme | null; textScale: number } {
  try {
    const storage = window.localStorage
    const saved = storage.getItem(TEXT_SCALE_KEY) ?? storage.getItem(LEGACY_ZOOM_KEY)
    return {
      themeChoice: parseThemeChoice(storage.getItem(THEME_KEY)),
      textScale: parseTextScale(saved),
    }
  } catch {
    return { themeChoice: null, textScale: 1 }
  }
}

export function saveDisplayPreferences(themeChoice: Theme | null, textScale: number) {
  try {
    const storage = window.localStorage
    if (themeChoice) storage.setItem(THEME_KEY, themeChoice)
    else storage.removeItem(THEME_KEY)
    storage.setItem(TEXT_SCALE_KEY, String(textScale))
    storage.removeItem(LEGACY_ZOOM_KEY)
  } catch {
    // Display controls still work for this session if browser storage is unavailable.
  }
}
