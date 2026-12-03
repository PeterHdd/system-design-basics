import { createClient } from "@supabase/supabase-js";

export type Certificate = {
  id: string; name: string; chapter_correct: number; chapter_total: number; exam_correct: number; exam_total: number; issued_at: string;
};

/** Server-side lookup of a public certificate by id (anon key + a SECURITY DEFINER function that returns one row). */
export async function getCertificate(id: string): Promise<Certificate | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await sb.rpc("get_certificate", { p_id: id });
  if (error || !data?.length) return null;
  return data[0] as Certificate;
}

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
