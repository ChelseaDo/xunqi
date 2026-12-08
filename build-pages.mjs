import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readCatalog, sync } from './sources.mjs';

let catalog = await readCatalog();
const previousSite = process.env.PAGES_URL;
if (previousSite) {
  const response = await fetch(previousSite.replace(/\/$/, '') + '/catalog.json', {signal: AbortSignal.timeout(30000)});
  if (response.ok) catalog = await response.json();
  else if (response.status !== 404) throw Error('上次发布的数据读取失败：' + response.status);
}
if (!process.argv.includes('--snapshot')) {
  catalog = await sync(catalog);
  for (const source of catalog.sources) {
    console.log(source.name, source.ok ? '已更新' : '保留快照', source.count);
  }
}
const output = process.env.PAGES_OUTPUT || '_site';
await mkdir(output, {recursive: true});
for (const file of ['style.css','app.js','audience.js']) {
  await copyFile(new URL(file, import.meta.url), join(output, file));
}
const html = await readFile(new URL('index.html', import.meta.url), 'utf8');
await writeFile(join(output, 'index.html'), html.replace('<html lang=', '<html data-hosting="pages" lang='));
const data = JSON.stringify(catalog);
await writeFile(join(output, 'catalog.json'), data);
await writeFile(join(output, 'catalog.js'), 'window.CATALOG = ' + data);

