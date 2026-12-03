import Link from "next/link";
import { chapters, pad } from "@/lib/course";
import { allQuestionIds } from "@/lib/quizzes";
import { ContinueButton, NextUp, PartChapters, PathList, ScoreValue } from "@/components/Home";
import { Icon } from "@/components/Icon";
import { Sim } from "@/components/sims";

const simCount = chapters.reduce((n, c) => n + c.sims.length, 0);

const sections = [
  {
    part: "Foundations",
    title: "Grow one system until it breaks.",
    intro:
      "Start with one server and one request. Each chapter adds a single piece (a second box, a load balancer, a replica, a cache, a queue) at the moment the last design stops coping, and you see why before you see how.",
    sim: "load-balancer",
    simNote: "Chapter 03 · Kill a server, mix in slow requests, and compare round robin with least connections.",
    cta: { label: "Start with one server" },
  },
  {
    part: "Interview case studies",
    title: "Then design the famous ones.",
    intro:
      "A repeatable framework for the interview itself, then three full designs worked from requirements to bottlenecks: a URL shortener, a ride-hailing app and a video streaming service.",
    sim: "geo-index",
    simNote: "Chapter 17 · Find the nearest drivers without scanning every driver on Earth.",
    cta: { label: "Learn the interview framework" },
  },
  {
    part: "Shipping safely",
    title: "And ship changes without an outage.",
    intro:
      "Code that passed every test still breaks in production. Canaries, feature flags and fast rollbacks let you find out on 1% of traffic instead of all of it.",
    sim: "canary",
    simNote: "Chapter 19 · Promote a release step by step and see how many users a bug reaches before rollback.",
    cta: { label: "Read the last chapter" },
  },
];

export default function Home() {
  const range = (part: string) => {
    const list = chapters.filter((c) => c.part === part);
    return list.length === 1 ? `Chapter ${pad(list[0].num)}` : `Chapters ${pad(list[0].num)}–${pad(list[list.length - 1].num)}`;
  };
  // Link targets come from the manifest so they never drift from the real slugs.
  const slugFor = (num: number) => chapters.find((c) => c.num === num)?.slug ?? chapters[0].slug;
  const ctas = [`/chapters/${slugFor(1)}`, `/chapters/${slugFor(15)}`, `/chapters/${slugFor(19)}`];

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1 id="hero-title">
              <span className="hero-brand">System Design Basics</span>
              <span className="hero-tag">From one server to Uber and Netflix.</span>
            </h1>
            <p className="hero-lede">
              {chapters.length} chapters, one system that keeps growing. Each chapter adds a piece only when the last design breaks.
              Play with the simulators, answer the quizzes, then pass the final exam.
            </p>
            <p className="hero-note">Free. No account needed. Progress saves in your browser.</p>
            <div className="row hero-actions">
              <ContinueButton />
              <Link href="#path" className="btn btn-lg">
                <Icon name="layers" size={18} />
                Browse chapters
              </Link>
            </div>
            <dl className="stats">
              <div>
                <dt>Chapters</dt>
                <dd>{chapters.length}</dd>
              </div>
              <div>
                <dt>Simulators</dt>
                <dd>{simCount}</dd>
              </div>
              <div>
                <dt>Your score</dt>
                <dd>
                  <ScoreValue />
                </dd>
              </div>
            </dl>
          </div>

          <div className="hero-side">
            <div className="window hero-path">
              <div className="titlebar">
                <span className="win-name">course / the-path</span>
                <span className="meta">{allQuestionIds.length} questions</span>
              </div>
              <PathList />
            </div>
            <div className="next-up-wrap">
              <Icon name="arrow-up" size={14} className="next-up-arrow" />
              <NextUp />
            </div>
          </div>
        </div>
      </section>

      <div id="path">
        {sections.map((s, i) => (
          <section key={s.part} className={`part${i % 2 ? " flip" : ""}`} aria-labelledby={`part-${i}`}>
            <div className="container part-grid">
              <div className="part-copy">
                <h2 id={`part-${i}`}>
                  <span className="part-num">{pad(i + 1)}</span>
                  {s.title}
                </h2>
                <p className="part-meta">
                  {s.part} · {range(s.part)}
                </p>
                <p className="part-intro">{s.intro}</p>
                <PartChapters part={s.part} />
                <Link href={ctas[i]} className="arrow-link">
                  {s.cta.label}
                  <Icon name="arrow-right" size={14} />
                </Link>
              </div>
              <div className="part-sim">
                <Sim name={s.sim} />
                <p className="part-sim-note">{s.simNote}</p>
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="closing" aria-labelledby="closing-title">
        <div className="container closing-inner">
          <h2 id="closing-title">The goal isn&rsquo;t to memorise boxes and arrows.</h2>
          <p>
            It&rsquo;s to know why each box is there. The final exam mixes scenarios from every chapter; score 70% to earn a
            certificate with its own link.
          </p>
          <div className="row closing-actions">
            <Link href="/exam" className="btn btn-primary btn-lg">
              <Icon name="award" size={18} />
              Take the final exam
            </Link>
            <Link href="/progress" className="btn btn-lg">
              <Icon name="chart" size={18} />
              See your progress
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
