'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function local(key,def){try{return JSON.parse(localStorage.getItem('xunqi.'+key))??def}catch{return def}}
function save(key,v){try{localStorage.setItem('xunqi.'+key,JSON.stringify(v))}catch{toast('浏览器存储空间不足，修改未能保存')}}
const labels={announce:'官宣',open:'报名 / 开票',close:'截止',start:'举办',end:'结束'};
const templates={'官宣发布':'announce','专业日开放报名':'open','专业日报名截止':'close','公众日开票':'open','公众日售票截止':'close','开始报名':'open','报名截止':'close','活动开始':'start','活动结束':'end'};
const cats=['企业活动','航展','展会','展览','人文','赛事','风景','限量活动','节庆'];
const hosted=document.documentElement.dataset.hosting==='pages';
const live=!hosted&&location.protocol!=='file:';
let catalog=window.CATALOG, personal=local('personal',[]),saved=local('saved',{}),alarms=local('alarms',[]);
let page='home',mode='calendar',q='',cat='',kind='',busy=false,active='',currentDay='',limit=60;
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const monthStart=day=>new Date(day.slice(0,7)+'-01T12:00:00Z');
let cursor=monthStart(today());
let city=local('calendarCity','深圳');
const iso=d=>d.toISOString().slice(0,10),month=()=>iso(cursor).slice(0,7),pad=n=>String(n).padStart(2,'0');
const ts=n=>Date.parse(n.date+'T'+(n.time||'09:00')+':00+08:00');
const stamp=v=>v?new Date(v).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'尚无记录';
const href=url=>{try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?esc(u.href):''}catch{return ''}};
const link=(url,label)=>href(url)?`<a href="${href(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
const tag=n=>`<span class="tag ${n.type}">${esc(n.label)}</span>`;
const btn=(action,label,extra='')=>`<button data-action="${action}" ${extra}>${label}</button>`;
const options=(values,chosen)=>values.map(([v,l])=>`<option value="${esc(v)}" ${v===chosen?'selected':''}>${esc(l)}</option>`).join('');
function allowed(e){return e && !(catalog.excludedIds||[]).includes(e.id||e.eventId) && !isChildActivity(e)}
function visibleAlarm(a){return allowed({...a,id:a.eventId}) && (!saved[a.eventId]||allowed(saved[a.eventId]))}
function all(){const byId=new Map([...Object.values(saved),...catalog.fixed,...(catalog.seasons||[]),...Object.values(catalog.groups).flat(),...personal].map(e=>[e.id,e]));return [...byId.values()].filter(allowed)}
function find(id){return all().find(e=>e.id===id)||bulletins.find(b=>b.id===id&&allowed(b.snapshot||b))?.snapshot}
const topicGroups=['展览展会','节假日活动','市集与体验'];
function eventTopics(e){
  const topics=[];
  if(['展览','展会','航展'].includes(e.category)||/特展|专题展|藝術展|艺术展/.test(e.title))topics.push('展览展会');
  if(/元旦|跨年|新春|新年|春节|春節|元宵|清明|端午|中秋|国庆|國慶|五一|劳动节|勞動節|重阳|重陽|圣诞|聖誕|七夕|中秋/.test(e.title))topics.push('节假日活动');
  if(/市集|集市|嘉年华|嘉年華|工作坊|体验|體驗|灯会|燈會|创意节|音乐节|音樂節|手作|摄影节/.test(e.title))topics.push('市集与体验');
  return topics;
}
function searchable(e){return [e.title,e.city,e.venue,e.source,e.category,...eventTopics(e)].join(' ').toLowerCase()}
function filtered(){const term=q.trim().toLowerCase();return all().filter(e=>(!city||e.city===city)&&(!cat||e.category===cat||eventTopics(e).includes(cat))&&(!term||searchable(e).includes(term)))}
function entries(events){return events.flatMap(e=>e.nodes.filter(n=>!kind||n.type===kind).map(n=>({e,n}))).sort((a,b)=>a.n.date.localeCompare(b.n.date)||['close','open','announce','start','end'].indexOf(a.n.type)-['close','open','announce','start','end'].indexOf(b.n.type)||(a.n.time||'').localeCompare(b.n.time||''))}
function toast(s){$('#toast').textContent=s;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').textContent='',4200)}
function modal(title,html){$('#modalBody').innerHTML=`<div class="modalHead"><strong>${esc(title)}</strong>${btn('dismiss','×','aria-label="关闭"')}</div><div class="body">${html}</div>`;if(!$('#modal').open)$('#modal').showModal();$('#modal').scrollTop=0}
function stampTile(date){return `<span class="stamp"><small>${date.slice(5,7)}月</small><b>${date.slice(8)}</b></span>`}
function row(e,n,side=false){return `<button class="${side?'sideitem':'listitem'}" data-id="${esc(e.id)}">${n?stampTile(n.date):''}<span class="detailsText"><strong>${esc(e.title)}</strong><small>${n?tag(n):''}${esc(e.city||'')} · ${esc(e.category)}${e.status?' · '+esc(e.status):''}</small></span>${side?'':'<span class="arrow">›</span>'}</button>`}
const empty=s=>`<div class="empty">${s}</div>`;
function filters(){return `<div class="tools"><div class="filters"><select id="city" aria-label="筛选城市">${options([['','全部城市'],...Array.from(new Set(['深圳',...all().map(e=>e.city).filter(Boolean)])).map(c=>[c,c])],city)}</select><input id="search" class="search" type="search" aria-label="搜索活动或城市" placeholder="搜索活动或城市" value="${esc(q)}"><select id="cat" aria-label="活动类别">${options([['','全部类别'],...[...topicGroups,...cats].map(x=>[x,x])],cat)}</select><select id="kind" aria-label="时间节点">${options([['','全部节点'],...Object.entries(labels)],kind)}</select></div></div>`}
function calendar(rs){
  const begins=new Date(cursor);begins.setUTCDate(1-(cursor.getUTCDay()+6)%7);
  const count=Math.ceil(((cursor.getUTCDay()+6)%7+new Date(Date.UTC(cursor.getUTCFullYear(),cursor.getUTCMonth()+1,0)).getUTCDate())/7)*7;
  const grouped=new Map();rs.forEach(r=>{const a=grouped.get(r.n.date)||[];a.push(r);grouped.set(r.n.date,a)});
  let cells='';
  for(let i=0;i<count;i++){const date=iso(begins),a=grouped.get(date)||[];
    cells+=`<div class="cell ${date.slice(0,7)!==month()?'other':''} ${date===today()?'today':''}"><button class="num" data-day="${date}" aria-label="${date}的节点">${begins.getUTCDate()}</button>${a.slice(0,2).map(({e,n})=>`<button class="chip ${n.type}" data-id="${esc(e.id)}" title="${esc(n.label+' · '+e.title)}">${esc(n.label)} · ${esc(e.title)}</button>`).join('')}${a.length>2?`<button class="more" data-day="${date}">＋${a.length-2} 项</button>`:''}</div>`;
    begins.setUTCDate(begins.getUTCDate()+1);
  }
  return `<div class="week">${[...'一二三四五六日'].map(x=>`<span>周${x}</span>`).join('')}</div><div class="grid">${cells}</div>`;
}
function home(){
  const events=filtered(),rs=entries(events),monthly=rs.filter(r=>r.n.date.startsWith(month())),upcoming=rs.filter(({n})=>['open','close'].includes(n.type)&&(n.time?ts(n)>=Date.now():n.date>=today()));
  const undated=events.filter(e=>!e.nodes.length&&!e.months&&!kind);
  const pane=`<section class="panel"><div class="panehead"><div class="row pager"><strong class="monthnum">${cursor.getUTCFullYear()}年 ${pad(cursor.getUTCMonth()+1)}月</strong>${btn('prev','‹','aria-label="上一月"')}${btn('current','今天')}${btn('next','›','aria-label="下一月"')}</div><div class="switch">${btn('calendar','日历',mode==='calendar'?'class="on"':'')}${btn('list','列表',mode==='list'?'class="on"':'')}</div></div><div class="legend">${Object.entries(labels).map(([k,v])=>`<span class="${k}"><i></i>${v}</span>`).join('')}</div>${mode==='calendar'?calendar(rs):monthly.slice(0,limit).map(r=>row(r.e,r.n)).join('')||empty('本月没有符合条件的节点。')}${mode==='list'&&monthly.length>limit?btn('more',`查看更多（余 ${monthly.length-limit} 项）`):''}</section>`;
  const side=`<aside class="side panel"><div class="sidehead"><span class="sidek">TICKET WATCH</span><h2>近期票务节点</h2></div>${upcoming.slice(0,5).map(r=>row(r.e,r.n,true)).join('')||empty('暂无符合筛选条件的待办票务节点。')}<div class="sidefoot">按开票、报名及截止日期排列 · 北京时间</div></aside>`;
  const matchDay=today();
  const nearest=e=>e.nodes.map(n=>n.date).filter(d=>d>=matchDay).sort()[0]||'9999';
  const sortedMatches=q.trim()||cat?events.map(e=>({e,date:nearest(e)})).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>x.e):[];
  const results=q.trim()||cat?`<section class="section panel"><h3>匹配活动 · ${events.length}</h3>${sortedMatches.slice(0,limit).map(e=>row(e)).join('')||empty('未找到活动。')}${events.length>limit?btn('more','显示更多结果'):''}</section>`:'';
  const todayDate=today();
  const localUpcoming=events.filter(e=>e.city==='深圳').map(e=>({e,n:e.nodes.filter(n=>['open','close','start','end'].includes(n.type)&&n.date>=todayDate).sort((a,b)=>a.date.localeCompare(b.date))[0]})).filter(r=>r.n).sort((a,b)=>a.n.date.localeCompare(b.n.date)).slice(0,5);
  const shenzhenPanel=localUpcoming.length?'<section class="side panel"><div class="sidehead"><h2>深圳近期活动</h2></div>'+localUpcoming.map(r=>row(r.e,r.n,true)).join('')+'</section>':'';
  const featured=month()==="2026-12"&&events.find(e=>e.id==="airshow-zhuhai-2026");
  return filters()+`<div class="layout"><div>${!kind?seasonStrip(events):''}${pane}</div><div>${shenzhenPanel}${side}${featured?`<div class="panel remhead"><div class="sidehead"><span class="sidek">本月航展</span></div>${row(featured)}</div>`:""}</div></div>`+results+(undated.length?`<section class="section panel"><h3>日期待确认 · ${undated.length}</h3>${undated.map(e=>row(e)).join('')}</section>`:'');
}
function seasonStrip(events){
  const spots=events.filter(e=>e.months?.includes(cursor.getUTCMonth()+1));
  if(!spots.length)return '';
  return '<section class="panel seasonstrip"><strong>本月风景</strong>'+spots.map(e=>btn('place',esc(e.city+' · '+e.title),'data-id="'+esc(e.id)+'"')).join('')+'</section>';
}
function seasonPage(){
  const selected=cursor.getUTCMonth()+1,spots=(catalog.seasons||[]).filter(e=>e.months.includes(selected));
  const months=Array.from({length:12},(_,i)=>btn('pickMonth',(i+1)+' 月','data-month="'+(i+1)+'" aria-pressed="'+(i+1===selected)+'"')).join('');
  return '<section class="panel section"><div class="months" aria-label="选择观赏月份">'+months+'</div><h2>'+selected+' 月去哪儿</h2><div class="scenery">'+spots.map(e=>'<button class="placecard" data-id="'+esc(e.id)+'"><small>'+esc(e.window)+'</small><strong>'+esc(e.city)+' · '+esc(e.title)+'</strong><span>'+esc(e.venue)+'</span><p>'+esc(e.description)+'</p></button>').join('')+'</div></section>';
}
function savedPage(){const reminders=alarms.filter(visibleAlarm);const items=all().filter(e=>Object.hasOwn(saved,e.id));
  return `<section class="panel section"><h2>我的关注 · ${items.length}</h2>${items.map(e=>row(e)).join('')||empty('打开活动详情，点击「关注活动」即可在这里保存活动和官方链接。')}</section><section class="panel section"><h2>我的提醒 · ${reminders.length}</h2><p class="sub">页面打开时检查提醒。关闭页面后，请使用已导入系统日历的提醒。</p>${reminders.map(a=>`<div class="sourceLine"><div><b>${esc(a.title)}</b><small>${esc(a.label)} · ${stamp(a.when)} 提醒${a.sent?' · 已触发':''}</small></div><div class="actions">${btn('ics','导出日历',`data-key="${esc(a.key)}"`)}${btn('removeAlarm','移除',`data-key="${esc(a.key)}"`)}</div></div>`).join('')||empty('尚未设置节点提醒。')}</section>`+interestPanel();
}
function sourcesPage(){return `<section class="panel section"><div class="tools"><h2>采集来源</h2>${live?btn('sync',busy?'同步中…':'立即同步',busy?'disabled class="primary"':'class="primary"'):''}</div><p class="sub">${live?'电脑联网且服务运行时，每 30 分钟检查以下来源，关掉网页也会采集。重启电脑后请再次启动循期。':hosted?'云端每半小时安排一次采集，下方显示各来源最近成功的时间。':'当前使用随附快照。双击「启动循期.cmd」可联网更新。'} 每个来源单独更新，读取失败时保留上次结果。</p>${catalog.sources.map(s=>`<div class="sourceLine"><div><b>${esc(s.name)}</b><small>${s.count} 项 · ${s.ok?'最近成功':'同步失败，保留快照'} · ${stamp(s.updated)}</small></div>${link(s.url,'查看来源')}</div>`).join('')}<div class="sourceLine"><div><b>珠海航展</b><small>人工跟进 · 已核验市政府票务公告，按展区分别收录</small></div>${link(catalog.fixed[0].url,'售票公告')}</div></section>`}
function render(){
  const names={season:'当季去哪儿',home:'活动日历',saved:'我的关注',sources:'数据源'};
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.page===page));
  $('.mast h1').textContent=names[page];$('#todayNum').textContent=today().slice(8);
  $('#todayCaption').textContent=today().slice(0,7).replace('-',' / ')+' · '+'日一二三四五六'[new Date(today()+'T12:00:00Z').getUTCDay()];
  $('#summary').textContent=page==='home'?`已收录 ${all().filter(e=>!e.months).length} 项活动，已按儿童及亲子受众筛选。`:page==='season'?'按常年观赏月份安排行程，花期和叶色会随当年天气变化。':page==='saved'?'收藏的官方入口与已设置的节点提醒。':'查看官方来源、收录数量和最近更新时间。';
  $('#content').innerHTML=page==='home'?home():page==='season'?seasonPage():page==='saved'?savedPage():sourcesPage();
}
function detail(id){
  const e=find(id);if(!e)return;
  active=id;
  if(e.months){modal('当季风景',`<span class="sub">${esc(e.venue)}</span><h2>${esc(e.city)} · ${esc(e.title)}</h2><p class="notice">常年观赏期 · ${esc(e.window)}</p><p>${esc(e.description)}</p><div class="actions">${btn('star',saved[id]?'★ 已关注':'☆ 关注风景')}${link(e.url,e.source)}</div>`);return}
  const nodes=[...e.nodes].sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
  const pending=Object.entries(labels).filter(([type])=>!nodes.some(n=>n.type===type)).map(([,l])=>l);
  const items=nodes.map(n=>`<div class="node"><div>${tag(n)}<small>${n.date} ${n.time||'· 具体时刻未提供'}</small></div>${n.date>=today()?btn('remind','设置提醒',`data-index="${e.nodes.indexOf(n)}"`):''}</div>`).join('');
  modal('活动详情',`<span class="sub">${esc(e.category)} · ${esc(e.venue||e.city||'地点待定')} · ${esc(e.source)}</span><h2>${esc(e.title)}</h2><div class="actions">${btn('star',Object.hasOwn(saved,id)?'★ 已关注':'☆ 关注活动')}${link(e.url,'官方公告 / 活动原文')}${e.sourceURL&&e.sourceURL!==e.url?link(e.sourceURL,'数据出处'):''}${personal.some(x=>x.id===id)?btn('edit','编辑'):''}</div><h3>获票方式</h3><p>${esc(e.method||'等待主办方公布')}${e.price?' · '+esc(e.price):''}</p><div class="actions">${link(e.ticket,'前往购票 / 报名')}</div><h3>活动时间线</h3>${items}${pending.length?`<p class="notice">尚无已核实日期 · ${pending.join('、')}</p>`:''}${e.schedule?`<p class="sub">官方场次 · ${esc(e.schedule)}</p>`:''}${e.description?`<p>${esc(e.description)}</p>`:''}`);
}
function showDay(day){currentDay=day;const rows=entries(filtered()).filter(r=>r.n.date===day);
  modal(day+' · 当日节点',rows.map(r=>row(r.e,r.n)).join('')||empty('这一天没有符合筛选条件的活动节点。'))}

function nodeEdit(n={label:'官宣发布',date:'',time:''}){return `<div class="nodeedit"><select aria-label="节点类型">${options(Object.keys(templates).map(v=>[v,v]),n.label)}</select><input type="date" aria-label="节点日期" required value="${esc(n.date)}"><input type="time" aria-label="节点时间（可选）" value="${esc(n.time)}"><button type="button" data-action="dropNode" aria-label="删除节点">×</button></div>`}
function form(e={}){
  modal(e.id?'编辑活动':'收录活动',`<form id="eventform" class="form" data-edit="${esc(e.id||'')}"><label>活动名称<input name="title" required maxlength="200" value="${esc(e.title)}"></label><div class="twocol"><label>活动类别<select name="category">${options(cats.map(c=>[c,c]),e.category||'展会')}</select></label><label>城市 / 地点<input name="city" value="${esc(e.city)}"></label></div><label>官方公告链接<input type="url" required pattern="https?://.+" name="url" placeholder="https://" value="${esc(e.url)}"></label><label>购票 / 报名链接<input type="url" pattern="https?://.+" name="ticket" placeholder="https://" value="${esc(e.ticket)}"></label><label>获票方式<input name="method" placeholder="例如：官方小程序预约、抽签、现场领票" value="${esc(e.method)}"></label><h3>时间节点</h3><small class="sub">时间均按北京时间填写。日期待公布时可以先保存活动。</small><div id="nodelist" class="form">${(e.nodes||[]).map(nodeEdit).join('')}</div><div><button type="button" data-action="addNode">＋ 添加节点</button></div><button class="primary">保存活动</button></form>`);
}
function reminder(index){
  const e=find(active),n=e.nodes[index],base=ts(n);
  modal('设置节点提醒',`<h2>${esc(e.title)}</h2><p>${tag(n)} ${n.date} ${n.time||'· 未公布具体时刻'}</p><form id="alarmform" data-index="${index}" class="form"><label>提前多久提醒<select name="lead">${options([[0,'到点'],[15,'提前 15 分钟'],[60,'提前 1 小时'],[1440,'提前 1 天'],[10080,'提前 1 周']],base-Date.now()>86400000?1440:0)}</select></label>${!n.time?'<label>当天提醒基准时间（北京时间）<input type="time" name="baseTime" required value="09:00"></label>':''}<small class="sub">保存后可导出到系统日历。浏览器提醒需要页面保持打开。</small><button class="primary">保存提醒</button></form>`);
}
function exportAlarm(a){
  const icst=v=>new Date(v).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const txt=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
  const fold=line=>{let out='',len=0;for(const c of line){let size=new TextEncoder().encode(c).length;if(len+size>74){out+='\r\n ';len=1}out+=c;len+=size}return out};
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Xunqi//Calendar//ZH','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+a.uid+'@xunqi.local','DTSTAMP:'+icst(Date.now()),'DTSTART:'+icst(a.base),'DTEND:'+icst(a.base+15*60000),'SUMMARY:'+txt(a.label+' · '+a.title),'DESCRIPTION:'+txt(a.url),'URL:'+txt(a.url),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+txt(a.label+' · '+a.title),'TRIGGER:'+(a.lead?'-PT'+a.lead+'M':'PT0M'),'END:VALARM','END:VEVENT','END:VCALENDAR'];
  const obj=URL.createObjectURL(new Blob([lines.map(fold).join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}));
  const el=document.createElement('a');el.href=obj;el.download='循期-'+a.label+'.ics';el.click();setTimeout(()=>URL.revokeObjectURL(obj),2000);
}
function checkAlarms(){
  const due=alarms.filter(a=>visibleAlarm(a)&&!a.sent&&a.when<=Date.now());if(!due.length)return;
  due.forEach(a=>{a.sent=true;if('Notification'in window&&Notification.permission==='granted'){try{new Notification(a.label,{body:a.title})}catch{}}});
  save('alarms',alarms);if(!$('#modal').open&&page==='saved')render();toast(due.map(a=>a.label+' · '+a.title).join('；'));
}
function acceptCatalog(next){
  let changed=0;
  const incoming=new Map([...next.fixed,...Object.values(next.groups).flat()].map(e=>[e.id,e]));
  for(const id of Object.keys(saved)){const e=incoming.get(id);if(!e)continue;if(fingerprint(saved[id])!==fingerprint(e))changed++;saved[id]=e}
  if(changed){save('saved',saved);toast(`有 ${changed} 项关注活动更新时间线，请核对提醒。`)}
  catalog=next;reviewSubscriptions();
}
async function syncNow(){
  busy=true;render();try{const r=await fetch('/api/sync',{method:'POST'});if(!r.ok)throw Error();const c=await r.json();acceptCatalog(c);toast(c.sources.every(s=>s.ok)?'已完成同步':'部分来源读取失败，已保留上次数据')}catch{toast('本地服务连接失败')}finally{busy=false;render()}
}
async function poll(){if((!live&&!hosted)||busy)return;try{const r=await fetch(hosted?'./catalog.json':'/api/catalog',{cache:'no-cache'});if(!r.ok)return;const c=await r.json();if(JSON.stringify(c.sources)!==JSON.stringify(catalog.sources)){acceptCatalog(c);if(!$('#modal').open&&document.activeElement?.id!=='search')render()}}catch{}}
document.addEventListener('submit',ev=>{
  const f=ev.target;if(!['eventform','alarmform'].includes(f.id))return;ev.preventDefault();const data=new FormData(f);
  if(f.id==='eventform'){
    const id=f.dataset.edit||'local-'+crypto.randomUUID();const nodes=[...f.querySelectorAll('.nodeedit')].map(r=>{const [label,date,time]=[...r.children].map(x=>x.value);return {type:templates[label],label,date,time}});
    const e={id,...Object.fromEntries([...data].map(([k,v])=>[k,v.trim()])),source:'手动收录',nodes};
    if(!e.title||!href(e.url)||(e.ticket&&!href(e.ticket))){toast('请填写名称和有效的网页链接');return}
    if(!allowed(e)){toast('已按偏好排除儿童或亲子活动');return}
    personal=[...personal.filter(x=>x.id!==id),e];save('personal',personal);if(saved[id]){saved[id]=e;save('saved',saved)}
    if(nodes.length)cursor=monthStart(nodes[0].date);render();detail(id);toast('已保存活动');return;
  }
  const e=find(active),n=e.nodes[Number(f.dataset.index)],lead=Number(data.get('lead')),base=ts({...n,time:n.time||data.get('baseTime')}),when=base-lead*60000;
  if(when<Date.now()){toast('所选提醒时间已过，请调整时间');return}
  const key=[e.id,n.label,n.date,n.time||''].join('|'),existing=alarms.find(a=>a.key===key);
  const alarm={key,uid:existing?.uid||crypto.randomUUID(),eventId:e.id,title:e.title,label:n.label,url:e.ticket||e.url,base,when,lead,sent:false};
  alarms=[...alarms.filter(a=>a.key!==key),alarm];save('alarms',alarms);saved[e.id]=e;save('saved',saved);
  modal('提醒已保存',`<p>${esc(e.title)} · ${esc(n.label)}</p><p>${stamp(when)}（北京时间）</p><div class="actions">${btn('ics','导出到系统日历',`class="primary" data-key="${esc(key)}"`)}${'Notification'in window&&Notification.permission==='default'?btn('notify','启用桌面通知'):''}</div><p class="sub">导入 .ics 文件，并确认日历应用已开启通知。</p>`);render();
});
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button,a.brand');if(!b)return;
  if(b.matches('.brand')||b.dataset.page){page=b.dataset.page||'home';render();return}
  if(b.dataset.id){detail(b.dataset.id);return}
  if(b.dataset.day){showDay(b.dataset.day);return}
  const action=b.dataset.action;if(!action)return;
  switch(action){
    case 'pickMonth':cursor.setUTCMonth(Number(b.dataset.month)-1);render();break;
    case 'add':form();break;
    case 'edit':form(find(active));break;
    case 'addNode':$('#nodelist').insertAdjacentHTML('beforeend',nodeEdit());break;
    case 'dropNode':b.closest('.nodeedit').remove();break;
    case 'prev':case 'next':cursor.setUTCMonth(cursor.getUTCMonth()+(action==='prev'?-1:1));limit=60;render();break;
    case 'current':cursor=monthStart(today());render();break;
    case 'calendar':case 'list':mode=action;render();break;
    case 'more':limit+=80;render();break;
    case 'dismiss':$('#modal').close();break;
    case 'star':if(Object.hasOwn(saved,active))delete saved[active];else saved[active]=find(active);save('saved',saved);render();detail(active);break;
    case 'remind':reminder(Number(b.dataset.index));break;
    case 'removeAlarm':alarms=alarms.filter(a=>a.key!==b.dataset.key);save('alarms',alarms);render();break;
    case 'ics':{const a=alarms.find(a=>a.key===b.dataset.key);if(a)exportAlarm(a);break}
    case 'notify':Notification.requestPermission().then(p=>toast(p==='granted'?'桌面通知已启用':'仍可使用页面和系统日历提醒'));break;
    case 'sync':syncNow();break;
  }
});
document.addEventListener('input',ev=>{if(ev.target.id==='search'&&!ev.isComposing){q=ev.target.value;limit=60;const pos=ev.target.selectionStart;render();$('#search').focus();try{$('#search').setSelectionRange(pos,pos)}catch{}}});
document.addEventListener('change',ev=>{if(ev.target.id==='city'){city=ev.target.value;save('calendarCity',city)}else if(ev.target.id==='cat')cat=ev.target.value;else if(ev.target.id==='kind')kind=ev.target.value;else return;limit=60;render()});
$('#modal').addEventListener('click',ev=>{if(ev.target===$('#modal')){const r=ev.target.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)ev.target.close()}});
const interestStore=local('interests',[]),bulletins=local('bulletins',[]);
function fingerprint(e){return JSON.stringify([e.nodes,e.ticket,e.method])}
function matchesInterest(e,term){return searchable(e).includes(term.toLowerCase())}
function reviewSubscriptions(){
  const list=all(),reported=new Set();let count=0,dirty=false;
  for(const rule of interestStore){
    for(const e of list.filter(e=>matchesInterest(e,rule.term))){
      const value=fingerprint(e);if(rule.seen[e.id]===value)continue;
      const fresh=!(e.id in rule.seen);rule.seen[e.id]=value;dirty=true;
      if(!reported.has(e.id)){
        reported.add(e.id);
        bulletins.unshift({id:e.id,title:e.title,value,term:rule.term,at:Date.now(),message:fresh?'新收录':'时间线或票务更新',snapshot:e});count++;
      }
    }
  }
  if(dirty)save('interests',interestStore);
  if(count){bulletins.splice(60);save('bulletins',bulletins);toast(`活动订阅有 ${count} 条更新，可在「我的关注」查看`);if('Notification'in window&&Notification.permission==='granted'){try{new Notification('循期 · 活动订阅更新',{body:bulletins[0].title})}catch{}}}
}
function interestPanel(){
  return `<section class="panel section"><h2>订阅感兴趣的活动</h2><p class="sub">输入活动名、类别或城市。来源新增匹配活动，或已匹配活动更新票务时，消息会出现在这里。</p><form id="interest" class="row"><input name="term" required maxlength="50" placeholder="例如：航展、赛事、上海" aria-label="订阅关键词"><button class="primary">订阅关键词</button></form><div class="actions remhead">${interestStore.map(r=>btn('unsubscribe',esc(r.term)+' ×',`data-term="${esc(r.term)}" aria-label="取消订阅 ${esc(r.term)}"`)).join('')}</div>${bulletins.filter(b=>allowed(b.snapshot||b)).slice(0,12).map(b=>`<button class="listitem" data-news="${esc(b.id)}"><span class="detailsText"><strong>${esc(b.title)}</strong><small>${esc(b.message)} · ${esc(b.term)} · ${stamp(b.at)}</small></span></button>`).join('')}</section>`;
}
document.addEventListener('submit',ev=>{
  if(ev.target.id!=='interest')return;ev.preventDefault();
  const term=new FormData(ev.target).get('term').trim();if(!term)return;
  if(interestStore.some(r=>r.term===term)){toast('已订阅此关键词');return}
  const seen=Object.fromEntries(all().filter(e=>matchesInterest(e,term)).map(e=>[e.id,fingerprint(e)]));
  interestStore.push({term,seen});save('interests',interestStore);render();toast('已订阅，后续新增活动和票务变化将记入我的关注');
});
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.action==='unsubscribe'){const pos=interestStore.findIndex(r=>r.term===b.dataset.term);if(pos>=0)interestStore.splice(pos,1);save('interests',interestStore);render()}
  if(b.dataset.news){const news=bulletins.find(n=>n.id===b.dataset.news);detail(b.dataset.news,news?.snapshot)}
});

if(!local('initializedShenzhen',false)){
  if(!interestStore.some(r=>r.term==='深圳')){
    const seen=Object.fromEntries(all().filter(e=>matchesInterest(e,'深圳')).map(e=>[e.id,fingerprint(e)]));
    interestStore.push({term:'深圳',seen});save('interests',interestStore);
  }
  save('initializedShenzhen',true);
}
render();reviewSubscriptions();checkAlarms();setInterval(checkAlarms,15000);if(live||hosted){poll();setInterval(poll,60000)}

