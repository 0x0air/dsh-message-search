<div align="center">

<img src="icon.svg" alt="会话寻迹" width="72">

# 会话寻迹

在 DeepSeek Harness 的会话中搜索会话名和消息正文，点击结果即可跳转到原句。

**简体中文** · [English](README.en.md)

[![Version](https://img.shields.io/badge/version-1.1.2-3b82f6?style=flat-square)](https://github.com/0x0air/dsh-message-search/releases)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-plugin-3b82f6?style=flat-square)](https://www.deepseek.com/harness/)

[安装](#安装) · [使用](#使用) · [设置](#设置) · [数据与隐私](#数据与隐私) · [已知限制](#已知限制) · [开发](#开发)

</div>

<p align="center">
  <img src="docs/images/zh-CN/search-dialog.jpg" alt="会话寻迹搜索弹窗：左侧为结果列表，右侧为消息预览" width="49%">
  <img src="docs/images/zh-CN/match-navigation.jpg" alt="命中句高亮与底部导航条" width="49%">
</p>

## 功能

- 支持会话名、消息正文搜索。会话名命中优先显示，消息命中按时间倒序排列。
- 支持按消息角色、时间范围、工作区筛选，并可搜索工具输出、思考过程、附件文件名。
- 点击结果即可跳转到原句。有多处命中时，可用 `F3` / `Shift+F3` 逐处跳转。
- 搜索范围包括子会话、侧会话和回退分支。已归档的会话不参与搜索。
- 只读，本地运行。不调用模型，不发送网络请求。

## 安装

需要 DeepSeek Harness 桌面版，或带插件管理的 Web 版。

1. 打开 **插件** 页，点击 **添加插件**。
2. 填写仓库地址：`https://github.com/0x0air/dsh-message-search`
3. 点击 **安装**，安装完成后点击 **立即启用**。

也可填写本地目录的绝对路径。命令行安装：

```bash
# 桌面版
dsh plugin --profile desktop add https://github.com/0x0air/dsh-message-search
# Web 版
dsh plugin --profile web add https://github.com/0x0air/dsh-message-search
```

没有额外依赖。更新时在插件页卸载后重新安装即可。

## 使用

全局搜索在桌面端使用 `Ctrl/Cmd+Shift+F`，Web 端使用 `Ctrl/Cmd+Alt+F`。也可点击侧边栏底部的 **搜索会话**。如需只搜索当前会话，点击会话标题右侧的搜索图标。

可在搜索框内切换 **全部会话** 和 **当前会话**。输入时即显示结果，`↑` / `↓` 选择结果，`Enter` 定位，`Esc` 关闭。

### 搜索语法

- 多个词以空格分隔，需全部命中。双引号内的内容按短语匹配，例如 `"会话 搜索"`。
- 普通文字优先匹配渲染后的正文。未命中时再匹配 Markdown 原文，因此也可搜索 `12*34*56` 这样的原文片段。
- 查询包含 Markdown 格式（`**关键词**` 或 `` `关键词` ``）时，仅匹配对应格式的内容。
- 匹配不区分大小写，忽略多余空白，并归一化全角与半角字符。

### 筛选

| 筛选 | 可选值 |
| --- | --- |
| 消息角色 | 全部角色、AI 回复、我的消息 |
| 时间 | 全部时间、今天、近 7 天、近 30 天、近 90 天、自定义日期范围 |
| 工作区 | 全部工作区、当前工作区、指定工作区 |
| 内容 | 仅消息（默认）、工具输出、思考过程、附件文件名 |

「我的消息」只统计人工输入，不包含系统注入的上下文。自定义日期按本地日期计算，包含结束当天。内容菜单中的选择会被记住。

### 定位与导航

点击一条结果会打开对应会话，滚动到命中句并高亮显示。多处命中时，底部会显示导航条：可点击上一处 / 下一处，或使用 `F3` / `Shift+F3` 跳转，`Esc` 可关闭。

### 快捷键

| 操作 | 按键 |
| --- | --- |
| 全局搜索 | 桌面端 `Ctrl/Cmd+Shift+F`，Web 端 `Ctrl/Cmd+Alt+F` |
| 上一处 / 下一处 | `Shift+F3` / `F3` |
| 关闭搜索或导航 | `Esc` |

可在 DSH 的 **键盘快捷键** 设置中修改全局搜索快捷键。`Ctrl/Cmd+F` 未被占用。Web 的 Linux 环境没有默认绑定，可在该设置中自行指定。

## 设置

插件详情页的 **设置** 包含两项：

- **任务完成提示音**：可选清脆、钟声、柔和、轻快，也可关闭或导入自定义音频。支持 MP3、WAV、OGG、M4A、AAC、FLAC、WebM，单个文件不超过 5 MB、15 秒。自定义提示音仅保存在当前浏览器中，支持重命名、试听和删除。AI 完成一轮回复且对应会话未被查看时播放。
- **替换 DSH 搜索入口**：默认关闭。开启后，工作区标题栏的 DSH 搜索按钮会换成会话寻迹的图标，左下角的 **搜索会话** 入口会被隐藏。关闭后恢复默认布局。

**设置 → 通用 → 通知 → 任务完成提示音** 中也有这些选项，但自定义音频仅可在此处导入。

## 数据与隐私

搜索为只读操作，不修改会话，不调用模型，也不发送网络请求。

索引在内存中建立，只读取当前用户可访问的本地会话。仅限本机所有者使用，LiveShare 等非所有者访问会被拒绝。

缓存位于 `$DSH_HOME/storages/session-finder/index-v2.json`（默认 `~/.dsh/storages/session-finder/index-v2.json`），其中仅保存消息正文，不保存工具输出、思考过程或附件名。删除后会自动重建。打开 **内容** 中的可选类型后，这些内容仅在内存中参与搜索，不写入缓存。

## 已知限制

- 如果命中消息位于被折叠的继承历史中，定位可能失败。先展开继承历史再重试。
- 某个会话无法读取时，全局搜索会跳过该会话并在状态栏提示。搜索当前会话则直接报错。
- 桌面端任务栏未读红点尚未实现。DSH 侧边栏自身的未读提醒仍可使用。
- 打开「工具输出」「思考过程」「附件文件名」后，结果可能包含敏感内容。这三个开关默认关闭。
- 目前仅在 DSH 0.4.0-rc.1 和 0.3.0-rc.5 上验证过。

## 开发

| 文件 | 内容 |
| --- | --- |
| `index.js` | Host 端：RPC 通道、搜索索引、缓存 |
| `client.js` | 客户端：搜索弹窗、结果列表、预览、命中导航和设置 |
| `cordis.patch.yml` | bundle 入口 |
| `locale/` | 插件在界面里的中英文标题和描述 |
| `tests/` | 测试 |

测试使用 Node 自带的 `node:test`：

```bash
node --test tests/
```

## 参与

发现问题或有建议请提交 Issue。提交 PR 前请先运行 `node --test tests/`。

## 许可证

本项目采用 Apache License 2.0 许可，详见 [LICENSE](LICENSE)。
