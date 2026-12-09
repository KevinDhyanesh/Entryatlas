import { useEffect, useState } from 'react'
import {
  loadDisplayPreferences,
  resolveTheme,
  saveDisplayPreferences,
  systemPrefersDark,
  toggleThemeChoice,
  type Theme,
} from '../lib/displayPreferences'

/** Theme and text size: follows the system theme until the person picks one. */
export function useDisplayPreferences() {
  const [initialPreferences] = useState(loadDisplayPreferences)
  const [themeChoice, setThemeChoice] = useState<Theme | null>(initialPreferences.themeChoice)
  const [systemTheme, setSystemTheme] = useState<Theme>(() => (systemPrefersDark() ? 'dark' : 'light'))
  const [textScale, setTextScale] = useState(initialPreferences.textScale)
  const theme = resolveTheme(themeChoice, systemTheme)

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

  return {
    theme,
    textScale,
    setTextScale,
    toggleTheme: () => setThemeChoice((choice) => toggleThemeChoice(choice, systemTheme)),
  }
}
