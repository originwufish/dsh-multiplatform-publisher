#!/usr/bin/env node
// 生成一个纯静态导航页：扫出目录下所有成品包，公众号给缩略图，点开弹窗看整页
// 用法：node scripts/build-nav.mjs demo/dist-full [输出文件名]
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const distDir = path.resolve(args[0] || 'dist');
const outName = args[1] && !args[1].startsWith('-') ? args[1] : '预览导航.html';

if (!fs.existsSync(distDir)) {
  console.error(`目录不存在：${distDir}`);
  process.exit(1);
}

const packages = fs.readdirSync(distDir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(distDir, e.name, 'manifest.json')))
  .map((e) => {
    const dir = e.name;
    const manifest = JSON.parse(fs.readFileSync(path.join(distDir, dir, 'manifest.json'), 'utf8'));
    let title = '';
    const wxMeta = path.join(distDir, dir, 'wechat', 'meta.json');
    if (fs.existsSync(wxMeta)) title = JSON.parse(fs.readFileSync(wxMeta, 'utf8')).title || '';

    const links = [];
    const has = (p) => fs.existsSync(path.join(distDir, dir, p));
    if (has('wechat/article.html')) {
      links.push({ label: '公众号 · 成稿', href: `${dir}/wechat/article.html` });
    }
    if (has('csdn/article.md')) links.push({ label: 'CSDN', href: `${dir}/csdn/article.md` });
    if (has('juejin/article.md')) links.push({ label: '掘金', href: `${dir}/juejin/article.md` });
    if (has('zhihu/article.md')) links.push({ label: '知乎', href: `${dir}/zhihu/article.md` });
    if (has('xhs/note.txt')) links.push({ label: '小红书 · 笔记', href: `${dir}/xhs/note.txt` });
    if (has('xhs/screens/01.png')) links.push({ label: '小红书 · 图', href: `${dir}/xhs/screens/01.png` });
    const gp = has('gpages') ? fs.readdirSync(path.join(distDir, dir, 'gpages')).find((n) => n.endsWith('.md')) : null;
    if (gp) links.push({ label: 'GitHub Pages', href: `${dir}/gpages/${gp}` });
    const bundle = fs.readdirSync(path.join(distDir, dir)).find((n) => n.endsWith('-五平台成稿.md'));
    if (bundle) links.push({ label: '五平台合订稿', href: `${dir}/` + encodeURIComponent(bundle) });

    return {
      dir,
      title: title || manifest.name || dir,
      preview: has('wechat/preview.html') ? `${dir}/wechat/preview.html` : null,
      links,
    };
  });

const card = (p) => `
  <section>
    ${p.preview ? `<div class="thumb" data-src="${p.preview}" data-title="${p.title.replace(/"/g, '&quot;')}" title="点击看整页">
      <iframe src="${p.preview}" scrolling="no" tabindex="-1"></iframe>
      <span class="hint">点击看整页</span>
    </div>` : ''}
    <div class="body">
      <h2>${p.title}</h2>
      <div class="meta"><code>${p.dir}/</code></div>
      <div class="row">
        ${p.links.map((l) => `<a href="${l.href}">${l.label}</a>`).join('\n        ')}
      </div>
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
  section { display:flex; align-items:flex-start; gap:22px; background:var(--card); border:1px solid var(--line);
            border-radius:12px; padding:18px; margin-bottom:18px; }
  .body { flex:1; min-width:0; padding-top:4px; }
  h2 { font-size:16px; margin:0 0 4px; }
  .meta { color:var(--dim); font-size:12.5px; margin-bottom:16px; }
  .row { display:flex; flex-wrap:wrap; gap:8px; }
  a { display:inline-flex; align-items:center; text-decoration:none; color:var(--fg);
      border:1px solid var(--line); background:#1d222b; border-radius:8px; padding:7px 12px; font-size:13px; }
  a:hover { border-color:var(--acc); color:var(--acc); }

  .thumb { position:relative; flex:0 0 156px; width:156px; height:400px; overflow:hidden;
           border:1px solid var(--line); border-radius:8px; background:#fff; cursor:zoom-in; }
  .thumb iframe { width:430px; height:1800px; border:0; transform:scale(.363); transform-origin:0 0;
                  pointer-events:none; }
  .thumb .hint { position:absolute; left:8px; bottom:8px; background:rgba(15,17,21,.78); color:#fff;
                 font-size:11.5px; padding:3px 8px; border-radius:6px; backdrop-filter:blur(4px); }
  .thumb:hover { border-color:var(--acc); }

  #modal { position:fixed; inset:0; background:rgba(0,0,0,.75); display:none;
           align-items:center; justify-content:center; z-index:50; padding:24px; }
  #modal.on { display:flex; }
  .box { background:#fff; border-radius:12px; overflow:hidden; display:flex; flex-direction:column;
         max-height:calc(100vh - 48px); box-shadow:0 24px 60px rgba(0,0,0,.4); }
  .bar { display:flex; align-items:center; justify-content:space-between; gap:16px;
         background:#171a21; color:#e8eaf0; padding:9px 14px; font-size:13px; }
  .bar button { background:none; border:1px solid #3a4150; color:#e8eaf0; border-radius:6px;
                padding:2px 10px; font-size:13px; cursor:pointer; }
  .bar button:hover { border-color:var(--acc); color:var(--acc); }
  .box iframe { width:430px; height:calc(100vh - 130px); border:0; background:#fff; }
  .note { color:var(--dim); font-size:12.5px; margin-top:14px; }
  code { background:#1d222b; padding:1px 5px; border-radius:4px; font-size:12.5px; color:#c7d2e0; }
</style>
</head>
<body>
<div class="wrap">
  <h1>成品导航</h1>
  <div class="sub">左边缩略图是公众号真实排版，点击弹窗看整页；右边直接跳各平台文件。</div>
${packages.map(card).join('\n')}
  <div class="note">公众号 <code>preview.html</code> 为 430px 手机预览；<code>article.html</code> 是全选复制粘进公众号编辑器的版本。</div>
</div>

<div id="modal">
  <div class="box">
    <div class="bar"><span id="mtitle"></span><button id="mclose">关闭</button></div>
    <iframe id="mframe" title="公众号预览"></iframe>
  </div>
</div>

<script>
const modal = document.getElementById('modal');
const frame = document.getElementById('mframe');
const mtitle = document.getElementById('mtitle');
document.querySelectorAll('.thumb').forEach((t) => {
  t.addEventListener('click', () => {
    mtitle.textContent = t.dataset.title;
    frame.src = t.dataset.src;
    modal.classList.add('on');
  });
});
const close = () => { modal.classList.remove('on'); frame.src = 'about:blank'; };
document.getElementById('mclose').addEventListener('click', close);
modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
</script>
</body>
</html>
`;

const outFile = path.join(distDir, outName);
fs.writeFileSync(outFile, html, 'utf8');
console.log(`已生成 ${outFile}（${packages.length} 个包）`);