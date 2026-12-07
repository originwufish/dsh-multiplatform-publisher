// 平台化改写引擎：把一篇带角色标记的源稿，按平台 profile 重构成该平台的体裁
// 与 render-other.mjs 的区别：这里做的是结构性变换（选段、换标题、换列表样式、加/减结尾段），不是拼字符串
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter, parseBlocks, countText } from './md.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROFILE_DIR = path.resolve(HERE, '../../profiles');

// 角色关键词：源稿小标题里出现这些词，就归到对应角色
const ROLE_ALIASES = {
  hook: ['hook', '起因', '背景', '缘起', '场景', '由头'],
  define: ['define', '是什么', '一句话', '定义', '概述', '简介'],
  why: ['why', '判断', '为什么', '动机', '取舍', '出发点'],
  experience: ['experience', '实测', '上手', '体验', '用下来', '我拿它', '使用记录'],
  features: ['features', '能力', '功能', '亮点', '做了什么', '核心'],
  hardest: ['hardest', '最难', '难点', '踩坑', '细节'],
  guard: ['guard', '防退化', '机制', '质量', '校验', '维护', '不腐化'],
  status: ['status', '现状', '规模', '数据', '进度', '到什么程度'],
  boundary: ['boundary', '边界', '不适合', '限制', '局限', '不适用'],
  takeaway: ['takeaway', '建议', '经验', '可抄', '总结', '适合谁'],
};

export function loadProfile(id) {
  const p = path.join(PROFILE_DIR, `${id}.json`);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export function listProfiles() {
  if (!fs.existsSync(PROFILE_DIR)) return [];
  return fs.readdirSync(PROFILE_DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
}

function detectRole(headingText) {
  const t = String(headingText || '').toLowerCase();
  // 显式标记优先：[hook] 或 【hook】
  const marked = t.match(/^\s*[\[【]\s*([a-z]+)\s*[\]】]/);
  if (marked && ROLE_ALIASES[marked[1]]) return marked[1];
  for (const [role, words] of Object.entries(ROLE_ALIASES)) {
    if (words.some((w) => t.includes(w))) return role;
  }
  return null;
}

function stripRoleMarker(text) {
  return String(text || '')
    .replace(/^\s*[\[【]\s*[a-z]+\s*[\]】]\s*/, '')
    .trim();
}

// 把源稿切成「角色段」。没有角色标记的段落归到前一个角色，开头无主的段落归到 hook。
export function parseSourceArticle(raw) {
  const { data, body } = parseFrontmatter(raw);
  const blocks = parseBlocks(body);
  const sections = [];
  const cleaned = [];
  let current = { role: 'hook', title: '', blocks: [] };

  for (const b of blocks) {
    if (b.type === 'heading' && b.level <= 2) {
      const role = detectRole(b.text);
      if (role) {
        if (current.blocks.length || current.title) sections.push(current);
        current = { role, title: stripRoleMarker(b.text), blocks: [] };
        cleaned.push({ ...b, text: stripRoleMarker(b.text) });
        continue;
      }
    }
    current.blocks.push(b);
    cleaned.push(b);
  }
  if (current.blocks.length || current.title) sections.push(current);

  const roleMap = {};
  for (const s of sections) if (!roleMap[s.role]) roleMap[s.role] = s;

  // 兜底：源稿没写 [define] 时，用摘要合成「一句话说清楚」，避免整段缺失
  if (!roleMap.define && data.digest) {
    roleMap.define = { role: 'define', title: '一句话说清楚', blocks: [{ type: 'para', text: data.digest }] };
  }

  return { data, sections, roleMap, allBlocks: cleaned };
}

// 列表块 → 指定样式
function renderList(block, style) {
  const items = block.items || [];
  if (style === 'numbered-prefix') return items.map((it, i) => `- ${i + 1}. ${it}`).join('\n');
  if (style === 'numbered') return items.map((it, i) => `${i + 1}. ${it}`).join('\n');
  if (style === 'dash') return items.map((it) => `- ${it}`).join('\n');
  return items.map((it) => `- ${it}`).join('\n');
}

// 单块 → markdown 字符串
function blockToMd(b, opts) {
  const { listStyle = 'bullets', codeMax = 99, short = false } = opts;
  if (b.type === 'heading') return `${'#'.repeat(Math.max(2, b.level))} ${b.text}`;
  if (b.type === 'para') return b.text;
  if (b.type === 'quote') return b.text.split('\n').map((l) => `> ${l}`).join('\n');
  if (b.type === 'list') return renderList(b, listStyle);
  if (b.type === 'code') return '```' + (b.lang || '') + '\n' + b.text + '\n```';
  if (b.type === 'table') {
    return [
      `| ${b.header.join(' | ')} |`,
      `| ${b.header.map(() => '---').join(' | ')} |`,
      ...b.rows.map((r) => `| ${r.join(' | ')} |`),
    ].join('\n');
  }
  if (b.type === 'image') return `![${b.alt || ''}](${b.src})`;
  if (b.type === 'hr') return '---';
  return '';
}

function renderSection(sec, spec, profile, ctx) {
  const listStyle = profile.listStyle || 'bullets';
  const codeMax = profile.codeMax ?? 99;
  let blocks = sec.blocks.filter((b) => b.type !== 'hr');

  // 代码块按平台配额裁剪：公众号 0 个，掘金 5 个，知乎 2 个
  const codeCount = blocks.filter((b) => b.type === 'code').length;
  if (codeCount > codeMax) {
    let seen = 0;
    const kept = [];
    for (const b of blocks) {
      if (b.type === 'code') {
        seen += 1;
        if (seen > codeMax) continue;
      }
      kept.push(b);
    }
    blocks = kept;
    if (ctx.warnings) ctx.warnings.push(`${profile.id}: 段落「${sec.title}」代码块 ${codeCount} 个，裁到 ${codeMax} 个`);
  }

  if (!blocks.length) return '';

  const bodyMd = blocks
    .map((b) => {
      // 短段落模式：一个列表项拆成一行，去掉长句
      if (spec.mode === 'shortlist' && b.type === 'list') {
        return (b.items || []).map((it) => `· ${it}`).join('\n');
      }
      if (spec.mode === 'short' && b.type === 'para') {
        return b.text
          .split(/[。！？]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => s + '。')
          .join('\n');
      }
      return blockToMd(b, { listStyle, codeMax });
    })
    .filter(Boolean)
    .join('\n\n');

  const heading = spec.heading
    ? (() => {
        // 源稿小标题已经带前缀时不再重复叠加，避免「最难的一处：最难的一处：…」
        const prefix = spec.heading.split('{hardestTitle}')[0];
        if (spec.heading.includes('{hardestTitle}') && prefix && sec.title.startsWith(prefix.trim())) return sec.title;
        return spec.heading.replace(/\{name\}/g, ctx.name).replace(/\{hardestTitle\}/g, sec.title);
      })()
    : '';
  if (!heading) return bodyMd;
  return `## ${heading}\n\n${bodyMd}`;
}

/**
 * 按 profile 选段并重组 blocks，供需要 blocks 形态的渲染器（公众号）使用
 * 与 renderPlatform 同源规则：同样丢角色、同样裁代码、同样换标题
 */
export function selectBlocksForProfile({ platform, profile, src, keepHeadings = false }) {
  const ctx = { name: src.data.name || src.data.projectName || src.data.package || '', warnings: [] };
  const out = [];
  for (const spec of profile.sections || []) {
    if (spec.role === 'closing') continue;
    if ((profile.dropRoles || []).includes(spec.role)) continue;
    const sec = src.roleMap[spec.role];
    if (!sec) continue;
    let bs = sec.blocks.filter((b) => b.type !== 'hr');
    const codeMax = profile.codeMax ?? 99;
    const codeCount = bs.filter((b) => b.type === 'code').length;
    if (codeCount > codeMax) {
      let seen = 0;
      bs = bs.filter((b) => {
        if (b.type !== 'code') return true;
        seen += 1;
        return seen <= codeMax;
      });
    }
    if (!bs.length) continue;
    if (spec.heading || (keepHeadings && sec.title)) {
      const prefix = spec.heading ? spec.heading.split('{hardestTitle}')[0] : '';
      const text = spec.heading
        ? (spec.heading.includes('{hardestTitle}') && prefix && sec.title.startsWith(prefix.trim())
          ? sec.title
          : spec.heading.replace(/\{name\}/g, ctx.name).replace(/\{hardestTitle\}/g, sec.title))
        : sec.title;
      out.push({ type: 'heading', level: 2, text });
    }
    out.push(...bs);
  }
  return out;
}

function pickTitle(profile, src) {
  const { data } = src;
  const explicit = data[`title_${profile.id}`];
  if (explicit) return explicit;
  const tpl = profile.title?.template || '{name}';
  const tokens = {
    name: data.name || data.projectName || '',
    year: String(data.date || new Date().toISOString().slice(0, 10)).slice(0, 4),
    category: data.category || '开源项目',
    judgement: data.judgement || '',
    '{数字}': data.count || '',
  };
  // 有未填的 token 就退回主标题，避免产出半截标题
  if (/\{(name|judgement|category)\}/.test(tpl)) {
    const missing = (tpl.match(/\{(name|judgement|category)\}/g) || []).some((k) => !tokens[k.replace(/[{}]/g, '')]);
    if (missing) return data.title || tokens.name || '未命名';
  }
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (tokens[k] != null && tokens[k] !== '' ? tokens[k] : m));
}

function pickDigest(profile, src) {
  return src.data[`digest_${profile.id}`] || src.data.digest || '';
}

/**
 * 主入口：按 profile 生成该平台专属正文
 * @returns {{ fileName:string, content:string, stats:object, title:string, digest:string, warnings:string[] }}
 */
export function renderPlatform({ platform, profile, src, date }) {
  if (!profile) throw new Error(`没有找到平台 profile：${platform}`);
  const ctx = { name: src.data.name || src.data.projectName || src.data.package || '', warnings: [] };
  const title = pickTitle(profile, src);
  const digest = pickDigest(profile, src);
  const parts = [];

  for (const spec of profile.sections || []) {
    if (spec.role === 'closing') {
      const line = src.data.closing || src.data[`closing_${platform}`];
      const repo = src.data.repo ? `仓库地址：${src.data.repo}` : '';
      const para = [line, repo].filter(Boolean).join('\n\n');
      if (para) parts.push(`## ${spec.heading || '写在最后'}\n\n${para}`);
      continue;
    }
    const sec = src.roleMap[spec.role];
    if (!sec) continue;
    if ((profile.dropRoles || []).includes(spec.role)) continue;
    const md = renderSection(sec, spec, profile, ctx);
    if (md) parts.push(md);
  }

  const bodyText = parts.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  const content = `# ${title}\n\n> ${digest}\n\n${bodyText}\n`;
  const stats = countText(content);
  return {
    fileName: 'article.md',
    content,
    stats,
    title,
    digest,
    warnings: ctx.warnings,
    profile: { id: profile.id, label: profile.label, genre: profile.genre },
  };
}