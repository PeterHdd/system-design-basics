import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { ProgressProvider } from "@/lib/progress";
import { HeaderStatus } from "@/components/HeaderStatus";

export const metadata: Metadata = {
  title: { default: "System Design Basics", template: "%s · System Design Basics" },
  description:
    "Learn system design from one server to Uber and Netflix: interactive simulators, quizzes and a final exam.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ProgressProvider>
          <header className="header">
            <div className="container header-inner">
              <Link href="/" className="logo">
                system<span>/</span>design
              </Link>
              <nav className="nav">
                <Link href="/#chapters">Chapters</Link>
                <Link href="/exam">Final exam</Link>
                <Link href="/progress">Progress</Link>
                <HeaderStatus />
              </nav>
            </div>
          </header>
          <main>{children}</main>
          <footer className="footer">
            <div className="container">
              Built from scratch, one problem at a time. Your progress is saved in this browser
              {" "}— sign in to keep it across devices.
            </div>
          </footer>
        </ProgressProvider>
      </body>
    </html>
  );
}
