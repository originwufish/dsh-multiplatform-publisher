#!/usr/bin/env node
// 公众号草稿直发：仅适用于已认证服务号（个人主体/未认证号无 draft 权限）
// 用法：WECHAT_APPID=xxx WECHAT_SECRET=xxx node publish-wechat.mjs --pkg dist/xxx [--publish] [--thumb upload/cover-design.png]
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const get = (k, d) => {
  const i = args.indexOf(`--${k}`);
  if (i === -1) return d;
  const v = args[i + 1];
  return v && !v.startsWith('--') ? v : true;
};

const pkg = path.resolve(String(get('pkg', '')));
const dryRun = !args.includes('--publish');
const appid = process.env.WECHAT_APPID;
const secret = process.env.WECHAT_SECRET;
const thumbArg = get('thumb', null);

if (!pkg || !fs.existsSync(path.join(pkg, 'wechat', 'article.html'))) {
  console.error('用法：node publish-wechat.mjs --pkg <包目录> [--publish] [--thumb upload/cover.png]');
  process.exit(1);
}

const wdir = path.join(pkg, 'wechat');
const uploadDir = path.join(wdir, 'upload');
const meta = JSON.parse(fs.readFileSync(path.join(wdir, 'meta.json'), 'utf8'));
let html = fs.readFileSync(path.join(wdir, 'article.html'), 'utf8');
const placeholders = [...new Set(html.match(/__IMG_\d{2}__/g) || [])];

const filesFor = (ph) => {
  const n = ph.match(/\d{2}/)[0];
  const all = fs.readdirSync(uploadDir);
  return all.find((f) => f.startsWith(`${n}-`));
};

console.log(`包：${pkg}`);
console.log(`标题：${meta.title}（${[...meta.title].length} 字）`);
console.log(`摘要：${meta.digest}（${[...(meta.digest || '')].length} 字）`);
console.log(`待替换图片：${placeholders.length} 张`);
for (const ph of placeholders) console.log(`  ${ph} -> ${filesFor(ph) || '【缺素材】'}`);

if (dryRun) {
  console.log('\n[dry-run] 未调用微信接口。确认无误后加 --publish。');
  process.exit(0);
}

if (!appid || !secret) {
  console.error('缺少 WECHAT_APPID / WECHAT_SECRET，已认证服务号才能调用草稿接口。');
  process.exit(2);
}

const API = 'https://api.weixin.qq.com/cgi-bin';
async function json(url, body) {
  const res = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const data = await res.json();
  if (data.errcode) throw new Error(`${url} -> ${data.errcode} ${data.errmsg}`);
  return data;
}

async function getToken() {
  const d = await json(`${API}/stable_token`, { grant_type: 'client_credential', appid, secret });
  return d.access_token;
}

async function uploadImage(token, file) {
  const form = new FormData();
  const buf = fs.readFileSync(file);
  form.append('media', new Blob([buf], { type: 'image/png' }), path.basename(file));
  const res = await fetch(`${API}/media/upload?access_token=${token}&type=image`, { method: 'POST', body: form });
  const data = await res.json();
  if (data.errcode) throw new Error(`上传失败 ${file}: ${data.errcode} ${data.errmsg}`);
  return data.url;
}

async function addPermanent(token, file) {
  const form = new FormData();
  const buf = fs.readFileSync(file);
  form.append('media', new Blob([buf], { type: 'image/png' }), path.basename(file));
  const res = await fetch(`https://api.weixin.qq.com/cgi-bin/material/add_material?access_token=${token}&type=image`, { method: 'POST', body: form });
  const data = await res.json();
  if (data.errcode) throw new Error(`永久素材失败 ${file}: ${data.errcode} ${data.errmsg}`);
  return data.media_id;
}

const token = await getToken();
const report = { package: path.basename(pkg), startedAt: new Date().toISOString(), images: [] };

for (const ph of placeholders) {
  const name = filesFor(ph);
  if (!name) continue;
  const url = await uploadImage(token, path.join(uploadDir, name));
  html = html.split(ph).join(url);
  report.images.push({ placeholder: ph, file: name, url });
  console.log(`✓ ${ph} -> ${name}`);
}

const thumbName = thumbArg ? String(thumbArg) : (fs.existsSync(path.join(uploadDir, 'cover-design.png')) ? 'cover-design.png' : null);
if (!thumbName) throw new Error('缺封面：请用 --thumb 指定，或把 cover-design.png 放进 upload/');
const thumbId = await addPermanent(token, path.join(uploadDir, thumbName));

const draft = await json(`${API}/draft/add?access_token=${token}`, {
  articles: [{
    title: meta.title,
    author: meta.author || '',
    digest: meta.digest || '',
    content: html,
    thumb_media_id: thumbId,
    need_open_comment: 0,
    only_fans_can_comment: 0,
  }],
});

report.mediaId = draft.media_id;
report.thumbMediaId = thumbId;
report.draftUrl = 'https://mp.weixin.qq.com/（后台草稿箱查看）';
fs.writeFileSync(path.join(wdir, 'publish-report.json'), JSON.stringify(report, null, 2));
console.log(`\n✓ 已写入草稿箱：media_id=${draft.media_id}`);
console.log('  到公众号后台「草稿箱」预览，确认后手动群发（接口不代发）。');
