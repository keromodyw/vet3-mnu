import { useEffect, useRef, useState } from 'react'
import { src } from '../lib/buddyImages'
import { isEssay, type QuestionRow } from '../lib/questionType'

export interface Ask { id: string; question: string; options: string[]; correct: string; chosen: string; note: string; image: boolean; right: boolean }
interface Answer { unclear?: boolean; why_right?: string; why_wrong?: string; table?: { headers: string[]; rows: string[][] } | null; tip?: string; warning?: string; error?: string }

// chosen is sent only for a wrong MCQ choice; essays and right answers just explain the correct one
export function toAsk(q: QuestionRow, picked: string, right: boolean): Ask {
  const opt = (k: string) => (q[`option_${k.toLowerCase()}` as 'option_a'] || '')
  const essay = isEssay(q)
  return {
    id: q.id, question: q.question_text, note: q.explanation || '', image: !!q.image_url, right,
    options: essay ? [] : ['a', 'b', 'c', 'd'].map(opt).filter(Boolean),
    correct: essay ? q.option_a || '' : opt(q.correct_answer),
    chosen: essay || right || !picked ? '' : opt(picked),
  }
}

export default function Explain({ ask, onClose }: { ask: Ask; onClose: () => void }) {
  const [a, setA] = useState<Answer | null>(null)
  const [drag, setDrag] = useState(0)
  const from = useRef<number | null>(null)

  const [tries, setTries] = useState(0) // bumped by the retry button

  useEffect(() => {
    const stop = new AbortController()
    const load = async (again: boolean) => {
      let res: Answer, busy = false
      try {
        const r = await fetch('/api/explain', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ask), signal: stop.signal })
        busy = r.status === 429
        res = await r.json()
      } catch {
        res = { error: 'مفيش اتصال أو الرد اتأخر' }
      }
      if (stop.signal.aborted) return
      // one quiet retry, unless the free limit is full
      if (res.error && again && !busy) window.setTimeout(() => { if (!stop.signal.aborted) load(false) }, 1500)
      else setA(res)
    }
    setA(null)
    load(true)
    return () => stop.abort()
  }, [ask, tries])

  const release = () => { if (drag > 80) onClose(); else setDrag(0); from.current = null }

  return (
    <div className="fixed inset-0 z-[65] bg-black/40 flex items-end justify-center select-none [-webkit-user-select:none] [-webkit-touch-callout:none]" onClick={onClose} onContextMenu={(e) => e.preventDefault()}>
      <style>{'@keyframes ex-up{from{transform:translateY(100%)}}'}</style>
      <div dir="rtl" onClick={(e) => e.stopPropagation()} className="relative w-full max-w-2xl max-h-[75vh] flex flex-col bg-white rounded-t-3xl shadow-2xl" style={{ animation: 'ex-up .3s ease-out', transform: `translateY(${drag}px)` }}>
        <div className="touch-none cursor-grab px-5 pt-3 pb-2 border-b border-slate-100"
          onPointerDown={(e) => { from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => { if (from.current !== null) setDrag(Math.max(0, e.clientY - from.current)) }}
          onPointerUp={release} onPointerCancel={release}>
          <img src={src(!a ? 55 : a.error ? 22 : 11)} alt="" draggable={false} className="absolute -top-[5.5rem] left-1 h-28 w-auto max-w-none pointer-events-none drop-shadow-lg" />
          <div className="w-12 h-1.5 rounded-full bg-slate-300 mx-auto mb-2" />
          <p className="font-bold text-emerald-800">دكتور البهايم بيشرح 👨‍⚕️</p>
        </div>
        <div className="overflow-y-auto overscroll-contain p-5 space-y-4 text-slate-800 leading-relaxed">
          {!a && <p className="animate-pulse text-center py-8 text-slate-500">ثواني بفتح الداتا... 📖</p>}
          {a?.error && (
            <div className="text-center py-4 space-y-3">
              <p className="text-red-600">{a.error}</p>
              <button onClick={() => setTries(tries + 1)} className="px-5 py-2 rounded-full bg-emerald-700 text-white font-bold">جرب تاني</button>
            </div>
          )}
          {a?.unclear && <p className="text-center font-bold py-6">الإجابة في الصورة، بصمجها يا معلم! 📸</p>}
          {a && !a.error && !a.unclear && (
            <>
              <div><p className="font-bold text-emerald-700">✅ ليه <bdi>{ask.correct}</bdi> صح؟</p><p>{a.why_right}</p></div>
              {ask.chosen && a.why_wrong && <div><p className="font-bold text-red-600">❌ ليه اختيارك غلط؟</p><p>{a.why_wrong}</p></div>}
              {a.table?.rows?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead><tr>{a.table.headers.map((h, i) => <th key={i} className="border border-slate-200 bg-emerald-50 p-2"><bdi>{h}</bdi></th>)}</tr></thead>
                    <tbody>{a.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border border-slate-200 p-2 text-center"><bdi>{c}</bdi></td>)}</tr>)}</tbody>
                  </table>
                </div>
              ) : null}
              {a.tip && <p className="p-3 rounded-xl bg-amber-50">💡 <b>تبصمجها إزاي:</b> {a.tip}</p>}
              {a.warning && <p className="p-3 rounded-xl bg-red-50 text-sm">⚠️ {a.warning}</p>}
              <p className="text-xs text-slate-400">شرح بالذكاء الاصطناعي وممكن يغلط.. راجع الداتا احتياطي.</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
