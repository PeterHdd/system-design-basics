// Parses the Mermaid source kept in the chapter markdown and lays it out on the server,
// so the site renders its own diagrams (no Mermaid in the browser bundle).
import { Graph, layout } from "@dagrejs/dagre";

export const FONT = 13;
export const LINE = 17;

/* ---------- text ---------- */

const NARROW = new Set(" il.,:;'|!jtf[]()/\\·");
function charW(c: string) {
  if (NARROW.has(c)) return 3.8;
  if (c === "m" || c === "w") return 10;
  if (c === "M" || c === "W") return 11;
  if (/[A-Z]/.test(c)) return 8.4;
  if (/[0-9]/.test(c)) return 7.1;
  if (c.charCodeAt(0) > 0x2000) return 12;
  return 6.8;
}
export function textW(s: string, size = FONT) {
  let w = 0;
  for (const c of s) w += charW(c);
  return (w * size) / 13;
}
export function labelLines(raw: string): string[] {
  let s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"')) s = s.slice(1, -1);
  s = s.replace(/#quot;|&quot;/g, '"').replace(/&amp;/g, "&").replace(/\*\*|`/g, "");
  return s.split(/<br\s*\/?>/i).map((l) => l.trim());
}
const widest = (lines: string[], size = FONT) => Math.max(0, ...lines.map((l) => textW(l, size)));

/* ---------- flowchart ---------- */

export type Shape = "rect" | "round" | "stadium" | "db" | "queue" | "hex" | "diamond" | "circle" | "flag" | "start" | "end" | "note";
export type FNode = { id: string; lines: string[]; shape: Shape; x: number; y: number; w: number; h: number };
export type FEdge = {
  from: string; to: string; label?: string[]; style: "solid" | "dotted" | "thick"; arrow: boolean;
  points: { x: number; y: number }[]; lx?: number; ly?: number; lw?: number; lh?: number;
};
export type FGroup = { id: string; title: string; x: number; y: number; w: number; h: number; depth: number };
export type FlowModel = { kind: "flow"; width: number; height: number; nodes: FNode[]; edges: FEdge[]; groups: FGroup[] };

const OPENERS: [string, string, Shape][] = [
  ["[(", ")]", "db"], ["[[", "]]", "queue"], ["([", "])", "stadium"], ["((", "))", "circle"], ["{{", "}}", "hex"],
  ["[/", "/]", "rect"], ["[\\", "\\]", "rect"], ["[", "]", "rect"], ["(", ")", "round"], ["{", "}", "diamond"], [">", "]", "flag"],
];
const EDGE_TXT = /^\s*(--|-\.|==)\s+(.+?)\s+(-{2,}>|\.+->|={2,}>|-{3,})\s*/;
const EDGE = /^\s*<?(-\.+-?>|-\.+-|={2,}>|={3,}|-{2,}>|-{3,})(?:\|([^|]*)\|)?\s*/;
const ID = /^[A-Za-z0-9_]+(?:-[A-Za-z0-9_]+)*/;

type RawNode = { lines: string[]; shape: Shape; parent?: string; order: number };
type RawEdge = { from: string; to: string; label?: string[]; style: FEdge["style"]; arrow: boolean };
type RawFlow = { dir: string; nodes: Map<string, RawNode>; edges: RawEdge[]; groups: { id: string; title: string; parent?: string }[] };

function edgeStyle(op: string): FEdge["style"] {
  return op.includes(".") ? "dotted" : op.includes("=") ? "thick" : "solid";
}

export function parseFlow(src: string): RawFlow {
  const lines = src.split("\n").map((l) => l.replace(/%%.*$/, "").trim()).filter(Boolean);
  let dir = /\b(LR|RL|TB|TD|BT)\b/.exec(lines[0])?.[1] ?? "TB";
  if (dir === "TD") dir = "TB";
  const nodes = new Map<string, RawNode>();
  const edges: RawEdge[] = [];
  const groups: RawFlow["groups"] = [];
  const stack: string[] = [];
  let order = 0;
  let anon = 0;

  const groupIds = new Set<string>();
  const ensure = (id: string, text?: string, shape?: Shape) => {
    if (groupIds.has(id) && text === undefined) return; // a reference to a subgraph, resolved at layout
    let n = nodes.get(id);
    if (!n) {
      n = { lines: [id], shape: "rect", parent: stack.at(-1), order: order++ };
      nodes.set(id, n);
    }
    if (text !== undefined) {
      n.lines = labelLines(text);
      n.shape = shape ?? "rect";
      if (stack.length && !n.parent) n.parent = stack.at(-1);
    }
  };

  const readGroup = (s: string, i: number): [string[], number] => {
    const ids: string[] = [];
    for (;;) {
      while (s[i] === " ") i++;
      const m = ID.exec(s.slice(i));
      if (!m) break;
      const id = m[0];
      i += id.length;
      let shaped = false;
      for (const [o, c, shape] of OPENERS) {
        if (!s.startsWith(o, i)) continue;
        const j = i + o.length;
        let text: string;
        let end: number;
        if (s[j] === '"') {
          const k = s.indexOf('"', j + 1);
          text = s.slice(j, k + 1);
          end = s.indexOf(c, k + 1);
        } else {
          end = s.indexOf(c, j);
          text = s.slice(j, end);
        }
        if (end < 0) end = s.length - c.length;
        ensure(id, text, shape);
        i = end + c.length;
        shaped = true;
        break;
      }
      if (!shaped) ensure(id);
      ids.push(id);
      while (s[i] === " ") i++;
      if (s[i] === "&") {
        i++;
        continue;
      }
      break;
    }
    return [ids, i];
  };

  for (const line of lines.slice(1)) {
    const sg = /^subgraph\s+(.*)$/.exec(line);
    if (sg) {
      const rest = sg[1].trim();
      let id: string;
      let title: string;
      const named = /^([A-Za-z0-9_-]+)\s*\[(.*)\]$/.exec(rest);
      if (named) [id, title] = [named[1], labelLines(named[2]).join(" ")];
      else if (rest.startsWith('"')) [id, title] = [`__g${anon++}`, labelLines(rest).join(" ")];
      else [id, title] = [rest, rest];
      nodes.delete(id); // a group referenced before its declaration was created as a node
      groupIds.add(id);
      groups.push({ id, title, parent: stack.at(-1) });
      stack.push(id);
      continue;
    }
    if (line === "end") {
      stack.pop();
      continue;
    }
    if (/^(direction|classDef|class|style|linkStyle|click)\b/.test(line)) continue;

    let [left, i] = readGroup(line, 0);
    while (i < line.length) {
      const rest = line.slice(i);
      let label: string | undefined;
      let op: string;
      const t = EDGE_TXT.exec(rest);
      const m = t ? null : EDGE.exec(rest);
      if (t) [op, label] = [t[1] + t[3], t[2]];
      else if (m) [op, label] = [m[1], m[2]];
      else break;
      i += (t ?? m)![0].length;
      const [right, j] = readGroup(line, i);
      i = j;
      for (const a of left) for (const b of right) {
        edges.push({ from: a, to: b, label: label ? labelLines(label) : undefined, style: edgeStyle(op), arrow: op.endsWith(">") });
      }
      left = right;
    }
  }
  return { dir, nodes, edges, groups };
}

function nodeSize(n: RawNode) {
  const tw = widest(n.lines);
  const th = n.lines.length * LINE;
  switch (n.shape) {
    case "start":
    case "end":
      return { w: 18, h: 18 };
    case "circle": {
      const d = Math.max(tw, th) + 26;
      return { w: d, h: d };
    }
    case "diamond":
      return { w: tw * 1.45 + 40, h: th * 1.6 + 30 };
    case "hex":
      return { w: tw + 46, h: th + 22 };
    case "db":
      return { w: tw + 30, h: th + 34 };
    case "queue":
      return { w: tw + 42, h: th + 20 };
    case "note":
      return { w: tw + 24, h: th + 16 };
    default:
      return { w: tw + 30, h: th + 20 };
  }
}

export function layoutFlow(raw: RawFlow): FlowModel {
  const g = new Graph({ compound: true, multigraph: true });
  g.setGraph({ rankdir: raw.dir, nodesep: 34, ranksep: raw.dir === "LR" || raw.dir === "RL" ? 64 : 54, edgesep: 14, marginx: 8, marginy: 8 });
  g.setDefaultEdgeLabel(() => ({}));

  const groupIds = new Set(raw.groups.map((x) => x.id));
  for (const grp of raw.groups) {
    g.setNode(grp.id, {});
    if (grp.parent) g.setParent(grp.id, grp.parent);
  }
  for (const [id, n] of raw.nodes) {
    const sz = nodeSize(n);
    g.setNode(id, { width: sz.w, height: sz.h });
    if (n.parent && groupIds.has(n.parent)) g.setParent(id, n.parent);
  }

  // Edges can't attach to a cluster in dagre: point them at the cluster's first node instead.
  const firstIn = (gid: string): string | undefined => {
    const inside = (id: string) => {
      let p = raw.nodes.get(id)?.parent;
      while (p) {
        if (p === gid) return true;
        p = raw.groups.find((x) => x.id === p)?.parent;
      }
      return false;
    };
    return [...raw.nodes.entries()].filter(([id]) => inside(id)).sort((a, b) => a[1].order - b[1].order)[0]?.[0];
  };
  const resolve = (id: string) => (groupIds.has(id) ? firstIn(id) : id);

  const kept: RawEdge[] = [];
  raw.edges.forEach((e) => {
    const from = resolve(e.from);
    const to = resolve(e.to);
    if (!from || !to) return;
    const lw = e.label ? widest(e.label, 12) + 12 : 0;
    const lh = e.label ? e.label.length * 15 + 6 : 0;
    g.setEdge(from, to, { width: lw, height: lh, labelpos: "c", minlen: 1 }, `e${kept.length}`);
    kept.push({ ...e, from, to });
  });

  layout(g);

  const nodes: FNode[] = [...raw.nodes.entries()].map(([id, n]) => {
    const p = g.node(id);
    return { id, lines: n.lines, shape: n.shape, x: p.x, y: p.y, w: p.width, h: p.height };
  });
  const depthOf = (id: string) => {
    let d = 0;
    let p = raw.groups.find((x) => x.id === id)?.parent;
    while (p) {
      d++;
      p = raw.groups.find((x) => x.id === p)?.parent;
    }
    return d;
  };
  const TITLE = 24;
  const groups: FGroup[] = raw.groups
    .filter((grp) => g.node(grp.id)?.width)
    .map((grp) => {
      const p = g.node(grp.id);
      const w = Math.max(p.width + 16, textW(grp.title, 12.5) + 28);
      return { id: grp.id, title: grp.title, x: p.x - w / 2, y: p.y - p.height / 2 - TITLE, w, h: p.height + TITLE + 8, depth: depthOf(grp.id) };
    })
    .sort((a, b) => a.depth - b.depth);
  const edges: FEdge[] = kept.map((e, idx) => {
    const p = g.edge({ v: e.from, w: e.to, name: `e${idx}` });
    return {
      ...e, points: p.points ?? [],
      lx: e.label ? p.x : undefined, ly: e.label ? p.y : undefined, lw: p.width, lh: p.height,
    };
  });

  // Normalise to a tight box (group titles can poke above dagre's own bounds).
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const grow = (x1: number, y1: number, x2: number, y2: number) => {
    minX = Math.min(minX, x1); minY = Math.min(minY, y1); maxX = Math.max(maxX, x2); maxY = Math.max(maxY, y2);
  };
  nodes.forEach((n) => grow(n.x - n.w / 2, n.y - n.h / 2, n.x + n.w / 2 + 3, n.y + n.h / 2 + 3));
  groups.forEach((r) => grow(r.x, r.y, r.x + r.w, r.y + r.h));
  edges.forEach((e) => {
    e.points.forEach((pt) => grow(pt.x, pt.y, pt.x, pt.y));
    if (e.lx !== undefined) grow(e.lx - (e.lw ?? 0) / 2, e.ly! - (e.lh ?? 0) / 2, e.lx + (e.lw ?? 0) / 2, e.ly! + (e.lh ?? 0) / 2);
  });
  const PAD = 6;
  const dx = PAD - minX;
  const dy = PAD - minY;
  nodes.forEach((n) => { n.x += dx; n.y += dy; });
  groups.forEach((r) => { r.x += dx; r.y += dy; });
  edges.forEach((e) => {
    e.points = e.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
    if (e.lx !== undefined) { e.lx += dx; e.ly! += dy; }
  });
  return { kind: "flow", width: Math.ceil(maxX - minX + PAD * 2), height: Math.ceil(maxY - minY + PAD * 2), nodes, edges, groups };
}

/* ---------- state diagram → flowchart ---------- */

export function parseState(src: string): RawFlow {
  const nodes = new Map<string, RawNode>();
  const edges: RawEdge[] = [];
  let order = 0;
  let notes = 0;
  const ensure = (id: string, shape: Shape = "round", lines = [id.replace(/([a-z])([A-Z])/g, "$1 $2")]) => {
    if (!nodes.has(id)) nodes.set(id, { lines, shape, order: order++ });
    return id;
  };
  let starts = 0;
  let ends = 0;
  for (const line of src.split("\n").slice(1).map((l) => l.trim()).filter(Boolean)) {
    const note = /^note\s+(right of|left of|over)\s+(\w+)\s*:\s*(.*)$/i.exec(line);
    if (note) {
      const id = `__note${notes++}`;
      nodes.set(id, { lines: labelLines(note[3]), shape: "note", order: order++ });
      edges.push({ from: ensure(note[2]), to: id, style: "dotted", arrow: false });
      continue;
    }
    const tr = /^(\[\*\]|\w+)\s*-->\s*(\[\*\]|\w+)\s*(?::\s*(.*))?$/.exec(line);
    if (!tr) continue;
    const from = tr[1] === "[*]" ? ensure(`__start${starts++}`, "start", [""]) : ensure(tr[1]);
    const to = tr[2] === "[*]" ? ensure(`__end${ends++}`, "end", [""]) : ensure(tr[2]);
    edges.push({ from, to, label: tr[3] ? labelLines(tr[3]) : undefined, style: "solid", arrow: true });
  }
  return { dir: "LR", nodes, edges, groups: [] };
}

/* ---------- sequence diagram ---------- */

export type SeqParticipant = { id: string; label: string; x: number; w: number };
export type SeqMsg = { t: "msg"; from: number; to: number; text: string[]; dashed: boolean; cross: boolean; y: number; n?: number };
export type SeqNote = { t: "note"; x: number; w: number; y: number; h: number; text: string[] };
export type SeqFrame = { t: "frame"; kind: string; label: string; x: number; w: number; y: number; h: number; dividers: { y: number; label: string }[] };
export type SeqModel = { kind: "seq"; width: number; height: number; headH: number; participants: SeqParticipant[]; msgs: SeqMsg[]; notes: SeqNote[]; frames: SeqFrame[] };

type SeqTok =
  | { t: "msg"; from: string; to: string; text: string[]; dashed: boolean; cross: boolean }
  | { t: "note"; pos: string; who: string[]; text: string[] }
  | { t: "open"; kind: string; label: string }
  | { t: "else"; label: string }
  | { t: "close" };

export function layoutSequence(src: string): SeqModel {
  const parts: { id: string; label: string }[] = [];
  const toks: SeqTok[] = [];
  let auto = false;
  const part = (id: string, label = id) => {
    if (!parts.find((p) => p.id === id)) parts.push({ id, label });
  };
  for (const line of src.split("\n").slice(1).map((l) => l.trim()).filter(Boolean)) {
    let m: RegExpExecArray | null;
    if ((m = /^(?:participant|actor)\s+(\S+)(?:\s+as\s+(.+))?$/.exec(line))) part(m[1], m[2]?.trim() ?? m[1]);
    else if (/^autonumber\b/.test(line)) auto = true;
    else if ((m = /^note\s+(right of|left of|over)\s+([\w]+(?:\s*,\s*\w+)?)\s*:\s*(.*)$/i.exec(line))) {
      const who = m[2].split(",").map((s) => s.trim());
      who.forEach((w) => part(w));
      toks.push({ t: "note", pos: m[1].toLowerCase(), who, text: labelLines(m[3]) });
    } else if ((m = /^(alt|opt|loop|par|critical|break|rect)\b\s*(.*)$/.exec(line))) toks.push({ t: "open", kind: m[1], label: m[2] });
    else if ((m = /^(else|and)\b\s*(.*)$/.exec(line))) toks.push({ t: "else", label: m[2] });
    else if (line === "end") toks.push({ t: "close" });
    else if ((m = /^(\w+)\s*(-->>|->>|--x|-x|--\)|-\)|-->|->)\s*[+-]?\s*(\w+)\s*:\s*(.*)$/.exec(line))) {
      part(m[1]);
      part(m[3]);
      toks.push({ t: "msg", from: m[1], to: m[3], text: labelLines(m[4]), dashed: m[2].startsWith("--"), cross: m[2].includes("x") });
    }
  }

  const idx = (id: string) => parts.findIndex((p) => p.id === id);
  const widths = parts.map((p) => Math.max(92, textW(p.label, 13) + 30));
  const gaps = parts.slice(1).map((_, i) => Math.max(150, widths[i] / 2 + widths[i + 1] / 2 + 28));
  const need = (a: number, b: number, w: number) => {
    // make sure columns a..b are at least w apart
    const have = gaps.slice(a, b).reduce((s, g) => s + g, 0);
    if (have < w) {
      const add = (w - have) / (b - a);
      for (let k = a; k < b; k++) gaps[k] += add;
    }
  };
  let rightExtra = 0;
  for (const tk of toks) {
    if (tk.t === "msg") {
      const a = idx(tk.from), b = idx(tk.to);
      const w = widest(tk.text, 12.5) + (auto ? 52 : 30);
      if (a === b) {
        if (a < gaps.length) need(a, a + 1, w + 40);
        else rightExtra = Math.max(rightExtra, w + 40);
      } else need(Math.min(a, b), Math.max(a, b), w);
    } else if (tk.t === "note" && tk.pos !== "over") {
      const a = idx(tk.who[0]);
      const w = widest(tk.text, 12.5) + 40;
      if (tk.pos === "right of" && a < gaps.length) need(a, a + 1, w + widths[a + 1] / 2);
      else if (tk.pos === "right of") rightExtra = Math.max(rightExtra, w);
    }
  }
  const PADX = 12;
  const xs: number[] = [];
  parts.forEach((_, i) => xs.push(i === 0 ? PADX + widths[0] / 2 : xs[i - 1] + gaps[i - 1]));
  const participants = parts.map((p, i) => ({ id: p.id, label: p.label, x: xs[i], w: widths[i] }));

  const headH = 36;
  let y = headH + 26;
  let n = 0;
  const msgs: SeqMsg[] = [];
  const notes: SeqNote[] = [];
  const frames: SeqFrame[] = [];
  const open: (SeqFrame & { cols: Set<number> })[] = [];
  const touch = (...cols: number[]) => open.forEach((f) => cols.forEach((c) => f.cols.add(c)));

  for (const tk of toks) {
    if (tk.t === "msg") {
      const a = idx(tk.from), b = idx(tk.to);
      const textH = tk.text.length * 15;
      y += textH + 6;
      msgs.push({ t: "msg", from: a, to: b, text: tk.text, dashed: tk.dashed, cross: tk.cross, y, n: auto ? ++n : undefined });
      touch(a, b);
      y += a === b ? 34 : 18;
    } else if (tk.t === "note") {
      const cols = tk.who.map(idx);
      const w = widest(tk.text, 12.5) + 20;
      const h = tk.text.length * 15 + 12;
      let x: number;
      if (tk.pos === "over") {
        const l = Math.min(...cols.map((c) => xs[c])), r = Math.max(...cols.map((c) => xs[c]));
        const ww = Math.max(w, r - l + 40);
        x = (l + r) / 2 - ww / 2;
        notes.push({ t: "note", x, w: ww, y: y + 2, h, text: tk.text });
      } else {
        x = tk.pos === "right of" ? xs[cols[0]] + 12 : xs[cols[0]] - 12 - w;
        notes.push({ t: "note", x, w, y: y + 2, h, text: tk.text });
      }
      touch(...cols);
      y += h + 14;
    } else if (tk.t === "open") {
      y += 6;
      open.push({ t: "frame", kind: tk.kind, label: tk.label, x: 0, w: 0, y, h: 0, dividers: [], cols: new Set() });
      y += 30;
    } else if (tk.t === "else") {
      const f = open.at(-1);
      if (f) {
        y += 4;
        f.dividers.push({ y, label: tk.label });
        y += 28;
      }
    } else if (tk.t === "close") {
      const f = open.pop();
      if (!f) continue;
      y += 4;
      const cols = [...f.cols];
      const l = cols.length ? Math.min(...cols.map((c) => xs[c])) : xs[0];
      const r = cols.length ? Math.max(...cols.map((c) => xs[c])) : xs.at(-1)!;
      const inset = 14 + open.length * 8;
      const selfPad = msgs.some((m) => m.from === m.to && f.cols.has(m.from)) ? 70 : 0;
      f.x = l - inset - 40;
      f.w = r - l + (inset + 40) * 2 + selfPad;
      f.h = y - f.y;
      const { cols: _c, ...frame } = f;
      frames.push(frame);
      touch(...cols);
      y += 10;
    }
  }
  y += 16;
  let width = xs.at(-1)! + widths.at(-1)! / 2 + PADX + rightExtra;
  frames.forEach((f) => (width = Math.max(width, f.x + f.w + 8)));
  notes.forEach((nt) => (width = Math.max(width, nt.x + nt.w + 8)));
  let minX = 0;
  frames.forEach((f) => (minX = Math.min(minX, f.x - 8)));
  notes.forEach((nt) => (minX = Math.min(minX, nt.x - 8)));
  if (minX < 0) {
    const dx = -minX;
    participants.forEach((p) => (p.x += dx));
    frames.forEach((f) => (f.x += dx));
    notes.forEach((nt) => (nt.x += dx));
    width += dx;
  }
  return { kind: "seq", width: Math.ceil(width), height: Math.ceil(y), headH, participants, msgs, notes, frames };
}

/* ---------- xy chart & gantt ---------- */

export type XYModel = { kind: "xy"; title?: string; x: string[]; yLabel?: string; yMin: number; yMax: number; bars: number[][]; lines: number[][] };
export function parseXY(src: string): XYModel {
  const m: XYModel = { kind: "xy", x: [], yMin: 0, yMax: 0, bars: [], lines: [] };
  const list = (s: string) => s.replace(/^\[|\]$/g, "").split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
  for (const line of src.split("\n").slice(1).map((l) => l.trim())) {
    let r: RegExpExecArray | null;
    if ((r = /^title\s+"?(.*?)"?$/.exec(line))) m.title = r[1];
    else if ((r = /^x-axis\s+(\[.*\])/.exec(line))) m.x = list(r[1]);
    else if ((r = /^y-axis\s+(?:"([^"]*)")?\s*([\d.]+)\s*-->\s*([\d.]+)/.exec(line))) [m.yLabel, m.yMin, m.yMax] = [r[1], +r[2], +r[3]];
    else if ((r = /^bar\s+(\[.*\])/.exec(line))) m.bars.push(list(r[1]).map(Number));
    else if ((r = /^line\s+(\[.*\])/.exec(line))) m.lines.push(list(r[1]).map(Number));
  }
  if (!m.yMax) m.yMax = Math.max(...m.bars.flat(), ...m.lines.flat()) * 1.1;
  return m;
}

export type GanttModel = { kind: "gantt"; title?: string; rows: { section: string; task: string; start: number; end: number }[]; max: number };
export function parseGantt(src: string): GanttModel {
  const rows: GanttModel["rows"] = [];
  let title: string | undefined;
  let section = "";
  for (const line of src.split("\n").slice(1).map((l) => l.trim()).filter(Boolean)) {
    let r: RegExpExecArray | null;
    if ((r = /^title\s+(.*)$/.exec(line))) title = r[1];
    else if ((r = /^section\s+(.*)$/.exec(line))) section = r[1];
    else if ((r = /^(.+?)\s*:\s*(?:[\w-]+\s*,\s*)?(\d+)\s*,\s*(\d+)\s*$/.exec(line))) rows.push({ section, task: r[1], start: +r[2], end: +r[3] });
  }
  return { kind: "gantt", title, rows, max: Math.max(1, ...rows.map((r) => r.end)) };
}

/* ---------- entry ---------- */

export type DiagramModel = FlowModel | SeqModel | XYModel | GanttModel;
export function buildDiagram(src: string): DiagramModel {
  const head = src.trim().split("\n")[0].trim();
  if (/^sequenceDiagram/.test(head)) return layoutSequence(src.trim());
  if (/^stateDiagram/.test(head)) return fitFlow(parseState(src.trim()));
  if (/^xychart/.test(head)) return parseXY(src.trim());
  if (/^gantt/.test(head)) return parseGantt(src.trim());
  return fitFlow(parseFlow(src.trim()));
}

/** The reading column is ~820px: a left-to-right chart that would need sideways scrolling is turned top-to-bottom when that fits better. */
const COLUMN = 820;
function fitFlow(raw: RawFlow): FlowModel {
  const m = layoutFlow(raw);
  if (m.width <= COLUMN) return m;
  const other = layoutFlow({ ...raw, dir: raw.dir === "LR" || raw.dir === "RL" ? "TB" : "LR" });
  return other.width <= COLUMN || other.width < m.width * 0.75 ? other : m;
}
