import { ImageResponse } from "next/og";
import { getCertificate } from "@/lib/supabase-server";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "System Design Basics certificate";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getCertificate(id);
  const name = c?.name ?? "Certificate";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0a0a0a", padding: 56, color: "#faf9f6" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, color: "#a3a3a3", fontFamily: "monospace" }}>
          <span>System Design Basics</span>
          <span style={{ color: "#f06a64" }}>Verified certificate</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
          <div style={{ fontSize: 30, color: "#a3a3a3" }}>Certificate of completion</div>
          <div style={{ fontSize: 88, fontWeight: 700, margin: "14px 0 18px", lineHeight: 1.02, letterSpacing: -2 }}>{name}</div>
          <div style={{ fontSize: 32, color: "#e8e8e6" }}>From one server to designing Uber and Netflix</div>
        </div>
        {c ? (
          <div style={{ display: "flex", borderTop: "1px solid #262626", paddingTop: 24, fontSize: 26, color: "#f06a64", fontFamily: "monospace" }}>
            {`Final exam ${c.exam_correct}/${c.exam_total} · all chapters complete`}
          </div>
        ) : null}
      </div>
    ),
    size,
  );
}
