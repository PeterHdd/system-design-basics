"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { chapters, pad } from "@/lib/course";
import { useProgress } from "@/lib/progress";
import { chapterScore, examScore, overallScore } from "@/lib/scoring";
import { authEnabled, supabase } from "@/lib/supabase";

const PASS_MARK = 0.7;

export default function ProgressPage() {
  const { answers, name, setName, user, syncing } = useProgress();
  const [mounted, setMounted] = useState(false);
  const [certId, setCertId] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [certError, setCertError] = useState("");
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="container page muted">Loading…</div>;

  const overall = overallScore(answers);
  const ex = examScore(answers);
  const pct = overall.total ? overall.correct / overall.total : 0;
  const examDone = ex.answered === ex.total;
  const examPct = ex.total ? ex.correct / ex.total : 0;
  const allChaptersDone = chapters.every((c) => chapterScore(c.num, answers).done);
  const passed = allChaptersDone && examDone && examPct >= PASS_MARK;

  return (
    <div className="container page" style={{ maxWidth: 940 }}>
      <section className="page-sheet" aria-labelledby="progress-title">
        <div className="page-body">
        <h1 id="progress-title">
          {overall.correct} / {overall.total} correct
        </h1>
        <p className="page-lede" style={{ marginBottom: 20 }}>
          {overall.answered} of {overall.total} chapter questions answered ({Math.round(pct * 100)}% correct overall).
          {authEnabled && !user && (
            <>
              {" "}
              <Link href="/login">Sign in</Link> to keep your progress across devices.
            </>
          )}
          {user && <> Synced to your account{syncing ? " (syncing…)" : ""}.</>}
        </p>

      <div className="row" style={{ marginBottom: 16 }}>
        <Link href="/review" className="btn">
          Review mistakes
        </Link>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="bar" style={{ height: 12 }}>
          <div style={{ width: `${(overall.answered / overall.total) * 100}%` }} />
        </div>
        <p className="muted" style={{ margin: "10px 0 0", fontSize: 14 }}>
          Completion: {Math.round((overall.answered / overall.total) * 100)}% · Final exam:{" "}
          {examDone ? `${ex.correct}/${ex.total}` : `${ex.answered}/${ex.total} answered`}
        </p>
      </div>

      <div className="card">
        <table className="progress-table">
          <tbody>
            {chapters.map((c) => {
              const s = chapterScore(c.num, answers);
              return (
                <tr key={c.slug}>
                  <td className="num">{pad(c.num)}</td>
                  <td>
                    <Link href={`/chapters/${c.slug}#quiz`}>
                      {c.title}
                    </Link>
                  </td>
                  <td className="barcell">
                    <div className="bar">
                      <div style={{ width: `${s.total ? (s.correct / s.total) * 100 : 0}%` }} />
                    </div>
                  </td>
                  <td className="score">{s.answered ? `${s.correct}/${s.total}` : "—"}</td>
                </tr>
              );
            })}
            <tr>
              <td className="num">★</td>
              <td>
                <Link href="/exam">
                  Final exam
                </Link>
              </td>
              <td className="barcell">
                <div className="bar">
                  <div style={{ width: `${(ex.correct / ex.total) * 100}%` }} />
                </div>
              </td>
              <td className="score">{ex.answered ? `${ex.correct}/${ex.total}` : "—"}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="section-title">
        <h2>Certificate</h2>
      </div>
      {passed ? (
        <>
          <div className="no-print" style={{ marginBottom: 12, maxWidth: 360 }}>
            <input className="input" name="name" autoComplete="name" aria-label="Name on certificate" placeholder="Name on certificate" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="cert">
            <div className="eyebrow">Certificate of completion</div>
            <h2>{name || "Your name"}</h2>
            <p className="muted">completed System Design Basics: all {chapters.length} chapters and the final exam</p>
            <p className="mono" style={{ fontSize: 22, margin: "18px 0 4px" }}>
              {overall.correct + ex.correct}/{overall.total + ex.total}
            </p>
            <p className="muted" style={{ fontSize: 13 }}>{new Date().toLocaleDateString("en-GB", { dateStyle: "long" })}</p>
          </div>
          <div className="row no-print" style={{ marginTop: 12 }}>
            {authEnabled && user ? (
              certId ? (
                <Link href={`/cert/${certId}`} className="btn btn-primary">
                  Open my verified certificate
                </Link>
              ) : (
                <button
                  className="btn btn-primary"
                  disabled={!name.trim() || issuing || syncing}
                  onClick={async () => {
                    setIssuing(true);
                    setCertError("");
                    const { data, error } = await supabase!.rpc("issue_certificate", { p_name: name.trim() });
                    setIssuing(false);
                    if (error) setCertError(error.message);
                    else setCertId(data as string);
                  }}
                >
                  {issuing ? "Checking your answers…" : "Get my verified certificate"}
                </button>
              )
            ) : authEnabled ? (
              <Link href="/login" className="btn btn-primary">
                Sign in to get a verified link
              </Link>
            ) : null}
            <button className="btn" onClick={() => window.print()}>
              Print / save as PDF
            </button>
          </div>
          {certError ? (
            <p className="notice no-print" style={{ marginTop: 12 }}>
              Couldn&apos;t issue the certificate: {certError}.
            </p>
          ) : null}
          {authEnabled && !user ? (
            <p className="muted no-print" style={{ fontSize: 13.5, marginTop: 8 }}>
              A verified certificate has its own link that anyone can open, with a preview image for LinkedIn and X. Your answers are checked on the server first.
            </p>
          ) : null}
        </>
      ) : (
        <div className="notice">
          Finish every chapter quiz and score at least {Math.round(PASS_MARK * 100)}% on the <Link href="/exam">final exam</Link> to unlock
          your certificate.
        </div>
      )}
        </div>
      </section>
    </div>
  );
}
