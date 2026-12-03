// Copies ../chapters/*.md into web/content and builds a manifest.
// The markdown in /chapters stays the single source of truth.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = path.resolve(root, "..", "chapters");
const out = path.join(root, "content");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "chapters"), { recursive: true });

const plain = (s) =>
  s
    .replace(/```[\s\S]*?```/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^\s*(?:[-*]|\d+\.)\s+(.*?)([.:;!?])?$/gm, (_, item, end) => `${item}${end ?? ";"}`)
    .replace(/\*\*|`/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n)).replace(/[,;:.]$/, "") + "…");

const part = (n) => (n <= 14 ? "Foundations" : n <= 18 ? "Interview case studies" : "Shipping safely");

const manifest = fs
  .readdirSync(src)
  .filter((f) => f.endsWith(".md"))
  .sort()
  .map((file) => {
    const md = fs.readFileSync(path.join(src, file), "utf8");
    fs.writeFileSync(path.join(out, "chapters", file), md);
    const num = parseInt(file.slice(0, 2), 10);
    const slug = file.replace(/\.md$/, "");
    const heading = md.match(/^# (.+)$/m)?.[1] ?? slug;
    const title = heading.replace(/^\d+\s*·\s*/, "");
    // Whole "The problem" section, so a lead-in ending in ":" keeps the list that follows it.
    const problem = md.match(/## The problem\s+([\s\S]*?)(?=\n## |$)/)?.[1];
    const firstPara = md.split("\n\n").find((p) => p && !p.startsWith("#") && !p.startsWith("```") && !p.startsWith("<!--"));
    const summary = clip(plain(problem ?? firstPara ?? ""), 220);
    const sims = [...md.matchAll(/<!-- sim:([\w-]+) -->/g)].map((m) => m[1]);
    return { num, slug, file, title, part: part(num), summary, sims };
  });

fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2));

// Search index: one entry per chapter section, loaded lazily by the Course menu.
const slugify = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const search = [];
for (const c of manifest) {
  const md = fs.readFileSync(path.join(src, c.file), "utf8").replace(/```[\s\S]*?```/g, "").replace(/<details>[\s\S]*?<\/details>/g, "");
  let heading = null;
  let body = [];
  const flush = () => {
    const text = clip(plain(body.join("\n")), 260);
    if (heading !== null || text) search.push({ slug: c.slug, num: c.num, chapter: c.title, heading: heading ?? "", anchor: heading ? slugify(plain(heading)) : "", text });
  };
  for (const line of md.split("\n")) {
    const h = /^(##|###)\s+(.*)$/.exec(line);
    if (h) {
      flush();
      heading = plain(h[2]);
      body = [];
    } else if (!line.startsWith("# ")) body.push(line);
  }
  flush();
}
fs.writeFileSync(path.join(out, "search.json"), JSON.stringify(search));
console.log(`synced ${manifest.length} chapters`);
