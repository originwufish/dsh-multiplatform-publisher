import { countText } from './md.mjs';

export function toMarkdown(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'heading') out.push(`${'#'.repeat(Math.max(2, b.level))} ${b.text}`);
    else if (b.type === 'para') out.push(b.text);
    else if (b.type === 'quote') out.push(b.text.split('\n').map((l) => `> ${l}`).join('\n'));
    else if (b.type === 'list') out.push(b.items.map((it, i) => (b.ordered ? `${i + 1}. ${it}` : `- ${it}`)).join('\n'));
    else if (b.type === 'code') out.push('```' + (b.lang || '') + '\n' + b.text + '\n```');
    else if (b.type === 'table') out.push([`| ${b.header.join(' | ')} |`, `| ${b.header.map(() => '---').join(' | ')} |`, ...b.rows.map((r) => `| ${r.join(' | ')} |`)].join('\n'));
    else if (b.type === 'image') out.push(`![${b.alt || ''}](${b.src})`);
    else if (b.type === 'hr') out.push('---');
    out.push('');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function renderOther(ctx) {
  const { platform, data, blocks } = ctx;
  const title = data.title || '';
  const digest = data.digest || '';
  const tags = Array.isArray(data.tags) ? data.tags : String(data.tags || '').split(/[,\s]+/).filter(Boolean);
  const body = toMarkdown(blocks);
  const stats = countText(body);

  if (platform === 'gpages') {
    const fm = [
      '---',
      `title: "${String(title).replace(/"/g, '\\"')}"`,
      `description: "${String(digest).replace(/"/g, '\\"')}"`,
      `date: ${data.date || new Date().toISOString().slice(0, 10)}`,
      `tags: [${tags.map((t) => `"${t}"`).join(', ')}]`,
      data.cover ? `cover: ${data.cover}` : null,
      data.author ? `author: "${data.author}"` : null,
      '---',
    ].filter(Boolean).join('\n');
    return { fileName: `${data.date || ''}-${slug(title)}.md`.replace(/^-/, ''), content: `${fm}\n\n${body}`, stats, title };
  }

  const footer = data.footer ? `\n\n---\n\n${data.footer}\n` : '';
  const content = `# ${title}\n\n> ${digest}\n\n${body}${footer}`;
  return { fileName: 'article.md', content, stats, title };
}

export function slug(s) {
  return String(s)
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fff]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'post';
}

export function renderMeta(ctx) {
  const { platform, data, extra = {} } = ctx;
  return JSON.stringify({
    platform,
    title: data.title,
    digest: data.digest || '',
    author: data.author || '',
    tags: Array.isArray(data.tags) ? data.tags : [],
    cover: data.cover || '',
    generatedAt: new Date().toISOString(),
    ...extra,
  }, null, 2) + '\n';
}
