// 合订稿：把五个平台的成稿拼成一份可直接阅读的 Markdown
// 图片以 data URI 内嵌，避免跨目录预览时相对路径失效；大图用 ffmpeg 压到阅读宽度
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const PLATFORMS = [
  ['juejin', '稀土掘金', '场景切入型长文'],
  ['csdn', 'CSDN', '介绍盘点型'],
  ['zhihu', '知乎', '问答论证型'],
  ['wechat', '微信公众号', '故事判断型短文'],
  ['xhs', '小红书', '图文钩子型笔记'],
];

let ffmpegOk = null;
function hasFfmpeg() {
  if (ffmpegOk !== null) return ffmpegOk;
  const r = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  ffmpegOk = r.status === 0;
  return ffmpegOk;
}

const dec = (s) => s
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"');

// 公众号 article.html → 便于阅读的纯文本
function wechatToText(html) {
  let body = html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<script[\s\S]*?<\/script>/gi, '');
  const m = body.match(/<section id="js_content"[\s\S]*?<\/section>/);
  if (m) body = m[0];
  body = body
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<\/(p|div|section)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return dec(body).replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
}

/**
 * 生成合订稿，返回 { file, bytes, images, downscaled }
 * @param {{pkgRoot:string,name:string,platforms?:string[],maxWidth?:number}} opts
 */
export function buildBundle({ pkgRoot, name, platforms, maxWidth = 1200 }) {
  const want = platforms && platforms.length ? platforms : PLATFORMS.map((p) => p[0]);
  const cacheDir = path.join(pkgRoot, '.bundle-cache');
  const stats = { images: 0, downscaled: 0 };

  function pickThumb(file) {
    let st;
    try { st = fs.statSync(file); } catch { return file; }
    if (st.size < 200 * 1024 || !hasFfmpeg()) return file;
    const out = path.join(cacheDir, `${path.basename(file).replace(/\W/g, '_')}-${maxWidth}.jpg`);
    if (!fs.existsSync(out)) {
      fs.mkdirSync(cacheDir, { recursive: true });
      const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file,
        '-vf', `scale='min(${maxWidth},iw)':-1`, '-q:v', '4', out], { stdio: 'ignore' });
      if (r.status !== 0 || !fs.existsSync(out)) return file;
      stats.downscaled += 1;
    }
    return out;
  }

  function toDataUri(file) {
    const f = pickThumb(file);
    const ext = path.extname(f).toLowerCase();
    stats.images += 1;
    return `data:${MIME[ext] || 'image/png'};base64,${fs.readFileSync(f).toString('base64')}`;
  }

  function inlineImages(md, baseDir) {
    return md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (m, alt, src) => {
      if (/^(https?:|data:)/.test(src)) return m;
      const p = path.resolve(baseDir, src);
      return fs.existsSync(p) ? `![${alt}](${toDataUri(p)})` : m;
    });
  }

  const out = [`# ${name} · 五平台成稿`, '',
    '源稿一篇，按平台 profile 重组成五个体裁。每节标题标注体裁与正文字数。', '', '---', ''];
  const used = [];

  for (const [id, label, genre] of PLATFORMS) {
    if (!want.includes(id)) continue;
    const dir = path.join(pkgRoot, id);
    if (!fs.existsSync(dir)) continue;
    let text = '';
    let chars = '';
    const metaPath = path.join(dir, 'meta.json');
    const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : null;

    if (id === 'wechat') {
      const htmlPath = path.join(dir, 'article.html');
      if (!fs.existsSync(htmlPath)) continue;
      text = `# ${meta?.title || ''}\n\n> 摘要：${meta?.digest || ''}\n\n${wechatToText(fs.readFileSync(htmlPath, 'utf8'))}`;
      const upload = path.join(dir, 'upload');
      const files = fs.existsSync(upload) ? fs.readdirSync(upload) : [];
      text = text.replace(/__IMG_(\d+)__/g, (m, n) => {
        const hit = files.find((f) => f.startsWith(`${String(n).padStart(2, '0')}-`));
        return hit ? `![公众号配图](${toDataUri(path.join(upload, hit))})` : `（配图 ${n} 待上传）`;
      });
      chars = `${meta?.chars?.zh ?? ''} 字`;
    } else if (id === 'xhs') {
      const note = path.join(dir, 'note.txt');
      if (!fs.existsSync(note)) continue;
      text = fs.readFileSync(note, 'utf8').trim();
      chars = `${[...text.replace(/\s/g, '')].length} 字（含话题）`;
    } else {
      const md = path.join(dir, 'article.md');
      if (!fs.existsSync(md)) continue;
      text = inlineImages(fs.readFileSync(md, 'utf8').trim(), dir);
      chars = `${meta?.chars?.zh ?? ''} 字`;
    }

    out.push(`## ${label}｜${genre}｜${chars}`, '');
    if (id === 'xhs') out.push('> 小红书不发小标题，以下为笔记正文原样，配图按 `xhs/screens/` 顺序上传。', '');
    out.push(text, '', '---', '');
    used.push(id);
  }

  const file = path.join(pkgRoot, `${name}-五平台成稿.md`);
  const content = out.join('\n').replace(/---\n\s*$/, '');
  fs.writeFileSync(file, content, 'utf8');
  return { file, bytes: Buffer.byteLength(content), images: stats.images, downscaled: stats.downscaled, platforms: used };
}