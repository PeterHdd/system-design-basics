import Link from "next/link";
import { chapters, parts } from "@/lib/course";

export function SiteFooter() {
  const firstOf = (part: string) => chapters.find((c) => c.part === part)!;
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-about">
          <Link href="/" className="brand">
            System Design Basics
          </Link>
          <p>A free course that teaches system design by growing one system, from one server to Uber and Netflix.</p>
        </div>
        <nav aria-label="Course">
          <h2>Course</h2>
          <ul>
            {parts.map((p) => (
              <li key={p}>
                <Link href={`/chapters/${firstOf(p).slug}`}>{p}</Link>
              </li>
            ))}
            <li>
              <Link href="/glossary">Glossary</Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="Practice">
          <h2>Practice</h2>
          <ul>
            <li>
              <Link href="/exam">Final exam</Link>
            </li>
            <li>
              <Link href="/review">Review mistakes</Link>
            </li>
            <li>
              <Link href="/progress">Progress &amp; certificate</Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="container footer-base">
        <span>Progress saves in this browser unless you sign in.</span>
      </div>
    </footer>
  );
}
