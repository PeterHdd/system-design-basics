import { quizzes, allQuestionIds, exam } from "./quizzes";
import type { Answer } from "./progress";

export function chapterScore(num: number, answers: Record<string, Answer>) {
  const qs = quizzes[num] ?? [];
  const answered = qs.filter((q) => answers[q.id]);
  const correct = answered.filter((q) => answers[q.id].correct).length;
  return { total: qs.length, answered: answered.length, correct, done: qs.length > 0 && answered.length === qs.length };
}

export function overallScore(answers: Record<string, Answer>) {
  const answered = allQuestionIds.filter((id) => answers[id]);
  const correct = answered.filter((id) => answers[id].correct).length;
  return { total: allQuestionIds.length, answered: answered.length, correct };
}

export const examId = (i: number) => `exam-${i + 1}`;

export function examScore(answers: Record<string, Answer>) {
  const ids = exam.map((_, i) => examId(i));
  const answered = ids.filter((id) => answers[id]);
  return { total: ids.length, answered: answered.length, correct: answered.filter((id) => answers[id].correct).length };
}

/** Deterministic option shuffle so the right answer isn't always in the same slot. */
export function shuffledOrder(id: string, n: number) {
  let seed = 0;
  for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
