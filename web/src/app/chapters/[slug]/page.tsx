import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { chapters, neighbours, pad } from "@/lib/course";
import { loadChapter } from "@/lib/chapters.server";
import { Markdown } from "@/components/Markdown";
import { Quiz } from "@/components/Quiz";
import { Sim } from "@/components/sims";
import { ChapterMenu, ChapterSidebar, MarkRead } from "@/components/ChapterSidebar";
import { DesignExercise } from "@/components/DesignExercise";
import { quizzes } from "@/lib/quizzes";
import { designExercises } from "@/lib/designExercises";

export function generateStaticParams() {
  return chapters.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const ch = chapters.find((c) => c.slug === slug);
  return ch ? { title: ch.title, description: ch.summary } : {};
}

export default async function ChapterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = loadChapter(slug);
  if (!data) notFound();
  const { meta, segments } = data;
  const { prev, next } = neighbours(slug);
  const exercise = designExercises[meta.num];
  const seen = new Set<string>(); // each glossary term gets one tooltip per page

  return (
    <div className="container chapter-layout">
      <ChapterSidebar current={slug} />
      <ChapterMenu current={slug} />
      <article className="doc" aria-labelledby="chapter-title">
        <div className="prose">
        <header className="chapter-head">
          <h1 id="chapter-title">{meta.title}</h1>
          <p className="chapter-meta">
            {meta.part} · Chapter {pad(meta.num)} of {pad(chapters.length)}
            {meta.sims.length ? ` · ${meta.sims.length} simulator${meta.sims.length > 1 ? "s" : ""}` : ""}
          </p>
        </header>

        {segments.map((s, i) => (s.type === "md" ? <Markdown key={i} content={s.content} chapter={meta.num} seen={seen} /> : <Sim key={i} name={s.name} />))}

        {exercise && <DesignExercise chapter={meta.num} exercise={exercise} />}
        <Quiz title={`Chapter ${pad(meta.num)} quiz`} questions={quizzes[meta.num] ?? []} />
        <MarkRead slug={slug} />

        <nav className="pager" aria-label="Chapter navigation">
          {prev && (
            <Link href={`/chapters/${prev.slug}`}>
              <small>Previous · {pad(prev.num)}</small>
              {prev.title}
            </Link>
          )}
          {next ? (
            <Link href={`/chapters/${next.slug}`} className="next">
              <small>Next · {pad(next.num)}</small>
              {next.title}
            </Link>
          ) : (
            <Link href="/exam" className="next">
              <small>Finish</small>
              Final exam
            </Link>
          )}
        </nav>
        </div>
      </article>
    </div>
  );
}
