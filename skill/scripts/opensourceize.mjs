#!/usr/bin/env node
// 阶段一：开源化。只新增不覆盖，默认 dry-run。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanProject } from './scan-project.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  if (i === -1) return d;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const has = (k) => argv.includes(`--${k}`);

const project = path.resolve(String(arg('project', '')));
const apply = has('apply');
const force = has('force');
const license = arg('license', null);
const outArg = String(arg('out', '.opensource'));
const outDir = path.resolve(project, outArg);
const author = String(arg('author', process.env.GIT_AUTHOR_NAME || 'TODO: 作者名'));
const year = new Date().getFullYear();
const date = new Date().toISOString().slice(0, 10);
const tplDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'tpl');

if (!fs.existsSync(project)) {
  console.error(`项目目录不存在：${project}`);
  process.exit(2);
}

const report = scanProject(project);
const pkg = fs.existsSync(path.join(project, 'package.json'))
  ? JSON.parse(fs.readFileSync(path.join(project, 'package.json'), 'utf8')) : null;
const filesAtRoot = fs.readdirSync(project);

function stackOf() {
  if (pkg) return 'node';
  if (filesAtRoot.some((f) => /^pyproject\.toml|requirements.*\.txt|setup\.py$/.test(f))) return 'python';
  if (filesAtRoot.includes('go.mod')) return 'go';
  if (filesAtRoot.includes('Cargo.toml')) return 'rust';
  return 'node';
}
const stack = stackOf();

const scripts = pkg?.scripts || {};
const verifyCmd = scripts.verify ? 'npm run verify'
  : scripts.test ? 'npm test'
  : stack === 'python' ? 'pytest -q' : stack === 'go' ? 'go test ./...' : stack === 'rust' ? 'cargo test' : 'npm test';
const installCmd = stack === 'node' ? (fs.existsSync(path.join(project, 'pnpm-lock.yaml')) ? 'pnpm install' : 'npm install')
  : stack === 'python' ? 'pip install -r requirements.txt' : stack === 'go' ? 'go mod download' : 'cargo build';
const runCmd = scripts.dev ? 'npm run dev'
  : scripts.start ? 'npm start'
  : stack === 'python' ? 'python -m ' + (report.name || 'app')
  : stack === 'go' ? 'go run .' : 'cargo run';

// ---------- 敏感信息体检 ----------
function walk(dir, depth = 0, acc = []) {
  if (depth > 4) return acc;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', 'build', '.venv', 'venv'].includes(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, depth + 1, acc);
    else acc.push(full);
  }
  return acc;
}
const blockers = [];
const warnings = [];
const allFiles = walk(project);
for (const f of allFiles) {
  const rel = path.relative(project, f).replace(/\\/g, '/');
  if (/\.env(\.|$)/.test(path.basename(f)) && !rel.endsWith('.env.example')) blockers.push({ type: '密钥文件', file: rel });
  if (/\.(pem|key|p12|pfx)$/i.test(f) || /id_rsa$/i.test(f)) blockers.push({ type: '私钥文件', file: rel });
  const st = fs.statSync(f);
  if (st.size > 10 * 1024 * 1024) warnings.push({ type: '大文件', file: rel, sizeMB: Math.round(st.size / 1048576) });
  if (st.size < 300 * 1024 && !/\.(png|jpg|jpeg|gif|webp|svg|woff2?|pdf|zip|gz)$/i.test(f)) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{12,}|xox[bap]-[A-Za-z0-9-]{10,})/g)) {
      blockers.push({ type: '硬编码 token', file: rel, sample: m[0].slice(0, 6) + '…' });
    }
  }
}

// ---------- 计划 ----------
function tpl(name) { return fs.readFileSync(path.join(tplDir, name), 'utf8'); }
function fill(text, map) { return text.replace(/{{(\w+)}}/g, (_, k) => (map[k] ?? '')); }

const treeLines = fs.readdirSync(project, { withFileTypes: true })
  .filter((d) => !['node_modules', '.git', '.opensource'].includes(d.name))
  .map((d) => `${d.isDirectory() ? '├──' : '├──'} ${d.name}${d.isDirectory() ? '/' : ''}`)
  .slice(0, 25).join('\n');

const readmeTpl = fill(tpl('README.md.tpl'), {
  name: report.name || path.basename(project),
  description: pkg?.description || 'TODO: 一句话说清这个项目解决什么问题（别写"基于…的…系统"）',
  features: (pkg?.keywords || []).length ? pkg.keywords.map((k) => `- ${k}`).join('\n') : '- TODO: 3 条可验证特性，每条能给出一句证据',
  quickstart: installCmd + '\n' + runCmd,
  install: '```bash\n' + installCmd + '\n```',
  usage: 'TODO: 给一个最小可用示例（命令 + 输出）',
  config: 'TODO: 列出环境变量/配置文件项；没有就写"无需配置"',
  tree: treeLines,
  verify: verifyCmd,
  license: license ? `本项目采用 ${license} 许可证，见 [LICENSE](LICENSE)。` : 'TODO: 选择许可证（MIT / Apache-2.0 / GPL-3.0 前先读差异）',
});

const plan = [];
const add = (rel, content) => plan.push({ rel: rel.replace(/\\/g, '/'), content });

if (!filesAtRoot.includes('README.md')) add('README.md', readmeTpl);
if (license && !filesAtRoot.some((f) => /^LICEN[CS]E/i.test(f))) {
  if (license === 'MIT') add('LICENSE', fill(tpl('LICENSE-MIT.txt'), { year, author }));
  else add('LICENSE', `TODO: 补齐 ${license} 官方全文\n\n${license} 的完整文本请从 https://opensource.org/licenses 获取，粘贴到此文件。\n版权行：Copyright (c) ${year} ${author}\n`);
}
if (!filesAtRoot.includes('CONTRIBUTING.md')) add('CONTRIBUTING.md', fill(tpl('CONTRIBUTING.md.tpl'), { verify: verifyCmd }));
if (!filesAtRoot.includes('CODE_OF_CONDUCT.md')) add('CODE_OF_CONDUCT.md', tpl('CODE_OF_CONDUCT.md.tpl'));
if (!filesAtRoot.includes('SECURITY.md')) add('SECURITY.md', fill(tpl('SECURITY.md.tpl'), { contact: 'TODO: 安全联系邮箱' }));
if (!filesAtRoot.includes('CHANGELOG.md')) add('CHANGELOG.md', fill(tpl('CHANGELOG.md.tpl'), { date, summary: pkg?.description || '首个版本' }));
if (!filesAtRoot.includes('.gitignore')) add('.gitignore', tpl(`.gitignore.${stack}`));
if (!filesAtRoot.includes('.editorconfig')) add('.editorconfig', tpl('.editorconfig'));
if (!fs.existsSync(path.join(project, '.github', 'ISSUE_TEMPLATE', 'bug_report.md'))) {
  add('.github/ISSUE_TEMPLATE/bug_report.md', `---\nname: Bug 报告\nabout: 报告一个可复现的问题\nlabels: bug\n---\n\n**发生了什么**\n\n**复现步骤**\n1.\n2.\n\n**期望结果**\n\n**实际结果**\n\n**环境**\n- OS:\n- 版本/commit:\n`);
}
if (!fs.existsSync(path.join(project, '.github', 'ISSUE_TEMPLATE', 'feature_request.md'))) {
  add('.github/ISSUE_TEMPLATE/feature_request.md', `---\nname: 功能建议\nabout: 想要的能力\nlabels: enhancement\n---\n\n**要解决的问题**\n\n**你希望的方案**\n\n**备选方案**\n`);
}
if (!fs.existsSync(path.join(project, '.github', 'pull_request_template.md'))) {
  add('.github/pull_request_template.md', `## 改了什么\n\n## 为什么改\n\n## 怎么验证\n\n- [ ] 本地跑过 \`${verifyCmd}\`\n- [ ] 没有夹带无关格式化\n`);
}
if (!fs.existsSync(path.join(project, '.github', 'workflows', 'ci.yml'))) {
  const ci = stack === 'node'
    ? `name: CI\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n      - run: ${installCmd}\n      - run: ${verifyCmd}\n`
    : stack === 'python'
      ? `name: CI\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n        with:\n          python-version: '3.12'\n      - run: pip install -r requirements.txt\n      - run: pytest -q\n`
      : `name: CI\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: echo "TODO: 补 ${stack} 的构建与测试命令"\n`;
  add('.github/workflows/ci.yml', ci);
}

// ---------- 落盘 ----------
const result = { project, stack, license: license || '未指定（只建议，不落盘）', dryRun: !apply, out: outDir, files: [], skipped: [], blockers, warnings };
for (const item of plan) {
  const target = path.join(outDir, item.rel);
  const exists = fs.existsSync(target) || (outArg === '.' && fs.existsSync(path.join(project, item.rel)));
  if (exists && !force) { result.skipped.push({ rel: item.rel, reason: '已存在，按策略跳过' }); continue; }
  result.files.push({ rel: item.rel, bytes: Buffer.byteLength(item.content), action: exists ? 'overwrite(force)' : 'create' });
  if (apply) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, item.content, 'utf8');
  }
}

if (apply) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'opensource-report.json'), JSON.stringify(result, null, 2), 'utf8');
}

console.log(`项目：${report.name}（${stack}）  许可证：${result.license}`);
console.log(`${apply ? '已写入' : '[dry-run] 计划写入'} ${result.files.length} 个文件 → ${outArg}`);
for (const f of result.files) console.log(`  + ${f.rel} (${f.bytes}B)`);
for (const s of result.skipped) console.log(`  = ${s.rel}（跳过）`);
if (warnings.length) console.log(`警告：${warnings.length} 项（大文件等），建议先清理再开源`);
if (blockers.length) {
  console.log(`阻塞：${blockers.length} 项敏感信息，必须先处理：`);
  for (const b of blockers) console.log(`  ! ${b.type}：${b.file}`);
}
if (!apply) console.log('\n确认后加 --apply 写盘；写盘不会覆盖已有文件（除非 --force）。');
process.exit(blockers.length ? 1 : 0);
