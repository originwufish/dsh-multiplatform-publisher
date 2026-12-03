# project-multiplatform-publisher

一个 DSH Skill：把「一个项目」变成「一份能在公众号、CSDN、掘金、知乎、小红书、GitHub Pages 上直接发的稿子」。

不是把同一篇 Markdown 复制到六个平台，而是先抽事实、再按每个平台的读者和排版重写、最后自动校验能不能发。

## 它解决什么问题

开源项目最缺的不是代码，是「说清楚」。同一份内容：

- 发公众号，读者在手机上滑，需要封面、短段、竖版图；
- 发 CSDN，读者在搜「怎么实现」，需要结论先行、少形容词、图能看清；
- 发小红书，读者在刷信息流，需要一句钩子和 5 张卡片；
- 发知乎，读者在判断「值不值得看」，需要争论空间和来源。

人工改六遍的后果是：字数超限、图片漏传、标题带承诺性用语被平台判违规。这个 Skill 把这三件事做成脚本。

## 三个阶段

| 阶段 | 命令 | 产物 |
|---|---|---|
| 一 · 开源化 | `scripts/opensourceize.mjs` | README、LICENSE、CONTRIBUTING、CI、issue/PR 模板，只增不覆盖，附带密钥体检 |
| 二 · 出包 | `scripts/build-packages.mjs` | 每平台一个目录：正文 + 图片 + 封面 + meta.json + index.md |
| 二 · 校验 | `scripts/check-packages.mjs` | 通过/警告/失败三级结论，标题字数、摘要、图片存在性、承诺性用语 |
| 三 · 投递 | `scripts/publish.mjs` | dry-run 默认；真发需 `--mode publish --yes-publish` 双开关；日志落 publish-log.json |

## 快速开始

```bash
node skill/scripts/scan-project.mjs --project ../your-project
node skill/scripts/opensourceize.mjs --project ../your-project
node skill/scripts/build-packages.mjs --article article.md --project ../your-project --out dist --platforms wechat,csdn,juejin,zhihu,xhs
node skill/scripts/check-packages.mjs --out dist
node skill/scripts/publish.mjs --out dist --platforms csdn --dry-run
```

真发走 Wechatsync：本机装 `@wechatsync/cli`，浏览器装 Wechatsync 扩展并登录目标平台，然后

```bash
wechatsync sync dist/csdn/article.md -p csdn
```

## 目录

```
skill/                 # 可直接放进 DSH skills 目录
  SKILL.md             # 三阶段主文件，按需加载
  scripts/             # 7 个入口脚本 + lib 渲染器 + lib/publish 适配器
  references/          # 9 篇平台规则与写作范式
  assets/tpl/          # README/LICENSE/CONTRIBUTING/CI 模板
demo/                  # 一个真实项目的完整跑通记录（port-knowledge）
  articles/            # 三篇源稿
  dist-real/           # 公众号 / CSDN·掘金·知乎 / 小红书 三套成品
```

## 示例结果（demo 实测）

示例对象是一位朋友的开源站：24 个领域、60 篇文章、148 个步骤的港口知识库。

- 公众号：标题 21 字、摘要 41 字、4 张 750 宽竖版截图、900×383 封面，7 通过 / 1 警告（图片待传素材库）
- CSDN / 掘金 / 知乎：标题 35 字、摘要 58 字、1049 汉字、0 代码块，12 通过 / 0 失败
- 小红书：标题 16 字、正文 664 字含 5 话题、5 张 1080×1440 卡片，4 通过 / 0 失败

## 与现有工具的关系

- [Wechatsync](https://github.com/wechatsync/Wechatsync)（GPL-3.0）：负责「投递」，30+ 平台的登录态与图床由它处理，本 Skill 通过 CLI 桥接，不自研 Cookie。
- MultiPost、SyncCaster、doocs/md：同属管道或单平台排版，不覆盖「按平台重写 + 校验」。
- 结论：投递用别人的，改写和校验自己做。

## 已知限制

- 公众号个人未认证号无法走官方 draft 接口，只能靠网页会话，排版差异需人工过一眼。
- 知乎草稿接口对无专栏权限的账号返回 403（实测：图片 4 张上传成功，创建草稿被拒）；此时改用浏览器流程或手工粘贴。
- 小红书话题、CSDN 标签需按平台当下规则人工确认。

## License

MIT
