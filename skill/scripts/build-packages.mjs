#!/usr/bin/env node
// 把一篇多平台源稿构建成 微信 / CSDN / 小红书 / GitHub Pages 可直接使用的物料包
import fs from 'node:fs';
import path from 'node:path';
import { parseFrontmatter, parseBlocks, countText } from './lib/md.mjs';
import { renderWechat, previewShell } from './lib/render-wechat.mjs';
import { renderXhs } from './lib/render-xhs.mjs';
import { renderOther, renderMeta, slug } from './lib/render-other.mjs';
import { parseSourceArticle, renderPlatform, selectBlocksForProfile, loadProfile } from './lib/platform-transform.mjs';
import { buildBundle } from './lib/bundle.mjs';
import { makeCover } from './lib/cover.mjs';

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
const wantCover = Boolean(arg('cover-design', false));
const coverChrome = arg('cover-chrome', process.env.CHROME_PATH || null);

if (!articlePath || !fs.existsSync(articlePath)) {
  console.error(`源稿不存在：${articlePath}`);
  process.exit(1);
}

const raw = fs.readFileSync(articlePath, 'utf8');
// 角色化解析：源稿用 [hook] / [features] 这类标记分节，再按平台 profile 重组
const src = parseSourceArticle(raw);
const { data } = src;
const blocks = src.allBlocks;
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
  const wProfile = loadProfile('wechat');
  const wBlocks = wProfile ? selectBlocksForProfile({ platform: 'wechat', profile: wProfile, src }) : blocks;
  const wdata = {
    ...data,
    title: data.title_wechat || data.title,
    digest: data.digest_wechat || data.digest,
  };
  const imageMap = {};
  for (const [imgSrc, it] of used) imageMap[imgSrc] = { placeholder: `__IMG_${String(it.ordinal).padStart(2, '0')}__`, src: it.base };
  const { html, footnotes } = renderWechat({ data: wdata, blocks: wBlocks, imageMap, linkMode });
  const cover = data.cover ? resolveAsset(data.cover) : null;
  const coverRel = cover ? `cover/${path.basename(cover)}` : '';
  if (cover) copy(cover, path.join(dir, coverRel));
  // 预览里把占位符换成真实素材路径，方便作者核对；article.html 保留占位符等替换
  const ordinalMap = new Map([...used.values()].map((v) => [String(v.ordinal).padStart(2, '0'), v.base]));
  // 封面：微信列表页按 2.35:1 裁，直接用正片会被切掉主体，--cover-design 用同一张素材排左图右字
  let coverDesign = null;
  if (wantCover && cover) {
    const kicker = String(data.coverKicker || data.package || name).replace(/[-_]/g, ' ').toUpperCase();
    const r = makeCover({
      image: cover,
      title: wdata.title || '',
      digest: (() => { const s = String(wdata.digest || '').split(/[。！？]/)[0]; return s.length > 52 ? s.slice(0, 52) + '…' : s; })(),
      kicker: `${kicker} · ${String(data.coverKickTail || 'DSH SKILL')}`,
      accent: data.coverAccent || undefined,
      out: path.join(dir, 'upload', 'cover-design.png'),
      chrome: typeof coverChrome === 'string' ? coverChrome : null,
    });
    if (r.ok) coverDesign = r.file;
    else console.error(`[warn] 封面未生成：${r.error}`);
  }
  const previewCover = coverDesign ? 'upload/cover-design.png' : coverRel;
  const previewHtml = html.replace(/__IMG_(\d{2})__/g, (m, n) => (ordinalMap.has(n) ? `<img src="upload/${n}-${ordinalMap.get(n)}" alt="">` : m));
  const preview = previewShell({
    title: wdata.title || '', digest: wdata.digest || '', cover: previewCover, html: previewHtml,
  });
  write(path.join(dir, 'preview.html'), preview);
  write(path.join(dir, 'article.html'), `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${wdata.title || ''}</title></head><body><section id="js_content" style="max-width:677px;margin:0 auto;padding:16px 0;">\n${html}\n</section></body></html>`);
  // 素材清单：正文图 + 封面，都给公众号后台上传用
  const uploadDir = path.join(dir, 'upload');
  for (const [, it] of used) copy(it.file, path.join(uploadDir, `${String(it.ordinal).padStart(2, '0')}-${it.base}`));
  if (cover) copy(cover, path.join(uploadDir, `cover${ext(cover)}`));
  const stats = countText(raw);
  write(path.join(dir, 'meta.json'), renderMeta({
    platform: 'wechat', data: wdata, extra: {
      package: pkgName, chars: stats, images: [...used.values()].map((v) => v.base),
      missingImages: missing, footnotes: footnotes.length, cover: coverRel,
      coverDesign: coverDesign ? 'upload/cover-design.png' : null,
    },
  }));
  result.platforms.wechat = { dir, images: used.size, chars: stats, missing, profile: wProfile ? wProfile.id : undefined, genre: wProfile?.genre, coverDesign: Boolean(coverDesign) };
}

// ---------- CSDN / 其他技术平台 ----------
if (platforms.includes('csdn') || platforms.includes('juejin') || platforms.includes('zhihu') || platforms.includes('gpages')) {
  const slugName = path.basename(articlePath, '.md').replace(/^\d+-/, '');
  for (const platform of ['csdn', 'juejin', 'zhihu'].filter((p) => platforms.includes(p))) {
    const dir = path.join(pkgRoot, platform);
    const imgDir = path.join(dir, 'images');
    const rebuild = (bs) => bs.map((b) => {
      if (b.type !== 'image') return b;
      const it = used.get(b.src);
      if (!it) return { ...b, alt: b.alt || '' };
      const target = `${String(it.ordinal).padStart(2, '0')}-${it.base}`;
      copy(it.file, path.join(imgDir, target));
      return { ...b, src: `images/${target}` };
    });
    const profile = loadProfile(platform);
    if (!profile) { console.error(`[warn] 缺 profile：${platform}.json，跳过`); continue; }
    const platformSrc = {
      ...src,
      data: { ...data, date },
      roleMap: Object.fromEntries(Object.entries(src.roleMap).map(([k, v]) => [k, { ...v, blocks: rebuild(v.blocks) }])),
    };
    const out = renderPlatform({ platform, profile, src: platformSrc, date });
    write(path.join(dir, out.fileName), out.content);
    write(path.join(dir, 'meta.json'), renderMeta({
      platform,
      data: { ...data, date, title: out.title, digest: out.digest },
      extra: { package: pkgName, chars: out.stats, images: used.size, profile: out.profile, warnings: out.warnings },
    }));
    result.platforms[platform] = { dir, images: used.size, chars: out.stats, profile: out.profile.id, genre: out.profile.genre };
    if (out.warnings.length) console.error(`[warn] ${platform}: ${out.warnings.join('; ')}`);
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
  const xProfile = loadProfile('xhs');
  const xhsBlocks = xProfile ? selectBlocksForProfile({ platform: 'xhs', profile: xProfile, src, keepHeadings: true }) : blocks;
  const xdata = { ...data, title: data.title_xhs || data.title, digest: data.digest_xhs || data.digest };
  const noteBody = xhsBodyPath && fs.existsSync(path.resolve(String(xhsBodyPath))) ? fs.readFileSync(path.resolve(String(xhsBodyPath)), 'utf8') : '';
  const shot = siteShot ? resolveAsset(String(siteShot)) : null;
  if (shot) copy(shot, path.join(dir, 'cards', 'assets', path.basename(shot)));
  const { title, body: noteBodyFinal, tags, cta, note, noteMd, files, chars, truncated, limit } = renderXhs({
    data: xdata, blocks: xhsBlocks, noteBody,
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

// 合订稿（可选）：五平台拼成一份可读 Markdown，图片内嵌，避免跨目录预览时路径失效
let bundleInfo = null;
if (arg('bundle', false)) {
  bundleInfo = buildBundle({
    pkgRoot,
    name: data.name || pkgName,
    platforms: Object.keys(result.platforms),
    maxWidth: Number(arg('bundle-max-width', 1200)),
  });
  if (bundleInfo.bytes > 8 * 1024 * 1024) {
    console.error(`[warn] 合订稿 ${(bundleInfo.bytes / 1048576).toFixed(1)}MB，图片较多；可调小 --bundle-max-width`);
  }
}

console.log(JSON.stringify({ ok: true, package: pkgName, out: pkgRoot, platforms: Object.keys(result.platforms), missingImages: missing, bundle: bundleInfo }, null, 2));
if (missing.length) console.error(`[warn] 有 ${missing.length} 张图片未找到：${missing.join(', ')}`);

