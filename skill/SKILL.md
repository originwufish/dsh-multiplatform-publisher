---
name: dsh-multiplatform-publisher
description: 把任意素材改写成公众号/小红书/CSDN/掘金/知乎/GitHub Pages 可发布的物料，最后按平台投递草稿。素材可以是本地开源项目（附带仓库开源化：补 README/LICENSE、敏感信息体检），也可以是一个想法、一个观点、一次踩坑、一张图片——只要能讲成一件事就能成稿。负责事实抽取、平台化改写、排版、发布前校验与推送调度；不代登录、不默认真发布。
---

# 多平台内容分发

三个阶段，各自可独立使用：

1. **开源化**：扫描项目 → 补齐 README/LICENSE/协作文件/仓库卫生 → 敏感信息体检（只有素材是代码仓库时才需要）
2. **物料化**：写一篇源稿 → 按平台改写排版 → 校验
3. **投递**：按平台把物料推进草稿箱（默认 dry-run）

阶段二的输入只有一件事：**能做成文章的原始资料**。仓库、文档、日志、一句想法、一个观点、一张图都可以。角色标记描述的是文章骨架（钩子/定义/证据/边界），跟素材本身是什么无关；`--project` 只用来取配图和事实，没有仓库时直接省略。

## 阶段一：开源化

```bash
node scripts/scan-project.mjs <项目> project-report.json
node scripts/opensourceize.mjs --project <项目> --license MIT          # 默认 dry-run，只打印计划
node scripts/opensourceize.mjs --project <项目> --license MIT --apply  # 真正写盘
```

产物默认落 `<项目>/.opensource/`，只新增不覆盖；已存在同名文件跳过并记录。`--out .` 才会写进仓库本身，`--force` 才覆盖。许可证不给就不落盘，只在计划里建议 MIT / Apache-2.0。

体检命中 `.env`、私钥、硬编码 token、>10MB 大文件时列为**阻塞项**，只报告不改代码。

细节：`references/opensource-playbook.md`

> **已知缺口（待补，见 CHANGELOG Planned）**：本阶段默认手上有仓库。原料只有一句想法、一个观点、一张图时没有可扫的项目，这里会空转，直接进阶段二容易写出缺事实的稿子。暂时的人工兜底：先明确列出「手上已有什么」与「还缺什么」，缺的事实向用户确认，不要自行补写；等「素材补全」流程落地后再自动化。

## 阶段二：物料化

```bash
node scripts/build-packages.mjs \
  --article demo/articles/05-cli-anything.md --project <项目> \
  --out dist --platforms wechat,csdn,juejin,zhihu,xhs,gpages --date 2026-12-04 \
  --bundle          # 可选：额外产出五平台合订稿，图片内嵌，可直接发给别人看
  --cover-design    # 可选：生成公众号 2.35:1 版式封面（需 Chrome，可用 --cover-chrome 指定）

node scripts/check-packages.mjs dist/<包名>   # 必须 0 失败才允许进入阶段三
```

**公众号封面必须单独出**。列表页和朋友圈都按 2.35:1 裁切，正文配图比例五花八门，直接拿正片当封面，主体一定被切。`--cover-design` 用同一张素材做「左图右字」：左边 `object-fit:cover` 铺满 400×383，右边放 kicker（默认取 `package` 名大写 + `DSH SKILL`，可用 frontmatter `coverKicker` / `coverKickTail` 改）、标题（自动折两行）、摘要首句（超过 52 字截断加省略号），配色取自 `coverAccent`（默认深绿 `#2f6b4f`）。输出 `wechat/upload/cover-design.png`，2 倍分辨率 1800×766，`preview.html` 优先引用它。

`--bundle` 会把五个平台拼成一份 `<包名>-五平台成稿.md`：公众号转纯文本、小红书原样保留，所有图片换成 data URI 内嵌（>200KB 先用 ffmpeg 压到 `--bundle-max-width`，默认 1200px），这样文件挪到任何目录、发给任何人都不裂图。小图不压，直接内嵌。

**源稿用「角色标记」分节，构建时按平台重组成不同体裁**，不是同一份 Markdown 复制六遍：

```
## [hook] 一个绕不过去的场景      ← 掘金/小红书留，CSDN 丢
## [define] 一句话说清楚          ← 所有平台都要，落到各平台首段
## [experience] 我用了一遍         ← 必填，第一人称实测，配 1 张图
## [why] 为什么是现在
## [features] 它具体做了哪几件事   ← 转 - 1. 编号（CSDN/掘金）或 - 项目（知乎）
## [hardest] 最难的一处
## [guard] 怎么让它不变质
## [status] 现在到什么程度
## [boundary] 不适合什么场景       ← 只有知乎保留
## [takeaway] 如果要试我的建议
```

角色可省略，不写标记时按关键词自动识别（起因/判断/做了什么/最难/现状/建议…）；没写 `[define]` 时用 `digest` 兜底合成。

### 必做：一段第一人称 + 一张配图

每篇源稿必须有且只有一段 `[experience]`。读者不缺口号式的介绍，缺的是「这事真发生过吗」。所以这一段要写成一个可复述的现场，而不是结论罗列：

- **第一人称，讲具体动作**：拿什么场景试的、输入了什么参数、点了哪一步、等了多久、出来什么结果。写「我把十二张 HEIC 拖到格式盘上」，不写「它支持批量转换」。
- **素材不是工具时，写「我为什么这么想」**：观点、想法、一张图这类素材没有使用过程，就写触发它的具体场景——先看到什么、在哪一步被卡住、原来以为是什么、后来改了哪个判断。同样是现场，不是立场宣言。
- **必须有一个卡壳的地方**。全顺的体验不可信，写清哪里不顺手、哪里有代价（慢、要装引擎、手势要适应），或者哪个判断被现实修正过。
- **数字和参数要有出处**：来自 README、源码或实际运行输出。可以按项目文档推演一次合理的使用过程，但不得编造 API 名、性能数字、版本号；不确定就写「按 README 的说法」。
- **不要写成评测结论**。这一段只交代「我做了什么、遇到什么」，判断留给 `[why]` 和 `[takeaway]`。

同一段经历会按平台惯例落到不同位置，骨架由 `profiles/<平台>.json` 决定：

| 平台 | 小节标题 | 位置逻辑 |
|---|---|---|
| 公众号 | 我拿它做了什么 | 紧跟开头，先给故事再给判断 |
| CSDN | 实测：我拿它跑了一遍 | 放在「为什么值得关注」之后，当可检索的证据 |
| 掘金 | 我先自己用了一遍 | 定义之后立刻上场景，撑住「先有由头」 |
| 知乎 | 我自己用下来的感受 | 作为论证的一环，接在结论之后 |
| 小红书 | 无小标题 | 接在 hook 后，拆成一句一行做自证 |

**配图**：这一节必须带 1 张图，图放 `demo/articles/images/<包名>/`，正文里用相对路径引用，alt 写清画面内容。

- **优先用项目自己的素材**：仓库 `docs/`、`assets/`、`.github/assets/` 里的截图、示例页渲染结果、演示截帧。这类图天然和项目同一套配色与画法，也不会和正文对不上。
- 需要现生成时，先翻一遍仓库现有图片，把配色、线条粗细、背景明暗、是否带 Fig 编号这些特征写进提示词，让新图并入同一视觉体系；不要引入与仓库无关的插画风格。
- 生成图必须在 alt 或上下文里标明是示意，不能伪装成实拍。
- 小红书走 `--site-shot` 把同一张图做成实拍卡（`siteTag` / `siteTitle` 按素材性质写，如「成片截帧」「我的实拍」），不要另找一张；`object-fit: contain`，工程图要完整显示边框和编号，不许裁切。

frontmatter 至少给 `title` / `digest` / `tags` / `name`；按平台派生标题与摘要用 `title_<平台>` / `digest_<平台>`：

```yaml
title_wechat: "70 个软件，一行命令"          # 公众号 ≤22 字
title_csdn:   "2026 年最值得关注的…"        # 带年份 + 判断
title_juejin: "CLI-Anything：明天的用户不是人，是 Agent"
title_zhihu:  "如何评价 CLI-Anything？"     # 必须是问句
title_xhs:    "让 AI 直接指挥 GIMP，这个项目开源了"
digest_wechat: "…"   # 公众号 ≤80
digest_csdn: "…"     # CSDN ≤90
```

平台规则在 `profiles/<平台>.json`，每条都带样本出处——从该平台高互动文章的骨架反推，不是凭空定的。机制与新增平台的方法见 `references/platform-profiles.md`。

产物：

```
dist/<包名>/
├── index.md / manifest.json
├── wechat/{article.html,preview.html,upload/,cover-design.png}
├── csdn/{article.md,images/}
├── juejin|zhihu/{article.md,images/}
├── gpages/<date>-<slug>.md
├── xhs/{note.txt,cover.html,cards/,screens/}
└── <包名>-五平台成稿.md          # 仅 --bundle 时生成，图片已内嵌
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

平台体裁层面的额外硬规则（仅对带 `profile` 的新产物生效）：

- 各平台必备小节必须齐全（CSDN：一句话/核心技术亮点/适合谁用；掘金：一句话/核心能力亮点/写在最后；知乎：先说结论/这套思路不适合什么场景）
- 每个平台都必须有使用经历段：按 profile 里 `experience` 的标题逐平台核对（公众号「我拿它做了什么」、CSDN「实测：我拿它跑了一遍」、掘金「我先自己用了一遍」、知乎「我自己用下来的感受」），缺了就 `✗`
- 小红书必须有 5 张图卡（封面 + 4 张内容卡）+ 1 张实拍卡；实拍卡由 `--site-shot` 提供
- 正文不得残留 `[hook]` 这类角色标记
- 知乎标题必须是问句
- CSDN / 掘金 / 知乎三份 `article.md` 不得字节级相同（反同构保护）

- 小红书正文不由 Wechatsync 写入（扩展 2.0.10 限制），投递后必须核对正文或人工粘贴 note.txt
