// CSDN：登录 Cookie + 写稿接口。接口随平台改版，失败时按报错提示重新取 Cookie。
import fs from 'node:fs';
import path from 'node:path';

export async function publish({ dir, mode, dryRun }) {
  const md = fs.readFileSync(path.join(dir, 'article.md'), 'utf8');
  const lines = md.split('\n');
  const title = (lines[0] || '').replace(/^#\s*/, '');
  const digest = (lines[2] || '').replace(/^>\s*/, '');
  const content = md;

  const payload = {
    title,
    description: digest,
    content,
    read_type: 'public',
    isoriginal: 1,
    type: 'original',
    status: mode === 'publish' ? 1 : 0, // 0 草稿 / 1 发布
  };

  if (dryRun) return { ok: true, dryRun: true, title, bytes: Buffer.byteLength(content), payloadShape: Object.keys(payload), note: 'dry-run：未调用 CSDN 接口' };

  const cookie = process.env.CSDN_COOKIE;
  if (!cookie) return { ok: false, error: '缺 CSDN_COOKIE；在浏览器登录后复制 Request Headers 里的 Cookie，仅放环境变量' };

  const endpoint = process.env.CSDN_SAVE_URL || 'https://bizapi.csdn.net/blog-console-api/v3/mdeditor/saveArticle';
  const extraHeaders = process.env.CSDN_HEADERS ? JSON.parse(process.env.CSDN_HEADERS) : {};
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie, ...extraHeaders },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 200) }; }
  if (!res.ok || (data.code && data.code !== 200)) {
    return { ok: false, error: `CSDN ${res.status} ${data.message || data.msg || '请求失败'}`, hint: 'Cookie 失效或接口改版：重新登录取 Cookie；若提示签名错误，用 CSDN_HEADERS 传 x-ca-key/x-ca-signature' };
  }
  return { ok: true, articleId: data.data?.id, url: data.data?.url || '', note: mode === 'publish' ? '已提交发布，审核状态以站点为准' : '已存草稿，去后台核对' };
}
