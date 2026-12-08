const jiuzhai = 'https://www.jiuzhai.com/about/jiuzhai-valley';
const linzhi = 'https://wlj.linzhi.gov.cn/lzslyfzwyh/c103820/';
const places = [
  ['ginkgo','腾冲','固东镇银杏村','村落里的金黄银杏',[11],'11 月','沿村巷走进古银杏树下，金色树冠与院墙、屋瓦相映。叶色会随当年气温和风雨提前或推迟。','按你的 11 月线索整理 · 腾冲市政府入口','https://www.tengchong.gov.cn/'],
  ['azalea','林芝','色季拉山','沿山坡追高山杜鹃',[5,6],'5–6 月','沿海拔升高，杜鹃次第开放。山下花期将过时，更高处可能正好。','林芝市文化和旅游局',linzhi+'202104/544fd1b65e1e48e7b6e68dfe8b92053b.shtml'],
  ['forest','林芝','波密岗云杉林','在云杉林里避暑',[6,7,8],'夏季，约 6–8 月','沿林间步道看高大的云杉，夏天适合把这段林荫路安排进行程。','林芝市文化和旅游局',linzhi+'202608/aa25b1dfb9ed42c8a416aef94918bff3.shtml'],
  ['autumn','九寨沟','四川阿坝 · 九寨沟景区','彩林映在海子里',[9,10,11],'秋季，约 9–11 月','晴朗少风时，红黄相间的山林倒映在海子里。不同海拔变色时间有先后。','九寨沟风景名胜区管理局',jiuzhai],
  ['ice','九寨沟','四川阿坝 · 九寨沟景区','看冰瀑和蓝色冰纹',[12,1,2],'冬季，约 12 月至次年 2 月','降温后，瀑布边缘逐渐结冰，湖面有机会出现蓝色冰纹。出发前可查景区当日开放路线。','九寨沟风景名胜区管理局',jiuzhai],
  ['peach','九寨沟','四川阿坝 · 沟内山脚','山脚的野桃花',[3,4,5],'春季，约 3–5 月','高处可能还有积雪时，沟内低处的野桃花已开始开放，可沿湖边找花影。','九寨沟风景名胜区管理局',jiuzhai],
  ['sakura','东京','日本东京','春天的第一轮樱花',[3],'3 月下旬','天气回暖后东京通常从三月下旬进入赏樱时段，可以按当年的开花预报安排公园散步。','日本国家旅游局','https://www.japan.travel/en/guide/march/']
];
export const seasons = places.map(([id,city,venue,title,months,window,description,source,url]) => ({
  id:'season-'+id, city, venue, title, months, window, description, source, url,
  category:'风景', nodes:[]
}));
