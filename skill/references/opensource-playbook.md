# 开源化手册（README / 许可证 / 仓库卫生）

## README 骨架（缺什么补什么，不写空话）

1. **一句话定位**：做了什么、给谁用、解决什么。不要"基于 XX 的 XX 系统"。
2. **特性**：3–5 条，每条要能验证（有命令、有截图、有数字）。
3. **快速开始**：安装 + 一条能跑起来的命令，复制即可执行。
4. **安装**：包管理器、版本要求、系统依赖。
5. **用法**：一个最小示例（输入 → 输出）。
6. **配置**：环境变量/配置文件表；没有就写"无需配置"。
7. **目录结构**：只列有意义的目录，不要贴 `node_modules`。
8. **贡献**：指向 CONTRIBUTING.md，给出提 PR 前必跑的命令。
9. **许可证**：一行 + 链接到 LICENSE。

**事实纪律**：命令名、端口、依赖版本只从 `project-report.json` / `package.json` 取；抽不到就写 `TODO:`，不编数字、不编 star。

## 许可证

| 类型 | 适用 | 注意 |
| --- | --- | --- |
| MIT | 想让人随便用 | 保留版权声明即可，最省事 |
| Apache-2.0 | 企业友好 + 专利授权 | 全文较长，必须贴官方原文，不能改写 |
| GPL-3.0 | 衍生作品也必须开源 | 商用集成会受限，选之前想清楚 |
| AGPL-3.0 | 网络服务也要开源 | SaaS 场景慎用 |

策略：**用户不指定就不写 LICENSE**，只在计划里建议。MIT 可自动生成全文；Apache/AGPL 生成为 TODO 占位，必须人工贴官方文本（脚本不伪造法条）。

## 协作文件最小结构

- `CONTRIBUTING.md`：怎么提 issue（复现四要素）、怎么提 PR（只改一件事、跑校验）、提交信息格式
- `CODE_OF_CONDUCT.md`：承诺、标准、执行、归属（Contributor Covenant 2.1 改编）
- `SECURITY.md`：私下报告渠道、响应时限、范围/不在范围
- `CHANGELOG.md`：Keep a Changelog 格式，至少 `Unreleased` + 首个版本

## 仓库卫生清单

- `.gitignore`：按语言栈给（node/python/go/rust），必须含 `.env`、构建产物、编辑器目录
- `.editorconfig`：utf-8、lf、行尾去空格、缩进 2/4
- `.github/ISSUE_TEMPLATE/`：bug + feature 两个，字段别超过 6 个
- `.github/pull_request_template.md`：改了什么/为什么/怎么验证/自查勾选
- `.github/workflows/ci.yml`：checkout + setup + 安装 + 校验，三到五步即可跑通

## 敏感信息体检（阻塞项）

- `.env` / `.env.*`（`.env.example` 除外）、`*.pem`、`*.key`、`id_rsa`
- 硬编码 token：`sk-…`、`ghp_…`、`AKIA…`、`xox?-…`
- >10MB 文件（多为模型/数据/视频，考虑 Git LFS 或移出仓库）

命中即**阻塞**：脚本只报告，不改代码、不删文件。处理顺序：撤销密钥 → 换新 → 清历史（`git filter-repo`）→ 补 `.gitignore`。

## 写入策略

- 默认 `dry-run`，只打印计划
- `--apply` 写盘，但产物默认落 `<项目>/.opensource/`，不污染仓库
- `--out .` 才写进仓库本身；已存在文件跳过，`--force` 才覆盖
- 所有跳过与阻塞写进 `opensource-report.json`
