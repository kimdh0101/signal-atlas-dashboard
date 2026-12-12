"""시그널 아틀라스 에이전트 서버 (GPU 없이 동작).

LLM_MODE
  rule   (기본) 규칙 기반. 비용 0원, 외부 전송 없음.
  openai OpenAI 호환 API 로 답변 문장만 다듬는다. OPENAI_API_KEY, OPENAI_BASE_URL, OPENAI_MODEL 사용.
         판단(공개 기준, 표현 상한, 인용)은 rule 모드와 똑같이 코드가 정하고, LLM 은 문장만 고친다.

실행: pip install -r requirements.txt && uvicorn main:app --port 8000
"""
from __future__ import annotations

import json, os, re, datetime as dt
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
LOG = Path(__file__).resolve().parent / "actions.jsonl"
LLM_MODE = os.getenv("LLM_MODE", "rule")
MAX_TRIES = 3  # 제안서: 추가 검색은 후보당 3회까지

pack = json.loads((DATA / "workpack.json").read_text(encoding="utf8"))
cards = pack["cards"]


def merge_extra_evidence():
    """public/data/추가_단계근거.csv 에서 '확인'된 줄만 합친다 (src/lib/extraEvidence.ts 와 같은 규칙)."""
    import csv
    f = DATA / "추가_단계근거.csv"
    if not f.exists():
        return
    allowed = {"계획·전망", "기술화·실증", "사업화·현장 운영", "산업화·확산"}
    with f.open(encoding="utf-8-sig", newline="") as fh:
        for r in csv.DictReader(fh):
            g = lambda k: (r.get(k) or "").strip()
            if g("확인") not in {"확인", "o", "O", "✔", "y", "Y", "yes"} or not g("원문_링크").startswith("http") \
                    or not g("근거_문장") or g("근거_문장").startswith("(") or g("단계") not in allowed \
                    or not re.match(r"^\d{4}-\d{2}", g("날짜")):
                continue
            for c in cards:
                if c["concept"] == g("기술"):
                    c["stage_evidence"].append({"stage": g("단계"), "action": g("행동"), "claim": g("근거_문장"), "date": g("날짜"),
                                                "publisher": g("발표_주체"), "url": g("원문_링크"), "added": True})


merge_extra_evidence()
def doc_sources(card):
    """sources 에 섞인 '위키 조회수'(pageviews)는 문서가 아니므로 뺀다."""
    return [(k, s) for k, s in card["sources"].items() if "actors" in s]


docs_by_source = {}  # 조사 에이전트가 훑을 수 있는 원문 예시(카드에 붙은 것)
for c in cards:
    for src, s in doc_sources(c):
        for e in s.get("examples", []):
            docs_by_source.setdefault(src, []).append({**e, "concept": c["concept"]})

app = FastAPI(title="Signal Atlas Agent")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ---------- 공통 규칙 (src/lib/expression.ts 와 같음) ----------
LADDER = [("단계 근거 없음", "언급"), ("계획·전망", "전망"), ("기술화·실증", "실증"), ("사업화·현장 운영", "도입"), ("산업화·확산", "확산")]
STAGE_INDEX = {"계획·전망": 1, "기술화·실증": 2, "사업화·현장 운영": 3, "생산 규모 진술": 3, "산업화·확산": 4, "제도·허가": 2}
MAJORS = {"인공지능": "컴퓨터공학·인공지능학·데이터과학", "첨단로봇·모빌리티": "기계공학·로봇공학·인공지능",
          "반도체·디스플레이": "전자공학·재료공학·물리학", "미래에너지·원자력": "원자력공학·전기공학·에너지공학",
          "차세대전지": "화학공학·신소재공학·전기화학", "양자": "물리학·전자공학·컴퓨터공학",
          "우주항공·해양": "항공우주공학·전자공학·지구과학", "차세대보안·네트워크": "정보보호학·컴퓨터공학·통신공학",
          "혁신·미래소재": "신소재공학·화학·물리학", "첨단바이오": "생명과학·의공학·바이오인공지능"}


def cap_of(card):
    lv = max([STAGE_INDEX.get(s["stage"], 0) for s in card["stage_evidence"]] or [0])
    return lv, *LADDER[lv]


def gate(card):
    actors = max([s["actors"] for _, s in doc_sources(card)] or [0])  # 데스크톱과 같은 하한
    lv, stage, _ = cap_of(card)
    checks = [("서로 다른 주체 3곳 이상", actors >= 3), ("출처 유형 2종 이상", card["source_types_present"] >= 2), ("실증 이상 단계 근거 1건 이상", lv >= 2)]
    return actors, checks


def guess_audience(q):
    if re.search(r"전공|진로|취업|학과|공부", q): return "student"
    if re.search(r"제도|예산|정책|규제|지원 방향|검토", q): return "policy"
    if re.search(r"생활|안전|영향|위험|일상", q): return "citizen"
    return None


def norm(s):
    return re.sub(r"[\s·–-]", "", s).lower()


def find_card(q):
    nq = norm(q)
    for c in sorted(cards, key=lambda c: -len(c["concept"])):
        if norm(c["concept"]) in nq:
            return c
    for c in sorted(cards, key=lambda c: -len(c["concept"])):
        words = [w for w in re.split(r"[\s·–]", c["concept"]) if len(w) >= 2]
        if words and all(norm(w) in nq for w in words):
            return c
    return None


def log_action(**kw):
    kw["at"] = dt.datetime.now().isoformat(timespec="seconds")
    with LOG.open("a", encoding="utf8") as f:
        f.write(json.dumps(kw, ensure_ascii=False) + "\n")


# ---------- 전달 에이전트 ----------
class AskIn(BaseModel):
    question: str
    audience: Optional[str] = None


def rule_answer(q, chosen):
    guessed = guess_audience(q)
    aud = chosen or guessed or "citizen"
    c = find_card(q)
    if not c:
        return {"audience": aud, "audienceGuessed": not chosen, "concept": None, "cap": "언급", "preview": True, "mode": "server-rule",
                "text": ["추적 중인 34개 후보에서 이 질문에 맞는 기술을 찾지 못했어요.", "근거 없는 내용을 만들어 답하지 않습니다. 후보 이름을 넣어 다시 물어봐 주세요."],
                "citations": [], "links": [], "next": [f"{x['concept']}은 지금 어느 단계인가요?" for x in cards[:3]]}
    lv, stage, word = cap_of(c)
    actors, checks = gate(c)
    pst = c["pst"]
    top = max(c["stage_evidence"], key=lambda s: s["date"], default=None)
    if aud == "student":
        text = [f"{c['concept']}은(는) {c['domain']} 분야의 기술이에요.", f"관련 전공: {MAJORS.get(c['domain'], '관련 공학·자연과학 전공')}."]
        if pst.get("PROBLEM"): text.append(f"이 기술이 풀려는 문제: {pst['PROBLEM'][0]}")
        text.append("아직 단계를 판단할 근거가 없어서, '언급되고 있다'는 수준까지만 말할 수 있어요." if lv == 0 else f"지금 근거는 '{stage}' 단계까지 확인돼서, '{word}' 수준까지만 말할 수 있어요.")
    elif aud == "citizen":
        text = [f"{c['concept']}은(는) 여러 곳에서 언급되고 있지만, 어느 단계까지 왔는지 판단할 근거는 아직 없어요." if lv == 0 else f"{c['concept']}은(는) 현재 '{stage}' 단계로 확인돼요."]
        if pst.get("PURPOSE"): text.append(f"목적: {pst['PURPOSE'][0]}")
        if top: text.append(f"가장 최근 근거: {top['date']} {top['publisher']} — {top['claim']}")
        text.append(f"아직 확인 중인 것: {c['next_evidence_needed']}." if c["next_evidence_needed"] else "추가로 확인할 근거를 정리하는 중이에요.")
    else:
        text = [f"서로 다른 주체 하한 {actors}곳, 출처 {c['source_types_present']}종. 최고 단계 근거는 {stage}" + (f"({top['publisher']}, {top['date']})." if top else "."),
                "공개 기준: " + " · ".join(f"{l} {'충족' if ok else '미충족'}" for l, ok in checks) + "."]
        if c["next_evidence_needed"]: text.append(f"검토 항목: {c['next_evidence_needed']}.")
    links = [{"from": s, "to": (pst.get("PROBLEM") or [c["concept"]])[0], "kind": "해결 → 문제"} for s in (pst.get("SOLUTION") or [])[:2]]
    links += [{"from": t, "to": (pst.get("SOLUTION") or [c["concept"]])[0], "kind": "기술 → 해결"} for t in (pst.get("TECHNOLOGY") or [])[:2]]
    return {"audience": aud, "audienceGuessed": not chosen, "concept": c["concept"], "cap": word, "preview": True, "mode": "server-rule", "text": text,
            "citations": [{"label": f"{s['publisher']}: {s['claim']}", "url": s["url"], "date": s["date"]} for s in c["stage_evidence"][:3]],
            "links": links,
            "next": [f"{c['concept']}의 반대 근거는 무엇인가요?", f"{c['concept']}은 어떤 출처에서 먼저 나타났나요?",
                     f"{c['concept']} 관련 제도 검토가 필요한 시점은?" if aud == "policy" else f"{c['concept']}과 이어진 다른 기술은?"]}


STRONGER = {"언급": ["전망", "실증", "도입", "확산"], "전망": ["실증", "도입", "확산"], "실증": ["도입", "확산", "상용화"], "도입": ["확산"], "확산": []}


def polish_with_llm(ans):
    """문장만 다듬는다. 표현 상한보다 강한 단어가 새로 생기면 원래 문장을 쓴다 (코드로 검사)."""
    from openai import OpenAI  # 선택 의존성
    client = OpenAI(base_url=os.getenv("OPENAI_BASE_URL") or None)
    prompt = ("아래 문장들을 대상(" + ans["audience"] + ")이 읽기 쉽게 다듬어. 사실·숫자·고유명사를 바꾸거나 더하지 마. "
              "한 줄에 한 문장, 줄 수 유지.\n" + "\n".join(ans["text"]))
    r = client.chat.completions.create(model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"), messages=[{"role": "user", "content": prompt}], temperature=0.2)
    lines = [l.strip() for l in r.choices[0].message.content.strip().splitlines() if l.strip()]
    banned = [w for w in STRONGER.get(ans["cap"], []) if not any(w in t for t in ans["text"])]
    if len(lines) == len(ans["text"]) and not any(w in l for l in lines for w in banned):
        ans = {**ans, "text": lines, "mode": "server-llm"}
    return ans


@app.post("/agent/ask")
def ask(body: AskIn):
    ans = rule_answer(body.question, body.audience)
    if LLM_MODE == "openai" and ans["concept"]:
        try:
            ans = polish_with_llm(ans)
        except Exception as e:  # LLM 이 실패해도 규칙 답변은 나간다
            ans["note"] = f"LLM 다듬기 실패: {e.__class__.__name__}"
    log_action(candidate=ans["concept"] or "-", tool="answer", query=body.question, result=f"{ans['audience']} · 상한 {ans['cap']}", reason="전달 에이전트 답변")
    return ans


# ---------- 조사 에이전트 ----------
class InvestigateIn(BaseModel):
    concept: str


@app.post("/agent/investigate")
def investigate(body: InvestigateIn):
    """근거 카드를 읽고 빠진 근거를 골라 추가 검색. 후보당 3회를 넘기면 사람에게 넘긴다."""
    c = next((x for x in cards if x["concept"] == body.concept), None)
    if not c:
        raise HTTPException(404, "후보 없음")
    used = sum(1 for a in read_actions() if a.get("candidate") == c["concept"] and a.get("tool") == "search")
    if used >= MAX_TRIES:
        log_action(candidate=c["concept"], tool="handoff", query="-", result="사람에게 넘김", reason=f"추가 검색 {MAX_TRIES}회 소진")
        return {"status": "handoff", "tries": used}
    actors, checks = gate(c)
    missing = next((l for l, ok in checks if not ok), None)
    lv, stage, _ = cap_of(c)
    # 판단 규칙 (제안서 표 3)
    if missing == "서로 다른 주체 3곳 이상":
        tool, reason = "search_other_actors", "한 주체만 반복 언급 → 다른 주체·출처 검색"
    elif missing == "실증 이상 단계 근거 1건 이상":
        tool, reason = "search_stage_evidence", f"단계 근거가 '{stage}'까지 → 실증 근거 검색"
    else:
        tool, reason = "search_next_evidence", f"다음에 필요한 근거: {c['next_evidence_needed'] or '없음'}"
    terms = [w for w in re.split(r"[\s·–]", c["concept"]) if len(w) >= 2]
    hits = [d for docs in docs_by_source.values() for d in docs if d["concept"] != c["concept"] and any(t.lower() in d["title"].lower() for t in terms)]
    log_action(candidate=c["concept"], tool="search", query=" ".join(terms), result=f"{tool}: {len(hits)}건", reason=reason)
    return {"status": "searched", "tries": used + 1, "tool": tool, "reason": reason, "hits": hits[:5]}


def read_actions():
    if not LOG.exists():
        return []
    return [json.loads(l) for l in LOG.read_text(encoding="utf8").splitlines() if l.strip()]


@app.get("/agent/actions")
def actions(limit: int = 50):
    return {"actions": list(reversed(read_actions()))[:limit]}


@app.get("/agent/health")
def health():
    return {"ok": True, "mode": LLM_MODE, "cards": len(cards)}
