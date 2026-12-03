"use client";
import { useEffect } from "react";
import { chapters, pad } from "@/lib/course";
import { useProgress } from "@/lib/progress";
import { PathList } from "@/components/Home";

export function ChapterSidebar({ current }: { current: string }) {
  return (
    <aside className="sidebar" aria-label="Chapters">
      <PathList current={current} />
    </aside>
  );
}

/** Below 960px the sidebar is hidden, so the chapter page shows this collapsible window instead. */
export function ChapterMenu({ current }: { current: string }) {
  const ch = chapters.find((c) => c.slug === current);
  return (
    <details className="chapter-menu">
      <summary>
        <span>All chapters</span>
        <span className="meta">{ch ? `${pad(ch.num)} of ${pad(chapters.length)}` : ""}</span>
      </summary>
      <PathList current={current} />
    </details>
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
