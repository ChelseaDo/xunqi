import https from 'node:https';
import { createHash } from 'node:crypto';
import isChildActivity from './audience.js';

const districts = [
  ['nanshan','南山','www.szns.gov.cn','/ztzl/hdrl/','137009'],
  ['futian','福田','www.szft.gov.cn','/xxgk/hdrl/','11172']
];
const cityNews = 'https://wtl.sz.gov.cn/xxgk/qt/gzdt/index.html';
const gzCalendar = 'https://wglj.gz.gov.cn/ggfw/whl/bywhhdpq/index.html';
const shArts = 'https://whlyj.sh.gov.cn/wbzx/';

// The municipal sites require a P-256 handshake. Certificate verification stays enabled.
export function shenzhenText(url){
  return new Promise((resolve,reject)=>{
    const request=https.get(url,{ecdhCurve:'prime256v1',maxVersion:'TLSv1.2',signal:AbortSignal.timeout(25000)},response=>{
      if(response.statusCode!==200){response.resume();reject(Error('HTTP '+response.statusCode));return}
      let body='';response.setEncoding('utf8');
      response.on('data',chunk=>body+=chunk);
      response.on('error',reject);
      response.on('end',()=>resolve(body));
    });
    request.on('error',reject);
  });
}

const plain=html=>String(html||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const day=(year,month,date)=>[year,String(month).padStart(2,'0'),String(date).padStart(2,'0')].join('-');
function localTime(unix){
  if(!Number.isFinite(Number(unix))||Number(unix)<=0)return null;
  const iso=new Date(Number(unix)*1000+8*3600000).toISOString();
  return {date:iso.slice(0,10),time:iso.slice(11,16)};
}
const node=(type,label,date,time='')=>({type,label,date,time});
const posted=date=>node('announce','官方信息发布',date);
function category(title,type=''){
  if(/马拉松|半马|锦标|联赛|公开赛|大奖赛|棋士赛|体育赛|帆船赛/.test(title))return '赛事';
  if(/展览|专题展|画展|特展|艺术展|文博大展/.test(title+type))return '展览';
  if(/市集|灯会|艺术节|文化节|嘉年华/.test(title))return '节庆';
  return '人文';
}
function links(html,base){
  const result=new Map();
  for(const m of html.matchAll(/<a\b[^>]*\shref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
    let u;try{u=new URL(m[1],base)}catch{continue}
    if(u.hostname!==new URL(base).hostname||!/^https?:$/.test(u.protocol))continue;
    u.protocol='https:';
    const title=plain(m[0].match(/\stitle=["']([^"']+)["']/i)?.[1]||m[2]);
    if(title)result.set(u.href,{url:u.href,title});
  }
  return [...result.values()];
}
function raceTimes(text,year){
  const race=text.match(/比赛时间[：:]\s*(\d{4})年(\d{1,2})月(\d{1,2})日(?:[（(][^）)]{1,6}[）)])?\s*(\d{1,2}:\d{2})?/);
  if(!race)return [];
  const nodes=[node('start','比赛开始',day(...race.slice(1,4)),(race[4]||'').padStart(race[4]?5:0,'0'))];
  const windows=/(预报名|报名|查询抽签结果及缴费)时间[：:]\s*(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日\s*(\d{1,2}:\d{2})\s*[至到]\s*(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日\s*(\d{1,2}:\d{2})/g;
  for(const [,name,y,m,d,t,ey,em,ed,et] of text.matchAll(windows)){
    const startYear=Number(y||year);
    nodes.push(node('open',name+'开始',day(startYear,m,d),t.padStart(5,'0')),node('close',name+'截止',day(ey||startYear+(+em<+m?1:0),em,ed),et.padStart(5,'0')));
  }
  return nodes;
}
function districtFeed(raw,area,host){
  const {articles}=JSON.parse(raw);
  if(!Array.isArray(articles)||!articles.length)throw Error('活动日历数据缺失');
  const result=[];
  for(const article of articles){
    const title=plain(article.hdmc||article.title);
    const type=String(article.EXT_hdlx||'');
    if(!title||!article.url?.startsWith('https://'+host+'/'))continue;
    if(/党建|政务|普法|宣传周|志愿服务|消防演练|招聘|集中学习|宣传活动|政治|宪法|应急演练/.test(title))continue;
    if(!/展|演出|文娱|赛事|讲座|体育|音乐|戏剧|美术|文化|电影|阅读|马拉松|市集|摄影|非遗|戏曲|艺术|书法|舞蹈|民俗|音乐节/.test(title+type))continue;
    const description=plain(article.EXT_hdxq||article.abstract);
    if(isChildActivity({title,description})||/红领巾|童心|青少年专场|萌娃|小小讲解员/.test(title))continue;
    const release=article.date;
    const start=localTime(article.EXT_kssj),end=localTime(article.EXT_jzsj);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(release))continue;
    const nodes=[posted(release)],schedule=/文化日历|安排表|活动合集/.test(title);
    const race=raceTimes(description,release.slice(0,4));
    if(race.length)nodes.push(...race);
    else if(!schedule && start && (!end||end.date>=start.date)){
      nodes.push(node('start','官方日历开始',start.date,start.time==='00:00'?'':start.time));
      if(end&&end.date!==start.date)nodes.push(node('end','官方日历结束',end.date,end.time==='00:00'?'':end.time));
    }
    const method=description.match(/报名方式[：:]\s*([^。；;]{2,80})/)?.[1];
    result.push({id:'sz-'+area+'-'+article.id,title,city:'深圳',venue:plain(article.EXT_hdjbdz)||area+'区',category:category(title,type),source:'深圳'+area+'区政府',url:article.url,description:description.slice(0,550),nodes,method:method||(schedule?'打开官方排期查看各场入场安排。':'入场、报名或预约方式见官方原文。')});
  }
  return result;
}

function cityReports(html){
  const articles=links(html,cityNews).filter(a=>/\/gzdt\/content\/post_\d+\.html$/.test(a.url));
  if(!articles.length)throw Error('未读到栏目文章');
  return articles.flatMap(({url,title})=>{
    const published=html.match(new RegExp(url.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')+'["\\x27][\\s\\S]{0,650}?(20\\d\\d-\\d\\d-\\d\\d)'))?.[1];
    title=title.replace(/\s*20\d\d-\d\d-\d\d$/,'');
    if(!published||!/开赛|启幕|开跑|开枰|即将|开幕|启动|开票/.test(title)||!/马拉松|演出季|艺术|戏剧|创意|棋士赛|读书月|大奖赛|文化节|音乐节|博览会/.test(title))return [];
    const nodes=[posted(published)];
    const begins=title.match(/(?:(\d{1,2})月|本月)(\d{1,2})日(?:在.{0,18}?)?(?:启幕|开跑|开枰|开幕|开赛)/);
    if(begins)nodes.push(node('start','活动开始',day(published.slice(0,4),begins[1]||published.slice(5,7),begins[2])));
    return [{id:'sz-report-'+url.match(/post_(\d+)/)[1],title,url,source:'深圳市文化广电旅游体育局',city:'深圳',category:category(title),nodes,method:'查看官方报道中的参与指引。'}];
  });
}
function guangzhou(html){
  const articles=links(html,gzCalendar).filter(a=>/主要文化活动排期/.test(a.title)&&/post_\d+\.html$/.test(a.url));
  if(!articles.length)throw Error('排期目录读取失败');
  return articles.slice(0,3).map(({url,title})=>{
    const loc=html.indexOf(url.replace('https:','http:'));
    const date=loc>=0?html.slice(loc,loc+900).match(/20\d\d-\d\d-\d\d/)?.[0]:null;
    return {id:'gz-plan-'+url.match(/post_(\d+)/)[1],title,url,source:'广州市文化广电旅游局',city:'广州',category:'人文',nodes:date?[posted(date)]:[],method:'打开官方原文，下载广州图书馆或市文化馆的月度排期附件，按具体场次查询报名方式。'};
  });
}
function shanghaiShows(html,url){
  const published=html.match(/name="PubDate"\s+content="(\d{4}-\d{2}-\d{2})/)?.[1];
  if(!published)return [];
  const paragraphs=[...html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)].map(m=>({text:plain(m[1]),bold:/^\s*<strong>/i.test(m[1])})).filter(p=>p.text);
  const events=[];let titles=[];
  for(let i=0;i<paragraphs.length;i++){
    const p=paragraphs[i];if(p.bold){if(!paragraphs[i-1]?.bold)titles=[];titles.push(p.text)}
    const dates=p.text.match(/^展期[：:]\s*(即日起|(\d{4})年(\d+)月(\d+)日)\s*[至到—-]\s*(\d{4})年(\d+)月(\d+)日/);
    if(!dates||!titles.length)continue;
    const following=paragraphs.slice(i+1,i+5).map(p=>p.text);
    const venue=following[0]?.match(/^地点[：:]\s*(.+)/)?.[1];if(!venue)continue;
    const title=titles.join(' · ');titles=[];
    const nodes=[posted(published),node('end','展览结束',day(...dates.slice(5,8)))];
    if(dates[2])nodes.push(node('start','展览开始',day(...dates.slice(2,5))));
    const id='sh-exhibit-'+createHash('sha256').update(title+'|'+venue+'|'+nodes[1].date).digest('hex').slice(0,16);
    const price=following.find(p=>/^票价[：:]/.test(p))?.replace(/^票价[：:]\s*/,'')||'';
    events.push({id,title,venue,city:'上海',source:'上海市文化和旅游局',url,price,category:'展览',nodes,schedule:p.text,method:'参观及预约安排见官方展讯。'});
  }
  return events;
}
export function tourismSources(get,previous){
  return [
    ...districts.map(([key,area,host,path,feed])=>({key,name:'深圳'+area+'区 · 活动日历',url:'https://'+host+path,run:async()=>districtFeed(await get(key,'https://'+host+'/postmeta/i/'+feed+'.json'),area,host)})),
    {key:'szculture',name:'深圳市文广旅体局 · 活动报道',url:cityNews,run:async()=>cityReports(await get('szculture',cityNews))},
    {key:'gzplan',name:'广州文旅局 · 月度文化排期',url:gzCalendar,run:async()=>guangzhou(await get('gzplan',gzCalendar))},
    {key:'shculture',name:'上海文旅局 · 文博展讯',url:shArts,run:async()=>{
      const index=await get('shculture',shArts);
      const articles=links(index,shArts).filter(a=>/\/wbzx\/\d{8}\/\w+\.html/.test(a.url));
      if(!articles.length)throw Error('文博目录读取失败');
      const candidates=articles.filter(a=>/展览|文博大展|看展|特展/.test(a.title)&&!isChildActivity(a)).slice(0,5);
      const groups=await Promise.all(candidates.map(async a=>shanghaiShows(await get('sh-'+a.url.split('/').at(-1),a.url),a.url)));
      const scanned=new Set(candidates.map(a=>a.url));
      const retained=(previous?.groups?.shculture||[]).filter(e=>!scanned.has(e.url));
      return [...new Map([...retained,...groups.flat()].map(e=>[e.id,e])).values()];
    }}
  ];
}
