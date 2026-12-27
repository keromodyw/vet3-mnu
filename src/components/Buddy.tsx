// "دكتور البهايم": the little doctor who reacts while solving in instant mode
import { useEffect, useRef, useState } from 'react'
import { src } from '../lib/buddyImages'
import { shuffleArray } from '../utils/helpers'

export type ReactionKind = 'correct' | 'streak' | 'wrong' | 'wrongAgain' | 'teaseRight' | 'teaseWrong'
export interface Reaction { qid: string; kind: ReactionKind; n: number }

const SAY: Record<ReactionKind | 'hello' | 'think' | 'long' | 'bye' | 'hush' | 'back' | 'drag' | 'cheat', string[]> = {
  correct: [
    'أحسنت! إجابة صحيحة!! 🎉', 'برافو عليك! صح 100%! 👍', 'يا سلام! فالح يا معلم! 🧠', 'تمام! كده صح! ✅',
    'ماشي يا دكتور! برافوو! 👨‍⚕️', 'استمر!! 🚀', 'صح يا غالي! يلا اللي بعده! 💪', 'برافو! دي إجابة ممتازة! 👏',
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
  cheat: ['جاوب الأول يا نصاب 😏'],
  hello: ['ازيك ياعم، ركز بقى كدة و متكسفناش 😎'],
  bye: ['باااااي! 👋'],
  hush: ['حاضر هسكت اهو', 'بتخرسني يعني؟ ماااشي يا لمبي'],
  drag: ['بتعمل ايه يا مجنون؟!'],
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
  cheat: [25], hello: [12, 16, 40], idle: [0, 1, 12, 16, 22, 29, 38], think: [3, 8, 9, 20, 24], long: [7, 8, 33],
  correct: [4, 5, 17, 18, 21, 39], streak: [5, 2, 9, 17, 18, 19, 39], wrong: [6, 7, 26, 37], wrongAgain: [10, 11, 27, 37],
  teaseRight: [9, 4, 17, 22], teaseWrong: [11, 13, 25, 34, 37], bye: [12, 40], hush: [15, 31, 32], back: [0, 16, 34, 40], drag: [10, 11, 26, 28],
}
const POSE_COUNT = 41

// lines that always come with their own picture
const OWN_POSE: Record<string, number> = {
  'الله عليك! البهايم كلها فخورة بيك 🐄': 30,
  'لسه بتفكر؟ أنا شعري شاب 👴': 35,
  'البقرة بتعيط في العيادة دلوقتي 🐄💔': 36,
  'إنت نمت ولا إيه؟ 😴': 33,
  'استمر!! 🚀': 23,
  'صح! خلينا نكمل! 🏃‍♂️': 23,
  'امتياز جاي في السكة يا دكتور 😍': 19,
  'كفاية بقى هتعين نفسك معيد! 🎓': 19,
  'تاني؟! قلبي مش مستحمل 😭': 27,
  'ياعم ابوس ايدك ركز بقى شوية!': 37,
  'حاضر هسكت اهو': 32,
  'بتخرسني يعني؟ ماااشي يا لمبي': 25,
}

// one motion per situation, played on the same element so he never blinks out
const up = (y: number) => ({ transform: `translateY(${y}px)` })
const turn = (d: number) => ({ transform: `rotate(${d}deg)` })
const sway = (x: number) => ({ transform: `translateX(${x}px)` })
const hop = [up(0), up(-12), up(0), up(-5), up(0)]
const lean = [turn(0), turn(-6), turn(5), turn(-2), turn(0)]
const no = [sway(0), sway(-5), sway(4), sway(-3), sway(2), sway(0)]
const MOVE: Record<Situation, Keyframe[]> = {
  cheat: no, hello: lean, idle: [], think: lean, long: lean, correct: hop, streak: hop,
  wrong: no, wrongAgain: no, teaseRight: lean, teaseWrong: lean, bye: lean, hush: no, back: hop, drag: lean,
}

// all poses are stacked and cross-faded, like one character changing expression
function Doctor({ pose }: { pose: number }) {
  return (
    <span className="relative block w-full h-full">
      {Array.from({ length: POSE_COUNT }, (_, i) => (
        <img key={i} src={src(i)} alt="" draggable={false} className="absolute inset-0 w-full h-full"
          style={{ opacity: i === pose ? 1 : 0, transition: i === pose ? 'opacity .18s ease-out' : 'opacity .2s ease-in .12s' }} />
      ))}
    </span>
  )
}

const CSS = `
.bd-nosel,.bd-nosel *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.bd-nosel img{pointer-events:none;-webkit-user-drag:none}
.bd-breathe{animation:bd-breathe 3.6s ease-in-out infinite;transform-origin:50% 100%}
.bd-nod{animation:bd-nod 8s ease-in-out infinite}
@keyframes bd-breathe{50%{transform:scale(1.02)}}
@keyframes bd-nod{0%,65%,100%{transform:translateX(0)}82%{transform:translateX(3px)}}
@media (prefers-reduced-motion:reduce){.bd-breathe,.bd-nod{animation:none}}
`

interface Props {
  qid: string
  reaction: Reaction | null
  answered: boolean
  typed: string // essay text: typing restarts the thinking timer
  done: boolean // every question is solved
  onExplain: () => void // long press
}

const line = (kind: keyof typeof SAY, id: number) => {
  const text = pick(SAY[kind])
  return { text, kind: kind as Situation, pose: OWN_POSE[text] ?? pick(POSES[kind]), id }
}

export default function Buddy({ qid, reaction, answered, typed, done, onExplain }: Props) {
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

  // drag him anywhere on screen; a tap without moving still hushes him
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [bubble, setBubble] = useState({ right: false, width: 208 }) // which side has room
  const drag = useRef<{ px: number; py: number; x: number; y: number; box: DOMRect } | null>(null)
  const dragged = useRef(false)

  const hold = useRef(0)
  const stopHold = () => clearTimeout(hold.current)
  useEffect(() => stopHold, [qid])

  const dragStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    dragged.current = false
    if (state !== 'here' || !e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y, box: e.currentTarget.getBoundingClientRect() }
    stopHold()
    hold.current = window.setTimeout(() => {
      dragged.current = true // so releasing doesn't hush him
      drag.current = null
      if (answered) onExplain()
      else setSay(line('cheat', Date.now()))
    }, 500)
  }
  const dragMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    let dx = e.clientX - d.px, dy = e.clientY - d.py
    if (!dragged.current) {
      if (Math.hypot(dx, dy) < 8) return // finger wobble, still a tap
      dragged.current = true
      stopHold()
      setSay(line('drag', Date.now()))
    }
    const { clientWidth: vw, clientHeight: vh } = document.documentElement
    dx = Math.max(-d.box.left, Math.min(vw - d.box.right, dx))
    dy = Math.max(-d.box.top, Math.min(vh - d.box.bottom, dy))
    setPos({ x: d.x + dx, y: d.y + dy })
    const left = d.box.left + dx
    const right = left + d.box.width / 2 < vw / 2
    setBubble({ right, width: Math.min(208, (right ? vw - left - d.box.width : left) - 8) })
  }
  const dragEnd = () => { stopHold(); drag.current = null }

  // screen rotated or resized: go back to the corner so he is never off screen
  useEffect(() => {
    const reset = () => { setPos({ x: 0, y: 0 }); setBubble({ right: false, width: 208 }) }
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])

  const hush = (e: React.MouseEvent) => {
    if (state !== 'here' || (dragged.current && e.detail !== 0)) return
    setState('leaving')
    setPeek(peek === 'peek' ? 'peek2' : 'peek')
    setSay(line('hush', Date.now()))
  }
  const [peek, setPeek] = useState<'peek' | 'peek2'>('peek2')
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
      <div className="bd-nosel fixed z-30 bottom-[5.5rem] right-2 pointer-events-none" dir="rtl" onContextMenu={(e) => e.preventDefault()}
        style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}>
        <button onClick={hush} tabIndex={away ? -1 : 0} aria-label="دكتور البهايم"
          onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd} onContextMenu={(e) => e.preventDefault()}
          className={`flex flex-col items-center touch-none select-none cursor-grab active:cursor-grabbing [-webkit-touch-callout:none] ${slide} ${away ? 'translate-x-[130%] opacity-0' : 'pointer-events-auto'}`}>
          <span ref={moveRef} className="block w-[6.5rem] h-[6.5rem]">
            <span className="bd-breathe block w-full h-full drop-shadow-lg"><Doctor pose={pose} /></span>
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-700 text-white whitespace-nowrap">دكتور البهايم</span>
        </button>
        <p aria-live="polite" style={{ maxWidth: bubble.width }}
          className={`absolute bottom-10 w-max px-3 py-2 rounded-2xl bg-white border-2 border-emerald-200 shadow-lg text-sm font-semibold text-slate-800 leading-relaxed transition-[opacity,transform] duration-300 ease-out ${bubble.right ? 'left-full rounded-bl-sm origin-bottom-left' : 'right-full rounded-br-sm origin-bottom-right'} ${say && !away ? 'opacity-100 scale-100' : 'opacity-0 scale-75 translate-y-2'}`}>
          {lastText.current}
        </p>
      </div>

      <button onClick={comeBack} tabIndex={away ? 0 : -1} aria-label="رجّع دكتور البهايم"
        className={`fixed z-30 bottom-[5.5rem] right-0 w-16 h-16 ${slide} ${away ? '' : 'translate-x-[110%] opacity-0 pointer-events-none'}`}>
        <span className="bd-nod relative block w-full h-full drop-shadow-lg">
          <img src={src(peek)} alt="" className="w-full h-full" />
        </span>
      </button>
    </>
  )
}
