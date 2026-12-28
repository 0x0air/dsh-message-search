import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  countOccurrences,
  countPreferredMatches,
  createSessionFinder,
  inject as hostInject,
  markdownToPlainText,
  normalizeQuery,
  parseQueryTerms,
} from '../index.js'

const OWNER = { principal: { kind: 'owner' } }
const OTHER = { principal: { kind: 'guest' } }
const waitForCacheWrite = () => new Promise(resolve => setTimeout(resolve, 400))

test('declares both connection and webServer for its RPC channel', () => {
  assert.ok(hostInject.includes('connection'))
  assert.ok(hostInject.includes('webServer'))
})

function fixture() {
  const docs = {
    'session-1': [
      { seq: 2, time: 100, type: 'user/message', text: '请帮我搜索会话里的关键词，并定位到具体那句话。' },
      { seq: 5, time: 200, type: 'assistant/message', text: '可以。Hello   Session Finder 会搜索全部会话。' },
    ],
    'session-2': [
      { seq: 1, time: 300, type: 'assistant/message', text: 'Another Session Finder note without the Chinese phrase.' },
    ],
  }
  const records = [
    {
      header: { id: 'session-1', cwd: 'C:\\work\\alpha', createdAt: 100 },
      live: false,
      persisted: true,
    },
    {
      header: { id: 'session-2', cwd: '/home/user/beta', createdAt: 200 },
      live: false,
      persisted: true,
    },
  ]
  const titles = { 'session-1': 'Alpha notes' }
  const counts = { list: 0, surface: 0, title: 0 }
  const corrupt = new Set()
  const liveSessions = new Map()
  const eventOf = (doc) => ({
    type: doc.type,
    seq: doc.seq,
    time: doc.time,
    data: doc.type === 'user/message'
      ? { content: [{ type: 'text', text: doc.text }] }
      : { message: { content: [{ type: 'text', text: doc.text }] } },
  })
  const surfaceOf = (sessionId) => ({
    session: { id: sessionId },
    events: (docs[sessionId] ?? []).map(eventOf),
    capturedThroughSeq: (docs[sessionId] ?? []).at(-1)?.seq ?? null,
  })
  const query = {
    async listSessions() {
      counts.list += 1
      return records
    },
    async readSurface(sessionId) {
      counts.surface += 1
      if (corrupt.has(sessionId)) throw new Error('corrupt log')
      return surfaceOf(sessionId)
    },
    async readTitleSnapshots(ids) {
      counts.title += 1
      return ids.map((sessionId) => ({
        sessionId,
        status: 'fulfilled',
        value: {
          session: { header: { id: sessionId } },
          ...(titles[sessionId] === undefined ? {} : { title: { title: titles[sessionId] } }),
        },
      }))
    },
  }
  const finder = createSessionFinder({
    get(name) {
      if (name === 'sessionQuery') return query
      if (name === 'sessions') return { get: id => liveSessions.get(id) }
      return undefined
    },
  })
  return { docs, records, titles, counts, corrupt, query, finder, liveSessions, eventOf }
}

test('searches Chinese substrings across sessions and returns exact message coordinates', async () => {
  const { finder } = fixture()
  const result = await finder.handle('search', { query: '搜索' }, undefined, OWNER)
  assert.equal(result.ok, true)
  assert.equal(result.value.total, 2)
  assert.equal(result.value.items.length, 2)
  assert.equal(result.value.sort, 'session-first-time-desc')
  const first = result.value.items[0]
  assert.equal(first.sessionId, 'session-1')
  assert.equal(first.seq, 5)
  assert.equal(first.role, 'assistant')
  assert.equal(first.sessionTitle, 'Alpha notes')
  assert.match(first.snippet, /搜索/)
  assert.equal(result.value.items[1].seq, 2)
  assert.equal(result.value.items[1].role, 'user')
  assert.equal(result.value.items.some(item => item.sessionId === 'session-2'), false)
})

test('normalizes case, full-width characters, and whitespace runs', async () => {
  const { finder } = fixture()
  const result = await finder.handle('search', { query: '  HELLO   session finder ' }, undefined, OWNER)
  assert.equal(result.ok, true)
  assert.equal(result.value.total, 1)
  assert.equal(result.value.items[0].sessionId, 'session-1')
  assert.match(result.value.items[0].snippet, /Hello\s+Session Finder/i)
  const both = await finder.handle('search', { query: 'session finder' }, undefined, OWNER)
  assert.equal(both.value.total, 2)
  assert.equal(both.value.items[0].sessionId, 'session-2')
  assert.equal(both.value.items[1].sessionId, 'session-1')
  assert.equal(normalizeQuery('  ＡＢＣ   def  '), 'abc def')
})

test('matches Markdown text without requiring the formatting markers', async () => {
  const { finder, docs } = fixture()
  const source = '**规则可能被误删或被打包/系统重排覆盖**，一旦失效你未必知道'
  docs['session-1'].push({ seq: 30, time: 999, type: 'assistant/message', text: source })
  const plain = '规则可能被误删或被打包/系统重排覆盖，一旦失效你未必知道'
  const result = await finder.handle('search', { query: plain }, undefined, OWNER)
  assert.equal(result.ok, true)
  assert.equal(result.value.total, 1)
  const item = result.value.items[0]
  assert.equal(item.seq, 30)
  assert.equal(item.snippet.includes('**'), false)
  assert.match(item.snippet, /规则可能被误删/)
  assert.match(item.snippetMarkdown, /\*\*规则可能/)
  assert.equal('markdown' in item, false)
  assert.equal('preview' in item, false)
  const preview = await finder.handle(
    'preview',
    { sessionId: 'session-1', seq: 30, docKind: 'message', query: plain },
    undefined,
    OWNER,
  )
  assert.equal(preview.ok, true)
  assert.equal(preview.value.render, 'markdown')
  assert.equal(preview.value.markdown, source)
  assert.match(preview.value.preview, /规则可能被误删/)
  assert.equal(markdownToPlainText(source), plain)

  const marked = await finder.handle('search', { query: '**规则可能被误删或被打包/系统重排覆盖**' }, undefined, OWNER)
  assert.equal(marked.ok, true)
  assert.equal(marked.value.plainQuery, '规则可能被误删或被打包/系统重排覆盖')
  assert.equal(marked.value.items[0].seq, 30)
  assert.equal(markdownToPlainText('> 引用 `code_x` 和 [链接](https://example.com)'), '引用 code_x 和 链接')
})

test('formatted queries require the matching Markdown formatting', async () => {
  const { finder, docs } = fixture()
  docs['session-1'].push(
    { seq: 31, time: 1001, type: 'assistant/message', text: '这是 **全部五个** 地址' },
    { seq: 32, time: 1002, type: 'assistant/message', text: '这里有全部五个地址' },
    { seq: 33, time: 1003, type: 'assistant/message', text: '代码 `**全部五个**` 字面' },
    { seq: 34, time: 1004, type: 'assistant/message', text: '更长的 **这里有全部五个地址** 粗体' },
  )
  const plain = await finder.handle('search', { query: '全部五个' }, undefined, OWNER)
  assert.equal(plain.ok, true)
  assert.equal(plain.value.total, 4)
  assert.deepEqual(plain.value.items.map(item => item.seq).sort((a, b) => a - b), [31, 32, 33, 34])

  const bold = await finder.handle('search', { query: '**全部五个**' }, undefined, OWNER)
  assert.equal(bold.ok, true)
  assert.equal(bold.value.total, 1)
  assert.equal(bold.value.items[0].seq, 31)
  assert.match(bold.value.items[0].snippetMarkdown, /\*\*全部五个\*\*/)

  const code = await finder.handle('search', { query: '`**全部五个**`' }, undefined, OWNER)
  assert.equal(code.ok, true)
  assert.equal(code.value.total, 1)
  assert.equal(code.value.items[0].seq, 33)
})

test('limits session scope and falls back to the workspace name for a missing title', async () => {
  const { finder } = fixture()
  const scoped = await finder.handle(
    'search',
    { query: 'Session Finder', scope: 'session', sessionId: 'session-2' },
    undefined,
    OWNER,
  )
  assert.equal(scoped.ok, true)
  assert.equal(scoped.value.sessionCount, 1)
  assert.equal(scoped.value.total, 1)
  assert.equal(scoped.value.items[0].sessionTitle, 'beta')
})

test('validates requests and restricts the channel to the local owner', async () => {
  const { finder } = fixture()
  assert.equal((await finder.handle('search', { query: '搜索' }, undefined, OTHER)).error.code, 'forbidden')
  assert.equal((await finder.handle('search', { query: '' }, undefined, OWNER)).error.code, 'bad-request')
  assert.equal((await finder.handle('search', { query: 'x'.repeat(201) }, undefined, OWNER)).error.code, 'bad-request')
  assert.equal((await finder.handle('search', { query: '搜索', limit: 101 }, undefined, OWNER)).ok, true)
  assert.equal((await finder.handle('search', { query: 'ok', limit: 0 }, undefined, OWNER)).error.code, 'bad-request')
  assert.equal((await finder.handle('search', { query: 'ok', offset: -1 }, undefined, OWNER)).error.code, 'bad-request')
  assert.equal((await finder.handle('search', { query: 'ok', scope: 'session' }, undefined, OWNER)).error.code, 'bad-request')
  assert.equal((await finder.handle('preview', {
    sessionId: 'missing', seq: 1, docKind: 'message', query: 'ok',
  }, undefined, OWNER)).error.code, 'not-found')
  assert.equal((await finder.handle('other', {}, undefined, OWNER)).error.code, 'not-found')
})

test('paginates past 100 results and keeps full message bodies out of list responses', async () => {
  const { finder, docs } = fixture()
  docs['session-1'] = Array.from({ length: 137 }, (_, index) => ({
    seq: index + 1,
    time: 1000 + index,
    type: 'assistant/message',
    text: `第 ${index + 1} 条结果 needle`,
  }))
  const all = await finder.handle('search', { query: 'needle', limit: 137, offset: 0 }, undefined, OWNER)
  assert.equal(all.ok, true)
  assert.equal(all.value.total, 137)
  assert.equal(all.value.items.length, 137)
  assert.equal(all.value.hasMore, false)

  const first = await finder.handle('search', { query: 'needle', limit: 30, offset: 0 }, undefined, OWNER)
  assert.equal(first.ok, true)
  assert.equal(first.value.items.length, 30)
  assert.equal(first.value.offset, 0)
  assert.equal(first.value.nextOffset, 30)
  assert.equal(first.value.hasMore, true)
  const ids = new Set(first.value.items.map(item => item.id))
  for (const item of first.value.items) {
    assert.equal('markdown' in item, false)
    assert.equal('preview' in item, false)
  }
  let offset = first.value.nextOffset
  let pages = 1
  while (true) {
    const page = await finder.handle('search', { query: 'needle', limit: 30, offset }, undefined, OWNER)
    assert.equal(page.ok, true)
    for (const item of page.value.items) {
      ids.add(item.id)
      assert.equal('markdown' in item, false)
      assert.equal('preview' in item, false)
    }
    pages += 1
    if (!page.value.hasMore) {
      assert.equal(page.value.nextOffset, 137)
      break
    }
    offset = page.value.nextOffset
  }
  assert.equal(ids.size, 137)
  assert.equal(pages, 5)
})

test('reuses cold session documents and refreshes live sessions on the next search', async () => {
  const { finder, counts, records, docs } = fixture()
  await finder.handle('search', { query: '搜索' }, undefined, OWNER)
  assert.equal(counts.surface, 2)

  await finder.handle('search', { query: '搜索' }, undefined, OWNER)
  assert.equal(counts.surface, 2, 'cold session documents should come from the cache')

  records[1].live = true
  docs['session-2'].push({ seq: 9, time: 400, type: 'user/message', text: '新消息也会被搜索。' })
  const refreshed = await finder.handle('search', { query: '新消息' }, undefined, OWNER)
  assert.equal(refreshed.ok, true)
  assert.equal(refreshed.value.items[0].seq, 9)
  assert.equal(counts.surface, 3)
})

test('refreshes a live session from its in-memory surface without a full log read', async () => {
  const { finder, records, docs, counts, liveSessions, eventOf } = fixture()
  records[1].live = true
  const live = {
    seq: 2,
    surface: { nodes: [1], replaceGeneration: 0 },
    eventAt(seq) {
      const doc = docs['session-2'].find(item => item.seq === seq)
      return doc === undefined ? undefined : eventOf(doc)
    },
    async readEvents(from, to) {
      return docs['session-2']
        .filter(doc => (from === undefined || doc.seq >= from) && (to === undefined || doc.seq < to))
        .map(eventOf)
    },
  }
  liveSessions.set('session-2', live)
  const before = await finder.handle('search', { query: 'Session Finder' }, undefined, OWNER)
  assert.equal(before.ok, true)
  assert.equal(before.value.items.some(item => item.sessionId === 'session-2'), true)
  const surfacesAfterFirst = counts.surface
  assert.equal(surfacesAfterFirst, 1, 'only the cold session needs readSurface')

  docs['session-2'].push({ seq: 10, time: 600, type: 'assistant/message', text: '刚刚追加的新回复。' })
  live.seq = 11
  live.surface.nodes = [1, 10]
  const after = await finder.handle('search', { query: '刚刚追加' }, undefined, OWNER)
  assert.equal(after.ok, true)
  assert.equal(after.value.items[0].seq, 10)
  assert.equal(counts.surface, surfacesAfterFirst, 'live refresh stays in memory')
  assert.equal(after.value.stats.liveIncremental, 1)
})

test('indexes only visible message text blocks, not tool-call arguments', async () => {
  const { finder, query } = fixture()
  const original = query.readSurface
  query.readSurface = async (sessionId) => {
    if (sessionId !== 'session-1') return original(sessionId)
    return {
      session: { id: sessionId },
      events: [{
        type: 'assistant/message', seq: 12, time: 500,
        data: { message: { content: [
          { type: 'reasoning', text: 'hidden reasoning needle' },
          { type: 'tool-call', id: 'call-1', name: 'write', arguments: '{"path":"needle.txt"}' },
          { type: 'text', text: '只有这段正文可以被搜索。' },
        ] } },
      }],
    }
  }
  const hidden = await finder.handle('search', { query: 'needle' }, undefined, OWNER)
  assert.equal(hidden.ok, true)
  assert.equal(hidden.value.total, 0)
  const visible = await finder.handle('search', { query: '正文' }, undefined, OWNER)
  assert.equal(visible.value.total, 1)
  assert.equal(visible.value.items[0].seq, 12)
})

test('supports role filters and an explicit warm endpoint', async () => {
  const { finder, counts } = fixture()
  const warmed = await finder.handle('warm', {}, undefined, OWNER)
  assert.equal(warmed.ok, true)
  assert.equal(warmed.value.ready, true)
  assert.equal(counts.surface, 2)

  const all = await finder.handle('search', { query: '搜索' }, undefined, OWNER)
  assert.equal(all.value.total, 2)
  assert.equal(all.value.role, 'all')

  const assistant = await finder.handle('search', { query: '搜索', role: 'assistant' }, undefined, OWNER)
  assert.equal(assistant.value.total, 1)
  assert.equal(assistant.value.items[0].role, 'assistant')

  const user = await finder.handle('search', { query: '搜索', role: 'user' }, undefined, OWNER)
  assert.equal(user.value.total, 1)
  assert.equal(user.value.items[0].role, 'user')

  const invalid = await finder.handle('search', { query: '搜索', role: 'system' }, undefined, OWNER)
  assert.equal(invalid.error.code, 'bad-request')
})

test('session name matches stay first and ignore the message role filter', async () => {
  const { finder, docs } = fixture()
  docs['session-1'].push({
    seq: 20, time: 999, type: 'assistant/message', text: 'Alpha also appears in a message.',
  })
  const result = await finder.handle('search', { query: 'Alpha', role: 'assistant' }, undefined, OWNER)
  assert.equal(result.ok, true)
  assert.equal(result.value.items[0].kind, 'session')
  assert.equal(result.value.items[0].sessionId, 'session-1')
  assert.equal(result.value.items[0].sessionTitle, 'Alpha notes')
  assert.equal(result.value.items.filter(item => item.kind === 'session').length, 1)
  const messageHits = result.value.items.filter(item => item.kind === 'message')
  assert.equal(messageHits.length, 1)
  assert.equal(messageHits[0].role, 'assistant')

  const userOnly = await finder.handle('search', { query: 'Alpha', role: 'user' }, undefined, OWNER)
  assert.equal(userOnly.value.items[0].kind, 'session')
  assert.equal(userOnly.value.items.some(item => item.kind === 'message'), false)
})

test('skips a corrupt cold session without failing the global search', async () => {
  const { finder, corrupt } = fixture()
  corrupt.add('session-2')
  const result = await finder.handle('search', { query: '搜索' }, undefined, OWNER)
  assert.equal(result.ok, true)
  assert.equal(result.value.total, 2)
  assert.equal(result.value.skippedSessions, 1)
})

test('returns a session error when the explicitly requested session cannot be read', async () => {
  const { finder, corrupt } = fixture()
  corrupt.add('session-2')
  const result = await finder.handle(
    'search',
    { query: 'Session', scope: 'session', sessionId: 'session-2' },
    undefined,
    OWNER,
  )
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'session-unavailable')
})

test('handles missing sessions and a missing query service', async () => {
  const { finder } = fixture()
  const missing = await finder.handle(
    'search',
    { query: 'x', scope: 'session', sessionId: 'session-missing' },
    undefined,
    OWNER,
  )
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, 'session-not-found')

  const noService = createSessionFinder({ get: () => undefined })
  const unavailable = await noService.handle('search', { query: 'x' }, undefined, OWNER)
  assert.equal(unavailable.error.code, 'unavailable')
})

test('occurrence helper is literal and bounded', () => {
  assert.equal(countOccurrences('aaaaa', 'aa'), 2)
  assert.equal(countOccurrences('abc', ''), 0)
  assert.equal(countPreferredMatches('ready to help. you like to work on', ['you', 'like', 'to', 'work', 'on']), 1)
  assert.equal(countPreferredMatches('abc abc abc', ['ab', 'bc']), 0)
  assert.equal(countPreferredMatches('ab bc and ab bc', ['ab', 'bc']), 2)
})

test('parses AND terms, quoted phrases, and Markdown-aware terms', () => {
  assert.deepEqual(parseQueryTerms('alpha   beta').map(term => term.plain), ['alpha', 'beta'])
  assert.deepEqual(parseQueryTerms('"alpha beta" gamma').map(term => term.plain), ['alpha beta', 'gamma'])
  assert.deepEqual(parseQueryTerms('“中文 短语”').map(term => term.plain), ['中文 短语'])
  const marked = parseQueryTerms('**bold** plain')
  assert.equal(marked.length, 2)
  assert.equal(marked[0].formatted, true)
  assert.equal(marked[0].plain, 'bold')
  assert.equal(marked[1].formatted, false)
})

test('requires every whitespace-separated term and honors quoted phrases', async () => {
  const { finder, docs } = fixture()
  docs['session-1'].push({ seq: 40, time: 1200, type: 'assistant/message', text: 'alpha one beta two' })
  docs['session-1'].push({
    seq: 41,
    time: 1201,
    type: 'assistant/message',
    text: "Hi! I'm here and ready to help. What would you like to work on?",
  })
  const and = await finder.handle('search', { query: 'alpha beta' }, undefined, OWNER)
  assert.equal(and.ok, true)
  assert.equal(and.value.items.some(item => item.seq === 40), true)
  assert.deepEqual(and.value.terms, ['alpha', 'beta'])
  const phrase = await finder.handle('search', { query: '"alpha one"' }, undefined, OWNER)
  assert.equal(phrase.value.items[0].seq, 40)
  const wrongOrder = await finder.handle('search', { query: '"beta alpha"' }, undefined, OWNER)
  assert.equal(wrongOrder.value.total, 0)
  const phrasePreferred = await finder.handle('search', { query: 'you like to work on' }, undefined, OWNER)
  const phraseHit = phrasePreferred.value.items.find(item => item.seq === 41)
  assert.ok(phraseHit)
  assert.equal(phraseHit.matchCount, 1)
  assert.match(phraseHit.snippet, /you like to work on/)
})

test('filters messages by time and workspace while keeping session-name matches', async () => {
  const { finder } = fixture()
  const timed = await finder.handle('search', { query: 'Session Finder', timeFrom: 250, timeTo: 400 }, undefined, OWNER)
  assert.equal(timed.ok, true)
  assert.equal(timed.value.total, 1)
  assert.equal(timed.value.items[0].sessionId, 'session-2')
  const none = await finder.handle('search', { query: 'Session Finder', timeFrom: 1, timeTo: 150 }, undefined, OWNER)
  assert.equal(none.value.total, 0)
  const alpha = await finder.handle('search', { query: 'Session Finder', workspace: 'C:\\work\\alpha' }, undefined, OWNER)
  assert.equal(alpha.value.total, 1)
  assert.equal(alpha.value.items[0].sessionId, 'session-1')
  const title = await finder.handle('search', { query: 'Alpha', timeFrom: 999999 }, undefined, OWNER)
  assert.equal(title.ok, true)
  assert.equal(title.value.items[0].kind, 'session')
  const outside = await finder.handle('search', { query: 'Alpha', workspace: '/home/user/beta' }, undefined, OWNER)
  assert.equal(outside.value.total, 0)
})

test('excludes archived session ids from results, totals, and session counts', async () => {
  const { finder } = fixture()
  const all = await finder.handle('search', { query: 'Session Finder' }, undefined, OWNER)
  assert.equal(all.value.total, 2)
  assert.equal(all.value.sessionCount, 2)

  const visible = await finder.handle(
    'search', { query: 'Session Finder', excludeSessionIds: ['session-1', 'session-1'] }, undefined, OWNER,
  )
  assert.equal(visible.ok, true)
  assert.equal(visible.value.total, 1)
  assert.equal(visible.value.sessionCount, 1)
  assert.deepEqual(visible.value.items.map(item => item.sessionId), ['session-2'])

  const invalid = await finder.handle(
    'search', { query: 'Session Finder', excludeSessionIds: 'session-1' }, undefined, OWNER,
  )
  assert.equal(invalid.ok, false)
  assert.equal(invalid.error.code, 'bad-request')
})

test('searches tool output, reasoning, and attachment names only when enabled', async () => {
  const { finder, query } = fixture()
  const original = query.readSurface
  query.readSurface = async (sessionId) => {
    if (sessionId !== 'session-1') return original(sessionId)
    return {
      session: { id: sessionId },
      capturedThroughSeq: 4,
      events: [
        {
          type: 'user/message', seq: 1, time: 100,
          data: { content: [
            { type: 'text', text: 'question needle' },
            { type: 'file', attachment: { attachmentId: 'a1', name: 'needle-report.pdf', bytes: 1 } },
            { type: 'image', attachment: { attachmentId: 'a2', name: 'diagram.png', mediaType: 'image/png', bytes: 1, width: 1, height: 1 } },
          ] },
        },
        {
          type: 'assistant/message', seq: 2, time: 200,
          data: { message: { content: [
            { type: 'reasoning', text: 'hidden reasoning needle' },
            { type: 'text', text: 'answer needle' },
          ] } },
        },
        {
          type: 'tool/call', seq: 3, time: 300,
          data: { callId: 'call-1', name: 'read_file', arguments: '{"path":"needle.txt"}' },
        },
        {
          type: 'tool/result', seq: 4, time: 400,
          data: { message: { toolCallId: 'call-1', content: [{ type: 'text', text: 'tool output needle' }] } },
        },
      ],
    }
  }
  const base = await finder.handle('search', { query: 'needle' }, undefined, OWNER)
  assert.equal(base.ok, true)
  assert.deepEqual([...new Set(base.value.items.map(item => item.docKind))], ['message'])
  assert.equal(base.value.items.length, 2)
  const tool = await finder.handle('search', { query: 'needle', content: { tool: true } }, undefined, OWNER)
  assert.equal(tool.value.total, 4)
  assert.equal(tool.value.items.filter(item => item.docKind === 'tool').length, 2)
  const reasoning = await finder.handle('search', { query: 'needle', content: { reasoning: true } }, undefined, OWNER)
  assert.equal(reasoning.value.total, 3)
  assert.equal(reasoning.value.items.filter(item => item.docKind === 'reasoning').length, 1)
  const files = await finder.handle('search', { query: 'needle', content: { files: true } }, undefined, OWNER)
  assert.equal(files.value.total, 3)
  assert.equal(files.value.items.filter(item => item.docKind === 'file').length, 1)
  const userOnly = await finder.handle(
    'search', { query: 'needle', role: 'user', content: { tool: true, reasoning: true } }, undefined, OWNER,
  )
  assert.equal(userOnly.value.total, 1)
  assert.equal(userOnly.value.items[0].role, 'user')
})

test('keeps optional content out of the cache and reloads it on demand', async () => {
  const { query, records, counts, liveSessions, finder: original } = fixture()
  original.dispose()
  const originalRead = query.readSurface
  query.readSurface = async (sessionId) => {
    if (sessionId !== 'session-1') return originalRead(sessionId)
    return {
      session: { id: sessionId },
      capturedThroughSeq: 4,
      events: [
        {
          type: 'user/message', seq: 1, time: 100,
          data: { content: [
            { type: 'text', text: 'question needle' },
            { type: 'file', attachment: { attachmentId: 'a1', name: 'needle-report.pdf', bytes: 1 } },
          ] },
        },
        {
          type: 'assistant/message', seq: 2, time: 200,
          data: { message: { content: [
            { type: 'reasoning', text: 'hidden reasoning needle' },
            { type: 'text', text: 'answer needle' },
          ] } },
        },
        {
          type: 'tool/call', seq: 3, time: 300,
          data: { callId: 'call-1', name: 'read_file', arguments: '{"path":"needle.txt"}' },
        },
        {
          type: 'tool/result', seq: 4, time: 400,
          data: { message: { toolCallId: 'call-1', content: [{ type: 'text', text: 'tool output needle' }] } },
        },
      ],
    }
  }
  const dir = await mkdtemp(join(tmpdir(), 'session-finder-optional-cache-'))
  const cachePath = join(dir, 'index.json')
  const revisions = new Map(records.map(record => [String(record.header.id), 'rev-1']))
  const makeFinder = () => createSessionFinder({
    get(name) {
      if (name === 'sessionQuery') return query
      if (name === 'sessions') return { get: id => liveSessions.get(id) }
      if (name === 'sessionPersistence') {
        return {
          async list() {
            return records.map(record => ({
              header: record.header,
              revision: revisions.get(String(record.header.id)),
            }))
          },
        }
      }
      return undefined
    },
  }, { cachePath })
  let second
  try {
    const first = makeFinder()
    await first.handle('warm', {}, undefined, OWNER)
    await waitForCacheWrite()
    first.dispose()
    const persisted = JSON.parse(await readFile(cachePath, 'utf8'))
    const persistedDocs = Object.values(persisted.sessions).flatMap(entry => entry.docs)
    assert.ok(persistedDocs.length > 0)
    assert.ok(persistedDocs.every(doc => doc.kind === 'message'))
    assert.equal(JSON.stringify(persisted).includes('hidden reasoning needle'), false)
    assert.equal(JSON.stringify(persisted).includes('tool output needle'), false)
    assert.equal(JSON.stringify(persisted).includes('needle-report.pdf'), false)
    const readsAfterWarm = counts.surface
    if (process.platform !== 'win32') {
      assert.equal((await stat(cachePath)).mode & 0o777, 0o600)
      assert.equal((await stat(dir)).mode & 0o777, 0o700)
    }

    persisted.sessions['session-1'].docs.push({
      seq: 99, time: 999, type: 'tool/call', kind: 'tool', role: 'assistant',
      text: 'legacy cached tool needle', toolName: 'read_file', toolKind: 'call',
    })
    await writeFile(cachePath, JSON.stringify(persisted), 'utf8')

    second = makeFinder()
    await second.handle('warm', {}, undefined, OWNER)
    await waitForCacheWrite()
    const sanitized = JSON.parse(await readFile(cachePath, 'utf8'))
    assert.equal(
      Object.values(sanitized.sessions).flatMap(entry => entry.docs).some(doc => doc.kind !== 'message'),
      false,
    )
    assert.equal(JSON.stringify(sanitized).includes('legacy cached tool needle'), false)
    assert.equal(
      counts.surface, readsAfterWarm,
      'a message-only cache should avoid surface reads before optional content is requested',
    )

    const before = counts.surface
    const found = await second.handle(
      'search', { query: 'needle', content: { tool: true, reasoning: true, files: true } }, undefined, OWNER,
    )
    assert.equal(found.ok, true)
    assert.equal(found.value.total, 6)
    assert.ok(counts.surface > before)
    assert.deepEqual(
      [...new Set(found.value.items.map(item => item.docKind))].sort(),
      ['file', 'message', 'reasoning', 'tool'],
    )
    await waitForCacheWrite()
    const afterSearch = JSON.parse(await readFile(cachePath, 'utf8'))
    assert.equal(
      Object.values(afterSearch.sessions).flatMap(entry => entry.docs).some(doc => doc.kind !== 'message'),
      false,
    )
  } finally {
    second?.dispose()
    await rm(dir, { recursive: true, force: true })
  }
})

test('cache writes use owner-only modes and exclusive temporary files', () => {
  const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  assert.match(source, /const CACHE_DIR_MODE = 0o700/)
  assert.match(source, /const CACHE_FILE_MODE = 0o600/)
  assert.match(source, /mode: CACHE_DIR_MODE/)
  assert.match(source, /mode: CACHE_FILE_MODE, flag: 'wx'/)
})

test('persists the index and reuses it until the persistence revision changes', async () => {
  const { query, records, counts, liveSessions, finder: original } = fixture()
  original.dispose()
  const dir = await mkdtemp(join(tmpdir(), 'session-finder-test-'))
  const cachePath = join(dir, 'index.json')
  const revisions = new Map(records.map(record => [String(record.header.id), 'rev-1']))
  const makeFinder = () => createSessionFinder({
    get(name) {
      if (name === 'sessionQuery') return query
      if (name === 'sessions') return { get: id => liveSessions.get(id) }
      if (name === 'sessionPersistence') {
        return {
          async list() {
            return records.map(record => ({
              header: record.header,
              revision: revisions.get(String(record.header.id)),
            }))
          },
        }
      }
      return undefined
    },
  }, { cachePath })
  try {
    const first = makeFinder()
    await first.handle('warm', {}, undefined, OWNER)
    await waitForCacheWrite()
    first.dispose()
    assert.equal(counts.surface, 2)
    const second = makeFinder()
    const warmed = await second.handle('warm', {}, undefined, OWNER)
    assert.equal(warmed.value.ready, true)
    assert.equal(counts.surface, 2, 'cache should avoid surface reads')
    const found = await second.handle('search', { query: '搜索' }, undefined, OWNER)
    assert.equal(found.value.total, 2)
    second.dispose()

    revisions.set('session-1', 'rev-2')
    const third = makeFinder()
    await third.handle('warm', {}, undefined, OWNER)
    assert.equal(counts.surface, 3, 'only the changed session is re-read')
    third.dispose()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('lists workspaces from the corpus', async () => {
  const { finder } = fixture()
  const response = await finder.handle('workspaces', {}, undefined, OWNER)
  assert.equal(response.ok, true)
  assert.deepEqual(response.value.workspaces.map(item => item.name).sort(), ['alpha', 'beta'])
  assert.equal(response.value.workspaces.find(item => item.name === 'alpha').count, 1)
})

test('excludes non-user context injections from message results', async () => {
  const { query, finder } = fixture()
  const original = query.readSurface
  query.readSurface = async (sessionId) => {
    if (sessionId !== 'session-1') return original(sessionId)
    return {
      session: { id: sessionId },
      capturedThroughSeq: 2,
      events: [
        { type: 'user/message', seq: 1, time: 100, surfaceOp: 'append',
          data: { content: [{ type: 'text', text: '真正的人工输入 keyword' }], source: { kind: 'user' } } },
        { type: 'user/message', seq: 2, time: 200, surfaceOp: 'append',
          data: { content: [{ type: 'text', text: '系统注入 keyword 不在我的消息里' }], source: { kind: 'skill-catalog' } } },
      ],
    }
  }
  const all = await finder.handle('search', { query: 'keyword' }, undefined, OWNER)
  assert.equal(all.ok, true)
  assert.equal(all.value.total, 1)
  assert.equal(all.value.items[0].seq, 1)
  const mine = await finder.handle('search', { query: 'keyword', role: 'user' }, undefined, OWNER)
  assert.equal(mine.value.total, 1)
  assert.equal(mine.value.items[0].seq, 1)
})

test('treats quotes inside code-like text as literals and keeps unmatched quotes', () => {
  assert.equal(parseQueryTerms('console.log("hello")')[0].plain, 'console.log("hello")')
  assert.equal(parseQueryTerms('twox128("Session")')[0].plain, 'twox128("Session")')
  assert.deepEqual(parseQueryTerms('"alpha beta" gamma').map(term => term.plain), ['alpha beta', 'gamma'])
  assert.deepEqual(parseQueryTerms('"alpha beta').map(term => term.plain), ['"alpha beta'])
})

test('searches quoted code and raw Markdown literals through the fallback', async () => {
  const { finder, docs } = fixture()
  docs['session-1'].push({ seq: 41, time: 1300, type: 'assistant/message', text: 'Run console.log("hello") to debug.' })
  docs['session-1'].push({ seq: 42, time: 1301, type: 'assistant/message', text: 'value = 12*34*56' })
  const quoted = await finder.handle('search', { query: 'console.log("hello")' }, undefined, OWNER)
  assert.equal(quoted.ok, true)
  assert.equal(quoted.value.total, 1)
  assert.equal(quoted.value.items[0].seq, 41)
  const math = await finder.handle('search', { query: '34*56' }, undefined, OWNER)
  assert.equal(math.ok, true)
  assert.equal(math.value.total, 1)
  assert.equal(math.value.items[0].seq, 42)
  assert.match(math.value.items[0].snippet, /34\*56/)
  assert.equal(math.value.items[0].render, 'plain')
  assert.equal(math.value.items[0].snippetMarkdown, null)
})

test('centres NFKC-equivalent snippets on the matched text and counts complete phrase occurrences', async () => {
  const { finder, docs } = fixture()
  docs['session-1'].push({ seq: 43, time: 1400, type: 'assistant/message', text: 'A'.repeat(300) + '第①条规则很重要' })
  docs['session-1'].push({ seq: 44, time: 1401, type: 'assistant/message', text: 'abc abc abc' })
  const nfkc = await finder.handle('search', { query: '第1条规则' }, undefined, OWNER)
  assert.equal(nfkc.ok, true)
  assert.equal(nfkc.value.total, 1)
  assert.match(nfkc.value.items[0].snippet, /第①条规则/)
  assert.equal(nfkc.value.items[0].matchCount, 1)
  const overlap = await finder.handle('search', { query: 'ab bc' }, undefined, OWNER)
  const hit = overlap.value.items.find(item => item.seq === 44)
  assert.ok(hit)
  assert.equal(hit.matchCount, 0)
})

test('formatted queries centre snippets on the formatted occurrence, not an earlier plain occurrence', async () => {
  const { finder, docs } = fixture()
  docs['session-1'].push({
    seq: 45, time: 1500, type: 'assistant/message',
    text: 'foo plain first ' + 'x'.repeat(700) + ' **foo** bold target',
  })
  const result = await finder.handle('search', { query: '**foo**' }, undefined, OWNER)
  assert.equal(result.ok, true)
  assert.equal(result.value.total, 1)
  assert.match(result.value.items[0].snippetMarkdown, /\*\*foo\*\* bold target/)
  assert.ok(result.value.items[0].snippetMarkdown.length < 700)
})

test('indexes tool call arguments for cold sessions via readSession and keeps tool names', async () => {
  const records = [{ header: { id: 'session-tools', cwd: '/work/tools' }, live: false, persisted: true }]
  const events = [
    { type: 'user/message', seq: 1, time: 100, surfaceOp: 'append',
      data: { content: [{ type: 'text', text: 'run a tool' }], source: { kind: 'user' } } },
    { type: 'tool/call', seq: 2, time: 200,
      data: { turn: 1, step: 1, callId: 'call-1', name: 'read_file', arguments: '{"path":"needle-arg.txt"}' } },
    { type: 'tool/result', seq: 3, time: 300, surfaceOp: 'append',
      data: { turn: 1, step: 1, message: { toolCallId: 'call-1', content: [{ type: 'text', text: 'result body needle' }] } } },
  ]
  const query = {
    async listSessions() { return records },
    async readSurface() { return { session: { id: 'session-tools' }, events: [events[0], events[2]], capturedThroughSeq: 3 } },
    async readSession() { return { session: { id: 'session-tools' }, events } },
    async readTitleSnapshots() { return [] },
  }
  const finder = createSessionFinder({ get: name => name === 'sessionQuery' ? query : undefined })
  const arg = await finder.handle('search', { query: 'needle-arg', content: { tool: true } }, undefined, OWNER)
  assert.equal(arg.ok, true)
  assert.equal(arg.value.total, 1)
  assert.equal(arg.value.items[0].docKind, 'tool')
  assert.equal(arg.value.items[0].toolKind, 'call')
  assert.equal(arg.value.items[0].toolName, 'read_file')
  const result = await finder.handle('search', { query: 'result body needle', content: { tool: true } }, undefined, OWNER)
  assert.equal(result.value.total, 1)
  assert.equal(result.value.items[0].toolKind, 'result')
  assert.equal(result.value.items[0].toolName, 'read_file')
  finder.dispose()
})

test('keeps live tool call names across incremental batches', async () => {
  const events = [
    { type: 'user/message', seq: 0, time: 100, surfaceOp: 'append',
      data: { content: [{ type: 'text', text: 'live tool session' }], source: { kind: 'user' } } },
    { type: 'tool/call', seq: 1, time: 110,
      data: { callId: 'call-a', name: 'read_file', arguments: '{"path":"a.txt"}' } },
    { type: 'tool/result', seq: 2, time: 120, surfaceOp: 'append',
      data: { message: { toolCallId: 'call-a', content: [{ type: 'text', text: 'first result' }] } } },
  ]
  const live = {
    seq: 3,
    surface: { nodes: [0, 2], replaceGeneration: 0 },
    async readEvents(from = 0, to = live.seq) {
      return events.filter(event => event.seq >= from && event.seq < to)
    },
  }
  const records = [{ header: { id: 'live-tools', cwd: '/work/live' }, live: true, persisted: true }]
  const query = {
    async listSessions() { return records },
    async readSurface() { throw new Error('live sessions should not readSurface') },
    async readTitleSnapshots() { return [] },
  }
  const finder = createSessionFinder({ get(name) {
    if (name === 'sessionQuery') return query
    if (name === 'sessions') return { get: id => id === 'live-tools' ? live : undefined }
  } })
  const first = await finder.handle('search', { query: 'a.txt', content: { tool: true } }, undefined, OWNER)
  assert.equal(first.value.items.find(item => item.docKind === 'tool' && item.toolKind === 'call')?.toolName, 'read_file')
  events.push({ type: 'tool/call', seq: 3, time: 130,
    data: { callId: 'call-b', name: 'write_file', arguments: '{"path":"b.txt"}' } })
  live.seq = 4
  await finder.handle('search', { query: 'live tool session', content: { tool: true } }, undefined, OWNER)
  events.push({ type: 'tool/result', seq: 4, time: 140, surfaceOp: 'append',
    data: { message: { toolCallId: 'call-b', content: [{ type: 'text', text: 'second result body' }] } } })
  live.seq = 5
  live.surface.nodes = [0, 2, 4]
  const second = await finder.handle('search', { query: 'second result body', content: { tool: true } }, undefined, OWNER)
  assert.equal(second.value.total, 1)
  assert.equal(second.value.items[0].toolName, 'write_file')
  assert.equal(second.value.items[0].toolKind, 'result')
  finder.dispose()
})
