"""목업 HTML(__PST_3D_.html)에서 대시보드용 데이터를 꺼내 public/data/*.json 으로 저장한다.
사용법: python3 scripts/build_data.py <목업 HTML 경로>
"""
import json, re, subprocess, sys, tempfile, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data"
src = pathlib.Path(sys.argv[1]).read_text(encoding="utf8")
OUT.mkdir(parents=True, exist_ok=True)

def block(id_):
    return re.search(r'<script type="application/json" id="%s">(.*?)</script>' % id_, src, re.S).group(1)

# 1) JSON 블록 그대로
json.dump(json.loads(block("workpack")), open(OUT / "workpack.json", "w"), ensure_ascii=False)
json.dump(json.loads(block("candidate-data")), open(OUT / "candidates.json", "w"), ensure_ascii=False)
# 2) PST 3D 네트워크 문서는 독립 HTML이라 iframe 으로 띄운다
# 목업은 __OPEN_PST_INDEX__ 를 열 노드 번호로 바꿔 끼웠다. 여기서는 주소의 ?node= 값을 읽게 바꾼다 (-1 = 전체).
pst = json.loads(block("pst-document")).replace(
    "__OPEN_PST_INDEX__", "(Number(new URLSearchParams(location.search).get('node') ?? -1))")
assert "__OPEN_PST_INDEX__" not in pst
(ROOT / "public" / "pst-network.html").write_text(pst, encoding="utf8")

# 3) dash/data.js 의 변수들 + page-tasks.js 의 TASKS 를 node 로 평가해 JSON 으로
a = src.index("// dash/data.js"); b = src.index("// dash/core.js")
data_js = src[a:b]
i = src.index("var TASKS = ["); depth = 0
for j in range(src.index("[", i), len(src)):
    depth += {"[": 1, "]": -1}.get(src[j], 0)
    if depth == 0: break
tasks_js = src[i:j + 1] + ";"
names = ["TODAY","SOURCES","FIELDS","RELATION","STAGES","PREDICTIONS","EVIDENCE","CLAIMS","MONTHS",
         "CANDIDATES","REPLAY_EVIDENCE","VERDICT_LOG","CONCEPTS","FLAG_INFO","EGO","TASKS"]
js = data_js + "\n" + tasks_js + "\nprocess.stdout.write(JSON.stringify({" + ",".join(f"{n}:typeof {n}==='undefined'?null:{n}" for n in names) + "}));"
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
    f.write(js)
mock = json.loads(subprocess.check_output(["node", f.name]))
json.dump(mock, open(OUT / "mock.json", "w"), ensure_ascii=False)
for p in sorted(OUT.iterdir()):
    print(p.name, p.stat().st_size)
print({k: (len(v) if hasattr(v, "__len__") else v) for k, v in mock.items()})
