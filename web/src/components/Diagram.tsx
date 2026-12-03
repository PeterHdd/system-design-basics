// Server-rendered diagrams in the site's XP style. Source stays Mermaid in the chapter markdown.
import {
  buildDiagram, FONT, LINE, textW,
  type FEdge, type FlowModel, type FNode, type GanttModel, type SeqModel, type XYModel,
} from "@/lib/diagram";

const INK = "var(--heading)";
const EDGE = "var(--faint)";
const STYLE: Record<string, { fill: string; stroke: string }> = {
  rect: { fill: "var(--surface)", stroke: "var(--faint)" },
  round: { fill: "var(--surface)", stroke: "var(--faint)" },
  stadium: { fill: "var(--surface)", stroke: "var(--faint)" },
  circle: { fill: "var(--surface)", stroke: "var(--faint)" },
  flag: { fill: "var(--surface)", stroke: "var(--faint)" },
  db: { fill: "var(--soft-blue)", stroke: "var(--blue)" },
  queue: { fill: "var(--soft-warn)", stroke: "var(--warn)" },
  hex: { fill: "var(--soft-good)", stroke: "var(--good)" },
  diamond: { fill: "var(--soft-purple)", stroke: "var(--purple)" },
  note: { fill: "var(--surface-2)", stroke: INK },
};

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function Lines({ lines, x, y, size = FONT, lh = LINE, bold, fill = INK, anchor = "middle" }: {
  lines: string[]; x: number; y: number; size?: number; lh?: number; bold?: boolean; fill?: string; anchor?: "middle" | "start" | "end";
}) {
  const top = y - ((lines.length - 1) * lh) / 2 + size * 0.36;
  return (
    <text x={x} y={top} fontSize={size} fontWeight={bold ? 700 : 400} fill={fill} textAnchor={anchor}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} y={top + i * lh}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

function curve(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  if (pts.length === 2) return d + `L${pts[1].x.toFixed(1)},${pts[1].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function NodeShape({ n }: { n: FNode }) {
  const { fill, stroke } = STYLE[n.shape] ?? STYLE.rect;
  const x = n.x - n.w / 2, y = n.y - n.h / 2;
  const shadow = { fill: "none" };
  switch (n.shape) {
    case "start":
      return <circle cx={n.x} cy={n.y} r={8} fill={INK} />;
    case "end":
      return (
        <g>
          <circle cx={n.x} cy={n.y} r={9} fill="var(--surface)" stroke={INK} strokeWidth={1.5} />
          <circle cx={n.x} cy={n.y} r={5} fill={INK} />
        </g>
      );
    case "db": {
      const ry = 7;
      return (
        <g>
          <path d={`M${x + 3},${y + ry + 3} v${n.h - ry * 2} a${n.w / 2},${ry} 0 0 0 ${n.w},0 v${-(n.h - ry * 2)}`} {...shadow} />
          <path d={`M${x},${y + ry} v${n.h - ry * 2} a${n.w / 2},${ry} 0 0 0 ${n.w},0 v${-(n.h - ry * 2)}`} fill={fill} stroke={stroke} strokeWidth={1.3} />
          <ellipse cx={n.x} cy={y + ry} rx={n.w / 2} ry={ry} fill="var(--soft-blue)" stroke={stroke} strokeWidth={1.3} />
          <Lines lines={n.lines} x={n.x} y={n.y + ry / 2 + 1} />
        </g>
      );
    }
    case "hex": {
      const k = 14;
      const pts = `${x + k},${y} ${x + n.w - k},${y} ${x + n.w},${n.y} ${x + n.w - k},${y + n.h} ${x + k},${y + n.h} ${x},${n.y}`;
      return (
        <g>
          <polygon points={pts} fill={fill} stroke={stroke} strokeWidth={1.3} />
          <Lines lines={n.lines} x={n.x} y={n.y} />
        </g>
      );
    }
    case "diamond":
      return (
        <g>
          <polygon points={`${n.x},${y} ${x + n.w},${n.y} ${n.x},${y + n.h} ${x},${n.y}`} fill={fill} stroke={stroke} strokeWidth={1.3} />
          <Lines lines={n.lines} x={n.x} y={n.y} />
        </g>
      );
    case "circle":
      return (
        <g>
          <circle cx={n.x} cy={n.y} r={n.w / 2} fill={fill} stroke={stroke} strokeWidth={1.3} />
          <Lines lines={n.lines} x={n.x} y={n.y} />
        </g>
      );
    case "note":
      return (
        <g>
          <rect x={x} y={y} width={n.w} height={n.h} rx={7} fill={fill} stroke={stroke} />
          <Lines lines={n.lines} x={n.x} y={n.y} size={12.5} lh={15} />
        </g>
      );
    default: {
      const rx = n.shape === "round" ? 9 : n.shape === "stadium" ? n.h / 2 : 3;
      return (
        <g>
          <rect x={x + 3} y={y + 3} width={n.w} height={n.h} rx={rx} {...shadow} />
          <rect x={x} y={y} width={n.w} height={n.h} rx={rx} fill={fill} stroke={stroke} strokeWidth={1.3} />
          {n.shape === "queue" && (
            <path d={`M${x + 8},${y} v${n.h} M${x + n.w - 8},${y} v${n.h}`} stroke={stroke} strokeWidth={1.1} />
          )}
          <Lines lines={n.lines} x={n.x} y={n.y} />
        </g>
      );
    }
  }
}

function EdgePath({ e, marker }: { e: FEdge; marker: string }) {
  return (
    <path
      d={curve(e.points)}
      fill="none"
      stroke={EDGE}
      strokeWidth={e.style === "thick" ? 2.6 : 1.4}
      strokeDasharray={e.style === "dotted" ? "4 4" : undefined}
      markerEnd={e.arrow ? `url(#${marker})` : undefined}
    />
  );
}

function Flow({ m, id }: { m: FlowModel; id: string }) {
  const marker = `arw-${id}`;
  const desc = m.edges
    .map((e) => {
      const a = m.nodes.find((n) => n.id === e.from)?.lines.join(" ") || e.from;
      const b = m.nodes.find((n) => n.id === e.to)?.lines.join(" ") || e.to;
      return `${a} to ${b}${e.label ? ` (${e.label.join(" ")})` : ""}`;
    })
    .join("; ");
  return (
    <figure className="diagram">
      <div className="diagram-scroll">
        <svg
          viewBox={`0 0 ${m.width} ${m.height}`}
          style={{ width: "100%", maxWidth: m.width, minWidth: Math.round(m.width * 0.85) }}
          role="img"
          aria-label={`Diagram: ${desc}`}
        >
          <defs>
            <marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={EDGE} />
            </marker>
          </defs>
          {m.groups.map((g) => (
            <g key={g.id}>
              <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={6} fill={g.depth % 2 ? "var(--surface)" : "var(--surface-2)"} stroke="var(--faint)" />
              <text x={g.x + 10} y={g.y + 16} fontSize={12.5} fontWeight={700} fill="var(--heading)">
                {g.title}
              </text>
            </g>
          ))}
          {m.edges.map((e, i) => (
            <EdgePath key={i} e={e} marker={marker} />
          ))}
          {m.nodes.map((n) => (
            <NodeShape key={n.id} n={n} />
          ))}
          {m.edges.map((e, i) =>
            e.label && e.lx !== undefined ? (
              <g key={`l${i}`}>
                <rect x={e.lx - e.lw! / 2} y={e.ly! - e.lh! / 2} width={e.lw} height={e.lh} rx={3} fill="var(--surface)" fillOpacity={0.94} />
                <Lines lines={e.label} x={e.lx} y={e.ly!} size={12} lh={15} fill="var(--muted)" />
              </g>
            ) : null,
          )}
        </svg>
      </div>
    </figure>
  );
}

function Sequence({ m, id }: { m: SeqModel; id: string }) {
  const marker = `sq-${id}`;
  const P = m.participants;
  const desc = m.msgs.map((x) => `${P[x.from].label} to ${P[x.to].label}: ${x.text.join(" ")}`).join("; ");
  return (
    <figure className="diagram">
      <div className="diagram-scroll">
        <svg
          viewBox={`0 0 ${m.width} ${m.height}`}
          style={{ width: "100%", maxWidth: m.width, minWidth: Math.round(m.width * 0.85) }}
          role="img"
          aria-label={`Sequence: ${desc}`}
        >
          <defs>
            <marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={EDGE} />
            </marker>
          </defs>
          {m.frames.map((f, i) => (
            <g key={i}>
              <rect x={f.x} y={f.y} width={f.w} height={f.h} rx={4} fill="var(--surface)" stroke="var(--faint)" />
              <path d={`M${f.x},${f.y + 22} h${textW(f.kind, 12) + 16} l8,-8 v-14`} fill="var(--surface-3)" stroke="var(--faint)" />
              <text x={f.x + 8} y={f.y + 15} fontSize={12} fontWeight={700} fill="var(--heading)">
                {f.kind}
              </text>
              <text x={f.x + textW(f.kind, 12) + 32} y={f.y + 15} fontSize={12} fill="var(--muted)">
                [{f.label}]
              </text>
              {f.dividers.map((d, k) => (
                <g key={k}>
                  <line x1={f.x} x2={f.x + f.w} y1={d.y} y2={d.y} stroke="var(--faint)" strokeDasharray="5 4" />
                  <text x={f.x + 10} y={d.y + 16} fontSize={12} fill="var(--muted)">
                    [{d.label}]
                  </text>
                </g>
              ))}
            </g>
          ))}
          {P.map((p) => (
            <line key={p.id} x1={p.x} x2={p.x} y1={m.headH} y2={m.height - 4} stroke="var(--faint)" strokeDasharray="3 4" />
          ))}
          {P.map((p) => (
            <g key={`h${p.id}`}>
              <rect x={p.x - p.w / 2 + 2} y={3} width={p.w} height={m.headH - 4} rx={3} fill="none" />
              <rect x={p.x - p.w / 2} y={1} width={p.w} height={m.headH - 4} rx={3} fill="var(--soft-blue)" stroke="var(--blue)" strokeWidth={1.3} />
              <Lines lines={[p.label]} x={p.x} y={1 + (m.headH - 4) / 2} bold />
            </g>
          ))}
          {m.notes.map((nt, i) => (
            <g key={`n${i}`}>
              <rect x={nt.x} y={nt.y} width={nt.w} height={nt.h} rx={7} fill="var(--surface-2)" stroke={INK} />
              <Lines lines={nt.text} x={nt.x + nt.w / 2} y={nt.y + nt.h / 2} size={12.5} lh={15} />
            </g>
          ))}
          {m.msgs.map((msg, i) => {
            const a = P[msg.from].x, b = P[msg.to].x;
            const dash = msg.dashed ? "5 4" : undefined;
            const label = msg.text;
            if (a === b) {
              const tx = a + 46;
              return (
                <g key={`m${i}`}>
                  <path d={`M${a},${msg.y} h34 v20 h-32`} fill="none" stroke={EDGE} strokeWidth={1.4} strokeDasharray={dash} markerEnd={`url(#${marker})`} />
                  {msg.n && <Num n={msg.n} x={a - 12} y={msg.y} />}
                  <Lines lines={label} x={tx} y={msg.y + 10} size={12.5} lh={15} anchor="start" />
                </g>
              );
            }
            const textY = msg.y - 6 - ((msg.text.length - 1) * 15) / 2 - 4;
            return (
              <g key={`m${i}`}>
                <line x1={a} x2={b + (b > a ? -2 : 2)} y1={msg.y} y2={msg.y} stroke={EDGE} strokeWidth={1.4} strokeDasharray={dash} markerEnd={`url(#${marker})`} />
                {msg.n && <Num n={msg.n} x={a + (b > a ? 12 : -12)} y={msg.y} />}
                <Lines lines={label} x={(a + b) / 2 + (msg.n ? (b > a ? 8 : -8) : 0)} y={textY} size={12.5} lh={15} />
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}

function Num({ n, x, y }: { n: number; x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={8} fill="var(--blue)" />
      <text x={x} y={y + 3.6} fontSize={10} fontWeight={700} fill="var(--bg)" textAnchor="middle">
        {n}
      </text>
    </g>
  );
}

function XY({ m }: { m: XYModel }) {
  const W = 640, H = 300, L = 56, R = 16, T = m.title ? 40 : 16, B = 40;
  const plotW = W - L - R, plotH = H - T - B;
  const n = m.x.length;
  const step = plotW / n;
  const yv = (v: number) => T + plotH - ((v - m.yMin) / (m.yMax - m.yMin)) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => m.yMin + f * (m.yMax - m.yMin));
  const bw = Math.min(46, (step * 0.62) / Math.max(1, m.bars.length));
  const barColors = ["var(--blue)", "var(--good)"];
  const lineColors = ["var(--warn)", "var(--bad)"];
  const desc = `${m.title ?? "Chart"}: ` + m.x.map((x, i) => `${x} ${[...m.bars, ...m.lines].map((s) => s[i]).join("/")}`).join(", ");
  return (
    <figure className="diagram">
      <div className="diagram-scroll">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: W, minWidth: 420 }} role="img" aria-label={desc}>
          {m.title && (
            <text x={W / 2} y={22} fontSize={14} fontWeight={700} fill="var(--heading)" textAnchor="middle">
              {m.title}
            </text>
          )}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={yv(t)} y2={yv(t)} stroke="var(--line)" />
              <text x={L - 8} y={yv(t) + 4} fontSize={11} fill="var(--muted)" textAnchor="end">
                {Math.round(t * 10) / 10}
              </text>
            </g>
          ))}
          {m.yLabel && (
            <text transform={`translate(14 ${T + plotH / 2}) rotate(-90)`} fontSize={11.5} fill="var(--muted)" textAnchor="middle">
              {m.yLabel}
            </text>
          )}
          <line x1={L} x2={W - R} y1={T + plotH} y2={T + plotH} stroke="var(--faint)" />
          {m.bars.map((s, k) =>
            s.map((v, i) => {
              const cx = L + step * (i + 0.5) + (k - (m.bars.length - 1) / 2) * bw;
              return (
                <g key={`b${k}-${i}`}>
                  <rect x={cx - bw / 2} y={yv(v)} width={bw} height={T + plotH - yv(v)} fill={barColors[k % 2]} stroke="var(--blue)" strokeWidth={0.8} />
                  <text x={cx} y={yv(v) - 5} fontSize={11} fill="var(--heading)" textAnchor="middle">
                    {v}
                  </text>
                </g>
              );
            }),
          )}
          {m.lines.map((s, k) => (
            <g key={`l${k}`}>
              <polyline
                points={s.map((v, i) => `${L + step * (i + 0.5)},${yv(v)}`).join(" ")}
                fill="none"
                stroke={lineColors[k % 2]}
                strokeWidth={2.4}
                strokeLinejoin="round"
              />
              {s.map((v, i) => (
                <circle key={i} cx={L + step * (i + 0.5)} cy={yv(v)} r={3.5} fill="var(--surface)" stroke={lineColors[k % 2]} strokeWidth={2} />
              ))}
            </g>
          ))}
          {m.x.map((x, i) => (
            <text key={x + i} x={L + step * (i + 0.5)} y={H - B + 18} fontSize={11.5} fill="var(--heading)" textAnchor="middle">
              {x}
            </text>
          ))}
        </svg>
      </div>
    </figure>
  );
}

function Gantt({ m }: { m: GanttModel }) {
  const labelW = Math.max(...m.rows.map((r) => Math.max(textW(r.task, 12.5), textW(r.section, 11.5)))) + 24;
  const W = Math.max(640, labelW + 420), T = m.title ? 40 : 14, rowH = 36, R = 24;
  const plotW = W - labelW - R;
  const H = T + m.rows.length * rowH + 34;
  const x = (v: number) => labelW + (v / m.max) * plotW;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * m.max));
  const desc = `${m.title ?? "Timeline"}: ` + m.rows.map((r) => `${r.task} ${r.start}–${r.end} ms`).join(", ");
  return (
    <figure className="diagram">
      <div className="diagram-scroll">
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: W, minWidth: 520 }} role="img" aria-label={desc}>
          {m.title && (
            <text x={12} y={22} fontSize={14} fontWeight={700} fill="var(--heading)">
              {m.title}
            </text>
          )}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={T - 4} y2={H - 28} stroke="var(--line)" />
              <text x={x(t)} y={H - 10} fontSize={11} fill="var(--muted)" textAnchor="middle">
                {t} ms
              </text>
            </g>
          ))}
          {m.rows.map((r, i) => {
            const y = T + i * rowH;
            const slow = r.end - r.start > m.max * 0.5 && i > 0;
            return (
              <g key={i}>
                <text x={12} y={y + 15} fontSize={12.5} fontWeight={700} fill="var(--heading)">
                  {r.task}
                </text>
                <text x={12} y={y + 29} fontSize={11.5} fill="var(--muted)">
                  {r.section}
                </text>
                <rect x={x(r.start)} y={y + 6} width={Math.max(4, x(r.end) - x(r.start))} height={22} rx={3} fill={slow ? "var(--warn)" : "var(--blue)"} stroke={slow ? "var(--warn)" : "var(--blue)"} />
                {x(r.end) + 70 > W ? (
                  <text x={x(r.end) - 8} y={y + 21} fontSize={11.5} fontWeight={700} fill="var(--bg)" textAnchor="end">
                    {r.end - r.start} ms
                  </text>
                ) : (
                  <text x={x(r.end) + 6} y={y + 21} fontSize={11.5} fill="var(--muted)">
                    {r.end - r.start} ms
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
}

export function Diagram({ source }: { source: string }) {
  const id = hash(source);
  try {
    const m = buildDiagram(source);
    if (m.kind === "flow") return <Flow m={m} id={id} />;
    if (m.kind === "seq") return <Sequence m={m} id={id} />;
    if (m.kind === "xy") return <XY m={m} />;
    return <Gantt m={m} />;
  } catch {
    return (
      <pre className="diagram-fallback">
        <code>{source}</code>
      </pre>
    );
  }
}
