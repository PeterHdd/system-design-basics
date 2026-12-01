"use client";
import { useEffect, useState } from "react";
import type { DesignExerciseData } from "@/lib/designExercises";
import { supabase } from "@/lib/supabase";

type Feedback = { score: number; covered: boolean[]; feedback: string };

export function DesignExercise({ chapter, exercise }: { chapter: number; exercise: DesignExerciseData }) {
  const key = `sdb-${exercise.id}`;
  const [text, setText] = useState("");
  const [result, setResult] = useState<Feedback | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error" | "self">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (saved) {
        setText(saved.text ?? "");
        setResult(saved.result ?? null);
      }
    } catch {}
  }, [key]);

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ text, result }));
    } catch {}
  }, [key, text, result]);

  async function grade() {
    setState("loading");
    setMessage("");
    try {
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ chapter, answer: text }),
      });
      const body = await res.json();
      if (res.status === 501) {
        setState("self");
        setMessage("AI feedback isn't configured on this site, so check yourself against the rubric below.");
        return;
      }
      if (!res.ok) throw new Error(body.error ?? "Something went wrong");
      setResult(body);
      setState("idle");
    } catch (e) {
      setState("error");
      setMessage(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  const showRubric = state === "self" || result;

  return (
    <section className="sim" style={{ borderColor: "rgba(243,181,87,.4)" }}>
      <div className="sim-head">
        <span className="sim-badge" style={{ color: "var(--warn)", borderColor: "rgba(243,181,87,.4)" }}>
          your turn
        </span>
        <h3>Design exercise</h3>
      </div>
      <div className="sim-body">
        <p style={{ marginTop: 0 }}>{exercise.prompt}</p>
        <textarea
          className="input"
          rows={10}
          placeholder="Requirements… estimates… API… data model… high-level design… deep dive…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={6000}
        />
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn btn-primary" disabled={text.trim().length < 80 || state === "loading"} onClick={grade}>
            {state === "loading" ? "Reviewing…" : "Get feedback"}
          </button>
          <button className="btn" onClick={() => setState("self")}>
            Show rubric
          </button>
          <span className="muted" style={{ fontSize: 13 }}>
            {text.length}/6000 · saved in this browser
          </span>
        </div>
        {message && (
          <p className="notice" style={{ marginTop: 12 }}>
            {message}
          </p>
        )}
        {result && (
          <div className="explain" style={{ marginTop: 14 }}>
            <b className={result.score >= 7 ? "good" : result.score >= 4 ? "warn" : "bad"}>{result.score}/10</b>
            {result.feedback}
          </div>
        )}
        {showRubric && (
          <ul style={{ marginTop: 14, paddingLeft: 0, listStyle: "none" }}>
            {exercise.rubric.map((r, i) => (
              <li key={i} style={{ padding: "4px 0" }}>
                <span className={result ? (result.covered[i] ? "good" : "bad") : "muted"} style={{ fontFamily: "var(--mono)", marginRight: 8 }}>
                  {result ? (result.covered[i] ? "✓" : "✗") : "□"}
                </span>
                {r}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
