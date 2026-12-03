import type { Metadata } from "next";
import Link from "next/link";
import { glossary } from "@/lib/glossary";
import { chapters, pad } from "@/lib/course";

export const metadata: Metadata = { title: "Glossary", description: "Every system design term used in the course, in plain English." };

const sorted = [...glossary].sort((a, b) => a.term.localeCompare(b.term, "en", { sensitivity: "base" }));
const letters = [...new Set(sorted.map((t) => t.term[0].toUpperCase()))];

export default function GlossaryPage() {
  return (
    <div className="container page" style={{ maxWidth: 940 }}>
      <section className="page-sheet" aria-labelledby="glossary-title">
        <div className="page-body">
          <h1 id="glossary-title">Glossary</h1>
          <p className="page-lede" style={{ marginBottom: 18 }}>
            Every term the course uses, in plain English. In the chapters, words with a dotted underline show the same
            definition when you hover or tap them.
          </p>
          <nav className="letters" aria-label="Jump to letter">
            {letters.map((l) => (
              <a key={l} href={`#letter-${l}`}>
                {l}
              </a>
            ))}
          </nav>
          <dl className="glossary-list">
            {sorted.map((t, i) => {
              const ch = chapters.find((c) => c.num === t.chapter);
              const first = i === 0 || sorted[i - 1].term[0].toUpperCase() !== t.term[0].toUpperCase();
              return (
                <div key={t.id} id={t.id}>
                  <dt id={first ? `letter-${t.term[0].toUpperCase()}` : undefined}>{t.term}</dt>
                  <dd>
                    {t.def}
                    {ch ? (
                      <small>
                        Explained in <Link href={`/chapters/${ch.slug}`}>Chapter {pad(ch.num)}: {ch.title}</Link>
                      </small>
                    ) : null}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      </section>
    </div>
  );
}
