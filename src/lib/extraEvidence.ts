// 분석자가 원문을 직접 확인하고 추가한 단계 근거 (public/data/추가_단계근거.csv).
// 수집 원본(workpack.json)은 고치지 않고, 화면에 불러올 때만 합친다. 원문 불변 원칙.
import type { Card, StageEvidence } from "./types";

export const EXTRA_FILE = "추가_단계근거.csv";
export const ALLOWED_STAGES = ["계획·전망", "기술화·실증", "사업화·현장 운영", "산업화·확산"];
const CHECKED = new Set(["확인", "o", "O", "✔", "y", "Y", "yes"]);

/** 따옴표("...")와 쉼표가 들어간 칸까지 처리하는 작은 CSV 파서 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let q = false;
  const t = text.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      row.push(cell); cell = ""; if (row.some((c) => c.trim())) rows.push(row); row = [];
    } else cell += ch;
  }
  row.push(cell); if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

export interface ExtraRow extends StageEvidence { concept: string; checked_by: string; added: true }

/** 확인 칸에 '확인'이 있고, 링크·문장·단계가 제대로 적힌 줄만 쓴다 */
export function readExtra(text: string): { rows: ExtraRow[]; skipped: number } {
  const [head, ...body] = parseCsv(text);
  if (!head) return { rows: [], skipped: 0 };
  const col = (name: string) => head.findIndex((h) => h.trim() === name);
  const c = { ok: col("확인"), concept: col("기술"), stage: col("단계"), action: col("행동"), claim: col("근거_문장"),
    date: col("날짜"), pub: col("발표_주체"), url: col("원문_링크"), who: col("확인한_사람") };
  const rows: ExtraRow[] = []; let skipped = 0;
  for (const r of body) {
    const g = (i: number) => (r[i] ?? "").trim();
    const valid = CHECKED.has(g(c.ok)) && /^https?:\/\//.test(g(c.url)) && g(c.claim) && !g(c.claim).startsWith("(")
      && ALLOWED_STAGES.includes(g(c.stage)) && /^\d{4}-\d{2}/.test(g(c.date));
    if (!valid) { skipped++; continue; }
    rows.push({ concept: g(c.concept), stage: g(c.stage), action: g(c.action), claim: g(c.claim), date: g(c.date),
      publisher: g(c.pub), url: g(c.url), checked_by: g(c.who), added: true });
  }
  return { rows, skipped };
}

export function mergeExtra(cards: Card[], rows: ExtraRow[]): Card[] {
  return cards.map((card) => {
    const add = rows.filter((r) => r.concept === card.concept);
    return add.length ? { ...card, stage_evidence: [...card.stage_evidence, ...add] } : card;
  });
}
