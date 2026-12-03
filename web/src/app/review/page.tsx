"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { quizzes, exam, type Question } from "@/lib/quizzes";
import { chapters, pad } from "@/lib/course";
import { useProgress } from "@/lib/progress";
import { examId } from "@/lib/scoring";
import { QuestionCard } from "@/components/Quiz";

type Item = { q: Question; where: string; href: string };

// Every question in the course, with where it lives.
const ALL: Item[] = [
  ...Object.entries(quizzes).flatMap(([num, qs]) => {
    const ch = chapters.find((c) => c.num === Number(num));
    return qs.map((q) => ({ q, where: `Chapter ${pad(Number(num))}${ch ? `: ${ch.title}` : ""}`, href: ch ? `/chapters/${ch.slug}#quiz` : "/" }));
  }),
  ...exam.map((q, i) => ({ q: { ...q, id: examId(i) }, where: "Final exam", href: "/exam" })),
];

export default function ReviewPage() {
  const { answers, resetQuestions } = useProgress();
  const [mounted, setMounted] = useState(false);
  const [retry, setRetry] = useState<Item[] | null>(null);
  useEffect(() => setMounted(true), []);

  const wrong = useMemo(() => ALL.filter((it) => answers[it.q.id] && !answers[it.q.id].correct), [answers]);

  if (!mounted) return <div className="container page muted">Loading…</div>;

  const fixed = retry ? retry.filter((it) => answers[it.q.id]?.correct).length : 0;
  const done = retry ? retry.filter((it) => answers[it.q.id]).length : 0;

  return (
    <div className="container page" style={{ maxWidth: 900 }}>
      <section className="page-sheet" aria-labelledby="review-title">
        <div className="page-body">
          <h1 id="review-title">Review your mistakes</h1>
          {retry ? (
            <p className="page-lede">
              Retrying {retry.length} question{retry.length === 1 ? "" : "s"}: {done} answered, {fixed} right this time.{" "}
              {done === retry.length && (
                <button className="btn btn-sm" onClick={() => setRetry(null)}>
                  Back to the list
                </button>
              )}
            </p>
          ) : wrong.length ? (
            <>
              <p className="page-lede" style={{ marginBottom: 16 }}>
                You got {wrong.length} question{wrong.length === 1 ? "" : "s"} wrong. Read what you picked and the right answer, then try
                again. Retrying replaces your first answer.
              </p>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setRetry(wrong);
                  resetQuestions(wrong.map((it) => it.q.id));
                }}
              >
                {wrong.length === 1 ? "Retry it" : `Retry all ${wrong.length}`}
              </button>
            </>
          ) : (
            <p className="page-lede">
              Nothing to review yet. Questions you get wrong in a chapter quiz or the <Link href="/exam">final exam</Link> show up here.
            </p>
          )}
        </div>
      </section>

      {retry ? (
        <section className="quiz" style={{ marginTop: 32 }} aria-label="Retry questions">
          <div className="quiz-head">
            <h2>Second try</h2>
            <span className="score">
              {done}/{retry.length} answered
            </span>
          </div>
          {retry.map((it, i) => (
            <QuestionCard key={it.q.id} q={it.q} index={i} />
          ))}
        </section>
      ) : wrong.length ? (
        <section className="window" style={{ marginTop: 32 }} aria-label="Questions you got wrong">
          <div className="titlebar">
            <span className="win-name">review / wrong-answers</span>
            <span className="meta">{wrong.length}</span>
          </div>
          <ol className="mistakes">
            {wrong.map((it) => (
              <li key={it.q.id}>
                <small>
                  <Link href={it.href}>{it.where}</Link>
                </small>
                <b>{it.q.q}</b>
                <span className="bad">You picked: {it.q.options[answers[it.q.id].choice]}</span>
                <span className="good">Right answer: {it.q.options[it.q.answer]}</span>
                <span className="muted">{it.q.explain}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
