# RUNBOOK · 真实投递记录与处置

这份文件只记实测，不写设想。时间基准：2026-12-04。

## 0. 前置

- Node ≥ 22
- `npm i -g @wechatsync/cli`，浏览器装 Wechatsync 扩展并登录目标平台
- `wechatsync platforms --auth` 能看到 ✓

一条命令自检，不需要任何账号、不写任何文件：

```bash
node skill/scripts/selftest.mjs
```

期望输出 `9 通过 / 0 失败`。

## 1. 公众号（个人未认证号）

```bash
node skill/scripts/publish.mjs --pkg demo/dist-real/port-site-wechat --platform weixin --targets weixin --no-dry-run
```

- 结果：草稿 `appmsgid=100000018`（另有一条 100000017 为早期手工 CLI 测试，可删）
- 走的是网页会话，不是官方 draft 接口；正文排版（标题层级、段落、链接、小标题竖线）保留正常
- **实测问题：正文图片没有进素材库**。预览页里 4 处显示为 `__IMG_01__`…`__IMG_04__` 纯文本占位，说明 Wechatsync 只写了占位符没做图片上传
- 修法：编辑页里逐个删掉占位符，用「图片 → 本地上传」插入 `upload/01-site-m-library.png`、`02-site-m-card.png`、`03-site-m-map.png`、`04-site-m-scenario.png`，再「保存为草稿」
- 该情况已写进 skill：投递时检测到 `__IMG_NN__` 会在 `manualStep` 里告警，CI 自检覆盖
- 另：微信编辑器会重排段间距，群发前人工过一眼

## 2. CSDN

```bash
node skill/scripts/publish.mjs --pkg demo/dist-real/port-site-csdn --platform wechatsync --targets csdn --no-dry-run
```

- 结果：✓ 草稿 `articleId=171823105`，正文 1788 字符，**4 张图全部上传成功**
- 首次尝试（`171822899`）第 4 张 `04-site-map.png` 返回 `Unexpected end of JSON input`；当场重试触发限流「文章频繁发布，请稍后再试」且 4 图全失败
- 经验：限流冷却后重推同一包会新建一条完整草稿，无需手动补图；失败后停手等冷却，别连环重试

## 3. 小红书

```bash
node skill/scripts/publish.mjs --pkg demo/dist-real/port-site-xhs --platform wechatsync --targets xiaohongshu --no-dry-run
```

- 结果：✓ 6 图上传成功，标题写入，**正文为空**（页面显示 5/1000）
- 根因：Wechatsync 扩展 2.0.10 的小红书适配器不写正文，草稿模板里 `articleContent`/`desc` 恒为空字符串（源码 `index.ts-059-rlYD.js`）
- 处置：把 `demo/dist-real/port-site-xhs/xhs/note.txt` 粘进正文框，核对话题 5 个、图片 6 张，再点发布
- 第二次实测（2026-12-04）：CLI 建稿 6 图成功后，用桌面接管补标题+正文并点「暂存离开」，页面提示「保存成功」，草稿完整
- 脚本会在投递结果的 `manualStep` 字段和 stderr 里提示这一步

## 4. 知乎

```bash
node skill/scripts/publish.mjs --pkg demo/dist-real/port-site-csdn --platform wechatsync --targets zhihu --no-dry-run
```

- 结果：✗ 图片 4 张上传成功，创建草稿返回 `403 PermissionDeniedException`「没有对应的权限」
- 结论：不是登录态问题（`auth zhihu --refresh` 后仍 403），是账号未开通专栏/创作权限
- 处置：账号侧开通后重跑；否则改手工粘贴 `demo/dist-real/port-site-csdn/zhihu/article.md`

## 5. 失败处置速查

| 现象 | 判断 | 动作 |
| --- | --- | --- |
| `403 PermissionDeniedException` | 平台权限/未开通 | 开通后重试，勿反复刷新登录态 |
| `文章频繁发布` | 平台限流 | 停手，冷却 10 分钟以上，不要连环重试 |
| 图片上传 `Unexpected end of JSON input` | 扩展单张上传失败 | 手动补图，别重推整批 |
| 同步成功但正文为空（小红书） | 扩展不写正文 | 粘 `note.txt`，核对字数 |
| `Chrome Extension 已连接` 但平台未登录 | 浏览器登录态缺失 | 在装扩展的那个浏览器里登录 |

## 6. 未闭环清单

- 知乎专栏权限
- 小红书正文（人工一步）
- 公众号正式群发前的排版确认
- 掘金登录后首次投递
