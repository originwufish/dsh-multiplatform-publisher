# 平台 profile：改写规则怎么来的、怎么加一个平台

这份文档解释 `skill/profiles/*.json` 的作用。规则不是凭空定的，每条都对应一批该平台的高互动样本。

## 为什么要 profile

旧版 `render-other.mjs` 对 CSDN / 掘金 / 知乎输出同一份 Markdown——demo 里三个 `article.md` 全是 4326 字节，差别只有首行标题。平台差异只写在 `references/platform-*.md` 里给人看，构建脚本一行没做。

现在拆成两层：

- `references/platform-*.md`：给人读的体裁说明，讲「为什么这样写」
- `profiles/*.json`：给脚本读的规则，讲「哪一段放哪、标题怎么写、列表什么样式」

## 一个 profile 长什么样

```json
{
  "id": "juejin",
  "genre": "场景切入型长文",
  "evidence": [{ "title": "样本文章标题", "url": "…", "signal": "从这篇里抽到的东西" }],
  "title":    { "max": 40, "template": "{name}：{judgement}", "rules": ["…"] },
  "digest":   { "min": 60, "max": 90 },
  "sections": [
    { "role": "hook",     "heading": null,                          "mode": "keep" },
    { "role": "define",   "heading": "一句话说清楚：{name} 是什么？", "mode": "lead" },
    { "role": "experience", "heading": "我先自己用了一遍",            "mode": "keep" },
    { "role": "features", "heading": "核心能力亮点",                 "mode": "numbered" },
    { "role": "closing",  "heading": "写在最后",                     "mode": "closing" }
  ],
  "dropRoles": ["boundary"],
  "listStyle": "numbered-prefix",
  "codeMax": 5,
  "forbid": ["赋能", "闭环", "抓手"]
}
```

几个字段的实际效果：

| 字段 | 作用 |
| --- | --- |
| `sections` | 决定**输出顺序**和**取舍**。profile 里没写的角色，这一段直接不进正文 |
| `heading` | `null` 表示不要小标题；含 `{name}` / `{hardestTitle}` 会做替换，源稿标题已带前缀时不重复叠加 |
| `mode` | `lead` 首段、`numbered` 编号列表、`bullets` 项目符号、`stats` 数据段、`advice` 建议段、`short` / `shortlist` 小红书一句一行的节奏 |
| `dropRoles` | 双保险：即使 `sections` 里写了也丢掉 |
| `listStyle` | `numbered-prefix` → `- 1. xxx`（CSDN/掘金），`bullets` → `- xxx`（知乎） |
| `codeMax` | 代码块配额：公众号 0、知乎 2、CSDN 3、掘金 5，超出直接裁掉 |
| `forbid` | 平台禁忌词，供作者改写时对照 |

## 各平台规则的样本来源

| 平台 | 体裁 | 关键样本特征 |
| --- | --- | --- |
| CSDN | 介绍盘点型 | 标题=年份+数量；正文固定「一句话 / 为什么值得关注 / 核心技术亮点 / 适合谁用」；功能点用 `- 1.` 编号 |
| 掘金 | 场景切入型长文 | 开头先抛一个外部事件或具体场景；「## 一句话说清楚：X 是什么？」+「## 核心能力亮点」+「## 写在最后」；数字必须具体 |
| 知乎 | 问答论证型 | 标题是问句；「开头 3 句给结论」；分点论证，每点 ≤300 字；结尾交代边界而非自夸 |
| 公众号 | 故事判断型短文 | 开头两段说清「是什么、谁做的、为什么值得看」；段落实测 2–4 行；标题 ≤22 字 |
| 小红书 | 图文钩子型 | 口语化一句一行；数字具体到「5 天 100 粉」这种粒度；正文 ≤1000 字含话题 |

样本出处逐条记在各 profile 的 `evidence` 字段里，改规则时先回去看样本。

## 加一个新平台

1. 抄一份最接近的 profile，改 `id`
2. 抓 3–5 篇该平台高互动文章，把骨架差异写进 `evidence`（标题公式、首段句式、小节序列、列表样式、收尾方式）
3. 定 `sections`：只保留该平台真的会用的角色，顺序按样本走
4. 在 `check-packages.mjs` 的 `PROFILE_REQUIRED` 里加该平台必备小节，防止退回同构输出
5. 跑 `node scripts/build-packages.mjs --platforms <新平台>` + `check-packages.mjs`，必须 0 失败

## 反退化机制

校验器里有一条硬规则：**CSDN / 掘金 / 知乎三份 `article.md` 不能字节级相同**，相同直接判失败。这是针对旧版 bug 的回归保护，加新平台时同样适用。

只有 `manifest.json` 里带 `profile` 字段的包才做体裁校验——历史产物仍按旧规则检查，不会被新规则判死。