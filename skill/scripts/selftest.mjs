#!/usr/bin/env node
// 自检：不碰任何账号、不写仓库文件，只验证三阶段脚本能跑通
// 用法：node scripts/selftest.mjs   （退出码 0 = 全绿）
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const scripts = path.join(here);
const skillRoot = path.join(here, '..');
const repoRoot = path.join(skillRoot, '..');
const demo = path.join(repoRoot, 'demo');

const run = (args, cwd = repoRoot) => {
  const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim(), status: r.status };
};

const results = [];
const check = (name, res) => {
  results.push({ name, ok: res.ok, status: res.status, tail: res.out.split('\n').slice(-3).join(' | ') });
};

const hasDemo = fs.existsSync(demo);
if (!hasDemo) results.push({ name: 'demo 目录缺失，跳过出包/投递用例（安装副本属正常情况）', ok: true, skipped: true, tail: '' });

// 1. 事实抽取（有 demo 扫 demo，安装副本扫 skill 自身）
const hasDemoBefore = fs.existsSync(demo);
check('scan-project', run([path.join(scripts, 'scan-project.mjs'), hasDemoBefore ? demo : skillRoot, path.join(os.tmpdir(), 'selftest-scan.json')]));

// 2. 开源化（临时项目，dry-run 不写盘）
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-pub-'));
const proj = path.join(tmp, 'proj');
fs.mkdirSync(proj, { recursive: true });
fs.writeFileSync(path.join(proj, 'package.json'), JSON.stringify({ name: 'selftest-proj', scripts: { test: 'node --version', build: 'node --version' } }));
fs.writeFileSync(path.join(proj, 'README.md'), '# selftest-proj\n');
check('opensourceize(dry-run)', run([path.join(scripts, 'opensourceize.mjs'), '--project', proj, '--license', 'MIT']));

if (hasDemo) {
// 3. 出包（markdown 平台）
const out = path.join(tmp, 'dist');
check('build-packages', run([
  path.join(scripts, 'build-packages.mjs'),
  '--article', path.join(demo, 'articles', '05-cli-anything.md'),
  '--project', repoRoot,
  '--out', out,
  '--platforms', 'csdn,juejin,zhihu,gpages',
  '--date', '2026-12-04',
]));

// 4. 校验每个包必须 0 失败
const pkg = fs.existsSync(out) ? fs.readdirSync(out).filter((d) => fs.statSync(path.join(out, d)).isDirectory()) : [];
check('build产出包', { ok: pkg.length >= 1, out: `packages=${pkg.length}` });
for (const p of pkg) {
  const r = run([path.join(scripts, 'check-packages.mjs'), path.join(out, p)]);
  check(`check:${p}`, { ok: r.ok && /0 失败/.test(r.out), out: r.out });
}

// 5. 投递 dry-run（不产生任何写入）
const hasWechatsync = spawnSync('wechatsync', ['--version'], { encoding: 'utf8', shell: process.platform === 'win32' }).status === 0;
if (!hasWechatsync) results.push({ name: '未装 wechatsync CLI，跳过 weixin/wechatsync 投递 dry-run（本地装好后会自动覆盖）', ok: true, skipped: true, tail: '' });
for (const [platform, targets] of [['wechat', ''], ['weixin', 'weixin'], ['wechatsync', 'csdn,juejin,zhihu'], ['gpages', '']]) {
  if ((platform === 'weixin' || platform === 'wechatsync') && !hasWechatsync) continue;
  const pkgDir = path.join(repoRoot, 'demo', 'dist-real', platform === 'wechat' || platform === 'weixin' ? 'port-site-wechat' : 'port-site-csdn');
  if (!fs.existsSync(pkgDir)) { check(`dryrun:${platform}`, { ok: false, out: `缺 demo 包 ${pkgDir}` }); continue; }
  const args = [path.join(scripts, 'publish.mjs'), '--pkg', pkgDir, '--platform', platform, '--mode', 'draft'];
  if (targets) args.push('--targets', targets);
  const r = run(args);
  check(`dryrun:${platform}`, { ok: r.ok, out: r.out.split('\n').slice(-8).join(' ') });
}
}

// 输出
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ` -> ${r.tail.slice(0, 200)}`}`);
console.log(`\n${results.length - failed.length} 通过 / ${failed.length} 失败`);
fs.rmSync(tmp, { recursive: true, force: true });
fs.rmSync(path.join(os.tmpdir(), 'selftest-scan.json'), { force: true });
process.exit(failed.length ? 1 : 0);
