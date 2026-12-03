import { escapeHtml, renderInline } from './md.mjs';

const C = {
  ink: '#3a3a3a', sub: '#8a8a8a', accent: '#173b42', line: '#e6e6e6', paper: '#ffffff', soft: '#f4fbf9',
};

const S = {
  p: `margin:0 0 1.35em;font-size:16px;line-height:1.9;color:${C.ink};letter-spacing:.4px;`,
  h2: `margin:2.1em 0 .9em;padding-left:12px;border-left:4px solid ${C.accent};font-size:19px;line-height:1.5;font-weight:700;color:${C.accent};`,
  h3: `margin:1.6em 0 .6em;font-size:17px;font-weight:700;color:${C.accent};`,
  quote: `margin:1.4em 0;padding:14px 18px;background:${C.soft};border-left:3px solid #9dc3bd;font-size:15px;line-height:1.85;color:#4a5f63;`,
  li: `margin:0 0 .6em;font-size:16px;line-height:1.85;color:${C.ink};`,
  code: `margin:1.2em 0;padding:12px 14px;background:#f7f7f7;border:1px solid ${C.line};border-radius:4px;font-size:13px;line-height:1.7;color:#3a3a3a;overflow-x:auto;white-space:pre;`,
  table: `margin:1.2em 0;width:100%;border-collapse:collapse;font-size:14px;line-height:1.7;`,
  caption: `margin:.5em 0 1.5em;text-align:center;font-size:13px;color:${C.sub};`,
};

export function renderWechat(ctx) {
  const { data, blocks, imageMap = {}, linkMode = 'footnote' } = ctx;
  const footnotes = [];
  const linkHandler = (label, href) => {
    if (linkMode === 'plain') return escapeHtml(label);
    let idx = footnotes.findIndex((f) => f.href === href);
    if (idx === -1) { footnotes.push({ href, label }); idx = footnotes.length - 1; }
    return `${escapeHtml(label)}<sup style="color:#23696a;font-size:12px;">[${idx + 1}]</sup>`;
  };
  const imageHandler = (alt, src) => {
    const hit = imageMap[src];
    if (hit) return hit.placeholder;
    if (/^https?:/i.test(src)) return `<img src="${src}" alt="${escapeHtml(alt)}" style="max-width:100%;">`;
    return `<span style="color:#b26a00;">[图片缺失：${escapeHtml(src)}]</span>`;
  };
  const inline = (t) => renderInline(t, { image: imageHandler, link: linkHandler });

  const out = [];
  for (const b of blocks) {
    switch (b.type) {
      case 'heading': {
        if (b.level === 1) { out.push(`<h1 style="margin:1.2em 0 .7em;font-size:22px;line-height:1.5;font-weight:700;color:${C.accent};">${inline(b.text)}</h1>`); break; }
        const style = b.level === 2 ? S.h2 : S.h3;
        out.push(`<h${b.level} style="${style}">${inline(b.text)}</h${b.level}>`);
        break;
      }
      case 'para':
        out.push(`<p style="${S.p}">${inline(b.text).replace(/\n/g, '<br>')}</p>`);
        break;
      case 'quote':
        out.push(`<blockquote style="${S.quote}">${b.text.split('\n').map((l) => `<p style="margin:0 0 .6em;">${inline(l)}</p>`).join('')}</blockquote>`);
        break;
      case 'list': {
        const tag = b.ordered ? 'ol' : 'ul';
        const listStyle = b.ordered ? 'decimal' : 'disc';
        out.push(`<${tag} style="margin:0 0 1.2em;padding-left:1.4em;list-style:${listStyle};color:${C.ink};">${b.items.map((it) => `<li style="${S.li}">${inline(it)}</li>`).join('')}</${tag}>`);
        break;
      }
      case 'code':
        out.push(`<pre style="${S.code}"><code>${escapeHtml(b.text)}</code></pre>`);
        break;
      case 'table': {
        const th = b.header.map((h) => `<th style="padding:8px;border:1px solid ${C.line};background:${C.soft};text-align:left;font-weight:700;">${escapeHtml(h)}</th>`).join('');
        const tr = b.rows.map((r) => `<tr>${r.map((c) => `<td style="padding:8px;border:1px solid ${C.line};">${escapeHtml(c)}</td>`).join('')}</tr>`).join('');
        out.push(`<table style="${S.table}"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`);
        break;
      }
      case 'image': {
        const hit = imageMap[b.src];
        if (hit) {
          out.push(hit.placeholder);
          if (b.alt) out.push(`<p style="${S.caption}">${escapeHtml(b.alt)}</p>`);
        } else {
          out.push(`<p style="${S.caption}">[图片缺失：${escapeHtml(b.src)}]</p>`);
        }
        break;
      }
      case 'hr':
        out.push(`<p style="margin:2em 0;text-align:center;color:${C.line};letter-spacing:8px;">● ● ●</p>`);
        break;
      default:
        break;
    }
  }

  let html = out.join('\n');
  if (footnotes.length && linkMode !== 'plain') {
    html += `\n<p style="margin:2em 0 .6em;font-size:13px;color:${C.sub};">参考链接</p>\n` +
      footnotes.map((f, i) => `<p style="margin:0 0 .5em;font-size:13px;line-height:1.7;color:${C.sub};word-break:break-all;">[${i + 1}] ${escapeHtml(f.href)}</p>`).join('\n');
  }
  return { html, footnotes, digest: data.digest || '' };
}

export function previewShell({ title, digest, cover, html }) {
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>${escapeHtml(title)} 预览</title>
<style>
body{margin:0;background:#eceff1;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;}
.wrap{width:430px;margin:24px auto;background:#fff;border-radius:6px;box-shadow:0 8px 28px rgba(0,0,0,.12);padding:16px;box-sizing:border-box;}
.phone{width:375px;margin:0 auto;box-sizing:border-box;background:#fff;padding:0 4px;}
h1.title{font-size:22px;line-height:1.45;color:#173b42;margin:18px 0 10px;font-weight:700;}
.meta{font-size:13px;color:#8a8a8a;margin:0 0 14px;}
.digest{margin:0 0 20px;padding:10px 12px;background:#f4fbf9;font-size:14px;color:#4a5f63;line-height:1.7;}
.cover{width:100%;display:block;margin:0 0 18px;border-radius:4px;}
img{max-width:100%;height:auto;display:block;margin:0 auto;}
</style></head><body><div class="wrap"><div class="phone">
<h1 class="title">${escapeHtml(title)}</h1>
<p class="meta">原创 · 约 ${ctxLen(html)} 字</p>
${digest ? `<div class="digest">${escapeHtml(digest)}</div>` : ''}
${cover ? `<img class="cover" src="${cover}" alt="封面">` : ''}
${html}
</div></div></body></html>`;
}

function ctxLen(html) {
  const text = html.replace(/<[^>]+>/g, '');
  const zh = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  return zh;
}
