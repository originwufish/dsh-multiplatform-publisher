#!/usr/bin/env node
// 阶段三：统一投递入口。默认 dry-run + draft，真实发布需双开关。
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  if (i === -1) return d;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const platform = String(arg('platform', ''));
const pkg = path.resolve(String(arg('pkg', '')));
const mode = String(arg('mode', 'draft'));
const dryRun = !argv.includes('--no-dry-run');
const confirmed = argv.includes('--yes-publish');
const targets = String(arg('targets', process.env.WECHATSYNC_TARGETS || ''));

const PLATFORM_DIRS = { wechat: 'wechat', weixin: 'wechat', csdn: 'csdn', juejin: 'juejin', zhihu: 'zhihu', xhs: 'xhs', gpages: 'gpages', wechatsync: 'csdn' };
const SUPPORTED = Object.keys(PLATFORM_DIRS);

if (!SUPPORTED.includes(platform)) {
  console.error(`不支持的平台：${platform || '(空)'}，可选：${SUPPORTED.join(', ')}`);
  process.exit(2);
}
const dir = path.join(pkg, PLATFORM_DIRS[platform]);
if (!fs.existsSync(dir)) {
  console.error(`包内没有 ${platform} 目录：${dir}`);
  process.exit(2);
}
if (mode === 'publish' && !confirmed && !dryRun) {
  console.error('拒绝执行：--mode publish 必须同时给 --yes-publish，且默认不允许自动群发。');
  process.exit(3);
}

const startedAt = new Date().toISOString();
const ADAPTERS = { weixin: 'wechatsync' };
let adapter;
try {
  adapter = await import(`./lib/publish/${ADAPTERS[platform] || platform}.mjs`);
} catch (e) {
  console.error(`平台适配器缺失：lib/publish/${ADAPTERS[platform] || platform}.mjs`);
  process.exit(2);
}

let result;
try {
  result = await adapter.publish({ pkg, dir, platform, mode, dryRun, targets });
} catch (e) {
  result = { ok: false, error: e.message };
}

const entry = { at: startedAt, platform, package: path.basename(pkg), mode, dryRun, ...result };
const logPath = path.join(pkg, 'publish-log.json');
let log = [];
if (fs.existsSync(logPath)) { try { log = JSON.parse(fs.readFileSync(logPath, 'utf8')); } catch { log = []; } }
log.push(entry);
fs.writeFileSync(logPath, JSON.stringify(log, null, 2), 'utf8');

console.log(JSON.stringify(entry, null, 2));
if (entry.manualStep && !entry.dryRun) console.error(`\n[需人工补一步] ${entry.manualStep}`);
process.exit(result.ok ? 0 : 1);
