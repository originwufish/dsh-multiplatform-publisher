# dsh-multiplatform-publisher

把「一份原始资料」变成「一份能在公众号、CSDN、掘金、知乎、小红书、GitHub Pages 上直接发的稿子」。

原料可以是项目、文档、日志、一句想法、一个观点、一张图——只要能做成文章的都行，区别只是资料多少。

不是把同一份 Markdown 复制六遍。先把素材抽成事实，再按每个平台的读者和排版重写，最后自动校验能不能发、发没发进去。

## 工作流

![三阶段工作流](assets/workflow.png)

- **01 开源化**：扫描项目 → 补 README/LICENSE/CONTRIBUTING/CI → 敏感信息体检，只增不覆盖
- **02 物料化**：一份源稿 → 按平台改写排版 → 出六种包 → 校验标题、图片、用语，有 `✗` 退回改稿
- **03 投递**：复用浏览器登录态，默认只建草稿；`--no-dry-run` 才真写，`--mode publish` 还要 `--yes-publish`
- 每步结果追加 `publish-log.json`，失败原因原样留下


## 特性

- **原料不挑形态**：仓库、文档、日志、想法、观点、单张图片都能作为输入，唯一的要求是能做成文章；资料的多少不影响流程
- **角色标记描述骨架，不描述素材**：`[hook]` / `[define]` / `[features]` / `[boundary]` 说的是文章结构，跟素材是不是仓库无关；没有仓库时 `--project` 可以省略
- **按平台重写，不是复制**：源稿用 `[hook]` / `[features]` 这类角色标记分节，再由 `profiles/<平台>.json` 决定取舍、顺序、小标题和列表样式——公众号不要代码块，知乎必须留边界段，CSDN 和掘金把功能点转成 `- 1.` 编号
- **发布前硬校验**：标题字数、摘要长度、图片存在性、占位符与素材数一致、承诺性用语、话题数、代码块数量，有 `✗` 直接阻断
- **每篇必带一段第一人称**：讲工具/项目时是 `[experience]`「我用了一遍」，写观点/想法时是「我为什么这么想」——具体到场景、动作、数字和卡壳处，并按平台惯例落到不同位置（公众号紧跟开头、CSDN 当证据、知乎接在结论后、小红书拆成一行一句）；校验器逐平台核这个小节，缺了就失败
- **配图跟着素材走**：优先用素材自带的图（项目 `docs/`、`assets/`、`.github/assets/` 里的截图与工程图，或你手上那张原始图片），保证和内容同一套视觉；小红书实拍卡同一张图 `contain` 呈现，编号与边框不被裁掉
- **公众号封面单独排版**：列表页按 2.35:1 裁切，直接拿正文里的图当封面会被砍掉主体；`--cover-design` 用同一张素材生成 900×383 左图右字封面（2 倍输出 1800×766），落到 `wechat/upload/cover-design.png`，校验器核比例，不够 2.35:1 会告警
- **可选合订稿**：`--bundle` 额外产出五平台合订 Markdown，图片内嵌，换目录不裂图
- **开源化只增不覆盖**：README/LICENSE/CONTRIBUTING/CI/issue 模板一次补齐，已存在的文件跳过并记录
- **敏感信息体检**：`.env`、私钥、硬编码 token、>10MB 大文件列为阻塞项，只报告不改代码
- **投递不重复造轮子**：中文平台复用 Wechatsync 的登录态与图床，自己只做调度和记账

## 看看成品

拿两个当天 GitHub 趋势榜上的真实项目跑了一遍。每个案例的结尾都放了公众号成品的整页渲染缩略图，点开可看完整长图；小红书那套物料在 `demo/dist-full/<包名>/xhs/screens/` 里，01→06 顺序上传。

**案例一：Anatomy**（`wheresryan22/anatomy`，30.6K star，MIT）——同一篇源稿，出来五个不同的标题：

| 平台 | 标题 | 体裁 |
| --- | --- | --- |
| 公众号 | 一个技能，让文档插图自己长出来 | 故事判断型短文，1918 字 |
| CSDN | 2026 年最值得关注的 AI 绘图项目：Anatomy | 年份 + 判断，检索友好 |
| 掘金 | Anatomy：它不画示意图，它造一台真的会动的机器 | 场景切入型长文 |
| 知乎 | 如何评价 Anatomy 这个把技术概念画成等轴测图的 Claude 技能？ | 问句 + 结论先行 |
| 小红书 | 我把限流器画成了一台机器 | 口语钩子，一行一句 |

开头也不一样，掘金从痛点起，CSDN 直接定义，知乎先甩结论，小红书先自证：

```text
公众号 │ 一个技能，让文档插图自己长出来        ← 标题
      │ 这个开源技能不画流程图：你给它一个概念，它先发明一台机器……  ← 摘要框
      │ Anatomy 是一个 Claude 技能……你把它丢给它，它先发明一个物理物件。
掘金 │ 写文档最耗时的从来不是正文，是那张「把原理讲清楚」的图。
CSDN │ ## 一句话说清楚：Anatomy 是什么
     │ Anatomy 是一个 Claude 技能……你把一个技术概念丢给它，它先发明一个物理物件。
知乎 │ 结论先行：它解决的不是「画得好看」，而是「图能不能自己证明自己」。
小红 │ 我把限流器画成了一台机器            ← 封面标题
     │ 一张配图，改了三个晚上              ← 副标题
```

<a href="docs/showcase/case1-anatomy-wechat.jpg"><img src="docs/showcase/case1-anatomy-thumb.jpg" width="430" alt="Anatomy 公众号成品整页"></a>

*Anatomy 的公众号成品：`wechat/preview.html` 整页渲染（430px 手机宽度，未裁切、未修图）。浅绿摘要框、深绿竖线小标题、正文插图与图注都是 HTML 真实效果，粘进编辑器就是这样。点图看[完整长图](docs/showcase/case1-anatomy-wechat.jpg)。*

**案例二：CLI-Anything**（`HKUDS/CLI-Anything`，70.5K star，Apache-2.0）——同一篇源稿，五个平台在标题、字数、骨架上都各不相同：

| 平台 | 标题 | 正文 |
| --- | --- | --- |
| 公众号 | 70 个软件，一行命令 | 1551 字，故事 + 判断 |
| CSDN | 2026 年最值得关注的开源项目：CLI-Anything | 845 字，五段式介绍 |
| 掘金 | CLI-Anything：明天的软件用户不是人，是 Agent | 1087 字，由头 + 七个固定小标题 |
| 知乎 | 如何评价 CLI-Anything 这个项目？ | 1092 字，结论先行 + 分点 |
| 小红书 | 让 AI 直接指挥 GIMP | 一条笔记，一行一句 |

```text
公众号 │ 70 个软件，一行命令              ← 标题
      │ 港大的开源项目：一条命令把 GIMP、Blender 等 70 个软件变成 Agent 能直接调用的命令行。  ← 摘要框
掘金 │ 软件为人而生，明天的用户是 Agent。
     │ 你让 Agent 把这张图的水印去掉，它会给你三段建议，然后让你自己去点「滤镜 → 修复 → 内容识别填充」。
CSDN │ ## 一句话说清楚：CLI-Anything 是什么
     │ 一条命令把任意 GUI 软件变成 Agent 可调用的 CLI。
知乎 │ 结论先行：它解决的是「软件没有 API 但 Agent 要用」这个真问题，做法是把 GUI 操作映射成 CLI。
小红 │ 让 AI 直接指挥 GIMP            ← 标题
     │ 一个绕不过去的场景              ← 副标题
     │ 你让 Agent 把这张图的水印去掉，它会给你三段建议，然后让你自己去点「滤镜 → 修复 → 内容识别填充」。
```

<a href="docs/showcase/case2-cli-wechat.jpg"><img src="docs/showcase/case2-cli-thumb.jpg" width="430" alt="CLI-Anything 公众号成品整页"></a>

*CLI-Anything 的公众号成品：整页 1551 字、3 张图，从「70 个软件，一行命令」讲到三条可抄的经验。点图看[完整长图](docs/showcase/case2-cli-wechat.jpg)。*

五个平台拼成一份可读稿也支持：加 `--bundle` 会额外产出 `<包名>-五平台成稿.md`，图片 data URI 内嵌，发给谁都能直接看，不会裂图。

## 快速开始

```bash
# 1. 开源化（默认 dry-run，看清楚再 --apply）
node skill/scripts/opensourceize.mjs --project ../your-project --license MIT
node skill/scripts/opensourceize.mjs --project ../your-project --license MIT --apply

# 2. 出包 + 校验
node skill/scripts/build-packages.mjs \
  --article article.md --project ../your-project \
  --out dist --platforms wechat,csdn,juejin,zhihu,xhs --cover-design
node skill/scripts/check-packages.mjs dist/<包名>

# 3. 投递（默认 dry-run）
node skill/scripts/publish.mjs --pkg dist/<包名> --platform weixin --targets weixin --no-dry-run
```

## 安装

作为 DSH Skill 使用，把 `skill/` 整个目录复制到 skills 根目录。DSH 默认按 rank 扫描，用户级目录是 `<DSH_HOME>/skills`（`DSH_HOME` 默认 `~/.dsh`），加进去后会被 watcher 自动识别，不用重启：

```bash
# 推荐：用仓库自带脚本同步，带文件数校验
pwsh skill/scripts/install-skill.ps1 -Target "$HOME/.dsh/skills/dsh-multiplatform-publisher"
pwsh skill/scripts/install-skill.ps1 -Target "$HOME/.dsh/skills/dsh-multiplatform-publisher" -DryRun   # 只看差异
```

手工复制也可以：

```bash
cp -r skill ~/.dsh/skills/dsh-multiplatform-publisher                    # macOS/Linux
xcopy skill "%USERPROFILE%\.dsh\skills\dsh-multiplatform-publisher" /E /I  # Windows
```

装完先自检（不碰账号、不写仓库文件）：

```bash
node "$HOME/.dsh/skills/dsh-multiplatform-publisher/scripts/selftest.mjs"
```

投递层需要两个外部依赖：

```bash
npm i -g @wechatsync/cli
# 浏览器安装 Wechatsync 扩展，并登录目标平台
wechatsync platforms --auth
```

## 用法

**阶段一 · 开源化**

```bash
node skill/scripts/scan-project.mjs ../your-project report.json
node skill/scripts/opensourceize.mjs --project ../your-project --license MIT --out . --apply
```

默认写进 `<项目>/.opensource/`；`--out .` 写进仓库本身；`--force` 才覆盖已有文件。许可证只认 MIT / Apache-2.0，不给就只在计划里建议。

**阶段二 · 物料化**

源稿是一篇带「角色标记」的 Markdown——用 `## [hook]` / `## [define]` / `## [features]` / `## [hardest]` / `## [status]` / `## [boundary]` / `## [takeaway]` 分节，构建时由 `profiles/<平台>.json` 决定每段进不进、放哪、叫什么标题、列表用什么样式。

```bash
node skill/scripts/build-packages.mjs \
  --article demo/articles/05-cli-anything.md --project <项目> \
  --out dist --platforms wechat,csdn,juejin,zhihu,xhs,gpages
node skill/scripts/check-packages.mjs dist/<包名>
```

同一份源稿，四个平台的小节结构完全不同：

| 平台 | 小节序列 |
| --- | --- |
| 掘金 | 一句话说清楚 / 为什么是现在 / 核心能力亮点 / 最难的一处 / 怎么让它不变质 / 现在到什么程度 / 写在最后 |
| CSDN | 一句话说清楚 / 为什么值得关注 / 核心技术亮点 / 最难的实现环节 / 项目现状 / 适合谁用 |
| 知乎 | 先说结论 / 为什么会有人做这个 / 它具体做了哪几件事 / 最难的地方在哪 / 怎么让它不变质 / 现在是什么水平 / 这套思路不适合什么场景 / 如果要试我的建议 |
| 公众号 | 先定一个判断 / 他做了什么 / 最难的一处 / 怎么防止退化 / 现在到什么程度 / 三条可抄的经验 |

frontmatter 按平台派生标题和摘要用 `title_<平台>` / `digest_<平台>`；公众号再加 `cover`，小红书加 `coverTitle` / `coverSub` / `stats` / `cta`。机制详见 `skill/references/platform-profiles.md`。

产物：

```
dist/<包名>/
├── index.md / manifest.json
├── wechat/{article.html,preview.html,upload/(图 + cover.png + cover-design.png)}
├── csdn/{article.md,images/}
├── juejin|zhihu/{article.md,images/}
├── gpages/<date>-<slug>.md
└── xhs/{note.txt,cover.html,cards/,screens/}
```

**阶段三 · 投递**

```bash
# 公众号（个人未认证号走网页会话，投 html 保留排版）
node skill/scripts/publish.mjs --pkg dist/<包名> --platform weixin --targets weixin --no-dry-run
# 知乎 / 掘金 / CSDN（投 markdown）
node skill/scripts/publish.mjs --pkg dist/<包名> --platform wechatsync --targets csdn
# 已认证服务号（官方 draft 接口）
node skill/scripts/publish.mjs --pkg dist/<包名> --platform wechat --mode draft --dry-run
```

默认 dry-run；真实写入要 `--no-dry-run`，`--mode publish` 还要再加 `--yes-publish`。每次结果追加 `publish-log.json`。

## 配置

| 变量 | 用途 |
| --- | --- |
| `WECHAT_APPID` / `WECHAT_SECRET` | 已认证服务号的官方草稿接口 |
| `CSDN_COOKIE` / `JUEJIN_COOKIE` | 实验分支，默认不用 |
| `WECHATSYNC_TARGETS` | 默认投递平台列表 |

## 平台现状（实测，2026-12）

| 平台 | 状态 | 说明 |
| --- | --- | --- |
| 公众号 | ✅ 草稿 | 个人未认证号，走 Wechatsync 网页会话，标题/摘要/4 图/封面全部落地 |
| CSDN | ✅ 草稿 | 正文 4 图 3 张成功，第 4 张因扩展返回 JSON 解析错误失败；重试触发平台限流 |
| 小红书 | ⚠️ 半自动 | 标题和 6 图可投；**正文不写**，需调用方补 |
| 知乎 | ❌ 阻塞 | 图片上传成功，创建草稿 `403 PermissionDeniedException`，账号未开通专栏 |
| 掘金 | ⏸ 未登录 | 物料已生成，登录后可投 |
| GitHub Pages | ⏸ 未实测 | 生成 md，交给站点 Actions |

真实投递记录、失败处置与未闭环清单见 [demo/RUNBOOK.md](demo/RUNBOOK.md)。

## 已知限制

- **Wechatsync 的小红书适配器不写正文**。扩展源码（`文章同步助手 2.0.10`）里草稿模板的 `articleContent` / `desc` 恒为空字符串，只写 `articleTitle` 与图片；本文的 `note.txt` 就是给人工粘贴准备的。
- **Wechatsync 的公众号适配器不上传正文图**。它把 `<img>` 写成 `__IMG_01__` 这类文本占位，需在微信编辑器里逐个用「图片 → 本地上传」插入；脚本检测到占位符会在 `manualStep` 里明确告警。
- 公众号个人未认证号没有官方 draft 权限，只能走网页会话，排版差异需人工过一眼。
- 知乎草稿接口对无专栏权限账号一律 403，不是登录态问题。
- CSDN 有发布频率限制，失败后不要立刻重试，否则整批图片都会失败。

## 目录结构

```
.
├── skill/                    # Skill 本体（放进 DSH skills 根目录即可）
│   ├── SKILL.md              # 三阶段主文件
│   ├── scripts/              # 7 个入口脚本（含 selftest / install-skill）
│   ├── scripts/lib/          # 渲染器
│   ├── scripts/lib/publish/  # 8 个投递适配器
│   ├── profiles/             # 5 份机器可读改写规则（每条带样本出处）
│   ├── references/           # 11 篇平台规则与写作范式
│   └── assets/tpl/           # README / LICENSE / CI 模板
├── docs/showcase/            # README 展示用的成品截图
└── demo/                     # 一次真实跑通的记录
    ├── articles/             # 四篇源稿（含角色标记与使用经历）
    ├── dist-real/            # 公众号 / CSDN·掘金·知乎 / 小红书 三套成品
    ├── dist-full/            # CLI-Anything 六平台成品（新管线产出）
    └── README.md             # 各阶段实测日志与踩坑
```

## 后续改进

- **阶段一要从「开源化」扩成「素材补全」**。现在 01 默认手上有个仓库：扫描项目、补 README/LICENSE/CI。原料退化成一句想法、一个观点、一张图时，没有仓库可扫，这一步基本空转，后面写出来的稿子也就撑不住。计划补三件事——素材清单（手上有什么、缺什么）、缺口追问（哪几个事实必须问用户，哪几个能自己查）、事实台账（把散落说法收敛成可引用的条目供阶段二取用）。这是流程缺口，不是加个参数能解决的。
- **观念类素材的第一人称段要有来源约束**。想法、观点没有实测记录时，`[experience]` 容易滑向编造，需要一条「必须来自用户真实经历，否则降级为推理段」的规则，并让校验器认得出两者。
- **profiles 只覆盖了五个平台**。GitHub Pages 与 B 站专栏还没有机器可读规则，目前靠通用渲染兜底。

## 贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。提交前请跑 `node skill/scripts/check-packages.mjs demo/dist-real/port-site-csdn`，输出必须 `0 失败`。

## 许可证

MIT，见 [LICENSE](LICENSE)。



