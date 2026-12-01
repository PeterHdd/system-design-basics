"use client";
import Link from "next/link";
import { useState } from "react";
import { supabase, authEnabled } from "@/lib/supabase";
import { useProgress } from "@/lib/progress";

export default function LoginPage() {
  const { user, signOut, syncing } = useProgress();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/progress` : undefined;

  async function github() {
    setError("");
    const { error } = await supabase!.auth.signInWithOAuth({ provider: "github", options: { redirectTo } });
    if (error) setError(error.message);
  }

  async function magicLink(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const { error } = await supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <div className="container" style={{ maxWidth: 480 }}>
      <div className="page-head">
        <div className="eyebrow">Account</div>
        <h1>{user ? "You're signed in" : "Sign in"}</h1>
        <p>Your answers already save in this browser. Signing in syncs them to your account so you can continue on any device.</p>
      </div>

      {!authEnabled && (
        <div className="notice">
          Login isn't configured on this deployment yet (missing Supabase keys). Everything still works, and progress is
          saved locally.
        </div>
      )}

      {authEnabled && user && (
        <div className="card">
          <p style={{ marginTop: 0 }}>
            Signed in as <b>{user.email ?? user.user_metadata?.user_name}</b>
            {syncing && <span className="muted"> · syncing…</span>}
          </p>
          <div className="row">
            <Link href="/progress" className="btn btn-primary">
              View progress
            </Link>
            <button className="btn btn-danger" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      )}

      {authEnabled && !user && (
        <div className="card">
          <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center" }} onClick={github}>
            Continue with GitHub
          </button>
          <p className="muted" style={{ textAlign: "center", fontSize: 13, margin: "16px 0" }}>
            or get a magic link
          </p>
          {sent ? (
            <p className="good">Check your inbox for the sign-in link.</p>
          ) : (
            <form onSubmit={magicLink} className="row">
              <input className="input" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: 1 }} />
              <button className="btn" type="submit">
                Send link
              </button>
            </form>
          )}
          {error && <p className="bad" style={{ fontSize: 14 }}>{error}</p>}
        </div>
      )}
    </div>
  );
}
