"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { chapters, pad } from "@/lib/course";
import { useProgress } from "@/lib/progress";
import { chapterScore } from "@/lib/scoring";

export function ChapterGrid({ part }: { part: string }) {
  const { answers, reads } = useProgress();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="chapter-grid">
      {chapters
        .filter((c) => c.part === part)
        .map((c) => {
          const s = chapterScore(c.num, answers);
          return (
            <Link key={c.slug} href={`/chapters/${c.slug}`} className="chapter-card">
              <span className="chapter-num">{pad(c.num)}</span>
              <div>
                <h3>{c.title}</h3>
                <p>{c.summary}</p>
                <div className="chapter-meta">
                  {c.sims.length > 0 && <span className="tag tag-sim">{c.sims.length} sim{c.sims.length > 1 ? "s" : ""}</span>}
                  {mounted && s.done && (
                    <span className="tag tag-done">
                      ✓ {s.correct}/{s.total}
                    </span>
                  )}
                  {mounted && !s.done && reads[c.slug] && <span className="tag">read</span>}
                </div>
              </div>
            </Link>
          );
        })}
    </div>
  );
}

export function ContinueButton() {
  const { answers, reads } = useProgress();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const started = mounted && (Object.keys(reads).length > 0 || Object.keys(answers).length > 0);
  const next = chapters.find((c) => !chapterScore(c.num, answers).done) ?? chapters[0];
  return (
    <Link href={`/chapters/${started ? next.slug : chapters[0].slug}`} className="btn btn-primary">
      {started ? `Continue: ${pad(next.num)} ${next.title} →` : "Start learning →"}
    </Link>
  );
}
