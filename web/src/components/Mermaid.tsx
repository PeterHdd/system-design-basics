"use client";
import { useEffect, useId, useRef, useState } from "react";

let ready: Promise<typeof import("mermaid").default> | null = null;
function getMermaid() {
  ready ??= import("mermaid").then((m) => {
    m.default.initialize({
      startOnLoad: false,
      theme: "base",
      securityLevel: "strict",
      fontFamily: "ui-sans-serif, system-ui, sans-serif",
      themeVariables: {
        darkMode: true,
        background: "#121614",
        primaryColor: "#1b2420",
        primaryTextColor: "#e7ece9",
        primaryBorderColor: "#3c5a4a",
        lineColor: "#6f8a7c",
        secondaryColor: "#18222b",
        tertiaryColor: "#151a17",
        clusterBkg: "#151a17",
        clusterBorder: "#2c3631",
        edgeLabelBackground: "#121614",
        actorBkg: "#1b2420",
        actorBorder: "#3c5a4a",
        actorTextColor: "#e7ece9",
        signalColor: "#a9bbb1",
        signalTextColor: "#e7ece9",
        noteBkgColor: "#2a2618",
        noteTextColor: "#f1d6a8",
        noteBorderColor: "#5e5130",
        labelBoxBkgColor: "#1b2420",
        labelTextColor: "#e7ece9",
        loopTextColor: "#e7ece9",
        fontSize: "14px",
        xyChart: { backgroundColor: "#121614", plotColorPalette: "#7fe0a9, #7cb7f5", titleColor: "#e7ece9", xAxisLabelColor: "#93a29a", yAxisLabelColor: "#93a29a", xAxisLineColor: "#3c5a4a", yAxisLineColor: "#3c5a4a", xAxisTickColor: "#3c5a4a", yAxisTickColor: "#3c5a4a", xAxisTitleColor: "#93a29a", yAxisTitleColor: "#93a29a" },
      },
    });
    return m.default;
  });
  return ready;
}

export function Mermaid({ chart }: { chart: string }) {
  const id = "m" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMermaid()
      .then((mermaid) => mermaid.render(id, chart))
      .then(({ svg }) => {
        if (!cancelled && ref.current) ref.current.innerHTML = svg;
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [chart, id]);

  if (error) return <pre className="mermaid-box" style={{ textAlign: "left" }}>{chart}</pre>;
  return (
    <div className="mermaid-box" ref={ref}>
      <span className="mermaid-loading">rendering diagram…</span>
    </div>
  );
}
