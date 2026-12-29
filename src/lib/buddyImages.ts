// Imported by main.tsx so the doctor's pictures download and decode as soon as the site opens.
const FILES = import.meta.glob('../assets/buddy/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export const src = (i: number | 'peek' | 'peek2') => FILES[`../assets/buddy/${i}.webp`]

// download them in the background after the page is ready (kept so they stay cached)
export const preloaded: HTMLImageElement[] = []
window.setTimeout(() => Object.values(FILES).forEach((url) => {
  const img = new Image()
  img.src = url
  preloaded.push(img)
}), 2500)
