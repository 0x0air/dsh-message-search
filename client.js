window.__ModuleLoader__.load({
  id: 'dsh-message-search',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    let primitives = null
    try {
      primitives = require('@deepseek-ai/dsh-client-ui-primitives/client')
    } catch (error) {
      console.warn('[session-finder] shared Markdown renderer unavailable; using plain preview.', error)
    }
    const {
      useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore,
    } = React

    const NS = 'sessionFinder'
    const CHANNEL = '/session-finder'
    const STORAGE_RECENT = 'dsh.session-finder.recent.v1'
    const STORAGE_SOUND = 'dsh.session-finder.sound.v1'
    const STORAGE_SEARCH_ENTRY = 'dsh.session-finder.search-entry.v1'
    const STORAGE_CONTENT = 'dsh.session-finder.content.v1'
    const SOUND_IDS = ['chime', 'bell', 'soft', 'pulse']
    const DEFAULT_SOUND = 'chime'
    const CUSTOM_SOUND = 'custom'
    const CUSTOM_SOUND_PREFIX = `${CUSTOM_SOUND}:`
    const CUSTOM_SOUND_DB = 'dsh.session-finder.audio.v1'
    const CUSTOM_SOUND_STORE = 'sounds'
    const CUSTOM_SOUND_KEY = 'completion'
    const CUSTOM_SOUND_LIBRARY_KEY = 'library'
    const CUSTOM_SOUND_LIBRARY_VERSION = 1
    const MAX_CUSTOM_SOUND_NAME_LENGTH = 60
    const MAX_CUSTOM_SOUND_BYTES = 5 * 1024 * 1024
    const MAX_CUSTOM_SOUND_SECONDS = 15
    const CUSTOM_SOUND_ACCEPT = 'audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm'
    const CUSTOM_SOUND_EXTENSIONS = /\.(?:mp3|wav|ogg|oga|m4a|aac|flac|webm)$/iu
    const PAGE_LIMIT = 30
    const PREFETCH_LEAD = 10
    const VIRTUAL_GAP = 2
    const VIRTUAL_OVERSCAN = 320
    const VIRTUAL_VIEWPORT_FALLBACK = 600
    const VIRTUAL_ROW_SESSION = 84
    const VIRTUAL_ROW_MESSAGE = 104
    const SESSION_DEFAULTS = {
      'desktop:macos': { code: 'KeyF', modifiers: ['primary', 'shift'] },
      'desktop:windows': { code: 'KeyF', modifiers: ['primary', 'shift'] },
      'desktop:linux': { code: 'KeyF', modifiers: ['primary', 'shift'] },
      'web:macos': { code: 'KeyF', modifiers: ['primary', 'alt'] },
      'web:windows': { code: 'KeyF', modifiers: ['primary', 'alt'] },
    }
    const TIME_PRESET_KEYS = {
      all: 'timeAll', today: 'timeToday', '7d': 'time7', '30d': 'time30', '90d': 'time90',
    }

    const zh = {
      title: '会话寻迹',
      globalSearchLabel: '全局搜索会话',
      sessionShortcut: '搜索当前会话',
      sidebarLabel: '搜索会话',
      placeholderGlobal: '搜索所有会话中的文字…',
      placeholderSession: '搜索当前会话中的文字…',
      searchAllLabel: '搜索所有会话中的文字',
      searchSessionLabel: '搜索当前会话中的文字',
      scopeLabel: '搜索范围',
      scopeAll: '全部会话',
      scopeCurrent: '当前会话',
      roleFilterLabel: '消息角色',
      roleAll: '全部角色',
      roleAssistantOnly: 'AI 回复',
      roleUserOnly: '我的消息',
      roleTool: '工具',
      roleReasoning: '思考',
      roleFile: '文件',
      timeFilterLabel: '时间',
      timeAll: '全部时间',
      timeToday: '今天',
      time7: '近 7 天',
      time30: '近 30 天',
      time90: '近 90 天',
      timeCustom: '自定义…',
      timeInvalidRange: '开始日期不能晚于结束日期',
      dateRangeLabel: '日期范围',
      dateRangeHint: '选择开始和结束日期',
      dateApply: '应用',
      dateClear: '清除',
      datePreviousMonth: '上个月',
      dateNextMonth: '下个月',
      workspaceFilterLabel: '工作区',
      workspaceAll: '全部工作区',
      workspaceCurrent: '当前工作区',
      workspaceSearch: '搜索工作区',
      workspaceEmpty: '没有匹配的工作区',
      contentFilterLabel: '内容',
      contentMessagesOnly: '仅消息',
      contentTool: '工具输出',
      contentReasoning: '思考过程',
      contentFiles: '附件文件名',
      listSeparator: '、',
      contentTypeLabel: '内容类型',
      navLabel: '命中导航',
      navPrevious: '上一处',
      navNext: '下一处',
      navClose: '关闭导航',
      navPosition: '{current} / {total} 处',
      navHint: 'F3 / Shift+F3',
      querySyntaxHint: '空格分隔多个词需全部命中；引号内按短语匹配。',
      close: '关闭',
      searching: '正在搜索…',
      resultCount: '{count} 条结果',
      sessionCount: '已搜索 {count} 个会话',
      skippedSessions: '{count} 个会话读取失败，已跳过',
      elapsed: '{ms} ms',
      emptyTitle: '搜索会话中的文字',
      emptyHint: '输入关键词，定位到具体会话和那句话。空格分隔多个词需全部命中，引号内按短语匹配。',
      noSessionTitle: '没有打开会话',
      noSessionHint: '当前搜索范围是当前会话。请先打开一个会话，或切换到全部会话搜索。',
      noSessionStatus: '未打开会话',
      emptySessionTitle: '当前会话还没有内容',
      emptySessionHint: '发送一条消息后再搜索，或切换到全部会话。',
      emptySessionStatus: '当前会话暂无内容',
      placeholderNoSession: '先打开一个会话',
      sessionBadge: '会话',
      sessionNameMatch: '会话名命中',
      sessionNamePreview: '搜索命中了这个会话的名称。',
      openSession: '打开会话',
      openedSession: '已打开会话',
      copyCode: '复制',
      copiedCode: '已复制',
      footnotes: '脚注',
      recent: '最近搜索',
      clearQuery: '清除搜索词',
      clearRecent: '清除',
      noResultsTitle: '没有找到「{query}」',
      noResultsHint: '试试更短的关键词，或调整时间、工作区、搜索范围与角色筛选。',
      noResultsSwitch: '搜索全部会话',
      noResultsSwitchRole: '改为全部角色',
      loadMore: '加载更多（{count}）',
      loadingMore: '正在加载更多…',
      loadMoreError: '加载更多失败，请重试。',
      listEnd: '已经到底了',
      roleUser: '你',
      roleAssistant: '助手',
      originSubagent: '子会话',
      originSide: '侧会话',
      originRewind: '回退分支',
      untitled: '未命名会话',
      workspace: '工作区',
      sessionType: '会话类型',
      mainSession: '普通会话',
      timeLabel: '时间',
      recordLabel: '位置',
      recordNumberShort: '第 {seq} 条',
      matchCount: '{count} 处匹配',
      locate: '定位到这句',
      locating: '正在定位…',
      located: '已定位到这句话',
      previewLabel: '消息预览',
      resultListLabel: '搜索结果',
      previewEmpty: '选择一个结果查看消息。',
      footerSelect: '选择',
      footerLocate: '定位',
      footerClose: '关闭',
      soundTitle: '任务完成提示音',
      soundDescription: 'AI 完成一轮回复且该会话未被查看时播放。',
      soundSelectLabel: '选择提示音',
      soundPreview: '试听',
      soundStopPreview: '关闭试听',
      soundEdit: '编辑名称',
      soundChime: '清脆',
      soundBell: '钟声',
      soundSoft: '柔和',
      soundPulse: '轻快',
      soundOff: '关闭',
      soundCustom: '自定义提示音',
      soundImportTitle: '自定义提示音',
      soundImportHint: '支持 MP3、WAV、OGG、M4A、AAC、FLAC、WebM，最大 5 MB、15 秒。',
      soundImport: '导入提示音',
      soundRemove: '移除',
      soundManageTitle: '管理自定义提示音',
      soundManageCount: '{count} 个',
      soundManageEmpty: '还没有自定义提示音。',
      soundNameLabel: '提示音名称',
      soundNamePlaceholder: '输入提示音名称',
      soundNameRequired: '提示音名称不能为空',
      soundCurrent: '当前使用',
      soundImportPartial: '已导入 {imported} 个，{failed} 个失败',
      soundImporting: '正在处理…',
      soundImportSuccess: '已导入自定义提示音',
      soundImportTooLarge: '音频文件不能超过 5 MB',
      soundImportTooLong: '提示音不能超过 15 秒',
      soundImportUnsupported: '请选择可播放的音频文件',
      soundImportStorageFailed: '无法保存自定义提示音',
      soundImportFailed: '导入失败，请重试',
      soundRemoved: '已移除自定义提示音',
      soundLoading: '正在读取自定义提示音…',
      searchEntryTitle: '搜索入口',
      searchEntryDescription: '启用后替换工作区标题栏的搜索按钮，隐藏左下角入口；关闭后恢复默认。',
      searchEntryLabel: '替换 DSH 搜索入口',
      retry: '重试',
      shortcutSessionLabel: '搜索全部会话文字',
      errorNetwork: '无法连接搜索服务，请重试。',
      errorUnavailable: '搜索服务不可用。',
      errorSessionNotFound: '找不到这个会话。',
      errorForbidden: '只有本机所有者可以使用会话寻迹。',
      errorBadRequest: '搜索请求无效，请调整关键词后重试。',
      errorSearchFailed: '搜索时发生错误，请重试。',
      errorTooLong: '关键词最多 200 个字符。',
      locateError: '定位失败：{reason}',
      locateTimeout: '等待会话加载超时',
      locateSessionUnavailable: '无法打开这个会话',
      locateSessionArchived: '这个会话已归档，请先取消归档再定位',
      locateSessionOpen: '会话加载失败',
      locateViewUnavailable: '当前无法显示对话视图',
      locateMessageNotFound: '已打开会话，但没能定位到这条消息',
      locateMessageHidden: '这条消息当前被折叠，未能展开',
      locateUnknown: '发生未知错误',
    }

    const en = {
      title: 'Session Finder',
      globalSearchLabel: 'Search all sessions',
      sessionShortcut: 'Search this session',
      sidebarLabel: 'Search sessions',
      placeholderGlobal: 'Search text across all sessions…',
      placeholderSession: 'Search text in this session…',
      searchAllLabel: 'Search text across all sessions',
      searchSessionLabel: 'Search text in this session',
      scopeLabel: 'Search scope',
      scopeAll: 'All sessions',
      scopeCurrent: 'This session',
      roleFilterLabel: 'Message role',
      roleAll: 'All roles',
      roleAssistantOnly: 'AI replies',
      roleUserOnly: 'My messages',
      roleTool: 'Tool',
      roleReasoning: 'Thinking',
      roleFile: 'File',
      timeFilterLabel: 'Time',
      timeAll: 'All time',
      timeToday: 'Today',
      time7: 'Last 7 days',
      time30: 'Last 30 days',
      time90: 'Last 90 days',
      timeCustom: 'Custom…',
      timeInvalidRange: 'The start date must not be after the end date',
      dateRangeLabel: 'Date range',
      dateRangeHint: 'Choose start and end dates',
      dateApply: 'Apply',
      dateClear: 'Clear',
      datePreviousMonth: 'Previous month',
      dateNextMonth: 'Next month',
      workspaceFilterLabel: 'Workspace',
      workspaceAll: 'All workspaces',
      workspaceCurrent: 'Current workspace',
      workspaceSearch: 'Search workspaces',
      workspaceEmpty: 'No matching workspaces',
      contentFilterLabel: 'Content',
      contentMessagesOnly: 'Messages only',
      contentTool: 'Tool output',
      contentReasoning: 'Thinking',
      contentFiles: 'Attachment names',
      listSeparator: ', ',
      contentTypeLabel: 'Content type',
      navLabel: 'Match navigation',
      navPrevious: 'Previous',
      navNext: 'Next',
      navClose: 'Close navigation',
      navPosition: '{current} / {total}',
      navHint: 'F3 / Shift+F3',
      querySyntaxHint: 'Separate words with spaces (all must match); quote a phrase.',
      close: 'Close',
      searching: 'Searching…',
      resultCount: '{count} results',
      sessionCount: 'Searched {count} sessions',
      skippedSessions: '{count} sessions could not be read and were skipped',
      elapsed: '{ms} ms',
      emptyTitle: 'Search text in your sessions',
      emptyHint: 'Enter a phrase to find the session and the exact message. Separate words with spaces (all must match); quote a phrase.',
      noSessionTitle: 'No session is open',
      noSessionHint: 'The scope is set to this session. Open a session first, or search all sessions.',
      noSessionStatus: 'No session open',
      emptySessionTitle: 'This session has no messages yet',
      emptySessionHint: 'Send a message, then search again, or search all sessions.',
      emptySessionStatus: 'This session is empty',
      placeholderNoSession: 'Open a session first',
      sessionBadge: 'Session',
      sessionNameMatch: 'Session name match',
      sessionNamePreview: 'The search matched this session name.',
      openSession: 'Open session',
      openedSession: 'Session opened',
      copyCode: 'Copy',
      copiedCode: 'Copied',
      footnotes: 'Footnotes',
      recent: 'Recent searches',
      clearQuery: 'Clear search',
      clearRecent: 'Clear',
      noResultsTitle: 'No matches for “{query}”',
      noResultsHint: 'Try a shorter phrase, or adjust the time, workspace, scope, and role filters.',
      noResultsSwitch: 'Search all sessions',
      noResultsSwitchRole: 'Search all roles',
      loadMore: 'Load more ({count})',
      loadingMore: 'Loading more…',
      loadMoreError: 'Could not load more results. Try again.',
      listEnd: 'You\'ve reached the end',
      roleUser: 'You',
      roleAssistant: 'Assistant',
      originSubagent: 'Subagent',
      originSide: 'Side conversation',
      originRewind: 'Rewind branch',
      untitled: 'Untitled session',
      workspace: 'Workspace',
      sessionType: 'Session type',
      mainSession: 'Main session',
      timeLabel: 'Time',
      recordLabel: 'Position',
      recordNumberShort: 'Message {seq}',
      matchCount: '{count} matches',
      locate: 'Go to message',
      locating: 'Locating…',
      located: 'Located the message',
      previewLabel: 'Message preview',
      resultListLabel: 'Search results',
      previewEmpty: 'Select a result to preview the message.',
      footerSelect: 'Select',
      footerLocate: 'Locate',
      footerClose: 'Close',
      soundTitle: 'Task completion sound',
      soundDescription: 'Play a sound when a turn finishes in a session you have not viewed.',
      soundSelectLabel: 'Choose a sound',
      soundPreview: 'Preview',
      soundStopPreview: 'Stop preview',
      soundEdit: 'Edit name',
      soundChime: 'Chime',
      soundBell: 'Bell',
      soundSoft: 'Soft',
      soundPulse: 'Pulse',
      soundOff: 'Off',
      soundCustom: 'Custom sound',
      soundImportTitle: 'Custom sound',
      soundImportHint: 'MP3, WAV, OGG, M4A, AAC, FLAC, or WebM; up to 5 MB and 15 seconds.',
      soundImport: 'Import sound',
      soundRemove: 'Remove',
      soundManageTitle: 'Manage custom sounds',
      soundManageCount: '{count} saved',
      soundManageEmpty: 'No custom sounds yet.',
      soundNameLabel: 'Sound name',
      soundNamePlaceholder: 'Enter a name',
      soundNameRequired: 'Enter a sound name',
      soundCurrent: 'In use',
      soundImportPartial: '{imported} imported, {failed} failed',
      soundImporting: 'Processing…',
      soundImportSuccess: 'Custom sound imported',
      soundImportTooLarge: 'The audio file must be 5 MB or smaller',
      soundImportTooLong: 'The sound must be 15 seconds or shorter',
      soundImportUnsupported: 'Choose a playable audio file',
      soundImportStorageFailed: 'Could not save the custom sound',
      soundImportFailed: 'Import failed. Try again.',
      soundRemoved: 'Custom sound removed',
      soundLoading: 'Loading custom sound…',
      searchEntryTitle: 'Search entry',
      searchEntryDescription: 'Replace the header search button; hide the bottom-left entry.',
      searchEntryLabel: 'Replace the DSH search entry',
      retry: 'Retry',
      shortcutSessionLabel: 'Search text in all sessions',
      errorNetwork: 'Could not reach the search service. Try again.',
      errorUnavailable: 'Search is unavailable.',
      errorSessionNotFound: 'That session was not found.',
      errorForbidden: 'Session Finder is available to the local owner only.',
      errorBadRequest: 'The search request was invalid. Adjust the phrase and try again.',
      errorSearchFailed: 'Search failed. Try again.',
      errorTooLong: 'Use at most 200 characters.',
      locateError: 'Could not locate: {reason}',
      locateTimeout: 'The session took too long to load',
      locateSessionUnavailable: 'That session could not be opened',
      locateSessionArchived: 'This session is archived. Unarchive it before locating.',
      locateSessionOpen: 'The session failed to load',
      locateViewUnavailable: 'The conversation view is not available',
      locateMessageNotFound: 'The session opened, but that message was not found',
      locateMessageHidden: 'The message is folded and could not be revealed',
      locateUnknown: 'An unknown error occurred',
    }

    const CSS = `
.sf-sidebar-trigger { display:flex; align-items:center; gap:8px; width:100%; height:36px; padding:0 10px; border:0; border-radius:var(--dsw-radius-md, 8px); background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:13px; cursor:pointer; text-align:left; box-sizing:border-box; transition:background-color .12s ease; }
@media (hover: hover) {
  .sf-sidebar-trigger:hover { background:var(--dsw-alias-interactive-bg-hover); }
}
.sf-sidebar-trigger.is-rail { justify-content:center; padding:0; width:36px; }
.sf-sidebar-trigger.is-rail .sf-trigger-label { display:none; }
.sf-trigger-label { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sf-header-trigger { display:grid; place-items:center; width:28px; height:28px; padding:0; border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary); cursor:pointer; transition:background-color .12s ease, color .12s ease; }
@media (hover: hover) {
  .sf-header-trigger:hover { background:var(--dsw-alias-interactive-bg-hover); color:var(--dsw-alias-label-primary); }
}
.sf-sidebar-trigger:focus-visible, .sf-header-trigger:focus-visible { outline:var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary))); outline-offset:-2px; }
.sf-icon { display:block; flex:none; }
.sf-root { position:fixed; inset:0; z-index:1100; display:grid; place-items:center; padding:max(24px, var(--dsh-frame-overlay-top, 24px)) 24px; box-sizing:border-box; pointer-events:auto; }
.sf-backdrop { position:absolute; inset:0; background:var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-bg-base) 72%, transparent)); backdrop-filter:var(--dsw-mask-blur, blur(6px)); animation:sf-backdrop-in .18s ease-out; }
.sf-dialog { position:relative; width:min(1040px, 100%); height:min(720px, 100%); display:flex; flex-direction:column; min-height:0; overflow:hidden; box-sizing:border-box; border:0; border-radius:var(--dsw-radius-panel, 28px); background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); box-shadow:var(--dsw-elevation-prominent); animation:sf-dialog-in var(--ds-transition-duration, .2s) var(--ds-ease-in-out, ease); }
@keyframes sf-dialog-in { from { opacity:0; } to { opacity:1; } }
@keyframes sf-backdrop-in { from { opacity:0; } to { opacity:1; } }
.sf-root.is-closing { pointer-events:none; }
.sf-root.is-closing .sf-dialog { animation:sf-dialog-out .14s ease-in forwards; }
.sf-root.is-closing .sf-backdrop { animation:sf-backdrop-out .14s ease-in forwards; }
@keyframes sf-dialog-out { to { opacity:0; } }
@keyframes sf-backdrop-out { to { opacity:0; } }
.sf-header { flex:none; display:flex; flex-direction:column; gap:12px; padding:20px 24px 12px; border-bottom:0.5px solid var(--dsw-alias-border-l2); background:transparent; }
.sf-search-row { display:flex; align-items:center; gap:8px; min-width:0; }
.sf-search-box { flex:1; min-width:0; display:flex; align-items:center; gap:6px; height:32px; padding:0 8px; border:0.5px solid var(--dsw-alias-border-l4); border-radius:var(--dsw-radius-md); background:var(--dsw-alias-bg-layer-1); box-sizing:border-box; }
.sf-search-box:focus-within { border-color:var(--dsw-alias-state-business-primary); box-shadow:none; }
.sf-search-icon { color:var(--dsw-alias-label-tertiary); }
.sf-input { flex:1; min-width:0; height:100%; padding:0; border:0; outline:0; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:14px; line-height:22px; }
.sf-input:focus, .sf-input:focus-visible { outline:0; }
.sf-input::placeholder { color:var(--dsw-alias-label-tertiary); opacity:1; }
.sf-input::-webkit-search-cancel-button { display:none; }
.sf-clear { flex:none; display:grid; place-items:center; width:24px; height:24px; padding:0; border:0; border-radius:var(--dsw-radius-sm); background:transparent; color:var(--dsw-alias-label-secondary); cursor:pointer; }
.sf-clear:hover { background:var(--dsw-alias-interactive-bg-hover); color:var(--dsw-alias-label-primary); }
.sf-close { flex:none; display:grid; place-items:center; width:28px; height:28px; padding:0; border:0; border-radius:var(--dsw-radius-sm); background:transparent; color:var(--dsw-alias-label-secondary); cursor:pointer; transition:background-color .12s ease, color .12s ease; }
.sf-close:hover { background:var(--dsw-alias-interactive-bg-hover); color:var(--dsw-alias-label-primary); }
.sf-controls { display:flex; align-items:center; justify-content:space-between; gap:16px; min-width:0; }
.sf-filter-groups { display:flex; align-items:center; flex-wrap:wrap; gap:16px; min-width:0; }
.sf-filter-group { display:inline-flex; align-items:center; gap:8px; min-width:0; }
.sf-filter-label { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; white-space:nowrap; }
.sf-scopes { display:inline-flex; align-items:center; gap:2px; padding:4px; border:0; border-radius:var(--dsw-radius-md); background:var(--dsw-alias-interactive-bg-hover); box-sizing:border-box; }
.sf-scope { height:28px; padding:0 16px; border:0; border-radius:var(--dsw-radius-sm); background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:13px; line-height:20px; font-weight:500; cursor:pointer; white-space:nowrap; transition:background-color .12s ease, color .12s ease; }
.sf-scope:hover:not(:disabled) { color:var(--dsw-alias-label-primary); }
.sf-scope.is-active { background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); box-shadow:var(--dsw-elevation-soft); }
.sf-scope:disabled { cursor:not-allowed; opacity:.4; }
.sf-shortcut-hint { display:flex; align-items:center; gap:6px; color:var(--dsw-alias-label-tertiary); font-size:12px; white-space:nowrap; }
.sf-filterbar { display:flex; align-items:center; justify-content:space-between; gap:8px 12px; flex-wrap:wrap; min-width:0; }
.sf-filterbar-main { display:flex; align-items:center; gap:8px; flex-wrap:wrap; min-width:0; }
.sf-filter-trigger { max-width:min(100%, 280px); gap:6px; }
.sf-filter-trigger.is-active { border-color:var(--dsw-alias-state-business-primary); }
.sf-filter-key { flex:none; color:var(--dsw-alias-label-tertiary); font-size:12px; }
.sf-filter-value { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-primary); font-size:12px; }
.sf-custom-range { position:relative; z-index:10; display:flex; align-items:center; gap:8px; flex-wrap:wrap; min-width:0; }
.sf-date-trigger { max-width:min(100%, 320px); gap:6px; }
.sf-date-popover { position:absolute; top:calc(100% + 6px); left:0; z-index:30; width:min(312px, calc(100vw - 24px)); padding:12px; box-sizing:border-box; border:0; border-radius:var(--dsw-radius-lg); background:var(--dsw-menu-surface-fill, var(--dsw-alias-bg-overlay)); color:var(--dsw-alias-label-primary); box-shadow:var(--dsw-elevation-prominent); backdrop-filter:var(--dsw-menu-backdrop-filter, none); animation:sf-date-popover-in .12s ease-out; }
@keyframes sf-date-popover-in { from { opacity:0; } to { opacity:1; } }
.sf-date-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }
.sf-date-month { flex:1; text-align:center; font-size:13px; font-weight:500; line-height:20px; white-space:nowrap; }
.sf-date-nav.is-prev .sf-icon { transform:rotate(90deg); }
.sf-date-nav.is-next .sf-icon { transform:rotate(-90deg); }
.sf-date-weekdays, .sf-date-grid { display:grid; grid-template-columns:repeat(7, minmax(0, 1fr)); gap:2px; }
.sf-date-weekday { padding:2px 0 4px; text-align:center; color:var(--dsw-alias-label-tertiary); font-size:11px; line-height:16px; }
.sf-date-day { display:flex; align-items:center; justify-content:center; width:100%; height:32px; padding:0; box-sizing:border-box; border:0; border-radius:var(--dsw-radius-md); background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12px; line-height:18px; cursor:pointer; transition:background-color .12s ease, color .12s ease; }
@media (hover: hover) {
  .sf-date-day:hover { background:var(--dsw-alias-interactive-bg-hover); }
  .sf-date-day.is-selected:hover { background:var(--dsw-alias-button-primary-hover, var(--dsw-alias-button-primary-fill)); }
}
.sf-date-day:focus-visible { outline:var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary))); outline-offset:-2px; }
.sf-date-day.is-outside { color:var(--dsw-alias-label-tertiary); opacity:.6; }
.sf-date-day.is-today:not(.is-selected) { box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); }
.sf-date-day.is-in-range { background:color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); border-radius:4px; }
.sf-date-day.is-selected { background:var(--dsw-alias-button-primary-fill); color:var(--dsw-alias-label-primary-foreground); font-weight:500; }
.sf-date-foot { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:8px; padding-top:8px; border-top:0.5px solid var(--dsw-alias-border-l2); }
.sf-date-summary { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-tertiary); font-size:11px; line-height:18px; font-variant-numeric:tabular-nums; }
.sf-date-actions { flex:none; display:flex; align-items:center; gap:4px; }
.sf-filter-error { color:var(--dsw-alias-state-error-primary); font-size:12px; line-height:18px; }
.sf-ws-option { display:flex; flex-direction:column; gap:1px; min-width:0; }
.sf-ws-name { color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sf-ws-path { color:var(--dsw-alias-label-tertiary); font-size:11px; line-height:16px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sf-status-row { flex:none; display:flex; align-items:center; gap:8px; min-height:28px; padding:8px 24px; box-sizing:border-box; border-bottom:0.5px solid var(--dsw-alias-border-l2); color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:18px; }
.sf-status-warning { color:var(--dsw-alias-state-warn-primary); }
.sf-body { flex:1; min-height:0; display:grid; grid-template-columns:minmax(0, 1.2fr) minmax(0, 1fr); }
.sf-list-column { min-width:0; min-height:0; display:flex; flex-direction:column; border-right:0.5px solid var(--dsw-alias-border-l2); }
.sf-list { flex:1; min-width:0; min-height:0; overflow:auto; padding:8px 12px; box-sizing:border-box; display:flex; flex-direction:column; gap:2px; }
.sf-result { flex:none; display:flex; flex-direction:column; gap:4px; width:100%; padding:10px 12px; box-sizing:border-box; border:0; border-radius:var(--dsw-radius-lg); background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; transition:background-color .12s ease; }
.sf-result:hover, .sf-result.is-active { background:var(--dsw-alias-interactive-bg-hover); }
.sf-result-meta { display:flex; align-items:center; gap:8px; min-width:0; color:var(--dsw-alias-label-secondary); font-size:12px; }
.sf-role { flex:none; display:inline-flex; align-items:center; height:auto; padding:1px 8px; box-sizing:border-box; border:0; border-radius:999px; background:var(--dsw-alias-bg-module-platform); color:var(--dsw-alias-label-secondary); font-size:11px; line-height:17px; font-weight:500; }
.sf-session-title { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-primary); font-size:14px; line-height:20px; font-weight:400; }
.sf-origin { flex:none; padding:1px 8px; border:0; border-radius:999px; background:var(--dsw-alias-bg-module-platform); color:var(--dsw-alias-label-secondary); font-size:11px; line-height:17px; font-weight:500; }
.sf-time { flex:none; margin-left:auto; color:var(--dsw-alias-label-tertiary); white-space:nowrap; font-variant-numeric:tabular-nums; }
.sf-snippet { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:20px; overflow-wrap:anywhere; }
.sf-result-markdown { position:relative; min-width:0; max-height:40px; overflow:hidden; color:var(--dsw-alias-label-secondary); pointer-events:none; }
.sf-result-markdown > div { font-size:13px; line-height:20px; color:var(--dsw-alias-label-secondary); }
.sf-result-markdown > div p, .sf-result-markdown > div h1, .sf-result-markdown > div h2,
.sf-result-markdown > div h3, .sf-result-markdown > div h4, .sf-result-markdown > div h5,
.sf-result-markdown > div h6, .sf-result-markdown > div ul, .sf-result-markdown > div ol,
.sf-result-markdown > div pre { margin:0; }
.sf-result-markdown > div h1, .sf-result-markdown > div h2, .sf-result-markdown > div h3,
.sf-result-markdown > div h4, .sf-result-markdown > div h5, .sf-result-markdown > div h6 { font-size:13px; line-height:20px; font-weight:600; }
.sf-result-markdown > div ul, .sf-result-markdown > div ol { padding-left:18px; }
.sf-result-markdown > div li { margin:0; }
.sf-result-markdown > div pre { max-height:42px; }
.sf-result-markdown > div button { display:none; }
.sf-result-sub { display:flex; align-items:center; gap:8px; min-width:0; color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:17px; }
.sf-workspace { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sf-match-count { flex:none; white-space:nowrap; }
.sf-mark { padding:0 1px; border-radius:2px; background:var(--dsw-alias-bg-layer-2); background:color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent); color:inherit; }
.sf-load-more { flex:none; align-self:center; margin:8px 0 4px; padding:0 10px; height:28px; border:0; border-radius:var(--dsw-radius-sm); background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; line-height:18px; cursor:pointer; transition:background-color .12s ease, color .12s ease; }
.sf-load-more:hover { background:var(--dsw-alias-interactive-bg-hover); color:var(--dsw-alias-label-primary); }
.sf-load-more:disabled { cursor:default; opacity:.4; }
.sf-virtual-spacer { position:relative; flex:none; width:100%; }
.sf-virtual-row { position:absolute; left:0; }
.sf-loading-more { flex:none; display:flex; align-items:center; justify-content:center; gap:8px; padding:8px 0 4px; color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:18px; }
.sf-loading-more .sf-spinner { width:14px; height:14px; }
.sf-load-more-error { flex:none; margin:4px 10px; color:var(--dsw-alias-state-error-primary); font-size:12px; line-height:18px; text-align:center; }
.sf-list-end { flex:none; margin:10px 0 6px; color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:18px; text-align:center; }
.sf-empty { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:28px 24px; box-sizing:border-box; text-align:center; color:var(--dsw-alias-label-secondary); }
.sf-empty-icon { display:grid; place-items:center; width:48px; height:48px; border:0; border-radius:var(--dsw-radius-lg); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); }
.sf-empty-title { margin:2px 0 0; color:var(--dsw-alias-label-primary); font-size:14px; font-weight:500; line-height:20px; overflow-wrap:anywhere; }
.sf-empty-hint { max-width:40ch; margin:0; color:var(--dsw-alias-label-tertiary); font-size:13px; line-height:20px; }
.sf-empty-actions { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; }
.sf-recent { width:min(100%, 460px); margin-top:8px; text-align:left; }
.sf-recent-head { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:6px; color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:18px; }
.sf-recent-clear { padding:2px 4px; border:0; border-radius:var(--dsw-radius-xs); background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; cursor:pointer; }
.sf-recent-clear:hover { color:var(--dsw-alias-label-primary); }
.sf-recent-list { display:flex; flex-wrap:wrap; gap:6px; }
.sf-recent-chip { max-width:100%; height:24px; padding:0 8px; border:0; border-radius:999px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; line-height:18px; cursor:pointer; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; transition:background-color .12s ease; }
.sf-recent-chip:hover { background:var(--dsw-alias-interactive-bg-hover); color:var(--dsw-alias-label-primary); }
.sf-error-state { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:28px 24px; box-sizing:border-box; text-align:center; }
.sf-error-text { max-width:40ch; margin:0; color:var(--dsw-alias-state-error-primary); font-size:13px; line-height:1.6; }
.sf-action { display:inline-flex; align-items:center; justify-content:center; height:36px; padding:0 14px; border:0; border-radius:var(--dsw-radius-md); background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:14px; line-height:22px; cursor:pointer; transition:background-color .12s ease; }
.sf-action:hover { background:var(--dsw-alias-interactive-bg-hover); }
.sf-spinner { width:16px; height:16px; box-sizing:border-box; border:2px solid var(--dsw-alias-border-l2); border-top-color:var(--dsw-alias-brand-primary); border-radius:50%; animation:sf-spin .85s linear infinite; flex:none; }
@keyframes sf-spin { to { transform:rotate(360deg); } }
.sf-preview { min-width:0; min-height:0; overflow:auto; display:flex; flex-direction:column; gap:12px; padding:20px 24px; box-sizing:border-box; background:transparent; }
.sf-preview-empty { flex:1; display:flex; align-items:center; justify-content:center; padding:24px; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:1.6; text-align:center; }
.sf-preview-head { display:flex; align-items:flex-start; gap:10px; min-width:0; }
.sf-preview-title { flex:1; min-width:0; margin:0; color:var(--dsw-alias-label-primary); font-size:16px; font-weight:500; line-height:24px; overflow-wrap:anywhere; }
.sf-locate { flex:none; display:inline-flex; align-items:center; justify-content:center; height:36px; padding:0 14px; border:0; border-radius:var(--dsw-radius-md); background:var(--dsw-alias-button-primary-fill); color:var(--dsw-alias-label-primary-foreground); font:inherit; font-size:14px; line-height:22px; font-weight:400; white-space:nowrap; cursor:pointer; transition:background-color .12s ease, opacity .12s ease; }
.sf-locate:hover:not(:disabled) { background:var(--dsw-alias-button-primary-hover); }
.sf-locate:disabled { cursor:wait; opacity:.4; }
.sf-preview-meta { display:grid; grid-template-columns:auto minmax(0,1fr); gap:4px 12px; margin:0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.sf-preview-meta dt { margin:0; color:var(--dsw-alias-label-tertiary); white-space:nowrap; }
.sf-preview-meta dd { margin:0; min-width:0; overflow-wrap:anywhere; }
.sf-preview-text { margin:0; color:var(--dsw-alias-label-primary); font-size:14px; line-height:1.7; white-space:pre-wrap; overflow-wrap:anywhere; }
.sf-preview-markdown { position:relative; min-width:0; white-space:normal; overflow-wrap:anywhere; }
.sf-preview-mark { position:absolute; z-index:1; pointer-events:none; box-sizing:border-box; border:0; border-radius:5px; background:color-mix(in srgb, var(--dsw-alias-brand-primary) 17%, transparent); box-shadow:0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent), 0 3px 10px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent); }
.sf-error-banner { padding:10px 12px; border:0.5px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, var(--dsw-alias-border-l1)); border-radius:var(--dsw-radius-md); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); color:var(--dsw-alias-state-error-primary); font-size:12px; line-height:18px; }
.sf-footer { flex:none; display:flex; align-items:center; justify-content:space-between; gap:12px; padding:10px 24px; border-top:0.5px solid var(--dsw-alias-border-l2); background:transparent; color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:18px; }
.sf-footer-hints { display:flex; flex-wrap:wrap; align-items:center; gap:12px; min-width:0; }
.sf-hint { display:inline-flex; align-items:center; gap:5px; white-space:nowrap; }
.sf-keycap { display:inline-flex; align-items:center; justify-content:center; min-width:18px; height:20px; padding:0 5px; box-sizing:border-box; border:0; border-radius:var(--dsw-radius-xs); background:var(--dsw-alias-bg-module-platform); color:var(--dsw-alias-label-secondary); font-size:11px; line-height:17px; }
.sf-highlight { position:fixed; z-index:1100; pointer-events:none; box-sizing:border-box; border:0; border-radius:5px; background-color:transparent; background-image:linear-gradient(90deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, transparent), color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent)); background-repeat:no-repeat; background-position:left center; background-size:100% 100%; box-shadow:none; animation:sf-highlight-sweep .45s cubic-bezier(.22,1,.36,1) both, sf-highlight-flash 1.1s ease-in-out .45s 3, sf-highlight-out .55s ease-in 3.95s forwards; }
.sf-highlight.is-fallback { border:0; border-radius:6px; background-image:linear-gradient(90deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent), color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent)); }
@keyframes sf-highlight-sweep { from { background-size:0% 100%; } to { background-size:100% 100%; } }
@keyframes sf-highlight-flash { 0%, 100% { background-color:transparent; } 50% { background-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent); } }
@keyframes sf-highlight-out { to { opacity:0; } }
.sf-spotlight { position:fixed; z-index:1101; pointer-events:none; box-sizing:border-box; }
.sf-spot-corner { position:absolute; width:20px; height:20px; box-sizing:border-box; border:0 solid color-mix(in srgb, var(--dsw-alias-brand-primary) 58%, transparent); opacity:.85; filter:drop-shadow(0 0 5px color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, transparent)); animation:sf-spot-corner-in .38s cubic-bezier(.22,1,.36,1) both, sf-spot-corner-pulse 1.1s ease-in-out .45s 3, sf-spot-corner-out .5s ease-in 3.9s forwards; }
.sf-spot-corner.is-tl { left:-14px; top:-14px; border-top-width:2px; border-left-width:2px; border-top-left-radius:6px; --sf-spot-x:-18px; --sf-spot-y:-18px; }
.sf-spot-corner.is-tr { right:-14px; top:-14px; border-top-width:2px; border-right-width:2px; border-top-right-radius:6px; --sf-spot-x:18px; --sf-spot-y:-18px; }
.sf-spot-corner.is-bl { left:-14px; bottom:-14px; border-bottom-width:2px; border-left-width:2px; border-bottom-left-radius:6px; --sf-spot-x:-18px; --sf-spot-y:18px; }
.sf-spot-corner.is-br { right:-14px; bottom:-14px; border-bottom-width:2px; border-right-width:2px; border-bottom-right-radius:6px; --sf-spot-x:18px; --sf-spot-y:18px; }
@keyframes sf-spot-corner-in { from { opacity:0; transform:translate(var(--sf-spot-x), var(--sf-spot-y)) scale(.65); } to { opacity:.9; transform:translate(0, 0) scale(1); } }
@keyframes sf-spot-corner-pulse { 0%, 100% { opacity:.35; } 50% { opacity:1; } }
@keyframes sf-spot-corner-out { to { opacity:0; } }
.sf-toast { position:fixed; left:50%; top:40px; z-index:1110; pointer-events:none; display:flex; align-items:center; gap:10px; width:max-content; max-width:min(640px, calc(100vw - 48px)); padding:12px 16px; box-sizing:border-box; border:0; border-radius:var(--dsw-radius-lg); background:var(--dsw-alias-toast-bg, var(--dsw-alias-label-primary)); color:var(--dsw-alias-toast-label, var(--dsw-alias-label-primary-foreground, #fff)); font-size:14px; line-height:22px; box-shadow:var(--dsw-shadow-lv3, 0 12px 32px rgba(0,0,0,.24)); transform:translateX(-50%); animation:sf-toast-in 160ms ease-out, sf-toast-fade 1000ms ease 3000ms forwards; }
@keyframes sf-toast-in { from { opacity:0; transform:translate(-50%, -6px); } to { opacity:1; transform:translate(-50%, 0); } }
@keyframes sf-toast-fade { to { opacity:0; visibility:hidden; } }
.sf-toast-icon { flex:none; color:var(--dsw-alias-state-success-primary); }
.sf-toast.is-error .sf-toast-icon { color:var(--dsw-alias-state-error-primary); }
.sf-nav { position:fixed; left:50%; bottom:clamp(120px, 18vh, 220px); z-index:1110; display:flex; align-items:center; gap:6px; max-width:calc(100vw - 24px); padding:6px 8px; box-sizing:border-box; border:0; border-radius:var(--dsw-radius-lg); background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); box-shadow:var(--dsw-elevation-prominent); transform:translateX(-50%); flex-wrap:wrap; justify-content:center; }
.sf-nav-position { padding:0 6px; color:var(--dsw-alias-label-primary); font-size:12px; line-height:20px; white-space:nowrap; font-variant-numeric:tabular-nums; }
.sf-nav-hint { color:var(--dsw-alias-label-tertiary); font-size:11px; line-height:18px; white-space:nowrap; }
.sf-sound-setting { border-bottom:0.5px solid var(--dsw-alias-border-l2); }
.sf-sound-row { display:flex; align-items:center; gap:16px; padding:16px 0; box-sizing:border-box; }
.sf-sound-text { flex:1; min-width:0; display:flex; flex-direction:column; gap:4px; }
.sf-sound-title { color:var(--dsw-alias-label-primary); font-size:14px; font-weight:400; line-height:22px; }
.sf-sound-desc { color:var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); font-size:12px; font-weight:400; line-height:18px; }
.sf-sound-controls { flex:none; display:flex; align-items:center; gap:8px; }
.sf-sound-import { display:flex; align-items:flex-start; gap:8px; padding:0 0 8px; box-sizing:border-box; }
.sf-sound-import-controls { flex:none; display:flex; align-items:center; gap:8px; }
.sf-sound-file { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; overflow-wrap:anywhere; }
.sf-sound-import-status { font-size:12px; line-height:18px; }
.sf-sound-import-status.is-success { color:var(--dsw-alias-state-success-primary); }
.sf-sound-import-status.is-error { color:var(--dsw-alias-state-error-primary); }
.sf-sound-manager { margin-top:2px; }
.sf-sound-manage-count { color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:18px; }
.sf-sound-manager-body { display:flex; flex-direction:column; gap:8px; padding:8px 0 16px; box-sizing:border-box; }
.sf-sound-manager-list { display:flex; flex-direction:column; }
.sf-custom-sound-row { display:grid; grid-template-columns:minmax(0,1fr) 28px 28px 28px; grid-template-areas:"name edit play delete" "meta meta meta meta"; align-items:center; column-gap:4px; row-gap:1px; padding:8px 0; box-sizing:border-box; }
.sf-custom-sound-row + .sf-custom-sound-row { border-top:0.5px solid var(--dsw-alias-border-l2); }
.sf-custom-sound-main { min-width:0; display:contents; }
.sf-custom-sound-name { grid-area:name; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-primary); font-size:14px; line-height:22px; }
.sf-custom-sound-input { grid-area:name; width:100%; box-sizing:border-box; }
.sf-custom-sound-native-input { height:32px; padding:0 10px; border:0.5px solid var(--dsw-alias-border-l4); border-radius:var(--dsw-radius-md); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font:inherit; font-size:14px; line-height:22px; }
.sf-custom-sound-native-input:focus { outline:none; border-color:var(--dsw-alias-state-business-primary); }
.sf-custom-sound-meta { grid-area:meta; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:18px; }
.sf-sound-empty { margin:0; color:var(--dsw-alias-label-tertiary); font-size:12px; line-height:18px; }
.sf-sound-manager .sf-sound-icon-button { width:28px; height:28px; padding:0; color:var(--dsw-alias-label-tertiary); }
.sf-sound-manager .sf-sound-icon-button:hover:not(:disabled) { color:var(--dsw-alias-label-primary); }
.sf-sound-manager .sf-sound-icon-button.is-danger:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover-danger, var(--dsw-alias-interactive-bg-hover)); color:var(--dsw-alias-state-error-primary); }
.sf-sound-action-edit { grid-area:edit; }
.sf-sound-action-play { grid-area:play; }
.sf-sound-action-delete { grid-area:delete; }
.sf-sound-manager-toggle { display:inline-flex; align-items:center; gap:6px; width:fit-content; max-width:100%; margin-left:-4px; padding:2px 4px; border:0; border-radius:var(--dsw-radius-sm); background:transparent; color:var(--dsw-alias-label-tertiary); font:inherit; font-size:13px; line-height:20px; cursor:pointer; text-align:left; }
.sf-sound-manager-toggle:hover { background:var(--dsw-alias-interactive-bg-hover); }
.sf-sound-manager-toggle-label { flex:none; font-weight:500; color:var(--dsw-alias-label-primary); }
.sf-sound-manager-toggle .sf-icon { color:var(--dsw-alias-label-primary); }
.sf-plugin-settings { min-width:0; }
.sf-replace-search-entry [data-sidebar-workspace-header] > div:has(input[type="text"]) button[aria-expanded] > svg,
.sf-replace-search-entry [data-sidebar-workspace-header] + div:not([data-sidebar-list-area]) button > svg { display:none !important; }
.sf-replace-search-entry [data-sidebar-workspace-header] > div:has(input[type="text"]) button[aria-expanded]::before,
.sf-replace-search-entry [data-sidebar-workspace-header] + div:not([data-sidebar-list-area]) button::before { content:''; display:block; flex:none; width:14px; height:14px; background-color:currentColor; -webkit-mask-image:url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAyNCAyNCcgZmlsbD0nbm9uZScgc3Ryb2tlPScjMDAwJyBzdHJva2Utd2lkdGg9JzEuOCcgc3Ryb2tlLWxpbmVjYXA9J3JvdW5kJz48Y2lyY2xlIGN4PScxMC44JyBjeT0nMTAuOCcgcj0nNS45Jy8+PHBhdGggZD0nTTE1LjIgMTUuMiAyMCAyMCcvPjxwYXRoIGQ9J004LjQgOS4yaDQuOE04LjQgMTEuOGgzLjUnIHN0cm9rZS13aWR0aD0nMS41Jy8+PC9zdmc+"); -webkit-mask-position:center; -webkit-mask-size:contain; -webkit-mask-repeat:no-repeat; mask-image:url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAyNCAyNCcgZmlsbD0nbm9uZScgc3Ryb2tlPScjMDAwJyBzdHJva2Utd2lkdGg9JzEuOCcgc3Ryb2tlLWxpbmVjYXA9J3JvdW5kJz48Y2lyY2xlIGN4PScxMC44JyBjeT0nMTAuOCcgcj0nNS45Jy8+PHBhdGggZD0nTTE1LjIgMTUuMiAyMCAyMCcvPjxwYXRoIGQ9J004LjQgOS4yaDQuOE04LjQgMTEuOGgzLjUnIHN0cm9rZS13aWR0aD0nMS41Jy8+PC9zdmc+"); mask-position:center; mask-size:contain; mask-repeat:no-repeat; }
.sf-replace-search-entry [data-sidebar-workspace-header] + div:not([data-sidebar-list-area]) button::before { width:18px; height:18px; }
.sf-sound-controls .sf-sound-trigger { min-width:144px; max-width:200px; justify-content:space-between; gap:12px; }
.sf-sound-trigger-label { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sf-sound-controls .sf-sound-preview { min-width:58px; }
.sf-root button:focus-visible { outline:var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary))); outline-offset:2px; }
@media (max-width: 760px) {
  .sf-root { padding:8px; }
  .sf-dialog { width:100%; height:100%; border-radius:12px; }
  .sf-header { padding:12px 12px 10px; }
  .sf-controls { align-items:stretch; }
  .sf-shortcut-hint { display:none; }
  .sf-status-row { padding:7px 12px 5px; }
  .sf-body { grid-template-columns:minmax(0, 1fr); }
  .sf-list-column { border-right:0; }
  .sf-preview { display:none; }
  .sf-footer { padding:8px 12px; }
  .sf-footer-hints { display:none; }
  .sf-filterbar { align-items:flex-start; }
  .sf-nav { bottom:12px; }
}
@media (max-width: 767px) {
  .sf-sound-row { flex-wrap:wrap; }
  .sf-sound-import { flex-wrap:wrap; }
}
@media (prefers-reduced-motion: reduce) {
  .sf-dialog, .sf-backdrop, .sf-highlight, .sf-spot-corner, .sf-spinner,
  .sf-result, .sf-scope, .sf-close, .sf-clear, .sf-load-more, .sf-action,
  .sf-locate, .sf-sidebar-trigger, .sf-header-trigger, .sf-recent-chip,
  .sf-nav, .sf-date-popover, .sf-date-day {
    animation:none !important; transition:none !important;
  }
  .sf-toast { animation:sf-toast-fade 1000ms ease 3000ms forwards; }
}
`

    function normalizeSearchText(value) {
      return String(value ?? '').normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase()
    }

    function escapeRegExp(value) {
      return String(value).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
    }

    function queryPattern(query) {
      return String(query ?? '').trim().split(/\s+/u).filter(Boolean).map(escapeRegExp).join('\\s+')
    }

    function termsPattern(terms) {
      const list = Array.isArray(terms) ? terms : [terms]
      return list
        .map(term => queryPattern(normalizeSearchText(term)))
        .filter(Boolean)
        .sort((left, right) => right.length - left.length)
        .join('|')
    }

    function phrasePattern(terms) {
      const list = Array.isArray(terms) ? terms : [terms]
      const parts = list.map(term => queryPattern(normalizeSearchText(term))).filter(Boolean)
      return parts.length > 1 ? parts.join('\\s+') : ''
    }

    function normalizeWithMap(value) {
      const source = String(value ?? '')
      let text = ''
      const starts = []
      const ends = []
      for (let index = 0; index < source.length;) {
        const codePoint = source.codePointAt(index)
        const original = String.fromCodePoint(codePoint)
        const normalized = original.normalize('NFKC').toLowerCase()
        text += normalized
        for (let unit = 0; unit < normalized.length; unit += 1) {
          starts.push(index)
          ends.push(index + original.length)
        }
        index += original.length
      }
      return { text, starts, ends }
    }

    function matchRangesForPattern(normalized, pattern, limit) {
      if (pattern === '') return []
      let regex
      try {
        regex = new RegExp(pattern, 'gu')
      } catch {
        return []
      }
      const ranges = []
      let match
      while ((match = regex.exec(normalized.text)) !== null) {
        if (match[0].length === 0) {
          regex.lastIndex += 1
          continue
        }
        const start = normalized.starts[match.index]
        const end = normalized.ends[match.index + match[0].length - 1]
        ranges.push({ start, end })
        if (ranges.length >= limit) break
      }
      return ranges
    }

    function normalizedMatchRanges(value, terms, limit = Infinity) {
      const normalized = normalizeWithMap(value)
      const phrase = phrasePattern(terms)
      return matchRangesForPattern(normalized, phrase !== '' ? phrase : termsPattern(terms), limit)
    }

    function highlightText(text, terms) {
      const source = String(text ?? '')
      const ranges = normalizedMatchRanges(source, terms)
      if (ranges.length === 0) return text
      const parts = []
      let last = 0
      for (const range of ranges) {
        if (range.start > last) parts.push(source.slice(last, range.start))
        parts.push(h('mark', { className: 'sf-mark', key: `sf-mark-${parts.length}` }, source.slice(range.start, range.end)))
        last = range.end
      }
      if (last < source.length) parts.push(source.slice(last))
      return parts.length === 0 ? text : parts
    }

    function currentLocaleId(ctx) {
      try {
        const snapshot = ctx.locale.getLocale?.() ?? ctx.locale.getSnapshot?.()
        return snapshot?.active ?? snapshot?.id ?? navigator.language
      } catch {
        return navigator.language
      }
    }

    function formatTime(time, localeId) {
      if (!Number.isFinite(time) || time <= 0) return ''
      try {
        return new Intl.DateTimeFormat(localeId || undefined, {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        }).format(new Date(time))
      } catch {
        return ''
      }
    }

    function formatShortcutKeys(keys) {
      if (!keys || keys.length === 0) return ''
      return keys.includes('+') ? keys.join(' ') : keys.join(' + ')
    }

    function localDayStart(date) {
      return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
    }

    function parseDateInput(value) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(String(value ?? ''))
      if (match === null) return null
      const year = Number(match[1])
      const month = Number(match[2])
      const day = Number(match[3])
      const date = new Date(year, month - 1, day)
      if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
      return date
    }

    function timeBoundsFor(preset, fromText, toText, now = new Date()) {
      if (preset === 'all') return { from: null, to: null, invalid: false }
      if (preset === 'custom') {
        const fromDate = parseDateInput(fromText)
        const toDate = parseDateInput(toText)
        const from = fromDate === null ? null : localDayStart(fromDate)
        const to = toDate === null ? null
          : new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate() + 1).getTime() - 1
        return { from, to, invalid: from !== null && to !== null && from > to }
      }
      const days = preset === 'today' ? 1 : preset === '7d' ? 7 : preset === '30d' ? 30 : 90
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1))
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - 1
      return { from: localDayStart(start), to: end, invalid: false }
    }

    function dateStringOf(date) {
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    }

    function buildCalendarCells(month) {
      const first = new Date(month.getFullYear(), month.getMonth(), 1)
      const offset = (first.getDay() + 6) % 7
      const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset)
      return Array.from({ length: 42 }, (_, index) =>
        new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
    }

    function formatMonthLabel(date, localeId) {
      try {
        return new Intl.DateTimeFormat(localeId || undefined, { year: 'numeric', month: 'long' }).format(date)
      } catch {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      }
    }

    function formatDateLabel(date, localeId) {
      try {
        return new Intl.DateTimeFormat(localeId || undefined, {
          year: 'numeric', month: 'long', day: 'numeric', weekday: 'short',
        }).format(date)
      } catch {
        return dateStringOf(date)
      }
    }

    function workspaceKey(value) {
      if (typeof value !== 'string') return ''
      const trimmed = value.replace(/[\\/]+$/u, '').replace(/\\/gu, '/')
      return /Win/u.test(navigator.platform) ? trimmed.toLowerCase() : trimmed
    }

    function sameWorkspace(left, right) {
      const key = workspaceKey(left)
      return key !== '' && key === workspaceKey(right)
    }

    function workspaceBasename(value) {
      const parts = String(value ?? '').split(/[\\/]+/u).filter(Boolean)
      return parts[parts.length - 1] ?? String(value ?? '')
    }

    function workspaceListSnapshot(ctx) {
      try {
        const workspaces = typeof ctx?.get === 'function' ? ctx.get('workspaces') : ctx?.workspaces
        return workspaces?.list?.getSnapshot?.() ?? null
      } catch {
        return null
      }
    }

    function archivedSessionIds(ctx) {
      const ids = workspaceListSnapshot(ctx)?.archivedSessionIds
      return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : []
    }

    function isArchivedSession(ctx, sessionId) {
      return archivedSessionIds(ctx).includes(sessionId)
    }

    function buildNavigationEntries(items) {
      const entries = []
      let total = 0
      for (const item of items) {
        if (item.kind === 'session') continue
        const count = Math.max(0, Number(item.matchCount) || 0)
        if (count === 0) continue
        entries.push({ item, start: total, count })
        total += count
      }
      return { entries, total }
    }

    function navigationIsVisible(navigation, currentId) {
      return navigation !== null && navigation.total > 1 && navigation.sessionId === currentId
    }

    function buildVirtualLayout(items, heights) {
      const offsets = new Array(items.length + 1)
      offsets[0] = 0
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index]
        const measured = heights?.get(item.id)
        const fallback = item.kind === 'session' ? VIRTUAL_ROW_SESSION : VIRTUAL_ROW_MESSAGE
        const height = Number.isFinite(measured) && measured > 0 ? measured : fallback
        offsets[index + 1] = offsets[index] + height + VIRTUAL_GAP
      }
      return {
        offsets,
        total: items.length === 0 ? 0 : Math.max(0, offsets[items.length] - VIRTUAL_GAP),
      }
    }

    function virtualRange(offsets, scrollTop, viewportHeight, overscan = VIRTUAL_OVERSCAN) {
      const count = Math.max(0, offsets.length - 1)
      if (count === 0) return { start: 0, end: 0 }
      const top = Math.max(0, scrollTop - overscan)
      const bottom = Math.max(0, scrollTop) + Math.max(0, viewportHeight) + overscan
      let low = 0
      let high = count
      while (low < high) {
        const middle = (low + high) >> 1
        if (offsets[middle + 1] <= top) low = middle + 1
        else high = middle
      }
      const start = low
      low = start
      high = count
      while (low < high) {
        const middle = (low + high) >> 1
        if (offsets[middle] < bottom) low = middle + 1
        else high = middle
      }
      return { start, end: low }
    }

    function mergeResultPages(previous, page) {
      if (previous === null || previous === undefined) return page
      const seen = new Set((previous.items ?? []).map(item => item.id))
      const items = [...(previous.items ?? [])]
      for (const item of page.items ?? []) {
        if (seen.has(item.id)) continue
        seen.add(item.id)
        items.push(item)
      }
      return { ...page, items, tookMs: previous.tookMs }
    }

    function fallbackShortcutKeys(binding) {
      if (!binding) return ''
      const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/u.test(navigator.platform)
      const primary = mac ? 'Cmd' : 'Ctrl'
      return binding.modifiers.includes('alt') ? `${primary} + Alt + F` : `${primary} + Shift + F`
    }

    function readRecent() {
      try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_RECENT) ?? '[]')
        if (!Array.isArray(parsed)) return []
        return parsed.filter(value => typeof value === 'string' && value.trim() !== '').slice(0, 8)
      } catch {
        return []
      }
    }

    function writeRecent(values) {
      try {
        localStorage.setItem(STORAGE_RECENT, JSON.stringify(values.slice(0, 8)))
      } catch {
        // Storage can be disabled; search still works.
      }
    }

    function normalizeContent(value) {
      return {
        tool: value?.tool === true,
        reasoning: value?.reasoning === true,
        files: value?.files === true,
      }
    }

    function readContentSetting() {
      try {
        return normalizeContent(JSON.parse(localStorage.getItem(STORAGE_CONTENT) ?? 'null'))
      } catch {
        return normalizeContent(null)
      }
    }

    function writeContentSetting(value) {
      try {
        localStorage.setItem(STORAGE_CONTENT, JSON.stringify(normalizeContent(value)))
      } catch {
        // The selection still applies for this runtime.
      }
    }

    function contentSelectionIds(value) {
      const selected = ['tool', 'reasoning', 'files'].filter(id => value?.[id] === true)
      return ['messages', ...selected]
    }

    function hasOptionalContent(value) {
      return value?.tool === true || value?.reasoning === true || value?.files === true
    }

    function toggleContentSelection(value, id) {
      if (id === 'messages') return normalizeContent(null)
      if (id !== 'tool' && id !== 'reasoning' && id !== 'files') return value
      return { ...value, [id]: !value[id] }
    }

    function createFinderStore() {
      let state = { open: false, scope: 'global', sessionId: null, nonce: 0 }
      const listeners = new Set()
      const publish = (next) => {
        state = next
        for (const listener of [...listeners]) listener()
      }
      return {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        open(options = {}) {
          publish({
            open: true,
            scope: options.scope === 'session' ? 'session' : 'global',
            sessionId: options.sessionId ?? null,
            nonce: state.nonce + 1,
          })
        },
        close() {
          if (!state.open) return
          publish({ ...state, open: false })
        },
      }
    }

    function createShortcutStore() {
      let state = {
        session: fallbackShortcutKeys(SESSION_DEFAULTS['desktop:windows']),
      }
      const listeners = new Set()
      return {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set(next) {
          if (next.session === state.session) return
          state = next
          for (const listener of [...listeners]) listener()
        },
      }
    }

    function isCustomSoundValue(value) {
      return value === CUSTOM_SOUND
        || (typeof value === 'string' && value.startsWith(CUSTOM_SOUND_PREFIX) && value.length > CUSTOM_SOUND_PREFIX.length)
    }

    function customSoundValue(id) {
      return `${CUSTOM_SOUND_PREFIX}${id}`
    }

    function customSoundId(value) {
      if (typeof value !== 'string' || !value.startsWith(CUSTOM_SOUND_PREFIX)) return null
      return value.slice(CUSTOM_SOUND_PREFIX.length) || null
    }

    function readSoundSetting() {
      try {
        const value = localStorage.getItem(STORAGE_SOUND)
        if (value === 'off' || SOUND_IDS.includes(value) || isCustomSoundValue(value)) return value
      } catch {
        // Storage can be disabled; use the default sound.
      }
      return DEFAULT_SOUND
    }

    function writeSoundSetting(value) {
      try {
        localStorage.setItem(STORAGE_SOUND, value)
      } catch {
        // The selected sound still applies for this runtime.
      }
    }

    function createSoundStore() {
      let state = readSoundSetting()
      const listeners = new Set()
      return {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set(value) {
          if (value !== 'off' && !SOUND_IDS.includes(value) && !isCustomSoundValue(value)) return
          if (value === state) return
          state = value
          writeSoundSetting(value)
          for (const listener of [...listeners]) listener()
        },
      }
    }

    function readSearchEntrySetting() {
      try {
        return localStorage.getItem(STORAGE_SEARCH_ENTRY) === 'replace' ? 'replace' : 'default'
      } catch {
        return 'default'
      }
    }

    function writeSearchEntrySetting(value) {
      try {
        localStorage.setItem(STORAGE_SEARCH_ENTRY, value === 'replace' ? 'replace' : 'default')
      } catch {
        // The selection still applies for this runtime.
      }
    }

    function createSearchEntryStore() {
      let state = readSearchEntrySetting()
      const listeners = new Set()
      return {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set(value) {
          const next = value === 'replace' ? 'replace' : 'default'
          if (next === state) return
          state = next
          writeSearchEntrySetting(next)
          for (const listener of [...listeners]) listener()
        },
      }
    }

    function customSoundError(code) {
      const error = new Error(code)
      error.code = code
      return error
    }

    function customSoundFileIssue(file) {
      if (!file || typeof file !== 'object' || !Number.isFinite(file.size) || file.size <= 0) return 'unsupported'
      if (file.size > MAX_CUSTOM_SOUND_BYTES) return 'too-large'
      const type = typeof file.type === 'string' ? file.type.toLowerCase() : ''
      const name = typeof file.name === 'string' ? file.name : ''
      if (!type.startsWith('audio/') && !CUSTOM_SOUND_EXTENSIONS.test(name)) return 'unsupported'
      return null
    }

    function soundImportErrorKey(error) {
      switch (error?.code) {
        case 'too-large': return 'soundImportTooLarge'
        case 'too-long': return 'soundImportTooLong'
        case 'name': return 'soundNameRequired'
        case 'storage': return 'soundImportStorageFailed'
        case 'unsupported': return 'soundImportUnsupported'
        default: return 'soundImportFailed'
      }
    }

    function openCustomSoundDb() {
      return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
          reject(customSoundError('storage'))
          return
        }
        let request
        try {
          request = indexedDB.open(CUSTOM_SOUND_DB, 1)
        } catch {
          reject(customSoundError('storage'))
          return
        }
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(CUSTOM_SOUND_STORE)) {
            request.result.createObjectStore(CUSTOM_SOUND_STORE)
          }
        }
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(customSoundError('storage'))
        request.onblocked = () => reject(customSoundError('storage'))
      })
    }

    function customSoundTransactionDone(transaction) {
      return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(customSoundError('storage'))
        transaction.onabort = () => reject(customSoundError('storage'))
      })
    }

    async function readCustomSoundRecord(key) {
      const db = await openCustomSoundDb()
      try {
        return await new Promise((resolve, reject) => {
          const transaction = db.transaction(CUSTOM_SOUND_STORE, 'readonly')
          const request = transaction.objectStore(CUSTOM_SOUND_STORE).get(key)
          request.onsuccess = () => resolve(request.result ?? null)
          request.onerror = () => reject(customSoundError('storage'))
        })
      } finally {
        db.close()
      }
    }

    async function writeCustomSoundRecord(key, record) {
      const db = await openCustomSoundDb()
      try {
        const transaction = db.transaction(CUSTOM_SOUND_STORE, 'readwrite')
        transaction.objectStore(CUSTOM_SOUND_STORE).put(record, key)
        await customSoundTransactionDone(transaction)
      } finally {
        db.close()
      }
    }

    async function deleteCustomSoundRecord(key) {
      const db = await openCustomSoundDb()
      try {
        const transaction = db.transaction(CUSTOM_SOUND_STORE, 'readwrite')
        transaction.objectStore(CUSTOM_SOUND_STORE).delete(key)
        await customSoundTransactionDone(transaction)
      } finally {
        db.close()
      }
    }

    function normalizeCustomSoundName(value, fallback = '') {
      const name = String(value ?? '').replace(/\s+/gu, ' ').trim().slice(0, MAX_CUSTOM_SOUND_NAME_LENGTH)
      return name || fallback
    }

    function createCustomSoundId() {
      const uuid = globalThis.crypto?.randomUUID?.()
      return `sound-${uuid ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`}`
    }

    function normalizeCustomSoundItem(record) {
      if (!record || typeof record !== 'object') return null
      const id = typeof record.id === 'string' ? record.id.trim().slice(0, 200) : ''
      if (id === '') return null
      if (!record.blob || typeof record.blob.arrayBuffer !== 'function') return null
      return {
        id,
        blob: record.blob,
        name: normalizeCustomSoundName(record.name, 'custom-audio'),
        size: Number(record.size) || record.blob.size || 0,
        duration: Number(record.duration) || 0,
        type: typeof record.type === 'string' ? record.type : '',
      }
    }

    function normalizeCustomSoundLibrary(record) {
      if (!record || record.version !== CUSTOM_SOUND_LIBRARY_VERSION || !Array.isArray(record.items)) return null
      const sounds = []
      const seen = new Set()
      for (const raw of record.items) {
        const item = normalizeCustomSoundItem(raw)
        if (item === null || seen.has(item.id)) continue
        seen.add(item.id)
        sounds.push(item)
      }
      return sounds
    }

    async function writeCustomSoundLibrary(sounds) {
      await writeCustomSoundRecord(CUSTOM_SOUND_LIBRARY_KEY, {
        version: CUSTOM_SOUND_LIBRARY_VERSION,
        items: sounds,
      })
      try {
        await deleteCustomSoundRecord(CUSTOM_SOUND_KEY)
      } catch {
        // The new library is already saved; the legacy key is harmless if cleanup fails.
      }
    }

    async function readCustomSoundLibrary() {
      const library = normalizeCustomSoundLibrary(await readCustomSoundRecord(CUSTOM_SOUND_LIBRARY_KEY))
      if (library !== null) return library
      const legacyRecord = await readCustomSoundRecord(CUSTOM_SOUND_KEY)
      if (legacyRecord === null) return []
      const legacy = normalizeCustomSoundItem({ ...legacyRecord, id: createCustomSoundId() })
      if (legacy === null) return []
      await writeCustomSoundLibrary([legacy])
      return [legacy]
    }

    function createCustomSoundStore() {
      let state = { status: 'loading', sounds: [] }
      let loadPromise = null
      let revision = 0
      const listeners = new Set()
      const publish = (next) => {
        state = next
        for (const listener of [...listeners]) listener()
      }
      const load = () => {
        if (loadPromise === null) {
          const at = revision
          loadPromise = readCustomSoundLibrary().then(
            sounds => {
              if (revision === at) publish({ status: 'ready', sounds })
            },
            error => {
              console.warn('[session-finder] could not load custom sounds:', error)
              if (revision === at) publish({ status: 'error', sounds: [] })
            },
          )
        }
        return loadPromise
      }
      const commit = async (sounds) => {
        await writeCustomSoundLibrary(sounds)
        revision += 1
        loadPromise = Promise.resolve()
        publish({ status: 'ready', sounds })
      }
      return {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        load,
        async add(record) {
          await load()
          if (state.status === 'error') throw customSoundError('storage')
          const item = normalizeCustomSoundItem({ ...record, id: createCustomSoundId() })
          if (item === null) throw customSoundError('unsupported')
          await commit([...state.sounds, item])
          return item
        },
        async rename(id, name) {
          await load()
          if (state.status === 'error') throw customSoundError('storage')
          const normalized = normalizeCustomSoundName(name)
          if (normalized === '') throw customSoundError('name')
          const index = state.sounds.findIndex(sound => sound.id === id)
          if (index < 0) return null
          if (state.sounds[index].name === normalized) return state.sounds[index]
          const sounds = state.sounds.map((sound, at) => (
            at === index ? { ...sound, name: normalized } : sound
          ))
          await commit(sounds)
          return sounds[index]
        },
        async remove(id) {
          await load()
          if (state.status === 'error') throw customSoundError('storage')
          const sounds = state.sounds.filter(sound => sound.id !== id)
          if (sounds.length === state.sounds.length) return false
          await commit(sounds)
          return true
        },
        async clear() {
          await load()
          if (state.status === 'error') throw customSoundError('storage')
          await commit([])
        },
      }
    }

    async function inspectCustomSoundFile(file) {
      const issue = customSoundFileIssue(file)
      if (issue !== null) throw customSoundError(issue)
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext
      if (typeof AudioContextClass !== 'function') throw customSoundError('unsupported')
      let context
      try {
        context = new AudioContextClass()
      } catch {
        throw customSoundError('unsupported')
      }
      try {
        const buffer = await context.decodeAudioData(await file.arrayBuffer())
        if (!Number.isFinite(buffer.duration) || buffer.duration <= 0) throw customSoundError('unsupported')
        if (buffer.duration > MAX_CUSTOM_SOUND_SECONDS) throw customSoundError('too-long')
        return {
          blob: file,
          name: normalizeCustomSoundName(file.name, 'custom-audio'),
          size: file.size,
          duration: buffer.duration,
          type: typeof file.type === 'string' ? file.type : '',
        }
      } catch (error) {
        if (error?.code) throw error
        throw customSoundError('unsupported')
      } finally {
        try { await context.close?.() } catch {}
      }
    }

    function formatCustomSoundSize(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) return ''
      if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    }

    function tone(context, output, frequency, start, duration, type, level) {
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      oscillator.type = type
      oscillator.frequency.setValueAtTime(frequency, start)
      envelope.gain.setValueAtTime(0.0001, start)
      envelope.gain.linearRampToValueAtTime(level, start + 0.02)
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      oscillator.connect(envelope)
      envelope.connect(output)
      oscillator.start(start)
      oscillator.stop(start + duration + 0.04)
    }

    function createSoundPlayer(customSoundStore) {
      let context = null
      let output = null
      const customBuffers = new Map()
      // Completion sounds and previews may overlap; stop only the playback the user targets.
      const activePlaybacks = new Map()
      const stopVersions = new Map()
      let stopEpoch = 0
      let nextPlaybackId = 1
      let playingSnapshot = []
      const listeners = new Set()
      const notify = () => {
        for (const listener of [...listeners]) listener()
      }
      const refreshPlaying = () => {
        const ids = [...new Set([...activePlaybacks.values()].map(playback => playback.id))]
        if (ids.length === playingSnapshot.length
          && ids.every((id, index) => id === playingSnapshot[index])) return
        playingSnapshot = ids
        notify()
      }
      const stopVersion = id => stopVersions.get(id) ?? 0
      const bumpStopVersion = id => {
        stopVersions.set(id, stopVersion(id) + 1)
      }
      const clearPlayback = (playback, notifyChange = true) => {
        if (activePlaybacks.get(playback.token) !== playback) return
        activePlaybacks.delete(playback.token)
        try { playback.source?.stop?.() } catch {}
        try { playback.gain.gain.setValueAtTime(0, playback.ctx.currentTime) } catch {}
        try { playback.gain.disconnect?.() } catch {}
        if (notifyChange) refreshPlaying()
      }
      const stop = (id) => {
        if (id === undefined) {
          stopEpoch += 1
          for (const playback of [...activePlaybacks.values()]) clearPlayback(playback, false)
        } else {
          bumpStopVersion(id)
          for (const playback of [...activePlaybacks.values()]) {
            if (playback.id === id) clearPlayback(playback, false)
          }
        }
        refreshPlaying()
      }
      const beginPlayback = (ctx, out, id) => {
        const token = nextPlaybackId++
        const gain = ctx.createGain()
        gain.gain.value = 1
        gain.connect(out)
        const playback = { token, id, ctx, gain, source: null }
        activePlaybacks.set(token, playback)
        refreshPlaying()
        return playback
      }
      const presets = {
        chime(ctx, out, start) {
          tone(ctx, out, 880, start, 0.34, 'sine', 0.2)
          tone(ctx, out, 1174.66, start + 0.13, 0.42, 'sine', 0.16)
        },
        bell(ctx, out, start) {
          tone(ctx, out, 523.25, start, 0.65, 'sine', 0.19)
          tone(ctx, out, 783.99, start + 0.04, 0.7, 'sine', 0.11)
          tone(ctx, out, 1046.5, start + 0.08, 0.55, 'sine', 0.07)
        },
        soft(ctx, out, start) {
          tone(ctx, out, 392, start, 0.42, 'sine', 0.15)
          tone(ctx, out, 523.25, start + 0.14, 0.45, 'sine', 0.13)
          tone(ctx, out, 659.25, start + 0.28, 0.55, 'sine', 0.11)
        },
        pulse(ctx, out, start) {
          tone(ctx, out, 660, start, 0.12, 'triangle', 0.17)
          tone(ctx, out, 880, start + 0.15, 0.14, 'triangle', 0.14)
        },
      }
      const ensure = () => {
        if (context !== null) {
          if (context.state === 'suspended') void context.resume().catch(() => {})
          return { ctx: context, out: output }
        }
        const Ctor = window.AudioContext ?? window.webkitAudioContext
        if (typeof Ctor !== 'function') return null
        context = new Ctor()
        output = context.createGain()
        output.gain.value = 0.65
        output.connect(context.destination)
        if (context.state === 'suspended') void context.resume().catch(() => {})
        return { ctx: context, out: output }
      }
      const playNow = (ctx, out, id) => {
        const preset = presets[id]
        if (preset) preset(ctx, out, ctx.currentTime + 0.01)
      }
      const playPreset = (ctx, out, id) => {
        playNow(ctx, out, id)
      }
      const playCustom = async (id) => {
        const audio = ensure()
        if (audio === null) return
        const epoch = stopEpoch
        const version = stopVersion(id)
        const canceled = () => epoch !== stopEpoch || version !== stopVersion(id)
        if (customSoundStore.getSnapshot().status === 'loading') await customSoundStore.load()
        const sounds = customSoundStore.getSnapshot().sounds ?? []
        const soundId = customSoundId(id)
        const record = soundId === null ? sounds[0] : sounds.find(sound => sound.id === soundId)
        if (canceled()) return
        if (!record?.blob) {
          playPreset(audio.ctx, audio.out, DEFAULT_SOUND)
          return
        }
        try {
          let entry = customBuffers.get(record.blob)
          if (entry === undefined) {
            if (customBuffers.size >= 4) {
              const oldest = customBuffers.keys().next().value
              customBuffers.delete(oldest)
            }
            entry = { promise: record.blob.arrayBuffer().then(bytes => audio.ctx.decodeAudioData(bytes)) }
            customBuffers.set(record.blob, entry)
          }
          const buffer = await entry.promise
          if (!buffer || canceled()) return
          if (audio.ctx.state === 'suspended') await audio.ctx.resume().catch(() => {})
          if (canceled()) return
          const playback = beginPlayback(audio.ctx, audio.out, id)
          const source = audio.ctx.createBufferSource()
          source.buffer = buffer
          source.connect(playback.gain)
          playback.source = source
          source.onended = () => { clearPlayback(playback) }
          source.start()
        } catch (error) {
          if (canceled()) return
          customBuffers.delete(record.blob)
          console.warn('[session-finder] could not play custom sound:', error)
          playPreset(audio.ctx, audio.out, DEFAULT_SOUND)
        }
      }
      const play = (id) => {
        if (id === 'off') {
          stop()
          return
        }
        if (isCustomSoundValue(id)) {
          void playCustom(id)
          return
        }
        const audio = ensure()
        if (audio === null) return
        const epoch = stopEpoch
        const version = stopVersion(id)
        const canceled = () => epoch !== stopEpoch || version !== stopVersion(id)
        const start = () => {
          if (canceled()) return
          playPreset(audio.ctx, audio.out, id)
        }
        if (audio.ctx.state === 'suspended') {
          void audio.ctx.resume().then(start).catch(() => {})
          return
        }
        start()
      }
      return {
        unlock() { ensure() },
        play,
        stop,
        getSnapshot: () => playingSnapshot,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    }

    function installCompletionSound(ctx, soundStore, player) {
      let installed = false
      const install = scope => {
        if (installed) return
        const status = scope.uiSession?.sessionStatus
        if (!status) return
        installed = true
        let previous = new Map()
        let initialized = false
        const check = () => {
          const next = status.getSnapshot()
          const ready = status.readingReady.getSnapshot()
          if (!ready || !initialized) {
            previous = new Map(next)
            if (ready) initialized = true
            return
          }
          let shouldPlay = false
          const rows = ctx.sessions?.list?.getSnapshot?.().byId ?? {}
          for (const [sessionId, current] of next) {
            const prior = previous.get(sessionId)
            if (prior === undefined || !current.completionUnread) continue
            const row = rows[sessionId]
            if (row && (row.origin === 'subagent' || row.origin === 'side')) continue
            if (!prior.completionUnread || (prior.running === true && current.running === false)) {
              shouldPlay = true
            }
          }
          previous = new Map(next)
          if (shouldPlay) {
            const sound = soundStore.getSnapshot()
            if (sound !== 'off') player.play(sound)
          }
        }
        scope.effect(() => status.subscribe(check), 'session-finder: completion status')
        scope.effect(() => status.readingReady.subscribe(check), 'session-finder: reading readiness')
        check()
      }
      // Older DSH only resolves the dotted service key; newer releases accept both.
      ctx.inject(['uiSession', 'uiSession:sessionStatus'], install)
      ctx.inject(['uiSession', 'uiSession.sessionStatus'], install)
    }

    function rpcErrorKey(error) {
      switch (error?.code) {
        case 'unavailable': return 'errorUnavailable'
        case 'session-not-found': return 'errorSessionNotFound'
        case 'forbidden': return 'errorForbidden'
        case 'bad-request': return 'errorBadRequest'
        case 'search-failed': return 'errorSearchFailed'
        default: return 'errorNetwork'
      }
    }

    function locateErrorKey(code) {
      switch (code) {
        case 'timeout': return 'locateTimeout'
        case 'session-unavailable': return 'locateSessionUnavailable'
        case 'session-archived': return 'locateSessionArchived'
        case 'session-open': return 'locateSessionOpen'
        case 'view-unavailable': return 'locateViewUnavailable'
        case 'message-not-found': return 'locateMessageNotFound'
        case 'message-hidden': return 'locateMessageHidden'
        default: return 'locateUnknown'
      }
    }

    function originLabel(origin, t) {
      if (origin === 'subagent') return t('originSubagent')
      if (origin === 'side') return t('originSide')
      if (origin === 'rewind') return t('originRewind')
      return ''
    }

    function delay(ms) {
      return new Promise(resolve => setTimeout(resolve, ms))
    }

    async function waitForValue(read, timeout, signal, interval = 50) {
      const start = Date.now()
      for (;;) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
        const value = read()
        if (value) return value
        if (Date.now() - start >= timeout) return null
        await delay(interval)
      }
    }

    function findNodeForSeq(snapshot, seq) {
      if (!snapshot?.nodes) return null
      const nodes = typeof snapshot.nodes.values === 'function' ? snapshot.nodes.values() : []
      const hasToolSeq = (block) => {
        if (block === null || typeof block !== 'object') return false
        if (block.seq === seq) return true
        return Array.isArray(block.subCalls) && block.subCalls.some(hasToolSeq)
      }
      for (const node of nodes) {
        if (node?.data?.seq === seq) return node
        if (node?.data?.finalNode?.seq === seq) return node
        if (hasToolSeq(node?.data?.root)) return node
      }
      return nodes.find(node => node?.anchorSeq === seq) ?? null
    }

    function mainConversationRoot() {
      return document.querySelector('[data-conversation-content][data-conversation-variant="main"]')
    }

    function findChatNodeElements(nodeKey) {
      const root = mainConversationRoot()
      if (!root) return []
      return [...root.querySelectorAll('[data-chat-node-key]')].filter(element =>
        element.getAttribute('data-chat-node-key') === nodeKey)
    }

    function pickChatElement(elements, terms) {
      const needles = (Array.isArray(terms) ? terms : [terms])
        .map(term => normalizeSearchText(term))
        .filter(Boolean)
      if (needles.length > 0) {
        const matches = elements
          .filter((element) => {
            const text = normalizeSearchText(element.textContent ?? '')
            return needles.every(needle => text.includes(needle))
          })
          .sort((left, right) => (left.textContent?.length ?? 0) - (right.textContent?.length ?? 0))
        if (matches.length > 0) return matches[0]
      }
      return elements.find(element => !element.hasAttribute('hidden')) ?? elements[0] ?? null
    }

    function findQueryRanges(element, terms, limit = 200) {
      if (element === null) return []
      const ranges = []
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) {
        const value = node.nodeValue ?? ''
        if (value === '') continue
        for (const found of normalizedMatchRanges(value, terms, limit - ranges.length)) {
          const range = document.createRange()
          try {
            range.setStart(node, found.start)
            range.setEnd(node, found.end)
          } catch {
            continue
          }
          ranges.push(range)
          if (ranges.length >= limit) return ranges
        }
      }
      return ranges
    }

    function findQueryRange(element, terms) {
      const first = findQueryRanges(element, terms, 1)[0]
      if (first) return first
      const pattern = phrasePattern(terms) || termsPattern(terms)
      if (pattern === '' || element === null) return null
      let regex
      try {
        regex = new RegExp(pattern, 'iu')
      } catch {
        return null
      }
      const nodeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      let currentNode
      while ((nodeWalker.nextNode())) {
        currentNode = nodeWalker.currentNode
        const value = currentNode.nodeValue ?? ''
        if (value === '') continue
        const nodeMatch = regex.exec(value)
        if (!nodeMatch || nodeMatch[0].length === 0) continue
        const nodeRange = document.createRange()
        try {
          nodeRange.setStart(currentNode, nodeMatch.index)
          nodeRange.setEnd(currentNode, nodeMatch.index + nodeMatch[0].length)
          return nodeRange
        } catch {
        }
      }
      const whole = document.createRange()
      whole.selectNodeContents(element)
      const text = whole.toString()
      const match = regex.exec(text)
      if (!match || match[0].length === 0) return null
      const start = match.index
      const end = start + match[0].length
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
      let offset = 0
      let startNode = null
      let startOffset = 0
      let endNode = null
      let endOffset = 0
      while (walker.nextNode()) {
        const node = walker.currentNode
        const value = node.nodeValue ?? ''
        const next = offset + value.length
        if (startNode === null && start < next) {
          startNode = node
          startOffset = Math.max(0, start - offset)
        }
        if (startNode !== null && end <= next) {
          endNode = node
          endOffset = Math.max(0, end - offset)
          break
        }
        offset = next
      }
      if (startNode === null || endNode === null) return null
      const range = document.createRange()
      try {
        range.setStart(startNode, startOffset)
        range.setEnd(endNode, endOffset)
        return range
      } catch {
        return null
      }
    }

    function findScrollParent(element) {
      let parent = element?.parentElement ?? null
      while (parent) {
        const style = getComputedStyle(parent)
        if (/(auto|scroll|overlay)/u.test(style.overflowY) && parent.scrollHeight > parent.clientHeight + 1) {
          return parent
        }
        parent = parent.parentElement
      }
      return null
    }

    function clickFirstConversationTab() {
      const tabs = document.querySelectorAll('[data-conversation-tabs] [role="tab"]')
      if (tabs.length > 0) tabs[0].click()
    }

    function findWindowsCaptionProbe() {
      if (typeof document === 'undefined'
        || !document.documentElement.hasAttribute('data-windows-titlebar')) return null
      for (const element of document.body.children) {
        if (element.tagName !== 'SPAN') continue
        const style = element.style
        if (style.position === 'fixed' && style.visibility === 'hidden' && style.pointerEvents === 'none'
          && style.cssText.includes('--dsw-specific-sidebar-fill')) return element
      }
      return null
    }

    function fadedRgba(color, alpha) {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 1
        canvas.height = 1
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (context === null) return null
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
        const data = context.getImageData(0, 0, 1, 1).data
        return `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${alpha})`
      } catch {
        return null
      }
    }

    let windowsCaptionSync = 0

    function nudgeWindowsCaptionColors() {
      document.body.style.setProperty('--dsh-session-finder-caption-sync', String(++windowsCaptionSync))
    }

    function dimWindowsCaption() {
      const probe = findWindowsCaptionProbe()
      if (probe === null) return null
      const original = probe.style.cssText
      const faded = fadedRgba(getComputedStyle(probe).color, 0.32)
      probe.style.backgroundColor = 'rgba(0, 0, 0, 0)'
      if (faded !== null) probe.style.color = faded
      nudgeWindowsCaptionColors()
      return () => {
        if (probe.isConnected) {
          probe.style.cssText = original
          nudgeWindowsCaptionColors()
        }
      }
    }

    async function openSessionForHit(ctx, sessionId, signal) {
      if (isArchivedSession(ctx, sessionId)) return { ok: false, code: 'session-archived' }
      try {
        ctx.uiWorkspace.openSession(sessionId)
        const binding = await waitForValue(() => ctx.sessions.binding(sessionId), 3500, signal)
        if (!binding) return { ok: false, code: 'session-unavailable' }
        const selected = await waitForValue(() => {
          const row = ctx.sessions.list.getSnapshot().byId?.[sessionId]
          return row && (row.retainedBy?.mainView ?? 0) > 0 ? row : null
        }, 3500, signal)
        if (!selected) return { ok: false, code: 'session-unavailable' }
        return { ok: true }
      } catch (error) {
        if (signal?.aborted || error?.name === 'AbortError') return { ok: false, code: 'aborted' }
        console.warn('[session-finder] open session failed:', error)
        return { ok: false, code: 'unknown' }
      }
    }

    async function locateMessage(ctx, hit, terms, signal, occurrenceIndex = 0) {
      if (isArchivedSession(ctx, hit.sessionId)) return { ok: false, code: 'session-archived' }
      try {
        ctx.uiWorkspace.openSession(hit.sessionId)
        const binding = await waitForValue(() => ctx.sessions.binding(hit.sessionId), 3500, signal)
        if (!binding) return { ok: false, code: 'session-unavailable' }
        if (binding.session.getSnapshot().openState === 'cold' && typeof binding.session.open === 'function') {
          void binding.session.open().catch(() => {})
        }
        const opened = await waitForValue(() => {
          const snapshot = binding.session.getSnapshot()
          return snapshot.openState === 'open' || snapshot.openState === 'error' ? snapshot : null
        }, 10000, signal)
        if (!opened || opened.openState === 'error') return { ok: false, code: 'session-open' }

        const conversation = ctx.uiConversation.binding(binding)
        if (!conversation) return { ok: false, code: 'view-unavailable' }
        const chatSource = conversation.target('chat')
        const unsubscribe = chatSource.subscribe(() => {})
        try {
          let node = await waitForValue(() => findNodeForSeq(chatSource.getSnapshot(), hit.seq), 1200, signal)
          let attempts = 0
          while (!node && attempts < 5) {
            signal?.throwIfAborted()
            await binding.session.loadThrough(hit.seq)
            node = await waitForValue(() => findNodeForSeq(chatSource.getSnapshot(), hit.seq), 1800, signal)
            attempts += 1
            if (!node && binding.session.getSnapshot().hasMore === false) break
          }
          if (!node) {
            return {
              ok: false,
              code: chatSource.getSnapshot() ? 'message-not-found' : 'view-unavailable',
            }
          }

          let elements = findChatNodeElements(node.key)
          if (elements.length === 0) {
            clickFirstConversationTab()
            await waitForValue(() => findChatNodeElements(node.key).length > 0 ? true : null, 2000, signal)
            elements = findChatNodeElements(node.key)
          }
          if (elements.length === 0) return { ok: false, code: 'view-unavailable' }
          let element = pickChatElement(elements, terms)
          for (let index = 0; index < 8; index += 1) {
            const hidden = element.closest('[hidden]')
            if (hidden === null) break
            hidden.dispatchEvent(new Event('beforematch'))
            await delay(90)
            signal?.throwIfAborted()
            const refreshed = findChatNodeElements(node.key)
            if (refreshed.length > 0) element = pickChatElement(refreshed, terms)
          }
          if (element.closest('[hidden]') !== null) return { ok: false, code: 'message-hidden' }

          const scroller = element.closest('[data-conversation-scroll]') ?? findScrollParent(element)
          if (!scroller) return { ok: false, code: 'view-unavailable' }
          scroller.dispatchEvent(new Event('wheel', { bubbles: true, cancelable: true }))
          const rangeFor = () => {
            const ranges = findQueryRanges(element, terms)
            if (ranges.length === 0) return findQueryRange(element, terms)
            return ranges[Math.min(Math.max(occurrenceIndex, 0), ranges.length - 1)]
          }
          for (let attempt = 0; attempt < 3; attempt += 1) {
            signal?.throwIfAborted()
            const targetRange = rangeFor()
            const targetRect = targetRange ? targetRange.getBoundingClientRect() : element.getBoundingClientRect()
            const scrollerRect = scroller.getBoundingClientRect()
            const desired = scroller.scrollTop + targetRect.top - scrollerRect.top
              - Math.max(48, scroller.clientHeight * 0.36)
            const next = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, desired))
            if (Math.abs(next - scroller.scrollTop) > 1) {
              scroller.scrollTop = next
              await delay(700)
            } else {
              await delay(60)
            }
            const afterRange = rangeFor()
            const afterRect = afterRange ? afterRange.getBoundingClientRect() : element.getBoundingClientRect()
            const viewRect = scroller.getBoundingClientRect()
            if (!afterRect || (afterRect.bottom > viewRect.top + 8 && afterRect.top < viewRect.bottom - 8)) break
          }
          return { ok: true, nodeKey: node.key }
        } finally {
          unsubscribe()
        }
      } catch (error) {
        if (signal?.aborted || error?.name === 'AbortError') return { ok: false, code: 'aborted' }
        console.warn('[session-finder] locate failed:', error)
        return { ok: false, code: 'unknown' }
      }
    }

    function SearchIcon({ size = 18 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('circle', { cx: 10.8, cy: 10.8, r: 5.9, stroke: 'currentColor', strokeWidth: 1.8 }),
      h('path', { d: 'M15.2 15.2 20 20', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }),
      h('path', { d: 'M8.4 9.2h4.8M8.4 11.8h3.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))
    }

    function CloseIcon({ size = 18 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'm7 7 10 10M17 7 7 17', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }))
    }

    function ClearIcon({ size = 16 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('circle', { cx: 12, cy: 12, r: 8, stroke: 'currentColor', strokeWidth: 1.6 }),
      h('path', { d: 'm9.3 9.3 5.4 5.4m0-5.4-5.4 5.4', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }))
    }

    function ChevronIcon({ size = 16 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'm7 9 5 5 5-5', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function CheckIcon({ size = 16, className = 'sf-icon' }) {
      return h('svg', {
        className, width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'm5.5 12.5 4.2 4.2 8.8-9.2', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function PlayIcon({ size = 14 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'M8 6.5v11l9-5.5-9-5.5Z', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round' }))
    }

    function StopIcon({ size = 14 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('rect', { x: 6.5, y: 6.5, width: 11, height: 11, rx: 1.5, fill: 'currentColor' }))
    }

    function EditIcon({ size = 14 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'm14.8 5.2 4 4M6 18l1.1-4.1L16.4 4.6a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2L10.1 16.9 6 18Z', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function TrashIcon({ size = 14 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'M5 7h14M9 7V5h6v2M7 7l.8 11h8.4L17 7M10 10.5v4M14 10.5v4', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function PlusIcon({ size = 14 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'M12 5v14M5 12h14', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }))
    }

    function ChevronRightIcon({ size = 16 }) {
      return h('svg', {
        className: 'sf-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('path', { d: 'm9 6 6 6-6 6', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function ToastSuccessIcon({ size = 18 }) {
      return h('svg', {
        className: 'sf-icon sf-toast-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('circle', { cx: 12, cy: 12, r: 9, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('path', { d: 'm7.8 12.3 2.7 2.7 5.7-6.1', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function ToastErrorIcon({ size = 18 }) {
      return h('svg', {
        className: 'sf-icon sf-toast-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': 'true', focusable: 'false',
      },
      h('circle', { cx: 12, cy: 12, r: 9, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('path', { d: 'M12 7.2v5.8', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }),
      h('circle', { cx: 12, cy: 16.2, r: 1, fill: 'currentColor' }))
    }

    function SidebarSearchTrigger({ store, searchEntryStore, t, wide }) {
      const entryMode = useSyncExternalStore(searchEntryStore.subscribe, searchEntryStore.getSnapshot)
      if (entryMode === 'replace') return null
      return h('button', {
        type: 'button',
        className: `sf-sidebar-trigger${wide ? '' : ' is-rail'}`,
        onClick: () => store.open({ scope: 'global' }),
        'aria-label': t('globalSearchLabel'),
      },
      h(SearchIcon, { size: 18 }),
      h('span', { className: 'sf-trigger-label' }, t('sidebarLabel')))
    }

    function findReplacedSearchButton(target) {
      if (!(target instanceof Element)) return null
      const wideButton = target.closest(
        '[data-sidebar-workspace-header] > div:has(input[type="text"]) button[aria-expanded]',
      )
      if (wideButton !== null) return wideButton
      return target.closest(
        '[data-sidebar-workspace-header] + div:not([data-sidebar-list-area]) button',
      )
    }

    function SessionSearchTrigger({ store, t, sessionId }) {
      return h('button', {
        type: 'button',
        className: 'sf-header-trigger',
        onClick: () => store.open({ scope: 'session', sessionId }),
        'aria-label': t('sessionShortcut'),
      }, h(SearchIcon, { size: 17 }))
    }

    function CustomSoundManager({ soundStore, customSoundStore, player, selectedValue, t }) {
      const customState = useSyncExternalStore(customSoundStore.subscribe, customSoundStore.getSnapshot)
      const playing = useSyncExternalStore(player.subscribe, player.getSnapshot)
      const playingIds = Array.isArray(playing) ? playing : []
      const [open, setOpen] = useState(false)
      const [editingId, setEditingId] = useState(null)
      const [drafts, setDrafts] = useState({})
      const [busyId, setBusyId] = useState(null)
      const [message, setMessage] = useState(null)
      const sounds = customState.sounds ?? []
      const selectedId = customSoundId(selectedValue)
        ?? (selectedValue === CUSTOM_SOUND ? sounds[0]?.id ?? null : null)
      const playGlyph = primitives?.IconPlayOutlineRegular ?? PlayIcon
      const stopGlyph = primitives?.IconStopFillRegular ?? StopIcon
      const editGlyph = primitives?.IconEditOutlineRegular ?? EditIcon
      const trashGlyph = primitives?.IconTrashOutlineRegular ?? TrashIcon
      const chevronGlyph = open
        ? (primitives?.IconChevronDownOutlineRegular ?? ChevronIcon)
        : (primitives?.IconChevronRightOutlineRegular ?? ChevronRightIcon)

      useEffect(() => {
        setDrafts(previous => {
          const ids = new Set(sounds.map(sound => sound.id))
          const next = {}
          let changed = false
          for (const [id, value] of Object.entries(previous)) {
            if (ids.has(id)) next[id] = value
            else changed = true
          }
          return changed ? next : previous
        })
      }, [sounds])

      const commitName = async (sound) => {
        const hasDraft = Object.prototype.hasOwnProperty.call(drafts, sound.id)
        const draft = hasDraft ? drafts[sound.id] : sound.name
        setEditingId(current => current === sound.id ? null : current)
        if (!hasDraft) return
        const name = normalizeCustomSoundName(draft)
        if (name === '' || name === sound.name) {
          if (name === '') setMessage({ tone: 'error', key: 'soundNameRequired' })
          setDrafts(previous => {
            const next = { ...previous }
            delete next[sound.id]
            return next
          })
          return
        }
        setBusyId(sound.id)
        setMessage(null)
        try {
          await customSoundStore.rename(sound.id, name)
        } catch (error) {
          console.warn('[session-finder] custom sound rename failed:', error)
          setMessage({ tone: 'error', key: soundImportErrorKey(error) })
        } finally {
          setBusyId(null)
          setDrafts(previous => {
            const next = { ...previous }
            delete next[sound.id]
            return next
          })
        }
      }

      const removeSound = async (sound) => {
        if (busyId !== null) return
        if ((player.getSnapshot?.() ?? []).includes(customSoundValue(sound.id))) {
          player.stop?.(customSoundValue(sound.id))
        }
        setBusyId(sound.id)
        setMessage(null)
        try {
          await customSoundStore.remove(sound.id)
          const current = soundStore.getSnapshot()
          if (customSoundId(current) === sound.id || (current === CUSTOM_SOUND && selectedId === sound.id)) {
            soundStore.set(DEFAULT_SOUND)
          }
          setMessage({ tone: 'success', key: 'soundRemoved' })
        } catch (error) {
          console.warn('[session-finder] custom sound removal failed:', error)
          setMessage({ tone: 'error', key: 'soundImportStorageFailed' })
        } finally {
          setBusyId(null)
        }
      }

      const body = h('div', { id: 'sf-sound-manager-body', className: 'sf-sound-manager-body' },
        customState.status === 'loading' && h('p', { className: 'sf-sound-file' }, t('soundLoading')),
        customState.status === 'error' && h('p', {
          className: 'sf-sound-import-status is-error', role: 'alert',
        }, t('soundImportStorageFailed')),
        customState.status === 'ready' && sounds.length === 0 && h('p', {
          className: 'sf-sound-empty',
        }, t('soundManageEmpty')),
        sounds.length > 0 && h('div', { className: 'sf-sound-manager-list' },
          sounds.map((sound, index) => {
            const name = Object.prototype.hasOwnProperty.call(drafts, sound.id) ? drafts[sound.id] : sound.name
            const meta = [
              selectedId === sound.id ? t('soundCurrent') : '',
              `${sound.duration.toFixed(1)}s`,
              formatCustomSoundSize(sound.size),
            ].filter(Boolean).join(' · ')
            const editing = editingId === sound.id
            const previewing = playingIds.includes(customSoundValue(sound.id))
            const inputProps = {
              value: name,
              autoFocus: true,
              maxLength: MAX_CUSTOM_SOUND_NAME_LENGTH,
              placeholder: t('soundNamePlaceholder'),
              'aria-label': `${t('soundNameLabel')} ${index + 1}`,
              disabled: busyId === sound.id,
              onChange: (event) => {
                const next = event.target.value
                setDrafts(previous => ({ ...previous, [sound.id]: next }))
              },
              onBlur: () => { void commitName(sound) },
              onKeyDown: (event) => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                event.currentTarget.blur()
              },
            }
            return h('div', { key: sound.id, className: 'sf-custom-sound-row' },
              h('div', { className: 'sf-custom-sound-main' },
                editing
                  ? primitives?.Input
                    ? h(primitives.Input, { ...inputProps, className: 'sf-custom-sound-input' })
                    : h('input', {
                      ...inputProps,
                      type: 'text',
                      className: 'sf-custom-sound-input sf-custom-sound-native-input',
                    })
                  : h('div', { className: 'sf-custom-sound-name', title: sound.name }, sound.name),
                h('span', { className: 'sf-custom-sound-meta' }, meta)),
              h(primitives.Button, {
                variant: 'ghost',
                size: 'sm',
                className: 'sf-sound-icon-button sf-sound-action-edit',
                title: t('soundEdit'),
                'aria-label': `${t('soundEdit')}: ${sound.name}`,
                disabled: busyId === sound.id || editing,
                icon: h(editGlyph, { size: 14 }),
                onClick: () => {
                  setEditingId(sound.id)
                  setDrafts(previous => ({ ...previous, [sound.id]: sound.name }))
                  setMessage(null)
                },
              }),
              h(primitives.Button, {
                variant: 'ghost',
                size: 'sm',
                className: 'sf-sound-icon-button sf-sound-action-play',
                title: previewing ? t('soundStopPreview') : t('soundPreview'),
                'aria-label': `${previewing ? t('soundStopPreview') : t('soundPreview')}: ${sound.name}`,
                disabled: busyId === sound.id,
                icon: h(previewing ? stopGlyph : playGlyph, { size: 14 }),
                onClick: () => {
                  if (previewing) player.stop?.(customSoundValue(sound.id))
                  else player.play(customSoundValue(sound.id))
                },
              }),
              h(primitives.Button, {
                variant: 'ghost',
                size: 'sm',
                className: 'sf-sound-icon-button sf-sound-action-delete is-danger',
                title: t('soundRemove'),
                'aria-label': `${t('soundRemove')}: ${sound.name}`,
                disabled: busyId === sound.id,
                icon: h(trashGlyph, { size: 14 }),
                onClick: () => { void removeSound(sound) },
              }))
          })),
        message && h('p', {
          className: `sf-sound-import-status is-${message.tone}`,
          role: message.tone === 'error' ? 'alert' : 'status',
        }, t(message.key)))

      return h('div', { className: 'sf-sound-manager' },
        h('button', {
          type: 'button',
          className: 'sf-sound-manager-toggle',
          'aria-expanded': open,
          'aria-controls': 'sf-sound-manager-body',
          onClick: () => { setOpen(value => !value) },
        },
        h('span', { className: 'sf-sound-manager-toggle-label' }, t('soundManageTitle')),
        h('span', { className: 'sf-sound-manage-count' }, t('soundManageCount', { count: sounds.length })),
        h(chevronGlyph, { size: 16 })),
        open && body)
    }

    function SoundSettingsRow({ soundStore, customSoundStore, player, t, allowImport = false }) {
      const value = useSyncExternalStore(soundStore.subscribe, soundStore.getSnapshot)
      const customState = useSyncExternalStore(customSoundStore.subscribe, customSoundStore.getSnapshot)
      const [open, setOpen] = useState(false)
      const [importing, setImporting] = useState(false)
      const [importMessage, setImportMessage] = useState(null)
      const fileInputRef = useRef(null)
      const sounds = customState.sounds ?? []
      const selectedCustomId = customSoundId(value)
      const selectedCustom = selectedCustomId !== null
        ? sounds.find(sound => sound.id === selectedCustomId) ?? null
        : value === CUSTOM_SOUND ? sounds[0] ?? null : null
      const options = [
        { id: 'chime', label: t('soundChime') },
        { id: 'bell', label: t('soundBell') },
        { id: 'soft', label: t('soundSoft') },
        { id: 'pulse', label: t('soundPulse') },
        ...sounds.map(sound => ({ id: customSoundValue(sound.id), label: sound.name })),
        { id: 'off', label: t('soundOff') },
      ]
      const selectedOption = options.find(option => option.id === value)
      const selectedLabel = selectedCustom?.name ?? selectedOption?.label ?? t('soundCustom')
      const plusGlyph = primitives?.IconPlusOutlineRegular ?? PlusIcon

      const select = (id) => {
        soundStore.set(id)
        if (id !== 'off') player.play(id)
        setOpen(false)
      }

      const importCustomSounds = async (event) => {
        const files = Array.from(event.target.files ?? [])
        event.target.value = ''
        if (files.length === 0) return
        setImporting(true)
        setImportMessage(null)
        let imported = 0
        let lastAdded = null
        let firstError = null
        try {
          for (const file of files) {
            try {
              const record = await inspectCustomSoundFile(file)
              const added = await customSoundStore.add(record)
              imported += 1
              lastAdded = added
            } catch (error) {
              if (firstError === null) firstError = error
              console.warn('[session-finder] custom sound import failed:', error)
            }
          }
          if (lastAdded !== null) {
            const nextValue = customSoundValue(lastAdded.id)
            soundStore.set(nextValue)
            player.play(nextValue)
          }
          if (firstError !== null && imported === 0) {
            setImportMessage({ tone: 'error', key: soundImportErrorKey(firstError) })
          } else if (firstError !== null) {
            setImportMessage({
              tone: 'error',
              key: 'soundImportPartial',
              params: { imported, failed: files.length - imported },
            })
          } else {
            setImportMessage({ tone: 'success', key: 'soundImportSuccess' })
          }
        } finally {
          setImporting(false)
        }
      }

      return h('div', { className: 'sf-sound-setting' },
        h('div', { className: 'sf-sound-row' },
          h('div', { className: 'sf-sound-text' },
            h('div', { className: 'sf-sound-title' }, t('soundTitle')),
            h('div', { className: 'sf-sound-desc', id: 'sf-sound-description' }, t('soundDescription'))),
          h('div', { className: 'sf-sound-controls' },
            h(primitives.Menu, {
              open,
              onClose: () => { setOpen(false) },
              items: options,
              selectedId: selectedOption?.id ?? value,
              onSelect: select,
              portal: true,
              autoFocus: true,
              anchor: h(primitives.Button, {
                variant: 'outline',
                size: 'md',
                className: 'sf-sound-trigger',
                'aria-haspopup': 'menu',
                'aria-expanded': open,
                'aria-label': `${t('soundSelectLabel')}: ${selectedLabel}`,
                'aria-describedby': 'sf-sound-description',
                onClick: () => { setOpen(previous => !previous) },
              },
              h('span', { className: 'sf-sound-trigger-label' }, selectedLabel),
              h(ChevronIcon, { size: 16 })),
            }),
            h(primitives.Button, {
              variant: 'outline',
              size: 'md',
              className: 'sf-sound-preview',
              disabled: value === 'off',
              onClick: () => player.play(value),
            }, t('soundPreview')))),
        allowImport && h(React.Fragment, null,
          h('div', { className: 'sf-sound-import' },
            h('div', { className: 'sf-sound-text' },
              h('div', { className: 'sf-sound-title' }, t('soundImportTitle')),
              h('div', { className: 'sf-sound-desc' }, t('soundImportHint')),
              customState.status === 'loading' && h('div', { className: 'sf-sound-file' }, t('soundLoading')),
              customState.status === 'error' && h('div', {
                className: 'sf-sound-import-status is-error', role: 'alert',
              }, t('soundImportStorageFailed')),
              importMessage && h('div', {
                className: `sf-sound-import-status is-${importMessage.tone}`,
                role: importMessage.tone === 'error' ? 'alert' : 'status',
              }, t(importMessage.key, importMessage.params))),
            h('div', { className: 'sf-sound-import-controls' },
              h('input', {
                ref: fileInputRef,
                type: 'file',
                accept: CUSTOM_SOUND_ACCEPT,
                multiple: true,
                style: { display: 'none' },
                onChange: importCustomSounds,
              }),
              h(primitives.Button, {
                variant: 'outline',
                size: 'md',
                className: 'sf-sound-preview',
                disabled: importing || customState.status === 'error',
                icon: h(plusGlyph, { size: 16 }),
                onClick: () => {
                  setImportMessage(null)
                  setOpen(false)
                  fileInputRef.current?.click()
                },
              }, importing ? t('soundImporting') : t('soundImport')))),
          h(CustomSoundManager, {
            soundStore, customSoundStore, player, selectedValue: value, t,
          })))
    }

    function SearchEntrySettingsRow({ searchEntryStore, t }) {
      const mode = useSyncExternalStore(searchEntryStore.subscribe, searchEntryStore.getSnapshot)
      const checked = mode === 'replace'
      const [busy, setBusy] = useState(false)
      const pendingRef = useRef(null)
      const descriptionId = 'sf-search-entry-description'
      useEffect(() => () => {
        if (pendingRef.current !== null) window.clearTimeout(pendingRef.current)
      }, [])
      const onChange = (next) => {
        if (busy) return
        setBusy(true)
        pendingRef.current = window.setTimeout(() => {
          pendingRef.current = null
          searchEntryStore.set(next ? 'replace' : 'default')
          setBusy(false)
        }, 220)
      }
      return h('div', { className: 'sf-sound-row' },
        h('div', { className: 'sf-sound-text' },
          h('div', { className: 'sf-sound-title' }, t('searchEntryTitle')),
          h('div', { className: 'sf-sound-desc', id: descriptionId }, t('searchEntryDescription'))),
        h('div', { className: 'sf-sound-controls' },
          primitives?.Switch
            ? h(primitives.Switch, {
              checked,
              disabled: busy,
              label: t('searchEntryLabel'),
              describedBy: descriptionId,
              onChange,
            })
            : h('input', {
              type: 'checkbox',
              checked,
              disabled: busy,
              'aria-label': t('searchEntryLabel'),
              'aria-describedby': descriptionId,
              onChange: event => onChange(event.target.checked),
            })))
    }

    function SessionFinderPluginSettings({
      subject, soundStore, customSoundStore, player, searchEntryStore, t,
    }) {
      if (subject?.kind !== 'bundle' || subject.pkg?.name !== 'dsh-message-search') return null
      return h('div', { className: 'sf-plugin-settings' },
        h(SoundSettingsRow, {
          soundStore, customSoundStore, player, t, allowImport: true,
        }),
        h(SearchEntrySettingsRow, { searchEntryStore, t }))
    }

    function FinderOverlay({ ctx, store, shortcuts, warm, t, useDocumentPortal }) {
      const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot)
      const shortcutLabels = useSyncExternalStore(shortcuts.subscribe, shortcuts.getSnapshot)
      const sessionList = useSyncExternalStore(
        useCallback(listener => ctx.sessions.list.subscribe(listener), [ctx]),
        useCallback(() => ctx.sessions.list.getSnapshot(), [ctx]),
      )
      const workspaceList = useSyncExternalStore(
        useCallback(listener => {
          try {
            const service = typeof ctx?.get === 'function' ? ctx.get('workspaces') : ctx?.workspaces
            if (typeof service?.list?.subscribe === 'function') return service.list.subscribe(listener)
          } catch {}
          return () => {}
        }, [ctx]),
        useCallback(() => workspaceListSnapshot(ctx), [ctx]),
      )
      const archivedIdsKey = useMemo(() => archivedSessionIds(ctx).join('\u0000'), [ctx, workspaceList])
      const currentId = useMemo(() => {
        for (const row of Object.values(sessionList.byId ?? {})) {
          if ((row.retainedBy?.mainView ?? 0) > 0) return row.id
        }
        return null
      }, [sessionList])

      const [query, setQuery] = useState('')
      const [scope, setScope] = useState('global')
      const [roleFilter, setRoleFilter] = useState('all')
      const [loadingMore, setLoadingMore] = useState(false)
      const [moreError, setMoreError] = useState(null)
      const [searchRevision, setSearchRevision] = useState(0)
      const [status, setStatus] = useState('idle')
      const [results, setResults] = useState(null)
      const [error, setError] = useState(null)
      const [activeIndex, setActiveIndex] = useState(0)
      const [recent, setRecent] = useState([])
      const [locating, setLocating] = useState(false)
      const [locateError, setLocateError] = useState(null)
      const [highlight, setHighlight] = useState(null)
      const [rects, setRects] = useState([])
      const [previewRects, setPreviewRects] = useState([])
      const [previewState, setPreviewState] = useState({ itemId: null, status: 'idle', data: null })
      const [listViewport, setListViewport] = useState({ scrollTop: 0, height: VIRTUAL_VIEWPORT_FALLBACK })
      const [rowMetricsVersion, setRowMetricsVersion] = useState(0)
      const [toast, setToast] = useState(null)
      const [displayed, setDisplayed] = useState(false)
      const [timePreset, setTimePreset] = useState('all')
      const [customFrom, setCustomFrom] = useState('')
      const [customTo, setCustomTo] = useState('')
      const [workspace, setWorkspace] = useState(null)
      const [workspaces, setWorkspaces] = useState([])
      const [content, setContent] = useState(() => readContentSetting())
      const [openMenu, setOpenMenu] = useState(null)
      const [workspaceSearch, setWorkspaceSearch] = useState('')
      const [navigation, setNavigation] = useState(null)
      const [datePickerOpen, setDatePickerOpen] = useState(false)
      const [calendarMonth, setCalendarMonth] = useState(() => {
        const now = new Date()
        return new Date(now.getFullYear(), now.getMonth(), 1)
      })
      const [draftFrom, setDraftFrom] = useState(null)
      const [draftTo, setDraftTo] = useState(null)

      const dialogRef = useRef(null)
      const listRef = useRef(null)
      const inputRef = useRef(null)
      const previewRef = useRef(null)
      const previousFocusRef = useRef(null)
      const closeTimerRef = useRef(null)
      const searchAbortRef = useRef(null)
      const locateAbortRef = useRef(null)
      const dialogLocateRef = useRef(null)
      const recentRef = useRef([])
      const navigationStepRef = useRef(null)
      const closeNavigationRef = useRef(null)
      const dateTriggerRef = useRef(null)
      const datePopoverRef = useRef(null)
      const loadMoreRef = useRef(null)
      const rowHeightsRef = useRef(new Map())
      const previewCacheRef = useRef(new Map())
      const previewAbortRef = useRef(null)
      const DocumentPortal = typeof useDocumentPortal === 'function' ? useDocumentPortal() : null
      const localeId = currentLocaleId(ctx)
      const markdownLabels = useMemo(() => ({
        code: { copyLabel: t('copyCode'), copiedLabel: t('copiedCode') },
        footnotes: t('footnotes'),
      }), [localeId])
      const weekdayLabels = useMemo(() => Array.from({ length: 7 }, (_, index) => {
        try {
          return new Intl.DateTimeFormat(localeId, { weekday: 'narrow' })
            .format(new Date(2024, 0, 1 + index))
        } catch {
          return ['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]
        }
      }), [localeId])
      const scopeIsSession = scope === 'session'
      const currentSessionBlank = scopeIsSession && currentId !== null
        && sessionList.byId?.[currentId]?.blank === true
      const currentWorkspaceCwd = currentId === null ? null : sessionList.byId?.[currentId]?.cwd ?? null
      const timeBounds = useMemo(
        () => timeBoundsFor(timePreset, customFrom, customTo),
        [timePreset, customFrom, customTo],
      )
      const timeFrom = timeBounds.invalid ? null : timeBounds.from
      const timeTo = timeBounds.invalid ? null : timeBounds.to
      const navigationVisible = navigationIsVisible(navigation, currentId)
      const visibleHighlight = highlight !== null && highlight.sessionId === currentId ? highlight : null
      const highlightTerms = useMemo(() => {
        const fromResults = Array.isArray(results?.terms)
          ? results.terms.filter(term => typeof term === 'string' && term.trim() !== '')
          : []
        if (fromResults.length > 0) return fromResults
        if (typeof results?.plainQuery === 'string' && results.plainQuery.trim() !== '') {
          return [results.plainQuery]
        }
        return query.trim() === '' ? [] : [query.trim()]
      }, [results, query])
      const allItems = results?.items ?? []
      const rowLayout = useMemo(
        () => buildVirtualLayout(allItems, rowHeightsRef.current),
        [allItems, rowMetricsVersion],
      )
      const virtualWindow = useMemo(
        () => virtualRange(rowLayout.offsets, listViewport.scrollTop, listViewport.height),
        [rowLayout, listViewport.scrollTop, listViewport.height],
      )

      useEffect(() => {
        const values = readRecent()
        recentRef.current = values
        setRecent(values)
      }, [])

      useEffect(() => {
        if (snapshot.open) {
          setDisplayed(true)
          if (closeTimerRef.current !== null) {
            window.clearTimeout(closeTimerRef.current)
            closeTimerRef.current = null
          }
          return undefined
        }
        if (!displayed) return undefined
        closeTimerRef.current = window.setTimeout(() => {
          closeTimerRef.current = null
          setDisplayed(false)
        }, 140)
        return () => {
          if (closeTimerRef.current !== null) {
            window.clearTimeout(closeTimerRef.current)
            closeTimerRef.current = null
          }
        }
      }, [snapshot.open, displayed])

      useEffect(() => () => {
        if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
      }, [])

      useEffect(() => {
        if (!snapshot.open) return undefined
        warm()
        setScope(snapshot.scope === 'session' && snapshot.sessionId ? 'session' : 'global')
        setRoleFilter('all')
        setTimePreset('all')
        setCustomFrom('')
        setCustomTo('')
        setWorkspace(null)
        setContent(readContentSetting())
        setOpenMenu(null)
        setWorkspaceSearch('')
        setNavigation(null)
        setDatePickerOpen(false)
        setDraftFrom(null)
        setDraftTo(null)
        setHighlight(null)
        setRects([])
        setLoadingMore(false)
        setMoreError(null)
        rowHeightsRef.current.clear()
        setRowMetricsVersion(version => version + 1)
        previewCacheRef.current.clear()
        previewAbortRef.current?.abort()
        previewAbortRef.current = null
        setPreviewState({ itemId: null, status: 'idle', data: null })
        setListViewport({ scrollTop: 0, height: VIRTUAL_VIEWPORT_FALLBACK })
        setActiveIndex(0)
        setLocateError(null)
        locateAbortRef.current?.abort()
        dialogLocateRef.current = null
        setLocating(false)
        previousFocusRef.current = document.activeElement
        const timer = window.setTimeout(() => {
          inputRef.current?.focus()
          inputRef.current?.select?.()
        }, 0)
        return () => {
          window.clearTimeout(timer)
          const previous = previousFocusRef.current
          if (previous?.isConnected && typeof previous.focus === 'function') {
            try { previous.focus({ preventScroll: true }) } catch { /* element is gone */ }
          }
        }
      }, [snapshot.open, snapshot.nonce])

      useEffect(() => {
        if (!snapshot.open) return undefined
        const controller = new AbortController()
        try {
          void ctx.connection.rpc.call(CHANNEL, 'workspaces', {}, controller.signal).then(
            (response) => {
              if (controller.signal.aborted) return
              if (response.ok && Array.isArray(response.value?.workspaces)) {
                setWorkspaces(response.value.workspaces)
              }
            },
            () => {},
          )
        } catch {
          // The workspace picker still offers all and current workspace without the list.
        }
        return () => { controller.abort() }
      }, [snapshot.open, snapshot.nonce, ctx])

      const dialogVisible = snapshot.open || displayed

      useLayoutEffect(() => {
        if (!dialogVisible) return undefined
        const restore = dimWindowsCaption()
        return () => { restore?.() }
      }, [dialogVisible])

      useEffect(() => {
        if (!snapshot.open) return
        const list = listRef.current
        if (list === null) return
        list.scrollTop = 0
        setListViewport({
          scrollTop: 0,
          height: list.clientHeight || VIRTUAL_VIEWPORT_FALLBACK,
        })
      }, [query, scope, roleFilter, snapshot.open, snapshot.nonce])

      useEffect(() => {
        if (!snapshot.open) {
          // Don't abort locateAbortRef when the dialog closes: navigation can still
          // locate a hit in another session, and the currentId change re-runs this effect.
          searchAbortRef.current?.abort()
          return undefined
        }
        if (scopeIsSession && (!currentId || currentSessionBlank)) {
          searchAbortRef.current?.abort()
          setStatus('idle')
          setResults(null)
          setError(null)
          setActiveIndex(0)
          setLocateError(null)
          return undefined
        }
        const cleaned = query.replace(/\s+/gu, ' ').trim()
        if (cleaned === '') {
          searchAbortRef.current?.abort()
          setStatus('idle')
          setResults(null)
          setError(null)
          setActiveIndex(0)
          setLocateError(null)
          return undefined
        }
        if (cleaned.length > 200) {
          searchAbortRef.current?.abort()
          setStatus('error')
          setError({ code: 'too-long' })
          setResults(null)
          setLocateError(null)
          return undefined
        }
        if (timeBounds.invalid) {
          searchAbortRef.current?.abort()
          setStatus('error')
          setError({ code: 'time-range' })
          setResults(null)
          setActiveIndex(0)
          setLocateError(null)
          return undefined
        }
        searchAbortRef.current?.abort()
        setStatus('loading')
        setResults(null)
        setError(null)
        setActiveIndex(0)
        setLocateError(null)
        setLoadingMore(false)
        const timer = window.setTimeout(() => {
          void runSearch(cleaned)
        }, 220)
        return () => { window.clearTimeout(timer) }
      }, [
        snapshot.open, query, scope, currentId, currentSessionBlank, roleFilter, searchRevision,
        timeFrom, timeTo, timeBounds.invalid, workspace, content.tool, content.reasoning, content.files,
        archivedIdsKey,
      ])

      useEffect(() => {
        if (snapshot.open) return undefined
        const controller = dialogLocateRef.current
        if (controller !== null) {
          dialogLocateRef.current = null
          controller.abort()
          setLocating(false)
        }
        return undefined
      }, [snapshot.open])

      useEffect(() => {
        if (!snapshot.open || status !== 'success' || results === null || allItems.length === 0) return
        const list = listRef.current
        if (list === null) return
        const index = Math.max(0, Math.min(activeIndex, allItems.length - 1))
        const top = rowLayout.offsets[index]
        const next = rowLayout.offsets[index + 1]
        if (!Number.isFinite(top) || !Number.isFinite(next)) return
        const bottom = next - VIRTUAL_GAP
        const viewTop = list.scrollTop
        const viewHeight = list.clientHeight || listViewport.height
        const viewBottom = viewTop + viewHeight
        let nextTop = null
        if (top < viewTop) nextTop = Math.max(0, top - 8)
        else if (bottom > viewBottom) nextTop = Math.max(0, bottom - viewHeight + 8)
        if (nextTop === null || Math.abs(nextTop - viewTop) <= 0.5) return
        list.scrollTop = nextTop
        setListViewport(previous => (
          previous.scrollTop === nextTop && previous.height === viewHeight
            ? previous
            : { scrollTop: nextTop, height: viewHeight }
        ))
      }, [activeIndex, status, snapshot.open, rowLayout, allItems.length, results, listViewport.height])

      useEffect(() => {
        if (!snapshot.open || status !== 'success') return undefined
        const list = listRef.current
        if (list === null) return undefined
        const sync = () => {
          const scrollTop = list.scrollTop
          const height = list.clientHeight || VIRTUAL_VIEWPORT_FALLBACK
          setListViewport(previous => (
            previous.scrollTop === scrollTop && previous.height === height
              ? previous
              : { scrollTop, height }
          ))
        }
        sync()
        if (typeof ResizeObserver === 'function') {
          const observer = new ResizeObserver(sync)
          observer.observe(list)
          return () => observer.disconnect()
        }
        window.addEventListener('resize', sync)
        return () => window.removeEventListener('resize', sync)
      }, [snapshot.open, status, results !== null])

      useLayoutEffect(() => {
        if (!snapshot.open || status !== 'success') return
        const list = listRef.current
        if (list === null) return
        let changed = false
        for (const row of list.querySelectorAll('[data-sf-row]')) {
          const id = row.getAttribute('data-sf-row')
          const height = row.getBoundingClientRect().height
          if (!id || !(height > 0)) continue
          const previous = rowHeightsRef.current.get(id)
          if (previous !== undefined && Math.abs(previous - height) <= 0.5) continue
          rowHeightsRef.current.set(id, height)
          changed = true
        }
        if (changed) setRowMetricsVersion(version => version + 1)
      })

      useEffect(() => {
        if (!highlight) {
          setRects([])
          return undefined
        }
        let cancelled = false
        let frame = 0
        let observed = null
        let observer = null
        const update = () => {
          if (cancelled) return
          if (highlight.sessionId !== currentId) {
            setRects([])
            return
          }
          const elements = findChatNodeElements(highlight.nodeKey)
          const element = pickChatElement(elements, highlight.terms)
          if (!element) {
            setRects([])
            return
          }
          if (observer !== null && observed !== element) {
            observer.disconnect()
            observer.observe(element)
            const scroller = element.closest('[data-conversation-scroll]')
            if (scroller) observer.observe(scroller)
            observed = element
          }
          const ranges = findQueryRanges(element, highlight.terms)
          const occurrenceIndex = Math.max(0, Number(highlight.occurrenceIndex) || 0)
          const range = ranges.length === 0
            ? findQueryRange(element, highlight.terms)
            : ranges[Math.min(occurrenceIndex, ranges.length - 1)]
          const fallback = !range
          const boxes = range ? [...range.getClientRects()] : [element.getBoundingClientRect()]
          const visible = boxes.filter(rect => rect.width > 0 && rect.height > 0).map(rect => ({
            left: rect.left - 4, top: rect.top - 3, width: rect.width + 8, height: rect.height + 6,
            fallback,
          }))
          if (fallback && visible.length === 1
            && visible[0].height > Math.min(320, window.innerHeight * 0.3)) {
            setRects([])
            return
          }
          setRects(visible)
        }
        const schedule = () => {
          cancelAnimationFrame(frame)
          frame = requestAnimationFrame(update)
        }
        if (typeof ResizeObserver !== 'undefined') observer = new ResizeObserver(schedule)
        update()
        window.addEventListener('scroll', schedule, true)
        window.addEventListener('resize', schedule, true)
        const timer = window.setTimeout(() => {
          if (!cancelled) setHighlight(null)
        }, 4600)
        return () => {
          cancelled = true
          if (timer !== null) window.clearTimeout(timer)
          cancelAnimationFrame(frame)
          observer?.disconnect()
          window.removeEventListener('scroll', schedule, true)
          window.removeEventListener('resize', schedule, true)
        }
      }, [highlight, currentId])

      useEffect(() => {
        if (!toast) return undefined
        const timer = window.setTimeout(() => setToast(null), 4000)
        return () => { window.clearTimeout(timer) }
      }, [toast])

      async function runSearch(cleaned, options = {}) {
        const { offset = 0, append = false } = options
        if (scope === 'session' && !currentId) {
          setStatus('idle')
          setResults(null)
          setError(null)
          return
        }
        searchAbortRef.current?.abort()
        const controller = new AbortController()
        searchAbortRef.current = controller
        if (append) {
          setMoreError(null)
        } else {
          setStatus('loading')
          setError(null)
          setResults(null)
          setLocateError(null)
          setMoreError(null)
          rowHeightsRef.current.clear()
          setRowMetricsVersion(version => version + 1)
          previewCacheRef.current.clear()
          previewAbortRef.current?.abort()
          previewAbortRef.current = null
          setPreviewState({ itemId: null, status: 'idle', data: null })
          setListViewport(previous => (
            previous.scrollTop === 0 ? previous : { ...previous, scrollTop: 0 }
          ))
          if (listRef.current !== null) listRef.current.scrollTop = 0
        }
        try {
          const response = await ctx.connection.rpc.call(CHANNEL, 'search', {
            query: cleaned,
            scope,
            sessionId: scope === 'session' ? currentId : null,
            limit: PAGE_LIMIT,
            offset,
            role: roleFilter,
            timeFrom,
            timeTo,
            workspace,
            content,
            excludeSessionIds: archivedSessionIds(ctx),
          }, controller.signal)
          if (controller.signal.aborted) return
          if (!response.ok) {
            if (append) {
              setMoreError(response.error)
              return
            }
            setStatus('error')
            setError(response.error)
            setResults(null)
            return
          }
          const page = response.value
          if (Array.isArray(page?.workspaces)) setWorkspaces(page.workspaces)
          if (append) {
            setResults(previous => mergeResultPages(previous, page))
          } else {
            setResults(page)
            setActiveIndex(index => Math.min(index, Math.max(0, page.items.length - 1)))
            const nextRecent = [cleaned, ...recentRef.current.filter(value => value !== cleaned)].slice(0, 8)
            recentRef.current = nextRecent
            setRecent(nextRecent)
            writeRecent(nextRecent)
          }
          setStatus('success')
        } catch (caught) {
          if (controller.signal.aborted || caught?.name === 'AbortError') return
          const failure = { code: 'network', message: caught instanceof Error ? caught.message : String(caught) }
          if (append) {
            setMoreError(failure)
            return
          }
          setStatus('error')
          setError(failure)
          setResults(null)
        }
      }

      function loadMore() {
        if (loadingMore || status !== 'success' || results === null
          || !results.hasMore) return
        const cleaned = query.replace(/\s+/gu, ' ').trim()
        if (cleaned === '') return
        setLoadingMore(true)
        setMoreError(null)
        const offset = Number.isSafeInteger(results.nextOffset) ? results.nextOffset : results.items.length
        void runSearch(cleaned, { offset, append: true }).finally(() => setLoadingMore(false))
      }

      loadMoreRef.current = loadMore

      useEffect(() => {
        if (!snapshot.open || status !== 'success' || results === null
          || !results.hasMore || loadingMore || moreError) return
        const list = listRef.current
        if (list === null) return
        const remaining = list.scrollHeight - list.scrollTop - list.clientHeight
        if (remaining <= PREFETCH_LEAD * VIRTUAL_ROW_MESSAGE + 120) loadMoreRef.current?.()
      }, [snapshot.open, status, results, loadingMore, moreError, rowLayout, listViewport])

      async function handleLocate(item) {
        if (!item || locating) return
        locateAbortRef.current?.abort()
        const controller = new AbortController()
        locateAbortRef.current = controller
        dialogLocateRef.current = controller
        setLocating(true)
        setLocateError(null)
        const terms = highlightTerms
        const outcome = item.kind === 'session'
          ? await openSessionForHit(ctx, item.sessionId, controller.signal)
          : await locateMessage(ctx, item, terms, controller.signal, 0)
        if (dialogLocateRef.current === controller) dialogLocateRef.current = null
        if (controller.signal.aborted) return
        setLocating(false)
        if (!outcome.ok) {
          setLocateError(outcome.code)
          return
        }
        if (item.kind === 'session') {
          setToast({ text: t('openedSession') })
          store.close()
          return
        }
        const nav = buildNavigationEntries(results?.items ?? [])
        const entry = nav.entries.find(candidate => candidate.item.id === item.id)
        if (nav.total <= 1 || entry === undefined) {
          setNavigation(null)
        } else {
          setNavigation({
            ...nav,
            index: entry === undefined ? 0 : entry.start,
            nodeKey: outcome.nodeKey,
            sessionId: item.sessionId,
            seq: item.seq,
            terms: [...terms],
          })
        }
        setHighlight({
          sessionId: item.sessionId,
          seq: item.seq,
          nodeKey: outcome.nodeKey,
          terms: [...terms],
          occurrenceIndex: 0,
        })
        setToast({ text: t('located') })
        store.close()
      }

      function closeNavigation() {
        locateAbortRef.current?.abort()
        dialogLocateRef.current = null
        setLocating(false)
        setNavigation(null)
        setHighlight(null)
        setRects([])
      }

      async function stepNavigation(direction) {
        if (navigation === null || locating || navigation.sessionId !== currentId) return
        const total = navigation.total
        if (total <= 0) return
        const nextIndex = (navigation.index + direction + total) % total
        const entry = navigation.entries.find(candidate =>
          nextIndex >= candidate.start && nextIndex < candidate.start + candidate.count)
        if (entry === undefined) return
        const occurrenceIndex = nextIndex - entry.start
        const item = entry.item
        if (item.sessionId === navigation.sessionId && item.seq === navigation.seq && navigation.nodeKey) {
          setNavigation({ ...navigation, index: nextIndex })
          setHighlight({
            sessionId: item.sessionId,
            seq: item.seq,
            nodeKey: navigation.nodeKey,
            terms: navigation.terms,
            occurrenceIndex,
          })
          return
        }
        locateAbortRef.current?.abort()
        const controller = new AbortController()
        locateAbortRef.current = controller
        dialogLocateRef.current = null
        setLocating(true)
        setLocateError(null)
        const outcome = await locateMessage(ctx, item, navigation.terms, controller.signal, occurrenceIndex)
        if (controller.signal.aborted) return
        setLocating(false)
        if (!outcome.ok) {
          setToast({ text: t('locateError', { reason: t(locateErrorKey(outcome.code)) }), tone: 'error' })
          return
        }
        setNavigation({
          ...navigation,
          index: nextIndex,
          nodeKey: outcome.nodeKey,
          sessionId: item.sessionId,
          seq: item.seq,
        })
        setHighlight({
          sessionId: item.sessionId,
          seq: item.seq,
          nodeKey: outcome.nodeKey,
          terms: navigation.terms,
          occurrenceIndex,
        })
      }

      navigationStepRef.current = (direction) => { void stepNavigation(direction) }
      closeNavigationRef.current = closeNavigation

      useEffect(() => {
        if (!navigationVisible) return undefined
        const onKeyDown = (event) => {
          if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
          if (document.querySelector('[aria-modal="true"]') !== null) return
          if (event.key === 'F3') {
            event.preventDefault()
            navigationStepRef.current?.(event.shiftKey ? -1 : 1)
            return
          }
          if (event.key === 'Escape') {
            event.preventDefault()
            closeNavigationRef.current?.()
          }
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => window.removeEventListener('keydown', onKeyDown, true)
      }, [navigationVisible])

      useEffect(() => {
        setActiveIndex(index => Math.min(index, Math.max(0, allItems.length - 1)))
      }, [allItems.length])

      const selectedItem = allItems[activeIndex] ?? null
      const highlightKey = highlightTerms.join('\u0000')
      const selectedPreview = selectedItem !== null
        && previewState.itemId === selectedItem.id
        && previewState.status === 'ready'
        ? previewState.data
        : null
      const selectedPreviewRender = selectedPreview?.render ?? selectedItem?.render
      const selectedPreviewMarkdown = selectedPreview?.render === 'markdown'
        ? selectedPreview.markdown
        : null

      useEffect(() => {
        previewAbortRef.current?.abort()
        previewAbortRef.current = null
        if (!snapshot.open || status !== 'success' || selectedItem === null || selectedItem.kind === 'session') {
          setPreviewState(previous => (
            previous.itemId === null && previous.status === 'idle' && previous.data === null
              ? previous
              : { itemId: null, status: 'idle', data: null }
          ))
          return undefined
        }
        const key = `${selectedItem.id}\u0000${highlightKey}`
        const cached = previewCacheRef.current.get(key)
        if (cached !== undefined) {
          setPreviewState(previous => (
            previous.itemId === selectedItem.id && previous.status === 'ready' && previous.data === cached
              ? previous
              : { itemId: selectedItem.id, status: 'ready', data: cached }
          ))
          return undefined
        }
        const cleaned = query.replace(/\s+/gu, ' ').trim()
        if (cleaned === '') {
          setPreviewState({ itemId: null, status: 'idle', data: null })
          return undefined
        }
        setPreviewState({ itemId: selectedItem.id, status: 'loading', data: null })
        const controller = new AbortController()
        previewAbortRef.current = controller
        void ctx.connection.rpc.call(CHANNEL, 'preview', {
          sessionId: selectedItem.sessionId,
          seq: selectedItem.seq,
          docKind: selectedItem.docKind ?? 'message',
          query: cleaned,
        }, controller.signal).then(
          (response) => {
            if (controller.signal.aborted) return
            if (!response.ok) {
              setPreviewState({ itemId: selectedItem.id, status: 'error', data: null })
              return
            }
            previewCacheRef.current.set(key, response.value)
            if (previewCacheRef.current.size > 80) {
              const oldest = previewCacheRef.current.keys().next().value
              previewCacheRef.current.delete(oldest)
            }
            setPreviewState({ itemId: selectedItem.id, status: 'ready', data: response.value })
          },
          () => {
            if (!controller.signal.aborted) {
              setPreviewState({ itemId: selectedItem.id, status: 'error', data: null })
            }
          },
        )
        return () => {
          controller.abort()
          if (previewAbortRef.current === controller) previewAbortRef.current = null
        }
      }, [
        snapshot.open, status, selectedItem?.id, selectedItem?.sessionId, selectedItem?.seq,
        selectedItem?.docKind, highlightKey, query, ctx,
      ])

      useLayoutEffect(() => {
        const wrapper = previewRef.current
        if (!wrapper || !selectedItem || selectedItem.kind === 'session'
          || selectedPreviewRender !== 'markdown'
          || !primitives?.MarkdownText || !selectedPreviewMarkdown || highlightTerms.length === 0) {
          setPreviewRects([])
          return undefined
        }
        let cancelled = false
        let frame = 0
        let observer = null
        const update = () => {
          if (cancelled || !previewRef.current) return
          const root = previewRef.current.firstElementChild
          if (!root) {
            setPreviewRects([])
            return
          }
          const base = previewRef.current.getBoundingClientRect()
          const pattern = termsPattern(highlightTerms)
          if (pattern === '') {
            setPreviewRects([])
            return
          }
          const found = []
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
          let node
          while ((node = walker.nextNode()) && found.length < 80) {
            const value = node.nodeValue ?? ''
            if (value === '') continue
            const parent = node.parentElement
            if (!parent || parent.closest('button, script, style, [aria-hidden="true"]')) continue
            for (const rangeInfo of normalizedMatchRanges(value, highlightTerms, 80 - found.length)) {
              const range = document.createRange()
              try {
                range.setStart(node, rangeInfo.start)
                range.setEnd(node, rangeInfo.end)
              } catch {
                continue
              }
              for (const rect of range.getClientRects()) {
                if (rect.width <= 0 || rect.height <= 0) continue
                found.push({
                  left: rect.left - base.left - 2,
                  top: rect.top - base.top - 2,
                  width: rect.width + 4,
                  height: rect.height + 4,
                })
                if (found.length >= 80) break
              }
            }
          }
          setPreviewRects(found)
        }
        const schedule = () => {
          cancelAnimationFrame(frame)
          frame = requestAnimationFrame(update)
        }
        update()
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(schedule)
          observer.observe(wrapper)
          if (wrapper.firstElementChild) observer.observe(wrapper.firstElementChild)
        }
        window.addEventListener('resize', schedule)
        return () => {
          cancelled = true
          cancelAnimationFrame(frame)
          observer?.disconnect()
          window.removeEventListener('resize', schedule)
        }
      }, [selectedItem?.id, selectedItem?.kind, selectedPreviewRender, selectedPreviewMarkdown, highlightTerms, localeId, primitives])

      const sessionKeys = shortcutLabels.session
      const currentKeys = scopeIsSession ? sessionKeys : ''
      const closing = displayed && !snapshot.open

      function resetPaging() {
        setActiveIndex(0)
        setLocateError(null)
        setSearchRevision(value => value + 1)
      }

      function switchScope(next) {
        setScope(next === 'session' ? 'session' : 'global')
        resetPaging()
      }

      function switchRole(next) {
        setRoleFilter(next)
        resetPaging()
      }

      function switchTimePreset(next) {
        setTimePreset(next)
        if (next !== 'custom') setDatePickerOpen(false)
        resetPaging()
      }

      function clearCustomRange() {
        setCustomFrom('')
        setCustomTo('')
        setTimePreset('all')
        setDatePickerOpen(false)
        setDraftFrom(null)
        setDraftTo(null)
        resetPaging()
        window.setTimeout(() => inputRef.current?.focus(), 0)
      }

      function openDatePicker() {
        const fromDate = parseDateInput(customFrom)
        const toDate = parseDateInput(customTo)
        setDraftFrom(fromDate === null ? null : customFrom)
        setDraftTo(toDate === null ? null : customTo)
        const base = fromDate ?? toDate ?? new Date()
        setCalendarMonth(new Date(base.getFullYear(), base.getMonth(), 1))
        setDatePickerOpen(true)
      }

      function selectDraftDate(value) {
        if (draftFrom === null || (draftFrom !== null && draftTo !== null)) {
          setDraftFrom(value)
          setDraftTo(null)
        } else if (value < draftFrom) {
          setDraftFrom(value)
          setDraftTo(draftFrom)
        } else {
          setDraftTo(value)
        }
        const picked = parseDateInput(value)
        if (picked !== null
          && (picked.getFullYear() !== calendarMonth.getFullYear()
            || picked.getMonth() !== calendarMonth.getMonth())) {
          setCalendarMonth(new Date(picked.getFullYear(), picked.getMonth(), 1))
        }
      }

      function applyDateRange() {
        setCustomFrom(draftFrom ?? '')
        setCustomTo(draftTo ?? '')
        setTimePreset('custom')
        resetPaging()
        setDatePickerOpen(false)
        dateTriggerRef.current?.focus()
      }

      useEffect(() => {
        if (!datePickerOpen) return undefined
        const onPointerDown = (event) => {
          if (dateTriggerRef.current?.contains(event.target)
            || datePopoverRef.current?.contains(event.target)) return
          setDatePickerOpen(false)
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape' || event.isComposing) return
          event.preventDefault()
          event.stopPropagation()
          dateTriggerRef.current?.focus()
          setDatePickerOpen(false)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('keydown', onKeyDown, true)
        }
      }, [datePickerOpen])

      function chooseWorkspace(id) {
        let next = null
        if (id === '__current__') next = currentWorkspaceCwd
        else if (id !== '__all__') next = id
        setWorkspace(next ?? null)
        setOpenMenu(null)
        setWorkspaceSearch('')
        resetPaging()
      }

      function toggleContent(id) {
        const next = toggleContentSelection(content, id)
        if (next === content) return
        setContent(next)
        writeContentSetting(next)
        resetPaging()
      }

      function closeMenus() {
        setOpenMenu(null)
        setWorkspaceSearch('')
      }

      function handleDialogKeyDown(event) {
        if (event.isComposing || event.defaultPrevented) return
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          store.close()
          return
        }
        if (event.key === 'Tab') {
          const focusable = [...(dialogRef.current?.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ) ?? [])].filter(element => element.offsetParent !== null)
          if (focusable.length === 0) return
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
          return
        }
        if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && allItems.length > 0
          && event.target === inputRef.current) {
          event.preventDefault()
          setLocateError(null)
          setActiveIndex(index => {
            const delta = event.key === 'ArrowDown' ? 1 : -1
            return (index + delta + allItems.length) % allItems.length
          })
          return
        }
        if (event.key === 'Enter' && event.target === inputRef.current && selectedItem && !locating) {
          event.preventDefault()
          void handleLocate(selectedItem)
        }
      }

      function renderRecent() {
        if (recent.length === 0) return null
        return h('div', { className: 'sf-recent' },
          h('div', { className: 'sf-recent-head' },
            h('span', null, t('recent')),
            h('button', {
              type: 'button', className: 'sf-recent-clear',
              onClick: () => {
                recentRef.current = []
                setRecent([])
                writeRecent([])
              },
            }, t('clearRecent'))),
          h('div', { className: 'sf-recent-list' }, recent.map((value, index) =>
            h('button', {
              key: `sf-recent-${index}`, type: 'button', className: 'sf-recent-chip',
              title: value,
              onClick: () => {
                setQuery(value)
                setActiveIndex(0)
                inputRef.current?.focus()
              },
            }, value))))
      }

      function roleLabelFor(item) {
        if (item.kind === 'session') return t('sessionBadge')
        if (item.docKind === 'tool') {
          return item.toolName ? `${t('roleTool')} · ${item.toolName}` : t('roleTool')
        }
        if (item.docKind === 'reasoning') return t('roleReasoning')
        if (item.docKind === 'file') return t('roleFile')
        return item.role === 'user' ? t('roleUser') : t('roleAssistant')
      }

      function renderResultRow(item, index) {
        const isSessionHit = item.kind === 'session'
        const docKind = isSessionHit ? 'session' : (item.docKind ?? 'message')
        const roleLabel = roleLabelFor(item)
        const useMarkdown = !isSessionHit && item.render === 'markdown' && item.snippetMarkdown
          && primitives?.MarkdownText
        return h('div', {
          key: item.id,
          id: `sf-option-${index}`,
          'data-sf-row': item.id,
          tabIndex: -1,
          role: 'option',
          'aria-selected': index === activeIndex,
          className: `sf-result sf-virtual-row${index === activeIndex ? ' is-active' : ''}`,
          style: { top: `${rowLayout.offsets[index] ?? 0}px` },
          onMouseEnter: () => {
            setActiveIndex(index)
            setLocateError(null)
          },
          onFocus: () => {
            setActiveIndex(index)
            setLocateError(null)
          },
          onClick: () => { void handleLocate(item) },
        },
        h('span', { className: 'sf-result-meta' },
          h('span', { className: 'sf-role', 'data-role': docKind, title: roleLabel }, roleLabel),
          h('span', { className: 'sf-session-title' },
            isSessionHit ? highlightText(item.sessionTitle, highlightTerms) : (item.sessionTitle || t('untitled'))),
          item.origin && h('span', { className: 'sf-origin' }, originLabel(item.origin, t)),
          !isSessionHit && h('span', { className: 'sf-time' }, formatTime(item.time, localeId))),
        isSessionHit
          ? h('span', { className: 'sf-snippet' }, t('sessionNameMatch'))
          : useMarkdown
            ? h('div', { className: 'sf-result-markdown' },
              h(primitives.MarkdownText, {
                text: item.snippetMarkdown,
                labels: markdownLabels,
                variant: 'compact',
              }))
            : h('span', { className: 'sf-snippet' }, highlightText(item.snippet, highlightTerms)),
        h('span', { className: 'sf-result-sub' },
          h('span', { className: 'sf-workspace', title: item.cwd ?? '' }, item.cwd ?? ''),
          item.matchCount > 1 && h('span', { className: 'sf-match-count' },
            t('matchCount', { count: item.matchCount }))))
      }

      function renderList() {
        if (scopeIsSession && currentId === null) {
          return h('div', { className: 'sf-empty' },
            h('div', { className: 'sf-empty-icon' }, h(SearchIcon, { size: 28 })),
            h('p', { className: 'sf-empty-title' }, t('noSessionTitle')),
            h('p', { className: 'sf-empty-hint' }, t('noSessionHint')),
            h('div', { className: 'sf-empty-actions' },
              h('button', {
                type: 'button', className: 'sf-action',
                onClick: () => switchScope('global'),
              }, t('noResultsSwitch'))))
        }
        if (scopeIsSession && currentSessionBlank) {
          return h('div', { className: 'sf-empty' },
            h('div', { className: 'sf-empty-icon' }, h(SearchIcon, { size: 28 })),
            h('p', { className: 'sf-empty-title' }, t('emptySessionTitle')),
            h('p', { className: 'sf-empty-hint' }, t('emptySessionHint')),
            h('div', { className: 'sf-empty-actions' },
              h('button', {
                type: 'button', className: 'sf-action',
                onClick: () => switchScope('global'),
              }, t('noResultsSwitch'))))
        }
        if (status === 'idle') {
          return h('div', { className: 'sf-empty' },
            h('div', { className: 'sf-empty-icon' }, h(SearchIcon, { size: 28 })),
            h('p', { className: 'sf-empty-title' }, t('emptyTitle')),
            h('p', { className: 'sf-empty-hint' }, t('emptyHint')),
            renderRecent())
        }
        if (status === 'loading') {
          return h('div', { className: 'sf-empty', 'aria-hidden': 'true' },
            h('div', { className: 'sf-spinner' }))
        }
        if (status === 'error') {
          const message = error?.code === 'too-long'
            ? t('errorTooLong')
            : error?.code === 'time-range' ? t('timeInvalidRange') : t(rpcErrorKey(error))
          return h('div', { className: 'sf-error-state', role: 'alert' },
            h('p', { className: 'sf-error-text' }, message),
            error?.code !== 'too-long' && error?.code !== 'time-range' && h('button', {
              type: 'button', className: 'sf-action',
              onClick: () => {
                void runSearch(query.trim())
              },
            }, t('retry')))
        }
        if (allItems.length === 0) {
          return h('div', { className: 'sf-empty', role: 'status' },
            h('div', { className: 'sf-empty-icon' }, h(SearchIcon, { size: 28 })),
            h('p', { className: 'sf-empty-title' }, t('noResultsTitle', { query: query.trim() })),
            h('p', { className: 'sf-empty-hint' }, t('noResultsHint')),
            (scopeIsSession || roleFilter !== 'all') && h('div', { className: 'sf-empty-actions' },
              scopeIsSession && h('button', {
                type: 'button', className: 'sf-action',
                onClick: () => switchScope('global'),
              }, t('noResultsSwitch')),
              roleFilter !== 'all' && h('button', {
                type: 'button', className: 'sf-action',
                onClick: () => switchRole('all'),
              }, t('noResultsSwitchRole'))))
        }
        const indexes = []
        for (let index = virtualWindow.start; index < virtualWindow.end; index += 1) indexes.push(index)
        if (activeIndex >= 0 && activeIndex < allItems.length
          && (activeIndex < virtualWindow.start || activeIndex >= virtualWindow.end)) {
          indexes.push(activeIndex)
          indexes.sort((left, right) => left - right)
        }
        const rows = indexes.map(index => renderResultRow(allItems[index], index))
        const children = [
          h('div', {
            key: 'sf-virtual-spacer',
            className: 'sf-virtual-spacer',
            style: { height: `${rowLayout.total}px` },
          }, rows),
        ]
        if (loadingMore) {
          children.push(h('div', { key: 'sf-loading-more', className: 'sf-loading-more', role: 'status' },
            h('span', { className: 'sf-spinner' }),
            t('loadingMore')))
        }
        if (moreError && !loadingMore) {
          children.push(h('p', {
            key: 'sf-load-more-error', className: 'sf-load-more-error', role: 'alert',
          }, t('loadMoreError')))
        }
        if (results?.hasMore && !loadingMore) {
          children.push(h('button', {
            key: 'sf-load-more',
            type: 'button',
            className: 'sf-load-more',
            onClick: loadMore,
          }, t('loadMore', { count: results.total - allItems.length })))
        }
        if (results !== null && !results.hasMore && !loadingMore) {
          children.push(h('p', {
            key: 'sf-list-end',
            className: 'sf-list-end',
            role: 'status',
          }, t('listEnd')))
        }
        return children
      }

      function renderPreview() {
        if (status !== 'success' || !selectedItem) {
          return h('div', { className: 'sf-preview-empty' }, t('previewEmpty'))
        }
        const item = selectedItem
        if (item.kind === 'session') {
          return [
            h('div', { key: 'sf-preview-head', className: 'sf-preview-head' },
              h('h2', { className: 'sf-preview-title' }, highlightText(item.sessionTitle, highlightTerms)),
              h('button', {
                type: 'button',
                className: 'sf-locate',
                disabled: locating,
                onClick: () => { void handleLocate(item) },
              }, locating ? t('locating') : t('openSession'))),
            h('dl', { key: 'sf-preview-meta', className: 'sf-preview-meta' },
              h('dt', null, t('sessionType')),
              h('dd', null, originLabel(item.origin, t) || t('mainSession')),
              item.cwd && h(React.Fragment, null,
                h('dt', null, t('workspace')), h('dd', null, item.cwd)),
              h('dt', null, t('sessionNameMatch')),
              h('dd', null, t('matchCount', { count: item.matchCount }))),
            locateError && h('div', {
              key: 'sf-locate-error', className: 'sf-error-banner', role: 'alert',
            }, t('locateError', { reason: t(locateErrorKey(locateError)) })),
            h('div', { key: 'sf-preview-text', className: 'sf-preview-text' },
              t('sessionNamePreview')),
          ]
        }
        return [
          h('div', { key: 'sf-preview-head', className: 'sf-preview-head' },
            h('h2', { className: 'sf-preview-title' }, item.sessionTitle || t('untitled')),
            h('button', {
              type: 'button',
              className: 'sf-locate',
              disabled: locating,
              onClick: () => { void handleLocate(item) },
            }, locating ? t('locating') : t('locate'))),
          h('dl', { key: 'sf-preview-meta', className: 'sf-preview-meta' },
            h('dt', null, t('sessionType')),
            h('dd', null, originLabel(item.origin, t) || t('mainSession')),
            h('dt', null, t('contentTypeLabel')),
            h('dd', null, roleLabelFor(item)),
            item.cwd && h(React.Fragment, null,
              h('dt', null, t('workspace')), h('dd', null, item.cwd)),
            h('dt', null, t('timeLabel')),
            h('dd', null, [
              formatTime(item.time, localeId),
              item.matchCount > 1 ? t('matchCount', { count: item.matchCount }) : '',
            ].filter(Boolean).join(' · ')),
            h('dt', null, t('recordLabel')),
            h('dd', null, t('recordNumberShort', { seq: item.seq }))),
          locateError && h('div', {
            key: 'sf-locate-error', className: 'sf-error-banner', role: 'alert',
          }, t('locateError', { reason: t(locateErrorKey(locateError)) })),
          h('div', {
            key: 'sf-preview-text',
            className: 'sf-preview-markdown',
            ref: previewRef,
            'aria-busy': previewState.itemId === item.id && previewState.status === 'loading' ? 'true' : undefined,
          },
            selectedPreviewMarkdown && primitives?.MarkdownText
              ? h(primitives.MarkdownText, { text: selectedPreviewMarkdown, labels: markdownLabels })
              : h('div', { className: 'sf-preview-text' },
                highlightText(selectedPreview?.preview ?? item.snippet ?? '', highlightTerms)),
            previewRects.map((rect, index) => h('div', {
              key: `sf-preview-mark-${item.id}-${index}`,
              className: 'sf-preview-mark',
              style: {
                left: `${rect.left}px`,
                top: `${rect.top}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
              },
              'aria-hidden': 'true',
            }))),
        ]
      }

      function statusText() {
        if (scopeIsSession && currentId === null) return t('noSessionStatus')
        if (scopeIsSession && currentSessionBlank) return t('emptySessionStatus')
        if (status === 'success' && results) {
          const parts = [t('resultCount', { count: results.total })]
          if (results.sessionCount > 1) parts.push(t('sessionCount', { count: results.sessionCount }))
          parts.push(t('elapsed', { ms: Math.round(results.tookMs) }))
          return parts.join(' · ')
        }
        if (status === 'loading') return t('searching')
        return t(scopeIsSession ? 'scopeCurrent' : 'scopeAll')
      }

      function renderFilterBar() {
        const timeLabel = timePreset === 'custom'
          ? t('timeCustom')
          : t(TIME_PRESET_KEYS[timePreset] ?? 'timeAll')
        const workspaceLabel = workspace === null
          ? t('workspaceAll')
          : (workspaces.find(item => sameWorkspace(item.cwd, workspace))?.name ?? workspaceBasename(workspace))
        const contentParts = [t('contentMessagesOnly')]
        if (content.tool) contentParts.push(t('contentTool'))
        if (content.reasoning) contentParts.push(t('contentReasoning'))
        if (content.files) contentParts.push(t('contentFiles'))
        const contentLabel = contentParts.join(t('listSeparator'))

        const timeItems = [
          ...['all', 'today', '7d', '30d', '90d'].map(id => ({ id, label: t(TIME_PRESET_KEYS[id]) })),
          { type: 'separator', id: 'sf-time-separator' },
          { id: 'custom', label: t('timeCustom') },
        ]
        const wsQuery = workspaceSearch.trim().toLowerCase()
        const workspaceOptions = workspaces.filter(item => wsQuery === ''
          || item.name.toLowerCase().includes(wsQuery)
          || item.cwd.toLowerCase().includes(wsQuery))
        const workspaceItems = [{ id: '__all__', label: t('workspaceAll') }]
        if (currentWorkspaceCwd !== null) {
          workspaceItems.push({ id: '__current__', label: t('workspaceCurrent') })
        }
        if (workspaceOptions.length > 0) {
          workspaceItems.push({ type: 'separator', id: 'sf-workspace-separator' })
          for (const item of workspaceOptions) {
            workspaceItems.push({
              id: item.cwd,
              label: h('span', { className: 'sf-ws-option' },
                h('span', { className: 'sf-ws-name' }, item.name),
                h('span', { className: 'sf-ws-path' }, item.cwd)),
            })
          }
        }
        const selectedWorkspaceId = workspace === null
          ? '__all__'
          : (workspaces.find(item => sameWorkspace(item.cwd, workspace))?.cwd ?? workspace)
        const contentItems = [
          { id: 'messages', label: t('contentMessagesOnly') },
          { id: 'tool', label: t('contentTool') },
          { id: 'reasoning', label: t('contentReasoning') },
          { id: 'files', label: t('contentFiles') },
        ]
        const selectedContentIds = contentSelectionIds(content)
        const triggerClass = active => `sf-filter-trigger${active ? ' is-active' : ''}`

        return h('div', { className: 'sf-filterbar' },
          h('div', { className: 'sf-filterbar-main' },
            h(primitives.Menu, {
              open: openMenu === 'time',
              onClose: closeMenus,
              items: timeItems,
              selectedId: timePreset,
              onSelect: (id) => {
                setOpenMenu(null)
                switchTimePreset(id)
                if (id === 'custom') openDatePicker()
              },
              portal: true,
              autoFocus: true,
              anchor: h(primitives.Button, {
                variant: 'outline',
                size: 'sm',
                className: triggerClass(timePreset !== 'all'),
                'aria-haspopup': 'menu',
                'aria-expanded': openMenu === 'time',
                'aria-label': `${t('timeFilterLabel')}: ${timeLabel}`,
                onClick: () => setOpenMenu(value => value === 'time' ? null : 'time'),
              },
              h('span', { className: 'sf-filter-key' }, t('timeFilterLabel')),
              h('span', { className: 'sf-filter-value' }, timeLabel),
              h(ChevronIcon, { size: 14 })),
            }),
            h(primitives.Menu, {
              open: openMenu === 'workspace',
              onClose: closeMenus,
              items: workspaceItems,
              selectedId: selectedWorkspaceId,
              onSelect: chooseWorkspace,
              portal: true,
              autoFocus: true,
              maxVisibleRows: 8,
              search: {
                label: t('workspaceSearch'),
                clearLabel: t('clearQuery'),
                value: workspaceSearch,
                onChange: setWorkspaceSearch,
                emptyMessage: t('workspaceEmpty'),
                skipAutoFocusOnTouch: true,
              },
              anchor: h(primitives.Button, {
                variant: 'outline',
                size: 'sm',
                className: triggerClass(workspace !== null),
                'aria-haspopup': 'menu',
                'aria-expanded': openMenu === 'workspace',
                'aria-label': `${t('workspaceFilterLabel')}: ${workspaceLabel}`,
                onClick: () => setOpenMenu(value => value === 'workspace' ? null : 'workspace'),
              },
              h('span', { className: 'sf-filter-key' }, t('workspaceFilterLabel')),
              h('span', { className: 'sf-filter-value' }, workspaceLabel),
              h(ChevronIcon, { size: 14 })),
            }),
            h(primitives.Menu, {
              open: openMenu === 'content',
              onClose: closeMenus,
              items: contentItems,
              selectedIds: selectedContentIds,
              onSelect: toggleContent,
              portal: true,
              autoFocus: true,
              anchor: h(primitives.Button, {
                variant: 'outline',
                size: 'sm',
                className: triggerClass(hasOptionalContent(content)),
                'aria-haspopup': 'menu',
                'aria-expanded': openMenu === 'content',
                'aria-label': `${t('contentFilterLabel')}: ${contentLabel}`,
                onClick: () => setOpenMenu(value => value === 'content' ? null : 'content'),
              },
              h('span', { className: 'sf-filter-key' }, t('contentFilterLabel')),
              h('span', { className: 'sf-filter-value' }, contentLabel),
              h(ChevronIcon, { size: 14 })),
            })))
      }

      function renderDateRangePicker() {
        const rangeLabel = customFrom !== '' || customTo !== ''
          ? `${customFrom || '…'} – ${customTo || '…'}`
          : t('dateRangeHint')
        const cells = buildCalendarCells(calendarMonth)
        const monthLabel = formatMonthLabel(calendarMonth, localeId)
        const todayString = dateStringOf(new Date())
        return h('div', { className: 'sf-custom-range' },
          h(primitives.Button, {
            ref: dateTriggerRef,
            variant: 'outline',
            size: 'sm',
            className: 'sf-date-trigger',
            'aria-haspopup': 'dialog',
            'aria-expanded': datePickerOpen,
            'aria-label': `${t('dateRangeLabel')}: ${rangeLabel}`,
            onClick: () => { if (datePickerOpen) setDatePickerOpen(false); else openDatePicker() },
          },
          h('span', { className: 'sf-filter-key' }, t('dateRangeLabel')),
          h('span', { className: 'sf-filter-value' }, rangeLabel),
          h(ChevronIcon, { size: 14 })),
          datePickerOpen && h('div', {
            ref: datePopoverRef,
            className: 'sf-date-popover',
            role: 'dialog',
            'aria-label': t('dateRangeLabel'),
          },
          h('div', { className: 'sf-date-head' },
            h(primitives.Button, {
              variant: 'ghost',
              size: 'sm',
              className: 'sf-date-nav is-prev',
              'aria-label': t('datePreviousMonth'),
              onClick: () => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)),
            }, h(ChevronIcon, { size: 16 })),
            h('span', { className: 'sf-date-month' }, monthLabel),
            h(primitives.Button, {
              variant: 'ghost',
              size: 'sm',
              className: 'sf-date-nav is-next',
              'aria-label': t('dateNextMonth'),
              onClick: () => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)),
            }, h(ChevronIcon, { size: 16 }))),
          h('div', { className: 'sf-date-weekdays', 'aria-hidden': 'true' },
            weekdayLabels.map((label, index) => h('span', {
              key: `sf-weekday-${index}`,
              className: 'sf-date-weekday',
            }, label))),
          h('div', { className: 'sf-date-grid' },
            cells.map((date) => {
              const value = dateStringOf(date)
              const outside = date.getMonth() !== calendarMonth.getMonth()
              const selected = value === draftFrom || value === draftTo
              const inRange = draftFrom !== null && draftTo !== null
                && value > draftFrom && value < draftTo
              return h('button', {
                key: value,
                type: 'button',
                className: `sf-date-day${outside ? ' is-outside' : ''}${value === todayString ? ' is-today' : ''}${inRange ? ' is-in-range' : ''}${selected ? ' is-selected' : ''}`,
                'aria-label': formatDateLabel(date, localeId),
                'aria-pressed': selected,
                onClick: () => selectDraftDate(value),
              }, date.getDate())
            })),
          h('div', { className: 'sf-date-foot' },
            h('span', { className: 'sf-date-summary' },
              draftFrom === null && draftTo === null
                ? t('dateRangeHint')
                : `${draftFrom ?? '…'} – ${draftTo ?? '…'}`),
            h('div', { className: 'sf-date-actions' },
              h(primitives.Button, {
                variant: 'ghost',
                size: 'sm',
                onClick: clearCustomRange,
              }, t('dateClear')),
              h(primitives.Button, {
                variant: 'primary',
                size: 'sm',
                disabled: draftFrom === null && draftTo === null,
                onClick: applyDateRange,
              }, t('dateApply'))))))
      }

      const spotBounds = rects.length === 0 ? null : rects.reduce((bounds, rect) => {
        const right = rect.left + rect.width
        const bottom = rect.top + rect.height
        return {
          left: Math.min(bounds.left, rect.left),
          top: Math.min(bounds.top, rect.top),
          right: Math.max(bounds.right, right),
          bottom: Math.max(bounds.bottom, bottom),
        }
      }, { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity })

      const dialog = (snapshot.open || displayed) && h('div', { className: `sf-root${closing ? ' is-closing' : ''}` },
          h('div', {
            className: 'sf-backdrop',
            onMouseDown: (event) => { if (event.target === event.currentTarget) store.close() },
          }),
          h('div', {
            ref: dialogRef,
            className: 'sf-dialog',
            role: 'dialog',
            'aria-modal': 'true',
            'data-shortcut-modal': 'session-finder',
            'aria-label': t('title'),
            onKeyDown: handleDialogKeyDown,
          },
          h('div', { className: 'sf-header' },
            h('div', { className: 'sf-search-row' },
              h('div', { className: 'sf-search-box' },
                h('span', { className: 'sf-search-icon' }, h(SearchIcon, { size: 16 })),
                h('input', {
                  ref: inputRef,
                  id: 'sf-input',
                  className: 'sf-input',
                  type: 'search',
                  value: query,
                  maxLength: 200,
                  autoComplete: 'off',
                  spellCheck: false,
                  enterKeyHint: 'search',
                  role: 'combobox',
                  'aria-label': t(scopeIsSession ? 'searchSessionLabel' : 'searchAllLabel'),
                  'aria-expanded': 'true',
                  'aria-controls': 'sf-results',
                  'aria-autocomplete': 'list',
                  'aria-activedescendant': selectedItem ? `sf-option-${activeIndex}` : undefined,
                  placeholder: t(scopeIsSession
                    ? (currentId === null ? 'placeholderNoSession' : 'placeholderSession')
                    : 'placeholderGlobal'),
                  title: t('querySyntaxHint'),
                  onChange: (event) => {
                    setQuery(event.target.value)
                    setActiveIndex(0)
                    setLocateError(null)
                  },
                }),
                query !== '' && h('button', {
                  type: 'button',
                  className: 'sf-clear',
                  'aria-label': t('clearQuery'),
                  onClick: () => {
                    setQuery('')
                    setActiveIndex(0)
                    setLocateError(null)
                    inputRef.current?.focus()
                  },
                }, h(ClearIcon, { size: 16 }))),
              h('button', {
                type: 'button', className: 'sf-close', onClick: () => store.close(),
                'aria-label': t('close'),
              }, h(CloseIcon, { size: 16 }))),
            h('div', { className: 'sf-controls' },
              h('div', { className: 'sf-filter-groups' },
                h('div', { className: 'sf-filter-group' },
                  h('span', { className: 'sf-filter-label' }, t('scopeLabel')),
                  h('div', { className: 'sf-scopes', role: 'group', 'aria-label': t('scopeLabel') },
                    h('button', {
                      type: 'button',
                      className: `sf-scope${!scopeIsSession ? ' is-active' : ''}`,
                      'aria-pressed': !scopeIsSession,
                      onClick: () => switchScope('global'),
                    }, t('scopeAll')),
                    h('button', {
                      type: 'button',
                      className: `sf-scope${scopeIsSession ? ' is-active' : ''}`,
                      'aria-pressed': scopeIsSession,
                      onClick: () => switchScope('session'),
                    }, t('scopeCurrent')))),
                h('div', { className: 'sf-filter-group' },
                  h('span', { className: 'sf-filter-label' }, t('roleFilterLabel')),
                  h('div', { className: 'sf-scopes', role: 'group', 'aria-label': t('roleFilterLabel') },
                    h('button', {
                      type: 'button',
                      className: `sf-scope${roleFilter === 'all' ? ' is-active' : ''}`,
                      'aria-pressed': roleFilter === 'all',
                      onClick: () => switchRole('all'),
                    }, t('roleAll')),
                    h('button', {
                      type: 'button',
                      className: `sf-scope${roleFilter === 'assistant' ? ' is-active' : ''}`,
                      'aria-pressed': roleFilter === 'assistant',
                      onClick: () => switchRole('assistant'),
                    }, t('roleAssistantOnly')),
                    h('button', {
                      type: 'button',
                      className: `sf-scope${roleFilter === 'user' ? ' is-active' : ''}`,
                      'aria-pressed': roleFilter === 'user',
                      onClick: () => switchRole('user'),
                    }, t('roleUserOnly'))))),
              currentKeys !== '' && h('span', { className: 'sf-shortcut-hint' }, currentKeys)),
            renderFilterBar(),
            timePreset === 'custom' && renderDateRangePicker(),
            timeBounds.invalid && h('div', { className: 'sf-filter-error', role: 'alert' }, t('timeInvalidRange'))),
          h('div', { className: 'sf-body' },
            h('div', { className: 'sf-list-column' },
              status === 'success' && results !== null && h('div', {
                className: 'sf-status-row', role: 'status', 'aria-live': 'polite',
              },
              h('span', null, statusText()),
              results.skippedSessions > 0 && h('span', { className: 'sf-status-warning' },
                t('skippedSessions', { count: results.skippedSessions }))),
              h('div', {
                ref: listRef,
                className: 'sf-list',
                id: 'sf-results',
                role: 'listbox',
                'aria-label': t('resultListLabel'),
                onScroll: (event) => {
                  const element = event.currentTarget
                  const scrollTop = element.scrollTop
                  const height = element.clientHeight || VIRTUAL_VIEWPORT_FALLBACK
                  setListViewport(previous => (
                    previous.scrollTop === scrollTop && previous.height === height
                      ? previous
                      : { scrollTop, height }
                  ))
                },
              },
                renderList())),
            h('aside', { className: 'sf-preview', 'aria-label': t('previewLabel') }, renderPreview())),
          h('div', { className: 'sf-footer' },
            h('div', { className: 'sf-footer-hints' },
              h('span', { className: 'sf-hint' }, h('span', { className: 'sf-keycap' }, '↑'), h('span', { className: 'sf-keycap' }, '↓'), t('footerSelect')),
              h('span', { className: 'sf-hint' }, h('span', { className: 'sf-keycap' }, 'Enter'), t('footerLocate')),
              h('span', { className: 'sf-hint' }, h('span', { className: 'sf-keycap' }, 'Esc'), t('footerClose'))))))
      const portalDialog = dialog && DocumentPortal ? h(DocumentPortal, null, dialog) : dialog
      return h(React.Fragment, null,
        h('style', null, CSS),
        portalDialog,
        visibleHighlight && rects.map((rect, index) => h('div', {
          key: `sf-highlight-${highlight.seq}-${highlight.occurrenceIndex}-${index}`,
          className: `sf-highlight${rect.fallback ? ' is-fallback' : ''}`,
          style: { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` },
          'aria-hidden': 'true',
        })),
        visibleHighlight && spotBounds && h('div', {
          key: `sf-spotlight-${highlight.seq}-${highlight.occurrenceIndex}`,
          className: 'sf-spotlight',
          style: {
            left: `${spotBounds.left}px`,
            top: `${spotBounds.top}px`,
            width: `${spotBounds.right - spotBounds.left}px`,
            height: `${spotBounds.bottom - spotBounds.top}px`,
          },
          'aria-hidden': 'true',
        }, ['tl', 'tr', 'bl', 'br'].map(corner => h('span', {
          key: corner,
          className: `sf-spot-corner is-${corner}`,
        }))),
        navigationVisible && h('div', { className: 'sf-nav', role: 'toolbar', 'aria-label': t('navLabel') },
          h(primitives.Button, {
            size: 'sm',
            variant: 'ghost',
            disabled: locating || navigation.total <= 1,
            onClick: () => { void stepNavigation(-1) },
          }, `↑ ${t('navPrevious')}`),
          h('span', { className: 'sf-nav-position', role: 'status', 'aria-live': 'polite' },
            t('navPosition', { current: navigation.index + 1, total: navigation.total })),
          h(primitives.Button, {
            size: 'sm',
            variant: 'ghost',
            disabled: locating || navigation.total <= 1,
            onClick: () => { void stepNavigation(1) },
          }, `${t('navNext')} ↓`),
          h('span', { className: 'sf-nav-hint' }, t('navHint')),
          h(primitives.Button, {
            size: 'sm',
            variant: 'ghost',
            onClick: closeNavigation,
            'aria-label': t('navClose'),
          }, t('navClose'))),
        toast && h('div', {
          className: `sf-toast${toast.tone === 'error' ? ' is-error' : ''}`,
          role: toast.tone === 'error' ? 'alert' : 'status',
        },
          toast.tone === 'error' ? h(ToastErrorIcon, { size: 18 }) : h(ToastSuccessIcon, { size: 18 }),
          h('span', null, toast.text)))
    }

    function registerCommand(ctx, store, t, id, defaults, labelKey, aliases, resolve) {
      try {
        ctx.effect(() => ctx.shortcuts.register({
          id,
          label: () => t(labelKey),
          aliases,
          defaults,
          regions: ['page', 'editable', 'terminal'],
          modals: ['session-finder'],
          resolve,
        }), `session-finder: ${id}`)
      } catch (error) {
        console.warn(`[session-finder] could not register shortcut ${id}:`, error)
      }
    }

    const plugin = {
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace', 'uiConversation', 'connection'],
      apply(ctx) {
        const store = createFinderStore()
        const shortcutStore = createShortcutStore()
        const soundStore = createSoundStore()
        const customSoundStore = createCustomSoundStore()
        const soundPlayer = createSoundPlayer(customSoundStore)
        const searchEntryStore = createSearchEntryStore()
        const t = ctx.locale.bind(NS)
        let warmPromise = null
        const warm = () => {
          if (warmPromise !== null) return
          try {
            warmPromise = ctx.connection.rpc.call(CHANNEL, 'warm', {}, new AbortController().signal).then(
              (response) => { if (!response.ok) warmPromise = null },
              () => { warmPromise = null },
            )
          } catch {
            warmPromise = null
          }
        }
        ctx.effect(() => {
          const timers = [1500, 5000, 12000].map(delay => window.setTimeout(warm, delay))
          return () => { for (const timer of timers) window.clearTimeout(timer) }
        }, 'session-finder: warm index')
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-finder: locale')
        ctx.effect(() => {
          const root = document.documentElement
          const apply = () => {
            root.classList.toggle('sf-replace-search-entry', searchEntryStore.getSnapshot() === 'replace')
          }
          const onClick = (event) => {
            if (searchEntryStore.getSnapshot() !== 'replace') return
            if (findReplacedSearchButton(event.target) === null) return
            event.preventDefault()
            event.stopImmediatePropagation()
            store.open({ scope: 'global' })
          }
          apply()
          const unsubscribe = searchEntryStore.subscribe(apply)
          document.addEventListener('click', onClick, true)
          return () => {
            unsubscribe()
            document.removeEventListener('click', onClick, true)
            root.classList.remove('sf-replace-search-entry')
          }
        }, 'session-finder: replace search entry')
        void customSoundStore.load().then(() => {
          const current = soundStore.getSnapshot()
          const sounds = customSoundStore.getSnapshot().sounds ?? []
          if (current === CUSTOM_SOUND) {
            if (sounds.length > 0) soundStore.set(customSoundValue(sounds[0].id))
            else soundStore.set(DEFAULT_SOUND)
            return
          }
          const selectedId = customSoundId(current)
          if (selectedId !== null && !sounds.some(sound => sound.id === selectedId)) soundStore.set(DEFAULT_SOUND)
        })
        ctx.effect(() => {
          const unlock = () => { soundPlayer.unlock() }
          window.addEventListener('pointerdown', unlock, { capture: true, once: true, passive: true })
          window.addEventListener('keydown', unlock, { capture: true, once: true })
          return () => {
            window.removeEventListener('pointerdown', unlock, true)
            window.removeEventListener('keydown', unlock, true)
          }
        }, 'session-finder: unlock completion sound')
        installCompletionSound(ctx, soundStore, soundPlayer)

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'session-finder', order: 50, locale: NS,
        }, props => h(FinderOverlay, { ...props, ctx, store, shortcuts: shortcutStore, warm })))

        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action', id: 'session-finder', order: -10, locale: NS,
        }, props => h(SidebarSearchTrigger, { ...props, store, searchEntryStore })))

        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities', id: 'session-finder', order: -20, locale: NS,
        }, props => h(SessionSearchTrigger, { ...props, store })))

        ctx.slots.inject('settings.general.group.notifications.item', () => ctx.slots.register({
          name: 'settings.general.group.notifications.item', id: 'session-finder-sound', order: 0, locale: NS,
        }, props => h(SoundSettingsRow, {
          ...props, soundStore, customSoundStore, player: soundPlayer,
        })))

        ctx.slots.inject('plugins.bundle.settings', () => ctx.slots.register({
          name: 'plugins.bundle.settings', id: 'session-finder-settings', order: 0, locale: NS,
        }, props => h(SessionFinderPluginSettings, {
          ...props, soundStore, customSoundStore, player: soundPlayer, searchEntryStore,
        })))

        ctx.inject(['shortcuts'], scope => {
          const refreshLabels = () => {
            const row = scope.shortcuts.catalog.getSnapshot()
              .find(entry => entry.id === 'sessionFinder.searchInSession')
            shortcutStore.set({
              session: formatShortcutKeys(row?.keys),
            })
          }
          refreshLabels()
          scope.effect(() => scope.shortcuts.catalog.subscribe(refreshLabels), 'session-finder: shortcut labels')
          registerCommand(scope, store, t,
            'sessionFinder.searchInSession', SESSION_DEFAULTS, 'shortcutSessionLabel',
            ['find in sessions', 'search all sessions', '搜索全部会话', '会话搜索'],
            () => ({
              status: 'handled',
              run: () => { store.open({ scope: 'global' }) },
            }))
        })
      },
      __test: {
        normalizeSearchText,
        normalizedMatchRanges,
        queryPattern,
        termsPattern,
        timeBoundsFor,
        dateStringOf,
        buildCalendarCells,
        formatMonthLabel,
        formatDateLabel,
        workspaceKey,
        sameWorkspace,
        buildNavigationEntries,
        navigationIsVisible,
        buildVirtualLayout,
        virtualRange,
        mergeResultPages,
        archivedSessionIds,
        workspaceListSnapshot,
        isArchivedSession,
        currentLocaleId,
        findNodeForSeq,
        readContentSetting,
        writeContentSetting,
        contentSelectionIds,
        hasOptionalContent,
        toggleContentSelection,
        locateErrorKey,
        readSearchEntrySetting,
        writeSearchEntrySetting,
        createSearchEntryStore,
        customSoundFileIssue,
        soundImportErrorKey,
        normalizeCustomSoundName,
        customSoundValue,
        customSoundId,
        createCustomSoundStore,
        inspectCustomSoundFile,
        createSoundPlayer,
      },
    }
    return plugin
  },
})
