<div align="center">

<img src="icon.svg" alt="Session Finder" width="72">

# Session Finder

Search session names and message text in DeepSeek Harness. Click a result to jump to the exact message.

[简体中文](README.md) · **English**

[![Version](https://img.shields.io/badge/version-1.1.2-3b82f6?style=flat-square)](https://github.com/0x0air/dsh-message-search/releases)
[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-plugin-3b82f6?style=flat-square)](https://www.deepseek.com/harness/)

[Install](#install) · [Usage](#usage) · [Settings](#settings) · [Privacy](#privacy) · [Limitations](#limitations) · [Development](#development)

</div>

<p align="center">
  <img src="docs/images/en/search-dialog.jpg" alt="The Session Finder search dialog" width="49%">
  <img src="docs/images/en/match-navigation.jpg" alt="The highlighted match and the bottom navigation bar" width="49%">
</p>

## Features

- Search session names and message text. Session-name hits are shown first. Message hits are ordered newest first.
- Filter by message role, time range, or workspace, and optionally search tool output, reasoning, and attachment names.
- Click a result to jump to the exact message. Use `F3` / `Shift+F3` to move between multiple matches.
- Search covers subagent sessions, side conversations, and rewind branches. Archived sessions are excluded.
- Read-only and local. No model calls, no network requests.

## Install

Requires DeepSeek Harness for desktop, or a Web build with plugin management.

The plugin is published on npm. Open the **Plugins** page, click **Add plugin**, and enter the package name:

```text
dsh-message-search
```

Click **Install**, then **Enable now**.

You can also enter the repository URL `https://github.com/0x0air/dsh-message-search` or an absolute path to a local directory in **Add plugin**. To install from the command line:

```bash
# Desktop
dsh plugin --profile desktop add dsh-message-search
# Web
dsh plugin --profile web add dsh-message-search
```

No extra dependencies. To update, uninstall the plugin from the Plugins page and install it again.

## Usage

Use `Ctrl/Cmd+Shift+F` for global search on desktop, or `Ctrl/Cmd+Alt+F` on web. You can also click **Search sessions** at the bottom of the sidebar. To search the current session only, click the search icon to the right of the session header.

Switch between **All sessions** and **This session** in the search box. Results appear as you type: use `↑` / `↓` to select a result, `Enter` to locate it, and `Esc` to close.

### Query syntax

- Separate words with spaces. All must match. Text in double quotes is matched as a phrase, for example `"session search"`.
- Plain text matches the rendered message first and falls back to the Markdown source, so raw fragments such as `12*34*56` also match.
- Queries containing Markdown formatting (`**keyword**` or `` `keyword` ``) match only content with that formatting.
- Matching is case-insensitive, ignores extra whitespace, and normalizes full-width and half-width characters.

### Filters

| Filter | Values |
| --- | --- |
| Message role | All roles, AI replies, My messages |
| Time | All time, Today, Last 7 days, Last 30 days, Last 90 days, Custom range |
| Workspace | All workspaces, Current workspace, a chosen workspace |
| Content | Messages only (default), Tool output, Thinking, Attachment names |

**My messages** counts manual input only. Injected context does not count. A custom date range uses local dates and includes the end date. The Content menu remembers your choices.

### Jumping to a match

Clicking a result opens its session, scrolls to the match, and highlights it. When there are multiple matches, a navigation bar appears at the bottom: use Previous / Next or `F3` / `Shift+F3` to move between matches, and `Esc` to close.

### Keyboard shortcuts

| Action | Keys |
| --- | --- |
| Global search | `Ctrl/Cmd+Shift+F` on desktop, `Ctrl/Cmd+Alt+F` on web |
| Previous / next match | `Shift+F3` / `F3` |
| Close search or navigation | `Esc` |

You can change the global search shortcut in DSH's **Keyboard shortcuts** settings. `Ctrl/Cmd+F` is not used. Web on Linux has no default binding; assign one in those settings.

## Settings

The plugin's **Settings** tab has two items:

- **Task completion sound**: choose Chime, Bell, Soft, or Pulse, turn it off, or import your own audio. Supports MP3, WAV, OGG, M4A, AAC, FLAC, and WebM, up to 5 MB and 15 seconds per file. Custom sounds are stored in this browser only and can be renamed, previewed, or deleted. Plays when a reply finishes and its session has not been viewed.
- **Replace the DSH search entry**: off by default. When enabled, the DSH search button in the workspace header is replaced with the Session Finder icon, and the bottom-left **Search sessions** entry is hidden. Turn it off to restore the default layout.

The same choices are available under **Settings → General → Notifications → Task completion sound**, but custom audio can only be imported here.

## Privacy

Search is read-only. It does not change sessions, call a model, or make network requests.

The index is built in memory from local sessions the current user can access. Only the local owner can use it. LiveShare and other non-owner access is refused.

The cache is at `$DSH_HOME/storages/session-finder/index-v2.json` (by default `~/.dsh/storages/session-finder/index-v2.json`). It stores message text only, not tool output, reasoning, or attachment names. Deleting it triggers a rebuild. Optional content types are searched in memory only and are not written to the cache.

## Limitations

- If a matching message is in collapsed inherited history, locating may fail. Expand the inherited history and try again.
- If a session cannot be read, global search skips it and shows a status line notice. Searching the current session reports the error directly.
- The desktop taskbar unread dot is not implemented yet. DSH's own sidebar unread reminder still works.
- With Tool output, Thinking, or Attachment names enabled, results may contain sensitive content. These three switches are off by default.
- Verified only on DSH 0.4.0-rc.1 and 0.3.0-rc.5.

## Development

| File | Contents |
| --- | --- |
| `index.js` | Host: RPC channel, search index, cache |
| `client.js` | Client: search dialog, result list, preview, match navigation, settings |
| `cordis.patch.yml` | Bundle entry |
| `locale/` | English and Chinese titles and descriptions |
| `tests/` | Tests |

Tests use Node's built-in `node:test`:

```bash
node --test tests/
```

## Contributing

For bugs or suggestions, open an issue. Before submitting a PR, run `node --test tests/`.

## License

This project is licensed under the Apache License 2.0. See [LICENSE](LICENSE).
