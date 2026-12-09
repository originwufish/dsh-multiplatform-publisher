# 更新日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循语义化版本。

## [Unreleased]

### Added

- `skill/profiles/`：5 份机器可读平台改写规则（wechat / csdn / juejin / zhihu / xhs），每条带高互动样本出处
- `lib/platform-transform.mjs`：角色化解析 + 按 profile 重组，实现真正的平台差异化改写
- 源稿支持 `[hook]` / `[define]` / `[features]` / `[boundary]` 等角色标记；无标记时按关键词回退识别
- frontmatter 支持 `title_<平台>` / `digest_<平台>` 派生标题与摘要
- 校验器新增平台体裁校验：必备小节、角色标记残留、知乎问句标题、三平台正文反同构
- 新增 `[experience]` 角色：「我用了一遍」，第一人称实测段，五个平台按各自惯例落位（公众号 define 后带小标题、CSDN why 后、掘金 define 后、知乎 define 后、小红书 hook 后无标题）
- `lib/bundle.mjs` + `build-packages.mjs --bundle`：五平台拼成一份 `<包名>-五平台成稿.md`，图片以 data URI 内嵌，>200KB 的图用 ffmpeg 压到 `--bundle-max-width`（默认 1200）后内嵌，避免合订稿换目录后图片裂开
- 小红书实拍卡支持 frontmatter `siteTag` / `siteTitle` 自定义标签与标题；`img.shot` 改 `object-fit:contain`，工程图不再被裁掉 Fig 编号
- `skill/references/platform-profiles.md`：profile 写法说明与示例（含 experience 段）
- `lib/cover.mjs` + `build-packages.mjs --cover-design`：公众号封面按 2.35:1 单独排版（左图 `object-fit:cover` + 右标题/摘要，2 倍输出 1800×766），落到 `wechat/upload/cover-design.png`；`preview.html` 优先引用它
- 校验器新增封面检查：无封面图告警；有 `cover-design.png` 时核其比例；只有原始封面且比例偏离 2.35:1 时提示加 `--cover-design`（此前 webp 封面会被正则漏掉，不产任何提示）

### Changed

- **修复核心缺陷**：旧版 `renderOther` 对 CSDN / 掘金 / 知乎输出同一份 Markdown（demo 三份 `article.md` 均为 4326 字节）。现在同一源稿产出三种不同体裁：CSDN 6 节 3.1KB、掘金 7 节 4.1KB、知乎 8 节 4.0KB
- 公众号与小红书也接入 profile：公众号按 profile 取舍段落并支持 `title_wechat`，小红书只保留钩子/定义/能力/现状/建议五段
- 修复掘金小标题重复（「最难的一处：最难的一处：…」）
- 修复小红书正文截断后总长仍溢出 1000 字的问题（预留标题行与话题行）
- `selftest.mjs` 改用带角色标记的样例稿

### Planned

- 阶段一「开源化」扩展为「素材补全」：输入退化为想法 / 观点 / 单张图片时没有仓库可扫，需补素材清单、缺口追问与事实台账，否则改写到稿子层面会因为缺事实而写不完整
- 观念类素材的 `[experience]` 来源约束：无实测记录时不得编造，降级为推理段并让校验器可区分
- 小红书正文自动填充（浏览器自动化或上游修复）
- 知乎专栏权限预检，403 提前暴露

### Verified

- 四个项目（CLI-Anything / anatomy / photocraft / Filee）× 五平台，校验 28/27/28/28 全通过，`selftest` 8 项通过
- 合订稿内嵌图 4~12 张/篇，体积 0.28~2.1MB，WEBP/JPEG 字节头校验正常

## [0.1.0] - 2026-12-04

### Added

- 阶段一：`scan-project.mjs` 事实抽取、`opensourceize.mjs` 开源文件补齐（只增不覆盖）与敏感信息体检
- 阶段二：`build-packages.mjs` 四平台渲染、`check-packages.mjs` 三级校验（通过/警告/失败）
- 阶段三：`publish.mjs` 统一投递，Wechatsync 桥接，公众号 `weixin` 平台投 html 保留排版
- 9 篇 references（公众号/CSDN/小红书/掘金知乎/Pages 规则、写作范式、开源 playbook、生态查重）
- demo：一个港口知识站项目的三套成品与实测日志

### Verified

- 公众号：草稿创建成功（appmsgid 100000018）
- CSDN：草稿创建成功（articleId 171822899），第 4 图上传失败
- 小红书：6 图上传成功，正文未写入（Wechatsync 适配器限制）
- 知乎：403，账号未开通专栏
