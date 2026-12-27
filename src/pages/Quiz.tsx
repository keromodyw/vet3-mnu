import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ChevronLeft, ChevronRight, Clock, Eraser, Flag, LayoutGrid, X, ZoomIn } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { shuffleArray } from '../utils/helpers'
import { isEssay } from '../lib/questionType'
import { evaluateEssayAnswer, getFeedbackText } from '../lib/essayGrader'
import { applyVariant, MODE_HINT, MODE_LABEL, type Variant } from '../lib/variants'
import Buddy, { type Reaction, type ReactionKind } from '../components/Buddy'
import Explain, { toAsk, type Ask } from '../components/Explain'
import { recordAttempt } from '../lib/analytics'

type Key = 'A' | 'B' | 'C' | 'D'

interface Question {
  id: string
  exam_id: string
  question_text: string
  option_a: string | null
  option_b: string | null
  option_c: string | null
  option_d: string | null
  correct_answer: Key
  explanation: string | null
  image_url: string | null
  question_type?: string | null
}

interface Option {
  originalKey: Key
  text: string
}

interface ExamQuestion extends Question {
  options: Option[]
}

const LETTERS = ['أ', 'ب', 'ج', 'د']

const formatTime = (s: number) => {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = h > 0 ? m.toString().padStart(2, '0') : m.toString()
  return `${h > 0 ? h + ':' : ''}${mm}:${sec.toString().padStart(2, '0')}`
}

export default function Quiz() {
  const { examId } = useParams()
  const navigate = useNavigate()

  const [questions, setQuestions] = useState<ExamQuestion[]>([])
  const [rows, setRows] = useState<Question[]>([])
  const [variants, setVariants] = useState<Variant[]>([])
  // undefined = not chosen yet, null = the original exam
  const [variant, setVariant] = useState<Variant | null | undefined>(undefined)
  const [search] = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [examName, setExamName] = useState('')

  const [phase, setPhase] = useState<'intro' | 'running'>('intro')
  const [mode, setMode] = useState<'instant' | 'exam'>('instant')

  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [flagged, setFlagged] = useState<Set<string>>(new Set())
  const [checked, setChecked] = useState<Set<string>>(new Set()) // essays already evaluated (instant mode)

  const [reaction, setReaction] = useState<Reaction | null>(null)
  const streak = useRef(0) // + correct in a row, - wrong in a row
  const cardRef = useRef<HTMLDivElement>(null)
  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef(Date.now())

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [finishOpen, setFinishOpen] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [hint, setHint] = useState(false) // reminder about long press
  useEffect(() => {
    if (!hint) return
    const t = window.setTimeout(() => setHint(false), 6000)
    return () => clearTimeout(t)
  }, [hint])
  const [lightbox, setLightbox] = useState<string | null>(null)

  useEffect(() => {
    fetchQuestions()
  }, [examId])

  useEffect(() => {
    if (phase !== 'running') return
    startRef.current = Date.now()
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 1000)
    return () => clearInterval(t)
  }, [phase])

  const fetchQuestions = async () => {
    try {
      const { data: exam } = await supabase.from('exams').select('name').eq('id', examId).single()
      if (exam) setExamName(exam.name)

      const { data, error } = await supabase.from('questions').select('*').eq('exam_id', examId)
      if (error) throw error

      setRows(data || [])

      // if the variants table is missing, the exam just works as before
      const { data: vs } = await supabase.from('exam_variants').select('*').eq('exam_id', examId).order('created_at', { ascending: true })
      // hide variants that no longer change anything
      const useful = ((vs || []) as Variant[]).filter((v) => applyVariant<Question>(data || [], v).some((x, i) => x !== data![i]))
      setVariants(useful)
      setVariant(useful.find((v) => v.id === search.get('v')))
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  // shuffled (and wrong choices drawn) fresh on every start
  const start = (m: 'instant' | 'exam') => {
    setQuestions(shuffleArray(applyVariant(rows, variant ?? null)).map((q) => {
      const pool: Option[] = []
      if (q.option_a) pool.push({ originalKey: 'A', text: q.option_a })
      if (q.option_b) pool.push({ originalKey: 'B', text: q.option_b })
      if (q.option_c) pool.push({ originalKey: 'C', text: q.option_c })
      if (q.option_d) pool.push({ originalKey: 'D', text: q.option_d })
      return { ...q, options: shuffleArray(pool) }
    }))
    setMode(m)
    setPhase('running')
    setHint(m === 'instant') // the doctor only shows in this mode
  }

  const total = questions.length
  const q = questions[currentIndex]
  const isAnswered = (x: ExamQuestion) =>
    isEssay(x)
      ? mode === 'exam'
        ? !!(answers[x.id] || '').trim()
        : checked.has(x.id)
      : !!answers[x.id]
  const answeredCount = questions.filter(isAnswered).length
  const remaining = total - answeredCount
  const allAnswered = total > 0 && remaining === 0
  const progress = total > 0 ? (answeredCount / total) * 100 : 0
  const qEssay = !!q && isEssay(q)
  const locked = !!q && mode === 'instant' && (qEssay ? checked.has(q.id) : !!answers[q.id])
  const firstUnanswered = questions.findIndex((x) => !isAnswered(x))

  const goTo = (i: number) => {
    setCurrentIndex(Math.max(0, Math.min(total - 1, i)))
    setDrawerOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const goNext = () => goTo(currentIndex + 1)
  const goPrev = () => goTo(currentIndex - 1)

  const react = (kind: ReactionKind) => {
    if (!q) return
    setReaction((r) => ({ qid: q.id, kind, n: (r?.n ?? 0) + 1 }))
  }

  const reactToAnswer = (good: boolean) => {
    streak.current = good ? Math.max(streak.current, 0) + 1 : Math.min(streak.current, 0) - 1
    react(good ? (streak.current >= 3 ? 'streak' : 'correct') : streak.current <= -2 ? 'wrongAgain' : 'wrong')
    if (!good) {
      cardRef.current?.animate([0, -12, 12, -10, 10, -5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 450 })
      try { navigator.vibrate?.([250, 80, 350]) } catch { /* unsupported (iPhone) */ }
    }
  }

  // tapping again after the answer is locked
  const tease = () => {
    if (!q) return
    const good = qEssay ? evaluateEssayAnswer(answers[q.id] || '', q.option_a || '').isCorrect : answers[q.id] === q.correct_answer
    react(good ? 'teaseRight' : 'teaseWrong')
  }

  const select = (key: Key) => {
    if (!q || qEssay) return
    if (locked) return tease()
    if (mode === 'instant') reactToAnswer(key === q.correct_answer)
    setAnswers((prev) => ({ ...prev, [q.id]: key }))
  }

  const setEssayText = (text: string) => {
    if (!q || locked) return
    setAnswers((prev) => {
      const next = { ...prev }
      if (text.trim()) next[q.id] = text
      else delete next[q.id]
      return next
    })
  }

  const evaluateCurrentEssay = () => {
    if (!q || !(answers[q.id] || '').trim()) return
    if (checked.has(q.id)) return
    setChecked((prev) => new Set(prev).add(q.id))
    reactToAnswer(evaluateEssayAnswer(answers[q.id], q.option_a || '').isCorrect)
  }

  const clearAnswer = () => {
    if (!q || mode !== 'exam') return
    setAnswers((prev) => {
      const next = { ...prev }
      delete next[q.id]
      return next
    })
  }

  const toggleFlag = () => {
    if (!q) return
    setFlagged((prev) => {
      const next = new Set(prev)
      if (next.has(q.id)) next.delete(q.id)
      else next.add(q.id)
      return next
    })
  }

  const finishQuiz = () => {
    if (!allAnswered) return
    let correct = 0
    const details = questions.map((x) => {
      const userAnswer = answers[x.id] || null
      if (isEssay(x)) {
        const r = evaluateEssayAnswer(userAnswer || '', x.option_a || '')
        if (r.isCorrect) correct++
        return { questionId: x.id, userAnswer: null, userText: userAnswer, correctAnswer: 'A', isCorrect: r.isCorrect, essayScore: r.score }
      }
      const isCorrect = userAnswer === x.correct_answer
      if (isCorrect) correct++
      return { questionId: x.id, userAnswer, correctAnswer: x.correct_answer, isCorrect }
    })
    const result = {
      examId,
      totalQuestions: total,
      correctAnswers: correct,
      wrongAnswers: total - correct,
      score: Math.round((correct / total) * 100),
      answers: details,
      examName,
      timeTaken: Math.floor((Date.now() - startRef.current) / 1000),
    }
    if (examId) recordAttempt({ examId, score: result.score, correct, total, timeTaken: result.timeTaken })
    navigate('/results', { state: { result, questions } })
  }

  // keyboard shortcuts: ← next, → previous (RTL), 1-4 pick option, F flag
  useEffect(() => {
    if (phase !== 'running') return
    const onKey = (e: KeyboardEvent) => {
      if (finishOpen || exitOpen || lightbox) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowLeft') goNext()
      else if (e.key === 'ArrowRight') goPrev()
      else if (e.key.toLowerCase() === 'f') toggleFlag()
      else {
        const idx = '1234'.indexOf(e.key)
        if (idx >= 0 && q?.options[idx]) select(q.options[idx].originalKey)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // warn before closing the tab mid-exam
  useEffect(() => {
    if (phase !== 'running' || answeredCount === 0) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [phase, answeredCount])

  /* ---------------------------- states ---------------------------- */

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-14 h-14 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600">جاري تحميل الأسئلة...</p>
        </div>
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl p-8 text-center max-w-md w-full shadow-xl shadow-slate-200/60">
          <h2 className="text-xl font-bold text-slate-900 mb-2">لا توجد أسئلة</h2>
          <p className="text-slate-600 mb-6">لم يتم إضافة أسئلة لهذا الامتحان بعد</p>
          <button onClick={() => navigate('/')} className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-medium">
            العودة للرئيسية
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'intro') {
    const modeCard = (m: 'instant' | 'exam', title: string, desc: string, badge: string) => (
      <button
        onClick={() => start(m)}
        className="w-full p-4 rounded-2xl border-2 border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/60 transition-all text-start group"
      >
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-bold text-slate-900 group-hover:text-emerald-800">{title}</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{badge}</span>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
      </button>
    )
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-8">
        <div className="bg-white rounded-3xl shadow-2xl shadow-slate-300/40 max-w-md w-full overflow-hidden">
          <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-7 text-center">
            <h1 className="text-2xl font-bold text-white mb-3">{examName}</h1>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-emerald-50 text-sm">
              {rows.length} سؤال
            </div>
          </div>
          <div className="p-6 space-y-3">
            {variants.length > 0 && variant === undefined ? (
              <>
                <p className="text-sm text-slate-500 text-center mb-1">تحب تحل الأسئلة ازاي؟</p>
                {[null, ...variants].map((v) => {
                  const essays = rows.filter(isEssay).length
                  const own = essays === rows.length ? 'essay' : essays === 0 ? 'mcq' : null
                  const title = v ? v.name : own ? `${MODE_LABEL[own]} زي ما هي` : 'الامتحان زي ما هو'
                  const hint = v ? MODE_HINT[v.mode] : own ? MODE_HINT[own] : ''
                  return (
                    <button key={v?.id ?? 'original'} onClick={() => setVariant(v)} className="w-full p-4 rounded-2xl border-2 border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/60 transition-all text-start">
                      <h3 dir="auto" className="font-bold text-slate-900">{title}</h3>
                      {hint && <p className="text-sm text-slate-600 leading-relaxed mt-1">{hint}</p>}
                    </button>
                  )
                })}
              </>
            ) : (
              <>
                <p className="text-sm text-slate-500 text-center mb-1">اختار طريقة الحل</p>
                {modeCard('instant', 'إجابات مباشرة', 'تعرف صح ولا غلط وتشوف الشرح سؤال بسؤال', 'للمذاكرة')}
                {modeCard('exam', 'نظام الامتحان', 'تحل براحتك وتقدر تغيّر إجاباتك، والنتيجة والشرح في الآخر', 'زي الامتحان')}
                {variants.length > 0 && (
                  <button onClick={() => setVariant(undefined)} className="w-full py-2 text-emerald-700 text-sm font-medium">غيّر نوع الأسئلة</button>
                )}
              </>
            )}
            <button onClick={() => navigate('/')} className="w-full py-2 text-slate-500 hover:text-slate-900 text-sm">
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    )
  }

  /* --------------------------- navigator --------------------------- */

  const navigatorPanel = (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-slate-900">الأسئلة</h3>
        <span className="text-xs text-slate-500">{answeredCount}/{total}</span>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4 text-center">
        <div className="rounded-xl bg-emerald-50 py-2">
          <div className="text-lg font-bold text-emerald-700 leading-none">{answeredCount}</div>
          <div className="text-[11px] text-emerald-700 mt-1">تم حلها</div>
        </div>
        <div className="rounded-xl bg-slate-50 py-2">
          <div className="text-lg font-bold text-slate-700 leading-none">{remaining}</div>
          <div className="text-[11px] text-slate-600 mt-1">متبقية</div>
        </div>
        <div className="rounded-xl bg-orange-50 py-2">
          <div className="text-lg font-bold text-orange-600 leading-none">{flagged.size}</div>
          <div className="text-[11px] text-orange-600 mt-1">عليها علامة</div>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-2 max-h-[46vh] overflow-y-auto p-1">
        {questions.map((x, i) => {
          const a = answers[x.id]
          const isFlagged = flagged.has(x.id)
          const isCurrent = i === currentIndex
          let color = 'bg-white text-slate-600 border-slate-300 hover:border-emerald-400'
          if (isAnswered(x)) {
            if (mode === 'instant') {
              const good = isEssay(x) ? evaluateEssayAnswer(a || '', x.option_a || '').isCorrect : a === x.correct_answer
              color = good ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-red-500 text-white border-red-500'
            } else color = 'bg-emerald-600 text-white border-emerald-600'
          }
          return (
            <button
              key={x.id}
              onClick={() => goTo(i)}
              className={`relative h-10 rounded-lg border-2 text-sm font-bold transition-all ${color} ${isCurrent ? 'ring-2 ring-offset-2 ring-slate-900' : ''}`}
            >
              {i + 1}
              {isFlagged && (
                <span className="absolute -top-1.5 -left-1.5 w-4 h-4 rounded-full bg-orange-500 border-2 border-white flex items-center justify-center">
                  <Flag className="w-2 h-2 text-white" />
                </span>
              )}
            </button>
          )
        })}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
        {!allAnswered && firstUnanswered >= 0 && (
          <button onClick={() => goTo(firstUnanswered)} className="w-full py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200">
            اذهب لأول سؤال لم يُحل
          </button>
        )}
        <button
          onClick={() => { setDrawerOpen(false); setFinishOpen(true) }}
          disabled={!allAnswered}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-medium disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {allAnswered ? 'إنهاء الامتحان' : `باقي ${remaining} سؤال للإنهاء`}
        </button>
      </div>
    </div>
  )

  /* ---------------------------- main UI ---------------------------- */

  return (
    <div className={`min-h-screen bg-slate-50 ${mode === 'instant' ? 'pb-60' : 'pb-28'}`}>
      {/* hidden while he is at the top of the explanation */}
      <div className={ask ? 'invisible' : ''}>
      {mode === 'instant' && <Buddy qid={q.id} reaction={reaction} answered={locked} typed={answers[q.id] || ''} done={allAnswered}
        onExplain={() => setAsk(toAsk(q, answers[q.id] || '', qEssay ? evaluateEssayAnswer(answers[q.id] || '', q.option_a || '').isCorrect : answers[q.id] === q.correct_answer))} />}
      </div>
      {ask && <Explain ask={ask} onClose={() => setAsk(null)} />}
      {hint && (
        <button role="status" onClick={() => setHint(false)} dir="rtl"
          className="fixed top-28 inset-x-4 z-40 mx-auto max-w-sm px-4 py-3 rounded-2xl bg-slate-900 text-white text-sm font-semibold text-center shadow-xl">
          💡 لو محتاج تفسير أي سؤال، دوس دوسة طويلة على الدكتور!
        </button>
      )}
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-lg border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 pt-3 pb-2">
          <div className="flex items-center gap-3">
            <button
              onClick={() => (answeredCount > 0 ? setExitOpen(true) : navigate('/'))}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="خروج"
            >
              <X className="w-5 h-5" />
            </button>
            <h1 className="flex-1 min-w-0 text-center font-bold text-slate-900 text-sm sm:text-base truncate">{examName}</h1>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-sm font-semibold tabular-nums" dir="ltr">
              <Clock className="w-4 h-4" />
              {formatTime(elapsed)}
            </div>
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-sm font-bold shadow-md shadow-emerald-600/30 active:scale-95"
              aria-label="قائمة الأسئلة"
            >
              <LayoutGrid className="w-4 h-4" />
              الأسئلة
              {flagged.size > 0 && <span className="w-2 h-2 rounded-full bg-orange-400" />}
            </button>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">تم حل {answeredCount} من {total}</span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 mt-5 lg:grid lg:grid-cols-[1fr_320px] lg:gap-6 lg:items-start">
        {/* Question card */}
        <main key={q.id} className="q-enter">
          <div ref={cardRef} className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-5 sm:p-8">
            <div className="flex items-center justify-between mb-5">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-sm font-semibold">
                السؤال {currentIndex + 1} <span className="text-emerald-400">/</span> {total}
              </span>
              <button
                onClick={toggleFlag}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border-2 transition-colors ${
                  flagged.has(q.id)
                    ? 'bg-orange-50 border-orange-400 text-orange-600'
                    : 'border-slate-200 text-slate-500 hover:border-orange-300 hover:text-orange-600'
                }`}
              >
                <Flag className="w-4 h-4" fill={flagged.has(q.id) ? 'currentColor' : 'none'} />
                {flagged.has(q.id) ? 'عليه علامة' : 'علّم للمراجعة'}
              </button>
            </div>

            <h2 dir="auto" className="text-xl sm:text-2xl font-bold text-slate-900 leading-relaxed text-start whitespace-pre-line">
              {q.question_text}
            </h2>

            {q.image_url && (
              <button onClick={() => setLightbox(q.image_url)} className="relative block mt-5 group">
                <img src={q.image_url} alt="صورة السؤال" className="max-w-full max-h-80 rounded-2xl border border-slate-200 mx-auto" />
                <span className="absolute bottom-2 left-2 p-1.5 rounded-lg bg-black/50 text-white opacity-80 group-hover:opacity-100">
                  <ZoomIn className="w-4 h-4" />
                </span>
              </button>
            )}

            {qEssay ? (
              <div className="mt-6">
                <textarea
                  dir="auto"
                  value={answers[q.id] || ''}
                  onChange={(e) => setEssayText(e.target.value)}
                  readOnly={locked}
                  onClick={() => locked && tease()}
                  rows={6}
                  placeholder="اكتب إجابتك هنا..."
                  className={`w-full p-4 rounded-2xl border-2 text-base sm:text-lg leading-relaxed text-start focus:outline-none transition-colors ${locked ? 'bg-slate-50 border-slate-200 text-slate-600' : 'border-slate-200 focus:border-emerald-500'}`}
                />
                {mode === 'instant' && !locked && (
                  <button
                    onClick={evaluateCurrentEssay}
                    disabled={!(answers[q.id] || '').trim()}
                    className="mt-3 w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    تقييم الإجابة
                  </button>
                )}
                {mode === 'exam' && <p className="mt-2 text-xs text-slate-400">هتتصحح إجابتك المقالية لما تسلّم الامتحان.</p>}
                {locked && (() => {
                  const r = evaluateEssayAnswer(answers[q.id] || '', q.option_a || '')
                  const pct = Math.round(r.score * 100)
                  return (
                    <div className="mt-4 space-y-3">
                      <div className={`p-4 rounded-2xl border-2 text-center ${r.isCorrect ? 'border-emerald-500 bg-emerald-50' : 'border-red-400 bg-red-50'}`}>
                        <div className={`font-bold text-lg ${r.isCorrect ? 'text-emerald-700' : 'text-red-600'}`}>{r.isCorrect ? 'إجابة صح!' : 'إجابة غلط'}</div>
                        <div className="text-2xl font-extrabold text-slate-800 my-1">{pct}% تشابه</div>
                        <div className="h-2 rounded-full bg-white/80 overflow-hidden my-2">
                          <div className={`h-full rounded-full ${r.isCorrect ? 'bg-emerald-500' : 'bg-red-400'}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div className="text-sm text-slate-600">{getFeedbackText(r.score)}</div>
                      </div>
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                        <p className="text-sm font-bold text-emerald-800 mb-1">الإجابة النموذجية</p>
                        <p dir="auto" className="text-sm text-slate-800 leading-relaxed text-start whitespace-pre-line">{q.option_a}</p>
                      </div>
                    </div>
                  )
                })()}
              </div>
            ) : (
            <div className="mt-6 space-y-3">
              {q.options.map((opt, idx) => {
                const isSel = answers[q.id] === opt.originalKey
                const isCorrect = opt.originalKey === q.correct_answer
                let style = 'border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/40'
                let badge = 'bg-slate-100 text-slate-600'
                if (locked) {
                  if (isCorrect) { style = 'border-emerald-500 bg-emerald-50'; badge = 'bg-emerald-600 text-white' }
                  else if (isSel) { style = 'border-red-400 bg-red-50'; badge = 'bg-red-500 text-white' }
                  else { style = 'border-slate-200 bg-white opacity-60' }
                } else if (isSel) {
                  style = 'border-emerald-600 bg-emerald-50 shadow-md shadow-emerald-600/10'
                  badge = 'bg-emerald-600 text-white'
                }
                return (
                  <button
                    key={opt.originalKey}
                    onClick={() => select(opt.originalKey)}
                    aria-disabled={locked}
                    className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-start transition-all ${style} ${locked ? 'cursor-default' : 'active:scale-[0.99]'}`}
                  >
                    <span className={`w-9 h-9 rounded-full flex items-center justify-center font-bold flex-shrink-0 ${badge}`}>
                      {LETTERS[idx]}
                    </span>
                    <span dir="auto" className="flex-1 text-base sm:text-lg text-slate-900 text-start leading-relaxed">{opt.text}</span>
                    {locked && isCorrect && <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />}
                    {locked && isSel && !isCorrect && <X className="w-6 h-6 text-red-500 flex-shrink-0" />}
                  </button>
                )
              })}
            </div>
            )}

            {mode === 'exam' && !qEssay && answers[q.id] && (
              <button onClick={clearAnswer} className="mt-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
                <Eraser className="w-4 h-4" />
                مسح الإجابة
              </button>
            )}

            {locked && q.explanation && (
              <div className="mt-5 p-4 rounded-2xl bg-blue-50 border border-blue-200">
                <p className="text-sm font-bold text-blue-900 mb-1">شرح الإجابة</p>
                <p dir="auto" className="text-sm text-blue-800 leading-relaxed text-start whitespace-pre-line">{q.explanation}</p>
              </div>
            )}
          </div>

        </main>

        {/* Desktop navigator */}
        <aside className="hidden lg:block sticky top-28">{navigatorPanel}</aside>
      </div>

      {/* Bottom bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-lg border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={goPrev}
            disabled={currentIndex === 0}
            className="flex items-center gap-1 px-4 py-3 rounded-xl bg-white border-2 border-slate-200 text-slate-700 font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
          >
            <ChevronRight className="w-5 h-5" />
            <span className="hidden sm:inline">السابق</span>
          </button>

          <div className="flex-1 min-w-0">
            {allAnswered ? (
              <button onClick={() => setFinishOpen(true)} className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold shadow-lg shadow-emerald-600/25">
                إنهاء الامتحان
              </button>
            ) : (
              <button
                onClick={() => firstUnanswered >= 0 && goTo(firstUnanswered)}
                className="w-full py-3 rounded-xl bg-slate-100 text-slate-700 text-sm font-medium truncate px-2"
              >
                باقي {remaining} سؤال · اذهب لأول سؤال لم يُحل
              </button>
            )}
          </div>

          <button
            onClick={goNext}
            disabled={currentIndex === total - 1}
            className="flex items-center gap-1 px-4 py-3 rounded-xl bg-slate-900 text-white font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-800"
          >
            <span className="hidden sm:inline">التالي</span>
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {drawerOpen && <div className="lg:hidden fixed inset-0 bg-black/40 z-40" onClick={() => setDrawerOpen(false)} />}
      <div className={`lg:hidden fixed inset-y-0 right-0 z-50 w-80 max-w-[88vw] bg-slate-50 p-3 overflow-y-auto transition-transform duration-200 ${drawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <button onClick={() => setDrawerOpen(false)} className="mb-2 p-2 rounded-lg hover:bg-slate-200" aria-label="إغلاق">
          <X className="w-5 h-5" />
        </button>
        {navigatorPanel}
      </div>

      {/* Finish confirmation */}
      {finishOpen && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4" onClick={() => setFinishOpen(false)}>
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-slate-900 mb-1">تسليم الامتحان؟</h3>
            <p className="text-sm text-slate-500 mb-4">بعد التسليم مش هتقدر تغيّر إجاباتك.</p>
            <div className="grid grid-cols-3 gap-2 text-center mb-5">
              <div className="rounded-xl bg-emerald-50 py-3">
                <div className="text-xl font-bold text-emerald-700">{answeredCount}</div>
                <div className="text-xs text-emerald-700">تم حلها</div>
              </div>
              <div className="rounded-xl bg-orange-50 py-3">
                <div className="text-xl font-bold text-orange-600">{flagged.size}</div>
                <div className="text-xs text-orange-600">عليها علامة</div>
              </div>
              <div className="rounded-xl bg-slate-50 py-3">
                <div className="text-xl font-bold text-slate-700 tabular-nums" dir="ltr">{formatTime(elapsed)}</div>
                <div className="text-xs text-slate-600">الوقت</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setFinishOpen(false)} className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 font-medium">راجع تاني</button>
              <button onClick={finishQuiz} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold">تسليم</button>
            </div>
          </div>
        </div>
      )}

      {/* Exit confirmation */}
      {exitOpen && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4" onClick={() => setExitOpen(false)}>
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-slate-900 mb-1">تخرج من الامتحان؟</h3>
            <p className="text-sm text-slate-500 mb-5">إجاباتك مش هتتحفظ لو خرجت دلوقتي.</p>
            <div className="flex gap-2">
              <button onClick={() => setExitOpen(false)} className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 font-medium">كمّل</button>
              <button onClick={() => navigate('/')} className="flex-1 py-3 rounded-xl bg-red-600 text-white font-bold">خروج</button>
            </div>
          </div>
        </div>
      )}

      {/* Image lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-[70] bg-black/85 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          <button className="absolute top-4 left-4 p-2 rounded-full bg-white/15 text-white" aria-label="إغلاق">
            <X className="w-6 h-6" />
          </button>
          <img src={lightbox} alt="" className="max-w-full max-h-full rounded-xl" />
        </div>
      )}
    </div>
  )
}
