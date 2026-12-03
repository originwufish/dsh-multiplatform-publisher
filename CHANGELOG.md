# 更新日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循语义化版本。

## [Unreleased]

### Planned

- 小红书正文自动填充（浏览器自动化或上游修复）
- 知乎专栏权限预检，403 提前暴露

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
