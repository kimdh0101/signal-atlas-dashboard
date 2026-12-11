"""원본 작업물(08_사례_기술발견)의 사례 A·B·C 근거를 대시보드용 JSON으로 옮긴다.

사용: python3 scripts/build_cases.py <case_evidence.json> <사례_기술발견_4건.md> [검수표_에이전트판정_사람확인용.xlsx]
출력: public/data/case_evidence.json

원본에 있는 값만 옮긴다. 단계(언급/전망/실증…) 판정은 원본에 없으므로 만들지 않는다.
"""
import json, re, sys
from pathlib import Path

CASES = {  # 원본 키 → 대시보드 카드 이름, 4건.md 절 머리
    "A_에이전틱AI_보안": ("AI 에이전트 보안", "## 사례 A."),
    "B_피지컬AI_휴머노이드": ("피지컬 AI", "## 사례 B."),
    "C_AI전력_SMR": ("AI 데이터센터 전력–원전", "## 사례 C."),
}
SUSPECT = {"Da10e86c070187617"}  # 4건.md 한계: 2022-01-12 Palo Alto 문서는 2026년 글 제목 혼입

def section(md: str, head: str) -> str:
    i = md.index(head)
    j = md.find("\n---", i)
    return md[i:j if j > 0 else None]

def table_after(sec: str, label: str):
    i = sec.index(label)
    rows = []
    for line in sec[i:].splitlines()[1:]:
        if line.startswith("|"):
            cells = [c.strip() for c in line.strip("|").split("|")]
            if set("".join(cells)) <= set("-: "): continue
            rows.append(cells)
        elif rows: break
    return rows[1:]  # 머리줄 제외

def line_after(sec: str, label: str) -> str:
    m = re.search(re.escape(label) + r"\s*(.+)", sec)
    return m.group(1).strip() if m else ""

def read_review(xlsx):
    """검수표 1_사례근거 시트: (사례 제목, 원문 링크, 날짜) → 에이전트 판정, 근거, 검수자 확정, 메모"""
    if not xlsx: return {}
    import openpyxl
    ws = openpyxl.load_workbook(xlsx, read_only=True)["1_사례근거"]
    out = {}
    for r in list(ws.iter_rows(values_only=True))[1:]:
        if r and r[6]:
            out[(str(r[0]).strip(), str(r[6]).strip(), str(r[1]))] = {"verdict": r[7], "reason": r[8], "human": r[9], "memo": r[10]}
    return out

def main(ce_path: str, md_path: str, xlsx: str | None = None):
    review = read_review(xlsx)
    ce = json.loads(Path(ce_path).read_text(encoding="utf-8"))
    md = Path(md_path).read_text(encoding="utf-8")
    out = {}
    for key, (concept, head) in CASES.items():
        v, sec = ce[key], section(md, head)
        seen, ev = set(), []
        for e in v["evidence"]:
            if e["url"] in seen: continue
            seen.add(e["url"])
            ev.append({"date": e["date"], "source": e["source"], "actor": e["actor"], "title": e["title"].strip(),
                       "url": e["url"], "snippet": " ".join(e["snippet"].split()),
                       "suspect": e["document_id"] in SUSPECT, **review.get((v["title"], e["url"], e["date"]), {})})
        out[concept] = {
            "case": head[3:].rstrip("."), "title": v["title"],
            "docs_core": v["docs_core"], "docs_focus": v["docs_focus"],
            "flow": [{"when": r[0], "source": r[1], "content": r[2]} for r in table_after(sec, "**출처를 건너간 순서**")],
            "roles_change": line_after(sec, "- 기술 역할 변화:"),
            "interpretation": re.sub(r"\*\*", "", line_after(sec, "**해석**:")),
            "limits": re.sub(r"\*\*", "", line_after(sec, "**한계**:")),
            "evidence": ev,
        }
    meta = {"from": "작업물_20261126 / 08_사례_기술발견 (case_evidence.json, 사례_기술발견_4건.md)",
            "review": "에이전트 판정(O 맞음 / △ 애매·확인 필요 / X 틀림·제외)은 검수표 1_사례근거 시트에서 옮겼다. 검수표 규칙상 사람이 동의하면 검수자 칸을 비워 둔다." if review else "",
            "note": "목적·문제·해결·기술 추출은 로컬 Gemma 4 12B가 했고 사람이 내용을 검수하지 않았다 (원본 4건.md 주의 문구)."}
    dst = Path(__file__).resolve().parent.parent / "public/data/case_evidence.json"
    dst.write_text(json.dumps({"meta": meta, "cards": out}, ensure_ascii=False, indent=1), encoding="utf-8")
    for k, x in out.items():
        from collections import Counter
        print(k, "근거", len(x["evidence"]), "흐름", len(x["flow"]), "판정", dict(Counter(e.get("verdict") for e in x["evidence"])))

if __name__ == "__main__":
    main(*sys.argv[1:4])
