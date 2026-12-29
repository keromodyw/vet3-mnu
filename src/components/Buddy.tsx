// "دكتور البهايم": the little doctor who reacts while solving in instant mode
import { useEffect, useRef, useState } from 'react'
import { src, useBuddyReady } from '../lib/buddyImages'
import { shuffleArray } from '../utils/helpers'

export type ReactionKind = 'correct' | 'streak' | 'wrong' | 'wrongAgain' | 'teaseRight' | 'teaseWrong'
export interface Reaction { qid: string; kind: ReactionKind; n: number }

type Say = keyof typeof MOVE

// [picture, sentence]: picture N is src/assets/buddy/N.webp (order in the poses manifest)
const SAY: Record<Exclude<Say, 'idle'>, [number, string][]> = {
  correct: [
    [3, 'أحسنت! إجابة صحيحة!! 🎉'],
    [4, 'برافو عليك! صح 100%! 👍'],
    [5, 'يا سلام! فالح يا معلم! 🧠'],
    [6, 'تمام! كده صح! ✅'],
    [7, 'ماشي يا دكتور! برافوو! 👨‍⚕️'],
    [8, 'استمر!! 🚀'],
    [9, 'صح يا غالي! يلا اللي بعده! 💪'],
    [10, 'برافو! دي إجابة ممتازة! 👏'],
    [11, 'أحسنت! إجابة ذكية! 🤓'],
    [12, 'صح! خلينا نكمل! 🏃‍♂️'],
    [13, 'الله عليك! البهايم كلها فخورة بيك 🐄'],
    [14, 'ده إنت مذاكر من ورانا! 👀'],
    [15, 'برافو! دي إجابة ممتازة! 👏'],
  ],
  streak: [
    [16, 'إيه الحلاوة دي! ورا بعض كده؟ 🔥'],
    [17, 'ولعتهااا! حد يطفيه 🚒'],
    [18, 'امتياز جاي في السكة يا دكتور 😍'],
    [19, 'كفاية بقى هتعين نفسك معيد! 🎓'],
    [20, 'الجاموسة نفسها سقفتلك 🐃👏'],
  ],
  wrong: [
    [21, 'للأسف.. إجابة خاطئة! 😅'],
    [22, 'آه.. مش دي الصح! 🤔'],
    [23, 'ياعم دي مش الصح للأسف! 🧐'],
    [24, 'للأسف.. حاول تاني في السؤال اللي بعده! 💪'],
    [25, 'مش دي.. بس معلش! 😄'],
    [26, 'آه يا حبيبي.. غلط! ❌'],
    [27, 'للأسف مش صح.. استمر معلش! 🚀'],
    [28, 'غلطة بسيطة.. مش مشكلة! 😉'],
    [29, 'مش دي الإجابة.. بس بردو استمر! 👍'],
    [30, 'ياعم ابوس ايدك ركز بقى شوية!'],
    [31, 'امال مين هيجيب GPA 4 ؟؟! 🤡'],
    [32, 'للأسف.. حاول تاني في السؤال اللي بعده! 💪'],
  ],
  wrongAgain: [
    [33, 'تاني؟! قلبي مش مستحمل 😭'],
    [34, 'البقرة بتعيط في العيادة دلوقتي 🐄💔'],
    [35, 'إنت بتنقّي الغلط بالعافية؟ 🥲'],
    [36, 'قوم اغسل وشك وتعالى يا دكتور 🚿'],
    [37, 'يا ابني الحيوانات أمانة في رقبتك! 😩'],
    [38, 'يا ابني الحيوانات أمانة في رقبتك! 😩'],
    [71, 'يا ابني الحيوانات أمانة في رقبتك! 😩'],
    [75, 'تاني؟! قلبي مش مستحمل 😭'],
  ],
  teaseRight: [
    [39, 'يا سلام! أنت صح.. ليه تغيرها؟ 😅'],
    [40, 'هتخسر النقطة دي يا معلم! 😄'],
    [41, 'دي صح.. متخلعش منها! 🤔'],
    [42, 'يا عمدة أنت صح.. اللي بعده يلا! 😎'],
    [43, 'دي إجابة حلوة.. خليها! 💎'],
    [44, 'أنت صح يا غالي.. ثق في نفسك! 💪'],
  ],
  teaseWrong: [
    [45, 'اااه يا خلبوص .. كمل يا غاالي يلااا'],
    [46, 'لا لا لا .. لابس لابس يا حلوو 😄'],
    [47, 'مفيش تغيير دلوقتي .. خلاص كدة! 🤷‍♂️'],
    [48, 'ياعم كده كده جبت العيد .. خلاص يا برنس! 😂'],
    [49, 'ده اختيارك يا معلم .. ما تتندمش! 🎯'],
    [50, 'خلاص يا باشا .. روح للسؤال اللي بعده! 👉'],
    [51, 'يا عمدة .. ما فيش تعديل بعد كدة! 👑'],
    [52, 'دي إجابتك يا غالي .. اتعلم من أخطائك بقى! ❤️'],
    [45, 'خلصنا.. روح احل الباقي! 🚀'],
    [52, 'ما تخليش الندم يضايقك .. استمر! 💪'],
    [48, 'أيوة كده.. تعيش و تاخد غيرها! 👍'],
    [51, 'أنت راجل .. ما ترجعش في كلامك! 🦁'],
    [53, 'خلينا نكمل .. مش وقت التغيير! ⏰'],
  ],
  cheat: [
    [14, 'جاوب الأول يا نصاب 😏'],
  ],
  hello: [
    [1, 'ازيك ياعم، ركز بقى كدة و متكسفناش 😎'],
    [2, 'ركز بقى... و متكسفناش 😉'],
  ],
  bye: [
    [70, 'باااااي! 👋'],
  ],
  hush: [
    [67, 'حاضر هسكت اهو'],
    [68, 'بتخرسني يعني؟ ماااشي يا لمبي'],
  ],
  drag: [
    [66, 'بتعمل ايه يا مجنون؟!'],
  ],
  back: [
    [69, 'أهلاً ياسيدي، اتفضل خلصنا بقى'],
  ],
  think: [
    [54, 'خد نفسك.. إنت عارفها 😌'],
    [55, 'اقرا السؤال تاني براحة 👀'],
    [56, 'استبعد اللي مستحيل الأول 🕵️'],
    [57, 'أول إحساس غالبًا بيكون صح 😉'],
    [58, 'أنا واثق فيك يا دكتور 💪'],
    [59, 'ركز في الكلمة المفتاحية في السؤال 🔑'],
    [60, 'فكر فيها كأن الحالة قدامك في العيادة 🐕'],
    [61, 'اقرا السؤال تاني براحة 👀'],
  ],
  long: [
    [62, 'إنت نمت ولا إيه؟ 😴'],
    [63, 'الخروف زهق من الانتظار 🐑'],
    [64, 'اختار حاجة ونتعلم منها، ولا يهمك ❤️'],
    [65, 'لسه بتفكر؟ أنا شعري شاب 👴'],
  ],
}
const IDLE = [1, 6, 72, 74, 76]

// shuffle bag: everything in a list shows once (random order) before any repeat
const bags = new Map<readonly unknown[], unknown[]>()
function pick<T>(list: T[]): T {
  let bag = bags.get(list) as T[] | undefined
  if (!bag?.length) bags.set(list, (bag = shuffleArray(list)))
  return bag.pop()!
}

// one motion per situation, played on the same element so he never blinks out
const up = (y: number) => ({ transform: `translateY(${y}px)` })
const turn = (d: number) => ({ transform: `rotate(${d}deg)` })
const sway = (x: number) => ({ transform: `translateX(${x}px)` })
const hop = [up(0), up(-12), up(0), up(-5), up(0)]
const lean = [turn(0), turn(-6), turn(5), turn(-2), turn(0)]
const no = [sway(0), sway(-5), sway(4), sway(-3), sway(2), sway(0)]
const MOVE = {
  cheat: no, hello: lean, idle: [], think: lean, long: lean, correct: hop, streak: hop,
  wrong: no, wrongAgain: no, teaseRight: lean, teaseWrong: lean, bye: lean, hush: no, back: hop, drag: lean,
} satisfies Record<string, Keyframe[]>

// all poses are stacked and cross-faded, like one character changing expression
// every picture shares one canvas: the face is always at the same spot, props stick out on the sides
const FRAME = 'absolute bottom-0 left-1/2 -translate-x-1/2 h-full w-auto max-w-none'

function Doctor({ pose }: { pose: number }) {
  return (
    <span className="relative block w-full h-full">
      {Array.from({ length: 76 }, (_, i) => i + 1).map((i) => (
        <img key={i} src={src(i)} alt="" draggable={false} className={FRAME}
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
  const [pose, text] = pick(SAY[kind])
  return { text, kind: kind as Say, pose, id }
}

// appears only once all his pictures are in memory
export default function Buddy(props: Props) {
  return useBuddyReady() ? <Character {...props} /> : null
}

function Character({ qid, reaction, answered, typed, done, onExplain }: Props) {
  const [say, setSay] = useState<{ text: string; kind: Say; pose: number; id: number } | null>(() => line('hello', 0))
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
  const [bubble, setBubble] = useState(() => ({ right: false, width: Math.min(208, window.innerWidth - 180) })) // which side has room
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
    dx = Math.max(36 - d.box.left, Math.min(vw - 36 - d.box.right, dx)) // room for the props
    dy = Math.max(-d.box.top, Math.min(vh - d.box.bottom, dy))
    setPos({ x: d.x + dx, y: d.y + dy })
    const left = d.box.left + dx
    const right = left + d.box.width / 2 < vw / 2
    setBubble({ right, width: Math.min(208, (right ? vw - left - d.box.width : left) - 32) })
  }
  const dragEnd = () => { stopHold(); drag.current = null }

  // screen rotated or resized: go back to the corner so he is never off screen
  useEffect(() => {
    const reset = () => { setPos({ x: 0, y: 0 }); setBubble({ right: false, width: Math.min(208, window.innerWidth - 180) }) }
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

  const [idlePose, setIdlePose] = useState(() => pick(IDLE))
  useEffect(() => {
    const t = window.setInterval(() => setIdlePose(pick(IDLE)), 10000)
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
      <div className="bd-nosel fixed z-30 bottom-[5.5rem] right-9 pointer-events-none" dir="rtl" onContextMenu={(e) => e.preventDefault()}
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
          className={`absolute bottom-10 w-max px-3 py-2 rounded-2xl bg-white border-2 border-emerald-200 shadow-lg text-sm font-semibold text-slate-800 leading-relaxed transition-[opacity,transform] duration-300 ease-out ${bubble.right ? 'left-full ml-6 rounded-bl-sm origin-bottom-left' : 'right-full mr-6 rounded-br-sm origin-bottom-right'} ${say && !away ? 'opacity-100 scale-100' : 'opacity-0 scale-75 translate-y-2'}`}>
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
