# 会话寻迹

在 DeepSeek Harness 的未归档会话中搜索会话名和消息文字，打开命中的会话，并滚动到具体那句话。

## 使用

- 全局搜索：桌面端按 `Ctrl/Cmd+Shift+F`，Web 端按 `Ctrl/Cmd+Alt+F`，或点击侧边栏底部的“搜索会话”。
- 搜索当前会话：点击会话标题栏右侧的搜索图标，或在搜索框内切换到“当前会话”。
- 输入关键词后自动搜索。用 `↑` / `↓` 选择结果，`Enter` 定位，`Esc` 关闭。
- 空格分隔多个词时，每个词都要命中；在词首用英文或中文双引号包住的内容按连续短语匹配。例如 `插件 搜索` 要求两个词都出现，`"会话 搜索"` 要求这两个词相邻出现。代码中的内嵌引号（如 `console.log("hello")`）和未闭合引号按字面字符处理。
- 输入普通文字时优先按渲染后的正文搜索；若渲染后未命中，会再按 Markdown 原文匹配（因此也可以直接搜 `12*34*56` 这样的原始片段）。输入带 Markdown 格式的查询（如 `**关键词**` 或 `` `关键词` ``）时，只匹配对应格式的内容。
- 可以切换“全部会话”和“当前会话”。结果很多时，滚动到距离当前列表末尾约 10 条的位置会自动加载下一页（每页 30 条，最多显示前 100 条）；「加载更多」按钮仍保留作备选。
- 可以按消息角色筛选：全部、仅 AI 回复、仅我的消息。默认同时搜索 AI 回复和用户消息。
- “我的消息”只包含人工输入；系统注入的时间上下文、技能目录、运行时上下文和压缩检查点不会作为普通消息进入搜索结果。
- 时间范围可选：全部时间、今天、近 7 天、近 30 天、近 90 天，或自定义起止日期（主题化日历范围选择器，按本地日期）。按消息时间筛选，自定义日期包含结束当天。
- 工作区筛选可选全部工作区、当前工作区或某个指定工作区。工作区筛选对会话名命中也生效。
- “内容”菜单以“仅消息”为默认项，可额外勾选“工具输出”“思考过程”“附件文件名”；选择会被记住，下次打开沿用。“仅消息”始终是基础项，勾选其他类型不会排除消息正文。
- 会话名命中始终优先显示，且不受角色筛选和时间范围影响；其余消息结果按时间倒序排列。
- 当前会话范围下，如果没有打开会话或当前会话还没有内容，会显示对应提示，不会显示普通的搜索提示和最近搜索。
- 点击结果会打开对应会话，展开被折叠的消息分组，滚动到匹配文字，并用主题色聚光角标和多次脉冲高亮该句。
- 定位后搜索弹窗会收起，底部保留一条命中导航条：可用“上一处”/“下一处”或 `F3` / `Shift+F3` 逐处跳转，`Esc` 或“关闭导航”结束导航。导航条上的计数覆盖当前结果集里的所有命中处。只有一处命中时不显示导航条；导航条属于它所在的会话，切到其他会话时隐藏，切回原会话（导航未关闭）时重新出现。

## 搜索行为

- 默认搜索会话名以及当前对话表面中的用户消息和助手消息文字，不搜索已被替换的旧历史。
- 索引在内存中会提取消息正文、工具调用的名称/参数与工具结果文本、助手消息中的 reasoning 文本，以及消息中文件与图片附件的显示名称（不读取附件内容，也不做 OCR）。默认搜索只匹配消息正文；打开“内容”菜单中的对应开关后，才把工具输出、思考过程或附件文件名纳入匹配和结果。可选内容只保留在本次运行的内存索引中，写入磁盘的缓存不包含它们。
- 工具输出与思考过程属于助手侧：角色筛选为“我的消息”时不显示；选择“全部角色”或“AI 回复”时按内容开关显示。附件文件名按其来源消息的角色归属。
- 支持中文、英文和混合文本的字面子串匹配，忽略大小写与多余空白，支持全角字符归一化。
- 多词查询按“全部命中”处理；引号内按连续短语处理，词间空白可变化。Markdown 格式查询仍按对应格式匹配。
- 搜索结果摘要和右侧预览都使用 DSH 的 Markdown 渲染器，按会话中的格式显示粗体、代码、列表等；工具输出、思考过程和附件文件名以纯文本预览。
- 右侧预览会用静态主题色气泡和轻阴影标出当前关键词，不播放闪烁动画。
- 搜索包含普通会话、子会话、侧会话和回退分支；结果会标明会话类型，并区分“工具”“思考”“文件”等命中类型。
- 已归档会话不会进入搜索结果，也不计入结果数量和命中导航；需要搜索它们时，请先在 DSH 中取消归档。
- 只读，不修改会话、不调用模型、不发送网络请求。索引在 Host 进程内存中建立，只读取当前用户有权访问的本地会话。
- 会话名命中独立于角色和时间筛选：即使只选择“AI 回复”“我的消息”或某个时间范围，只要会话名命中也会显示在最前面；会话名之间按精确/前缀/包含和名称排序，不按时间排序。
- 索引缓存会持久化到本机 `$DSH_HOME/storages/session-finder/index-v2.json`（默认 `~/.dsh/storages/session-finder/index-v2.json`），其中只保存消息正文，不保存工具输出、思考过程或附件文件名。缓存使用 DSH 会话持久化 revision 校验，会话变化时只重读发生变化的会话；缓存损坏或版本升级后会自动重建，删除缓存文件也会自动重建。在支持 POSIX 权限的平台上，缓存目录和文件会限制为仅当前用户可读写。
- 插件会在启动后约 1.5 秒在后台预热索引，打开搜索框时也会立即请求预热；预热完成后搜索会复用缓存，活动会话只增量读取新事件，发生替换时再重建该会话。首次安装或缓存失效后的第一次预热仍需读取会话。
- 只允许本机所有者调用。LiveShare 等非所有者访问会被拒绝。

## 快捷键

插件只注册一个快捷键：全局搜索。桌面端默认绑定 `Ctrl/Cmd+Shift+F`，在 Web 端默认绑定 `Ctrl/Cmd+Alt+F`，以避开内置的会话分叉快捷键。该快捷键注册在 DSH 的“键盘快捷键”设置里，可以在那里修改。`Ctrl/Cmd+F` 保留给浏览器和文件预览的页内查找，不占用。

搜索框已经打开时，再按一次该快捷键会把搜索范围切回“全部会话”。

也可以点击侧边栏底部的“搜索会话”打开全局搜索，或在搜索框内切换到“当前会话”范围。

定位后的命中导航条支持 `F3`（下一处）、`Shift+F3`（上一处）和 `Esc`（关闭导航）；这些按键不属于全局快捷键注册。

Web 的 Linux 环境不支持这个双修饰键默认值，因此没有默认绑定；可在“键盘快捷键”设置中自行分配，按钮入口仍可用。

## 已知边界

- 命中消息位于当前对话视图中被继承历史折叠掉的部分时，定位可能失败并显示错误。此时可先在会话里展开继承历史，再重试。
- 会话读取失败时，全局搜索会跳过该会话并在状态栏提示；当前会话搜索失败时会直接显示错误。
- 缓存文件只保存消息正文的索引副本，体积随消息内容增长；它只保存在本机，可随时删除，插件会自动重建。打开可选内容后，这些内容只在内存中参与搜索，不被写入缓存。
- 打开工具输出、思考过程或附件文件名后，结果可能包含敏感内容；这些开关默认关闭。

## 任务完成提示音

- 打开 **设置 → 通用 → 通知 → 任务完成提示音**，可选择“清脆”“钟声”“柔和”“轻快”或“关闭”，并可点击“试听”。
- 当 AI 完成一轮回复且对应会话仍处于未读/未被查看状态时播放；已经打开并聚焦的会话不会触发提示音。
- 提示音由浏览器 Web Audio 在本机合成，不需要额外音频文件或网络请求。选择会保存在当前浏览器本地。
- 首次使用前需要先在页面中进行一次点击或按键，以满足浏览器的音频自动播放策略。
- 任务栏未读红点未实现：当前插件 API 没有暴露 Electron 的 `setOverlayIcon`、`flashFrame` 或任务栏角标能力。DSH 自身的侧边栏未读提醒仍然可用。

## English

Session Finder searches session names and message text across every unarchived DeepSeek Harness session, opens the matching session, and jumps to the exact message. Separate words with spaces to require every word, or quote a phrase for contiguous matching. Plain queries match rendered text regardless of whether the message source uses Markdown; a query that includes Markdown formatting (for example `**keyword**` or `` `keyword` ``) matches only content with that formatting. Filter by all sessions or the current one, by message role, by time range (today, last 7/30/90 days, or a custom range picked from a themed calendar), and by workspace. Archived sessions are excluded from results, totals, and match navigation; unarchive one in DSH to search it. The local index also extracts tool calls/results, reasoning text, and attachment display names; content toggles decide whether those kinds participate in a query and are off by default. The selected content types are remembered across search sessions, and “Messages only” remains the baseline. Session-name hits always come first and ignore role and time filters; remaining message hits are ordered newest first. When more results remain, scrolling to about 10 items before the end of the loaded list automatically loads the next page (30 items at a time, up to the first 100); a Load more button remains as a fallback. Result snippets and the preview use DSH's shared Markdown renderer. After locating a hit, a compact navigation bar offers previous/next match buttons, `F3` / `Shift+F3`, and `Esc` to close navigation. It is shown only for multiple occurrences, and only in the session it belongs to (switching away hides it; switching back restores it unless closed). The plugin has one registered shortcut: `Ctrl/Cmd+Shift+F` on Desktop (`Ctrl/Cmd+Alt+F` on Web) opens search with all sessions selected. The conversation-header search icon opens current-session search; open global search from the shortcut or from “Search sessions” in the sidebar. Only message text is cached locally under `$DSH_HOME/storages/session-finder/`; optional content stays in memory and is re-read on demand. The cache is validated against DSH persistence revisions, so changed sessions are re-read and a missing or damaged cache rebuilds itself. On platforms with POSIX permissions, the cache directory and file are restricted to the current user. The plugin is read-only, runs locally, includes subagent and side conversations, warms its in-memory message cache in the background, and refreshes live sessions incrementally. A task completion sound can be chosen in **Settings → General → Notifications**. The taskbar unread dot is not implemented because plugins do not receive Electron taskbar overlay or flash APIs.
