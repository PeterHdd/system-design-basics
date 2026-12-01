"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useProgress } from "@/lib/progress";
import { overallScore } from "@/lib/scoring";
import { authEnabled } from "@/lib/supabase";

export function HeaderStatus() {
  const { answers, user } = useProgress();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const s = overallScore(answers);
  return (
    <>
      {mounted && s.answered > 0 && (
        <Link href="/progress" className="score-pill" title="Correct answers">
          {s.correct}/{s.total}
        </Link>
      )}
      {authEnabled && (
        <Link href="/login" className="btn btn-sm">
          {user ? (user.user_metadata?.user_name ?? user.email?.split("@")[0] ?? "Account") : "Sign in"}
        </Link>
      )}
    </>
  );
}
