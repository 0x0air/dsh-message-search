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

test('virtual list layout and page merging support large result sets', () => {
  const items = Array.from({ length: 5 }, (_, index) => ({
    id: `item-${index}`,
    kind: index === 0 ? 'session' : 'message',
  }))
  const heights = new Map([['item-2', 120]])
  const layout = helpers.buildVirtualLayout(items, heights)
  assert.deepEqual(layout.offsets, [0, 86, 192, 314, 420, 526])
  assert.equal(layout.total, 524)
  assert.deepEqual(helpers.virtualRange(layout.offsets, 0, 200, 0), { start: 0, end: 3 })
  assert.deepEqual(helpers.virtualRange(layout.offsets, 314, 200, 0), { start: 3, end: 5 })

  const previous = { items: [{ id: 'a' }, { id: 'b' }], tookMs: 70, nextOffset: 2, hasMore: true }
  const page = { items: [{ id: 'b' }, { id: 'c' }], tookMs: 12, nextOffset: 4, hasMore: false }
  const merged = helpers.mergeResultPages(previous, page)
  assert.deepEqual(merged.items.map(item => item.id), ['a', 'b', 'c'])
  assert.equal(merged.nextOffset, 4)
  assert.equal(merged.tookMs, 70)
  assert.equal(merged.hasMore, false)
  assert.equal(helpers.mergeResultPages(null, page), page)
})

test('results use offset pagination, on-demand previews, and virtualized rows', () => {
  assert.equal(source.includes('MAX_LIMIT'), false)
  assert.match(source, /ctx\.connection\.rpc\.call\(CHANNEL, 'preview'/)
  assert.match(source, /results\.nextOffset/)
  assert.match(source, /append: true/)
  assert.match(source, /mergeResultPages/)
  assert.match(source, /sf-virtual-spacer/)
  assert.match(source, /sf-list-end/)
  assert.match(source, /t\('listEnd'\)/)
  assert.equal(source.includes('sf-refine'), false)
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

test('search entry replacement setting defaults off and persists', () => {
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: {
    getItem(key) { return values.has(key) ? values.get(key) : null },
    setItem(key, value) { values.set(key, String(value)) },
  } })
  try {
    assert.equal(helpers.readSearchEntrySetting(), 'default')
    const store = helpers.createSearchEntryStore()
    let changes = 0
    const unsubscribe = store.subscribe(() => { changes += 1 })
    assert.equal(store.getSnapshot(), 'default')
    store.set('replace')
    assert.equal(store.getSnapshot(), 'replace')
    assert.equal(values.get('dsh.session-finder.search-entry.v1'), 'replace')
    store.set('invalid')
    assert.equal(store.getSnapshot(), 'default')
    assert.equal(changes, 2)
    unsubscribe()
    assert.equal(helpers.readSearchEntrySetting(), 'default')
    assert.match(source, /name: 'plugins\.bundle\.settings'/)
    assert.match(source, /function findReplacedSearchButton/)
    assert.ok(source.includes("document.addEventListener('click', onClick, true)"))
    assert.ok(source.includes('button[aria-expanded]::before'))
    assert.ok(source.includes('primitives.Switch'))
    assert.ok(source.includes('disabled: busy'))
    assert.equal(source.includes('.sf-switch'), false)
    assert.equal(source.includes("name: 'sidebar.workspaces.header.action'"), false)
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage
    else Object.defineProperty(globalThis, 'localStorage', previousStorage)
  }
})

test('custom prompt sound accepts supported audio within size and duration limits', () => {
  assert.equal(helpers.customSoundFileIssue({ name: 'done.mp3', type: 'audio/mpeg', size: 1024 }), null)
  assert.equal(helpers.customSoundFileIssue({ name: 'done.wav', type: '', size: 1024 }), null)
  assert.equal(helpers.customSoundFileIssue({ name: 'notes.txt', type: 'text/plain', size: 1024 }), 'unsupported')
  assert.equal(helpers.customSoundFileIssue({ name: 'empty.mp3', type: 'audio/mpeg', size: 0 }), 'unsupported')
  assert.equal(helpers.customSoundFileIssue({ name: 'huge.mp3', type: 'audio/mpeg', size: 6 * 1024 * 1024 }), 'too-large')
  assert.equal(helpers.soundImportErrorKey({ code: 'too-large' }), 'soundImportTooLarge')
  assert.equal(helpers.soundImportErrorKey({ code: 'too-long' }), 'soundImportTooLong')
  assert.equal(helpers.soundImportErrorKey({ code: 'name' }), 'soundNameRequired')
  assert.equal(helpers.soundImportErrorKey({ code: 'storage' }), 'soundImportStorageFailed')
  assert.equal(helpers.soundImportErrorKey({ code: 'unknown' }), 'soundImportFailed')
  assert.equal(helpers.customSoundValue('abc'), 'custom:abc')
  assert.equal(helpers.customSoundId('custom:abc'), 'abc')
  assert.equal(helpers.customSoundId('custom'), null)
  assert.equal(helpers.normalizeCustomSoundName('  My   chime  '), 'My chime')
})

test('custom sound store adds, renames, removes, and persists multiple sounds', async () => {
  const databases = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB')
  const fakeIndexedDb = {
    open(name) {
      const request = {}
      const existing = databases.get(name)
      const db = existing ?? { stores: new Map() }
      db.objectStoreNames = { contains: key => db.stores.has(key) }
      db.createObjectStore = key => { db.stores.set(key, new Map()); return {} }
      db.transaction = storeName => {
        const transaction = {}
        const store = db.stores.get(storeName)
        transaction.objectStore = () => ({
          get(key) {
            const result = {}
            queueMicrotask(() => { result.result = store.get(key); result.onsuccess?.() })
            return result
          },
          put(value, key) { queueMicrotask(() => { store.set(key, value); transaction.oncomplete?.() }) },
          delete(key) { queueMicrotask(() => { store.delete(key); transaction.oncomplete?.() }) },
        })
        return transaction
      }
      db.close = () => {}
      queueMicrotask(() => {
        if (!existing) databases.set(name, db)
        request.result = db
        if (!existing) request.onupgradeneeded?.()
        request.onsuccess?.()
      })
      return request
    },
  }
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, writable: true, value: fakeIndexedDb })
  try {
    const first = helpers.createCustomSoundStore()
    await first.load()
    assert.deepEqual(first.getSnapshot(), { status: 'ready', sounds: [] })
    const one = await first.add({
      blob: new Blob(['audio'], { type: 'audio/wav' }),
      name: 'tone.wav',
      size: 5,
      duration: 0.5,
      type: 'audio/wav',
    })
    assert.ok(one.id)
    assert.equal(first.getSnapshot().sounds.length, 1)
    assert.equal(first.getSnapshot().sounds[0].name, 'tone.wav')
    await first.rename(one.id, '  Wake   up  ')
    assert.equal(first.getSnapshot().sounds[0].name, 'Wake up')
    const second = helpers.createCustomSoundStore()
    await second.load()
    assert.equal(second.getSnapshot().sounds.length, 1)
    assert.equal(second.getSnapshot().sounds[0].name, 'Wake up')
    assert.equal(second.getSnapshot().sounds[0].duration, 0.5)
    const two = await second.add({
      blob: new Blob(['two'], { type: 'audio/wav' }),
      name: 'two.wav',
      size: 3,
      duration: 0.8,
      type: 'audio/wav',
    })
    assert.equal(second.getSnapshot().sounds.length, 2)
    await second.remove(one.id)
    assert.equal(second.getSnapshot().sounds.length, 1)
    assert.equal(second.getSnapshot().sounds[0].id, two.id)
    await second.clear()
    assert.deepEqual(second.getSnapshot(), { status: 'ready', sounds: [] })
    const third = helpers.createCustomSoundStore()
    await third.load()
    assert.deepEqual(third.getSnapshot(), { status: 'ready', sounds: [] })
  } finally {
    if (previous === undefined) delete globalThis.indexedDB
    else Object.defineProperty(globalThis, 'indexedDB', previous)
  }
})

test('custom sound decoding enforces the duration limit', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  let duration = 0.5
  class FakeAudioContext {
    async decodeAudioData() { return { duration } }
    async close() {}
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: { AudioContext: FakeAudioContext },
  })
  const file = {
    name: 'tone.wav',
    type: 'audio/wav',
    size: 1024,
    async arrayBuffer() { return new ArrayBuffer(8) },
  }
  try {
    const valid = await helpers.inspectCustomSoundFile(file)
    assert.equal(valid.name, 'tone.wav')
    assert.equal(valid.duration, 0.5)
    duration = 30
    await assert.rejects(
      helpers.inspectCustomSoundFile(file),
      error => error?.code === 'too-long',
    )
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else Object.defineProperty(globalThis, 'window', previousWindow)
  }
})

test('custom sound player decodes and plays the stored sound', async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  let started = 0
  const sources = []
  class FakeAudioContext {
    constructor() {
      this.state = 'running'
      this.currentTime = 0
    }
    createGain() {
      return { gain: { value: 0, setValueAtTime() {} }, connect() {}, disconnect() {} }
    }
    createBufferSource() {
      const source = {
        buffer: null,
        connect() {},
        start() { source.started = true; started += 1 },
        stop() { source.stopped = true },
      }
      sources.push(source)
      return source
    }
    async decodeAudioData() { return { duration: 0.5 } }
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: { AudioContext: FakeAudioContext },
  })
  try {
    const customSoundStore = {
      getSnapshot: () => ({
        status: 'ready',
        sounds: [
          {
            id: 'tone',
            blob: new Blob(['audio'], { type: 'audio/wav' }),
            name: 'tone.wav',
            size: 5,
            duration: 0.5,
            type: 'audio/wav',
          },
          {
            id: 'second',
            blob: new Blob(['second'], { type: 'audio/wav' }),
            name: 'second.wav',
            size: 6,
            duration: 0.5,
            type: 'audio/wav',
          },
        ],
      }),
      load: async () => {},
    }
    const player = helpers.createSoundPlayer(customSoundStore)
    assert.deepEqual(player.getSnapshot(), [])
    player.play('custom:tone')
    await new Promise(resolve => setTimeout(resolve, 20))
    player.play('custom:second')
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.equal(started, 2)
    assert.deepEqual(player.getSnapshot(), ['custom:tone', 'custom:second'])
    assert.equal(sources[0].stopped, undefined)
    assert.equal(sources[1].stopped, undefined)
    sources[0].onended?.()
    assert.deepEqual(player.getSnapshot(), ['custom:second'])
    player.stop('custom:tone')
    assert.equal(sources[0].stopped, true)
    assert.equal(sources[1].stopped, undefined)
    assert.deepEqual(player.getSnapshot(), ['custom:second'])
    player.stop()
    assert.deepEqual(player.getSnapshot(), [])
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else Object.defineProperty(globalThis, 'window', previousWindow)
  }
})

test('custom sound manager uses native input, button, and icon primitives', () => {
  assert.match(source, /function CustomSoundManager/)
  assert.match(source, /primitives\?\.Input/)
  assert.match(source, /primitives\?\.IconTrashOutlineRegular/)
  assert.match(source, /primitives\?\.IconChevronRightOutlineRegular/)
  assert.match(source, /primitives\?\.IconEditOutlineRegular/)
  assert.match(source, /primitives\?\.IconStopFillRegular/)
  assert.match(source, /soundManageTitle/)
  assert.match(source, /customSoundStore\.rename/)
  assert.match(source, /customSoundStore\.remove/)
  assert.match(source, /multiple: true/)
  assert.match(source, /\.sf-custom-sound-name \{.*text-overflow:ellipsis; white-space:nowrap;/)
  assert.match(source, /grid-template-areas:"name edit play delete" "meta meta meta meta"/)
  assert.ok(source.includes('source.onended = () => { clearPlayback(playback) }'))
  assert.equal(source.includes('presetDurations'), false)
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
  const sentence = "Hi! I'm here and ready to help. What would you like to work on?"
  const phrase = helpers.normalizedMatchRanges(sentence, ['you', 'like', 'to', 'work', 'on'])
  assert.equal(phrase.length, 1)
  assert.equal(sentence.slice(phrase[0].start, phrase[0].end), 'you like to work on')
  assert.equal(helpers.normalizedMatchRanges('alpha one beta two', ['alpha', 'beta']).length, 0)
  assert.equal(helpers.normalizedMatchRanges('alpha beta and alpha beta', ['alpha', 'beta']).length, 2)
})

test('finds a tool-result node by the nested root sequence and clears the highlight after the pulse', () => {
  const child = { seq: 14, subCalls: [] }
  const root = { kind: 'tool-result', seq: 12, subCalls: [child] }
  const node = { key: 'tool-node', anchorSeq: 10, data: { root } }
  const snapshot = { nodes: { values: () => [node] } }
  assert.equal(helpers.findNodeForSeq(snapshot, 12), node)
  assert.equal(helpers.findNodeForSeq(snapshot, 14), node)
  assert.equal(helpers.findNodeForSeq(snapshot, 10), node)
  assert.equal(source.includes('is-navigation'), false)
  assert.equal(source.includes('navigationOpen'), false)
  assert.ok(source.includes('if (!cancelled) setHighlight(null)'))
  assert.ok(source.includes('key: `sf-highlight-${highlight.seq}-${highlight.occurrenceIndex}-${index}`'))
})
