"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export type Answer = { choice: number; correct: boolean; at: number };
type State = {
  answers: Record<string, Answer>;
  reads: Record<string, number>;
  name: string;
};

type Ctx = State & {
  user: User | null;
  syncing: boolean;
  answer: (questionId: string, choice: number, correct: boolean) => void;
  markRead: (slug: string) => void;
  resetQuestions: (ids: string[]) => void;
  setName: (name: string) => void;
  signOut: () => Promise<void>;
};

const KEY = "sdb-progress-v1";
const empty: State = { answers: {}, reads: {}, name: "" };
const ProgressContext = createContext<Ctx | null>(null);

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty, ...JSON.parse(raw) } : empty;
  } catch {
    return empty;
  }
}

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(empty);
  const [user, setUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);
  // Only start saving after the stored state has been loaded into React state. A ref flipped in the
  // load effect let the save effect run once with the empty initial state and overwrite real progress.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setState(load());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  }, [state, loaded]);

  // --- optional cloud sync ---------------------------------------------------
  const syncWithCloud = useCallback(async (u: User) => {
    if (!supabase) return;
    setSyncing(true);
    try {
      const local = load();
      const [{ data: remoteAnswers }, { data: remoteReads }] = await Promise.all([
        supabase.from("answers").select("question_id, choice, correct, answered_at"),
        supabase.from("chapter_reads").select("slug, read_at"),
      ]);
      const answers = { ...local.answers };
      for (const r of remoteAnswers ?? []) {
        // first answer wins: the score counts your first attempt
        const remote = { choice: r.choice, correct: r.correct, at: Date.parse(r.answered_at) };
        if (!answers[r.question_id] || remote.at < answers[r.question_id].at) answers[r.question_id] = remote;
      }
      const reads = { ...local.reads };
      for (const r of remoteReads ?? []) reads[r.slug] = reads[r.slug] ?? Date.parse(r.read_at);

      // push local-only rows; the primary key makes this idempotent
      const remoteIds = new Set((remoteAnswers ?? []).map((r) => r.question_id));
      const toPush = Object.entries(answers)
        .filter(([id]) => !remoteIds.has(id))
        .map(([id, a]) => ({ user_id: u.id, question_id: id, choice: a.choice, correct: a.correct, answered_at: new Date(a.at).toISOString() }));
      if (toPush.length) await supabase.from("answers").upsert(toPush, { onConflict: "user_id,question_id", ignoreDuplicates: true });
      const readRows = Object.entries(reads).map(([slug, at]) => ({ user_id: u.id, slug, read_at: new Date(at).toISOString() }));
      if (readRows.length) await supabase.from("chapter_reads").upsert(readRows, { onConflict: "user_id,slug", ignoreDuplicates: true });

      setState((s) => ({ ...s, answers, reads, name: s.name || (u.user_metadata?.full_name ?? u.user_metadata?.user_name ?? "") }));
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      if (data.session?.user) syncWithCloud(data.session.user);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === "SIGNED_IN" && session?.user) syncWithCloud(session.user);
    });
    return () => sub.subscription.unsubscribe();
  }, [syncWithCloud]);

  const answer = useCallback(
    (questionId: string, choice: number, correct: boolean) => {
      const at = Date.now();
      setState((s) => (s.answers[questionId] ? s : { ...s, answers: { ...s.answers, [questionId]: { choice, correct, at } } }));
      if (supabase && user) {
        supabase
          .from("answers")
          .upsert(
            { user_id: user.id, question_id: questionId, choice, correct, answered_at: new Date(at).toISOString() },
            { onConflict: "user_id,question_id", ignoreDuplicates: true },
          )
          .then(() => {});
      }
    },
    [user],
  );

  const markRead = useCallback(
    (slug: string) => {
      setState((s) => (s.reads[slug] ? s : { ...s, reads: { ...s.reads, [slug]: Date.now() } }));
      if (supabase && user) {
        supabase.from("chapter_reads").upsert({ user_id: user.id, slug }, { onConflict: "user_id,slug", ignoreDuplicates: true }).then(() => {});
      }
    },
    [user],
  );

  const resetQuestions = useCallback(
    (ids: string[]) => {
      setState((s) => {
        const answers = { ...s.answers };
        ids.forEach((id) => delete answers[id]);
        return { ...s, answers };
      });
      if (supabase && user) supabase.from("answers").delete().in("question_id", ids).then(() => {});
    },
    [user],
  );

  const setName = useCallback((name: string) => setState((s) => ({ ...s, name })), []);
  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ ...state, user, syncing, answer, markRead, resetQuestions, setName, signOut }),
    [state, user, syncing, answer, markRead, resetQuestions, setName, signOut],
  );
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside ProgressProvider");
  return ctx;
}
