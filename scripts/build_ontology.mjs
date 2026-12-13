// PST 네트워크(public/pst-network.html에 내장된 노드 722·관계 382)를 후보와 이어 public/data/ontology.json을 만든다.
// 실행: node --experimental-strip-types scripts/build_ontology.mjs   (탐지 결과는 바꾸지 않고 읽기만 한다)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
registerHooks({ resolve(spec, context, next) { if (spec.startsWith(".")) { const url = new URL(spec.replace(/\.js$/, "") + ".ts", context.parentURL); if (existsSync(url)) return next(url.href, context); } return next(spec, context); } });
const { matchByAlias } = await import("../src/lib/aliases.ts");

const html = readFileSync("public/pst-network.html", "utf8");
const at = html.indexOf("const {n,e,c}=") + "const {n,e,c}=".length;
// 문자열 안의 괄호를 건너뛰며 첫 JSON 객체 끝을 찾는다
let depth = 0, inStr = false, end = at;
for (let k = at; k < html.length; k++) {
  const ch = html[k];
  if (inStr) { if (ch === "\\") k++; else if (ch === '"') inStr = false; continue; }
  if (ch === '"') inStr = true; else if (ch === "{") depth++; else if (ch === "}" && --depth === 0) { end = k + 1; break; }
}
const { n, e, c } = JSON.parse(html.slice(at, end));
const cards = JSON.parse(readFileSync("public/data/workpack.json", "utf8")).cards;

// 후보 ↔ 노드: 노드 글자에 후보 이름·별칭이 들어 있으면 그 후보의 관련 노드 (후보 카드의 node 번호가 있으면 함께)
const links = {};
const add = (concept, i) => { (links[concept] ??= new Set()).add(i); };
n.forEach(([text], i) => { const hit = matchByAlias(cards, text); if (hit) add(hit.card.concept, i); });
cards.forEach((card) => { if (card.node >= 0) add(card.concept, card.node); });
// 관계의 인용문에 후보 이름·별칭이 있으면 그 관계 양 끝 노드를 후보에 연결
for (const [a, b, , , , quote] of e) { const hit = matchByAlias(cards, String(quote || "")); if (hit) { add(hit.card.concept, a); add(hit.card.concept, b); } }
// 같은 문서 조각(chunk)에서 뽑힌 노드들은 같은 문맥이므로, 그중 하나가 후보에 걸리면 조각 전체를 연결
const chunkNodes = new Map();
for (const [a, b, , chunk] of e) { if (!chunkNodes.has(chunk)) chunkNodes.set(chunk, new Set()); chunkNodes.get(chunk).add(a).add(b); }
for (const set of Object.values(links)) for (const nodes of chunkNodes.values()) if ([...nodes].some((i) => set.has(i))) nodes.forEach((i) => set.add(i));

const edges = e.map(([a, b, t, chunk, direct, quote]) => ({ a, b, t, chunk, explicit: Boolean(direct), quote: String(quote || "") }));
const used = new Set(edges.flatMap((x) => [x.a, x.b]));
Object.values(links).forEach((s) => s.forEach((i) => used.add(i)));
const ids = [...used].sort((x, y) => x - y);
const out = {
  version: new Date().toISOString().slice(0, 10),
  nodes: ids.map((i) => ({ i, cat: n[i][1], text: n[i][0] })),
  edges,
  links: Object.fromEntries(Object.entries(links).map(([k, s]) => [k, [...s].sort((x, y) => x - y)])),
  cooccur: c.length,
};
writeFileSync("public/data/ontology.json", JSON.stringify(out));
const explicit = edges.filter((x) => x.explicit).length;
console.log(`노드 ${out.nodes.length}/${n.length}, 관계 ${edges.length} (원문 명시 ${explicit} + 추론 ${edges.length - explicit}), 공동 출현 ${c.length}쌍`);
console.log(`후보 ${Object.keys(out.links).length}/${cards.length}개에 연결된 노드`, Object.entries(out.links).map(([k, v]) => `${k} ${v.length}`).join(", "));
console.log("크기", (readFileSync("public/data/ontology.json").length / 1024).toFixed(0) + "KB");
