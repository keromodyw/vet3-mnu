// Imported by main.tsx: every picture of the doctor is downloaded as soon as the site opens
// and kept in memory, so nothing can go missing in the middle of an exam (even if the net drops).
import { useEffect, useState } from 'react'

const FILES = import.meta.glob('../assets/buddy/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const memory: Record<string, string> = {}

export const src = (i: number | 'peek' | 'peek2') => {
  const url = FILES[`../assets/buddy/${i}.webp`]
  return memory[url] || url
}

// retries until it works: a weak connection only delays the doctor
async function load(url: string, wait = 1000): Promise<void> {
  try {
    const res = await fetch(url)
    if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) throw new Error(url)
    const blob = URL.createObjectURL(await res.blob())
    const img = new Image()
    img.src = blob
    await img.decode().catch(() => {})
    memory[url] = blob
  } catch {
    await new Promise((done) => setTimeout(done, wait))
    return load(url, Math.min(wait * 2, 15000))
  }
}

let done = false
const all = Promise.all(Object.values(FILES).map((url) => load(url))).then(() => { done = true })

export function useBuddyReady() {
  const [ready, setReady] = useState(done)
  useEffect(() => { all.then(() => setReady(true)) }, [])
  return ready
}
