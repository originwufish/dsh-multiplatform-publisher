import fs from 'node:fs';
import path from 'node:path';
export async function publish({ dir, dryRun }) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
  if (dryRun) return { ok: true, dryRun: true, files, note: 'dry-run：GitHub Pages 无推送接口，需复制到站点内容目录后 git push' };
  return { ok: false, error: 'GitHub Pages 不支持脚本推送：把 md 复制进站点内容目录，自行 git commit/push', files };
}
