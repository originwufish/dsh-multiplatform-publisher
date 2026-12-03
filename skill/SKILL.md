---
name: project-multiplatform-publisher
description: 把一个本地项目做成可开源发布的仓库，并改写成公众号/小红书/CSDN/掘金/知乎/GitHub Pages 可发布的物料，最后按平台投递草稿。适合“项目做完了想开源 + 想发出去”。负责事实抽取、开源文件补齐、敏感信息体检、平台化改写、排版、发布前校验与推送调度；不代登录、不默认真发布。
---

# 项目开源化与多平台分发

三个阶段，各自可独立使用：

1. **开源化**：扫描项目 → 补齐 README/LICENSE/协作文件/仓库卫生 → 敏感信息体检
2. **物料化**：写一篇源稿 → 按平台改写排版 → 校验
3. **投递**：按平台把物料推进草稿箱（默认 dry-run）

## 阶段一：开源化

```bash
node scripts/scan-project.mjs <项目> project-report.json
node scripts/opensourceize.mjs --project <项目> --license MIT          # 默认 dry-run，只打印计划
node scripts/opensourceize.mjs --project <项目> --license MIT --apply  # 真正写盘
```

产物默认落 `<项目>/.opensource/`，只新增不覆盖；已存在同名文件跳过并记录。`--out .` 才会写进仓库本身，`--force` 才覆盖。许可证不给就不落盘，只在计划里建议 MIT / Apache-2.0。

体检命中 `.env`、私钥、硬编码 token、>10MB 大文件时列为**阻塞项**，只报告不改代码。

细节：`references/opensource-playbook.md`

## 阶段二：物料化

```bash
node scripts/build-packages.mjs \
  --article demo/articles/02-port-site-wechat.md --project <项目> \
  --out dist --platforms wechat,csdn,juejin,zhihu,xhs,gpages --date 2026-12-03

node scripts/check-packages.mjs dist/<包名>   # 必须 0 失败才允许进入阶段三
```

源稿是一篇 Markdown，frontmatter 至少给 `title` / `digest` / `tags`；公众号再加 `cover`，小红书加 `coverTitle` / `coverSub` / `stats` / `cta`。

产物：

```
dist/<包名>/
├── index.md / manifest.json
├── wechat/{article.html,preview.html,upload/,cover-design.png}
├── csdn/{article.md,images/}
├── juejin|zhihu/{article.md,images/}
├── gpages/<date>-<slug>.md
└── xhs/{note.txt,cover.html,cards/,screens/}
```

各平台体裁与硬指标：`references/platform-*.md`；写作套路：`writing-patterns.md`。

## 阶段三：投递

```bash
# 公众号（个人未认证号）：走 Wechatsync 网页会话，投 article.html，保留排版
node scripts/publish.mjs --platform weixin --pkg dist/<包名> --targets weixin --no-dry-run

# 知乎 / 掘金 / CSDN：投 article.md
node scripts/publish.mjs --platform wechatsync --pkg dist/<包名> --targets zhihu,juejin,csdn

# 已认证服务号：官方 draft 接口
node scripts/publish.mjs --platform wechat --pkg dist/<包名> --mode draft --dry-run
```

投递优先复用现成工具（已做生态查重，见 `references/ecosystem-survey.md`）：中文平台走 Wechatsync CLI（复用浏览器登录态，30+ 平台），Pages 交给 `dsh-gh-pages-artifacts` 或站点 Actions，`csdn/juejin` 内置 Cookie 适配器仅作实验分支。

- 默认 `--dry-run`；真实写入必须 `--no-dry-run` 才生效，且 `--mode publish` 需要再加 `--yes-publish` 双开关
- 凭据只读环境变量：`WECHAT_APPID/WECHAT_SECRET`、`CSDN_COOKIE`、`JUEJIN_COOKIE`、`BROWSER_STATE`
- 每次结果追加 `publish-log.json`（时间/平台/包/文章 ID/结果），同一包有文章 ID 时跳过，避免重复草稿
- 缺凭据直接失败并给出获取方式，不伪造成功

通道细节与失败模式：`references/publishing.md`

## 发布边界

公众号个人主体/未认证号没有 draft 权限，只能走“物料 + 手工粘贴”或 WechatSync 类浏览器扩展；脚本会明确降级提示。小红书/知乎无写接口，依赖已登录的浏览器会话（Playwright storageState），未安装则报错退出。CSDN/掘金用 Cookie，接口随平台改版可能失效，适配层集中在 `lib/publish/*.mjs`。

## 校验规则

`check-packages.mjs` 输出 `✓ / ! / ✗`，有 `✗` 退出码 1。检查标题/摘要长度、图片存在、占位符与素材数一致、本地路径残留、“保证/绝对/100%”类用语、话题数、代码块数量。改稿后必须重跑到 0 失败。

- 小红书正文不由 Wechatsync 写入（扩展 2.0.10 限制），投递后必须核对正文或人工粘贴 note.txt
