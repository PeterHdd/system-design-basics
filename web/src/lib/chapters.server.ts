import fs from "node:fs";
import path from "node:path";
import { chapterBySlug } from "./course";

export type Segment = { type: "md"; content: string } | { type: "sim"; name: string };

/** Reads a chapter and splits it at `<!-- sim:name -->` markers so simulators render in place. */
export function loadChapter(slug: string) {
  const meta = chapterBySlug(slug);
  if (!meta) return null;
  const raw = fs.readFileSync(path.join(process.cwd(), "content", "chapters", meta.file), "utf8");
  const body = raw.replace(/^# .+\n/, ""); // title is rendered by the page header
  const segments: Segment[] = [];
  const re = /<!-- sim:([\w-]+) -->/g;
  let last = 0;
  for (const m of body.matchAll(re)) {
    segments.push({ type: "md", content: body.slice(last, m.index) });
    segments.push({ type: "sim", name: m[1] });
    last = m.index! + m[0].length;
  }
  segments.push({ type: "md", content: body.slice(last) });
  return { meta, segments };
}
