"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase, authEnabled } from "@/lib/supabase";
import { useProgress } from "@/lib/progress";
import { overallScore } from "@/lib/scoring";
import { Icon } from "@/components/Icon";

// GitHub sign-in needs an OAuth app set up in the Supabase dashboard; the button stays hidden until then.
const githubEnabled = process.env.NEXT_PUBLIC_AUTH_GITHUB === "1";
const RESEND_AFTER = 60; // Supabase rate-limits sign-in emails per address

/** Where to send the reader after the email link: the page they came from, if it's on this site. */
function returnPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/progress";
}

function friendly(message: string) {
  if (/rate limit|too many|security purposes/i.test(message)) return "Too many sign-in emails were sent just now. Wait a minute, then try again.";
  if (/invalid.*email|valid email/i.test(message)) return "That email address doesn't look right. Check it and try again.";
  return `Couldn't send the email: ${message}`;
}

export default function LoginPage() {
  const { user, signOut, syncing, answers } = useProgress();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send(address: string) {
    setError("");
    setSending(true);
    const { error } = await supabase!.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: `${window.location.origin}${returnPath()}` },
    });
    setSending(false);
    if (error) return setError(friendly(error.message));
    setSentTo(address);
    setWait(RESEND_AFTER);
  }

  async function github() {
    setError("");
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: `${window.location.origin}${returnPath()}` },
    });
    if (error) setError(error.message);
  }

  const score = overallScore(answers);

  return (
    <div className="container page auth-page">
      <div className="auth-copy">
        <h1 id="login-title">{user ? "You're signed in" : "Sign in to keep your progress"}</h1>
        <p className="page-lede">
          Your answers already save in this browser. Signing in copies them to your account, so you can continue on another
          device and get a certificate with its own link.
        </p>
        <ul className="auth-points">
          <li>
            <Icon name="check" size={16} />
            Answers from this browser are kept and merged
          </li>
          <li>
            <Icon name="check" size={16} />
            No password: we email you a sign-in link
          </li>
          <li>
            <Icon name="check" size={16} />
            Verified certificate you can share on LinkedIn and X
          </li>
        </ul>
      </div>

      <section className="window auth-card" aria-labelledby="login-title">
        <div className="titlebar">
          <span className="win-name">account / {user ? "signed-in" : "sign-in"}</span>
        </div>
        <div className="window-body">
          {!authEnabled ? (
            <p className="notice" style={{ margin: 0 }}>
              Sign-in isn&apos;t set up on this copy of the site (the Supabase keys are missing). Everything else works, and
              progress saves in this browser.
            </p>
          ) : user ? (
            <div className="auth-stack">
              <div className="auth-who">
                <span className="avatar" aria-hidden="true">
                  {(user.email ?? user.user_metadata?.user_name ?? "?").slice(0, 1).toUpperCase()}
                </span>
                <span>
                  <b>{user.email ?? user.user_metadata?.user_name}</b>
                  <small>{syncing ? "Syncing your answers…" : `${score.correct}/${score.total} correct, synced`}</small>
                </span>
              </div>
              <div className="row">
                <Link href="/progress" className="btn btn-primary">
                  <Icon name="chart" size={16} />
                  View progress
                </Link>
                <button className="btn" onClick={signOut}>
                  Sign out
                </button>
              </div>
              <p className="auth-fine">Signing out keeps the answers in this browser.</p>
            </div>
          ) : sentTo ? (
            <div className="auth-stack" aria-live="polite">
              <div>
                <h2 className="auth-h2">Check your inbox</h2>
                <p className="auth-text">
                  We sent a sign-in link to <b>{sentTo}</b>. Open it in this browser and you&apos;ll come straight back here.
                  It can take a minute, and it may land in spam.
                </p>
              </div>
              <div className="row">
                <button className="btn" disabled={wait > 0 || sending} onClick={() => send(sentTo)}>
                  {sending ? "Sending…" : wait > 0 ? `Resend in ${wait}s` : "Resend the link"}
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    setSentTo("");
                    setError("");
                  }}
                >
                  Use a different email
                </button>
              </div>
              {error && <p className="auth-error">{error}</p>}
            </div>
          ) : (
            <form
              className="auth-stack"
              onSubmit={(e) => {
                e.preventDefault();
                send(email.trim());
              }}
            >
              <label className="auth-label" htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                className="input"
                type="email"
                name="email"
                autoComplete="email"
                spellCheck={false}
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button className="btn btn-primary btn-lg" type="submit" disabled={sending}>
                {sending ? "Sending…" : "Email me a sign-in link"}
              </button>
              {githubEnabled && (
                <>
                  <div className="auth-or">
                    <span>or</span>
                  </div>
                  <button type="button" className="btn btn-lg" onClick={github}>
                    Continue with GitHub
                  </button>
                </>
              )}
              {error && <p className="auth-error">{error}</p>}
              <p className="auth-fine">New here? The same link creates your account.</p>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
