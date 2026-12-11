// public/data/*.json 을 Supabase datasets 테이블에 올린다.
// 사용: .env.local 에 VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 를 넣고 npm run db:seed
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = {};
for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const url = process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key || url.includes("xxxxxxxx")) {
  console.error("✖ .env.local 에 VITE_SUPABASE_URL 과 SUPABASE_SERVICE_ROLE_KEY 를 넣어 주세요.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
for (const name of ["mock", "workpack", "candidates"]) {
  const payload = JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
  const { error } = await db.from("datasets").upsert({ name, payload, updated_at: new Date().toISOString() });
  if (error) { console.error(`✖ ${name}:`, error.message); process.exit(1); }
  console.log(`✔ ${name} 업로드`);
}
console.log("완료. npm run dev 로 띄우면 왼쪽 아래 '자료 출처'가 Supabase 로 표시됩니다.");
