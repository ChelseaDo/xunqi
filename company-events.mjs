import { createHash } from 'node:crypto';

const tencentURL='https://cloud.tencent.com/developer/salon/activities';
const huaweiURL='https://e.huawei.com/cn/events';
const aliURL='https://yunqi.aliyun.com/';
const expoURL='https://www.szcec.com/szcec/cn-schedule/zl/index.html';
const text=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&ldquo;|&rdquo;/g,'"').replace(/\s+/g,' ').trim();
const idFor=s=>createHash('sha256').update(s).digest('hex').slice(0,16);
const date=(y,m,d)=>[y,String(+m).padStart(2,'0'),String(+d).padStart(2,'0')].join('-');
const milestone=(type,label,date,time='')=>({type,label,date,time});
function localStamp(seconds){return new Date((seconds+28800)*1000).toISOString().slice(0,16).split('T')}

function tencent(html){
  const json=html.match(/window\.\$render\((\{[\s\S]*?\})\);\s*<\/script>/)?.[1];
  const list=JSON.parse(json||'{}').activityData?.list;
  if(!Array.isArray(list))throw Error('腾讯活动列表无法读取');
  const cards=new Map();
  for(const m of html.matchAll(/<a href="(https:\/\/cloud\.tencent\.com\/developer\/salon\/(?:salon|live)-(\d+))"[^>]*class="com-2-activity-panel[^"]*"[^>]*>([\s\S]*?)<\/a>/g)){
    cards.set(Number(m[2]),{url:m[1],status:text(m[3].match(/class="mark-cnt">([^<]+)/)?.[1])});
  }
  return list.flatMap(({id,basicInfo:info})=>{
    const card=cards.get(id);
    if(!card||!info?.beginTime)return [];
    const [start,time]=localStamp(info.beginTime);
    const nodes=[milestone('start','活动开始',start,time)];
    if(info.endTime){const [end,t]=localStamp(info.endTime);nodes.push(milestone('end','活动结束',end,t))}
    return [{id:'tencent-'+id,title:info.title,city:(info.cityName||'').replace(/市$/,''),venue:info.customPlace||info.place,category:'企业活动',source:'腾讯云开发者社区',url:card.url,ticket:/报名中|立即报名/.test(card.status)?card.url:'',status:card.status,
      method:[card.status,'报名与审核要求请查看官方活动页'].filter(Boolean).join(' · '),description:text(info.intro).slice(0,380),nodes}];
  });
}

function huawei(html){
  const events=[];
  for(const m of html.matchAll(/<a\b([^>]*class="timeline-card"[^>]*)>([\s\S]*?)<\/a>/gi)){
    const body=m[2],target=m[1].match(/href="([^"]+)"/)?.[1];
    const dates=body.match(/data-date="(\d{4}\/\d\d\/\d\d)(?:,(\d{4}\/\d\d\/\d\d))?"/);
    const title=text(body.match(/<h3[^>]*>([\s\S]+?)<\/h3>/)?.[1]);
    if(!title||!dates||!target)continue;
    const url=new URL(target,huaweiURL);if(url.protocol!=='https:'||!url.hostname.endsWith('.huawei.com'))continue;
    const location=text(body.match(/icon-dituicon"><\/span>\s*<span>([^<]+)<\/span>/)?.[1]);
    const start=dates[1].replaceAll('/','-'),end=dates[2]?.replaceAll('/','-');
    const nodes=[milestone('start','活动开始',start)];
    if(end&&end!==start)nodes.push(milestone('end','活动结束',end));
    events.push({id:'huawei-'+idFor(url.href+start.slice(0,4)),title,city:location.split(/[·•]/).at(-1),venue:location,source:'华为企业业务',category:'企业活动',url:url.href,method:'参会资格及登记方式见官方活动专题。',nodes});
  }
  if(!events.length)throw Error('华为展会日程读取失败');
  return events;
}

function aliyun(html){
  const desc=html.match(/property="og:description"\s+content="([^"]+)"/)?.[1]||'';
  const m=desc.match(/(20\d\d)云栖大会.{0,15}?(\d{1,2})[.月](\d{1,2})日?\s*[-至—]\s*(\d{1,2})[.月](\d{1,2})日?在([^，。]{2,10}?)(?:召开|举办|举行)/);
  if(!m)throw Error('云栖大会展期格式变化');
  const [,year,month,first,endMonth,last,city]=m;
  return [{id:'aliyun-yunqi-'+year,title:year+'云栖大会',city,category:'企业活动',source:'阿里云 · 云栖大会',url:aliURL,method:'参会登记和展览安排见大会官网。',nodes:[milestone('start','大会开始',date(year,month,first)),milestone('end','大会结束',date(year,endMonth,last))]}];
}

function exhibitions(html){
  const year=html.match(/(20\d\d)年深圳会展中心展览计划表/)?.[1];
  if(!year)throw Error('会展中心年度排期缺失');
  const events=[];
  for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>text(m[1]));
    if(cells.length!==4||!/^\d+$/.test(cells[0]))continue;
    const [,title,range]=cells;
    const m=range.match(/^(\d+)月(\d+)日(?:\s*[-至—]\s*(\d+)月(\d+)日)?$/);
    if(!m||!title)continue;
    const start=date(year,m[1],m[2]),nodes=[milestone('start','展览开展',start)];
    if(m[3])nodes.push(milestone('end','展览结束',date(Number(year)+Number(+m[3]<+m[1]),m[3],m[4])));
    events.push({id:'szcec-'+year+'-'+idFor(title+'|'+cells[0]),title,city:'深圳',venue:'深圳会展中心（福田）',category:'展会',source:'深圳会展中心',url:expoURL+'#yue'+String(+m[1]).padStart(2,'0'),nodes,method:'场馆公布的是计划展期。参观资格与购票请查看排期表中对应展会的主办方信息。'});
  }
  if(!events.length)throw Error('会展中心排期为空');
  return events;
}

export function companySources(get){
  return [
    ['tencent','腾讯云 · 开发者活动',tencentURL,tencent],
    ['aliyun','阿里云 · 云栖大会',aliURL,aliyun],
    ['huawei','华为企业业务 · 展会活动',huaweiURL,huawei],
    ['szcec','深圳会展中心 · 展览排期',expoURL,exhibitions]
  ].map(([key,name,url,parse])=>({key,name,url,run:async()=>parse(await get(key,url))}));
}
