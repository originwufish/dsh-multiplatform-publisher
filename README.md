# project-multiplatform-publisher

把「一个项目」变成「一份能在公众号、CSDN、掘金、知乎、小红书、GitHub Pages 上直接发的稿子」。

不是把同一份 Markdown 复制六遍。先抽事实，再按每个平台的读者和排版重写，最后自动校验能不能发、发没发进去。

## 工作流

```mermaid
flowchart LR
    P[项目目录] -->|scan-project| R[事实报告 report.json]
    P -->|opensourceize| O[README / LICENSE / CONTRIBUTING / CI]

    R --> S[源稿 article.md<br/>frontmatter: title / digest / tags]
    S -->|build-packages| D[dist/平台包<br/>wechat · csdn · juejin · zhihu · xhs · gpages]
    D -->|check-packages| C{校验结论}
    C -->|有 ✗ 失败| S
    C -->|0 失败| X[publish.mjs]

    X -->|weixin| W[公众号草稿箱]
    X -->|wechatsync| T[CSDN / 知乎 / 掘金 / 小红书]
    X -->|gpages| G[GitHub Pages]

    W --> L[publish-log.json]
    T --> L
```


## 特性

- **三阶段、可拆开用**：开源化 / 物料化 / 投递，任一阶段都能单独跑
- **按平台重写，不是复制**：公众号要短段和竖版图，CSDN 要结论先行，小红书要一句钩子和卡片图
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

作为 DSH Skill 使用，把 `skill/` 整个目录复制到 skills 根目录：

```bash
cp -r skill ~/.doubao/skills/project-multiplatform-publisher   # macOS/Linux
xcopy skill "%USERPROFILE%\Doubao\skills\project-multiplatform-publisher" /E /I   # Windows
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

## 已知限制

- **Wechatsync 的小红书适配器不写正文**。扩展源码（`文章同步助手 2.0.10`）里草稿模板的 `articleContent` / `desc` 恒为空字符串，只写 `articleTitle` 与图片；本文的 `note.txt` 就是给人工粘贴准备的。
- 公众号个人未认证号没有官方 draft 权限，只能走网页会话，排版差异需人工过一眼。
- 知乎草稿接口对无专栏权限账号一律 403，不是登录态问题。
- CSDN 有发布频率限制，失败后不要立刻重试，否则整批图片都会失败。

## 目录结构

```
.
├── skill/                    # Skill 本体（放进 DSH skills 根目录即可）
│   ├── SKILL.md              # 三阶段主文件
│   ├── scripts/              # 6 个入口脚本
│   ├── scripts/lib/          # 渲染器
│   ├── scripts/lib/publish/  # 8 个投递适配器
│   ├── references/           # 9 篇平台规则与写作范式
│   └── assets/tpl/           # README / LICENSE / CI 模板
└── demo/                     # 一次真实跑通的记录
    ├── articles/             # 三篇源稿
    ├── dist-real/            # 公众号 / CSDN·掘金·知乎 / 小红书 三套成品
    └── README.md             # 各阶段实测日志与踩坑
```

## 贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。提交前请跑 `node skill/scripts/check-packages.mjs demo/dist-real/port-site-csdn`，输出必须 `0 失败`。

## 许可证

MIT，见 [LICENSE](LICENSE)。
