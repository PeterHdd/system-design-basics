"use client";
import { useEffect, useState } from "react";
import type { Question } from "@/lib/quizzes";
import { useProgress } from "@/lib/progress";
import { shuffledOrder } from "@/lib/scoring";

export function QuestionCard({ q, index }: { q: Question; index: number }) {
  const { answers, answer } = useProgress();
  const a = answers[q.id];
  const order = shuffledOrder(q.id, q.options.length);

  return (
    <div className="question">
      <div className="qn">Q{index + 1}</div>
      <h4>{q.q}</h4>
      <div className="options">
        {order.map((oi) => {
          const cls = !a ? "" : oi === q.answer ? "correct" : oi === a.choice ? "wrong" : "dim";
          return (
            <button key={oi} className={`option ${cls}`} disabled={!!a} onClick={() => answer(q.id, oi, oi === q.answer)}>
              {q.options[oi]}
            </button>
          );
        })}
      </div>
      {a && (
        <div className="explain">
          <b className={a.correct ? "good" : "bad"}>{a.correct ? "Correct." : "Not quite."}</b>
          {q.explain}
        </div>
      )}
    </div>
  );
}

export function Quiz({ title, questions }: { title: string; questions: Question[] }) {
  const { answers, resetQuestions } = useProgress();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!questions.length) return null;

  const answered = questions.filter((q) => answers[q.id]);
  const correct = answered.filter((q) => answers[q.id].correct).length;

  return (
    <section className="quiz" id="quiz">
      <div className="quiz-head">
        <h2>{title}</h2>
        {mounted && (
          <span className="score">
            {answered.length === questions.length ? `${correct}/${questions.length} correct` : `${answered.length}/${questions.length} answered`}
          </span>
        )}
        {mounted && answered.length > 0 && (
          <button className="btn btn-sm" onClick={() => resetQuestions(questions.map((q) => q.id))}>
            Retry
          </button>
        )}
      </div>
      {mounted ? questions.map((q, i) => <QuestionCard key={q.id} q={q} index={i} />) : <div className="question muted">Loading quiz…</div>}
    </section>
  );
}
