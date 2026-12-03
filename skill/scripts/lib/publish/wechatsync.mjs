// 桥接 Wechatsync CLI：不自己维护各平台 Cookie/接口，交给已有开源工具
// 前提：本机装扩展并登录，且 npm i -g @wechatsync/cli
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export async function publish({ pkg, dir, platform, dryRun, targets }) {
  const isWeixin = platform === 'weixin';
  const article = path.join(dir, isWeixin ? 'article.html' : 'article.md');
  if (!fs.existsSync(article)) return { ok: false, error: `缺源稿：${article}` };

  const probe = spawnSync('wechatsync', ['--version'], { encoding: 'utf8', shell: process.platform === 'win32' });
  if (probe.error || probe.status !== 0) {
    return {
      ok: false,
      error: '未安装 wechatsync CLI',
      hint: 'npm i -g @wechatsync/cli；并在 Chrome/Edge 装“文章同步助手”扩展且已登录目标平台',
    };
  }

  const content = fs.readFileSync(article, 'utf8');
  const imgs = isWeixin ? [...content.matchAll(/__IMG_\d{2}__/g)].map((m) => m[0]) : [];
  const list = (targets || process.env.WECHATSYNC_TARGETS || (isWeixin ? 'weixin' : 'zhihu,juejin,csdn')).split(',').map((s) => s.trim()).filter(Boolean);
  const args = ['sync', article, '-p', list.join(',')];
  if (dryRun) args.push('--dry-run');

  const run = spawnSync('wechatsync', args, { encoding: 'utf8', shell: process.platform === 'win32', timeout: 10 * 60 * 1000 });
  const out = `${run.stdout || ''}${run.stderr || ''}`.trim();
  if (run.status !== 0) {
    return {
      ok: false,
      error: `wechatsync 返回 ${run.status}`,
      output: out.slice(-500),
      hint: '确认扩展已打开且端口 9527 未被占用；平台登录态失效时先 wechatsync auth',
    };
  }
  const steps = [];
  if (list.includes('xiaohongshu')) steps.push('小红书正文不由 Wechatsync 写入：投递后需把包内 note.txt 粘进正文框并核对话题/图片数');
  if (imgs.length) steps.push(`公众号图片未上传（${imgs.join(' ')} 会以文字占位留在正文）：需在编辑器逐个用「图片 → 本地上传」插入 upload/ 下对应图，再保存草稿`);

  return {
    ok: true,
    dryRun,
    targets: list,
    output: out.slice(-800),
    note: dryRun ? 'CLI 已解析，未推送' : '已投递到各平台草稿箱，需回后台核对',
    manualStep: steps.length ? steps.join('；') : null,
  };
}
