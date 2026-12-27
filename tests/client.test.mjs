import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const source = readFileSync(join(here, '..', 'client.js'), 'utf8')

Object.defineProperty(globalThis, 'navigator', {
  value: { platform: 'Win32' },
  configurable: true,
})

function loadClientPlugin() {
  let definition = null
  const previousWindow = globalThis.window
  globalThis.window = {
    __ModuleLoader__: {
      load(value) { definition = value },
    },
  }
  try {
    new Function(source)()
    const react = {
      createElement() { return null },
      useCallback() {}, useEffect() {}, useLayoutEffect() {}, useMemo() {},
      useRef() {}, useState() {}, useSyncExternalStore() {},
    }
    const requireStub = (name) => {
      if (name === 'react') return react
      if (name === '@deepseek-ai/dsh-client-ui-primitives/client') return null
      throw new Error(`Unexpected module in client test: ${name}`)
    }
    return definition.factory(requireStub)
  } finally {
    globalThis.window = previousWindow
  }
}

const plugin = loadClientPlugin()
const helpers = plugin.__test

test('client helpers compute local day and custom time bounds', () => {
  const now = new Date(2026, 11, 24, 15, 30, 0)
  assert.deepEqual(helpers.timeBoundsFor('all', '', '', now), { from: null, to: null, invalid: false })
  const today = helpers.timeBoundsFor('today', '', '', now)
  assert.equal(today.from, new Date(2026, 11, 24).getTime())
  assert.equal(today.to, new Date(2026, 11, 25).getTime() - 1)
  assert.equal(today.invalid, false)
  const seven = helpers.timeBoundsFor('7d', '', '', now)
  assert.equal(seven.from, new Date(2026, 11, 18).getTime())
  const custom = helpers.timeBoundsFor('custom', '2026-12-01', '2026-12-24', now)
  assert.equal(custom.from, new Date(2026, 11, 1).getTime())
  assert.equal(custom.to, new Date(2026, 11, 25).getTime() - 1)
  assert.equal(custom.invalid, false)
  assert.equal(helpers.timeBoundsFor('custom', '2026-12-25', '2026-12-24', now).invalid, true)
  assert.equal(helpers.timeBoundsFor('custom', '2026-02-30', '', now).from, null)
})

test('client helpers build term alternation and occurrence navigation', () => {
  assert.equal(helpers.termsPattern(['baz', 'foo bar']), 'foo\\s+bar|baz')
  assert.equal(helpers.termsPattern([]), '')
  assert.equal(helpers.workspaceKey('C:\\Work\\Alpha\\'), 'c:/work/alpha')
  assert.equal(helpers.sameWorkspace('C:\\Work\\Alpha\\', 'c:/work/alpha'), true)
  const nav = helpers.buildNavigationEntries([
    { kind: 'session', matchCount: 1 },
    { kind: 'message', id: 'a', matchCount: 3 },
    { kind: 'message', id: 'b', matchCount: 2 },
  ])
  assert.equal(nav.total, 5)
  assert.deepEqual(nav.entries.map(entry => [entry.item.id, entry.start, entry.count]), [['a', 0, 3], ['b', 3, 2]])
})

test('navigation only appears for multiple occurrences in the current session', () => {
  const single = helpers.buildNavigationEntries([{ kind: 'message', id: 'a', matchCount: 1 }])
  assert.equal(single.total, 1)
  assert.equal(helpers.navigationIsVisible({ ...single, sessionId: 's1' }, 's1'), false)
  const multiple = helpers.buildNavigationEntries([{ kind: 'message', id: 'a', matchCount: 2 }])
  assert.equal(helpers.navigationIsVisible({ ...multiple, sessionId: 's1' }, 's1'), true)
  assert.equal(helpers.navigationIsVisible({ ...multiple, sessionId: 's1' }, 's2'), false)
  assert.equal(helpers.navigationIsVisible(null, 's1'), false)
})

test('search dialog allows its session shortcut while the dialog is open', () => {
  assert.match(source, /'data-shortcut-modal': 'session-finder'/)
  assert.match(source, /modals: \['session-finder'\]/)
})

test('calendar grid starts on Monday and covers six weeks', () => {
  const month = new Date(2026, 11, 1)
  const cells = helpers.buildCalendarCells(month)
  assert.equal(cells.length, 42)
  assert.equal(cells[0].getDay(), 1)
  assert.equal(helpers.dateStringOf(cells[0]), '2026-11-30')
  assert.equal(helpers.dateStringOf(cells[1]), '2026-12-01')
  assert.equal(helpers.dateStringOf(cells[41]), '2027-01-10')
  assert.equal(helpers.formatMonthLabel(month, 'zh-CN'), '2026年12月')
  assert.match(helpers.formatDateLabel(month, 'zh-CN'), /2026/)
})

test('content filter remembers its selection and keeps messages as the baseline', () => {
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: {
    getItem(key) { return values.has(key) ? values.get(key) : null },
    setItem(key, value) { values.set(key, String(value)) },
  } })
  try {
    assert.deepEqual(helpers.readContentSetting(), { tool: false, reasoning: false, files: false })
    assert.deepEqual(helpers.contentSelectionIds(helpers.readContentSetting()), ['messages'])
    assert.equal(helpers.hasOptionalContent(helpers.readContentSetting()), false)

    helpers.writeContentSetting({ tool: true, reasoning: false, files: true })
    assert.deepEqual(helpers.readContentSetting(), { tool: true, reasoning: false, files: true })
    assert.deepEqual(helpers.contentSelectionIds(helpers.readContentSetting()), ['messages', 'tool', 'files'])
    assert.equal(helpers.hasOptionalContent(helpers.readContentSetting()), true)
    assert.deepEqual(helpers.toggleContentSelection(helpers.readContentSetting(), 'messages'), {
      tool: false, reasoning: false, files: false,
    })
    assert.deepEqual(helpers.toggleContentSelection({ tool: false, reasoning: false, files: false }, 'reasoning'), {
      tool: false, reasoning: true, files: false,
    })

    values.set('dsh.session-finder.content.v1', 'not json')
    assert.deepEqual(helpers.readContentSetting(), { tool: false, reasoning: false, files: false })
    assert.match(source, /useState\(\(\) => readContentSetting\(\)\)/)
    assert.match(source, /setContent\(readContentSetting\(\)\)/)
    assert.match(source, /writeContentSetting\(next\)/)
    assert.match(source, /const contentParts = \[t\('contentMessagesOnly'\)\]/)
    assert.match(source, /triggerClass\(hasOptionalContent\(content\)\)/)
    assert.match(source, /\{ id: 'messages', label: t\('contentMessagesOnly'\) \}/)
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage
    else Object.defineProperty(globalThis, 'localStorage', previousStorage)
  }
})

test('archived sessions are excluded from searches and guarded before opening', () => {
  const ctx = {
    get(name) {
      if (name !== 'workspaces') return undefined
      return {
        list: {
          getSnapshot() { return { archivedSessionIds: ['session-archived', 42] } },
        },
      }
    },
  }
  assert.deepEqual(helpers.archivedSessionIds(ctx), ['session-archived'])
  assert.equal(helpers.isArchivedSession(ctx, 'session-archived'), true)
  assert.equal(helpers.isArchivedSession(ctx, 'session-active'), false)
  assert.deepEqual(helpers.archivedSessionIds({}), [])
  assert.deepEqual(helpers.workspaceListSnapshot(ctx), { archivedSessionIds: ['session-archived', 42] })
  assert.equal(helpers.locateErrorKey('session-archived'), 'locateSessionArchived')
  assert.match(source, /excludeSessionIds: archivedSessionIds\(ctx\)/)
  assert.match(source, /const archivedIdsKey = useMemo/)
  assert.match(source, /service\?\.list\?\.subscribe === 'function'/)
  assert.match(source, /tone: 'error'/)
  assert.match(source, /sf-toast\.is-error \.sf-toast-icon/)
  assert.match(source, /ToastErrorIcon/)
})

test('completion sound status supports both legacy and colon service keys', () => {
  assert.ok(source.includes("ctx.inject(['uiSession', 'uiSession:sessionStatus'], install)"))
  assert.ok(source.includes("ctx.inject(['uiSession', 'uiSession.sessionStatus'], install)"))
  assert.ok(source.includes('if (installed) return'))
})

test('reads the active locale snapshot and normalizes highlight ranges with NFKC', () => {
  const ctx = { locale: { getLocale: () => ({ active: 'en', locales: [], revision: 1 }), getSnapshot: () => ({ active: 'en' }) } }
  assert.equal(helpers.currentLocaleId(ctx), 'en')
  assert.equal(helpers.currentLocaleId({ locale: { getSnapshot: () => ({ active: 'zh-CN' }) } }), 'zh-CN')
  const text = 'A'.repeat(30) + '第①条规则'
  const ranges = helpers.normalizedMatchRanges(text, ['第1条'])
  assert.equal(ranges.length, 1)
  assert.equal(text.slice(ranges[0].start, ranges[0].end), '第①条')
  const ascii = helpers.normalizedMatchRanges('Here is abc code sample', ['ＡＢＣ'])
  assert.equal(ascii.length, 1)
  assert.equal('Here is abc code sample'.slice(ascii[0].start, ascii[0].end), 'abc')
})

test('finds a tool-result node by the nested root sequence and keeps navigation highlight visible', () => {
  const child = { seq: 14, subCalls: [] }
  const root = { kind: 'tool-result', seq: 12, subCalls: [child] }
  const node = { key: 'tool-node', anchorSeq: 10, data: { root } }
  const snapshot = { nodes: { values: () => [node] } }
  assert.equal(helpers.findNodeForSeq(snapshot, 12), node)
  assert.equal(helpers.findNodeForSeq(snapshot, 14), node)
  assert.equal(helpers.findNodeForSeq(snapshot, 10), node)
  assert.match(source, /sf-highlight\.is-navigation/)
  assert.match(source, /navigationVisible \? ' is-navigation' : ''/)
})
