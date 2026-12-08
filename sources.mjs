import { readFile, writeFile, rename } from 'node:fs/promises';
import isChildActivity from './audience.js';
import { seasons } from './seasons.mjs';
import { tourismSources, shenzhenText } from './tourism.mjs';
import { companySources } from './company-events.mjs';

const base = 'https://www.lcsd.gov.hk/datagovhk/event/';
export const snapshot = new URL('./catalog.js', import.meta.url);
const fairs = [['toy','hktoyfair'], ['wine','hkwinefair'], ['book','hkbookfair']];
const airshow = {
  id:'airshow-zhuhai-2026', title:'第十六届中国航展 · 珠海航展', category:'航展', city:'珠海', source:'珠海市政府 · 手工核验', venue:'珠海国际航展中心、莲洲及高栏展区', url:'https://www.zhuhai.gov.cn/hd/rdhy/content/post_3950129.html', ticket:'https://www.damai.cn/', method:'航展门票由大麦 App 实名销售，请在 App 搜索“中国航展”。高栏海上展区免费，须按官方安排线上预约。', description:'首轮开票后分批放票。下列日期取自票务政策发布会，各展区开放日不同。该公告未列出专业日报名截止时间。',nodes:[
    milestone('announce','票务政策官宣','2026-10-16'),milestone('open','公众门票首轮开售','2026-10-19','12:00'),
    milestone('start','高栏展区开放','2026-12-07'),milestone('start','莲洲展区开放','2026-12-08'),milestone('end','莲洲展区结束','2026-12-10'),milestone('start','航展中心公众日开始','2026-12-11'),milestone('end','高栏展区结束','2026-12-11'),milestone('end','航展中心公众日结束','2026-12-13')
  ]
};
const field = (s,key) => s.match(new RegExp('<'+key+'><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></'+key+'>','i'))?.[1]?.trim() || '';
const blocks = (s,tag) => [...s.matchAll(new RegExp('<'+tag+' id="(\\d+)">([\\s\\S]*?)</'+tag+'>','g'))].map(m=>[m[1],m[2]]);
const clean = s=>s.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').trim();
const safeURL = s=>{try {const u=new URL(s); return ['https:','http:'].includes(u.protocol)?u.href:''} catch{return ''}};
function milestone(type,label,date,time=''){return {type,label,date,time}}
function lcsd([events,dates,venues]){
  const dayMap=new Map(blocks(dates,'event').map(([id,s])=>[id,[...new Set([...s.matchAll(/<indate><!\[CDATA\[(20\d{2})(\d{2})(\d{2})\]\]>/g)].filter(m=>Number(m[1])<2090).map(m=>m.slice(1,4).join('-')))].sort()]));
  const placeMap=new Map(blocks(venues,'venue').map(([id,s])=>[id,field(s,'venuec')]));
  if(!dayMap.size||!placeMap.size)throw Error('场次或场地数据格式变化');
  const out=[];
  for(const [id,s] of blocks(events,'event')){
    const title=clean(field(s,'titlec')), days=dayMap.get(id)||[];
    if(!title||!days.length)continue;
    const price=clean(field(s,'pricec')), url=safeURL(field(s,'urlc')), ticket=safeURL(field(s,'tagenturlc'));
    const nodes=[], sale=field(s,'saledate').slice(0,10);
    if(/^\d{4}-\d\d-\d\d$/.test(sale))nodes.push(milestone('open','公众开票',sale));
    nodes.push(milestone('start',days.length>1?'首场 / 开始':'活动举办',days[0]));
    if(days.length>1)nodes.push(milestone('end','末场 / 结束',days.at(-1)));
    const category=/展覽|展览|畫展|書畫展|作品展|攝影展/.test(title)?'展览':/比賽|錦標賽|馬拉松/.test(title)?'赛事':'人文';
    const description=clean(field(s,'descc')), audience=clean(field(s,'agelimitc'));
    if(isChildActivity({title,description,audience})||isChildActivity({title:field(s,'titlee')})){
      out.push({id:'lc-'+id,childAudience:true});
      continue;
    }
    out.push({id:'lc-'+id,title,category,city:'香港',venue:placeMap.get(field(s,'venueid'))||'香港',source:'香港康文署',url:url||base+'events.xml',sourceURL:base+'events.xml',ticket,price,method:ticket?'通过官方列出的票务渠道办理':/免費/.test(price)?'免费活动，入场安排见活动原文':'入场或购票安排见活动原文',description:description.slice(0,550),audience,schedule:clean(field(s,'predateC')),nodes});
  }
  if(!out.length)throw Error('活动清单为空');
  return out;
}
function fair(html,key,slug){
  const url='https://www.hktdc.com/event/'+slug+'/tc';
  const d=JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1]||'{}').props?.pageProps?.siteSettings;
  if(!d?.wins_event_start_datetime||!d?.wins_event_end_datetime)throw Error('展期未能核验');
  const title=clean(html.match(/<title[^>]*>(.*?)<\/title>/i)?.[1]||d.wins_event_name);
  const start=d.wins_event_start_datetime.slice(0,10), end=d.wins_event_end_datetime.slice(0,10);
  const ticket=html.includes('href="'+url+'/visitor-pre-registration"')?url+'/visitor-pre-registration':'';
  const nodes=[milestone('start','展览开展',start),milestone('end','展览结束',end)];
  const regEnd=d.aor_form_registration_end_datetime, regStart=d.aor_form_registration_start_datetime;
  if(ticket && regEnd && regStart && regEnd.slice(0,10)>=start && regEnd.slice(0,10)<=end && regStart<regEnd){
    nodes.push(milestone('open','买家登记开始',regStart.slice(0,10),regStart.slice(11,16)),milestone('close','买家登记截止',regEnd.slice(0,10),regEnd.slice(11,16)));
  }
  return [{id:'tdc-'+key+'-'+start.slice(0,4),title,category:'展会',city:'香港',venue:'香港',source:'香港贸发局',url,ticket,method:ticket?'通过展会官网办理买家预先登记':'参观资格及入场方式见展会官网',nodes}];
}
async function fetchText(url){
  if(['www.szns.gov.cn','www.szft.gov.cn','wtl.sz.gov.cn'].includes(new URL(url).hostname))return shenzhenText(url);
  const r=await fetch(url,{signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error('HTTP '+r.status);
  return r.text();
}
function ciie(html){
  const title=html.match(/class="u-tt">距\s*([^<]+)</)?.[1]?.trim();
  const dates=html.match(/class="u-date">(\d{4})年(\d{1,2})月(\d{1,2})[-至](\d{1,2})日</);
  if(!title||!dates)throw Error('官网展期格式变化');
  const [,year,month,first,last]=dates;
  const day=d=>[year,month.padStart(2,'0'),d.padStart(2,'0')].join('-');
  return [{id:'ciie-'+year,title,category:'展会',city:'上海',venue:'上海',source:'中国国际进口博览局',url:'https://www.ciie.org/zbh/',ticket:html.includes('/ciie/f/visitor/pre-book')?'https://www.ciie.org/ciie/f/visitor/pre-book':'',method:'通过官网参观预登记入口查看适用届次、资质及入场要求。',nodes:[milestone('start','展会开始',day(first)),milestone('end','展会结束',day(last))]}];
}
function zhuhai(html,prior=[]){
  const result=new Map(prior.map(e=>[e.id,e]));
  const articles=[...html.matchAll(/\[(\d{4}-\d{2}-\d{2})\]\s*<\/span>\s*<a href="(https:\/\/www\.zhuhai\.gov\.cn\/hd\/rdhy\/content\/post_(\d+)\.html)" title="([^"]+)"/g)];
  if(!articles.length)throw Error('未读到政府栏目索引');
  for(const [,published,url,id,title] of articles){
    if(!/展|马拉松|锦标赛|艺术节|音乐节|灯会|文化节|龙舟|花节|观鸟节/.test(title))continue;
    const day=title.match(/(\d{1,2})月(\d{1,2})日(开幕|开赛|启幕|开票|开售|开启报名)/);
    if(!day)continue;
    let year=Number(published.slice(0,4));
    if(published.slice(5,7)==='12'&&day[1]==='1')year++;
    const date=[year,day[1].padStart(2,'0'),day[2].padStart(2,'0')].join('-');
    result.set('zh-'+id,{id:'zh-'+id,title,category:/锦标赛|马拉松|龙舟/.test(title)?'赛事':/展/.test(title)?'展会':'节庆',city:'珠海',source:'珠海市政府',url,ticket:'',method:'请查看市政府原文中的入场或预约指引。',nodes:[milestone('announce','官方报道发布',published),milestone(/开票|开售|报名/.test(day[3])?'open':'start',day[3],date)]});
  }
  return [...result.values()];
}
export async function readCatalog(){
  const s=await readFile(snapshot,'utf8');return JSON.parse(s.slice(s.indexOf('=')+1).trim());
}
export async function sync(previous, get=async(_key,url)=>fetchText(url)){
  const specs=[{key:'lcsd',name:'香港康文署',url:base+'events.xml',run:async()=>lcsd(await Promise.all([['lcsd_events','events.xml'],['dates','eventDates.xml'],['venues','venues.xml']].map(([k,p])=>get(k,base+p))))},
    ...tourismSources(get,previous),
    ...companySources(get),
    {key:'zhuhai',name:'珠海市政府 · 热点回应',url:'https://www.zhuhai.gov.cn/hd/rdhy/index.html',run:async()=>zhuhai(await get('zhlist','https://www.zhuhai.gov.cn/hd/rdhy/index.html'),previous?.groups?.zhuhai)},
    {key:'ciie',name:'中国国际进口博览局',url:'https://www.ciie.org/zbh/',run:async()=>ciie(await get('ciie','https://www.ciie.org/zbh/'))},
    ...fairs.map(([key,slug])=>({key,name:'香港贸发局 · '+({toy:'玩具展',wine:'美酒展',book:'书展'}[key]),url:'https://www.hktdc.com/event/'+slug+'/tc',run:async()=>fair(await get(key,'https://www.hktdc.com/event/'+slug+'/tc'),key,slug)}))];
  const results=await Promise.allSettled(specs.map(x=>x.run()));
  const hidden=new Set(previous?.excludedIds||[]);
  const now=new Date().toISOString(),catalog={groups:{},sources:[],fixed:[airshow],seasons};
  specs.forEach(({key,name,url},i)=>{
    const result=results[i], old=previous?.sources?.find(s=>s.key===key), ok=result.status==='fulfilled';
    catalog.groups[key]=(ok?result.value:(previous?.groups?.[key]||[])).filter(event=>{
      if(event.childAudience||isChildActivity(event)){hidden.add(event.id);return false}
      hidden.delete(event.id);return true;
    });
    catalog.sources.push({key,name,url,ok,checked:now,updated:ok?now:old?.updated||'',count:catalog.groups[key].length});
  });
  catalog.excludedIds=[...hidden];
  const tmp=new URL('./catalog.tmp',import.meta.url);
  await writeFile(tmp,'window.CATALOG = '+JSON.stringify(catalog));
  await rename(tmp,snapshot);
  return catalog;
}
