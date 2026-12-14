// 목업 graphPage의 PST 문서 치환 (개정판1 원문 그대로). 후보 요약 노드 4개를 붙이고,
// 상단 컨트롤(전체 보기·후보 중심·원본 연결)과 항목 찾기 대화상자, 후보 이동 애니메이션을 더한다.
// 문서는 처음 한 번만 만들고, 후보를 바꿀 때는 iframe 안의 goToTopic()을 부른다.
const NODE_PARAM = "(Number(new URLSearchParams(location.search).get('node') ?? -1))";
export function flightDoc(raw: string, labels: string[]): string {
  const extra = JSON.stringify([[labels[0], "TECHNOLOGY"], [labels[1], "PROBLEM"], [labels[2], "SOLUTION"], [labels[3], "PURPOSE"]]).replace(/</g, "\\u003c");
  let doc = raw.replace(NODE_PARAM, "__OPEN_PST_INDEX__");
 doc=doc.replace('for(const r of hot){','for(const r of hot){if(r.demo)continue;')
 .replace('const cat=',()=>`const start=n.length;n.push(...${extra});const cat=`)
 .replace('const adj=n.map',`['문제에 대응','해결책 구현','목적 지원'].forEach((t,i)=>edges.push({a:start,b:start+i+1,t,demo:true}));const adj=n.map`)
 .replace("if(r.demo)return true;","")
 .replace("function relevant(r){const m=$('mode').value;", "function relevant(r){if(r.demo)return hasSummary&&chosen>=start;const m=$('mode').disabled?'both':$('mode').value;")
 .replace('records.map(r=>r.co?', "records.map(r=>r.demo?r.t:r.co?")
 .replace("ids[i]+' · '+type", "(i>=start?'':ids[i]+' · ')+type")
 .replace('if(wide&&tall)',"if(chosen===start&&wide&&H>365){slots=[[-1,0],[1,0],[0,1]]}else if(wide&&tall)")
 .replace('card.x=a*dx;card.y=b*', 'card.x=a*dx;card.y=b*')
 .replace('center.x=0;center.y=0;', 'center.x=0;center.y=0;')
 .replace('const all=[center,...visible];',`if(chosen===start&&wide&&H>365){center.y=0;visible[0].y=0;visible[1].y=0;visible[2].y=124;}const all=[center,...visible];`)
 .replace('const [x,y]=card, len=', 'const x=card.x-center.x,y=card.y-center.y,len=')
 .replace('x1:x*t+ox,y1:y*t+oy,x2:x*(1-u)+ox,y2:y*(1-u)+oy','x1:center.x+x*t+ox,y1:center.y+y*t+oy,x2:center.x+x*(1-u)+ox,y2:center.y+y*(1-u)+oy')
 .replace("chosen=i;page=0;spread=1;", "chosen=i;page=0;spread=1;syncToolbar(i);")
 .replace('722개 항목　·　방향 관계 382건　·　공동 출현 699쌍','원본 722개 항목')
 .replace("ids[i]+' · '+name", "(i>=start?'요약':ids[i])+' · '+name");
 doc=doc.replace('function positionFan(W,H){','function positionFan(W,H){if(flight?.travel){layer.style.opacity="0";return;}')
 .replace('flight={from:previous','if(travel){layer.style.opacity="0";layer.replaceChildren();$("pages").hidden=true}flight={from:previous')
 .replace('let yaw=.6,pitch=-.32','let yaw=1.14,pitch=-.22')
 .replace('let targetYaw=yaw,targetPitch=pitch','let targetYaw=1.14,targetPitch=-.22')
 .replace('function select(i,animate=true){','function select(i,animate=true,travel=false){')
 .replace('animate&&previous!==i','animate&&(travel||previous!==i)')
 .replace('duration:620+200*Math.min(Math.PI,Math.hypot(turn,tilt))','travel,duration:travel?1450+130*Math.abs(turn):620+200*Math.min(Math.PI,Math.hypot(turn,tilt))')
 .replace('const turn=Math.atan2','if(travel)endZoom=i<0?1:1.95;const turn=Math.atan2')
 .replace('yaw=f.yaw+f.turn*k;pitch=f.pitch+f.tilt*k;zoom=f.zoom*Math.pow(f.endZoom/f.zoom,k);',`
 if(f.travel){
 const rot=smooth(Math.min(1,Math.max(0,(t-.08)/.79)));
 yaw=f.yaw+f.turn*rot;pitch=f.pitch+f.tilt*rot-.12*Math.sin(rot*Math.PI);
 const away=smooth(Math.min(1,t/.33)),toward=smooth(Math.max(0,(t-.48)/.52));
 zoom=f.zoom*(1-away)+.94*away+(f.endZoom-.94)*toward;
 }else{yaw=f.yaw+f.turn*k;pitch=f.pitch+f.tilt*k;zoom=f.zoom*Math.pow(f.endZoom/f.zoom,k)}`)
 .replace('const focusNode=chosen>=0?chosen:hovered','const focusNode=flight?.travel?-1:chosen>=0?chosen:hovered')
 .replace('g.restore();g.globalAlpha=1;positionFan(W,H)',`
 if(flight?.travel&&chosen>=0){
 const [x,y]=points[chosen],t=Math.min(1,(performance.now()-flight.start)/flight.duration);
 g.save();g.globalAlpha=Math.min(1,t*6);g.strokeStyle='#1f356a';g.fillStyle='#ffffff';g.lineWidth=2.4;
 g.beginPath();g.arc(x,y,15+4*Math.sin(t*12),0,Math.PI*2);g.stroke();
 g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.fill();g.stroke();
 g.font='bold 13px "Malgun Gothic",sans-serif';g.textBaseline='middle';g.textAlign='center';
 const title=n[chosen][0],width=g.measureText(title).width+24,xx=Math.max(width/2+6,Math.min(W-width/2-6,x)),yy=y<65?y+37:y-36;
 g.fillStyle='#17274e';rrect(xx-width/2,yy-14,width,28,8);g.fill();g.fillStyle='#fff';g.fillText(title,xx,yy);g.restore();
 }
 g.restore();g.globalAlpha=1;positionFan(W,H)`)
 .replace('for(const i of order){','for(const i of order){if(i>=start&&!hasSummary)continue;')
 .replace('for(const i of n.keys()){','for(const i of n.keys()){if(i>=start&&!hasSummary)continue;')
 .replace('if(r.demo)return true','if(r.demo)return hasSummary')
 .replace('populatePicker();select(__OPEN_PST_INDEX__,false);',`
 let hasSummary=false,remember='both';
const finder=$('finder'),finderBtn=$('findNode'),queryBox=$('nodeQuery'),itemsBox=$('nodeItems');
const categories={ALL:'전체',PROBLEM:'문제',PURPOSE:'목적',SOLUTION:'해결책',TECHNOLOGY:'기술'};
const koSort=new Intl.Collator('ko',{numeric:true});
const cleanTerm=s=>s.normalize('NFKC').toLowerCase().replace(/\\s+/g,'');
let kind='ALL',matches=[],cursor=0;
function currentNode(i){
 const val=i<0?'전체 항목 · '+start+'개':(i>=start?'후보':'')+(i>=start?' · ':'')+n[i][0];
 $('findValue').textContent=val;finderBtn.title=val;
}
function highlight(k){
 const list=itemsBox.children;if(!matches.length)return;
 list[cursor]?.classList.remove('active');
 cursor=Math.min(matches.length-1,Math.max(0,k));
 const row=list[cursor];row.classList.add('active');
 queryBox.setAttribute('aria-activedescendant',row.id);
 row.scrollIntoView({block:'nearest'});
}
function chooseNode(i){
 if(i==null)return;
 finder.close();finderBtn.focus({preventScroll:true});
 select(i,true,true);
}
function listNodes(){
 const q=cleanTerm(queryBox.value);
 const pool=n.map(([title,type],i)=>({i,title,type,key:cleanTerm(title),degree:adj[i].length})).filter(x=>(x.i<start||hasSummary)&&(!q||x.key.includes(q)||cleanTerm(ids[x.i]).includes(q)));
 for(const b of $('nodeKinds').children){
  const k=b.dataset.k;
  b.setAttribute('aria-pressed',String(k===kind));
  b.lastChild.textContent=k==='ALL'?pool.length:pool.filter(x=>x.type===k).length;
 }
 const rows=pool.filter(x=>kind==='ALL'||x.type===kind).sort((a,b)=>
 (q?Number(b.key.startsWith(q))-Number(a.key.startsWith(q)):0)||
 Number(b.i>=start)-Number(a.i>=start)||
 ($('nodeOrder').value==='links'?b.degree-a.degree:0)||koSort.compare(a.title,b.title));
 matches=rows.map(x=>x.i);cursor=0;
 const frag=document.createDocumentFragment();
 for(const {i,title,type,degree} of rows){
  const el=document.createElement('div');el.id='item-'+i;el.dataset.idx=i;el.dataset.type=type;el.setAttribute('role','option');el.setAttribute('aria-selected',String(chosen===i));
  const badge=document.createElement('span'),name=document.createElement('span'),id=document.createElement('span');
  badge.textContent=categories[type];name.textContent=title;id.textContent=i>=start?'후보':ids[i];el.title=title+' · 연결 '+degree+'건';
  el.append(badge,name,id);frag.append(el);
 }
 itemsBox.replaceChildren(frag);itemsBox.scrollTop=0;queryBox.removeAttribute('aria-activedescendant');
 $('noNodes').hidden=!!rows.length;
 if(rows.length)highlight(q?0:Math.max(0,matches.indexOf(chosen)));
}
for(const [k,name] of Object.entries(categories)){
 const b=document.createElement('button');b.dataset.k=k;b.append(name,document.createElement('span'));
 b.onclick=()=>{kind=k;listNodes();queryBox.focus({preventScroll:true})};$('nodeKinds').append(b);
}
finderBtn.onclick=()=>{queryBox.value='';kind='ALL';finder.showModal();listNodes();queryBox.focus({preventScroll:true})};
$('exitNodes').onclick=()=>finder.close();
finder.onclick=e=>{if(e.target===finder)finder.close()};
queryBox.oninput=listNodes;$('nodeOrder').onchange=listNodes;
itemsBox.onclick=e=>{const row=e.target.closest('[data-idx]');if(row)chooseNode(+row.dataset.idx)};
queryBox.onkeydown=e=>{
 if(e.isComposing)return;
 if(e.key==='Enter'){e.preventDefault();chooseNode(matches[cursor]);return}
 if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();highlight(cursor+(e.key==='ArrowDown'?1:-1))}
};

 function syncToolbar(i){
 currentNode(i);
  const mode=$('mode'),candidate=i>=start;
  if(!mode.disabled)remember=mode.value;
  mode.disabled=candidate;
  mode.value=candidate?'topic':remember;
  mode.title=candidate?'원본 항목 또는 전체 보기에서 연결 유형을 바꿀 수 있음':'표시할 연결 유형 선택';
  $('spinBtn').disabled=i>=0;
  $('spinBtn').title=i>=0?'전체 보기에서 자동 회전 가능':'자동 회전 켜기·끄기';
  $('spinBtn').setAttribute('aria-pressed',String(i<0&&spin));
  window.frameElement.onFocusNode(i,start);
 }
 window.focusPst=id=>{
  const i=id==='center'?start:id;
  if(i>=0&&i<start){remember='both';$('mode').value='both'}
  select(i,true,true);
 };
 $('resetView').onclick=()=>select(chosen,true,true);

 populatePicker();
 window.goToTopic=({index,idx,root,labels})=>{
 hasSummary=index>=0;
 const picker=$('pick');
 picker.options[0].text='전체 항목 · '+start+'개';
 
 for(let j=0;j<4;j++){
 const option=picker.options[start+1+j];
 option.hidden=!hasSummary;option.disabled=!hasSummary;
 if(hasSummary){n[start+j][0]=labels[j];option.text='후보 · '+labels[j]}
 }
 if(hasSummary){
 const angle=index*2.39996323+.43,h=.65*Math.sin(1.71*index+.1),r=Math.sqrt(1-h*h)*R0*.78;
 const pos=root>=0?P[root]:{x:r*Math.sin(angle),y:h*R0*.78,z:r*Math.cos(angle)};
 for(let j=0;j<4;j++)P[start+j]={x:pos.x+(j===1?32:j===2?-32:0),y:pos.y+(j===3?34:0),z:pos.z};
 }
 remember='both';$('mode').value='both';
 select(hasSummary?(idx??start):-1,hasSummary||chosen>=0,true);
 };
 window.goToTopic(window.frameElement.pending);
 `);
 doc=doc.replace(/<header>[\s\S]*?<\/header>/,`<header><nav aria-label="네트워크 탐색">
 <label>항목 선택<button id="findNode" aria-haspopup="dialog" aria-controls="finder"><span id="findValue">전체 항목</span></button><select id="pick" aria-label="네트워크 항목" hidden></select></label>
 <label>연결 유형<select id="mode" aria-label="연결 유형"><option value="both">모든 연결</option><option value="edge">방향 관계</option><option value="explicit">명시 관계</option><option value="inferred">추론 관계</option><option value="co">공동 출현</option><option value="topic" hidden disabled>후보 관계</option></select></label>
 <button id="resetView" title="현재 항목의 기본 각도와 배율로 복원">↺ 시점 초기화</button></nav></header>`)
 .replace("$('all').onclick=()=>select(-1);","")
 .replace("if($('pick').value!=='')select(+$('pick').value)","select($('pick').value===''?-1:+$('pick').value)")
 .replace('>회전</button>','>자동 회전</button>')
 .replace('</head>','</head>')
 .replace('<main>',`<style>
 main>header{display:block;padding:13px 15px;background:#f8fafc}main>header nav{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) auto;gap:18px;width:100%;align-items:center}
 header label{display:flex;gap:10px;align-items:center;color:#48596f;font-size:13px;white-space:nowrap;font-weight:600;min-width:0}
 main header nav select,main header nav #pick,main header nav #mode{flex:1;min-width:0;width:100%;max-width:none;height:35px;font-size:13px;padding:0 26px 0 10px;text-overflow:ellipsis;color:#172f4a;font-weight:500}
 main header nav button{height:35px;font-weight:600;font-size:13px;padding:0 12px}
 main header nav #mode:disabled,.tools button:disabled{opacity:1;background:#edf1f6;color:#758397;border-color:#dae1e9;cursor:not-allowed}
 @media(max-width:680px){main>header{padding:9px}main>header nav{gap:8px;grid-template-columns:minmax(0,1fr) auto}header label:first-child{grid-column:1/-1}header label{font-size:12px;gap:6px}main header nav button{padding:0 8px;font-size:12px}main header nav #mode,main header nav #pick{font-size:12px;padding-left:6px}}
 
.fanBox>rect{fill-opacity:1!important;filter:drop-shadow(0 6px 12px #2a328222)!important}
#focusBox{border-radius:18px!important}
@media(max-width:600px){main{min-height:0!important}body.fanOn header,body.fanOn .key{display:none!important}.tools{top:auto!important;bottom:10px!important;left:10px!important;right:auto!important}.tools button{min-width:28px!important;padding:0 8px!important}#pages{left:auto!important;right:64px!important;transform:none!important}}
main header nav button.on,main header nav button[aria-pressed=true],#nodeKinds button[aria-pressed=true],.tools button.on,#autoRot.on,button.on{background:#5a64bb!important;color:#fff!important;border-color:#5a64bb!important}
</style><main>`);
 doc=doc.replace('</main>',()=>`</main><dialog id="finder" aria-labelledby="nodeHeading"><div class="finderInner">
<div class="findHeading"><b id="nodeHeading">네트워크 항목 찾기</b><button id="exitNodes" aria-label="닫기">×</button></div>
<div class="findLine"><input id="nodeQuery" type="search" role="combobox" aria-expanded="true" aria-controls="nodeItems" aria-label="항목명 또는 번호 검색" placeholder="항목명 또는 번호 검색" autocomplete="off" autofocus><select id="nodeOrder" aria-label="항목 정렬"><option value="links">연결 많은 순</option><option value="name">가나다순</option></select></div>
<div id="nodeKinds" role="group" aria-label="항목 유형"></div>
<div id="nodeItems" role="listbox" aria-label="검색 결과"></div><p id="noNodes" hidden>일치 항목 없음. 검색어·유형 변경 필요</p>
<div class="findFooter">↑ ↓ 이동　 Enter 선택　 Esc 닫기</div>
</div></dialog>
`).replace('</style>',()=>`main header nav #pick{display:none}
main header nav #findNode{flex:1;min-width:0;display:flex;gap:10px;align-items:center;justify-content:space-between;font-weight:500;background:white;text-align:left}
#findValue{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#findNode:after{content:'';width:6px;height:6px;border:solid #6b7d90;border-width:0 1.5px 1.5px 0;transform:rotate(45deg);flex:none;margin-top:-4px}
#finder{width:min(630px,calc(100% - 20px));height:min(560px,calc(100dvh - 24px));max-height:none;max-width:none;padding:0;background:white;border:1px solid #d4dee9;border-radius:16px;color:#192944;box-shadow:0 16px 48px #15264126;overflow:hidden}
#finder::backdrop{background:#13294745}
.finderInner{display:flex;flex-direction:column;height:100%;padding:15px 19px 0;gap:11px;font-size:13px}
.findHeading,.findLine,#nodeKinds{display:flex;align-items:center;gap:8px}
.findHeading{justify-content:space-between;font-size:17px}
#exitNodes{font-size:22px;padding:0;width:29px;height:29px;line-height:1;border:none;color:#526681;background:#f1f5f8}
#finder .findLine>*{height:37px;border:1px solid #d5deea;border-radius:8px;font:inherit}
#finder #nodeQuery{flex:1;min-width:0;padding:0 11px}
#finder #nodeQuery:focus{border-color:#203870;outline:2px solid #12767315}
#finder #nodeOrder{width:126px;flex:none}
#nodeKinds{gap:6px;flex-wrap:wrap}
#nodeKinds button{border:0;border-radius:8px;background:#f0f4f8;padding:6px 11px;font-size:13px;font-weight:600;color:#41536c}
#nodeKinds button span{font-size:11px;font-weight:500;margin-left:6px;opacity:.85}
#nodeKinds button[aria-pressed=true]{color:white;background:#1b2f5e}
#nodeItems{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;border-top:1px solid #dce4ed;scrollbar-width:thin;scrollbar-color:#c8d5df transparent}
#nodeItems:empty{display:none}
#nodeItems>div{cursor:pointer;display:grid;align-items:center;grid-template-columns:56px 1fr 48px;gap:12px;min-height:48px;padding:10px 9px;border-bottom:1px solid #e8eef4;word-break:keep-all;overflow-wrap:anywhere;line-height:1.55}
#nodeItems>div:hover,#nodeItems>div.active{background:#eff2f8}
#nodeItems>div.active{box-shadow:inset 3px 0 #233d79}
#nodeItems>div[aria-selected=true] span:nth-child(2){color:#1b2e5c;font-weight:700}
#nodeItems>div[aria-selected=true] span:nth-child(2):before{content:'✓  '}
#nodeItems span:last-child{font-size:11px;color:#64758c;text-align:right;font-variant-numeric:tabular-nums}
#nodeItems span:first-child{font-size:11px;font-weight:700;border-radius:6px;text-align:center;padding:4px 0;color:#192c57;background:#dce3f4}
#nodeItems [data-type=PROBLEM] span:first-child{color:#ab422c;background:#fce9e4}
#nodeItems [data-type=PURPOSE] span:first-child{color:#8d5c17;background:#fff2da}
#nodeItems [data-type=SOLUTION] span:first-child{color:#2355a3;background:#e6efff}
.findFooter{font-size:11px;color:#687991;padding:8px 0 10px;border-top:1px solid #e6ebf2}
#noNodes{flex:1;text-align:center;color:#64758c;padding:24px 0}
@media(max-width:510px){.finderInner{padding:12px 10px 0;gap:8px}#nodeKinds{gap:4px}#nodeKinds button{font-size:12px;padding:7px 6px;flex:1;white-space:nowrap}#nodeKinds button span,.findFooter{display:none}#nodeItems>div{grid-template-columns:45px 1fr 34px;gap:6px;padding:9px 5px;font-size:12px}#finder #nodeOrder{width:104px;font-size:12px}.findHeading{font-size:15px}}
</style>`);
  return doc;
}
