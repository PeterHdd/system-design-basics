"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { chapters, parts, pad, type ChapterMeta } from "@/lib/course";
import { useProgress } from "@/lib/progress";
import { chapterScore, overallScore } from "@/lib/scoring";
import { Icon } from "@/components/Icon";

function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

/** The chapter the reader should open next: first one whose quiz isn't finished, once they've started. */
function useNextChapter() {
  const { answers, reads } = useProgress();
  const mounted = useMounted();
  const started = mounted && (Object.keys(reads).length > 0 || Object.keys(answers).length > 0);
  const next = chapters.find((c) => !chapterScore(c.num, answers).done) ?? chapters[0];
  return { started, next: started ? next : chapters[0] };
}

export function ContinueButton() {
  const { started, next } = useNextChapter();
  return (
    <Link href={`/chapters/${next.slug}`} className="btn btn-primary btn-lg">
      <Icon name="book" size={18} />
      {started ? `Continue: ${pad(next.num)} ${next.title}` : "Start chapter 01"}
    </Link>
  );
}

/** The pill under the hero card: what to open next. */
export function NextUp() {
  const { started, next } = useNextChapter();
  return (
    <Link href={`/chapters/${next.slug}`} className="next-up">
      <span className="next-up-label">{started ? "Up next" : "Start here"}</span>
      <span className="next-up-title">
        {pad(next.num)} {next.title}
      </span>
      <Icon name="arrow-right" size={14} />
    </Link>
  );
}

export function ScoreValue() {
  const { answers } = useProgress();
  const mounted = useMounted();
  const s = overallScore(answers);
  return <>{mounted ? `${s.correct}/${s.total}` : `0/${s.total}`}</>;
}

function useStatus(c: ChapterMeta) {
  const { answers, reads } = useProgress();
  const mounted = useMounted();
  const s = chapterScore(c.num, answers);
  if (!mounted) return { label: "", tone: "" };
  if (s.done) return { label: `${s.correct}/${s.total}`, tone: "done" };
  if (reads[c.slug]) return { label: "read", tone: "read" };
  return { label: "", tone: "" };
}

function PathRow({ c, here, current }: { c: ChapterMeta; here: boolean; current?: string }) {
  const st = useStatus(c);
  return (
    <li>
      <Link
        href={`/chapters/${c.slug}`}
        className={`path-row${here ? " here" : ""}`}
        aria-current={current && here ? "page" : undefined}
      >
        <span className="n">{pad(c.num)}</span>
        <span className="t">{c.title}</span>
        <span className={`s ${st.tone}`}>
          {st.tone === "done" ? <Icon name="check" size={13} /> : null}
          {st.label}
        </span>
      </Link>
    </li>
  );
}

/** The whole course as one list: a group per part, a row per chapter, then the exam. */
export function PathList({ current }: { current?: string }) {
  const { started, next } = useNextChapter();
  const here = current ?? (started ? next.slug : undefined);

  return (
    <div className="path-list">
      {parts.map((part, pi) => {
        const list = chapters.filter((c) => c.part === part);
        return (
          <div key={part} className="path-group">
            <div className="path-part">
              <span>
                {pi + 1} · {part}
              </span>
              <span>
                {pad(list[0].num)}–{pad(list[list.length - 1].num)}
              </span>
            </div>
            <ol>
              {list.map((c) => (
                <PathRow key={c.slug} c={c} here={c.slug === here} current={current} />
              ))}
            </ol>
          </div>
        );
      })}
      <Link href="/exam" className="path-row path-exam">
        <span className="n">
          <Icon name="award" size={14} />
        </span>
        <span className="t">Final exam</span>
        <span className="s">70% to pass</span>
      </Link>
    </div>
  );
}

/** A part's chapters as a numbered list with one line of summary each, for the home page sections. */
export function PartChapters({ part }: { part: string }) {
  const list = chapters.filter((c) => c.part === part);
  return (
    <ol className="part-chapters">
      {list.map((c) => (
        <PartChapter key={c.slug} c={c} />
      ))}
    </ol>
  );
}

function PartChapter({ c }: { c: ChapterMeta }) {
  const st = useStatus(c);
  const summary = c.summary.split(/(?<=[.!?])\s/)[0];
  return (
    <li>
      <Link href={`/chapters/${c.slug}`}>
        <span className="n">{pad(c.num)}</span>
        <span className="body">
          <b>{c.title}</b>
          <small>{summary}</small>
        </span>
        <span className={`s ${st.tone}`}>
          {st.tone === "done" ? <Icon name="check" size={13} /> : null}
          {st.label}
        </span>
      </Link>
    </li>
  );
}
