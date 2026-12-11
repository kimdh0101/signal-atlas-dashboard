import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** .env.local 에 값이 없으면 null — 그때는 public/data 의 정적 JSON 으로 화면을 띄운다. */
export const supabase: SupabaseClient | null =
  url && key && !url.includes("xxxxxxxx") ? createClient(url, key) : null;
