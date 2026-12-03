import fs from 'node:fs';
import path from 'node:path';

const IGNORE = new Set(['node_modules', '.git', 'dist', 'build', '.astro', '.next', 'coverage', '.cache', 'public', 'assets', 'images']);

function walk(dir, depth = 0, acc = []) {
  if (depth > 3) return acc;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(ent.name) || ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, depth + 1, acc);
    else acc.push(full);
  }
  return acc;
}

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

function countDataItems(file) {
  try {
    const src = fs.readFileSync(file, 'utf8');
    // 粗略统计数组元素里的主键字段出现次数，作为"条目数"估计
    const keys = ['id', 'slug', 'title', 'name'];
    const counts = keys.map((k) => (src.match(new RegExp(`\\b${k}\\s*:`, 'g')) || []).length);
    return Math.max(...counts);
  } catch { return 0; }
}

export function scanProject(root) {
    const abs = path.resolve(root);
  const pkg = readJson(path.join(abs, 'package.json'));
  const files = walk(abs);
  const rel = (p) => path.relative(abs, p).replace(/\\/g, '/');

  const md = files.filter((f) => /\.(md|mdx)$/i.test(f));
  const dataFiles = files.filter((f) => /(^|\/)(data|content)\/.*\.(js|mjs|ts|json)$/i.test(rel(f))
    || /(^|\/)src\/data\/.*\.(js|mjs|ts|json)$/i.test(rel(f)));
  const readme = md.find((f) => /^readme\.md$/i.test(path.basename(f)));
  const docs = md.filter((f) => rel(f).startsWith('docs/'));
  const assets = files.filter((f) => /\.(svg|png|jpe?g|webp|mp4)$/i.test(f));
  // public/ 在 walk 里被跳过，单独统计静态资源
  const publicDir = path.join(abs, 'public');
  const publicAssets = [];
  if (fs.existsSync(publicDir)) {
    const stackDir = [publicDir];
    while (stackDir.length) {
      const d = stackDir.pop();
      for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
        const full = path.join(d, ent.name);
        if (ent.isDirectory()) stackDir.push(full);
        else if (/\.(svg|png|jpe?g|webp|mp4|gif)$/i.test(ent.name)) publicAssets.push(full);
      }
    }
  }

  const stack = [];
  if (pkg) {
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    for (const k of ['astro', 'next', 'vue', 'react', 'nuxt', 'vite', 'svelte', 'mdx']) if (deps[k]) stack.push(`${k}@${deps[k]}`);
    if (pkg.scripts) stack.push(`scripts: ${Object.keys(pkg.scripts).join(', ')}`);
  }
  if (files.some((f) => /astro\.config\./.test(rel(f)))) stack.push('astro.config');
  if (files.some((f) => /\.github\/workflows\/.+\.ya?ml$/.test(rel(f)))) stack.push('GitHub Actions 部署');

  const claims = [];
  if (readme) {
    const text = fs.readFileSync(readme, 'utf8');
    for (const m of text.matchAll(/(\d+)\s*(个|篇|条|张|种|类|步)[^\n。]{0,24}/g)) {
      claims.push({ number: Number(m[1]), phrase: m[0].trim().slice(0, 40) });
    }
  }

  const dataCounts = dataFiles.map((f) => ({ file: rel(f), items: countDataItems(f) }));

  const report = {
    root: abs,
    scannedAt: new Date().toISOString(),
    name: pkg?.name || path.basename(abs),
    description: pkg?.description || '',
    stack,
    counts: {
      markdown: md.length,
      docs: docs.length,
      dataFiles: dataFiles.length,
      assets: assets.length + publicAssets.length,
      code: files.filter((f) => /\.(js|mjs|ts|tsx|vue)$/.test(f)).length,
    },
    readmeClaims: claims.slice(0, 40),
    dataFiles: dataCounts,
    docs: docs.map(rel).slice(0, 40),
    dataSamples: dataFiles.map(rel).slice(0, 20),
    keepAssets: assets.filter((f) => /illustrations|screenshots|og|cover/i.test(rel(f))).map(rel).slice(0, 20),
    warnings: [],
  };

  if (!readme) report.warnings.push('未找到 README.md，摘要需要人工补');
  if (!dataFiles.length) report.warnings.push('未识别到 data/content 目录，项目事实需人工提供');
  if (claims.length) {
    const maxClaim = Math.max(...claims.map((c) => c.number));
    const maxData = Math.max(0, ...dataCounts.map((d) => d.items));
    if (maxData && maxClaim > maxData * 1.4) {
      report.warnings.push(`README 宣称最大数字 ${maxClaim}，而数据文件条目约 ${maxData}，可能过期，写稿前必须核实`);
    }
  }
  return report;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('scan-project.mjs')) {
  const root = process.argv[2] || '.';
  const out = process.argv[3];
  const report = scanProject(root);
  const json = JSON.stringify(report, null, 2);
  if (out) fs.writeFileSync(out, json, 'utf8');
  console.log(json);
}
