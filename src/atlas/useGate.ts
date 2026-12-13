import { useCallback } from "react";
import type { Card } from "../lib/types";
import { gateExtraFor } from "../lib/expression";
import { useS } from "./store";
import { useCtx } from "./useCtx";

/** 관람 모드가 데스크톱과 같은 공개 기준(분석자가 확인한 기관 수, 기존 심사 기록)을 쓰게 한다 */
export function useGate() {
  const s = useS(), ctx = useCtx();
  const snaps = (ctx?.A as { snapshots?: Record<string, { checks?: boolean[] }> } | undefined)?.snapshots;
  return useCallback((c: Card) => gateExtraFor(snaps, s.verifiedLinks)(c), [snaps, s.verifiedLinks]);
}
