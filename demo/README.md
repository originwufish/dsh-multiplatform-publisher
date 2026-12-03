# 示例：把一个真实项目拆成三平台物料

示例项目：`port-knowledge-main`（看懂港口，Astro 5 静态站）
仓库：https://github.com/xxxztq/port-knowledge
站点：https://xxxztq.github.io/port-knowledge/

本目录只演示"分发 + 排版"这条链路，不绑定任何特定项目。

## 跑一遍

```bash
# 项目事实（数字都从这里取，不抄 README）
node ../.skills/project-multiplatform-publisher/scripts/scan-project.mjs port-knowledge-main project-report.json

# 三套物料
node ../.skills/project-multiplatform-publisher/scripts/build-packages.mjs \
  --article articles/02-port-site-wechat.md --project port-knowledge-main \
  --out dist-real --platforms wechat,csdn,gpages --date 2026-12-03

node ../.skills/project-multiplatform-publisher/scripts/build-packages.mjs \
  --article articles/03-port-site-csdn.md --project port-knowledge-main \
  --out dist-real --platforms csdn --date 2026-12-03

node ../.skills/project-multiplatform-publisher/scripts/build-packages.mjs \
  --article articles/04-port-site-xhs.md --project port-knowledge-main \
  --out dist-real --platforms xhs \
  --xhs-body articles/04-port-site-xhs.txt \
  --site-shot articles/images/site-m-library.png --date 2026-12-03

# 校验
node ../.skills/project-multiplatform-publisher/scripts/check-packages.mjs dist-real/port-site-wechat
node ../.skills/project-multiplatform-publisher/scripts/check-packages.mjs dist-real/port-site-csdn
node ../.skills/project-multiplatform-publisher/scripts/check-packages.mjs dist-real/port-site-xhs
```

## 产出

| 包 | 平台 | 关键数据 | 校验 |
| --- | --- | --- | --- |
| `dist-real/port-site-wechat/` | 公众号 + Pages | 标题 21 字、摘要 41 字、4 张正文图、封面 900×383 | 7 通过 / 1 警告（图片待传素材库） |
| `dist-real/port-site-csdn/` | CSDN | 标题 35 字、摘要 58 字、4 张图、1049 汉字 | 4 通过 / 0 警告 |
| `dist-real/port-site-xhs/` | 小红书 | 标题 16 字、664 字（含话题）、5 话题、5 张卡 | 4 通过 / 0 警告 |

## 截图

线上站用 Chrome 无头截，桌面版 1200 宽给 CSDN，750 宽竖版给公众号：

```bash
chrome --headless=new --hide-scrollbars --virtual-time-budget=8000 \
  "--window-size=1200,2200" "--screenshot=articles/images/raw/library.png" \
  https://xxxztq.github.io/port-knowledge/library/
```

注意 `--window-size=1200,2200` 要作为一个字符串传，PowerShell 里会被逗号拆开。

## 稿件视角

三篇都按用户要求写成"朋友的项目"：介绍他为什么做、做到什么程度，不吹、不替他下结论。CSDN 那篇刻意压掉技术细节，只留行内 `npm run verify`。

## 发布

- 公众号：本账号是个人订阅号且未认证，官方 API 不可用（`publish-wechat.mjs` 仅对有 draft 权限的服务号有效）。手工路径：`wechat/article.html` 全选复制 → 编辑器粘贴 → 逐张替换 `__IMG_0x__` → 上传封面。
- CSDN：复制 `csdn/article.md`，图片随文上传。
- 小红书：复制 `xhs/note.txt`，按 `xhs/screens/` 01→05 上传。

## 开源化（阶段一）

```bash
node ../.skills/project-multiplatform-publisher/scripts/opensourceize.mjs \
  --project port-knowledge-main --license MIT --author 老吴           # dry-run
node ../.skills/project-multiplatform-publisher/scripts/opensourceize.mjs \
  --project port-knowledge-main --license MIT --author 老吴 --apply   # 写盘
```

实测：示例项目已有 README、.gitignore，按“只增不覆盖”策略被跳过；实际新增 10 个文件，落在 `port-knowledge-main/.opensource/`（LICENSE、CONTRIBUTING、CODE_OF_CONDUCT、SECURITY、CHANGELOG、.editorconfig、issue/PR 模板、CI workflow），另有 `opensource-report.json` 记录跳过与阻塞项。

空项目（无 README）实测生成 12 个文件，README 的安装/启动命令取自已存在的 `package.json` scripts，未编造。

## 投递（阶段三）

```bash
node ../.skills/project-multiplatform-publisher/scripts/publish.mjs --platform csdn --pkg dist-real/port-site-csdn
node ../.skills/project-multiplatform-publisher/scripts/publish.mjs --platform juejin --pkg dist-real/port-site-csdn
node ../.skills/project-multiplatform-publisher/scripts/publish.mjs --platform zhihu --pkg dist-real/port-site-csdn
node ../.skills/project-multiplatform-publisher/scripts/publish.mjs --platform wechat --pkg dist-real/port-site-wechat
node ../.skills/project-multiplatform-publisher/scripts/publish.mjs --platform xhs --pkg dist-real/port-site-xhs
```

以上五个平台均以 dry-run 跑通，结果追加进各自的 `publish-log.json`。真实写入需 `--no-dry-run` 且配好环境变量；`--mode publish` 还要 `--yes-publish`。

## 单平台 MVP 实测（公众号，2026-12-04）

一条命令把「已建好的包」推进公众号草稿箱，走 Wechatsync 网页会话（适配个人未认证号）：

```bash
node skill/scripts/check-packages.mjs demo/dist-real/port-site-wechat
node skill/scripts/publish.mjs --pkg demo/dist-real/port-site-wechat --platform weixin --targets weixin --no-dry-run
```

结果：`ok=true`，草稿 appmsgid 100000018；期间修掉两个坑——`publish.mjs` 增加 `weixin → wechatsync` 适配器映射，桥接层对公众号改投 `article.html` 而非 `article.md`。

## 小红书正文限制（2026-12 实测）

Wechatsync 的小红书适配器只写标题与图片，不写正文。证据：扩展 `文章同步助手 2.0.10` 的 `index.ts-059-rlYD.js` 中，草稿模板 `draftStore.desc` 与 `articleStore.articleContent` 恒为空字符串，全文件仅一处 `articleContent:` 赋值且值为空。

因此 `publish.mjs --targets xiaohongshu` 返回成功只代表「图传上去了、草稿建了」，不代表正文落地。投递后必须回页面核对正文长度，或由调用方把 `note.txt` 粘进正文框。判断 403/限流之外的失败时，先看正文是否为空，再看图片。
