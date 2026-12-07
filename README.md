# project-multiplatform-publisher

把「一个项目」变成「一份能在公众号、CSDN、掘金、知乎、小红书、GitHub Pages 上直接发的稿子」。

不是把同一份 Markdown 复制六遍。先抽事实，再按每个平台的读者和排版重写，最后自动校验能不能发、发没发进去。

## 工作流

![三阶段工作流](assets/workflow.png)

- **01 开源化**：扫描项目 → 补 README/LICENSE/CONTRIBUTING/CI → 敏感信息体检，只增不覆盖
- **02 物料化**：一份源稿 → 按平台改写排版 → 出六种包 → 校验标题、图片、用语，有 `✗` 退回改稿
- **03 投递**：复用浏览器登录态，默认只建草稿；`--no-dry-run` 才真写，`--mode publish` 还要 `--yes-publish`
- 每步结果追加 `publish-log.json`，失败原因原样留下


## 特性

- **三阶段、可拆开用**：开源化 / 物料化 / 投递，任一阶段都能单独跑
- **按平台重写，不是复制**：源稿用 `[hook]` / `[features]` 这类角色标记分节，再由 `profiles/<平台>.json` 决定取舍、顺序、小标题和列表样式——公众号不要代码块，知乎必须留边界段，CSDN 和掘金把功能点转成 `- 1.` 编号
- **发布前硬校验**：标题字数、摘要长度、图片存在性、占位符与素材数一致、承诺性用语、话题数、代码块数量，有 `✗` 直接阻断
- **开源化只增不覆盖**：README/LICENSE/CONTRIBUTING/CI/issue 模板一次补齐，已存在的文件跳过并记录
- **敏感信息体检**：`.env`、私钥、硬编码 token、>10MB 大文件列为阻塞项，只报告不改代码
- **投递不重复造轮子**：中文平台复用 Wechatsync 的登录态与图床，自己只做调度和记账

## 快速开始

```bash
# 1. 开源化（默认 dry-run，看清楚再 --apply）
node skill/scripts/opensourceize.mjs --project ../your-project --license MIT
node skill/scripts/opensourceize.mjs --project ../your-project --license MIT --apply

# 2. 出包 + 校验
node skill/scripts/build-packages.mjs \
  --article article.md --project ../your-project \
  --out dist --platforms wechat,csdn,juejin,zhihu,xhs
node skill/scripts/check-packages.mjs dist/<包名>

# 3. 投递（默认 dry-run）
node skill/scripts/publish.mjs --pkg dist/<包名> --platform weixin --targets weixin --no-dry-run
```

## 安装

作为 DSH Skill 使用，把 `skill/` 整个目录复制到 skills 根目录。DSH 默认按 rank 扫描，用户级目录是 `<DSH_HOME>/skills`（`DSH_HOME` 默认 `~/.dsh`），加进去后会被 watcher 自动识别，不用重启：

```bash
# 推荐：用仓库自带脚本同步，带文件数校验
pwsh skill/scripts/install-skill.ps1 -Target "$HOME/.dsh/skills/project-multiplatform-publisher"
pwsh skill/scripts/install-skill.ps1 -Target "$HOME/.dsh/skills/project-multiplatform-publisher" -DryRun   # 只看差异
```

手工复制也可以：

```bash
cp -r skill ~/.dsh/skills/project-multiplatform-publisher                    # macOS/Linux
xcopy skill "%USERPROFILE%\.dsh\skills\project-multiplatform-publisher" /E /I  # Windows
```

装完先自检（不碰账号、不写仓库文件）：

```bash
node "$HOME/.dsh/skills/project-multiplatform-publisher/scripts/selftest.mjs"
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
├── wechat/{article.html,preview.html,upload/,cover-design.png}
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
└── demo/                     # 一次真实跑通的记录
    ├── articles/             # 五篇源稿（含 CLI-Anything 角色标记样例）
    ├── dist-real/            # 公众号 / CSDN·掘金·知乎 / 小红书 三套成品
    ├── dist-full/            # CLI-Anything 六平台成品（新管线产出）
    └── README.md             # 各阶段实测日志与踩坑
```

## 贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。提交前请跑 `node skill/scripts/check-packages.mjs demo/dist-real/port-site-csdn`，输出必须 `0 失败`。

## 许可证

MIT，见 [LICENSE](LICENSE)。



