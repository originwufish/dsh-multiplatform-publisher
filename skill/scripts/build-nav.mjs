#!/usr/bin/env node
// 生成一个纯静态导航页：扫出目录下所有成品包，一键跳到各平台产物
// 用法：node scripts/build-nav.mjs demo/dist-full [-o 预览导航.html]
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const distDir = path.resolve(args[0] || 'dist');
const outName = args[1] && !args[1].startsWith('-') ? args[1] : '预览导航.html';

if (!fs.existsSync(distDir)) {
  console.error(`目录不存在：${distDir}`);
  process.exit(1);
}

const PLATFORMS = [
  ['wechat', '公众号', (d) => ['preview.html', 'article.html']],
  ['csdn', 'CSDN', (d) => ['article.md']],
  ['juejin', '掘金', (d) => ['article.md']],
  ['zhihu', '知乎', (d) => ['article.md']],
  ['xhs', '小红书', (d) => ['note.txt']],
  ['gpages', 'Pages', null],
];

const packages = fs.readdirSync(distDir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(distDir, e.name, 'manifest.json')))
  .map((e) => {
    const dir = e.name;
    const manifest = JSON.parse(fs.readFileSync(path.join(distDir, dir, 'manifest.json'), 'utf8'));
    let title = '';
    const wxMeta = path.join(distDir, dir, 'wechat', 'meta.json');
    if (fs.existsSync(wxMeta)) title = JSON.parse(fs.readFileSync(wxMeta, 'utf8')).title || '';
    const links = [];
    for (const [id, label, files] of PLATFORMS) {
      const pdir = path.join(distDir, dir, id);
      if (!fs.existsSync(pdir)) continue;
      if (id === 'wechat') {
        if (fs.existsSync(path.join(pdir, 'preview.html'))) {
          links.push({ label: '公众号 · 预览', href: `${dir}/wechat/preview.html`, main: true });
          links.push({ label: '公众号 · 成稿', href: `${dir}/wechat/article.html` });
        }
      } else if (id === 'xhs') {
        links.push({ label: '小红书 · 笔记', href: `${dir}/xhs/note.txt` });
        const shot = path.join(pdir, 'screens', '01.png');
        if (fs.existsSync(shot)) links.push({ label: '小红书 · 图', href: `${dir}/xhs/screens/01.png` });
      } else if (id === 'gpages') {
        const f = fs.readdirSync(pdir).find((n) => n.endsWith('.md'));
        if (f) links.push({ label: 'GitHub Pages', href: `${dir}/gpages/${f}` });
      } else if (fs.existsSync(path.join(pdir, 'article.md'))) {
        links.push({ label, href: `${dir}/${id}/article.md` });
      }
    }
    const bundle = fs.readdirSync(path.join(distDir, dir)).find((n) => n.endsWith('-五平台成稿.md'));
    if (bundle) links.push({ label: '五平台合订稿', href: `${dir}/${encodeURIComponent(bundle)}` });
    if (!links.length) return null;
    return { dir, title: title || manifest.name || dir, links };
  })
  .filter(Boolean);

const card = (p) => `
  <section>
    <h2>${p.title}</h2>
    <div class="meta"><code>${p.dir}/</code></div>
    <div class="row">
      ${p.links.map((l) => `<a class="${l.main ? 'main' : ''}" href="${l.href}">${l.label}</a>`).join('\n      ')}
    </div>
  </section>`;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>成品导航</title>
<style>
  :root { --bg:#0f1115; --card:#171a21; --line:#262b36; --fg:#e8eaf0; --dim:#8a93a6; --acc:#4ade80; }
  * { box-sizing:border-box; }
  body { margin:0; padding:40px 24px 80px; background:var(--bg); color:var(--fg);
         font:15px/1.7 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif; }
  .wrap { max-width:1080px; margin:0 auto; }
  h1 { font-size:26px; margin:0 0 6px; letter-spacing:-.3px; }
  .sub { color:var(--dim); font-size:13px; margin-bottom:32px; }
  section { background:var(--card); border:1px solid var(--line); border-radius:12px;
            padding:20px 22px; margin-bottom:18px; }
  h2 { font-size:16px; margin:0 0 4px; }
  .meta { color:var(--dim); font-size:12.5px; margin-bottom:16px; }
  .row { display:flex; flex-wrap:wrap; gap:8px; }
  a { display:inline-flex; align-items:center; gap:6px; text-decoration:none; color:var(--fg);
      border:1px solid var(--line); background:#1d222b; border-radius:8px; padding:7px 12px; font-size:13px; }
  a:hover { border-color:var(--acc); color:var(--acc); }
  a.main { border-color:#2f4a3a; background:#16261d; }
  a.main:hover { border-color:var(--acc); }
  .note { color:var(--dim); font-size:12.5px; margin-top:14px; }
  code { background:#1d222b; padding:1px 5px; border-radius:4px; font-size:12.5px; color:#c7d2e0; }
</style>
</head>
<body>
<div class="wrap">
  <h1>成品导航</h1>
  <div class="sub">同一份源稿，各平台产物。绿框是公众号手机预览，最直观。</div>
${packages.map(card).join('\n')}
  <div class="note">公众号 <code>preview.html</code> 为 430px 手机预览；<code>article.html</code> 是全选复制粘进公众号编辑器的版本。</div>
</div>
</body>
</html>
`;

const outFile = path.join(distDir, outName);
fs.writeFileSync(outFile, html, 'utf8');
console.log(`已生成 ${outFile}（${packages.length} 个包）`);