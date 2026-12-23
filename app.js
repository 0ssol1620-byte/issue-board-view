"use strict";
/* 고객 이슈 보드 */
const STATUS = ["접수됨","검토중","논의필요","개발중","개발대기","보류","완료"];
const PRIO = ["상","중","하"];
const KIND = ["버그","고객환경","검토사항","개선요청","기능추가"];
const BALL = ["우리 회신","개발","고객 대기"];
const BALL_TITLE = {"우리 회신":"우리가 답할 차례","개발":"개발 결과를 기다림","고객 대기":"고객 답을 기다림"};
const BALL_COLOR = {"우리 회신":"var(--crit)","개발":"var(--dev)","고객 대기":"var(--idle)"};
const SYM = ["전원·멈춤","볼 인식","측정값","연결·통신","설치·업데이트","기능 요청","기타"];
const uniq = a => [...new Set(a.filter(Boolean))];
const prodsOf = i => (i.prod||"").split(/,\s*/).filter(Boolean);
let PRODUCTS = [];
let CONC = [];
const ROLES = ["영업","개발","그룹장"];
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iso = d => new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const today = () => state.today || iso(new Date());
const days = (a,b) => Math.round((Date.parse(b)-Date.parse(a))/864e5);

const isOpen = i => !!i.status && i.status !== "완료";
const stLabel = i => i.status || "분류 필요";
const age = i => i.date ? Math.max(0, days(i.date, i.done || today())) : null;

/* 담당 차례와 증상은 아직 입력된 값이 없어 문구로 추정한다. 직접 고르면 그 값이 우선이다 */
function guessBall(i){
  const n = i.next || "";
  if(/회신 대기|답변 대기|전달 예정|고객 확인 후/.test(n)) return "고객 대기";
  if(/회신|안내|연락|확인 요청|고객에게/.test(n)) return "우리 회신";
  if(/개발/.test(i.status)) return "개발";
  return /분석|점검|수정|재현/.test(n) ? "개발" : "우리 회신";
}
function guessSym(i){
  const t = i.title || "";
  if(/기능추가|개선요청/.test(i.kind)) return "기능 요청";
  if(/전원|재부팅|멈춤|부팅|LED|꺼짐|freez/i.test(t)) return "전원·멈춤";
  if(/스핀|비거리|캐리|발사각|구질|페이드|슬라이스|볼\s?스피드|측정|어택|attack|퍼팅|거리|각도/i.test(t)) return "측정값";
  if(/인식|ready|레디|샷 안|반응|샷 이미지|샷 후|오인/i.test(t)) return "볼 인식";
  if(/연결|끊김|disconnect|reconnect|검색|통신|와이파이|wi-?fi|네트워크/i.test(t)) return "연결·통신";
  if(/설치|업데이트|펌웨어|FW|캘리|세팅|셋업|라이선스|다운로드|install/i.test(t)) return "설치·업데이트";
  return "기타";
}
const ball = i => i.ball || guessBall(i);
const sym = i => i.sym || guessSym(i);
const urgency = (a,b) => ((PRIO.indexOf(a.prio)+4)%4) - ((PRIO.indexOf(b.prio)+4)%4) || String(a.date||"9").localeCompare(String(b.date||"9"));
const recent = (d, n=7) => !!d && days(d, today()) < n && days(d, today()) >= 0;

/* 부품 */
const AGE_REF = 14, FIELD_MAX = 60;
const count = (list, get) => { const m=new Map(); list.forEach(i => uniq([].concat(get(i))).forEach(k => m.set(k,(m.get(k)||0)+1))); return [...m].sort((a,b)=>b[1]-a[1]); };
const hiMark = i => i.prio==="상" && i.status!=="완료" ? '<span class="hi-mark">상</span>' : "";
function card(i, drag){
  const a = age(i), open = i.status !== "완료";
  return `<button class="card" data-id="${esc(i.id)}" ${drag?'draggable="true"':""}>
    <span class="meta"><b>${hiMark(i)}${esc(i.cust)}</b><span class="num ${open&&a>=AGE_REF?"old":""}">${!open?esc((i.done||"").slice(5)):a===null?"":a+"일"}</span></span>
    <span class="what">${esc(i.title)}</span>${i.owner?`<span class="who-line">${esc(i.owner)}</span>`:""}</button>`;
}
/* 처리 중 이슈 표. groups: [제목, 이슈들] */
function issueTable(groups, {cust=true}={}){
  const cols = cust ? 6 : 5;
  return `<table class="issues"><thead><tr><th class="c-prio"></th>${cust?'<th class="c-cust">고객</th>':""}<th>증상과 다음 조치</th><th class="c-prod">제품</th><th class="c-st">상태</th><th class="c-age">접수 후</th></tr></thead>
  ${groups.map(([name,l])=>`<tbody>${name?`<tr class="group"><td colspan="${cols}">${esc(name)}<span>${l.length}건</span></td></tr>`:""}
    ${l.map(i=>`<tr data-id="${esc(i.id)}" tabindex="0"><td class="c-prio">${i.prio==="상"?"상":""}</td>${cust?`<td class="c-cust">${esc(i.cust)}</td>`:""}
      <td class="c-main"><div class="what">${esc(i.title)}</div>${i.next?`<div class="next">${esc(i.next)}</div>`:""}</td>
      <td class="c-prod">${esc(i.prod)}</td><td class="c-st">${esc(stLabel(i))}${i.owner?`<div class="next">${esc(i.owner)}</div>`:""}</td>
      <td class="c-age"><span class="num ${age(i)>=AGE_REF?"old":""}">${age(i)===null?"":age(i)+"일"}</span>${quiet(i)?`<div class="stale" title="대응 기록의 마지막 날짜 ${lastRecord(i)}">${quiet(i)}일째 기록 없음</div>`:""}</td></tr>`).join("")}</tbody>`).join("")}</table>`;
}

/* 레인지 판: 처리 중 이슈 하나가 공 하나. 오래될수록 멀리 떨어진다 */
function textWidth(s){
  const c = textWidth.ctx ||= document.createElement("canvas").getContext("2d");
  c.font = '13px "Noto Sans KR","Malgun Gothic",sans-serif';
  return c.measureText(s).width;
}
let landed = false;
function rangeField(open, width){
  const narrow = width < 700, pad = narrow ? 14 : 24, side = narrow ? 0 : 190;
  const W = width - pad*2 - side - 12, X = d => Math.min(d, FIELD_MAX)/FIELD_MAX*W;
  const own = {"영업":"우리 회신","개발":"개발"}[state.me.role];
  const lanes = [...BALL].sort((a,b) => (b===own) - (a===own));
  let n = 0;
  const body = lanes.map(name => {
    const list = open.filter(i=>ball(i)===name).sort((a,b)=>(age(a)||0)-(age(b)||0));
    const rows = [];
    const shots = list.map(i => {
      const a = age(i) || 0, x = X(a);
      const label = narrow ? "" : i.cust.length > 16 ? i.cust.slice(0,15)+"…" : i.cust;
      const w = narrow ? 12 : Math.ceil(textWidth(label)) + (i.prio==="상" ? 36 : 20);
      const flip = x + w - 6 > W + 6;
      const left = flip ? x - w + 6 : x - 6;
      let r = rows.findIndex(end => left > end + (narrow ? 0 : 10));
      if(r < 0) r = rows.length;
      rows[r] = left + w;
      const tip = `${i.cust}: ${i.title} (접수 ${a}일째${i.prio==="상"?", 우선순위 상":""})`;
      return `<button class="shot${i.prio==="상"?" hot":""}${flip?" flip":""}" data-id="${esc(i.id)}" style="left:${left}px;top:${r*26}px;width:${w}px;--n:${n++}" title="${esc(tip)}" aria-label="${esc(tip)}"><i></i>${label?`<span>${i.prio==="상"?"<b>상</b> ":""}${esc(label)}</span>`:""}</button>`;
    }).join("");
    return `<div class="lane${name===own?" own":""}${lane===name?" on":""}">
      <button class="lane-name" data-lane="${esc(name)}" aria-pressed="${lane===name}">${BALL_TITLE[name]}<span class="num">${list.length}</span></button>
      <div class="plot" style="height:${Math.max(1,rows.length)*26}px">${shots || '<span class="none">없음</span>'}</div></div>`;
  }).join("");
  const marks = [0,7,AGE_REF,30,45,FIELD_MAX];
  const name = d => d===0 ? "접수" : d===AGE_REF ? "2주" : d===FIELD_MAX ? "60일 이상" : d+"일";
  const cls = landed ? "" : " land"; landed = true;
  return `<section class="field${cls}" aria-label="처리 중 이슈를 접수 후 지난 날에 따라 놓은 판" style="--side:${side}px;--pad:${pad}px">
    <div class="marks">${marks.map(d=>`<i class="${d===AGE_REF?"ref":""}" style="left:${X(d)}px"></i>`).join("")}</div>
    ${body}
    <div class="scale">${marks.filter(d=>!narrow || ![7,45].includes(d)).map(d=>`<span class="${d===0?"first":d===FIELD_MAX?"last":""}" style="left:${X(d)}px">${name(d)}</span>`).join("")}</div>
  </section>`;
}
const historyTable = (l, {cust=false}={}) => `<div class="scroll"><table><thead><tr><th>접수일</th>${cust?"<th>고객</th>":""}<th>증상</th><th>제품</th><th>상태</th><th>결론</th><th>완료일</th></tr></thead><tbody>${l.map(i=>
  `<tr data-id="${esc(i.id)}" tabindex="0"><td class="num">${esc(i.date||"")}</td>${cust?`<td>${esc(i.cust)}</td>`:""}<td>${hiMark(i)}${esc(i.title)}</td><td class="c-prod">${esc(i.prod)}</td><td class="c-st">${esc(stLabel(i))}</td><td class="c-st">${esc(i.conc)}</td><td class="num">${esc(i.done||"")}</td></tr>`).join("") || '<tr><td colspan="7">해당 이슈가 없습니다.</td></tr>'}</tbody></table></div>`;
const row = i => `<tr data-id="${esc(i.id)}" tabindex="0"><td class="num">${esc(i.date||"")}</td><td>${esc(i.title)}</td><td class="c-st">${esc(stLabel(i))}</td></tr>`;
const tabs = (attr, items, cur, label) => `<div class="tabs" role="group" aria-label="${label}">${items.map(([k,n])=>`<button data-${attr}="${esc(k)}" aria-pressed="${cur===k}">${esc(n)}</button>`).join("")}</div>`;
const head = (title, text="", action="") => `<div class="headline"><div><h1>${title}</h1>${text?`<p>${text}</p>`:""}</div>${action}</div>`;

function renderHome(items){
  const real = items.filter(i=>i.status), allOpen = real.filter(isOpen);
  const open = allOpen.filter(match).filter(i=>!mine || i.owner===state.me.name).sort(urgency);
  const own = {"영업":"우리 회신","개발":"개발"}[state.me.role];
  const by = {
    ball: () => [...BALL].sort((a,b)=>(b===own)-(a===own)).map(b=>[BALL_TITLE[b], open.filter(i=>ball(i)===b)]),
    sym: () => SYM.map(x=>[x, open.filter(i=>sym(i)===x)]).sort((a,b)=>b[1].length-a[1].length),
    product: () => PRODUCTS.map(p=>[p, open.filter(i=>prodsOf(i)[0]===p)]).sort((a,b)=>b[1].length-a[1].length),
    prio: () => PRIO.map(p=>["우선순위 "+p, open.filter(i=>i.prio===p)]).concat([["우선순위 미정", open.filter(i=>!PRIO.includes(i.prio))]]),
  };
  const key = by[prefs.group] ? prefs.group : ROLE_GROUP[state.me.role] || "ball";
  const groups = (lane ? [[BALL_TITLE[lane], open.filter(i=>ball(i)===lane)]] : by[key]()).filter(g=>g[1].length);
  $("#view").innerHTML = head(`처리 중 ${allOpen.length}건`, "", '<button class="btn" data-report>주간 보고 만들기</button>')
    + rangeField(open, $("#view").clientWidth - (innerWidth > 860 ? 64 : 32))
    + `<div class="tools">${lane
        ? `<b>${BALL_TITLE[lane]}만 보는 중</b><button class="link" data-lane="${esc(lane)}">전체 보기</button>`
        : tabs("group",[["ball","누구 차례"],["sym","증상"],["product","제품"],["prio","우선순위"]],key,"묶는 기준")}<label class="check"><input type="checkbox" id="mine" ${mine?"checked":""}>내 담당만</label></div>`
    + (groups.length ? issueTable(groups) : '<p class="empty">조건에 맞는 처리 중 이슈가 없습니다.</p>')
    + `<h2>월별 접수와 완료<span class="legend" style="display:inline-flex"><span><i style="background:var(--s1)"></i>접수</span><span><i style="background:var(--s2)"></i>완료</span></span></h2><div id="monthly"></div>`;
  monthly($("#monthly"), real);
}

function monthly(el, items){
  const now = today(), months = [];
  for(let n=11;n>=0;n--){ const d=new Date(Date.UTC(+now.slice(0,4), +now.slice(5,7)-1-n, 1)); months.push(d.toISOString().slice(0,7)); }
  const data = months.map(m => ({m, a:items.filter(i=>(i.date||"").startsWith(m)).length, b:items.filter(i=>(i.done||"").startsWith(m)).length}));
  const W=Math.max(320,el.clientWidth||600),H=200,L=30,B=22,T=16, max=Math.max(5,...data.flatMap(d=>[d.a,d.b])), top=Math.ceil(max/10)*10;
  const y=v=>T+(H-T-B)*(1-v/top), step=(W-L)/12, bw=Math.min(16,step/2-3);
  const col=(x,v,c)=>{ if(!v) return ""; const h=y(0)-y(v), r=Math.min(4,h); return `<path fill="var(${c})" d="M${x},${y(0)}v${-(h-r)}q0,${-r} ${r},${-r}h${bw-2*r}q${r},0 ${r},${r}v${h-r}z"/>`; };
  el.innerHTML = `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 12개월 접수와 완료 건수">
    ${[0,.5,1].map(f=>`<line x1="${L}" x2="${W}" y1="${y(top*f)}" y2="${y(top*f)}" stroke="var(--grid)"/><text x="${L-6}" y="${y(top*f)+4}" text-anchor="end">${top*f}</text>`).join("")}
    ${data.map((d,k)=>{ const c=L+step*k+step/2; return col(c-bw-1,d.a,"--s1")+col(c+1,d.b,"--s2")+`<text x="${c}" y="${H-6}" text-anchor="middle">${+d.m.slice(5)}월</text><rect data-k="${k}" x="${L+step*k}" y="${T}" width="${step}" height="${H-T-B}" fill="transparent"/>`; }).join("")}
  </svg><div class="tip"></div></div>
  <details><summary>표로 보기</summary><div class="scroll"><table><thead><tr><th>월</th>${data.map(d=>`<th>${+d.m.slice(5)}월</th>`).join("")}</tr></thead><tbody><tr><td>접수</td>${data.map(d=>`<td class="num">${d.a}</td>`).join("")}</tr><tr><td>완료</td>${data.map(d=>`<td class="num">${d.b}</td>`).join("")}</tr></tbody></table></div></details>`;
  const tip=el.querySelector(".tip"), svg=el.querySelector("svg");
  svg.addEventListener("mousemove", e => { const k=e.target.dataset.k; if(k===undefined){tip.style.display="none";return;}
    const d=data[k], s=svg.getBoundingClientRect().width/W, x=(L+step*k+step/2)*s;
    tip.textContent=`${d.m} · 접수 ${d.a} · 완료 ${d.b}`; tip.style.display="block";
    tip.style.left=Math.min(Math.max(x,80), W*s-80)+"px"; tip.style.top=y(Math.max(d.a,d.b))*s-6+"px"; });
  svg.addEventListener("mouseleave", () => tip.style.display="none");
}

function renderBoard(items){
  const list = items.filter(match);
  const cols = (list.some(i=>!i.status)?["분류 필요"]:[]).concat(STATUS.filter(x=>!["논의필요","개발대기","보류"].includes(x) || list.some(i=>i.status===x)));
  $("#view").innerHTML = head("보드") + `<div class="board">${cols.map(x => {
    let c = list.filter(i => stLabel(i)===x); const total = c.length;
    c = x==="완료" ? c.sort((a,b)=>String(b.done).localeCompare(String(a.done))).slice(0,8) : c.sort(urgency);
    return `<div class="col" data-s="${esc(x)}"><h3>${esc(x)}<span>${total}</span></h3>${c.map(i=>card(i,true)).join("")}
      ${x==="완료" && total>8 ? `<p><button class="link" data-golist='{"status":"완료"}'>나머지 ${total-8}건 보기</button></p>`:""}</div>`;
  }).join("")}</div>`;
}

function renderProducts(items){
  const real = items.filter(i=>i.status);
  if(!sub){
    const rows = PRODUCTS.map(p=>{ const l=real.filter(i=>prodsOf(i).includes(p)); return {p, l, o:l.filter(isOpen)}; }).filter(r=>r.l.length).sort((a,b)=>b.o.length-a.o.length||b.l.length-a.l.length);
    const cols = SYM.filter(x=>rows.some(r=>r.o.some(i=>sym(i)===x)));
    const max = Math.max(1, ...rows.flatMap(r=>cols.map(x=>r.o.filter(i=>sym(i)===x).length)));
    $("#view").innerHTML = head("제품별 처리 중")
      + `<div class="scroll"><table class="matrix"><thead><tr><th>제품</th>${cols.map(x=>`<th>${x}</th>`).join("")}<th>처리 중</th><th>누적</th></tr></thead><tbody>
      ${rows.map(r=>`<tr><td><button data-product="${esc(r.p)}">${esc(r.p)}</button></td>${cols.map(x=>{ const n=r.o.filter(i=>sym(i)===x).length;
        return n ? `<td><button class="heat${Math.ceil(n/max*3)}" data-cell='${esc(JSON.stringify({product:r.p, sym:x, status:"처리 중"}))}' aria-label="${esc(r.p)} ${x} ${n}건">${n}</button></td>` : "<td></td>"; }).join("")}<td class="total">${r.o.length}</td><td class="total quiet">${r.l.length}</td></tr>`).join("")}</tbody></table></div>`;
    return;
  }
  const l = real.filter(i=>prodsOf(i).includes(sub)).filter(match), o = l.filter(isOpen).sort(urgency);
  const groups = SYM.map(x=>[x, o.filter(i=>sym(i)===x)]).filter(g=>g[1].length).sort((a,b)=>b[1].length-a[1].length);
  const done = l.filter(i=>i.status==="완료").sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  $("#view").innerHTML = head(esc(sub))
    + (groups.length ? issueTable(groups) : '<p class="empty">처리 중인 이슈가 없습니다.</p>')
    + `<h2>완료한 이슈 ${done.length}건</h2>${historyTable(done.slice(0,15), {cust:true})}
      ${done.length>15?`<p><button class="link" data-golist='${esc(JSON.stringify({status:"완료",product:sub}))}'>나머지 ${done.length-15}건 보기</button></p>`:""}`;
}

function renderCustomers(items){
  if(!sub){
    const rows = uniq(items.map(i=>i.cust)).map(c => { const l=items.filter(i=>i.cust===c), o=l.filter(i=>i.status!=="완료"); return {c, l, o, last:l.map(i=>i.date).sort().pop()||""}; })
      .filter(t => (custTab==="open"?t.o.length : custTab==="repeat"?t.l.length>1 : true) && t.l.some(match))
      .sort((a,b)=>b.o.length-a.o.length || b.l.length-a.l.length || b.last.localeCompare(a.last));
    $("#view").innerHTML = head("고객")
      + `<div class="tools">${tabs("custtab",[["open","처리 중 있음"],["repeat","두 번 이상 접수"],["all","전체"]],custTab,"고객 범위")}<span class="end">${rows.length}곳</span></div>
      <table class="custs"><thead><tr><th>고객</th><th>처리 중, 접수 후 0~60일</th><th>누적</th><th>제품</th><th>마지막 접수</th></tr></thead><tbody>${rows.map(t=>
      `<tr data-go="${esc(t.c)}" data-cust="${esc(t.c)}" tabindex="0"><td><b>${esc(t.c)}</b> ${t.o.some(i=>i.prio==="상")?'<span class="hi-mark">상</span>':""}</td><td class="c-strip">${t.o.length?`<span class="strip">${t.o.map(i=>`<b class="${i.prio==="상"?"hot":""}" style="left:${Math.min(age(i)||0,FIELD_MAX)/FIELD_MAX*100}%" title="${esc(i.title)} (${age(i)||0}일)"></b>`).join("")}</span><span class="num">${t.o.length}건</span>`:""}</td><td class="num">${t.l.length}</td><td class="c-prod">${esc(count(t.l,prodsOf).map(r=>r[0]).join(", "))}</td><td class="num">${esc(t.last)}</td></tr>`).join("") || '<tr><td colspan="5">해당 고객이 없습니다.</td></tr>'}</tbody></table>`;
    return;
  }
  const l = items.filter(i=>i.cust===sub).sort((a,b)=>String(b.date).localeCompare(String(a.date))), o = l.filter(i=>i.status!=="완료").sort(urgency);
  const info = [["지역",uniq(l.map(i=>i.region))],["제품",count(l,prodsOf).map(r=>r[0])],["시리얼",uniq(l.flatMap(i=>(i.sn||"").split(/,\s*/)))]];
  $("#view").innerHTML = head(esc(sub))
    + `<dl class="facts">${info.map(([n,v])=>`<div><dt>${n}</dt><dd class="${n==="시리얼"?"sn":""}">${v.map(esc).join(", ")||"기록 없음"}</dd></div>`).join("")}</dl>
    ${o.length?`<h2>처리 중</h2>${issueTable([["",o]], {cust:false})}`:""}
    <h2>접수 이력</h2>${historyTable(l.filter(match))}`;
}

function renderList(items){
  const opts = (k,label,values) => `<select data-filter="${k}" id="f-${k}" aria-label="${label}"><option value="">${label} 전체</option>${values.map(v=>`<option ${filters[k]===v?"selected":""}>${esc(v)}</option>`).join("")}</select>`;
  const rows = items.filter(i => match(i)
    && (!filters.status || (filters.status==="처리 중" ? isOpen(i) : stLabel(i)===filters.status))
    && (!filters.prio || i.prio===filters.prio) && (!filters.sym || sym(i)===filters.sym) && (!filters.ball || (i.status!=="완료" && ball(i)===filters.ball))
    && (!filters.region || i.region===filters.region) && (!filters.cust || i.cust===filters.cust)
    && (!filters.product || prodsOf(i).includes(filters.product)));
  const rank = {prio:i=>String((PRIO.indexOf(i.prio)+4)%4), status:i=>String((STATUS.indexOf(i.status)+8)%8)};
  const get = rank[sort.k] || (i=>String(i[sort.k]||""));
  rows.sort((a,b)=>get(a).localeCompare(get(b),"ko")*sort.d);
  const th = (k,label) => `<th><button data-sort="${k}">${label}${sort.k===k?(sort.d>0?" ↑":" ↓"):""}</button></th>`;
  $("#view").innerHTML = head("전체 목록") + `<div class="tools">
    ${opts("status","상태",["처리 중",...STATUS,"분류 필요"])}${opts("prio","우선순위",PRIO)}${opts("product","제품",PRODUCTS)}${opts("sym","증상",SYM)}${opts("ball","차례",BALL)}
    ${opts("region","지역",uniq(items.map(i=>i.region)).sort())}${opts("cust","고객",uniq(items.map(i=>i.cust)).sort((a,b)=>a.localeCompare(b,"ko")))}
    <button class="link" data-clear>필터 지우기</button><span class="end">${rows.length}건</span></div>
  <div class="scroll"><table><thead><tr>${th("date","접수일")}${th("cust","고객")}${th("title","증상")}${th("prod","제품")}${th("status","상태")}${th("conc","결론")}${th("done","완료일")}${th("prio","우선")}</tr></thead><tbody>
  ${rows.map(i=>`<tr data-id="${esc(i.id)}" tabindex="0"><td class="num">${esc(i.date||"")}</td><td>${esc(i.cust)}</td><td>${esc(i.title)}</td><td class="c-prod">${esc(i.prod)}</td><td class="c-st">${esc(stLabel(i))}</td><td class="c-st">${esc(i.conc)}</td><td class="num">${esc(i.done||"")}</td><td class="${i.prio==="상"?"c-prio":"c-st"}">${esc(i.prio||"")}</td></tr>`).join("") || '<tr><td colspan="8">조건에 맞는 이슈가 없습니다. 필터를 지워 보세요.</td></tr>'}
  </tbody></table></div>`;
}

/* ---- 서버 ---- */
async function api(method, path, body){
  const res = await fetch("/api/"+path, {method, credentials:"same-origin",
    headers: method==="GET" ? {} : {"Content-Type":"application/json","X-Requested-With":"fetch"},
    body: method==="GET" ? undefined : JSON.stringify(body||{})});
  const data = await res.json().catch(()=>({}));
  if(!res.ok){ const e = new Error(data.error || "요청에 실패했습니다"); e.status=res.status; e.data=data; if(res.status===401 && state.me){ state.me=null; showAuth(false); } throw e; }
  return data;
}
/* 서버에 보내고 실패하면 이유를 알려 준다 */
async function tryApi(method, path, body){
  try { return await api(method, path, body) ?? true; }
  catch(e){ toast(e instanceof TypeError ? "서버에 연결할 수 없습니다. 서버가 켜져 있는지 확인해 주세요." : e.message); return null; }
}

let state = {me:null, issues:[], users:[], patches:[], guides:{}, seq:0, today:""};
let view="home", sub="", q="", openId=null, custTab="open", mine=false, stale=false, lane="";
const noFilter = () => ({status:"",prio:"",product:"",sym:"",region:"",cust:"",ball:""});
let filters = noFilter(), sort = {k:"date",d:-1};
let prefs = {};
try { prefs = JSON.parse(localStorage.getItem("issueboard-prefs")||"{}"); } catch(e) {}
const savePrefs = () => { try { localStorage.setItem("issueboard-prefs", JSON.stringify(prefs)); } catch(e) {} };
const ROLE_GROUP = {"영업":"ball","개발":"sym","그룹장":"prio"};
const VIEWS = ["home","board","products","customers","list","patches","users"];

async function load(){
  const s = await api("GET","state");
  state = s; stale = false;
  PRODUCTS = uniq(["NEO-E","N2","N1","Murlie","MurlieX","N-Bridge", ...state.issues.flatMap(prodsOf), "기타"]);
  CONC = uniq(["미정","해결","종료","반영 예정","논의 필요","보류","반영 안 함","반영 불가", ...state.issues.map(i=>i.conc)]);
}
const all = () => state.issues;
const byId = id => state.issues.find(i=>i.id===id);
const put = issue => { const k=state.issues.findIndex(i=>i.id===issue.id); if(k<0) state.issues.push(issue); else state.issues[k]=issue; state.seq++; };
const patchOf = i => state.patches.find(p=>String(p.id)===i.patch);
const toTell = () => state.issues.filter(i => patchOf(i)?.released && !i.told);
async function refresh(){ await load(); render(); if(openId) showIssue(openId); }

/* 대응 기록에 적힌 가장 최근 날짜 (MM/DD, MM-DD, YYYY-MM-DD) */
function lastRecord(i){
  const year = state.today.slice(0,4), pad = v => v.padStart(2,"0");
  const memo = i.memo || "";
  const found = [...memo.matchAll(/(20\d\d)-(\d\d)-(\d\d)/g)].map(m => `${m[1]}-${m[2]}-${m[3]}`)
    .concat([...memo.matchAll(/(?<![\d.\/])(1[0-2]|0?[1-9])\/(3[01]|[12]\d|0?[1-9])(?![\d\/])/g)].map(m => `${year}-${pad(m[1])}-${pad(m[2])}`))
    .concat([...memo.matchAll(/(?<![\d.\-])(1[0-2]|0[1-9])-(3[01]|[12]\d|0[1-9])(?![\d\-])/g)].map(m => `${year}-${m[1]}-${m[2]}`));
  return found.filter(d => d <= state.today).sort().pop() || "";
}
const quiet = i => { const d = isOpen(i) ? lastRecord(i) : ""; return d && days(d,state.today)>=7 ? days(d,state.today) : 0; };

async function update(id, patch, msg){
  const before = byId(id); if(!before) return;
  if(!Object.keys(patch).some(k => (before[k]||"") !== (patch[k]||""))) return;
  const back = Object.fromEntries(Object.keys(patch).map(k=>[k, before[k]||""]));
  if("status" in patch) back.done = before.done||"";
  try {
    const next = await api("PATCH","issues/"+id, {...patch, ver:before.ver});
    put(next); render();
    toast(msg || "저장했습니다", async () => {
      const r = await tryApi("PATCH","issues/"+id, {...back, ver:next.ver});
      if(r){ put(r); render(); if(openId===id) showIssue(id); } else await refresh();
    });
  } catch(e){
    if(e.status===409){ put(e.data.issue); render(); toast("다른 사람이 먼저 고쳤습니다. 최신 내용으로 바꿨으니 다시 입력해 주세요."); }
    else toast(e.message);
  }
}

let toastTimer;
function toast(text, action, label="되돌리기"){
  const t=$("#toast"); t.innerHTML = `<span>${esc(text)}</span>`;
  if(action){ const b=document.createElement("button"); b.textContent=label; b.onclick=()=>{t.hidden=true;action();}; t.append(b); }
  t.hidden=false; clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.hidden=true, 7000);
}

/* ---- 로그인 ---- */
function showAuth(setup){
  closeDrawer(); $(".top").hidden=true; $(".foot").hidden=true;
  $("#view").innerHTML = `<form id="authForm" class="auth" data-setup="${setup?1:""}">
    <h1>${setup?"첫 관리자 만들기":"비밀번호 입력"}</h1>
    <input name="login" type="hidden" value="view">
    ${setup?`<label>이름<input name="name" id="a-name" required autocomplete="name"></label>
    <label>역할<select name="role" id="a-role">${ROLES.map(r=>`<option>${r}</option>`).join("")}</select></label>`:""}
    <label>비밀번호${setup?" (8자 이상)":""}<input name="password" id="a-password" type="password" required minlength="8" autocomplete="${setup?"new-password":"current-password"}"></label>
    <p class="error" id="authError" role="alert"></p>
    <button class="btn primary" type="submit">열기</button></form>`;
}
async function start(){
  try { await load(); } catch(e){
    if(e.status===401) return showAuth(e.data.setup);
    $("#view").innerHTML = `<p class="empty">서버에 연결할 수 없습니다. 서버를 켠 뒤 새로고침해 주세요.</p>`; return;
  }
  $(".top").hidden=false; $(".foot").hidden=false;
  fromHash(); render(); if(openId) showIssue(openId);
}

/* ---- 화면 전환 ---- */
const match = i => !q || [i.cust,i.title,i.body,i.memo,i.next,i.sn,i.prod,i.region,i.owner].join(" ").toLowerCase().includes(q.toLowerCase());
const viewHash = () => "#"+view+(sub?"/"+encodeURIComponent(sub):"");
function go(v, s="", f){ view=v; sub=s; lane=""; if(f) filters={...noFilter(),...f}; history.replaceState(null,"",viewHash()); render(); window.scrollTo(0,0); }
function fromHash(){
  const [v,s] = location.hash.slice(1).split("/");
  let arg=""; try{ arg = s?decodeURIComponent(s):""; }catch(e){}
  if(v==="issue" && byId(arg)){ openId=arg; return; }
  if(VIEWS.includes(v)){ view=v; sub=arg; }
}
function render(){
  if(!state.me) return;
  if(view==="users" && !state.me.admin) view="home";
  document.querySelectorAll("nav [data-view]").forEach(b => b.setAttribute("aria-current", b.dataset.view===view?"page":"false"));
  $('nav [data-view="users"]').hidden = !state.me.admin;
  $("#me").textContent = `${state.me.name} (${state.me.role})`;
  const n = toTell().length; $("#tellCount").textContent = n ? ` ${n}` : "";
  ({home:renderHome, board:renderBoard, products:renderProducts, customers:renderCustomers, list:renderList, patches:renderPatches, users:renderUsers})[view](all());
}

/* ---- 패치 ---- */
function renderPatches(){
  const issues = all();
  $("#view").innerHTML = head("패치")
    + `<form id="patchForm" class="tools"><label>패치 이름<input name="name" id="p-name" required maxlength="80" placeholder="NEO-E 1.8.1"></label><label>배포 예정일<input name="date" id="p-date" type="date"></label><button class="btn" type="submit">패치 추가</button></form>`
    + (state.patches.map(p => {
      const l = issues.filter(i=>i.patch===String(p.id)).sort(urgency), left = l.filter(i=>!i.told).length;
      const free = issues.filter(i=>isOpen(i) && !i.patch).sort(urgency);
      return `<section><div class="patch-head"><h2>${esc(p.name)}</h2><span class="next">${p.released?`${esc(p.released)} 배포, ${left?`안내 안 한 고객 ${left}곳`:"모두 안내함"}`:p.date?`${esc(p.date)} 배포 예정`:"배포일 미정"}</span>
        <button class="btn" data-release="${p.id}" data-on="${p.released?"":1}">${p.released?"배포 취소":"배포했습니다"}</button></div>
        <div class="scroll"><table><thead><tr><th>고객</th><th>증상</th><th>상태</th><th>담당</th><th>고객 안내</th><th></th></tr></thead><tbody>
        ${l.map(i=>`<tr data-id="${esc(i.id)}" tabindex="0"><td>${esc(i.cust)}</td><td>${hiMark(i)}${esc(i.title)}</td><td class="c-st">${esc(stLabel(i))}</td><td class="c-st">${esc(i.owner)}</td>
          <td class="c-st">${i.told?`<span class="num">${esc(i.told)}</span>`:p.released?`<button class="btn" data-told="${esc(i.id)}">안내했습니다</button>`:"배포 전"}</td><td><button class="link" data-unpatch="${esc(i.id)}">빼기</button></td></tr>`).join("") || '<tr><td colspan="6">걸린 이슈가 없습니다.</td></tr>'}
        </tbody></table></div>
        <label class="attach">이 패치로 해결되는 이슈 걸기<select data-attach="${p.id}" id="attach-${p.id}"><option value="">이슈 고르기</option>${free.map(i=>`<option value="${esc(i.id)}">${esc(i.cust)} : ${esc(i.title)}</option>`).join("")}</select></label></section>`;
    }).join("") || '<p class="empty">아직 패치가 없습니다. 위에서 배포할 패치를 추가해 주세요.</p>');
}

/* ---- 사용자 ---- */
function renderUsers(){
  $("#view").innerHTML = head("사용자")
    + `<form id="userForm" class="tools"><label>아이디<input name="login" id="u-login" required autocomplete="off"></label><label>이름<input name="name" id="u-name" required></label>
      <label>역할<select name="role" id="u-role">${ROLES.map(r=>`<option>${r}</option>`).join("")}</select></label><label>임시 비밀번호<input name="password" id="u-password" type="password" required minlength="8" autocomplete="new-password"></label><button class="btn" type="submit">계정 만들기</button></form>
    <table><thead><tr><th>이름</th><th>아이디</th><th>역할</th><th>상태</th><th></th></tr></thead><tbody>${state.users.map(u=>
      `<tr><td>${esc(u.name)}${u.admin?" (관리자)":""}</td><td>${esc(u.login)}</td><td>${esc(u.role)}</td><td>${u.active?"사용":"중지"}</td><td>${u.id===state.me.id?"":`<button class="link" data-useractive="${u.id}" data-on="${u.active?"":1}">${u.active?"사용 중지":"다시 사용"}</button>`}</td></tr>`).join("")}</tbody></table>`;
}
function showAccount(){
  openId=null;
  drawer(`<button class="btn" data-close>닫기</button><h2>${esc(state.me.name)}</h2>
    <form id="pwForm" class="fields"><label class="wide">지금 비밀번호<input name="old" id="pw-old" type="password" required autocomplete="current-password"></label>
    <label class="wide">새 비밀번호 (8자 이상)<input name="new" id="pw-new" type="password" required minlength="8" autocomplete="new-password"></label>
    <button class="btn" type="submit">비밀번호 바꾸기</button></form><p><button class="link" data-logout>로그아웃</button></p>`);
}

/* ---- 상세 ---- */
const select = (k,label,values,v,first="선택 안 함") => `<label>${label}<select data-k="${k}" id="d-${k}"><option value="">${esc(first)}</option>${uniq([...values,v]).map(o=>`<option ${o===v?"selected":""}>${esc(o)}</option>`).join("")}</select></label>`;
const input = (k,label,v,type="text",cls="") => `<label class="${cls}">${label}<input data-k="${k}" id="d-${k}" type="${type}" value="${esc(v)}"></label>`;
function drawer(html){ const d=$("#drawer"); d.innerHTML=html; d.hidden=false; $("#shade").hidden=false; }
function closeDrawer(){
  const was = openId; openId=null; $("#drawer").hidden=true; $("#shade").hidden=true;
  if(was) history.replaceState(null,"",viewHash());
  if(stale) refresh();
}
/* 대응 기록을 한 건씩 나눠 날짜순으로 보여준다 */
function records(memo){
  return String(memo||"").split(/\n+|\s+\/\s+(?=\[?\d{1,2}[\/-]\d{1,2}[\s\]])/).map(x=>x.trim()).filter(Boolean).map(x => {
    const m = x.match(/^\[?((?:20\d\d-)?\d{1,2}[\/-]\d{1,2})(?:\s+([^\]]{1,20})\])?\]?[\s:]*([\s\S]*)$/);
    return m ? {d:m[1], who:m[2]||"", t:m[3]} : {d:"", who:"", t:x};
  });
}
const FLOW = ["접수됨","검토중","개발중","완료"];
function showIssue(id){
  const i = byId(id); if(!i) return closeDrawer();
  const again = openId===id && !$("#drawer").hidden;
  const opened = again ? [...document.querySelectorAll("#drawer details")].map(d=>[d.id,d.open]) : [];
  const draft = again ? $("#newMemo")?.value : "";
  openId=id;
  history.replaceState(null,"","#issue/"+encodeURIComponent(id));
  const sns = i => (i.sn||"").split(/,\s*/).filter(Boolean);
  const unit = all().filter(o => o.id!==id && sns(o).some(s=>sns(i).includes(s)));
  const same = all().filter(o => o.id!==id && o.cust===i.cust && !unit.includes(o)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const guide = state.guides[sym(i)] || "", recs = records(i.memo), a = age(i), at = FLOW.indexOf(i.status);
  const off = STATUS.filter(x=>!FLOW.includes(x));
  const patchSelect = `<label>해결 패치<select data-k="patch" id="d-patch"><option value="">없음</option>${state.patches.map(p=>`<option value="${p.id}" ${String(p.id)===i.patch?"selected":""}>${esc(p.name)}</option>`).join("")}</select></label>`;
  drawer(`<div class="bar"><button class="btn" data-close>닫기</button><button class="link" data-share>링크 복사</button></div>
    <p class="who-head"><button class="link" data-cust="${esc(i.cust)}">${esc(i.cust)}</button><span>${esc(i.prod||"제품 미지정")}</span></p>
    <h2>${hiMark(i)}${esc(i.title)}</h2>
    <p class="since">${i.date?`<span class="num">${esc(i.date)}</span> 접수, ${i.status==="완료"?`${a}일 만에 완료`:`${a}일째`}`:"접수일 없음"}</p>
    <div class="flow" role="group" aria-label="상태">${FLOW.map((x,k)=>`<button data-status="${x}" class="${at>k?"past":""}" aria-pressed="${at===k}">${x}</button>`).join("")}</div>
    <label class="off-flow">그 밖의 상태<select data-k="status" id="d-status"><option value="">${i.status?"해당 없음":"아직 분류 안 함"}</option>${off.map(x=>`<option ${x===i.status?"selected":""}>${x}</option>`).join("")}</select></label>
    <label class="next-act">다음 조치<input data-k="next" id="d-next" value="${esc(i.next)}" placeholder="누가 무엇을 할지 한 줄로"></label>
    <div class="fields three">
      ${select("owner","담당자",state.users.filter(u=>u.active).map(u=>u.name),i.owner,"없음")}${select("ball","누구 차례",BALL,i.ball,`추정: ${guessBall(i)}`)}${select("prio","우선순위",PRIO,i.prio)}
    </div>
    <div class="sec"><h3>대응 기록</h3>
      ${recs.length?`<ol class="records">${recs.map(r=>`<li><span class="num">${esc(r.d)}</span><div class="text">${esc(r.t)}${r.who?`<em>${esc(r.who)}</em>`:""}</div></li>`).join("")}</ol>`:'<p class="empty">아직 기록이 없습니다. 첫 대응을 아래에 남겨 주세요.</p>'}
      <label><span class="sr">새 기록</span><textarea id="newMemo" placeholder="무엇을 했는지 적으면 날짜와 이름이 붙습니다"></textarea></label>
      <button class="btn primary" data-memo>기록 추가</button></div>
    <details class="sec" id="sec-guide" ${recs.length?"":"open"}><summary>먼저 확인할 것 (${esc(sym(i))})</summary>
      ${guide?`<ul class="guide">${guide.split("\n").filter(Boolean).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:'<p class="empty">아직 정리한 항목이 없습니다.</p>'}
      <details id="sec-guide-edit"><summary>항목 고치기 (모든 사람에게 적용)</summary><textarea id="guideText" rows="7" aria-label="확인 항목, 한 줄에 하나">${esc(guide)}</textarea><button class="btn" data-guide="${esc(sym(i))}">저장</button></details></details>
    <div class="sec"><h3>접수 내용</h3><div class="text">${esc(i.body||"내용이 없습니다.")}</div></div>
    <details class="sec" id="sec-more"><summary>상세 정보 (결론, 완료일, 패치, 시리얼 등)</summary><div class="fields">
      ${select("conc","결론",CONC,i.conc)}${input("done","완료일",i.done,"date")}
      ${select("sym","증상",SYM,i.sym,`자동: ${guessSym(i)}`)}${patchSelect}
      ${select("kind","종류",KIND,i.kind)}${input("region","지역",i.region)}
      ${input("sn","시리얼번호",i.sn,"text","wide")}</div></details>
    ${unit.length?`<div class="sec"><h3>같은 장비의 다른 이슈 ${unit.length}건</h3><table><tbody>${unit.map(row).join("")}</tbody></table></div>`:""}
    ${same.length?`<div class="sec"><h3>같은 고객의 다른 이슈 ${same.length}건</h3><table><tbody>${same.slice(0,6).map(row).join("")}</tbody></table></div>`:""}
    <details class="sec" id="sec-history"><summary>변경 이력</summary><div id="history" class="next">불러오는 중</div></details>
    ${/^https:\/\/(app\.|www\.)?notion\./.test(i.notion||"")?`<div class="sec"><a class="link" href="${esc(i.notion)}" target="_blank" rel="noopener noreferrer">Notion 원문 열기</a></div>`:""}`);
  for(const [sid, on] of opened){ const d = document.getElementById(sid); if(d) d.open = on; }
  if(draft) $("#newMemo").value = draft;
  if(!again) $("#drawer").scrollTop = 0;
  api("GET",`issues/${id}/history`).then(h => { if(openId===id) $("#history").innerHTML = h.map(x=>`<div><span class="num">${esc(x.at)}</span> ${esc(x.user)}: ${esc(x.text)}</div>`).join("") || "기록이 없습니다."; }).catch(()=>{ if(openId===id) $("#history").textContent="이력을 불러오지 못했습니다."; });
}
function showNew(){
  openId=null;
  const custs = uniq(all().map(i=>i.cust)).sort((a,b)=>a.localeCompare(b,"ko"));
  const need = (name,label,values) => `<label>${label}<select name="${name}" id="n-${name}" required><option value="">골라 주세요</option>${values.map(v=>`<option>${esc(v)}</option>`).join("")}</select></label>`;
  drawer(`<button class="btn" data-close>닫기</button><h2>새 이슈 등록</h2>
    <form id="newForm"><div class="fields">
      <label class="wide">제목 (증상 한 줄)<input name="title" id="n-title" required maxlength="300"></label>
      <label>고객<input name="cust" id="n-cust" list="custs" required></label><datalist id="custs">${custs.map(c=>`<option value="${esc(c)}">`).join("")}</datalist>
      <label>접수일<input name="date" id="n-date" type="date" value="${state.today}" required></label>
      ${need("prod","제품",PRODUCTS)}${need("prio","우선순위",PRIO)}
      <label>종류<select name="kind" id="n-kind">${KIND.map(v=>`<option>${v}</option>`).join("")}</select></label>
      <label>담당자<select name="owner" id="n-owner"><option value="">없음</option>${state.users.filter(u=>u.active).map(u=>`<option ${u.id===state.me.id?"selected":""}>${esc(u.name)}</option>`).join("")}</select></label>
      <label>지역<input name="region" id="n-region"></label><label>시리얼번호<input name="sn" id="n-sn"></label>
      <label class="wide">내용<textarea name="body" id="n-body"></textarea></label>
      <label class="wide">다음 조치<input name="next" id="n-next"></label>
    </div><button class="btn primary" type="submit">이슈 등록</button></form>`);
  $("#n-title").focus();
}

/* ---- 주간 보고, 내보내기 ---- */
function reportText(){
  const real = all().filter(i=>i.status), o = real.filter(isOpen).sort(urgency), hi = o.filter(i=>i.prio==="상");
  const from = new Date(Date.parse(state.today)-6*864e5).toISOString().slice(0,10);
  const nw = real.filter(i=>recent(i.date)).sort(urgency), dn = real.filter(i=>i.status==="완료"&&recent(i.done));
  const line = i => `- ${i.cust} / ${i.title}${i.owner?` (담당 ${i.owner})`:""}${i.next?`\n  다음: ${i.next}`:""}`;
  const tell = toTell();
  return [`[고객 이슈 주간 현황] ${from} ~ ${state.today}`, "",
    `처리 중 ${o.length}건 (우선순위 상 ${hi.length}건, 14일 넘음 ${o.filter(i=>age(i)>=AGE_REF).length}건)`,
    `최근 7일: 접수 ${nw.length}건, 완료 ${dn.length}건`,
    `제품별 처리 중: ${count(o,prodsOf).map(([p,n])=>`${p} ${n}`).join(", ")}`,
    ...(tell.length?[`패치 배포 후 안내 대기: ${uniq(tell.map(i=>i.cust)).join(", ")}`]:[]), "",
    "■ 우선순위 상", ...(hi.length?hi.map(line):["- 없음"]), "",
    "■ 최근 7일 새 접수", ...(nw.length?nw.map(i=>`- ${i.cust} / ${i.title} (${i.status})`):["- 없음"])].join("\n");
}
function showReport(){
  openId=null;
  drawer(`<button class="btn" data-close>닫기</button><h2>주간 보고</h2><label>필요하면 고친 뒤 복사하세요<textarea id="report" rows="24">${esc(reportText())}</textarea></label><button class="btn primary" data-copy>복사</button>`);
}
function copy(text){
  const fallback = () => { const a=document.createElement("textarea"); a.value=text; document.body.append(a); a.select(); const ok=document.execCommand("copy"); a.remove(); toast(ok?"복사했습니다":"복사하지 못했습니다. 직접 선택해 복사해 주세요."); };
  navigator.clipboard ? navigator.clipboard.writeText(text).then(()=>toast("복사했습니다"), fallback) : fallback();
}
function csvText(){
  const cols=[["date","접수일자"],["cust","고객사"],["region","지역"],["prod","제품"],["kind","종류"],["sym","증상"],["prio","우선순위"],["status","상태"],["ball","차례"],["owner","담당자"],["patch","패치"],["told","패치 안내일"],["conc","결론"],["title","제목"],["body","내용"],["next","다음 조치"],["memo","대응 기록"],["sn","시리얼번호"],["done","완료일"]];
  const cell=v=>{ let s=String(v??""); if(/^[=+\-@\t\r]/.test(s)) s="'"+s; return `"${s.replace(/"/g,'""')}"`; };
  const val=(i,k)=> k==="sym"?sym(i) : k==="ball"?(i.status==="완료"?"":ball(i)) : k==="patch"?patchOf(i)?.name : i[k];
  return "\ufeff"+[cols.map(c=>cell(c[1])).join(",")].concat(all().map(i=>cols.map(c=>cell(val(i,c[0]))).join(","))).join("\r\n");
}
function download(name, text, type){ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); }

/* ---- 입력 ---- */
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-view],[data-group],[data-cell],[data-id],[data-golist],[data-product],[data-cust],[data-custtab],[data-sort],[data-clear],[data-close],[data-memo],[data-report],[data-copy],[data-share],[data-guide],[data-release],[data-told],[data-unpatch],[data-useractive],[data-logout],[data-lane],[data-status],#add,#me,#shade,#expCsv,#theme");
  if(!t) return;
  const d = t.dataset;
  if(t.id==="add") return showNew();
  if(t.id==="me") return showAccount();
  if(t.id==="expCsv") return download(`issues_${state.today}.csv`, csvText(), "text/csv;charset=utf-8");
  if(t.id==="theme"){ const r=document.documentElement, dark = r.dataset.theme ? r.dataset.theme==="dark" : matchMedia("(prefers-color-scheme: dark)").matches; prefs.theme = r.dataset.theme = dark?"light":"dark"; return savePrefs(); }
  if(t.id==="shade" || "close" in d) return closeDrawer();
  if(d.view){ closeDrawer(); return go(d.view, "", d.view==="list"?{}:undefined); }
  if(d.lane){ lane = lane===d.lane ? "" : d.lane; return render(); }
  if(d.status){ const id=openId; await update(id,{status:d.status}); if(openId===id) showIssue(id); return; }
  if(d.group){ prefs.group=d.group; savePrefs(); return render(); }
  if(d.cell) return go("list","",JSON.parse(d.cell));
  if(d.golist){ closeDrawer(); return go("list","",JSON.parse(d.golist)); }
  if(d.product){ closeDrawer(); return go("products", d.product); }
  if(d.cust){ closeDrawer(); return go("customers", d.cust); }
  if(d.custtab){ custTab=d.custtab; return render(); }
  if(d.sort){ sort = {k:d.sort, d: sort.k===d.sort ? -sort.d : 1}; return render(); }
  if("clear" in d){ filters=noFilter(); q=""; $("#q").value=""; return render(); }
  if("report" in d) return showReport();
  if("copy" in d) return copy($("#report").value);
  if("share" in d) return copy(location.href);
  if("logout" in d){ await tryApi("POST","logout"); state.me=null; history.replaceState(null,"","#home"); view="home"; return showAuth(false); }
  if(d.guide){ if(await tryApi("POST","guides",{sym:d.guide, text:$("#guideText").value})){ state.guides[d.guide]=$("#guideText").value.trim(); state.seq++; showIssue(openId); toast("확인 항목을 저장했습니다"); } return; }
  if(d.release){ if(await tryApi("PATCH","patches/"+d.release, {released: d.on?state.today:""})) await refresh(); return; }
  if(d.told){ e.stopPropagation(); return update(d.told, {told:state.today}, "고객 안내일을 남겼습니다"); }
  if(d.unpatch) return update(d.unpatch, {patch:"", told:""}, "패치에서 뺐습니다");
  if(d.useractive){ if(await tryApi("PATCH","users/"+d.useractive, {active:!!d.on})) await refresh(); return; }
  if("memo" in d){ const text=$("#newMemo").value.trim(); if(!text) return $("#newMemo").focus(); const id=openId; const r=await tryApi("POST",`issues/${id}/memo`,{text}); if(r){ put(r); render(); $("#newMemo").value=""; showIssue(id); toast("기록을 추가했습니다"); } return; }
  if(d.id) return showIssue(d.id);
});
document.addEventListener("change", async e => {
  const t = e.target;
  if(t.id==="mine"){ mine=t.checked; return render(); }
  if(t.dataset.filter){ filters[t.dataset.filter]=t.value; return render(); }
  if(t.dataset.attach && t.value) return update(t.value, {patch:t.dataset.attach, told:""}, "패치에 걸었습니다");
  if(t.id==="d-status" && !t.value) return showIssue(openId);
  if(t.dataset.k && openId){ const id=openId, k=t.id; await update(id,{[t.dataset.k]:t.value}); if(openId===id){ showIssue(id); document.getElementById(k)?.focus(); } }
});
document.addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target, v = Object.fromEntries(new FormData(form));
  if(form.id==="authForm"){
    try { await api("POST", form.dataset.setup?"setup":"login", v); await start(); }
    catch(err){ $("#authError").textContent = err.message; }
  }
  if(form.id==="newForm"){ const r=await tryApi("POST","issues",v); if(r){ put(r); closeDrawer(); render(); toast("이슈를 등록했습니다"); } }
  if(form.id==="patchForm"){ if(await tryApi("POST","patches",v)){ await refresh(); toast("패치를 추가했습니다"); } }
  if(form.id==="userForm"){ if(await tryApi("POST","users",v)){ await refresh(); toast("계정을 만들었습니다"); } }
  if(form.id==="pwForm"){ if(await tryApi("POST","password",v)){ closeDrawer(); toast("비밀번호를 바꿨습니다"); } }
});
document.addEventListener("keydown", e => {
  if(!state.me) return;
  if(e.key==="Escape") return closeDrawer();
  if(e.key==="Enter" && e.target.matches("tr[data-id]")) return showIssue(e.target.dataset.id);
  if(e.key==="Enter" && e.target.matches("tr[data-go]")) return go("customers", e.target.dataset.go);
  if(e.target.matches("input,textarea,select") || e.ctrlKey || e.metaKey || e.altKey || !$("#drawer").hidden) return;
  if(e.key==="/"){ e.preventDefault(); $("#q").focus(); }
  if(e.code==="KeyN"){ e.preventDefault(); showNew(); }
});
$("#q").addEventListener("input", e => { q=e.target.value.trim(); render(); });
let drag=null;
document.addEventListener("dragstart", e => { const c=e.target.closest?.(".card"); if(c){ drag=c.dataset.id; e.dataTransfer.setData("text/plain",drag); } });
document.addEventListener("dragover", e => { const c=e.target.closest?.(".board .col"); if(c && drag && c.dataset.s!=="분류 필요"){ e.preventDefault(); c.classList.add("over"); } });
document.addEventListener("dragleave", e => { const c=e.target.closest?.(".board .col"); if(c && !c.contains(e.relatedTarget)) c.classList.remove("over"); });
document.addEventListener("drop", e => { const c=e.target.closest?.(".board .col"); if(!c||!drag) return; e.preventDefault(); const s=c.dataset.s, id=drag; drag=null; c.classList.remove("over");
  if(s!=="분류 필요") update(id,{status:s}, s==="완료"?"완료로 옮기고 완료일을 넣었습니다. 결론도 확인해 주세요.":`${s}(으)로 옮겼습니다`); });
document.addEventListener("dragend", () => { drag=null; document.querySelectorAll(".over").forEach(c=>c.classList.remove("over")); });
window.addEventListener("hashchange", () => { if(!state.me) return; openId=null; fromHash(); render(); if(openId) showIssue(openId); else { $("#drawer").hidden=true; $("#shade").hidden=true; } });
let resized; window.addEventListener("resize", () => { clearTimeout(resized); resized = setTimeout(() => { if(state.me && view==="home") render(); }, 150); });

/* 다른 사람이 고친 것을 15초마다 확인한다. 입력 중이면 화면을 바꾸지 않고 알려만 준다 */
async function poll(){
  if(!state.me || document.hidden) return;
  try {
    const {seq} = await api("GET","seq");
    if(seq === state.seq) return;
    const busy = !$("#drawer").hidden || document.activeElement?.matches("input,textarea,select");
    if(!busy) return await refresh();
    stale = true; toast("다른 사람이 고친 내용이 있습니다", refresh, "새로 보기");
  } catch(e){}
}
setInterval(poll, 15000);
document.addEventListener("visibilitychange", poll);
if(prefs.theme) document.documentElement.dataset.theme = prefs.theme;
start();
