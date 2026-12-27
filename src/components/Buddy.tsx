// "دكتور البهايم": the little doctor who reacts while solving in instant mode
import { useEffect, useMemo, useState } from 'react'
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
  correct: [4, 5], streak: [5, 2, 9], wrong: [6, 7, 1], wrongAgain: [10, 11],
  teaseRight: [9, 4], teaseWrong: [11, 13, 14], bye: [12], hush: [15], back: [0, 14],
}
// where the hair is in each picture, for the cap: [centre x, top y, width] in %
const HAIR = [[49,1,56],[49,1,55],[47,1,54],[39,1,55],[54,1,56],[45,11,55],[32,2,62],[47,1,62],[57,18,49],[39,7,54],[45,1,59],[44,1,58],[58,1,55],[60,1,54],[52,1,52],[46,2,55]]
const FILES = import.meta.glob('../assets/buddy/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const src = (i: number | 'peek') => FILES[`../assets/buddy/${i}.webp`]

const ANIM: Record<Situation, string> = {
  hello: 'bd-tilt', idle: 'bd-float', think: 'bd-tilt', long: 'bd-tilt', correct: 'bd-jump', streak: 'bd-spin',
  wrong: 'bd-shake', wrongAgain: 'bd-shake', teaseRight: 'bd-tilt', teaseWrong: 'bd-tilt', bye: 'bd-tilt',
  hush: 'bd-shake', back: 'bd-jump',
}

export function vibrate(kind: ReactionKind) {
  // not supported on iPhone; the animations cover it there
  const pattern = kind === 'correct' ? 40 : kind === 'streak' ? [30, 50, 30] : kind === 'wrong' || kind === 'wrongAgain' ? [180, 70, 180, 70, 300] : 25
  navigator.vibrate?.(pattern)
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

function Doctor({ pose }: { pose: number }) {
  const [x, y, w] = HAIR[pose]
  return (
    <span className="relative block w-full h-full">
      <img src={src(pose)} alt="" className="w-full h-full" />
      {festive() && <Cap x={x} y={y} w={w} />}
    </span>
  )
}

const CSS = `
.bd-float{animation:bd-float 3s ease-in-out infinite}
.bd-tilt{animation:bd-tilt 1.6s ease-in-out infinite}
.bd-jump{animation:bd-jump .5s ease-out 3}
.bd-spin{animation:bd-spin .9s ease-in-out 2}
.bd-shake{animation:bd-shake .35s linear 4}
.bd-pop{animation:bd-pop .3s cubic-bezier(.3,1.6,.5,1)}
.bd-tear{animation:bd-tear 1s ease-in infinite}
@keyframes bd-peek{from{transform:translateX(100%)}}
@keyframes bd-nod{0%,70%,100%{transform:translateX(0)}85%{transform:translateX(10px)}}
.bd-peek{animation:bd-peek .45s ease-out, bd-nod 4s ease-in-out 1s infinite}
@keyframes bd-float{50%{transform:translateY(-4px)}}
@keyframes bd-tilt{25%{transform:rotate(-9deg)}75%{transform:rotate(9deg)}}
@keyframes bd-jump{40%{transform:translateY(-18px) scale(1.1)}}
@keyframes bd-spin{50%{transform:translateY(-16px) rotate(180deg) scale(1.15)}100%{transform:rotate(360deg)}}
@keyframes bd-shake{25%{transform:translateX(-6px) rotate(-6deg)}75%{transform:translateX(6px) rotate(6deg)}}
@keyframes bd-pop{from{opacity:0;transform:scale(.6)}}
@keyframes bd-tear{to{transform:translateY(16px);opacity:0}}
@media (prefers-reduced-motion:reduce){[class*="bd-"]{animation:none!important}}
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

  // new question: forget the old reaction (the greeting stays on the first one)
  useEffect(() => { setSay((s) => (s?.id === 0 ? s : null)) }, [qid])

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
    const t = window.setTimeout(() => setSay(null), 4500)
    return () => clearTimeout(t)
  }, [say])

  const idlePose = useMemo(() => pick(POSES.idle), [qid])
  const kind = say?.kind ?? 'idle'
  useEffect(() => { Object.values(FILES).forEach((u) => { new Image().src = u }) }, []) // preload
  if (state === 'away') {
    const [x, y, w] = [56, 2, 52] // cap position on the peeking picture
    return (
      <button onClick={comeBack} className="fixed z-30 bottom-[5.5rem] right-0 w-24 h-24" aria-label="رجّع دكتور البهايم">
        <style>{CSS}</style>
        <span className="bd-peek relative block w-full h-full drop-shadow-lg">
          <img src={src('peek')} alt="" className="w-full h-full" />
          {festive() && <Cap x={x} y={y} w={w} tilt={-25} />}
        </span>
      </button>
    )
  }

  return (
    <div className="fixed z-30 bottom-[5.5rem] right-3 flex items-end gap-2 pointer-events-none" dir="rtl">
      <style>{CSS}</style>
      <button onClick={hush} className="pointer-events-auto flex flex-col items-center shrink-0" aria-label="دكتور البهايم">
        <span key={say?.id ?? 'idle'} className={`block w-20 h-20 drop-shadow-lg ${ANIM[kind]}`}><Doctor pose={say?.pose ?? idlePose} /></span>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-700 text-white whitespace-nowrap">دكتور البهايم</span>
      </button>
      <div aria-live="polite">
        {say && (
          <p key={say.id} className="bd-pop mb-10 max-w-[13rem] px-3 py-2 rounded-2xl rounded-br-sm bg-white border-2 border-emerald-200 shadow-lg text-sm font-semibold text-slate-800 leading-relaxed">{say.text}</p>
        )}
      </div>
    </div>
  )
}
