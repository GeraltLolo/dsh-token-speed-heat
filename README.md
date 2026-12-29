# Token Speed Heat · AISPEEDRANK

[![npm version](https://img.shields.io/npm/v/dsh-token-speed-heat?color=dc2626)](https://www.npmjs.com/package/dsh-token-speed-heat)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![dsh-plugin](https://img.shields.io/badge/dsh--plugin-AISPEEDRANK-dc2626)](https://github.com/topics/dsh-plugin)
[![live leaderboard](https://img.shields.io/badge/leaderboard-live-16a34a)](https://aispeedrank.top)

> **和全世界的 DSH 用户比拼 tok/s 速度和 token 用量。**
>
> 你的 DSH 能跑多快？一路下来又用掉了多少 token？
>
> 在 DSH Web 输入框下方装一个会变色的速度温度计，加入全球 AISPEEDRANK 榜单，看看你在 DSH 玩家中排第几。

**实时榜单：<https://aispeedrank.top>**

源码与问题反馈：<https://github.com/GeraltLolo/dsh-token-speed-heat>

## 全球榜比什么

| 榜单 | 比拼 | 怎么算 |
| --- | --- | --- |
| **速度榜** | 谁跑得最快 | 每个会话取平均解码速度，参与者取所有达标会话里的最高值 |
| **用量榜** | 谁用得最多 | 累计所有已上报会话的输入与输出 token |

- **速度温度计**：输入框下方实时显示当前会话平均 `tok/s`。低于 `10` 为蓝色，高于 `60` 为红色，中间经过青、绿、黄、橙。
- **全球排名徽章**：开启参与后，输入框下方会显示你的速榜 / 量榜名次；点击徽章会在新标签页打开全球榜单。

## 三步上榜

1. 在 DSH 的 **Plugins** 页面安装 `dsh-token-speed-heat` 并启用，或者在命令行执行：

   ```powershell
   dsh plugin --profile web add dsh-token-speed-heat
   ```

   命令行安装后也需要在 Plugins 页面启用。

2. 打开 `Settings → AISPEEDRANK`，填写昵称，并打开「参与 AISPEEDRANK」开关。
3. 正常对话，或点击「同步当前会话」，然后打开 <https://aispeedrank.top> 查看你的全球名次。

参与完全可选，默认关闭。

## 隐私

开启参与后，插件只会上报：

- 随机匿名参与 ID 和随机密钥（服务端只保存密钥哈希）
- 昵称
- 会话平均解码速度（`decodeTokens / decodeMs`）
- 输入 / 输出 token 数量
- 轮次和步骤数
- 本地哈希后的会话标识：`SHA-256(participantId + "|" + sessionId)`

不会上传对话内容、提示词、文件路径、API Key 或原始 Session ID。停止上报不会删除服务器上已有数据；「删除我的服务器数据」会删除参与记录和全部会话快照，并关闭参与。

## 榜单规则

- **速度榜**：会话至少需要 `100` 个 decode token；每个会话取平均解码速度，每个参与者取所有达标会话中的最高值。
- **用量榜**：累计该参与者所有已上报会话的输入与输出 token。
- 昵称全局唯一，不区分大小写；如果已被占用，设置页会提示你换一个昵称。
- 昵称会经过综合敏感词过滤（含政治、色情、暴恐等分类）；命中时会拒绝并提示换一个昵称。词表来自 safetext 与 konsheng 中文综合词库，并额外保留官方名称。
- 每个浏览器 / DSH profile 是一个独立参与者；插件只统计它加载后打开过的会话。
- 这是一个社区娱乐榜单，数据由客户端上报，无法完全防伪。把它当作一场友好的 DSH 玩家全球比拼。

## 颜色调整

颜色阈值和色阶位于 `client.js` 顶部的 `MIN_TPS`、`MAX_TPS` 和 `HEAT_STOPS`。`HEAT_STOPS` 每一项是 `[位置, [r, g, b]]`，位置范围 0–1，可以直接替换成自己的配色。

## 开发

GitHub 源码仓库包含客户端逻辑测试，克隆后可以直接运行：

```powershell
npm test
```

## 许可

[MIT](LICENSE)

---

## English summary

**Token Speed Heat · AISPEEDRANK** adds a color-changing `tok/s` readout below the DSH composer and optional global speed and token-usage leaderboards.

> **Compete with DSH users around the world on tok/s speed and token usage.**

- **Speed leaderboard**: highest session-average decode speed in `tok/s`.
- **Usage leaderboard**: cumulative input + output tokens across all reported sessions.
- **Speed readout**: shows the current session's average `tok/s` under the composer, shifting from blue to red.
- **Rank badge**: after opting in, your speed or usage rank appears under the composer; clicking it opens the leaderboard in a new browser tab.
- Install from the DSH **Plugins** page as `dsh-token-speed-heat`, or run `dsh plugin --profile web add dsh-token-speed-heat` and enable it.
- Join by opening **Settings → AISPEEDRANK** and opting in. Sharing is **off by default**. Nicknames are globally unique, case-insensitive, and checked against the safetext and konsheng comprehensive Chinese blocklists plus reserved names.
- Only anonymous metrics, nickname, token counts, speed, turns/steps, and a locally hashed session key are uploaded. Conversation content, prompts, file paths, API keys, and raw session IDs are never uploaded.
- The public leaderboard is at <https://aispeedrank.top>. Reports are client-generated and can be forged; this is a community/fun leaderboard.
- MIT licensed.
