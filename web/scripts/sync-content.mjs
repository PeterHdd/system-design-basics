// Copies ../chapters/*.md into web/content and builds a manifest.
// The markdown in /chapters stays the single source of truth.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const src = path.resolve(root, "..", "chapters");
const out = path.join(root, "content");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "chapters"), { recursive: true });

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
    const problem = md.match(/## The problem\s+([\s\S]*?)\n\n/)?.[1];
    const firstPara = md.split("\n\n").find((p) => p && !p.startsWith("#") && !p.startsWith("```") && !p.startsWith("<!--"));
    const summary = (problem ?? firstPara ?? "").replace(/\*\*/g, "").replace(/\n/g, " ").slice(0, 220);
    const sims = [...md.matchAll(/<!-- sim:([\w-]+) -->/g)].map((m) => m[1]);
    return { num, slug, file, title, part: part(num), summary, sims };
  });

fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`synced ${manifest.length} chapters`);
