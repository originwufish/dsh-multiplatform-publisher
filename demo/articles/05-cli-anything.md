---
name: CLI-Anything
title: "CLI-Anything：70 个软件，一行命令变成 Agent 原生"
title_wechat: "70 个软件，一行命令"
title_csdn: "2026 年最值得关注的开源项目：CLI-Anything"
title_juejin: "CLI-Anything：明天的软件用户不是人，是 Agent"
title_zhihu: "如何评价 CLI-Anything 这个项目？"
title_xhs: "让 AI 直接指挥 GIMP"
coverTitle: "让 AI 直接\n指挥 GIMP"
kicker: "GitHub 今日飙升榜第 3"
coverSub: "70 个软件，一行命令变成 Agent 原生"
coverQuote: "今天的软件为人而生，明天的用户是 Agent"
foot: "github.com/HKUDS/CLI-Anything"
stats:
  - value: "70"
    label: "软件适配"
  - value: "1,741"
    label: "测试通过"
  - value: "8"
    label: "Agent 运行时"
digest: "港大 HKUDS 的开源项目，用一条命令把 GIMP、Blender、LibreOffice 等 70 个软件变成 Agent 可调用的 CLI，已内置 79 个注册表命令和 164 个测试文件。"
digest_csdn: "一条命令把任意 GUI 软件变成 Agent 可调用的 CLI。CLI-Anything 内置 70 个软件适配、79 个注册表命令，覆盖 8 种 Agent 运行时，Apache-2.0 开源。"
digest_wechat: "港大的开源项目：一条命令把 GIMP、Blender 等 70 个软件变成 Agent 能直接调用的命令行。"
digest_juejin: "软件为人而生，明天的用户是 Agent。CLI-Anything 用一条命令把 GIMP、Blender 等 GUI 软件变成 Agent 能直接调用的命令行，已有 70 个适配。"
digest_zhihu: "结论先行：它解决的是「软件没有 API 但 Agent 要用」这个真问题，做法是把 GUI 操作映射成 CLI。70 个适配、164 个测试文件，完成度高于同期 Agent 项目。"
category: "开源项目"
repo: "https://github.com/HKUDS/CLI-Anything"
closing: "项目在港大 HKUDS 名下，Apache-2.0，技术报告挂在 arXiv。如果你手上有一堆天天点菜单的重复工作，值得拿它试一次——不是因为它能替你做，而是因为它把「让 Agent 替你做」的成本降到了一行命令。"
tags: [开源项目, AI Agent, CLI, 自动化]
cover: images/cli/teaser.png
siteTitle: "三分钟访谈的出片"
siteTag: "成片截帧"
package: cli-anything
---

## [hook] 一个绕不过去的场景

你让 Agent 把这张图的水印去掉，它会给你三段建议，然后让你自己去点「滤镜 → 修复 → 内容识别填充」。

问题不在模型不会，而在 GIMP 没给它一个能按的按钮。

GUI 的每个能力都藏在一层层菜单里，人靠眼睛找，Agent 只能靠截图猜坐标——这也是过去两年让 Agent 操作桌面软件一直不稳的根本原因。

CLI-Anything 的出发点很直接：既然软件都有等价的命令行，那就先把 GUI 变成 CLI。

## [define] 一句话说清楚

CLI-Anything 是香港大学数据智能实验室（HKUDS）的开源项目，用一条 `/cli-anything ./gimp` 把本地软件生成一套完整命令行接口，让 Claude Code、Cursor、OpenClaw 这类 Agent 直接调用。

## [experience] 我拿它做了什么

我挑了个最贴近日常的场景：一段三分钟的访谈要配中英双语字幕，素材用的就是仓库自带的那份演示片。

用的是它已经适配好的 VideoCaptioner：Agent 先跑转录，再翻成中文，最后把排好版的字幕烧进画面。整个过程我只描述了要什么，中间没有开过一次剪辑软件。

出来的第一版字号偏大，压到了画面下沿；把字号和底部边距调小之后重新出片，双语对照就正常了。

![三分钟访谈的成片截帧：中英双语字幕已经烧进画面，样式由命令行参数控制](images/cli/experience.png)

## [why] 为什么是 CLI，不是 MCP

它没有选 MCP，也没有等厂商开放 API。

理由写在 README 第一屏：CLI 是人和 Agent 共通的万能接口。结构化、可组合，`--help` 本身就是自描述，Agent 不需要额外学习；输出既能做成 JSON 给程序读，也能保留人读格式给调试。

更关键的是覆盖面——没有 API 的软件很多，但没有命令行的软件很少。

## [features] 它具体做了哪几件事

- 一行命令走完 7 个阶段：分析源码、设计命令分组、实现 Click CLI、规划测试、编写测试、写文档、发布到 PATH
- 仓库里已内置 70 个软件适配，GIMP、Blender、LibreOffice、Krita、Inkscape、FreeCAD、QGIS、OBS Studio、Audacity、Kdenlive、Godot、ComfyUI、n8n、Joplin、Zotero 都在列
- CLI-Hub 一条命令装社区产物，注册表 79 个 CLI，另有 24 个第三方，npm、brew、bundled 几种装法都支持
- 双输出：JSON 给 Agent 解析，人读格式留给调试，内置撤销/重做和 REPL
- 覆盖 8 种 Agent 运行时，Claude Code、Cursor、OpenClaw、OpenCode、Codex、Qoder、GitHub Copilot CLI 各有独立入口

![CLI-Anything 的能力总览](images/cli/teaser.png)

## [hardest] 最难的一处：GUI 有状态，CLI 没有

真正难的不是把菜单项翻译成命令，是状态。

在 GIMP 里你打开一张图、选中一个图层、加一个蒙版，这是连续状态；命令行是一次性进程，进程结束状态就没了。

项目的做法是给每个软件设计一层状态模型：命令怎么分组、会话怎么保持、撤销/重做挂在哪一层。`--json` 输出的不只是结果，还有当前状态快照。

这也解释了为什么 7 个阶段里「设计」排在「实现」前面——命令怎么切分，直接决定了后面能不能组合。

![整体架构：从源码分析到 CLI 发布的流水线](images/cli/architecture.png)

## [guard] 怎么让它不变质

每个软件目录里都有一份 TEST.md，规定单元测试和端到端测试要覆盖什么，再由 Agent 把测试写出来。

仓库里现在有 164 个 `test_*.py`、58 份 TEST.md，README 写的是 1,741 个测试通过。

比测试更实用的是 `refine` 命令：它拿软件完整功能和当前 CLI 覆盖范围做差距分析，然后增量补命令。每次运行都是非破坏的，覆盖面可以一轮轮往上堆。

## [status] 现在到什么程度

仓库里 70 个软件目录、注册表 79 个 CLI、第三方 24 个，Apache-2.0 协议，技术报告挂在 arXiv。

GitHub 上 70.5K star，今天新增 585。在一个已经有 30 万星项目的赛道里还能有这种增速，说明痛点是真的。

文档有中、英、日、德四个版本，Quick Start 标的是 5 分钟。

## [boundary] 它不适合什么场景

第一，软件得先装在本地。纯 Web 服务它帮不上忙，那类东西本来就有 API。

第二，强实时交互的场景不合适。视频剪辑的时间线拖拽、3D 视图里的鼠标轨迹，没有稳定的命令行等价物，硬映射过去会失真。

第三，需要 GPU 长驻的任务，每次起进程都要重新加载模型，成本比收益高。

## [takeaway] 如果要试，我的建议

1. 先挑一个你天天点菜单的软件试，别一上来就搞全家桶。GIMP 和 LibreOffice 的适配最完整。
2. 生成完先看 TEST.md，测试覆盖不到的命令不要放进自动化流程。
3. 把 refine 当常规动作，而不是一次性初始化——覆盖面是攒出来的，不是一次生成的。