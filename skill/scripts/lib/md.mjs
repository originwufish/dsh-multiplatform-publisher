// Markdown 解析与文本工具：零依赖，够用即可（heading / para / list / code / quote / table / image / hr）
export function parseFrontmatter(text) {
  const src = text.replace(/^\uFEFF/, '');
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: src };
  const data = {};
  let listKey = null;
  let item = null;
  for (const line of m[1].split(/\r?\n/)) {
    const itemStart = line.match(/^\s*-\s*([A-Za-z0-9_-]+):\s*(.*)$/);
    if (itemStart && listKey) {
      item = { [itemStart[1]]: stripQuotes(itemStart[2]) };
      data[listKey].push(item);
      continue;
    }
    const itemScalar = line.match(/^\s*-\s*(.+)$/);
    if (itemScalar && listKey) {
      data[listKey].push(stripQuotes(itemScalar[1]));
      item = null;
      continue;
    }
    const sub = line.match(/^\s{2,}([A-Za-z0-9_-]+):\s*(.*)$/);
    if (sub && item) {
      item[sub[1]] = stripQuotes(sub[2]);
      continue;
    }
    const mm = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!mm) continue;
    const key = mm[1];
    const rawVal = mm[2].trim();
    if (!rawVal) {
      data[key] = [];
      listKey = key;
      item = null;
      continue;
    }
    listKey = null;
    item = null;
    if (/^\[.*\]$/.test(rawVal)) {
      data[key] = rawVal.slice(1, -1).split(',').map((s) => stripQuotes(s.trim())).filter(Boolean);
    } else {
      data[key] = stripQuotes(rawVal);
    }
  }
  return { data, body: src.slice(m[0].length) };
}

function stripQuotes(v = '') {
  return String(v).trim().replace(/^['"]|['"]$/g, '');
}

export function parseBlocks(body) {
  const lines = body.replace(/\r/g, '').split('\n');
  const blocks = [];
  let i = 0;
  const isBlank = (s) => !s || !s.trim();

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }

    if (/^```/.test(line)) {
      const lang = line.replace(/^```/, '').trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      blocks.push({ type: 'code', lang, text: buf.join('\n') });
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) { blocks.push({ type: 'hr' }); i++; continue; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { blocks.push({ type: 'heading', level: h[1].length, text: h[2].trim() }); i++; continue; }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push({ type: 'quote', text: buf.join('\n') });
      continue;
    }
    const img = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
    if (img) { blocks.push({ type: 'image', alt: img[1], src: img[2] }); i++; continue; }
    if (/^(\*|-|\+)\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const ordered = /^\d+\.\s+/.test(line);
      const items = [];
      while (i < lines.length && (/^(\*|-|\+)\s+/.test(lines[i]) || /^\d+\.\s+/.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))) {
        if (/^(\*|-|\+)\s+/.test(lines[i])) items.push(lines[i++].replace(/^(\*|-|\+)\s+/, '').trim());
        else if (/^\d+\.\s+/.test(lines[i])) items.push(lines[i++].replace(/^\d+\.\s+/, '').trim());
        else if (items.length) items[items.length - 1] += ' ' + lines[i++].trim();
        else i++;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }
    const next = lines[i + 1] || '';
    if (line.includes('|') && /^\|?\s*:?-{2,}/.test(next.trim())) {
      const header = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|')) rows.push(splitRow(lines[i++]));
      blocks.push({ type: 'table', header, rows });
      continue;
    }
    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !/^(#{1,6})\s|^```|^>\s?/.test(lines[i]) && !/^!\[/.test(lines[i].trim()) && !/^(\*|-|\+)\s+/.test(lines[i]) && !/^\d+\.\s+/.test(lines[i])) {
      buf.push(lines[i++].trim());
    }
    if (buf.length) blocks.push({ type: 'para', text: buf.join(' ') });
    else i++;
  }
  return blocks;
}

function splitRow(line) {
  return line.trim().replace(/^\||\|$/g, '').split('|').map((s) => s.trim());
}

export function escapeHtml(s = '') {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// 行内渲染：顺序保护图片与代码，再处理加粗/斜体/链接/删除线
export function renderInline(text, handlers = {}) {
  const { image, link, code } = handlers;
  const slots = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => {
    slots.push(code ? code(c) : `<code>${escapeHtml(c)}</code>`);
    return `\u0001${slots.length - 1}\u0001`;
  });
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, alt, src) => {
    slots.push(image ? image(alt, src) : `<img alt="${escapeHtml(alt)}" src="${src}">`);
    return `\u0001${slots.length - 1}\u0001`;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, label, href) => {
    slots.push(link ? link(label, href) : `<a href="${href}">${label}</a>`);
    return `\u0001${slots.length - 1}\u0001`;
  });
  s = escapeHtml(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return s.replace(/\u0001(\d+)\u0001/g, (_, k) => slots[Number(k)]);
}

export function plainText(text) {
  return text
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const seg = new Intl.Segmenter('zh', { granularity: 'grapheme' });
export function countGraphemes(str = '') {
  let n = 0;
  for (const _ of seg.segment(str)) n++;
  return n;
}

export function countText(text) {
  const clean = plainText(text);
  const zh = (clean.match(/[\u4e00-\u9fff]/g) || []).length;
  const en = (clean.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9][A-Za-z0-9._%+-]*/g) || []).length;
  return { zh, en, total: zh + en };
}

export function truncateByGrapheme(str, max) {
  if (countGraphemes(str) <= max) return { text: str, truncated: false };
  let out = '';
  let n = 0;
  for (const { segment } of seg.segment(str)) {
    if (n + countGraphemes(segment) > max - 1) break;
    out += segment;
    n++;
  }
  return { text: out + '…', truncated: true };
}
