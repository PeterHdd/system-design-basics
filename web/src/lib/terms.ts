// Rehype step: wraps the first mention of each glossary term on a page in an <abbr data-term>,
// which the Markdown component renders as a tooltip.
import type { Element, ElementContent, Root, RootContent, Text } from "hast";
import { glossary, type Term } from "./glossary";

const SKIP = new Set(["code", "pre", "a", "h1", "h2", "h3", "h4", "h5", "h6", "summary", "abbr", "th", "button", "script", "style"]);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RE = new Map<string, RegExp>(
  glossary.map((t: Term) => [
    t.id,
    new RegExp(`(?<![\\w-])(?:${[...t.match].sort((a, b) => b.length - a.length).map(esc).join("|")})(?![\\w-])`, t.cs ? "" : "i"),
  ]),
);

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function rehypeTerms({ seen }: { seen: Set<string> }) {
  const split = (value: string): ElementContent[] => {
    const parts: ElementContent[] = [];
    let rest = value;
    for (;;) {
      let best: { index: number; len: number; id: string } | null = null;
      for (const t of glossary) {
        if (seen.has(t.id)) continue;
        const m = RE.get(t.id)!.exec(rest);
        if (m && (!best || m.index < best.index)) best = { index: m.index, len: m[0].length, id: t.id };
      }
      if (!best) break;
      if (best.index) parts.push({ type: "text", value: rest.slice(0, best.index) });
      parts.push({
        type: "element",
        tagName: "abbr",
        properties: { dataTerm: best.id },
        children: [{ type: "text", value: rest.slice(best.index, best.index + best.len) }],
      });
      seen.add(best.id);
      rest = rest.slice(best.index + best.len);
    }
    if (rest) parts.push({ type: "text", value: rest });
    return parts;
  };
  const walk = (node: Root | Element) => {
    const out: (RootContent | ElementContent)[] = [];
    for (const child of node.children) {
      if (child.type === "element") {
        if (!SKIP.has(child.tagName)) walk(child);
        out.push(child);
      } else if (child.type === "text") out.push(...split((child as Text).value));
      else out.push(child);
    }
    node.children = out as typeof node.children;
  };
  return () => (tree: Root) => walk(tree);
}

export function textOf(node: { type: string; value?: string; children?: unknown[] } | undefined): string {
  if (!node) return "";
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map((c) => textOf(c as never)).join("");
}
