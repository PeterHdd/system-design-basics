"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { chapters, parts, pad } from "@/lib/course";
import { useProgress } from "@/lib/progress";
import { chapterScore } from "@/lib/scoring";

export function ChapterSidebar({ current }: { current: string }) {
  const { answers } = useProgress();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <aside className="sidebar">
      {parts.map((part) => (
        <div key={part}>
          <h4>{part}</h4>
          {chapters
            .filter((c) => c.part === part)
            .map((c) => {
              const s = chapterScore(c.num, answers);
              return (
                <Link key={c.slug} href={`/chapters/${c.slug}`} className={c.slug === current ? "active" : ""}>
                  <span className="n">{pad(c.num)}</span>
                  <span>{c.title}</span>
                  {mounted && s.done && <span className="check">✓</span>}
                </Link>
              );
            })}
        </div>
      ))}
      <h4>Finish</h4>
      <Link href="/exam">
        <span className="n">★</span>
        <span>Final exam</span>
      </Link>
    </aside>
  );
}

export function MarkRead({ slug }: { slug: string }) {
  const { markRead } = useProgress();
  useEffect(() => {
    const t = setTimeout(() => markRead(slug), 5000); // count a visit after 5 s on the page
    return () => clearTimeout(t);
  }, [slug, markRead]);
  return null;
}
