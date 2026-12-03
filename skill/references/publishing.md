# 投递通道与失败模式

所有通道共用入口 `scripts/publish.mjs`，默认 `--dry-run` + `draft`。真实写入需 `--no-dry-run`；`--mode publish` 还需 `--yes-publish`。

## 凭据（只从环境变量读，不落盘、不进日志）

| 平台 | 变量 | 获取方式 |
| --- | --- | --- |
| 公众号 | `WECHAT_APPID` `WECHAT_SECRET` | 公众平台 → 设置与开发 → 基本配置（仅认证服务号有 draft 权限） |
| CSDN | `CSDN_COOKIE`，必要时 `CSDN_HEADERS` | 登录后在写文章页的请求头里复制 Cookie |
| 掘金 | `JUEJIN_COOKIE`、`JUEJIN_CATEGORY`、`JUEJIN_TAGS` | 同上，分类与标签 ID 在掘金后台可见 |
| 小红书 / 知乎 | `BROWSER_STATE` | Playwright 用已登录浏览器导出 storageState.json |

## 各通道

- **公众号**：`stable_token` → `media/upload`（正文图逐张，替换 `__IMG_xx__`）→ `material/add_material`（封面）→ `draft/add`；`--mode publish` 调 `freepublish/submit`。个人主体/未认证号会 48001，直接降级为物料。
- **CSDN**：`article.md` 直接作为 content 提交写稿接口，`status=0` 草稿、`1` 发布。接口需要 `x-ca-key/x-ca-signature` 时用 `CSDN_HEADERS` 传；Cookie 失效报错要给出重取路径。
- **掘金**：`article_draft/create` 建草稿，`article/publish` 提交；`brief_content` 取摘要行，`category_id` 必填。
- **小红书**：无写接口，Playwright 打开创作页，填标题/正文，截图后**停在编辑器**，不点发布。
- **知乎**：同上，走专栏写稿页。
- **GitHub Pages**：无接口，复制 md 进站点内容目录后自行 commit。

## 幂等与追溯

- 每次调用向 `<包>/publish-log.json` 追加一条：时间、平台、包名、mode、dryRun、文章 ID/URL、结果
- 已拿到文章 ID 时重跑应跳过或更新，不产生重复草稿（适配器按 ID 判断）
- 失败日志保留平台返回码，便于下次直接定位

## 失败模式

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 48001 / 无权限 | 公众号未认证/个人主体 | 降级人工物料或换服务号 |
| 401 / Cookie 失效 | CSDN、掘金登录过期 | 重新取 Cookie，不缓存明文 |
| 签名错误 | CSDN 需要 x-ca 头 | 用 `CSDN_HEADERS` 补 |
| 找不到输入框 | 小红书/知乎改版 | 改 `lib/publish/browser.mjs` 选择器，单点维护 |
| 发布后被限流/审核不过 | 频率或内容合规 | 默认草稿、单篇、人工终审；不批量刷 |

**频率纪律**：一次一篇、两次之间留人工确认时间；不做定时批量群发。

## 小红书正文：扩展侧已知缺口

`wechatsync sync <md> -p xiaohongshu` 成功只覆盖标题与图片。扩展 2.0.10 的草稿模板中 `articleContent`/`desc` 恒为空，正文需调用方填入：

1. 人工：把包内 `note.txt` 全选粘进正文框（推荐，最稳）
2. 自动化：Playwright/桌面自动化补正文，需浏览器会话权限
3. 上游：给 Wechatsync 提 issue/PR

投递后核对：正文长度 > 0、话题数 = 5、图片数 = 6。
