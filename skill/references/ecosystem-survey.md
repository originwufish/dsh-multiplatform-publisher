# 生态调研（做之前先查重，2026-12-03）

结论：**已有工具覆盖“管道”，没有工具覆盖“按平台重写 + 校验”**。所以本 Skill 保留生成侧，投递侧改为优先调用现成工具，不再自研各平台 Cookie 接口。

## 已存在的同类项目

### 分发投递

| 项目 | 形态 | 平台 | 许可/热度 | 能否复用 |
| --- | --- | --- | --- | --- |
| **Wechatsync** | Chrome 扩展 + `@wechatsync/cli` + `@wechatsync/mcp-server`，Monorepo（extension/mcp-server/cli/core） | 30+：公众号、知乎、掘金、CSDN、头条、微博、百家号、博客园、简书、B站… | GPL-3.0，6.6k stars | **可以**：CLI 走本地 WebSocket 桥，复用浏览器登录态；`sync -p ... --dry-run` |
| **MultiPost** | 浏览器扩展（Plasmo+React） | 50+，含小红书、微博、知乎 | Apache-2.0，2.7k stars | 可作人工路径；无 CLI，不适合自动化 |
| **SyncCaster** | 浏览器扩展 + 内置编辑器 | 17+，技术社区 | MIT | LaTeX/Mermaid 保留更好，技术稿可备选 |
| **doocs/md** | Web 编辑器 | 公众号排版/多平台 | 开源 | 只解决公众号排版，可参考其主题 |
| **Postiz** | 自托管排期系统 | 国际平台为主 + 部分国内 | 开源 | 需要部署，重；适合长期多账号矩阵 |
| **multi-publisher / 文颜 / Crier / PostSync** | CI/CLI 流水线 | 国内或国际 | 各异 | 思路可参考，维护度低于 Wechatsync |

共同短板（也是本 Skill 的价值）：它们都是“把已有内容搬过去”，不做**选题取舍、平台化改写、标题/摘要/话题长度控制、图片占位与发布前校验**。

### 开源化

| 项目 | 能力 | 差距 |
| --- | --- | --- |
| **readme-md-generator** | 读 package.json + git config，EJS 模板交互生成 README | 只管 README，不生成 LICENSE/协作文件/CI |
| **readme-generator（aygaoua）** | MIT/Apache/GPL、CHANGELOG、SECURITY、CI 全带 | 模板固定，不读语言栈，不体检密钥 |
| **@elsikora/readme-generator** | LLM 生成 README，支持 Ollama | 需要模型，可能编造；无仓库卫生 |
| **Standard Readme / Make a README** | 规范与清单 | 只是规范，不是工具 |

本 Skill 的 `opensourceize.mjs` 与这些的差异：事实只取扫描结果、按语言栈给 .gitignore、密钥/大文件体检、只增不覆盖、dry-run。**可以借鉴它们的章节顺序与徽章写法**。

## DSH 插件生态（index.json 实测 1562 条，检索“发布/同步/公众号”）

| 插件 | 作用 | 与本需求关系 |
| --- | --- | --- |
| **dsh-postiz**（604★） | 通过 MCP 连 Postiz：查渠道、管草稿、立即/定时发布 | 投递侧可直接用；但需自建 Postiz，国内平台覆盖一般 |
| **dsh-gh-pages-artifacts** | 把 HTML/Markdown 发布到 GitHub Pages 并管理产物 | 正好补 gpages 的“发布”动作 |
| **dsh-tiddlywiki** | 本地知识库，可选发布到公众号草稿箱 | 单一平台，不适合多平台 |
| **dsh-chapter-whale** | 小说定时发布到番茄 | 场景不同 |
| 没有 | 没有找到“多平台改写 + 分发”的 DSH 插件 | 说明本 Skill 不是重复造轮子 |

## 据此做的调整

1. 新增 `scripts/lib/publish/wechatsync.mjs`：`publish.mjs --platform wechatsync --targets zhihu,juejin,csdn` 直接调 CLI；`--dry-run` 透传。不复制其 GPL 代码，只调用可执行文件。
2. 保留的 `csdn/juejin` Cookie 适配器降级为“实验分支”，默认推荐 Wechatsync；理由：平台签名头与改版成本高，自研不如复用。
3. 小红书/知乎继续走 Playwright，但若装了 Wechatsync 扩展，优先 CLI（扩展已覆盖这两家的网页流程）。
4. gpages：参考 `dsh-gh-pages-artifacts` 的思路，产物仍是 md，发布交给站点自身的 Actions，不自研。
5. 开源化：章节顺序对齐 Standard Readme（定位 → 特性 → 快速开始 → 安装 → 用法 → 配置 → 目录 → 贡献 → 许可），后续可加 shields 徽章占位。

## 来源

- https://www.npmjs.com/package/@wechatsync/cli（CLI 命令、平台列表、WebSocket 桥原理）
- https://github.com/wechatsync/Wechatsync（GPL-3.0，Monorepo 结构）
- https://multipost.app/ 、https://github.com/leaperone/MultiPost-Extension（Apache-2.0）
- https://community.mdnice.com/writing/d5affe4acd95473b98af5e645a00efe2（Wechatsync vs SyncCaster）
- https://dshopen.org/index.json（DSH 插件索引，实测检索）
- https://open-awesome.com/projects/readme-md-generator 、https://www.npmjs.com/package/@elsikora/readme-generator
