'use strict';

// Match who the programme is for. Ticket concessions and age restrictions
// also appear on adult performances, so a child mention alone is insufficient.
function isChildActivity(event) {
  const title = (event?.title || '').normalize('NFKC');
  const childTitle = /(?:[儿兒]童(?!不宜|不[得能]|票价)|[亲親]子|幼[儿兒童稚]|少[儿兒]|孩童|小朋友|学龄前|學齡前|童[画畫]室|幼苗[班組组]|[小中][学學]生|[学學]童|少年(?:[班組组]|[鼓樂乐舞蹈]|[合管弦]唱)|\b(?:kids?|children(?:'s)?|toddlers?|preschool(?:ers)?)\b)/i;
  const audience = /(?:专为|專為|特为|特為|面向|对象[为為：:]?|對象[為为：:]?|适合|適合|欢迎|歡迎)\s*(?:[零一二三四五六七八九十\d至到歲岁\-–、及與与和\s]{0,18})(?:[儿兒]童|[亲親]子|幼[儿兒童]|小朋友|[小中][学學]生)/;
  const childAges = /(?:对象|對象|年龄|年齡|適合|适合|招收|欢迎|歡迎)[：:\s]*(\d{1,2})\s*(?:[-–—~至到])\s*(\d{1,2})\s*[岁歲]/g;
  const description = [event?.description, event?.audience].filter(Boolean).join(' ');
  const youthProgramme = /童趣阅读|小读者|绘本阅读|[中小]小学开展|青少年(?:公益市集|街舞|戏曲传习|职业规划)|小小讲解员|红领巾|童心|萌娃/;
  return childTitle.test(title) || youthProgramme.test(title) || audience.test(description) ||
    [...(title + ' ' + description).matchAll(childAges)].some(match => Number(match[2]) <= 17);
}

if (typeof module !== 'undefined') module.exports = isChildActivity;

