import { escapeHtml, countGraphemes, truncateByGrapheme, plainText } from './md.mjs';

const PAL = {
  bg: '#0f1a1c', bg2: '#132326', ink: '#f3f7f5', sub: '#9fb6b2', accent: '#7fd8c8', line: 'rgba(255,255,255,.14)',
};

// 卡片文案截断：超长时退到最近一个顿号/逗号收「等」，不要在半截词上打省略号
function clip(t, n) {
  if (countGraphemes(t) <= n) return t;
  const head = truncateByGrapheme(t, n).text.replace(/…$/, '');
  const idx = Math.max(head.lastIndexOf('、'), head.lastIndexOf('，'));
  return `${idx > 8 ? head.slice(0, idx) : head} 等`;
}

const SHELL = (title, inner, extra = '') => `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;}
html,body{width:1080px;height:1440px;}
body{font-family:"PingFang SC","Microsoft YaHei",sans-serif;background:${PAL.bg};color:${PAL.ink};}
.card{position:relative;width:1080px;height:1440px;padding:96px 88px;display:flex;flex-direction:column;justify-content:center;
background:radial-gradient(1200px 700px at 88% -8%, #1d3a3d 0%, ${PAL.bg} 58%);}
.tag{align-self:flex-start;font-size:24px;letter-spacing:2px;color:${PAL.accent};border:1px solid ${PAL.accent};
padding:10px 20px;border-radius:999px;margin-bottom:44px;}
.kicker{font-size:30px;color:${PAL.sub};letter-spacing:1px;line-height:1.6;margin-bottom:28px;}
.title{font-size:88px;line-height:1.24;font-weight:800;letter-spacing:-1px;}
.title em{font-style:normal;color:${PAL.accent};}
.sub{font-size:32px;line-height:1.75;color:${PAL.sub};margin-top:34px;}
.hr{height:2px;background:${PAL.line};margin:44px 0;}
.num{display:flex;gap:56px;margin-top:auto;margin-bottom:74px;font-size:26px;color:${PAL.sub};}
.num b{display:block;font-size:52px;color:${PAL.ink};font-weight:800;margin-bottom:8px;letter-spacing:-1px;}
.foot{position:absolute;left:88px;bottom:34px;font-size:22px;color:${PAL.sub};letter-spacing:1px;}
.page{position:absolute;right:88px;bottom:64px;font-size:22px;color:${PAL.sub};}
.list{margin-top:40px;}
.list li{list-style:none;font-size:34px;line-height:1.7;color:${PAL.ink};padding-left:38px;position:relative;margin-bottom:26px;}
.list li::before{content:"";position:absolute;left:0;top:16px;width:14px;height:14px;border-radius:50%;background:${PAL.accent};}
.para{font-size:32px;line-height:1.9;color:${PAL.sub};margin-top:34px;}
.quote{font-size:32px;line-height:1.75;color:${PAL.accent};margin-top:18px;letter-spacing:.5px;}
img.shot{display:block;width:100%;height:600px;object-fit:contain;background:transparent;border-radius:8px;margin-top:28px;}
${extra}
</style></head><body><div class="card">${inner}</div></body></html>`;

function sections(blocks) {
  const secs = [];
  let cur = null;
  for (const b of blocks) {
    if (b.type === 'heading' && b.level >= 2) { cur = { title: b.text, items: [], paras: [] }; secs.push(cur); continue; }
    if (!cur) continue;
    if (b.type === 'list') cur.items.push(...b.items);
    else if (b.type === 'para') cur.paras.push(b.text);
  }
  return secs.filter((s) => s.title);
}

export function renderXhs(ctx) {
  const { data, blocks, noteBody, coverImage, screensDir = 'screens', cardsDir = 'cards' } = ctx;
  const rawTitle = plainText(data.title || '');
  const title = truncateByGrapheme(rawTitle, 20).text;
  const tags = Array.isArray(data.tags) ? data.tags : String(data.tags || '').split(/[,\s]+/).filter(Boolean);
  const cta = data.cta || '';

  // 正文：优先用作者写好的 xhs 正文文件，否则从 blocks 收敛
  let body = (noteBody || '').trim();
  if (!body) {
    const secs = sections(blocks);
    body = secs.map((s) => {
      const head = `\n\n${s.title}`;
      const lines = [...s.items.map((i) => `· ${plainText(i)}`), ...s.paras.map((p) => plainText(p))]
        .filter(Boolean).slice(0, 3);
      return head + (lines.length ? '\n' + lines.join('\n') : '');
    }).join('');
  }
  body = body.replace(/\n{3,}/g, '\n\n').trim();
  const limit = 1000;
  const tagLine = tags.map((t) => `#${t}`).join(' ');
  // 预留：话题行 + 标题行 + 空行与 CTA，否则正文截完总长仍会溢出
  const room = limit - countGraphemes(tagLine) - countGraphemes(title) - (cta ? countGraphemes(cta) : 0) - 8;
  let truncated = false;
  if (countGraphemes(body) > room) { body = truncateByGrapheme(body, room).text; truncated = true; }

  const note = [title, '', body, cta ? `\n${cta}` : '', tagLine].filter((s) => s !== '').join('\n');
  const noteMd = `# ${title}\n\n${body}\n${cta ? `\n${cta}\n` : ''}\n${tagLine}\n`;

  const files = [];
  // 封面
  const coverHtml = SHELL(title, `
    <span class="tag">项目拆解</span>
    <div class="kicker">${escapeHtml(data.kicker || '')}</div>
    <div class="title">${escapeHtml(data.coverTitle || title).replace(/\\n/g, '<br>')}</div>
    <div class="sub">${escapeHtml(data.coverSub || '')}</div>
    <div class="hr"></div>
    ${data.coverQuote ? `<div class="quote">${escapeHtml(data.coverQuote).replace(/\\n/g, '<br>')}</div>` : ''}
    <div class="num">${(data.stats || []).slice(0, 3).map((s) => `<div><b>${escapeHtml(String(s.value))}</b>${escapeHtml(s.label)}</div>`).join('')}</div>
    <div class="foot">${escapeHtml(data.foot || '')}</div>`);
  files.push({ name: 'cover.html', content: coverHtml });

  // 内容卡：每个小节一张，最多 4 张
  const secs = sections(blocks).slice(0, 4);
  secs.forEach((s, i) => {
    const titleHtml = escapeHtml(s.title);
    const items = s.items.slice(0, 3);
    const para = s.paras[0] ? plainText(s.paras[0]) : '';
    // 没有列表时按句切开取整句成条，宁可少一条也不在句子中间截断
    let clauses = s.paras.length
      ? s.paras
          .map((p) => plainText(p))
          .join('。')
          .split(/[。！？；]|——/)
          .map((t) => t.trim())
          .filter((t) => countGraphemes(t) >= 6)
      : [];
    // 整句太长（比如「一句话说清楚」只有一句）时退一档，按逗号切
    if (clauses.length < 2) {
      clauses = s.paras
        .map((p) => plainText(p))
        .join('，')
        .split(/[。！？；，]|——/)
        .map((t) => t.trim())
        .filter((t) => countGraphemes(t) >= 8);
    }
    clauses = clauses.slice(0, 4);
    const bullets = items.length >= 2 ? items : clauses;
    const inner = `
      <span class="tag">${String(i + 1).padStart(2, '0')} / ${String(secs.length).padStart(2, '0')}</span>
      <div class="title" style="font-size:64px;">${titleHtml}</div>
      ${bullets.length >= 2
        ? `<ul class="list">${bullets.map((it) => `<li>${escapeHtml(clip(plainText(it), 72))}</li>`).join('')}</ul>`
        : `<div class="para">${escapeHtml(truncateByGrapheme(para, 110).text)}</div>`}
      <div class="page">${escapeHtml(data.foot || '')}</div>`;
    files.push({ name: `${cardsDir}/card-${String(i + 1).padStart(2, '0')}.html`, content: SHELL(`${title} ${i + 1}`, inner) });
  });

  if (coverImage) {
    const siteInner = `
      <span class="tag">${escapeHtml(data.siteTag || '站点实拍')}</span>
      <div class="title" style="font-size:60px;">${escapeHtml(data.siteTitle || '打开就是长这样')}</div>
      <img class="shot" src="${escapeHtml(coverImage)}" alt="站点截图">
      <div class="page">${escapeHtml(data.foot || '')}</div>`;
    files.push({ name: `${cardsDir}/card-05-site.html`, content: SHELL(`${title} 站点`, siteInner) });
  }

  return { title, body, tags, cta, note, noteMd, files, chars: countGraphemes(body), truncated, limit };
}
