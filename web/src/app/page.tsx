import Link from "next/link";
import { chapters, parts } from "@/lib/course";
import { allQuestionIds } from "@/lib/quizzes";
import { ChapterGrid, ContinueButton } from "@/components/Home";
import { Sim } from "@/components/sims";

export default function Home() {
  const simCount = chapters.reduce((n, c) => n + c.sims.length, 0);
  return (
    <div className="container">
      <section className="hero">
        <div className="eyebrow">System design, from scratch</div>
        <h1>
          From <em>one server</em> to designing Uber and Netflix.
        </h1>
        <p>
          Every chapter adds one piece only when a real problem forces it. Play with the simulators, answer the
          questions, and finish with a final exam.
        </p>
        <div className="hero-actions">
          <ContinueButton />
          <Link href="#chapters" className="btn">
            Browse chapters
          </Link>
        </div>
        <div className="stats">
          <div className="stat">
            <b>{chapters.length}</b>
            <span>chapters</span>
          </div>
          <div className="stat">
            <b>{simCount}</b>
            <span>interactive simulators</span>
          </div>
          <div className="stat">
            <b>{allQuestionIds.length}</b>
            <span>graded questions</span>
          </div>
          <div className="stat">
            <b>3</b>
            <span>interview case studies</span>
          </div>
        </div>
      </section>

      <section className="reading" style={{ padding: 0, maxWidth: 860, margin: 0 }}>
        <Sim name="load-balancer" />
      </section>

      <div id="chapters">
        {parts.map((part) => (
          <section key={part}>
            <div className="section-title">
              <h2>{part}</h2>
              <span>{chapters.filter((c) => c.part === part).length} chapters</span>
            </div>
            <ChapterGrid part={part} />
          </section>
        ))}
        <div className="section-title">
          <h2>Finish</h2>
        </div>
        <Link href="/exam" className="chapter-card" style={{ maxWidth: 420 }}>
          <span className="chapter-num">★</span>
          <div>
            <h3>Final exam</h3>
            <p>Mixed scenarios across everything. Pass to unlock your certificate.</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
