"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { exam } from "@/lib/quizzes";
import { QuestionCard } from "@/components/Quiz";
import { useProgress } from "@/lib/progress";
import { examId, examScore } from "@/lib/scoring";

const examQuestions = exam.map((q, i) => ({ ...q, id: examId(i) }));

export default function ExamPage() {
  const { answers, resetQuestions } = useProgress();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const s = examScore(answers);
  const done = s.answered === s.total;

  return (
    <div className="container" style={{ maxWidth: 820 }}>
      <div className="page-head">
        <div className="eyebrow">Final exam</div>
        <h1>Put it all together</h1>
        <p>
          {exam.length} mixed scenarios from every chapter. Your first answer counts, and 70% or more unlocks the certificate on
          your <Link href="/progress">progress page</Link>.
        </p>
      </div>
      {mounted && (
        <section className="quiz" style={{ marginTop: 0 }}>
          <div className="quiz-head">
            <h2>Exam</h2>
            <span className="score">{done ? `${s.correct}/${s.total} correct` : `${s.answered}/${s.total} answered`}</span>
            {s.answered > 0 && (
              <button className="btn btn-sm" onClick={() => resetQuestions(examQuestions.map((q) => q.id))}>
                Retake
              </button>
            )}
          </div>
          {examQuestions.map((q, i) => (
            <QuestionCard key={q.id} q={q} index={i} />
          ))}
        </section>
      )}
      {mounted && done && (
        <div className="card" style={{ marginTop: 16 }}>
          {s.correct / s.total >= 0.7 ? (
            <>
              <b className="good">Passed.</b> <Link href="/progress">See your certificate →</Link>
            </>
          ) : (
            <>
              <b className="warn">Not yet.</b> Review the chapters behind the questions you missed, then retake the exam.
            </>
          )}
        </div>
      )}
    </div>
  );
}
