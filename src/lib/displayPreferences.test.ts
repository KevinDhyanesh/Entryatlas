import { describe, expect, it } from 'vitest'
import { parseTextScale, parseThemeChoice, resolveTheme, stepTextScale, toggleThemeChoice } from './displayPreferences'
import css from '../styles.css?raw'

describe('theme', () => {
  it('follows the system when nothing is saved', () => {
    expect(resolveTheme(null, 'dark')).toBe('dark')
    expect(resolveTheme(null, 'light')).toBe('light')
  })

  it('keeps a saved choice over the system setting', () => {
    expect(resolveTheme('light', 'dark')).toBe('light')
  })

  it('ignores anything saved that is not a theme', () => {
    expect(parseThemeChoice('dark')).toBe('dark')
    expect(parseThemeChoice('system')).toBeNull()
    expect(parseThemeChoice(null)).toBeNull()
  })

  it('saves the opposite of the system, and clears the choice when switching back', () => {
    expect(toggleThemeChoice(null, 'light')).toBe('dark')
    expect(toggleThemeChoice('dark', 'light')).toBeNull()
    expect(toggleThemeChoice(null, 'dark')).toBe('light')
    expect(toggleThemeChoice('light', 'dark')).toBeNull()
  })
})

describe('text size', () => {
  it('reads saved sizes, snapping old page-zoom values to the nearest step', () => {
    expect(parseTextScale('1.25')).toBe(1.25)
    expect(parseTextScale('0.85')).toBe(0.9)
    expect(parseTextScale('1.2')).toBe(1.25)
    expect(parseTextScale('1.05')).toBe(1)
  })

  it('falls back to 100% for missing or broken values', () => {
    expect(parseTextScale(null)).toBe(1)
    expect(parseTextScale('')).toBe(1)
    expect(parseTextScale('large')).toBe(1)
    expect(parseTextScale('-2')).toBe(1)
  })

  it('steps through the sizes and stops at either end', () => {
    expect(stepTextScale(1, 1)).toBe(1.1)
    expect(stepTextScale(1.1, 1)).toBe(1.25)
    expect(stepTextScale(1.6, 1)).toBe(1.6)
    expect(stepTextScale(1, -1)).toBe(0.9)
    expect(stepTextScale(0.9, -1)).toBe(0.9)
  })
})

describe('stylesheet', () => {
  it('sets every font size in rem or from a token, never in px', () => {
    expect(css.match(/font-size:[^;}]*\dpx/g) ?? []).toEqual([])
  })
})
