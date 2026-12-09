#!/usr/bin/env node
// 校验已构建的物料包：标题/摘要/字数/图片/占位符/承诺性用语
import fs from 'node:fs';
import path from 'node:path';
import { countGraphemes, countText } from './lib/md.mjs';
import { loadProfile } from './lib/platform-transform.mjs';
import { imageSize } from './lib/cover.mjs';

const pkgDir = path.resolve(process.argv[2] || '');
if (!pkgDir || !fs.existsSync(pkgDir)) { console.error(`包目录不存在：${pkgDir}`); process.exit(2); }

const results = [];
function rec(level, platform, rule, detail) { results.push({ level, platform, rule, detail }); }

const exists = (p) => fs.existsSync(p);
const readIf = (p) => (exists(p) ? fs.readFileSync(p, 'utf8') : null);

const FORBID = [/(?<![不无])保证/g, /绝对(?!不)/g, /100%/g, /百分百/g];
const SOFT = [/颠覆/g, /最强/g, /唯一/g, /必看/g, /震惊/g];

function scanWording(platform, text) {
  for (const re of FORBID) {
    const hits = text.match(re);
    if (hits) rec('fail', platform, '承诺性用语', `出现「${hits[0]}」，需改写为可验证表述`);
  }
  for (const re of SOFT) {
    const hits = text.match(re);
    if (hits) rec('warn', platform, '夸张词', `出现「${hits[0]}」`);
  }
}

const manifest = JSON.parse(readIf(path.join(pkgDir, 'manifest.json')) || '{}');

// ---------- 微信 ----------
const wDir = path.join(pkgDir, 'wechat');
if (exists(wDir)) {
  const meta = JSON.parse(readIf(path.join(wDir, 'meta.json')) || '{}');
  const html = readIf(path.join(wDir, 'article.html')) || '';
  const preview = readIf(path.join(wDir, 'preview.html')) || '';
  const title = meta.title || '';
  const tLen = countGraphemes(title);
  if (tLen > 30) rec('warn', 'wechat', '标题长度', `${tLen} 字，公众号列表页会截断（建议 ≤ 22）`);
  else rec('pass', 'wechat', '标题长度', `${tLen} 字`);
  const dLen = countGraphemes(meta.digest || '');
  if (dLen > 120) rec('fail', 'wechat', '摘要长度', `${dLen} 字，超过 120 上限`);
  else if (dLen > 80) rec('warn', 'wechat', '摘要长度', `${dLen} 字，建议 ≤ 80`);
  else rec('pass', 'wechat', '摘要长度', `${dLen} 字`);
  const placeholders = [...new Set(html.match(/__IMG_\d+__/g) || [])];
  const uploads = exists(path.join(wDir, 'upload')) ? fs.readdirSync(path.join(wDir, 'upload')).filter((f) => !f.startsWith('cover')) : [];

  if (placeholders.length === 0) rec('warn', 'wechat', '图片', '正文无图片占位符');
  else if (uploads.length < placeholders.length) rec('fail', 'wechat', '图片素材', `占位符 ${placeholders.length} 个，素材仅 ${uploads.length} 张`);
  else rec('warn', 'wechat', '图片素材', `${placeholders.length} 个占位符、${uploads.length} 张素材待上传，必须逐张替换成 mmbiz 链接`);
  if (/(src|href)="(\.\/|[A-Za-z]:\\|file:)/.test(html)) rec('fail', 'wechat', '本地路径', '正文残留本地路径，粘贴到公众号会失效');
  if (!exists(path.join(wDir, 'preview.html'))) rec('fail', 'wechat', '预览', '缺 preview.html');
  const uploadDir = path.join(wDir, 'upload');
  const uploadFiles = exists(uploadDir) ? fs.readdirSync(uploadDir) : [];
  const hasDesign = uploadFiles.includes('cover-design.png');
  const coverFile = uploadFiles.find((f) => /^cover\.(png|jpg|jpeg|webp)$/i.test(f));
  if (hasDesign) rec('pass', 'wechat', '版式封面', 'cover-design.png 已生成，上传时用它');
  if (!coverFile) rec('warn', 'wechat', '封面', '缺上传用封面图（900×383，2.35:1）');
  else if (!hasDesign) {
    const s = imageSize(path.join(uploadDir, coverFile));
    if (!s) rec('warn', 'wechat', '封面比例', `读不出尺寸：${coverFile}`);
    else if (Math.abs(s.w / s.h - 2.35) > 0.25) {
      rec('warn', 'wechat', '封面比例', `${s.w}×${s.h}（${(s.w / s.h).toFixed(2)}:1），微信列表按 2.35:1 裁切，主体会被切；加 --cover-design 生成 900×383 版式封面`);
    } else rec('pass', 'wechat', '封面比例', `${s.w}×${s.h}，符合 2.35:1`);
  }
  if (hasDesign) {
    const d = imageSize(path.join(uploadDir, 'cover-design.png'));
    if (d && Math.abs(d.w / d.h - 2.35) > 0.25) rec('warn', 'wechat', '版式封面比例', `${d.w}×${d.h}，不是 2.35:1`);
  }
  const c = countText(meta.title + ' ' + (meta.digest || '') + ' ' + html.replace(/<[^>]+>/g, ''));
  rec('pass', 'wechat', '字数', `${c.zh} 汉字 / ${c.en} 英文词`);
  scanWording('wechat', html.replace(/<[^>]+>/g, ''));
}

// ---------- CSDN ----------
const cDir = path.join(pkgDir, 'csdn');
if (exists(cDir)) {
  const md = readIf(path.join(cDir, 'article.md')) || '';
  const meta = JSON.parse(readIf(path.join(cDir, 'meta.json')) || '{}');
  const firstLine = md.split('\n')[0] || '';
  if (!firstLine.startsWith('# ')) rec('fail', 'csdn', '标题行', '首行必须是 # 标题');
  else {
    const tLen = countGraphemes(firstLine.slice(2));
    if (tLen > 60) rec('warn', 'csdn', '标题长度', `${tLen} 字，建议 ≤ 40`);
    else rec('pass', 'csdn', '标题长度', `${tLen} 字`);
  }
  const summaryLine = md.split('\n')[2] || '';
  if (!summaryLine.startsWith('> ')) rec('fail', 'csdn', '摘要行', '第 3 行必须是 > 摘要，且与标题之间留空行');
  else {
    const dLen = countGraphemes(summaryLine.slice(2));
    if (dLen > 120) rec('warn', 'csdn', '摘要长度', `${dLen} 字，建议 ≤ 90`);
    else rec('pass', 'csdn', '摘要长度', `${dLen} 字`);
  }
  const imgs = [...md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  const broken = imgs.filter((p) => !/^https?:/.test(p) && !exists(path.resolve(cDir, p)));
  if (broken.length) rec('fail', 'csdn', '图片路径', `找不到：${broken.join(', ')}`);
  else rec('pass', 'csdn', '图片路径', `${imgs.length} 张，路径有效`);
  const codeBlocks = (md.match(/```/g) || []).length / 2;
  if (codeBlocks > 3) rec('warn', 'csdn', '代码量', `${codeBlocks} 个代码块，技术号正文建议 ≤ 3`);
  const c = countText(md);
  rec('pass', 'csdn', '字数', `${c.zh} 汉字 / ${c.en} 英文词`);
  scanWording('csdn', md);
}

// ---------- 小红书 ----------
const xDir = path.join(pkgDir, 'xhs');
if (exists(xDir)) {
  const note = readIf(path.join(xDir, 'note.txt')) || '';
  const lines = note.split('\n').filter((l) => l.trim());
  const title = lines[0] || '';
  const tLen = countGraphemes(title);
  if (tLen > 20) rec('fail', 'xhs', '标题长度', `${tLen} 字，超过 20 上限`);
  else rec('pass', 'xhs', '标题长度', `${tLen} 字`);
  const tags = (note.match(/#[^\s#]+/g) || []);
  if (tags.length < 3) rec('warn', 'xhs', '话题', `仅 ${tags.length} 个话题，建议 4–6 个`);
  else if (tags.length > 10) rec('fail', 'xhs', '话题', `${tags.length} 个，超过 10 上限`);
  else rec('pass', 'xhs', '话题', `${tags.length} 个`);
  const bodyOnly = note.split('\n').filter((l) => l.trim() && l !== title).join('\n');
  const cLen = countGraphemes(note.replace(/\n+/g, '\n'));
  if (cLen > 1000) rec('fail', 'xhs', '正文长度', `${cLen} 字（含话题），超过 1000 上限`);
  else rec('pass', 'xhs', '正文长度', `${cLen} 字（含话题）`);
  const screens = exists(path.join(xDir, 'cards')) ? fs.readdirSync(path.join(xDir, 'cards')).filter((f) => f.endsWith('.html')) : [];
  if (screens.length < 3) rec('warn', 'xhs', '图片卡', `仅 ${screens.length} 张卡，建议封面 + 4 张内容卡`);
  else rec('pass', 'xhs', '图片卡', `${screens.length} 张`);
  if (!exists(path.join(xDir, 'screens'))) rec('warn', 'xhs', '出图', '尚未渲染 screens/，需用 Chrome 截图后上传');
  scanWording('xhs', note);
}

// ---------- 掘金 / 知乎 / CSDN（按 profile 差异化，结构与句式必须不同构） ----------
const PROFILE_REQUIRED = {
  csdn: ['## 一句话说清楚', '## 核心技术亮点', '## 适合谁用'],
  juejin: ['## 一句话说清楚', '## 核心能力亮点', '## 写在最后'],
  zhihu: ['## 先说结论', '## 这套思路不适合什么场景'],
};
const written = {};

for (const platform of ['juejin', 'zhihu']) {
  const dir = path.join(pkgDir, platform);
  if (!exists(dir)) continue;
  const md = readIf(path.join(dir, 'article.md')) || '';
  const lines = md.split('\n');
  const title = (lines[0] || '').replace(/^#\s*/, '');
  const tLen = countGraphemes(title);
  if (tLen > 40) rec('warn', platform, '标题长度', `${tLen} 字，建议 ≤ 40`);
  else rec('pass', platform, '标题长度', `${tLen} 字`);
  const summary = (lines[2] || '').replace(/^>\s*/, '');
  const dLen = countGraphemes(summary);
  if (dLen > 90) rec('warn', platform, '摘要长度', `${dLen} 字，建议 ≤ 90`);
  else rec('pass', platform, '摘要长度', `${dLen} 字`);
  const imgs = [...md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  const broken = imgs.filter((p) => !/^https?:/.test(p) && !exists(path.resolve(dir, p)));
  if (broken.length) rec('fail', platform, '图片路径', `找不到：${broken.join(', ')}`);
  else rec('pass', platform, '图片路径', `${imgs.length} 张，路径有效`);
  const codeBlocks = (md.match(/```/g) || []).length / 2;
  if (codeBlocks > 5) rec('warn', platform, '代码量', `${codeBlocks} 个代码块，建议 ≤ 5`);
  const c = countText(md);
  rec('pass', platform, '字数', `${c.zh} 汉字 / ${c.en} 英文词`);
  written[platform] = md;
  scanWording(platform, md);
}

// CSDN 单独检查（已在上面处理过格式，这里补结构特征）
if (exists(path.join(pkgDir, 'csdn'))) {
  written.csdn = readIf(path.join(pkgDir, 'csdn', 'article.md')) || '';
}

for (const [platform, required] of Object.entries(PROFILE_REQUIRED)) {
  const md = written[platform];
  if (!md) continue;
  // 只有走新管线（manifest 里有 profile 字段）的包才做体裁校验，避免把历史产物判死
  const builtWithProfile = manifest?.platforms?.[platform]?.profile;
  if (!builtWithProfile) {
    rec('warn', platform, '平台结构', '该包由旧版构建（无 profile），跳过体裁校验；建议重建');
    continue;
  }
  const missing = required.filter((h) => !md.includes(h));
  if (missing.length) rec('fail', platform, '平台结构', `缺必备小节：${missing.join(' / ')}`);
  else rec('pass', platform, '平台结构', `${required.length} 个必备小节齐全`);
  if (/[\[【](hook|define|why|features|hardest|guard|status|boundary|takeaway)[\]】]/.test(md)) {
    rec('fail', platform, '角色标记', '正文残留 [hook] 类角色标记，必须清除');
  }
  const numbering = (md.match(/^- \d+\. /gm) || []).length;
  if ((platform === 'csdn' || platform === 'juejin') && numbering === 0) {
    rec('warn', platform, '列表样式', '未见「- 1.」编号列表，这两个平台的高互动文都用编号承载功能点');
  }
}

// 使用经历：每个项目必须有第一人称实测段，不能只做项目介绍（仅新管线生效）
for (const platform of ['csdn', 'juejin', 'zhihu', 'wechat']) {
  if (!manifest?.platforms?.[platform]?.profile) continue;
  const prof = loadProfile(platform);
  const heading = (prof?.sections || []).find((s) => s.role === 'experience')?.heading;
  if (!heading) continue;
  const body = platform === 'wechat'
    ? (readIf(path.join(pkgDir, 'wechat', 'article.html')) || '')
    : (written[platform] || '');
  if (!body) continue;
  if (!body.includes(heading)) {
    rec('fail', platform, '使用经历', `缺「${heading}」：每篇必须有一段第一人称实测，不能只写项目介绍`);
  } else rec('pass', platform, '使用经历', `含「${heading}」实测段`);
}

// 知乎：标题必须是可回答的问题（仅对走新管线的包生效）
if (written.zhihu && manifest?.platforms?.zhihu?.profile) {
  const zTitle = (written.zhihu.split('\n')[0] || '').replace(/^#\s*/, '');
  if (!/[？?]$/.test(zTitle) && !/(如何|为什么|哪些|怎么)/.test(zTitle)) {
    rec('fail', 'zhihu', '标题体裁', `「${zTitle}」不是问题式标题，知乎读者从问题进来`);
  } else rec('pass', 'zhihu', '标题体裁', '问题式标题');
}

// 反退化：三个平台正文必须不同构（历史 bug 是三份 article.md 字节级相同）
const trio = ['csdn', 'juejin', 'zhihu'].filter((p) => written[p]);
const allProfiled = trio.length >= 2 && trio.every((p) => manifest?.platforms?.[p]?.profile);
if (allProfiled) {
  let identical = 0;
  for (let i = 0; i < trio.length; i += 1) {
    for (let j = i + 1; j < trio.length; j += 1) {
      if (written[trio[i]] === written[trio[j]]) {
        rec('fail', 'all', '平台差异化', `${trio[i]} 与 ${trio[j]} 正文完全相同，说明没有按平台改写`);
        identical += 1;
      }
    }
  }
  if (!identical) rec('pass', 'all', '平台差异化', `${trio.length} 个平台正文互不相同`);
}

// ---------- 通用 ----------
const idx = readIf(path.join(pkgDir, 'index.md'));
if (!idx) rec('warn', 'all', '索引', '缺 index.md（给作者看的总览）');

const count = { pass: 0, warn: 0, fail: 0 };
for (const r of results) count[r.level]++;
const icon = { pass: '✓', warn: '!', fail: '✗' };
for (const r of results) console.log(`${icon[r.level]} [${r.platform}] ${r.rule}：${r.detail}`);
console.log(`\n${count.pass} 通过 / ${count.warn} 警告 / ${count.fail} 失败`);
process.exit(count.fail ? 1 : 0);
