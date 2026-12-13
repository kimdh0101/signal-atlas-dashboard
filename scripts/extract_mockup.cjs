// 목업 HTML의 화면 스크립트 안에 있는 데이터 상수를 JSON으로 뽑는다 (Playwright 사용, 한 번만 실행)
// 사용: node scripts/extract_mockup.cjs <목업.html>
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const NAMES = ["TODAY","SOURCES","FIELDS","RELATION","STAGES","PREDICTIONS","EVIDENCE","CLAIMS","MONTHS","CANDIDATES","REPLAY_EVIDENCE",
  "VERDICT_LOG","CONCEPTS","FLAG_INFO","EGO","TASKS","COLS","ST","PRI","REASONS","flowSteps","pstNodes","peerOptions","peerRecords",
  "matchReasons","evidenceSources","sourceEvidence","halfYearCounts","monthlyCounts","monthlyPatterns","guideContexts","signalGate",
  "signalQuadrant","signalSteps","quarterCorpus","citedRelations","routeReview","monthlyActual","snapshots","securityEvents","criteria",
  "evidenceStages","pathLabels","METRICS","GROUPS","WHY","STEPS","PREC","EMB","topics","FIELD_NOTES","chatProfiles","chatQuestions","chatFollowups","pack","flowData"];
(async () => {
  const src = path.resolve(process.argv[2]);
  let html = fs.readFileSync(src, "utf8");
  const end = html.lastIndexOf("route();\n})();");
  if (end < 0) throw new Error("boot marker not found");
  const dump = "try{window.__atlas={" + NAMES.map((n) => `${n}:typeof ${n}==='undefined'?undefined:${n}`).join(",") + "}}catch(e){window.__atlasErr=String(e)}\n";
  html = html.slice(0, end) + dump + html.slice(end);
  const tmp = path.join(require("os").tmpdir(), "atlas-extract.html");
  fs.writeFileSync(tmp, html);
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route(/^https?:/, (r) => r.abort());
  await p.goto("file://" + tmp); await p.waitForFunction(() => window.__atlas || window.__atlasErr, null, { timeout: 20000 });
  const out = await p.evaluate(() => { if (window.__atlasErr) throw new Error(window.__atlasErr);
    const fnKeys = []; const s = JSON.stringify(window.__atlas, (k, v) => { if (typeof v === "function") { fnKeys.push(k); return undefined; } return v; });
    return { s, fnKeys }; });
  await b.close();
  const o = JSON.parse(out.s);
  // 목업이 화면을 그리기 전에 고친 원장(예: KISTI 발표 + 국내외 기관 발표 → 공식기관)을 그대로 쓰도록
  // pack·flowData 는 실행 뒤 값을 workpack.json·candidates.json 으로 저장한다.
  const dir = path.join(__dirname, "..", "public", "data");
  if (o.pack) fs.writeFileSync(path.join(dir, "workpack.json"), JSON.stringify(o.pack));
  if (o.flowData) fs.writeFileSync(path.join(dir, "candidates.json"), JSON.stringify(o.flowData));
  console.log("pack:", !!o.pack, "flowData:", !!o.flowData);
  delete o.pack; delete o.flowData;
  fs.writeFileSync(path.join(dir, "atlas.json"), JSON.stringify(o));
  console.log(Object.entries(o).map(([k, v]) => `${k}:${v === undefined ? "-" : Array.isArray(v) ? v.length : typeof v === "object" ? Object.keys(v).length : v}`).join(" "));
  if (out.fnKeys.length) console.log("함수라서 빠진 키:", [...new Set(out.fnKeys)].join(","));
  console.log("bytes", out.s.length);
})();
