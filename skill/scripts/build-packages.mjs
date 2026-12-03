#!/usr/bin/env node
// 把一篇多平台源稿构建成 微信 / CSDN / 小红书 / GitHub Pages 可直接使用的物料包
import fs from 'node:fs';
import path from 'node:path';
import { parseFrontmatter, parseBlocks, countText } from './lib/md.mjs';
import { renderWechat, previewShell } from './lib/render-wechat.mjs';
import { renderXhs } from './lib/render-xhs.mjs';
import { renderOther, renderMeta, slug } from './lib/render-other.mjs';

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

const articlePath = path.resolve(arg('article', ''));
const projectRoot = path.resolve(arg('project', path.dirname(articlePath)));
const outRoot = path.resolve(arg('out', 'dist'));
const platforms = String(arg('platforms', 'wechat,csdn,xhs,gpages')).split(',').map((s) => s.trim());
const date = String(arg('date', new Date().toISOString().slice(0, 10)));
const linkMode = String(arg('link-mode', 'footnote'));
const xhsBodyPath = arg('xhs-body', null);
const siteShot = arg('site-shot', null);

if (!articlePath || !fs.existsSync(articlePath)) {
  console.error(`源稿不存在：${articlePath}`);
  process.exit(1);
}

const raw = fs.readFileSync(articlePath, 'utf8');
const { data, body } = parseFrontmatter(raw);
const blocks = parseBlocks(body);
const articleDir = path.dirname(articlePath);
const name = String(data.package || slug(data.title || path.basename(articlePath, '.md')));
const pkgRoot = path.join(outRoot, name);

const bases = [articleDir, projectRoot, path.join(projectRoot, 'public'), path.join(projectRoot, 'src', 'assets'), path.dirname(projectRoot)];
function resolveAsset(src) {
  if (/^https?:|^data:/.test(src)) return null;
  const clean = src.replace(/^\.\//, '');
  for (const b of bases) {
    const p = path.resolve(b, clean);
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
}

const used = new Map(); // 原始 src -> {file, ordinal, base}
let ordinal = 0;
const missing = [];
for (const b of blocks) {
  if (b.type !== 'image') continue;
  if (used.has(b.src)) continue;
  const found = resolveAsset(b.src);
  if (!found) { missing.push(b.src); continue; }
  ordinal += 1;
  used.set(b.src, { file: found, ordinal, base: path.basename(found) });
}

function ensure(dir) { fs.mkdirSync(dir, { recursive: true }); }
function write(p, content) { ensure(path.dirname(p)); fs.writeFileSync(p, content); }
function copy(src, dst) { ensure(path.dirname(dst)); fs.copyFileSync(src, dst); }
function ext(p) { return path.extname(p).toLowerCase(); }

let pkgName = name;
if (path.basename(pkgRoot) === pkgName) { /* keep */ }

const result = { name: pkgName, article: path.basename(articlePath), out: pkgRoot, platforms: {}, missing: [] };

// ---------- 微信 ----------
if (platforms.includes('wechat')) {
  const dir = path.join(pkgRoot, 'wechat');
  const imageMap = {};
  for (const [src, it] of used) imageMap[src] = { placeholder: `__IMG_${String(it.ordinal).padStart(2, '0')}__`, src: it.base };
  const { html, footnotes } = renderWechat({ data, blocks, imageMap, linkMode });
  const cover = data.cover ? resolveAsset(data.cover) : null;
  const coverRel = cover ? `cover/${path.basename(cover)}` : '';
  if (cover) copy(cover, path.join(dir, coverRel));
  // 预览里把占位符换成真实素材路径，方便作者核对；article.html 保留占位符等替换
  const ordinalMap = new Map([...used.values()].map((v) => [String(v.ordinal).padStart(2, '0'), v.base]));
  const previewCover = fs.existsSync(path.join(dir, 'cover-design.png')) ? 'cover-design.png' : coverRel;
  const previewHtml = html.replace(/__IMG_(\d{2})__/g, (m, n) => (ordinalMap.has(n) ? `<img src="upload/${n}-${ordinalMap.get(n)}" alt="">` : m));
  const preview = previewShell({
    title: data.title || '', digest: data.digest || '', cover: previewCover, html: previewHtml,
  });
  write(path.join(dir, 'preview.html'), preview);
  write(path.join(dir, 'article.html'), `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${data.title || ''}</title></head><body><section id="js_content" style="max-width:677px;margin:0 auto;padding:16px 0;">\n${html}\n</section></body></html>`);
  // 素材清单：正文图 + 封面，都给公众号后台上传用
  const uploadDir = path.join(dir, 'upload');
  for (const [, it] of used) copy(it.file, path.join(uploadDir, `${String(it.ordinal).padStart(2, '0')}-${it.base}`));
  if (cover) copy(cover, path.join(uploadDir, `cover${ext(cover)}`));
  const stats = countText(raw);
  write(path.join(dir, 'meta.json'), renderMeta({
    platform: 'wechat', data, extra: {
      package: pkgName, chars: stats, images: [...used.values()].map((v) => v.base),
      missingImages: missing, footnotes: footnotes.length, cover: coverRel,
    },
  }));
  result.platforms.wechat = { dir, images: used.size, chars: stats, missing };
}

// ---------- CSDN / 其他技术平台 ----------
if (platforms.includes('csdn') || platforms.includes('juejin') || platforms.includes('zhihu') || platforms.includes('gpages')) {
  const slugName = path.basename(articlePath, '.md').replace(/^\d+-/, '');
  for (const platform of ['csdn', 'juejin', 'zhihu'].filter((p) => platforms.includes(p))) {
    const dir = path.join(pkgRoot, platform);
    const imgDir = path.join(dir, 'images');
    const rebuilt = [];
    for (const b of blocks) {
      if (b.type === 'image') {
        const it = used.get(b.src);
        if (!it) { rebuilt.push({ ...b, alt: b.alt || '' }); continue; }
        const target = `${String(it.ordinal).padStart(2, '0')}-${it.base}`;
        copy(it.file, path.join(imgDir, target));
        rebuilt.push({ ...b, src: `images/${target}` });
      } else rebuilt.push(b);
    }
    const { fileName, content, stats } = renderOther({ platform, data: { ...data, date }, blocks: rebuilt });
    write(path.join(dir, fileName), content);
    write(path.join(dir, 'meta.json'), renderMeta({ platform, data: { ...data, date }, extra: { package: pkgName, chars: stats, images: used.size } }));
    result.platforms[platform] = { dir, images: used.size, chars: stats };
  }
  if (platforms.includes('gpages')) {
    const dir = path.join(pkgRoot, 'gpages');
    const { fileName, content, stats } = renderOther({ platform: 'gpages', data: { ...data, date }, blocks: blocks.map((b) => (b.type === 'image' && used.get(b.src) ? { ...b, src: `./${used.get(b.src).base}` } : b)) });
    // gpages 图片复制到同目录
    for (const [, it] of used) copy(it.file, path.join(dir, it.base));
    write(path.join(dir, fileName), content);
    result.platforms.gpages = { dir, file: fileName, chars: stats };
  }
}

// ---------- 小红书 ----------
if (platforms.includes('xhs')) {
  const dir = path.join(pkgRoot, 'xhs');
  const noteBody = xhsBodyPath && fs.existsSync(path.resolve(String(xhsBodyPath))) ? fs.readFileSync(path.resolve(String(xhsBodyPath)), 'utf8') : '';
  const shot = siteShot ? resolveAsset(String(siteShot)) : null;
  if (shot) copy(shot, path.join(dir, 'cards', 'assets', path.basename(shot)));
  const { title, body: noteBodyFinal, tags, cta, note, noteMd, files, chars, truncated, limit } = renderXhs({
    data, blocks, noteBody,
    coverImage: shot ? `assets/${path.basename(shot)}` : '',
  });
  write(path.join(dir, 'note.txt'), note + '\n');
  write(path.join(dir, 'note.md'), noteMd);
  for (const f of files) write(path.join(dir, f.name), f.content);
  write(path.join(dir, 'meta.json'), renderMeta({ platform: 'xhs', data: { ...data, title }, extra: { package: pkgName, chars, truncated, limit, tags, cards: files.length } }));
  result.platforms.xhs = { dir, chars, tags: tags.length, cards: files.length, truncated };
}

// ---------- 包总览 ----------
{
  const lines = [`# ${data.title || pkgName}`, '', `- 源稿：${path.basename(articlePath)}`, `- 日期：${date}`, `- 平台：${Object.keys(result.platforms).join(' / ')}`, ''];
  if (result.platforms.wechat) lines.push(
    '## 微信公众号',
    '',
    '- 打开 `wechat/preview.html` 核对排版（430px 手机宽度预览）',
    '- 打开 `wechat/article.html`，全选复制，粘贴进公众号编辑器',
    '- 图片会被占位符 `__IMG_01__` 标出，按下表把 `wechat/upload/` 里的图片逐张上传素材库并替换链接',
    '- 封面用 `wechat/upload/cover.png`（或 cover.jpg，900×383）',
    '', '| 占位符 | 素材 |', '| --- | --- |',
    ...[...used.values()].map((v) => `| \`__IMG_${String(v.ordinal).padStart(2, '0')}__\` | \`${String(v.ordinal).padStart(2, '0')}-${v.base}\` |`),
    '');
  if (result.platforms.csdn) lines.push('## CSDN', '', '- 直接复制 `csdn/article.md` 正文粘贴，或导入 Markdown', '- 图片在 `csdn/images/`，需随文章一起上传', '');
  if (result.platforms.gpages) lines.push('## GitHub Pages', '', `- 把 \`gpages/${result.platforms.gpages.file}\` 放进站点内容目录`, '');
  if (result.platforms.xhs) lines.push('## 小红书', '', '- `xhs/note.txt` 是标题+正文+话题，直接复制', '- `xhs/screens/` 里的图按 01→05 顺序上传', '');
  write(path.join(pkgRoot, 'index.md'), lines.join('\n'));
}

write(path.join(pkgRoot, 'manifest.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ ok: true, package: pkgName, out: pkgRoot, platforms: Object.keys(result.platforms), missingImages: missing }, null, 2));
if (missing.length) console.error(`[warn] 有 ${missing.length} 张图片未找到：${missing.join(', ')}`);
