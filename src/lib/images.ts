/**
 * The AVIF copy of a building illustration in public/images, or null for any
 * other picture. scripts/optimize-images.py writes one next to every JPEG
 * there; browsers without AVIF fall back to the JPEG.
 */
export function avifPath(imagePath: string): string | null {
  return /^\/images\/[^/]+\.jpe?g$/.test(imagePath) ? imagePath.replace(/\.jpe?g$/, '.avif') : null
}
