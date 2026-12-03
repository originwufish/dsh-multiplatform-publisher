# 贡献指南

## 提 issue 前

- 先在 issue 列表里搜一下，避免重复
- 报 bug 请给：复现步骤、期望结果、实际结果、环境版本

## 提 PR

1. Fork 并从 `main` 切分支，分支名 `feat/xxx` 或 `fix/xxx`
2. 只改一件事，不要夹带格式化
3. 本地跑 `node skill/scripts/check-packages.mjs demo/dist-real/port-site-csdn`，输出必须 `0 失败`
4. 描述里写清“为什么改”，截图或日志贴在 PR 里

## 提交信息

采用 `type: subject`，type 取 `feat|fix|docs|refactor|test|chore`，subject 用中文或英文一句话说清做了什么。

## 行为准则

参与本项目即表示同意 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

