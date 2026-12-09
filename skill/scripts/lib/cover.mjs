// 公众号封面：微信列表页按 2.35:1 展示，正文配图一般不是这个比例
// 直接拿项目里的原图当封面，缩略时会被裁掉主体。这里用同一张素材做版式：左图右字。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const COVER_W = 900;
export const COVER_H = 383; // 900 / 383 ≈ 2.35

const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function fileUrl(p) {
  return pathToFileURL(path.resolve(p)).href;
}

// 左侧插图：按宽度铺满，纵向留白靠上下偏移吃掉，标题区保证不被压到
export function buildCoverHtml({ image, title = '', digest = '', kicker = '', accent = '#2f6b4f', focus = 'center' }) {
  const lines = String(title).replace(/，/g, '，\n').split('\n').map((l) => l.trim()).filter(Boolean);
  // 标题超过一行时拆成两行，避免单行挤出边界
  let head = lines;
  if (head.length === 1 && head[0].length > 8) {
    const t = head[0];
    const mid = Math.ceil(t.length / 2);
    head = [t.slice(0, mid), t.slice(mid)];
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:${COVER_W}px;height:${COVER_H}px;overflow:hidden;background:#f6f7f6;font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif}
.wrap{display:flex;width:${COVER_W}px;height:${COVER_H}px}
.left{width:400px;height:${COVER_H}px;overflow:hidden;position:relative;background:#fff;border-right:1px solid #e2e6e2}
.left img{width:100%;height:100%;object-fit:cover;object-position:${focus};display:block}
.right{flex:1;padding:40px 42px 36px 38px;display:flex;flex-direction:column;justify-content:center}
.kick{font-size:14px;letter-spacing:2px;color:${accent};font-weight:700;margin-bottom:16px}
h1{font-size:${head.length > 1 ? 37 : 40}px;line-height:1.42;color:#12211a;font-weight:800}
.rule{width:54px;height:3px;background:${accent};margin:18px 0 16px}
.sub{font-size:15px;line-height:1.7;color:#5a6660}
</style></head><body><div class="wrap">
<div class="left">${image ? `<img src="${fileUrl(image)}" alt="">` : ''}</div>
<div class="right">
${kicker ? `<div class="kick">${esc(kicker)}</div>` : ''}
<h1>${head.map(esc).join('<br>')}</h1>
<div class="rule"></div>
<div class="sub">${esc(digest)}</div>
</div></div></body></html>`;
}

export function findChrome(explicit) {
  const cands = [
    explicit,
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  return null;
}

// 2 倍像素输出（1800×766），微信后台上传时会自己压
export function renderCover({ html, out, chrome, scale = 2 }) {
  const bin = findChrome(chrome);
  if (!bin) return { ok: false, error: '找不到 Chrome，传 --cover-chrome 或设 CHROME_PATH' };
  const tmp = path.join(os.tmpdir(), `cover-${process.pid}.html`);
  fs.writeFileSync(tmp, html);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = spawnSync(bin, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-sandbox', '--allow-file-access-from-files',
    `--force-device-scale-factor=${scale}`,
    `--window-size=${COVER_W},${COVER_H}`,
    `--screenshot=${out}`,
    fileUrl(tmp),
  ], { encoding: 'utf8' });
  fs.rmSync(tmp, { force: true });
  if (!fs.existsSync(out)) return { ok: false, error: (r.stderr || '').slice(0, 200) || '截图失败' };
  return { ok: true, file: out };
}

// 只读文件头，避免为了判断比例引入图像库
export function imageSize(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(32);
    fs.readSync(fd, buf, 0, 32, 0);
    fs.closeSync(fd);
    if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
      return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), type: 'png' };
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      const b = fs.readFileSync(file);
      let i = 2;
      while (i < b.length - 9) {
        if (b[i] !== 0xff) { i += 1; continue; }
        const m = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
          return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5), type: 'jpeg' };
        }
        i += 2 + len;
      }
      return null;
    }
    if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') {
      const t = buf.slice(12, 16).toString();
      if (t === 'VP8X') {
        const w = 1 + buf.readUIntLE(24, 3);
        const h = 1 + buf.readUIntLE(27, 3);
        return { w, h, type: 'webp' };
      }
      if (t === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff, type: 'webp' };
      if (t === 'VP8L') {
        const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
        const w = 1 + (((b1 & 0x3f) << 8) | b0);
        const h = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
        return { w, h, type: 'webp' };
      }
    }
    return null;
  } catch { return null; }
}

export function makeCover({ image, title, digest, kicker, accent, out, chrome }) {
  const html = buildCoverHtml({ image, title, digest, kicker, accent });
  return renderCover({ html, out, chrome });
}
