// 掘金：Cookie + 草稿接口（先建草稿，再按需发布）
import fs from 'node:fs';
import path from 'node:path';

const DRAFT_API = 'https://api.juejin.cn/content_api/v1/article_draft/create';
const PUBLISH_API = 'https://api.juejin.cn/content_api/v1/article/publish';

export async function publish({ dir, mode, dryRun }) {
  const md = fs.readFileSync(path.join(dir, 'article.md'), 'utf8');
  const lines = md.split('\n');
  const title = (lines[0] || '').replace(/^#\s*/, '');
  const brief = (lines[2] || '').replace(/^>\s*/, '');
  const payload = {
    title,
    brief_content: brief,
    content: md,
    category_id: process.env.JUEJIN_CATEGORY || '6809637767543259144',
    tag_ids: (process.env.JUEJIN_TAGS || '').split(',').filter(Boolean),
    edit_type: 10,
    is_english: 0,
  };

  if (dryRun) return { ok: true, dryRun: true, title, bytes: Buffer.byteLength(md), payloadShape: Object.keys(payload), note: 'dry-run：未调用掘金接口' };

  const cookie = process.env.JUEJIN_COOKIE;
  if (!cookie) return { ok: false, error: '缺 JUEJIN_COOKIE；登录掘金后复制 Cookie 到环境变量' };

  const draft = await fetch(DRAFT_API, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(payload) }).then((r) => r.json());
  if (draft.err_no) return { ok: false, error: `掘金草稿失败 ${draft.err_no} ${draft.err_msg}` };
  const draftId = draft.data?.id || draft.data?.draft_id;
  if (mode !== 'publish') return { ok: true, draftId, note: '已存草稿，去掘金后台核对' };

  const pub = await fetch(PUBLISH_API, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ draft_id: draftId, column_ids: [], theme_ids: [] }) }).then((r) => r.json());
  if (pub.err_no) return { ok: false, error: `掘金发布失败 ${pub.err_no} ${pub.err_msg}`, draftId };
  return { ok: true, articleId: pub.data?.article_id, draftId, note: '已提交发布，审核状态以掘金为准' };
}
