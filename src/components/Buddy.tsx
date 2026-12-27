// "دكتور البهايم": the little doctor who reacts while solving in instant mode
import { useEffect, useState } from 'react'

export type ReactionKind = 'correct' | 'streak' | 'wrong' | 'wrongAgain' | 'teaseRight' | 'teaseWrong'
export interface Reaction { qid: string; kind: ReactionKind; n: number }

const SAY: Record<ReactionKind | 'hello' | 'think' | 'long', string[]> = {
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
  hello: ['أنا دكتور البهايم.. معاك لآخر سؤال 🩺', 'يلا يا دكتور، وريني الشطارة! 😎'],
  think: [
    'خد نفسك.. إنت عارفها 😌', 'اقرا السؤال تاني براحة 👀', 'استبعد اللي مستحيل الأول 🕵️', 'أول إحساس غالبًا بيكون صح 😉',
    'أنا واثق فيك يا دكتور 💪', 'ركز في الكلمة المفتاحية في السؤال 🔑', 'فكر فيها كأن الحالة قدامك في العيادة 🐕',
  ],
  long: [
    'إنت نمت ولا إيه؟ 😴', 'الخروف زهق من الانتظار 🐑', 'اختار حاجة ونتعلم منها، ولا يهمك ❤️', 'لسه بتفكر؟ أنا شعري شاب 👴',
  ],
}

const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)]
type Mood = 'idle' | 'think' | 'happy' | 'love' | 'sad' | 'cry' | 'smug'
const MOOD: Record<ReactionKind, Mood> = { correct: 'happy', streak: 'love', wrong: 'sad', wrongAgain: 'cry', teaseRight: 'smug', teaseWrong: 'smug' }
const ANIM: Record<Mood, string> = { idle: 'bd-float', think: 'bd-tilt', happy: 'bd-jump', love: 'bd-spin', sad: 'bd-shake', cry: 'bd-shake', smug: 'bd-tilt' }

export function vibrate(kind: ReactionKind) {
  // not supported on iPhone; the animations cover it there
  const pattern = kind === 'correct' ? 40 : kind === 'streak' ? [30, 50, 30] : kind === 'wrong' || kind === 'wrongAgain' ? [180, 70, 180, 70, 300] : 25
  navigator.vibrate?.(pattern)
}

// Christmas cap: all of December until the Egyptian Christmas (7 January)
const festive = () => { const d = new Date(); return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 7) }

function Face({ mood }: { mood: Mood }) {
  const line = { stroke: '#1e293b', strokeWidth: 3, fill: 'none', strokeLinecap: 'round' as const }
  const sad = mood === 'sad' || mood === 'cry'
  return (
    <svg viewBox="0 0 100 110" className="w-full h-full overflow-visible" aria-hidden="true">
      <path d="M18 110 Q20 80 50 80 Q80 80 82 110Z" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
      <path d="M38 83 Q36 102 50 102 Q64 102 62 83" stroke="#0f766e" strokeWidth="3" fill="none" />
      <circle cx="50" cy="103" r="4" fill="#0f766e" />
      <circle cx="50" cy="52" r="31" fill="#f4c9a0" />
      <path d="M20 46 Q24 20 50 22 Q76 20 80 46 Q66 32 50 35 Q34 32 20 46Z" fill="#3f2d23" />
      {mood === 'love' ? (
        <g fontSize="15" textAnchor="middle"><text x="38" y="56">❤️</text><text x="62" y="56">❤️</text></g>
      ) : mood === 'happy' ? (
        <path d="M32 52 q6 -8 12 0 M56 52 q6 -8 12 0" {...line} />
      ) : (
        <g fill="#1e293b"><circle cx="38" cy={mood === 'think' ? 48 : 51} r="3.5" /><circle cx="62" cy={mood === 'think' ? 48 : 51} r="3.5" /></g>
      )}
      <g stroke="#475569" strokeWidth="2" fill="none"><circle cx="38" cy="51" r="10" /><circle cx="62" cy="51" r="10" /><path d="M48 50 h4" /></g>
      {sad && <path d="M30 39 l12 -4 M70 39 l-12 -4" {...line} />}
      {mood === 'happy' || mood === 'love' ? <path d="M37 66 Q50 84 63 66Z" fill="#7f1d1d" />
        : sad ? <path d="M39 73 Q50 63 61 73" {...line} />
        : mood === 'smug' ? <path d="M40 70 Q54 74 62 65" {...line} />
        : mood === 'think' ? <circle cx="52" cy="70" r="4" fill="#7f1d1d" />
        : <path d="M40 68 Q50 75 60 68" {...line} />}
      {mood === 'cry' && <g fill="#38bdf8" className="bd-tear"><ellipse cx="33" cy="66" rx="3" ry="5" /><ellipse cx="67" cy="66" rx="3" ry="5" /></g>}
      {festive() && (
        <g>
          <path d="M22 30 Q40 -6 68 8 Q86 16 88 36 Q76 22 76 30Z" fill="#dc2626" />
          <rect x="19" y="25" width="62" height="10" rx="5" fill="#fff" stroke="#e2e8f0" />
          <circle cx="88" cy="38" r="7" fill="#fff" stroke="#e2e8f0" />
        </g>
      )}
    </svg>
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
}

export default function Buddy({ qid, reaction, answered, typed }: Props) {
  const [say, setSay] = useState<{ text: string; mood: Mood; id: number } | null>(() => ({ text: pick(SAY.hello), mood: 'idle', id: 0 }))
  const [quiet, setQuiet] = useState(false) // tap the doctor to silence the bubble

  // new question: forget the old reaction (the greeting stays on the first one)
  useEffect(() => { setSay((s) => (s?.id === 0 ? s : null)) }, [qid])

  useEffect(() => {
    if (reaction && reaction.qid === qid) setSay({ text: pick(SAY[reaction.kind]), mood: MOOD[reaction.kind], id: reaction.n })
  }, [reaction?.n])

  // thinking too long: encourage after 10s, again after 30s
  useEffect(() => {
    if (answered) return
    const timers = [
      window.setTimeout(() => setSay({ text: pick(SAY.think), mood: 'think', id: Date.now() }), 10000),
      window.setTimeout(() => setSay({ text: pick(SAY.long), mood: 'think', id: Date.now() }), 30000),
    ]
    return () => timers.forEach(clearTimeout)
  }, [qid, answered, typed])

  // bubble disappears by itself so it never stays over the answers
  useEffect(() => {
    if (!say) return
    const t = window.setTimeout(() => setSay(null), 4500)
    return () => clearTimeout(t)
  }, [say])

  const mood = say?.mood ?? 'idle'
  return (
    <div className="fixed z-30 bottom-[5.5rem] right-3 flex items-end gap-2 pointer-events-none" dir="rtl">
      <style>{CSS}</style>
      <button onClick={() => setQuiet((v) => !v)} className="pointer-events-auto flex flex-col items-center shrink-0" aria-label="دكتور البهايم">
        <span key={say?.id ?? 'idle'} className={`block w-20 h-[5.5rem] drop-shadow-lg ${ANIM[mood]}`}><Face mood={mood} /></span>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-700 text-white whitespace-nowrap">{quiet ? '🤫 ' : ''}دكتور البهايم</span>
      </button>
      <div aria-live="polite">
        {say && !quiet && (
          <p key={say.id} className="bd-pop mb-10 max-w-[13rem] px-3 py-2 rounded-2xl rounded-br-sm bg-white border-2 border-emerald-200 shadow-lg text-sm font-semibold text-slate-800 leading-relaxed">{say.text}</p>
        )}
      </div>
    </div>
  )
}
