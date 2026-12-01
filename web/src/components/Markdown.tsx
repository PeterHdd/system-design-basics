import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import Link from "next/link";
import { Mermaid } from "./Mermaid";

/** Turns repo-relative links (chapters/xx.md, ../demos/x.py) into site links. */
function rewriteHref(href = "") {
  const ch = href.match(/(?:^|\/)(\d{2}-[\w-]+)\.md$/);
  if (ch) return `/chapters/${ch[1]}`;
  if (href.includes("demos/")) return null; // demos are replaced by in-page simulators
  return href;
}

export function Markdown({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeRaw]}
      components={{
        pre: ({ children }) => <>{children}</>,
        code({ className, children }) {
          const lang = /language-(\w+)/.exec(className ?? "")?.[1];
          const text = String(children).replace(/\n$/, "");
          if (lang === "mermaid") return <Mermaid chart={text} />;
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
