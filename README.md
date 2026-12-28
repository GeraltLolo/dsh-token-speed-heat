# Token Speed Heat · AISPEEDRANK

给 DSH Web 输入框下方加一个随输出速度变色的 `tok/s` 读数，并提供可选的 **AISPEEDRANK** 速度榜和 token 用量榜。

公开榜单：<https://aispeedrank.top>  
源码与问题反馈：<https://github.com/GeraltLolo/dsh-token-speed-heat>

## 功能

- 输入框下方显示会话平均 `tok/s`：
  - 低于 `10 tok/s`：蓝色
  - 高于 `60 tok/s`：红色
  - 中间经过青、绿、黄、橙
- `Settings → AISPEEDRANK`：
  - 默认关闭的主动参与开关
  - 昵称设置
  - 速度榜 / 用量榜
  - 我的名次
  - 立即同步当前会话
  - 删除服务器数据
- 参与后，输入框下方会显示一个紧凑的排名徽章；点击徽章会在新标签页打开公开榜单。

## 安装

在 DSH 的 **Plugins** 页面安装 `dsh-token-speed-heat` 并启用，或者在命令行执行：

```powershell
dsh plugin --profile web add dsh-token-speed-heat
```

命令行安装后还需要在 Plugins 页面启用。刷新页面即可加载最新插件。

## 参与 AISPEEDRANK

1. 打开 `Settings → AISPEEDRANK`。
2. 填写昵称。
3. 打开“参与 AISPEEDRANK”开关。
4. 完成一次模型回复，或点击“同步当前会话”。
5. 打开 <https://aispeedrank.top> 查看榜单。

参与是可选的，默认关闭。开启后，插件只上报：

- 随机匿名参与 ID 和随机密钥（服务端只保存密钥哈希）
- 昵称
- 会话平均解码速度（`decodeTokens / decodeMs`）
- 输入 / 输出 token 数量
- 轮次和步骤数
- 本地哈希后的会话标识：`SHA-256(participantId + "|" + sessionId)`

不会上传对话内容、提示词、文件路径、API Key 或原始 Session ID。停止上报不会删除服务器上已有数据；“删除我的服务器数据”会删除参与记录和全部会话快照，并关闭参与。

榜单规则：

- **速度榜**：每个会话取平均解码速度，每个参与者取所有达标会话中的最高值；会话至少需要 100 个 decode token。
- **用量榜**：累计该参与者所有已上报会话的输入与输出 token。
- 每个浏览器 / DSH profile 是一个独立参与者；插件只统计它加载后打开过的会话。
- 客户端数据无法防伪，本榜单适合社区娱乐用途。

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

**Token Speed Heat · AISPEEDRANK** adds a color-changing `tok/s` readout below the DSH composer and optional speed / token-usage leaderboards.

- Install from the DSH **Plugins** page as `dsh-token-speed-heat`, or run `dsh plugin --profile web add dsh-token-speed-heat` and then enable it.
- Join by opening **Settings → AISPEEDRANK** and opting in. Sharing is **off by default**.
- Only anonymous metrics, nickname, token counts, speed, turns/steps, and a locally hashed session key are uploaded. Conversation content, prompts, file paths, API keys, and raw session IDs are never uploaded.
- The public leaderboard is at <https://aispeedrank.top>. Clicking the rank badge opens the leaderboard in a new browser tab. Reports are client-generated and can be forged; this is a community/fun leaderboard.
- MIT licensed.
