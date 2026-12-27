// "دكتور البهايم": the little doctor who reacts while solving in instant mode
import { useEffect, useRef, useState } from 'react'
import { src } from '../lib/buddyImages'
import { isMuted, setMuted } from '../lib/sounds'
import { Volume2, VolumeX } from 'lucide-react'
import { shuffleArray } from '../utils/helpers'

export type ReactionKind = 'correct' | 'streak' | 'wrong' | 'wrongAgain' | 'teaseRight' | 'teaseWrong'
export interface Reaction { qid: string; kind: ReactionKind; n: number }

const SAY: Record<ReactionKind | 'hello' | 'think' | 'long' | 'bye' | 'hush' | 'back', string[]> = {
  correct: [
    'أحسنت! إجابة صحيحة!! 🎉', 'برافو عليك! صح 100%! 👍', 'يا سلام! فالح يا معلم! 🧠', 'تمام! كده صح! ✅',
    'ماشي يا دكتور! برافوو! 👨‍⚕️', 'استمر!! 🚀', 'صح يا غالي! يلا اللي بعده! 💪', 'برافو! دي إجابة ممتازة! 🌟',
    'أحسنت! إجابة ذكية! 🤓', 'صح! خلينا نكمل! 🏃‍♂️', 'الله عليك! البهايم كلها فخورة بيك 🐄', 'ده إنت مذاكر من ورانا! 👀',
  ],
  streak: [
    'إيه الحلاوة دي! ورا بعض كده؟ 🔥', 'ولعتهااا! حد يطفيه 🚒', 'امتياز جاي في السكة يا دكتور 😍',
    'كفاية بقى هتعين نفسك معيد! 🎓', 'الجاموسة نفسها سقفتلك 🐃👏',
  ],
  wrong: [
    'للأسف.. إجابة خاطئة! 😅', 'آه.. مش دي الصح! 🤔', 'ياعم دي مش الصح للأسف! 🧐', 'للأسف.. حاول تاني في السؤال اللي بعده! 💪',
    'مش دي.. بس معلش! 😄', 'آه يا حبيبي.. غلط! ❌', 'للأسف مش صح.. استمر معلش! 🚀', 'غلطة بسيطة.. مش مشكلة! 😉',
    'مش دي الإجابة.. بس بردو استمر! 👍', 'ياعم ابوس ايدك ركز بقى شوية!', 'امال مين هيجيب GPA 4 ؟؟! 🤡',
  ],
  wrongAgain: [
    'تاني؟! قلبي مش مستحمل 😭', 'البقرة بتعيط في العيادة دلوقتي 🐄💔', 'إنت بتنقّي الغلط بالعافية؟ 🥲',
    'قوم اغسل وشك وتعالى يا دكتور 🚿', 'يا ابني الحيوانات أمانة في رقبتك! 😩',
  ],
  teaseRight: [
    'يا سلام! أنت صح.. ليه تغيرها؟ 😅', 'هتخسر النقطة دي يا معلم! 😄', 'دي صح.. متخلعش منها! 🤔',
    'يا عمدة أنت صح.. اللي بعده يلا! 😎', 'دي إجابة حلوة.. خليها! 💎', 'أنت صح يا غالي.. ثق في نفسك! 💪',
  ],
  teaseWrong: [
    'اااه يا خلبوص .. كمل يا غاالي يلااا', 'لا لا لا .. لابس لابس يا حلوو 😄', 'مفيش تغيير دلوقتي .. خلاص كدة! 🤷‍♂️',
    'ياعم كده كده جبت العيد .. خلاص يا برنس! 😂', 'ده اختيارك يا معلم .. ما تتندمش! 🎯', 'خلاص يا باشا .. روح للسؤال اللي بعده! 👉',
    'يا عمدة .. ما فيش تعديل بعد كدة! 👑', 'دي إجابتك يا غالي .. اتعلم من أخطائك بقى! ❤️', 'خلصنا.. روح احل الباقي! 🚀',
    'ما تخليش الندم يضايقك .. استمر! 💪', 'أيوة كده.. تعيش و تاخد غيرها! 👍', 'أنت راجل .. ما ترجعش في كلامك! 🦁',
    'خلينا نكمل .. مش وقت التغيير! ⏰',
  ],
  hello: ['ازيك ياعم، ركز بقى كدة و متكسفناش 😎'],
  bye: ['باااااي! 👋'],
  hush: ['حاضر هسكت اهو'],
  back: ['أهلاً ياسيدي، اتفضل خلصنا بقى'],
  think: [
    'خد نفسك.. إنت عارفها 😌', 'اقرا السؤال تاني براحة 👀', 'استبعد اللي مستحيل الأول 🕵️', 'أول إحساس غالبًا بيكون صح 😉',
    'أنا واثق فيك يا دكتور 💪', 'ركز في الكلمة المفتاحية في السؤال 🔑', 'فكر فيها كأن الحالة قدامك في العيادة 🐕',
  ],
  long: [
    'إنت نمت ولا إيه؟ 😴', 'الخروف زهق من الانتظار 🐑', 'اختار حاجة ونتعلم منها، ولا يهمك ❤️', 'لسه بتفكر؟ أنا شعري شاب 👴',
  ],
}

// shuffle bag: everything in a list shows once (random order) before any repeat
const bags = new Map<readonly unknown[], unknown[]>()
function pick<T>(list: T[]): T {
  let bag = bags.get(list) as T[] | undefined
  if (!bag?.length) bags.set(list, (bag = shuffleArray(list)))
  return bag.pop()!
}

type Situation = keyof typeof SAY | 'idle'

// numbers = pictures in src/assets/buddy
const POSES: Record<Situation, number[]> = {
  hello: [12], idle: [0, 2, 13, 14], think: [3, 8, 9], long: [7, 8],
  correct: [4, 5], streak: [5, 2, 9], wrong: [6, 7], wrongAgain: [10, 11],
  teaseRight: [9, 4], teaseWrong: [11, 13, 14], bye: [12], hush: [15], back: [0, 14],
}
const POSE_COUNT = 16

// one motion per situation, played on the same element so he never blinks out
const up = (y: number) => ({ transform: `translateY(${y}px)` })
const turn = (d: number) => ({ transform: `rotate(${d}deg)` })
const sway = (x: number) => ({ transform: `translateX(${x}px)` })
const hop = [up(0), up(-12), up(0), up(-5), up(0)]
const lean = [turn(0), turn(-6), turn(5), turn(-2), turn(0)]
const no = [sway(0), sway(-5), sway(4), sway(-3), sway(2), sway(0)]
const MOVE: Record<Situation, Keyframe[]> = {
  hello: lean, idle: [], think: lean, long: lean, correct: hop, streak: hop,
  wrong: no, wrongAgain: no, teaseRight: lean, teaseWrong: lean, bye: lean, hush: no, back: hop,
}

// Christmas cap: all of December until the Egyptian Christmas (7 January)
const festive = () => { const d = new Date(); return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 7) }

function Cap({ x, y, w, tilt = 0 }: { x: number; y: number; w: number; tilt?: number }) {
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
      <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${w / 56})`}>
        <path d="M-26 9 Q-12 -24 12 -15 Q31 -8 33 14 Q22 0 24 9Z" fill="#dc2626" />
        <rect x="-30" y="4" width="60" height="10" rx="5" fill="#fff" stroke="#cbd5e1" />
        <circle cx="33" cy="16" r="7" fill="#fff" stroke="#cbd5e1" />
      </g>
    </svg>
  )
}

// all poses are stacked and cross-faded, like one character changing expression
function Doctor({ pose }: { pose: number }) {
  return (
    <span className="relative block w-full h-full">
      {Array.from({ length: POSE_COUNT }, (_, i) => (
        <img key={i} src={src(i)} alt="" draggable={false} className="absolute inset-0 w-full h-full"
          style={{ opacity: i === pose ? 1 : 0, transition: i === pose ? 'opacity .18s ease-out' : 'opacity .2s ease-in .12s' }} />
      ))}
      {festive() && <Cap x={50} y={24.5} w={43.1} />}
    </span>
  )
}

const CSS = `
.bd-breathe{animation:bd-breathe 3.6s ease-in-out infinite;transform-origin:50% 100%}
.bd-nod{animation:bd-nod 4.5s ease-in-out infinite}
@keyframes bd-breathe{50%{transform:scale(1.02)}}
@keyframes bd-nod{0%,65%,100%{transform:translateX(0)}82%{transform:translateX(8px)}}
@media (prefers-reduced-motion:reduce){.bd-breathe,.bd-nod{animation:none}}
`

interface Props {
  qid: string
  reaction: Reaction | null
  answered: boolean
  typed: string // essay text: typing restarts the thinking timer
  done: boolean // every question is solved
}

const line = (kind: keyof typeof SAY, id: number) => ({ text: pick(SAY[kind]), kind: kind as Situation, pose: pick(POSES[kind]), id })

export default function Buddy({ qid, reaction, answered, typed, done }: Props) {
  const [say, setSay] = useState<{ text: string; kind: Situation; pose: number; id: number } | null>(() => line('hello', 0))
  // tap him: he complains (leaving), then waits peeking from the side (away)
  const [state, setState] = useState<'here' | 'leaving' | 'away'>('here')

  useEffect(() => {
    if (state === 'here' && reaction && reaction.qid === qid) setSay(line(reaction.kind, reaction.n))
  }, [reaction?.n])

  // thinking too long: encourage after 10s, again after 30s
  useEffect(() => {
    if (answered || state !== 'here') return
    const timers = [
      window.setTimeout(() => setSay(line('think', Date.now())), 10000),
      window.setTimeout(() => setSay(line('long', Date.now())), 30000),
    ]
    return () => timers.forEach(clearTimeout)
  }, [qid, answered, typed, state])

  // last question solved: let the reaction show, then wave goodbye
  useEffect(() => {
    if (!done || state !== 'here') return
    const t = window.setTimeout(() => setSay(line('bye', Date.now())), 1800)
    return () => clearTimeout(t)
  }, [done])

  useEffect(() => {
    if (state !== 'leaving') return
    const t = window.setTimeout(() => { setState('away'); setSay(null) }, 1800)
    return () => clearTimeout(t)
  }, [state])

  const hush = () => {
    if (state !== 'here') return
    setState('leaving')
    setSay(line('hush', Date.now()))
  }
  const comeBack = () => {
    setState('here')
    setSay(line('back', Date.now()))
  }

  // bubble disappears by itself so it never stays over the answers
  useEffect(() => {
    if (!say) return
    const t = window.setTimeout(() => setSay(null), 5000)
    return () => clearTimeout(t)
  }, [say])

  const [idlePose, setIdlePose] = useState(() => pick(POSES.idle))
  useEffect(() => {
    const t = window.setInterval(() => setIdlePose(pick(POSES.idle)), 10000)
    return () => clearInterval(t)
  }, [])
  const [muted, setMutedState] = useState(isMuted)
  const toggleMute = () => { setMuted(!muted); setMutedState(!muted) }
  const pose = say?.pose ?? idlePose
  const away = state === 'away'

  const moveRef = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!say || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    moveRef.current?.animate(MOVE[say.kind], { duration: say.kind === 'idle' ? 0 : 800, easing: 'ease-in-out' })
  }, [say?.id])

  // keeps the words in the bubble while it fades out
  const lastText = useRef('')
  if (say) lastText.current = say.text

  const slide = 'transition-[transform,opacity] duration-500 ease-[cubic-bezier(.34,1.2,.64,1)]'
  return (
    <>
      <style>{CSS}</style>
      <div className="fixed z-30 bottom-[5.5rem] right-2 flex items-end gap-1 pointer-events-none" dir="rtl">
        <button onClick={hush} tabIndex={away ? -1 : 0} aria-label="دكتور البهايم"
          className={`flex flex-col items-center shrink-0 ${slide} ${away ? 'translate-x-[130%] opacity-0' : 'pointer-events-auto'}`}>
          <span ref={moveRef} className="block w-[6.5rem] h-[6.5rem]">
            <span className="bd-breathe block w-full h-full drop-shadow-lg"><Doctor pose={pose} /></span>
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-700 text-white whitespace-nowrap">دكتور البهايم</span>
        </button>
        <button onClick={toggleMute} tabIndex={away ? -1 : 0} aria-label={muted ? 'شغّل الصوت' : 'اقفل الصوت'}
          className={`absolute bottom-0 right-[6.75rem] p-1.5 rounded-full bg-white border border-slate-200 shadow text-slate-600 ${away ? 'opacity-0' : 'pointer-events-auto'}`}>
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <p aria-live="polite" className={`mb-10 max-w-[13rem] px-3 py-2 rounded-2xl rounded-br-sm bg-white border-2 border-emerald-200 shadow-lg text-sm font-semibold text-slate-800 leading-relaxed origin-bottom-right transition-all duration-300 ease-out ${say && !away ? 'opacity-100 scale-100' : 'opacity-0 scale-75 translate-y-2'}`}>
          {lastText.current}
        </p>
      </div>

      <button onClick={comeBack} tabIndex={away ? 0 : -1} aria-label="رجّع دكتور البهايم"
        className={`fixed z-30 bottom-[5.5rem] right-0 w-24 h-24 ${slide} ${away ? '' : 'translate-x-[110%] opacity-0 pointer-events-none'}`}>
        <span className="bd-nod relative block w-full h-full drop-shadow-lg">
          <img src={src('peek')} alt="" className="w-full h-full" />
          {festive() && <Cap x={56} y={2} w={52} tilt={-25} />}
        </span>
      </button>
    </>
  )
}
