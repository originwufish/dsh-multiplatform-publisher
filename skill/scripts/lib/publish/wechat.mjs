// 公众号：官方 API（仅已认证服务号有 draft 权限）
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://api.weixin.qq.com/cgi-bin';

async function jpost(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (data.errcode) throw new Error(`${data.errcode} ${data.errmsg}`);
  return data;
}

async function getToken(appid, secret) {
  return (await jpost(`${API}/stable_token`, { grant_type: 'client_credential', appid, secret })).access_token;
}

async function uploadBody(token, file) {
  const form = new FormData();
  form.append('media', new Blob([fs.readFileSync(file)], { type: 'image/png' }), path.basename(file));
  const res = await fetch(`${API}/media/upload?access_token=${token}&type=image`, { method: 'POST', body: form });
  const data = await res.json();
  if (data.errcode) throw new Error(`图片上传失败 ${path.basename(file)}: ${data.errmsg}`);
  return data.url;
}

async function addPermanent(token, file) {
  const form = new FormData();
  form.append('media', new Blob([fs.readFileSync(file)], { type: 'image/png' }), path.basename(file));
  const res = await fetch(`${API}/material/add_material?access_token=${token}&type=image`, { method: 'POST', body: form });
  const data = await res.json();
  if (data.errcode) throw new Error(`封面上传失败: ${data.errmsg}`);
  return data.media_id;
}

export async function publish({ dir, mode, dryRun }) {
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  let html = fs.readFileSync(path.join(dir, 'article.html'), 'utf8');
  const uploadDir = path.join(dir, 'upload');
  const placeholders = [...new Set(html.match(/__IMG_\d{2}__/g) || [])];
  const uploadFiles = fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir) : [];
  const plan = placeholders.map((ph) => {
    const n = ph.match(/\d{2}/)[0];
    return { placeholder: ph, file: uploadFiles.find((f) => f.startsWith(`${n}-`)) || null };
  });
  const thumb = uploadFiles.includes('cover-design.png') ? 'cover-design.png'
    : uploadFiles.find((f) => /^cover\.(png|jpg)$/i.test(f)) || null;

  const missing = plan.filter((p) => !p.file).map((p) => p.placeholder);
  if (missing.length) return { ok: false, error: `素材缺失：${missing.join(', ')}` };

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      title: meta.title,
      digest: meta.digest,
      images: plan,
      thumb,
      note: 'dry-run：未调用微信接口；如为个人未认证号，无 draft 权限，请用工后台手工路径',
    };
  }

  const appid = process.env.WECHAT_APPID;
  const secret = process.env.WECHAT_SECRET;
  if (!appid || !secret) return { ok: false, error: '缺 WECHAT_APPID / WECHAT_SECRET；个人主体/未认证号无法调用草稿接口，请降级为人工物料' };
  if (!thumb) return { ok: false, error: '缺封面：upload/cover-design.png 或 cover.png' };

  const token = await getToken(appid, secret);
  const images = [];
  for (const p of plan) {
    const url = await uploadBody(token, path.join(uploadDir, p.file));
    html = html.split(p.placeholder).join(url);
    images.push({ ...p, url });
  }
  const thumbId = await addPermanent(token, path.join(uploadDir, thumb));
  const draft = await jpost(`${API}/draft/add?access_token=${token}`, {
    articles: [{
      title: meta.title, author: meta.author || '', digest: meta.digest || '', content: html,
      thumb_media_id: thumbId, need_open_comment: 0, only_fans_can_comment: 0,
    }],
  });
  if (mode === 'publish') {
    const pub = await jpost(`${API}/freepublish/submit?access_token=${token}`, { media_id: draft.media_id });
    return { ok: true, draftMediaId: draft.media_id, publishId: pub.publish_id, images, note: '已提交发布，结果以微信侧审核为准' };
  }
  return { ok: true, draftMediaId: draft.media_id, thumbMediaId: thumbId, images, note: '已写入草稿箱，需人工预览后群发' };
}
