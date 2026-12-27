// Imported by main.tsx so the doctor's pictures download and decode as soon as the site opens.
const FILES = import.meta.glob('../assets/buddy/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export const src = (i: number | 'peek' | 'peek2') => FILES[`../assets/buddy/${i}.webp`]

// kept in an array so the browser doesn't throw the decoded images away
export const preloaded = Object.values(FILES).map((url) => {
  const img = new Image()
  img.src = url
  img.decode?.().catch(() => {})
  return img
})
