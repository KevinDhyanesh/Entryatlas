import { describe, expect, it } from 'vitest'
import { demoBuildings } from '../data/buildings'
import { avifPath } from './images'

describe('avifPath', () => {
  it('points a building illustration at its AVIF copy', () => {
    expect(avifPath('/images/north-library.jpg')).toBe('/images/north-library.avif')
  })

  it('leaves other pictures alone', () => {
    expect(avifPath('')).toBeNull()
    expect(avifPath('https://example.test/photo.jpg')).toBeNull()
    expect(avifPath('/images/sub/photo.jpg')).toBeNull()
  })

  it('has an AVIF copy for every illustration, so no picture goes missing', () => {
    // File names in public/images, from Vite's glob (lazy, so nothing is loaded).
    const files = new Set(
      Object.keys(import.meta.glob('../../public/images/*.{jpg,avif}')).map((path) => path.split('/').pop() ?? ''),
    )
    expect(files.size).toBeGreaterThan(0)
    const jpegs = [...files].filter((file) => file.endsWith('.jpg'))
    const missingForJpegs = jpegs.filter((file) => !files.has(file.replace(/\.jpg$/, '.avif')))
    expect(missingForJpegs).toEqual([])
    const missingForBuildings = demoBuildings
      .map((building) => avifPath(building.imagePath))
      .filter((path): path is string => path !== null)
      .filter((path) => !files.has(path.replace('/images/', '')))
    expect(missingForBuildings).toEqual([])
  })
})
