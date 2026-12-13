// 서버에서 화면과 같은 Ctx를 만든다 (useCtx.ts·data.ts의 정적 파일 경로와 같은 순서). _로 시작해 API 주소가 되지 않는다.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { makeBriefs, type Ctx } from "../src/atlas/core.js";
import { EXTRA_FILE, mergeExtra, readExtra } from "../src/lib/extraEvidence.js";
import { setOntology } from "../src/lib/ontology.js";

export type Req = { method?: string; body?: any };
export type Res = { status: (n: number) => { json: (b: unknown) => void } };

const read = (name: string) => readFileSync(join(process.cwd(), "public/data", name), "utf8");
let cache: Ctx | null = null;
export function serverCtx(): Ctx {
  if (cache) return cache;
  const [pack, flow, A, mock] = ["workpack", "candidates", "atlas", "mock"].map((n) => JSON.parse(read(n + ".json")));
  try { setOntology(JSON.parse(read("ontology.json"))); } catch { /* 없으면 경로 없이 답한다 */ }
  pack.cards = mergeExtra(pack.cards, readExtra(read(EXTRA_FILE)).rows);
  return (cache = { pack, flow, A, mock, briefs: makeBriefs(pack, flow, A), pstDoc: "", source: "static" });
}
