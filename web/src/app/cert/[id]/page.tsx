import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCertificate, siteUrl } from "@/lib/supabase-server";
import { chapters } from "@/lib/course";
import { CopyLink } from "@/components/CopyLink";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const c = await getCertificate(id);
  if (!c) return { title: "Certificate not found" };
  const title = `${c.name} completed System Design Basics`;
  return {
    title,
    description: `Verified certificate: all ${chapters.length} chapters and the final exam (${c.exam_correct}/${c.exam_total}).`,
    openGraph: { title, type: "article", url: `${siteUrl()}/cert/${c.id}` },
    twitter: { card: "summary_large_image", title },
  };
}

export default async function CertificatePage({ params }: Props) {
  const { id } = await params;
  const c = await getCertificate(id);
  if (!c) notFound();
  const url = `${siteUrl()}/cert/${c.id}`;
  const date = new Date(c.issued_at).toLocaleDateString("en-GB", { dateStyle: "long" });
  const share = `I completed System Design Basics: ${chapters.length} chapters, from one server to designing Uber and Netflix.`;
  return (
    <div className="container page" style={{ maxWidth: 940 }}>
      <section className="page-sheet" aria-labelledby="cert-name">
        <div className="page-body">
          <div className="cert">
            <div className="eyebrow">Certificate of completion</div>
            <h2 id="cert-name">{c.name}</h2>
            <p className="muted">
              completed <b>System Design Basics</b>: all {chapters.length} chapters and the final exam
            </p>
            <p style={{ fontSize: 20, margin: "18px 0 4px", fontVariantNumeric: "tabular-nums" }}>
              Exam {c.exam_correct}/{c.exam_total} · Chapter quizzes {c.chapter_correct}/{c.chapter_total}
            </p>
            <p className="muted" style={{ fontSize: 13 }}>
              Issued {date} · ID {c.id.slice(0, 8)}
            </p>
          </div>
          <div className="row no-print" style={{ marginTop: 18 }}>
            <a className="btn btn-primary" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">
              Share on LinkedIn
            </a>
            <a className="btn" href={`https://x.com/intent/post?text=${encodeURIComponent(share)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">
              Share on X
            </a>
            <CopyLink url={url} />
          </div>
          <p className="notice no-print" style={{ marginTop: 18 }}>
            This page is the proof: the score was checked on the server when the certificate was issued. <Link href="/">Take the course</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
