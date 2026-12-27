import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Edit, Eye, Plus, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/live'
import { isEssay, type QuestionRow } from '../../lib/questionType'
import { answerOf, MODE_LABEL, type Override, type Variant, type VariantMode } from '../../lib/variants'
import AdminLayout from '../../components/admin/AdminLayout'
import Modal from '../../components/admin/Modal'
import { confirmDialog, toast } from '../../components/admin/feedback'

type Draft = Omit<Variant, 'id' | 'exam_id'> & { id?: string }
const input = 'w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 focus:border-emerald-500 focus:outline-none'
const tab = (on: boolean) => `py-2 rounded-lg text-sm font-semibold ${on ? 'bg-white text-emerald-700 shadow' : 'text-slate-500'}`

export default function AdminVariants() {
  const { examId } = useParams()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const { data, loading, connected, reload } = useLive(
    async () => {
      const [ex, qs, vs] = await Promise.all([
        supabase.from('exams').select('name').eq('id', examId).single(),
        supabase.from('questions').select('*').eq('exam_id', examId).order('order_index', { ascending: true }),
        supabase.from('exam_variants').select('*').eq('exam_id', examId).order('created_at', { ascending: true }),
      ])
      return {
        name: (ex.data?.name as string) || '',
        questions: (qs.data || []) as QuestionRow[],
        variants: (vs.data || []) as Variant[],
        missing: !!vs.error,
      }
    },
    ['exam_variants', 'questions']
  )

  const questions = data?.questions || []
  // only questions of the opposite type can be converted
  const convertible = (m: VariantMode) => questions.filter((q) => isEssay(q) !== (m === 'essay'))
  const countOf = (v: Draft) => convertible(v.mode).filter((q) => !v.question_ids || v.question_ids.includes(q.id)).length

  const newDraft = () => {
    const mode: VariantMode = convertible('mcq').length ? 'mcq' : 'essay'
    setDraft({ name: MODE_LABEL[mode], mode, question_ids: null, overrides: {} })
  }

  const save = async () => {
    if (!draft) return
    if (!draft.name.trim()) return toast('اكتب اسم الـ variant', 'error')
    if (!countOf(draft)) return toast('اختار سؤال واحد على الأقل', 'error')
    setSaving(true)
    const { id, ...rest } = draft
    const payload = { name: rest.name.trim(), mode: rest.mode, question_ids: rest.question_ids, overrides: rest.overrides }
    const { error } = id
      ? await supabase.from('exam_variants').update(payload).eq('id', id)
      : await supabase.from('exam_variants').insert({ ...payload, exam_id: examId })
    setSaving(false)
    if (error) return toast(error.message, 'error')
    toast('الـ variant اتحفظ ✅')
    setDraft(null)
    reload()
  }

  const remove = async (v: Variant) => {
    const ok = await confirmDialog({ title: `تمسح variant "${v.name}"؟`, message: 'الأسئلة الأصلية مش هتتمسح.', confirmText: 'امسح', danger: true })
    if (!ok) return
    const { error } = await supabase.from('exam_variants').delete().eq('id', v.id)
    if (error) return toast(error.message, 'error')
    toast('الـ variant اتمسح')
    reload()
  }

  const toggle = (id: string) => {
    if (!draft) return
    const current = draft.question_ids ?? convertible(draft.mode).map((q) => q.id)
    setDraft({ ...draft, question_ids: current.includes(id) ? current.filter((x) => x !== id) : [...current, id] })
  }

  const setOverride = (id: string, patch: Override) =>
    setDraft((d) => d && { ...d, overrides: { ...d.overrides, [id]: { ...d.overrides[id], ...patch } } })

  return (
    <AdminLayout
      title={`variants settings: ${data?.name || ''}`}
      live={connected}
      back={{ label: 'رجوع للأسئلة', to: `/admin/exams/${examId}/questions` }}
      actions={
        <button onClick={newDraft} disabled={!questions.length || data?.missing} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-medium disabled:opacity-40">
          <Plus className="w-4 h-4" />
          ضيف variant
        </button>
      }
    >
      {loading ? (
        <div className="h-40 rounded-3xl bg-slate-200/60 animate-pulse" />
      ) : data?.missing ? (
        <div className="text-center py-12 bg-white rounded-3xl border border-slate-200 text-slate-600">مقدرناش نقرا جدول الـ variants. اتأكد إنك شغّلت supabase/yalla-variants.sql</div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-bold text-slate-900">الـ variant الأصلي</h3>
              <p className="text-sm text-slate-500">
                {questions.length} سؤال · {convertible('essay').length} MCQ · {convertible('mcq').length} Essay
              </p>
            </div>
            <a href={`${import.meta.env.BASE_URL.replace(/\/$/, '')}/quiz/${examId}`} target="_blank" rel="noreferrer" className="p-2.5 rounded-xl text-teal-700 hover:bg-teal-50" aria-label="تجربة" title="تجربة"><Eye className="w-4 h-4" /></a>
            <button disabled className="p-2.5 rounded-xl text-slate-600 opacity-30 cursor-not-allowed" aria-label="تعديل" title="الأصلي بيتعدّل من صفحة الأسئلة"><Edit className="w-4 h-4" /></button>
            <button disabled className="p-2.5 rounded-xl text-red-600 opacity-30 cursor-not-allowed" aria-label="مسح" title="الأصلي مينفعش يتمسح"><Trash2 className="w-4 h-4" /></button>
          </div>
          {data?.variants.map((v) => (
            <div key={v.id} className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-bold text-slate-900 truncate">{v.name}</h3>
                <p className="text-sm text-slate-500">{MODE_LABEL[v.mode]} · {countOf(v)} سؤال متحوّل{!v.question_ids && ' (الكل)'}</p>
              </div>
              <a href={`${import.meta.env.BASE_URL.replace(/\/$/, '')}/quiz/${examId}?v=${v.id}`} target="_blank" rel="noreferrer" className="p-2.5 rounded-xl text-teal-700 hover:bg-teal-50" aria-label="تجربة" title="تجربة"><Eye className="w-4 h-4" /></a>
              <button onClick={() => setDraft({ ...v })} className="p-2.5 rounded-xl text-slate-600 hover:bg-slate-100" aria-label="تعديل"><Edit className="w-4 h-4" /></button>
              <button onClick={() => remove(v)} className="p-2.5 rounded-xl text-red-600 hover:bg-red-50" aria-label="مسح"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
      )}

      {draft && (
        <Modal
          title={draft.id ? 'تعديل الـ variant' : 'variant جديد'}
          onClose={() => !saving && setDraft(null)}
          maxWidth="max-w-2xl"
          footer={<button onClick={save} disabled={saving} className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold disabled:opacity-60">{saving ? 'بيتحفظ...' : `حفظ (${countOf(draft)} سؤال)`}</button>}
        >
          <div className="space-y-4">
            <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="اسم الـ variant" className={input} />
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
              {(['mcq', 'essay'] as const).map((m) => (
                <button key={m} disabled={!convertible(m).length} onClick={() => m !== draft.mode && setDraft({ ...draft, mode: m, name: draft.name === MODE_LABEL[draft.mode] ? MODE_LABEL[m] : draft.name, question_ids: null, overrides: {} })} className={`${tab(draft.mode === m)} disabled:opacity-40`}>
                  {m === 'mcq' ? 'حوّل المقالي لـ MCQ' : 'حوّل الـ MCQ لمقالي'}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
              <button onClick={() => setDraft({ ...draft, question_ids: null })} className={tab(!draft.question_ids)}>كل الأسئلة</button>
              <button onClick={() => setDraft({ ...draft, question_ids: draft.question_ids ?? [] })} className={tab(!!draft.question_ids)}>أسئلة معينة</button>
            </div>

            {convertible(draft.mode).map((q) => {
              const on = !draft.question_ids || draft.question_ids.includes(q.id)
              const o = draft.overrides[q.id] || {}
              return (
                <div key={q.id} className={`rounded-2xl border-2 p-3 ${on ? 'border-emerald-300' : 'border-slate-200'}`}>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input type="checkbox" checked={on} onChange={() => toggle(q.id)} className="mt-1 w-4 h-4 accent-emerald-600" />
                    <span dir="auto" className="flex-1 text-sm text-slate-800 text-start">{questions.indexOf(q) + 1}. {q.question_text}</span>
                    {q.image_url && <img src={q.image_url} alt="" className="w-12 h-12 rounded-lg object-cover" />}
                  </label>
                  {on && (
                    <details className="mt-2">
                      <summary className="text-xs font-semibold text-emerald-700 cursor-pointer">تعديل الإجابة{draft.mode === 'mcq' && ' والاختيارات'}</summary>
                      <div className="mt-2 space-y-2">
                        <textarea dir="auto" rows={2} value={o.answer ?? answerOf(q)} onChange={(e) => setOverride(q.id, { answer: e.target.value })} className={input} />
                        {draft.mode === 'mcq' && [0, 1, 2].map((i) => (
                          <input key={i} dir="auto" value={o.wrong?.[i] || ''} placeholder="اختيار غلط (سيبه فاضي = عشوائي)" className={input}
                            onChange={(e) => { const wrong = [0, 1, 2].map((j) => o.wrong?.[j] || ''); wrong[i] = e.target.value; setOverride(q.id, { wrong }) }} />
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              )
            })}
          </div>
        </Modal>
      )}
    </AdminLayout>
  )
}
