"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { pad } from "@/lib/course";
import { useProgress } from "@/lib/progress";
import { overallScore } from "@/lib/scoring";
import { authEnabled } from "@/lib/supabase";
import { Icon } from "@/components/Icon";
import { glossary } from "@/lib/glossary";

type Section = { slug: string; num: number; chapter: string; heading: string; anchor: string; text: string };
type Hit = { href: string; title: string; sub: string; kind: "chapter" | "term" };

function searchAll(q: string, index: Section[]): Hit[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (fields: [string, number][]) =>
    words.every((w) => fields.some(([f]) => f.includes(w))) ? words.reduce((s, w) => s + fields.reduce((a, [f, wt]) => a + (f.includes(w) ? wt : 0), 0), 0) : 0;
  const terms = glossary
    .map((t) => ({ t, s: score([[t.term.toLowerCase(), 6], [t.def.toLowerCase(), 1]]) }))
    .filter((x) => x.s > 0)
    .map((x) => ({ s: x.s + 2, hit: { href: `/glossary#${x.t.id}`, title: x.t.term, sub: x.t.def, kind: "term" as const } }));
  const secs = index
    .map((e) => ({ e, s: score([[e.heading.toLowerCase(), 4], [e.chapter.toLowerCase(), 3], [e.text.toLowerCase(), 1]]) }))
    .filter((x) => x.s > 0)
    .map((x) => ({
      s: x.s,
      hit: {
        href: `/chapters/${x.e.slug}${x.e.anchor ? `#${x.e.anchor}` : ""}`,
        title: x.e.heading ? `${x.e.heading}` : x.e.chapter,
        sub: `${pad(x.e.num)} ${x.e.chapter}`,
        kind: "chapter" as const,
      },
    }));
  return [...terms, ...secs].sort((a, b) => b.s - a.s).slice(0, 8).map((x) => x.hit);
}

const links = [
  { href: "/#path", label: "Chapters", match: (p: string) => p.startsWith("/chapters") },
  { href: "/exam", label: "Exam", match: (p: string) => p === "/exam" },
  { href: "/progress", label: "Progress", match: (p: string) => p === "/progress" || p.startsWith("/cert") },
  { href: "/glossary", label: "Glossary", match: (p: string) => p === "/glossary" },
];

function Search({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<Section[] | null>(null);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    // The index loads on first open, so it stays out of every page's bundle.
    import("@content/search.json").then((m) => setIndex(m.default as Section[]));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [onClose]);

  const hits = query.trim() ? searchAll(query, index ?? []) : [];
  useEffect(() => setActive(0), [query]);

  return (
    <div className="search-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="search-panel" role="dialog" aria-modal="true" aria-label="Search chapters and terms">
        <div className="search-field">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            type="search"
            placeholder="Search chapters and terms"
            aria-label="Search chapters and terms"
            value={query}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, hits.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && hits[active]) {
                router.push(hits[active].href);
                onClose();
              }
            }}
          />
          <kbd>esc</kbd>
        </div>
        {query.trim() ? (
          <ul className="search-results" aria-live="polite">
            {!index ? <li className="search-empty">Loading the index…</li> : null}
            {index && !hits.length ? <li className="search-empty">Nothing matches &ldquo;{query}&rdquo;. Try a shorter word.</li> : null}
            {hits.map((h, i) => (
              <li key={h.href + h.title}>
                <Link href={h.href} onClick={onClose} className={i === active ? "on" : ""} onMouseEnter={() => setActive(i)}>
                  <span className="kind">{h.kind === "term" ? "term" : "ch"}</span>
                  <span className="txt">
                    <b>{h.title}</b>
                    <small>{h.sub}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="search-empty">Type a concept, like &ldquo;replica lag&rdquo; or &ldquo;idempotency key&rdquo;.</p>
        )}
      </div>
    </div>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    setDark(t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => {
        const next = dark ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem("sdb-theme", next);
        } catch {}
        setDark(!dark);
      }}
    >
      <Icon name={dark === false ? "moon" : "sun"} size={18} />
    </button>
  );
}

export function SiteNav() {
  const pathname = usePathname();
  const { answers, user } = useProgress();
  const [mounted, setMounted] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const closeSearch = useCallback(() => setSearch(false), []);

  useEffect(() => setMounted(true), []);
  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const score = overallScore(answers);
  const who = user ? (user.user_metadata?.user_name ?? user.email?.split("@")[0] ?? "Account") : null;

  return (
    <>
      <header className="site-nav">
        <div className="nav-inner">
          <Link href="/" className="brand" aria-label="System Design Basics, home">
            <svg className="brand-mark" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
              <rect x="0.5" y="0.5" width="25" height="25" rx="7" />
              <path d="M7 17.5h12M9 13.5h8M11 9.5h4" />
            </svg>
            <span>System Design Basics</span>
          </Link>

          <nav className={`nav-links${menu ? " open" : ""}`} id="nav-links" aria-label="Main">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={l.match(pathname) ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
            <Link href="/review" aria-current={pathname === "/review" ? "page" : undefined}>
              Review
            </Link>
          </nav>

          <div className="nav-tools">
            <button type="button" className="search-btn" onClick={() => setSearch(true)} aria-label="Search chapters and terms">
              <Icon name="search" size={16} />
              <span className="search-label">Search</span>
              <kbd>⌘K</kbd>
            </button>
            {mounted && score.answered > 0 ? (
              <Link href="/progress" className="score-pill" title="Correct answers so far">
                <b>{score.correct}</b>/{score.total}
              </Link>
            ) : null}
            <ThemeToggle />
            {authEnabled && mounted ? (
              user ? (
                <Link href="/login" className="avatar nav-avatar" aria-label={`Account: ${who}`} title={who ?? undefined}>
                  {(who ?? "?").slice(0, 1).toUpperCase()}
                </Link>
              ) : pathname !== "/login" ? (
                <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="btn btn-sm nav-signin">
                  Sign in
                </Link>
              ) : null
            ) : null}
            <button
              type="button"
              className="icon-btn nav-menu-btn"
              aria-expanded={menu}
              aria-controls="nav-links"
              aria-label={menu ? "Close menu" : "Open menu"}
              onClick={() => setMenu((m) => !m)}
            >
              <Icon name={menu ? "close" : "menu"} size={20} />
            </button>
          </div>
        </div>
      </header>
      {search ? <Search onClose={closeSearch} /> : null}
    </>
  );
}
