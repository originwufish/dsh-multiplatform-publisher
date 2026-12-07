---
name: PhotoCraft
title: "PhotoCraft：有人用纯 Rust 把 Photoshop 重写了一遍"
title_wechat: "用 Rust 重写 Photoshop，8 万星"
title_csdn: "2026 年最值得关注的开源项目：PhotoCraft"
title_juejin: "PhotoCraft：8 万星的 Photoshop 平替，用纯 Rust 写成"
title_zhihu: "如何评价用纯 Rust 重写 Photoshop 的 PhotoCraft？"
title_xhs: "Photoshop 被 Rust 重写了一遍"
coverTitle: "PS 被 Rust\n重写了一遍"
kicker: "GitHub 8.3 万星 · 早期 alpha"
coverSub: "图层、蒙版、调整图层、真 PSD，全在原生应用里"
coverQuote: "没有 Electron，不联网，打开就是一个能用的编辑器"
foot: "github.com/storytold/photocraft"
stats:
  - value: "83.4K"
    label: "GitHub star"
  - value: "71"
    label: "工具"
  - value: "24"
    label: "Rust crate"
digest: "一个用纯 Rust 从零重写的 Photoshop：图层、蒙版、16 种调整图层、图层样式、文字、路径、笔刷，能读能写真 PSD 文件。基于 wgpu 的 GPU 合成器，可离线运行，所有操作都能通过 CLI、JSON 通道或 MCP 调起。"
digest_csdn: "纯 Rust 重写的图像编辑器：支持图层、蒙版、16 种调整图层与图层样式，可读写真实 PSD 文件（309 个 psd-tools 测试样本中 307 个重存后渲染一致），基于 wgpu 的 GPU 合成，MIT / Apache-2.0 双协议。"
digest_wechat: "一个完全用 Rust 写的开源图像编辑器：不装 Electron、不联网，图层、蒙版、曲线、真 PSD 文件都能用。现在还在早期 alpha。"
digest_juejin: "83K 星的开源项目，用纯 Rust 重写了 Photoshop。不是套壳，是 24 个 crate 从零砌出来的原生应用，连 PSD 的图层数据都自己读写。"
digest_zhihu: "结论：这是目前最认真的一次「Photoshop 开源替代」尝试，价值在架构而不是功能完整度——它把每个操作都做成了命令，UI 只是其中一个客户端。"
category: "开源项目"
repo: "https://github.com/storytold/photocraft"
closing: "项目是 MIT / Apache-2.0 双协议，macOS、Windows、Linux、FreeBSD 和 Web 都有构建，目前已标为早期 alpha。想找一个能离线、能被脚本驱动的修图工具，值得现在就去装一份，也值得现在就去提 issue。"
tags: [开源项目, Rust, 图像处理, 设计工具]
cover: docs/images/photocraft-demo.jpg
siteTitle: "我那晚改的那张日落"
siteTag: "我的实拍"
package: photocraft
---

## [hook] 一个不想再订阅的晚上

导一张图，进软件，改三个曲线，导出，关掉。整个过程十一分钟，其中两分钟在等启动画面。

订阅到期那天我认真算了一笔账：我一年用到的功能，大概就是图层、蒙版、曲线、污点修复和导出。

所以看到 PhotoCraft 的时候，第一反应不是「又一个替代品」，而是——居然真有人把这件事从像素层重做了一遍。

## [define] 一句话说清楚

PhotoCraft 是用纯 Rust 从零实现的图像编辑器，作者称其为 Photoshop 的 clean-room 重写。

它不是套壳、不是把网页打包成桌面应用：24 个 crate、一个基于 wgpu 的 GPU 合成器（Metal / Vulkan / DX12 / WebGPU 后端）、一套纯数据的文档模型，UI 只是最上面那层薄薄的 egui。

## [why] 为什么是现在，为什么是 Rust

图像编辑器的瓶颈在两处：像素吞吐，和内存里那份文档模型。

Rust 给的正好是这两样——零成本抽象加不靠 GC 的内存管理，配合 copy-on-write 的分块（tile）和并行滤镜，拖动 16 位图层时不会掉帧，也不会因为一次撤销把整张图复制一遍。

更关键的是它的架构选择：命令引擎在最底层，UI 只是其中一个调用方。这条决定了后面所有事——能被脚本驱动、能被 Agent 驱动、能做成无头批量处理。

## [experience] 我先自己用了一遍

我拿一张手机拍的日落照片试：先拉一层曲线，再叠一个自然饱和度调整图层，蒙版刷在山体上，最后加一行文字和投影。

三件事超出预期。第一，调整图层是真的非破坏，关掉再打开，原始像素一点没动；第二，曲线面板带实时直方图，和我用惯的那套手感几乎一样；第三，保存出来的 PSD 用别的软件打开，图层和蒙版都在。

也有磕碰：笔刷压感在我的机器上没调通，另外启动第一次加载字体库要等几秒。README 标的是早期 alpha，这些都在预期内。

后来我干脆用它的命令行通道批量转了二十张图的尺寸——这部分反而比图形界面更顺。

![当晚那批图：右侧是调整图层和实时直方图，参数改了随时能关掉，原始像素没动](images/photocraft/experience.jpg)

## [features] 它具体做了哪几件事

- 16 种调整图层，且都能直接作用到像素：曲线支持分通道、色阶带实时直方图，另有黑白、通道混合器、渐变映射、照片滤镜、可选颜色、颜色查找（.cube / .3dl / .look）
- 图层样式齐全：投影、内阴影、外发光、内发光、斜面和浮雕、描边、颜色/渐变/图案叠加，文字层也能加
- 选择工具成体系：选框、套索、魔棒之外，还有快速选择、对象选择和主体选择，边缘用「选择并遮住」细化，全部本地推理、不上传
- 真 PSD：读写 PSB、分层 TIFF，在 309 个 psd-tools 测试样本里，重存后渲染一致的有 307 个
- 71 个工具、完整文字排版、矢量路径、笔刷系统
- Agent 友好：每个操作都是一条命令，可以从 UI、CLI、JSON 控制通道或 MCP 服务器驱动同一套引擎

## [hardest] 最难的一处：PSD 不是一个格式，是一份行为规范

把像素读出来不难，难的是让别人打开你存的文件时，看到的东西和你屏幕上一样。

PSD 里的图层混合、蒙版、调整图层参数、图层样式的顺序和叠加方式，全是隐式规则，Adobe 没有公开完整文档。任何一个混合模式的实现差一点，整张图就偏色。

所以那个「307 / 309」的数字才值得单独说：它不是功能数量，是兼容性成绩单。剩下 2 个没通过，也是公开承认的。

## [guard] 怎么让它不变质

工程侧的护栏是三样：SonarCloud 静态扫描、CodeRabbit 逐 PR 评审、以及 24 个 crate 在构建期强制的分层——UI 不能反向依赖底层，命令引擎不能依赖界面。

分层这件事看着像洁癖，实际是保命：只要 UI 还能直接碰文档模型，命令通道迟早会和界面的行为分叉，一条路径能用、另一条悄悄出错。

## [status] 现在到什么程度

GitHub 上 83.4K star，MIT 与 Apache-2.0 双协议，macOS、Windows、Linux、FreeBSD 和 Web 五个平台都有构建，状态标注为早期 alpha。

项目还有配套站点 getartcraft.com 和一个 Discord 社区，同一系列下另有几个「Crafting」应用。截图全部是真实应用在公有领域画作上的实际输出。

## [boundary] 它不适合什么场景

第一，别指望它现在替掉生产环境的 PS。早期 alpha 意味着笔刷手感、插件生态、色彩管理这些长尾还差得远。

第二，重度依赖 Adobe 生态的工作流用不了：Camera Raw、动作脚本、第三方插件，一样都没有。

第三，团队协作别碰。它没有云文档、没有版本历史、没有共享库。

## [takeaway] 如果要试，我的建议

1. 先拿一张自己熟悉的图跑一遍「曲线 + 蒙版 + 导出 PSD」，再决定要不要深入，别一上来就迁移整个素材库。
2. 如果你是开发者，重点看它的命令通道而不是界面——无头批处理才是它相对 PS 的真优势。
3. 遇到问题就去提 issue。早期 alpha 阶段，一个能复现的 bug 报告比 star 更有用。