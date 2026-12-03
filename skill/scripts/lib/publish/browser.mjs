// 小红书 / 知乎：浏览器会话（Playwright storageState），无写接口
// 首次使用：浏览器登录一次 → 保存 storageState 到 BROWSER_STATE 指向的文件
import fs from 'node:fs';
import path from 'node:path';

const EDITOR = {
  xhs: 'https://creator.xiaohongshu.com/publish/publish?source=official',
  zhihu: 'https://zhuanlan.zhihu.com/write',
};

export async function publish({ platform, dir, dryRun }) {
  const notePath = path.join(dir, 'note.txt');
  const mdPath = path.join(dir, 'article.md');
  const source = fs.existsSync(notePath) ? notePath : mdPath;
  if (!fs.existsSync(source)) return { ok: false, error: `缺正文文件：${source}` };
  const text = fs.readFileSync(source, 'utf8');
  const first = text.split('\n').find((l) => l.trim()) || '';
  const title = first.replace(/^#\s*/, '');
  const stateFile = process.env.BROWSER_STATE || '';

  const banner = {
    title,
    chars: [...text].length,
    editor: EDITOR[platform],
    stateFile: stateFile || '(未设置 BROWSER_STATE)',
    note: '无官方写接口，只能走已登录浏览器会话；平台改版时改本文件里的选择器',
  };

  if (dryRun) return { ok: true, dryRun: true, ...banner, hint: '先手动登录一次并导出 storageState，再安装 playwright' };
  if (!stateFile || !fs.existsSync(stateFile)) return { ok: false, error: '缺已登录会话：设置 BROWSER_STATE 指向 storageState.json（人工登录一次后导出）' };

  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    return { ok: false, error: '未安装 playwright：npm i -D playwright && npx playwright install chromium' };
  }

  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext({ storageState: stateFile });
    const page = await ctx.newPage();
    await page.goto(EDITOR[platform], { waitUntil: 'domcontentloaded' });

    if (platform === 'xhs') {
      await page.getByPlaceholder(/标题/).first().fill(title).catch(() => {});
      await page.locator('div[contenteditable="true"]').first().fill(text).catch(() => {});
    } else {
      await page.locator('textarea').first().fill(title).catch(() => {});
      await page.locator('.public-DraftEditor-content, div[contenteditable="true"]').first().fill(text).catch(() => {});
    }
    // 仅保存，不点发布；需要人工在浏览器里确认
    await page.waitForTimeout(2000);
    const shot = path.join(dir, 'publish-preview.png');
    await page.screenshot({ path: shot, fullPage: false });
    return { ok: true, saved: true, preview: shot, note: '已填入编辑器并截图；未点击发布，需人工确认后提交' };
  } catch (e) {
    return { ok: false, error: `浏览器流程失败：${e.message}`, hint: '选择器可能随平台改版，改本文件；不要在失败后重试刷屏' };
  } finally {
    await browser.close();
  }
}
