// Short sounds made in the browser (no audio files).
// iPhone: the "ambient" session follows the silent switch. Android gives websites no way to
// read silent/vibrate mode (sound follows media volume), so there is also a mute button.
const KEY = 'buddy_muted'
let ctx: AudioContext | null = null

export const isMuted = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
export const setMuted = (m: boolean) => { try { localStorage.setItem(KEY, m ? '1' : '0') } catch { /* storage blocked */ } }

export type Sound = 'correct' | 'streak' | 'wrong' | 'tease'
// notes as [frequency, start second]
const NOTES: Record<Sound, [number, number][]> = {
  correct: [[659, 0], [988, 0.09]],
  streak: [[523, 0], [659, 0.08], [784, 0.16], [1047, 0.24]],
  wrong: [[311, 0], [233, 0.16]],
  tease: [[587, 0], [494, 0.07]],
}

// must be called from a tap or key press, or the browser stays silent
export function playSound(sound: Sound) {
  if (isMuted()) return
  try {
    const session = (navigator as { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'ambient'
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume()
    for (const [freq, at] of NOTES[sound]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = ctx.currentTime + at
      osc.type = sound === 'wrong' ? 'triangle' : 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.3)
    }
  } catch { /* no audio support */ }
}
