import { isEssay, type QuestionRow } from './questionType'
import { shuffleArray } from '../utils/helpers'

export type VariantMode = 'mcq' | 'essay'
export interface Override { answer?: string; wrong?: string[] }
export interface Variant {
  id: string
  exam_id: string
  name: string
  mode: VariantMode
  question_ids: string[] | null // null = all questions
  overrides: Record<string, Override>
}

export const MODE_LABEL: Record<VariantMode, string> = { mcq: 'اختيارات - MCQ', essay: 'كتابة - Essay' }
export const MODE_HINT: Record<VariantMode, string> = {
  mcq: 'عشان ابصمجها بسرعة و اراجع مثلاً بدل ما لسه هقعد اكتب 🤓',
  essay: 'عشان اتعود على كتابة الكلمات و ال spelling 🤚',
}

export const answerOf = (q: QuestionRow) =>
  ((isEssay(q) ? q.option_a : q[`option_${q.correct_answer.toLowerCase() as 'a' | 'b' | 'c' | 'd'}`]) || '').trim()

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** Returns the exam's questions with the variant applied. The rest stay untouched. */
export function applyVariant<T extends QuestionRow>(questions: T[], v: Variant | null): T[] {
  if (!v) return questions
  const picked = v.question_ids && new Set(v.question_ids.map(String))
  // one answer per question, using the admin's edited answer when there is one
  const answers = questions.map((q) => v.overrides[q.id]?.answer?.trim() || answerOf(q))

  return questions.map((q, i) => {
    const essay = isEssay(q)
    if ((picked && !picked.has(String(q.id))) || essay === (v.mode === 'essay') || !answers[i]) return q
    const base = { ...q, correct_answer: 'A' as const, option_a: answers[i], option_b: null, option_c: null, option_d: null }
    if (v.mode === 'essay') return { ...base, question_type: 'essay' }

    const used = new Set([norm(answers[i])])
    const wrong: string[] = []
    // admin's fixed choices first, then random answers from the other questions
    for (const text of [...(v.overrides[q.id]?.wrong || []), ...shuffleArray(answers)]) {
      if (wrong.length === 3) break
      if (!text.trim() || used.has(norm(text))) continue
      used.add(norm(text))
      wrong.push(text.trim())
    }
    if (!wrong.length) return q
    return { ...base, question_type: 'mcq', option_b: wrong[0], option_c: wrong[1] ?? null, option_d: wrong[2] ?? null }
  })
}
