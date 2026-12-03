import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import Link from "next/link";
import { Diagram } from "./Diagram";
import { rehypeTerms, slugify, textOf } from "@/lib/terms";
import { glossaryById } from "@/lib/glossary";
import { chapters, pad } from "@/lib/course";

function TermTip({ id, chapter, children }: { id: string; chapter?: number; children: React.ReactNode }) {
  const t = glossaryById.get(id);
  if (!t) return <>{children}</>;
  const home = chapters.find((c) => c.num === t.chapter);
  return (
    <span className="term">
      <button type="button" className="term-btn" aria-describedby={`tip-${id}`}>
        {children}
      </button>
      <span className="term-tip" id={`tip-${id}`}>
        <b>{t.term}.</b> {t.def}{" "}
        <span className="term-links">
          {home && t.chapter !== chapter ? <Link href={`/chapters/${home.slug}`}>Chapter {pad(t.chapter)}</Link> : null}
          <Link href={`/glossary#${t.id}`}>Glossary</Link>
        </span>
      </span>
    </span>
  );
}

/** Turns repo-relative links (chapters/xx.md, ../demos/x.py) into site links. */
function rewriteHref(href = "") {
  const ch = href.match(/(?:^|\/)(\d{2}-[\w-]+)\.md$/);
  if (ch) return `/chapters/${ch[1]}`;
  if (href.includes("demos/")) return null; // demos are replaced by in-page simulators
  return href;
}

export function Markdown({ content, chapter, seen }: { content: string; chapter?: number; seen?: Set<string> }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={seen ? [rehypeRaw, rehypeTerms({ seen })] : [rehypeRaw]}
      components={{
        pre: ({ children }) => <>{children}</>,
        h2: ({ node, children }) => <h2 id={slugify(textOf(node as never))}>{children}</h2>,
        h3: ({ node, children }) => <h3 id={slugify(textOf(node as never))}>{children}</h3>,
        abbr: ({ node, children }) => {
          const id = (node?.properties?.dataTerm as string | undefined) ?? "";
          return id ? <TermTip id={id} chapter={chapter}>{children}</TermTip> : <abbr>{children}</abbr>;
        },
        code({ className, children }) {
          const lang = /language-(\w+)/.exec(className ?? "")?.[1];
          const text = String(children).replace(/\n$/, "");
          if (lang === "mermaid") return <Diagram source={text} />;
          if (lang || text.includes("\n")) return <pre><code>{text}</code></pre>;
          return <code>{children}</code>;
        },
        a({ href, children }) {
          const to = rewriteHref(href);
          if (to === null) return <span>{children}</span>;
          if (to.startsWith("/")) return <Link href={to}>{children}</Link>;
          return <a href={to} target="_blank" rel="noreferrer">{children}</a>;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
