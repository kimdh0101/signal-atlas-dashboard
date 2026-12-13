// 물어보기 대화 규칙 (목업 classifyChat·chatReply를 거의 그대로 옮김)
// 답변은 목업처럼 HTML 문자열로 만들고, 화면에서는 그대로 끼워 넣는다. 링크는 #/ 주소라 HashRouter에서 그대로 동작한다.
// @ts-nocheck — 목업 원문을 그대로 두기 위해 타입 검사를 끈다
import { assessment, isUrl, labelFor, nf, type Ctx } from "./core.js";
import { S } from "./store.js";
import { matchByAlias } from "../lib/aliases.js";
import { relationPaths, stepLabel } from "../lib/ontology.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const safeLink = (url, label) => isUrl(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : esc(label);

export const CHAT_FOLLOW = { decision: "source", stage: "next", trend: "expand", actor: "next", summary: "stage", problem: "source" };

export const GL_NEXT: Record<string, [string, string]> = { summary: ["stage", "어디까지 개발됐는지도 살펴볼까요?"], decision: ["source", "판정에 쓰인 자료도 보여드릴까요?"], stage: ["next", "다음에 확인할 근거도 살펴볼까요?"], trend: ["expand", "출처별로 나눠서 비교해 볼까요?"], problem: ["source", "관련 자료를 같이 볼까요?"], actor: ["next", "더 확인할 자료도 정리할까요?"], route: ["decision", "공개 기준을 얼마나 충족했는지 볼까요?"], source: ["next", "아직 부족한 근거도 살펴볼까요?"] };

/** 질문에 이름이 들어 있는 후보 번호 (없으면 -1). 버튼 질문(selected)은 후보를 바꾸지 않는다 */
export function chatTarget(ctx: Ctx, text, selected) {
  if (selected) return -1;
  const hit = matchByAlias(ctx.briefs.map((b) => b.card), text);
  return hit ? ctx.briefs.findIndex((b) => b.card === hit.card) : -1;
}

/** 질문 한 번 처리 (브라우저와 /api/ask가 같이 쓴다). prevIntent·prevContext는 답할 후보의 직전 대화 */
export function chatTurn(ctx: Ctx, { index, text, selected, prevIntent, prevContext, reader }) {
  const matched = chatTarget(ctx, text, selected), target = matched < 0 ? index : matched, hasPrev = prevIntent !== undefined;
  const context = ["source", "expand"].includes(prevIntent) ? prevContext : prevIntent;
  let intent = selected || classifyChat(text, context);
  if (!selected && /^(응|네|그래|좋아|예)(보여주세요|보여줘|알려줘|부탁해|해주세요)?[.!?~]*$/.test(text.replace(/\s+/g, "")) && hasPrev) intent = "continue";
  if (intent === "continue") intent = GL_NEXT[prevIntent ?? ""]?.[0] || "summary";
  if (intent === "unknown" && matched >= 0) intent = "summary";
  return { target, intent, context, html: chatReply(ctx, target, intent, context, reader) };
}

export function classifyChat(q,previous){
  const text=q.replace(/[\s,，]/g,'');
  if(/^(고마워|고맙|감사|땡큐|알겠|이해했)/.test(text))return 'thanks';
  if(/^(응|네|좋아|그래|부탁해|해줘|보여줘|알려줘)(그거|좀|더|도|같이|계속|응|보여줘|알려줘|부탁해|해줘)*[!.?~]*$/.test(text)&&previous)return 'continue';
  if(/^(그럼|근데|그러면)?(왜|왜그래|이유가뭐야|왜그런데|왜그런거야|예를들면|구체적으로|좀더|더자세히|자세히|예시|더쉽게|쉽게|다시|무슨말|한줄로|요약해)/.test(text)&&previous&&text.length<=13&&!/보류|후보|선정|판정|근거|도입|원문|기관|출처/.test(text))return 'expand';
  if(/누가써|실제.*쓰|쓸수있|상용화|어디까지|쓸수있어/.test(text))return 'stage';
  if(/얼마나늘|증가율|감소율|어디서많|몇배/.test(text))return 'trend';
  if(/몇곳.*더|뭐가부족|뭘더|어떻게하면|추가로필요/.test(text))return 'next';
  if(/진로|전공|공부|학과|배우|탐구|무슨과/.test(text))return 'study';
  if(/일상|실생활|생활|체감|어디에쓰|쓸수|어디에활용/.test(text))return 'life';
  if(/예산|지원사업|정책적|지원할|우선순위|정책지원/.test(text))return 'policy';
  if(/어느기관|어떤기관|기관명|기관이름|기관.*(어디|누구)|[1한]곳.*(어디|어느|이름)|그곳.*어디/.test(text))return 'actor';
  if(/세모|삼각형|최소건수/.test(text))return 'symbol';
  if(/원문|출처|근거.*(어디|보여|볼수)|증거|링크|자료.*보여/.test(text))return 'source';
  if(/더확인|다음|추가조사|보완할|부족한자료/.test(text))return 'next';
  if(/보류|판정|공개기준|선정|확정|후보.*(이유|됐|된)|왜.*후보/.test(text))return 'decision';
  if(/탐지|경로|가속도/.test(text))return 'route';
  if(/월별|추이|추세|늘었|줄었|관측량|몇건|최근.*변|증가|감소/.test(text))return 'trend';
  if(/단계|실증|상용화|사업화|도입|제품.*공개/.test(text))return 'stage';
  if(/문제|해결|PST/i.test(text))return 'problem';
  if(/쉽게|학생|시민|담당자|정책|풀어서|설명|알려줘/.test(text))return 'audience';
  if(/요약|한눈에|소개|어떤기술|뭐야|무엇인가/.test(text))return 'summary';
  if(/^(왜|왜요|이유는|좀더|더자세히|예를들면|예시는|그래서)[?？!.]*$/.test(text)&&previous)
    return ({decision:'source',trend:'source',stage:'source',problem:'source',source:'next',actor:'next'})[previous]||'decision';
  if(/^(안녕|반가워|안녕하세요)[!.?]*$/.test(text))return 'greeting';
  return 'unknown';
}
/** PST 관계망에서 이 후보에 이어진 경로 (추론·공동 출현 관계는 '추정 연결'로 표시) */
function ontologyPaths(concept: string) {
  const paths = relationPaths(concept, 3);
  if (!paths.length) return '';
  return '<p>저장된 관계망에서 이어진 경로예요.</p><ul>'+paths.map((p)=>'<li>'+p.map((st)=>esc(st.from)+' → '+esc(st.to)+' <small>('+esc(stepLabel(st))+')</small>').join('<br>')+(p[p.length-1].quote?'<br><small>원문: “'+esc(p[p.length-1].quote)+'”</small>':'')+'</li>').join('')+'</ul>';
}
export function chatReply(ctx: Ctx,index,intent,context,reader){
  const A=ctx.A;
  const b=ctx.briefs[index],c=b.card,a=assessment(A,b),facts=c.stage_evidence||[],relations=A.citedRelations[c.concept]||[];
  const needs=c.next_evidence_needed||({
    'AI 에이전트 보안':'사용 기관이 공개한 접근 통제와 격리 운영 기록','피지컬 AI':'특정 장치의 현장 시험 결과',
    'AI 데이터센터 전력–원전':'특정 데이터센터에 전력이 실제 공급된 기록','그린수소':'설비의 수소 생산량과 공급 실적',
    '디지털 트윈':'운영 기관의 실제 적용 과정과 성과','뉴로모픽·인메모리 컴퓨팅':'시스템 수준의 전력·성능 측정 결과'
  })[c.concept]||'독립 운영 기관의 도입 기록';
  const [lesson,life,major]=A.chatProfiles[c.concept];
  const student=reader==='학생', citizen=reader==='시민';
  const adapt=(study,daily,policy)=>student?study:citizen?daily:policy;
  const detail=`<a href="#/detail/${index}">후보 상세에서 확인 →</a>`;
  const link=e=>safeLink(e.url,[e.publisher||e.actor,e.date].filter(Boolean).join(' · ')||'원문');
  const ranked=Object.entries(c.sources).filter(([k,s])=>c.halves[k]&&s.n>0).sort((a,b)=>b[1].n-a[1].n);
  const first=ranked.find(([,s])=>s.examples?.length);
  const observation=first?first[1].examples[0]:null;
  const rows=facts.slice(0,2).map(e=>`<li>${esc(e.claim)} ${link(e)}</li>`).join('');
  const missing=A.criteria.filter((_,i)=>!a.checks[i]);
  const paragraph=t=>'<p>'+t+'</p>';
  const security=c.concept==='AI 에이전트 보안';
  const record=facts.slice().sort((x,y)=>A.evidenceStages.indexOf(y.stage)-A.evidenceStages.indexOf(x.stage))[0];
  const example=record?paragraph(link(record)+'<br>'+esc(record.claim)):observation?paragraph('관련 기록을 하나 보면, '+esc(observation.date)+'에 이런 자료가 올라왔어요. '+safeLink(observation.url,observation.title||observation.actor)):'';
  // 목업 byId(index)의 전반·후반 합계와 같은 기준 (오픈소스·앱·위키 제외)
  const trendRows=ranked.filter(([k])=>!k.startsWith('오픈소스')&&!['앱 출시','위키 조회수'].includes(k));
  const total=Object.entries(c.halves).filter(([k])=>!k.startsWith('오픈소스')&&!['앱 출시','위키 조회수'].includes(k)).reduce((sum,[,p])=>[sum[0]+p[0],sum[1]+p[1]],[0,0]);
  const delta=total[1]-total[0];
  const movement=n=>n===0?'변화가 없었어요':nf(Math.abs(n))+'건 '+(n>0?'늘었어요':'줄었어요');
  const change=[...trendRows].sort(([x],[y])=>Math.abs(c.halves[y][1]-c.halves[y][0])-Math.abs(c.halves[x][1]-c.halves[x][0]))[0][0];
  const [start,end]=c.halves[change];
  const trendExample=paragraph('변화 폭이 가장 큰 출처는 <b>'+esc(change)+'</b>예요. '+nf(start)+'건에서 '+nf(end)+'건으로 '+movement(end-start)+'.');
  const action=paragraph(adapt('직접 확인해 보고 싶다면 <b>‘'+esc(needs)+'’</b>에 관한 자료를 찾아보세요.','한 가지를 더 확인한다면 <b>‘'+esc(needs)+'’</b>에 관한 기록을 보겠어요.','우선 <b>‘'+esc(needs)+'’</b>에 관한 자료를 확보하고, 운영 기관과 측정 기간을 함께 기록하는 게 좋겠습니다.'));
  const securityGap=paragraph(adapt('예를 들어 여러 학교가 어떤 앱에 대해 이야기해도 실제로 써 본 학교가 적으면 사용 경험을 비교하기 어렵겠죠. 여기서도 같은 이유로 <b>실제로 써 본 곳의 사례가 더 필요해요.</b>','기술을 언급한 곳은 있지만 직접 도입한 것으로 확인된 곳은 부족해요. 이 화면의 공개 기준인 3곳을 채우려면 <b>서로 다른 기관의 사용 기록</b>이 더 필요해요.','저장된 평가에서는 기업 발표가 집중되어 있어 주체 수 기준(3곳)을 충족하지 못한 것으로 봅니다. 동일 기관의 후속 발표를 중복 집계하지 않도록 기관명과 운영 주체를 대조하세요.'));
  const intro=esc(A.FIELD_NOTES[c.concept]);
  switch(intent){
    case 'thanks':return paragraph(adapt('도움이 됐다니 다행이에요. 다음엔 직접 살펴볼 수 있는 탐구 주제도 같이 골라 봐요.','천만에요. 다른 궁금한 점이 생기면 여기서 이어서 물어보세요.','도움이 되었다니 다행입니다. 필요하시면 검토할 원문과 다음 조사 항목도 이어서 정리할 수 있습니다.'));
    case 'greeting':return paragraph('안녕하세요! 지금 함께 살펴볼 주제는 <b>'+esc(c.concept)+'</b>입니다.')+paragraph(adapt(lesson,life,intro));
    case 'audience':
    case 'summary':return paragraph(adapt(lesson,lesson.split('. ')[0].replace(/\.$/,'')+'.',intro))+paragraph(adapt(intro,life,'현재 판정은 ‘'+esc(a.rec)+'’입니다. 검토할 항목은 ‘'+esc(needs)+'’입니다.'))+detail;
    case 'study':return paragraph('이 주제는 <b>'+major+'</b>에서 다루는 내용과 연결돼요.')+paragraph(lesson)+paragraph(adapt('탐구 보고서를 쓴다면 “발표한 계획이 실제로 어디까지 이어졌을까?”를 질문으로 잡아 보세요. 아래 자료에서 날짜와 확인된 결과를 따로 적으면 비교하기 쉬워요.',life,'교육 과제로는 발표 자료와 실제 운영 결과를 대조하는 사례 분석을 제안합니다.'))+example;
    case 'life':return paragraph(life)+paragraph(adapt(lesson,'지금 자료에서 확인되는 범위는 여기까지예요. '+intro,'이용자에게 생긴 효과를 평가하려면 ‘'+esc(needs)+'’에 관한 자료가 필요합니다.'))+example;
    case 'policy':return paragraph(adapt('지원할 가치가 있는지 살펴보려면 “누가 써 봤고, 무엇이 달라졌을까?”부터 생각해 봐요.','공공 지원을 검토한다면 실제 사용자의 경험부터 살펴보는 게 좋아요.','현재 자료로 검토 가능한 범위는 다음과 같습니다. '+intro))+action+paragraph('현재 기록만으로 적정 예산이나 지원 규모를 산정하기는 어렵습니다.');
    case 'decision':return paragraph('현재 공개 상태는 <b>'+esc(labelFor(ctx,b))+'</b>입니다. 저장된 판정은 <b>'+esc(a.rec)+'</b>입니다. '+(missing.length?'공개 기준에서 더 확인할 항목은 ‘'+esc(missing.join('’과 ‘'))+'’입니다.':'세 가지 공개 기준을 모두 충족했어요. 최종 검토 상태는 ‘'+esc(labelFor(ctx,b))+'’입니다.'))+(security?securityGap:paragraph(adapt('이 기준은 기술에 대해 서로 다른 곳에서 충분한 자료를 모았는지 살펴보는 방법이에요. '+intro,intro,'판정에 사용한 자료는 '+(A.snapshots[c.concept]?'저장된 평가':'후보별 관측 원장')+'입니다. '+intro)))+detail;
    case 'actor':return paragraph(security?'독립 도입 기관의 이름은 심사 요약에 적혀 있지 않아요.':'이 후보의 자료에는 독립 도입 기관의 명단이 따로 없어요.')+paragraph(adapt('발표한 회사와 실제로 쓴 곳을 구분해야 해요. 예를 들어 학습 앱을 만든 회사와 앱을 쓰는 학교는 서로 다른 곳이죠.','기관명을 확인하려면 직접 사용한 곳이 공개한 운영 사례가 필요해요.','도입 기관이 발행한 운영 보고서에서 기관명과 실제 사용 기간을 대조해야 합니다.'))+detail;
    case 'route':return paragraph(a.paths.length?'이 후보에 표시된 탐지 경로는 <b>'+esc(a.paths.map(p=>p+' · '+A.pathLabels[p]).join(', '))+'</b>입니다.':'이 후보는 원장에 등록돼 있지만 아직 탐지 경로를 정할 만큼 자료가 모이지 않았어요.')+paragraph(adapt('A는 언급이 빨라졌는지, B는 새로운 쓰임이 있는지, C는 다른 곳에서도 관련 소식이 나왔는지 살펴봐요.',intro,esc(a.why||'')+' 탐지 경로와 공개 심사는 별도로 평가합니다.'))+`<a href="#/candidates/${index}">탐지 근거 보기 →</a>`;
    case 'problem':return paragraph(adapt(lesson,life,intro))+paragraph(security?'가령 AI에게 메일 요약을 맡겼는데, 메일 속 지시를 따라 외부로 자료를 보낸다면 어떨까요? 그래서 읽기와 전송 권한을 나누고 실행 범위를 제한하는 방법이 논의됩니다.':c.pst?.PROBLEM?.[0]&&c.pst.PROBLEM[0]!=='None'?'현장 자료에서는 이런 문제를 제기했어요. “'+esc(c.pst.PROBLEM[0])+'”':'이 후보가 해결하려는 문제를 직접 설명한 인용문은 아직 연결되지 않았어요.')+(relations.length?paragraph('아래에서 문제와 해결책을 연결한 원문을 펼쳐 볼 수 있어요.'):'')+ontologyPaths(c.concept);
    case 'stage':return paragraph('현재 확인된 단계는 <b>'+esc(a.stage)+'</b>입니다. '+intro)+(record?example:paragraph('도입이나 실증을 확인할 별도 단계 문서는 아직 카드에 등록되지 않았어요.'))+paragraph(adapt('발표한 목표와 실제로 해낸 일을 나눠 읽어 보면 어느 단계인지 더 잘 보여요.',life,'기록된 단계 근거는 '+facts.length+'건입니다. 후속 확인 항목은 ‘'+esc(needs)+'’입니다.'));
    case 'trend':return paragraph('대시보드와 같은 기준으로 오픈소스·앱·위키를 제외했습니다. 2025년 11월 21일부터 1년 중 전반 6개월은 <b>'+nf(total[0])+'건</b>, 뒤 6개월은 <b>'+nf(total[1])+'건</b>으로 '+movement(delta)+'.')+(start!==end?trendExample:'')+paragraph(adapt('같은 사람이 여러 번 글을 써도 여러 건으로 잡혀요. 그래서 이 숫자만으로 몇 명이 썼는지 알 수는 없어요.','이 수치는 관련 기록을 센 값이에요. 실제 사용이 함께 늘었는지는 운영 자료가 더 필요해요.',(total[0]?'전반 대비 증감률은 '+(delta/total[0]*100).toFixed(1)+'%입니다.':'전반 기록이 0건이라 증가율을 계산할 수 없습니다.')+' 출처별 수집량과 중복 발행 여부도 확인하세요.'))+detail;
    case 'expand':
      if(context==='trend')return paragraph('출처별 관측 건수 · 전반 → 후반')+'<ul>'+trendRows.slice(0,4).map(([k])=>'<li>'+esc(k)+' · '+c.halves[k].map(n=>nf(n)+'건').join(' → ')+'</li>').join('')+'</ul>'+paragraph('관측량이 변한 원인을 이 집계만으로 특정하기는 어려워요.');
      if(context==='decision'&&security)return paragraph('같은 회사가 보도자료를 세 번 내면 문서는 세 건이지만 도입 기관은 한 곳이에요. 그래서 실제로 사용한 서로 다른 기관의 기록을 확인해야 해요.')+action;
      if(context==='stage'||context==='next'||context==='decision')return paragraph('이 사례를 기준으로 살펴볼게요.')+example+action;
      return paragraph(lesson)+example;
    case 'source':{
      const tip=paragraph(adapt('자료를 읽을 때 누가 언제 발표했는지 먼저 찾아보세요.','발표한 곳이 실제 사용자인지도 함께 확인해 보세요.','검토 시 발행 주체, 관측 기간과 독립성을 대조하세요.'));
      if(context==='trend'||context==='symbol')return paragraph('최근 1년 개념 카드의 출처별 집계입니다. 상세 화면에서 원문·집계 기준을 펼쳐 보세요.')+tip+detail;
      if(context==='decision'||context==='actor'||context==='route')return paragraph('이 판정은 '+(A.snapshots[c.concept]?'저장된 평가':'원장 카드의 공개 기준 점검 결과')+'에서 확인할 수 있습니다.')+tip+detail+` · <a href="#/review/${index}">근거 검토 기록</a>`;
      if(context==='problem'&&relations.length)return paragraph('아래 PST 인용에서 문제와 연결된 원문을 확인할 수 있습니다.')+tip;
      return tip+(rows?'<ul>'+rows+'</ul>':'')+(observation?paragraph('관측 예시 · '+esc(first[0])+' · '+safeLink(observation.url,observation.title||observation.actor)):'')+detail;
    }
    case 'next':if(security)return paragraph('우선 서로 다른 기관의 실제 운영 기록이 필요해요. 예를 들어 각 기관이 AI의 메일 전송 권한을 어떻게 제한했고, 도입 후 어떤 변화가 있었는지 확인하는 거예요.')+paragraph(adapt('두 사례에서 공통으로 사용한 방법을 찾아보세요.','기관이 직접 공개한 사례라면 사용자 입장에서 어떤 보호를 받는지 알 수 있어요.','운영 기간, 적용 범위와 통제 전후의 지표를 같은 양식으로 비교하세요.'));return paragraph('지금 확인한 내용부터 짚어볼게요. '+intro)+action;
    case 'symbol':return paragraph(adapt('△ 10은 적어도 10건을 찾았다는 뜻이에요.','△는 실제 건수가 표시된 수보다 많을 수 있다는 표시입니다.','△는 채용공고 본문 일부만 보존된 구간의 관측 하한입니다.'))+paragraph('○는 0건, ×는 수집 자료가 없는 달입니다.');
    default:return paragraph(adapt('이 질문에 맞는 자료를 찾지 못했어요. “어떤 전공과 관련 있어?”처럼 물어보세요.','자료에서 바로 확인하기 어렵습니다. “생활에서 어디에 쓰여?”처럼 물어보세요.','현재 자료로 답하기 어렵습니다. 공개 요건, 출처별 관측 변화 또는 후속 조사 항목을 선택하세요.'));

  }
}
