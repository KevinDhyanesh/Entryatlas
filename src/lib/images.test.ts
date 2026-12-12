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
    for (const file of files) {
      if (file.endsWith('.jpg')) expect(files).toContain(file.replace(/\.jpg$/, '.avif'))
    }
    for (const building of demoBuildings) {
      const path = avifPath(building.imagePath)
      if (path) expect(files).toContain(path.replace('/images/', ''))
    }
  })
})
