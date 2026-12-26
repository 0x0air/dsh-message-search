import { performance } from 'node:perf_hooks'
import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const CHANNEL = '/session-finder'
const MAX_QUERY_LENGTH = 200
const DEFAULT_LIMIT = 30
const MAX_LIMIT = 100
const MAX_MATCH_COUNT = 50
// Bump when extracted documents change; v2 excludes non-user context injections.
const CACHE_VERSION = 2
const CACHE_DIR_MODE = 0o700
const CACHE_FILE_MODE = 0o600
const MAX_WORKSPACE_LENGTH = 4096

// connection.rpc.handle registers its channel through the plugin context's WebServer.
// Keep webServer injected: DSH 0.3.0-rc.5 requires it for generic RPC channels.
export const inject = ['connection', 'webServer']

/**
 * Register the authenticated Host channel that powers Session Finder.
 * @param {object} ctx - Host plugin context.
 */
export function apply(ctx) {
  const finder = createSessionFinder(ctx, { cachePath: defaultCachePath() })
  ctx.effect(() => () => finder.dispose(), 'session-finder: cache lifecycle')
  ctx.effect(
    () => ctx.connection.rpc.handle(
      CHANNEL,
      (endpoint, payload, signal, peer) => finder.handle(endpoint, payload, signal, peer),
    ),
    'session-finder: search channel',
  )
}

function defaultCachePath() {
  const home = process.env.DSH_HOME || join(homedir(), '.dsh')
  return join(home, 'storages', 'session-finder', `index-v${CACHE_VERSION}.json`)
}

class FinderError extends Error {
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'FinderError'
    this.code = code
    this.details = details
  }
}

/**
 * Build a search engine over DSH's concrete session-query reads.
 * Full-text FTS is optional in DSH profiles, so this keeps its own in-memory
 * message-text cache built from each session's current surface.
 * @param {object} ctx - Host context carrying an optional sessionQuery service.
 * @returns {{handle: Function, search: Function, refresh: Function}} Search engine.
 */
export function createSessionFinder(ctx, options = {}) {
  const docsBySession = new Map()
  const recordsById = new Map()
  const titles = new Map()
  const titleFetchedAt = new Map()
  const indexedSeq = new Map()
  const liveMeta = new Map()
  const docRevision = new Map()
  const optionalLoaded = new Set()
  const toolNamesBySession = new Map()
  const cachePath = options.cachePath ?? null
  let refreshPromise = null
  let refreshScope = null
  let skippedSessions = 0
  let cacheLoaded = false
  let cacheLoadPromise = null
  let cacheTimer = null
  let cacheWriteChain = Promise.resolve()
  let cacheDisposed = false
  let refreshStats = {
    liveReads: 0, surfaceReads: 0, liveIncremental: 0, liveRebuilds: 0, liveAvailable: false,
  }

  const queryService = () => {
    const get = typeof ctx.get === 'function' ? ctx.get.bind(ctx) : undefined
    return (get?.('sessionQuery')) ?? ctx.sessionQuery
  }

  const persistenceService = () => {
    const get = typeof ctx.get === 'function' ? ctx.get.bind(ctx) : undefined
    return (get?.('sessionPersistence')) ?? ctx.sessionPersistence
  }

  async function ensureCacheLoaded() {
    if (cacheLoaded) return
    if (cacheLoadPromise !== null) {
      await cacheLoadPromise
      return
    }
    if (cachePath === null) {
      cacheLoaded = true
      return
    }
    cacheLoadPromise = (async () => {
      try {
        await fs.chmod(dirname(cachePath), CACHE_DIR_MODE).catch(() => {})
        const parsed = JSON.parse(await fs.readFile(cachePath, 'utf8'))
        await fs.chmod(cachePath, CACHE_FILE_MODE).catch(() => {})
        if (!isRecord(parsed) || parsed.version !== CACHE_VERSION || !isRecord(parsed.sessions)) return
        let droppedOptional = false
        for (const [id, entry] of Object.entries(parsed.sessions)) {
          if (!isRecord(entry) || typeof entry.revision !== 'string' || !Array.isArray(entry.docs)) continue
          const docs = []
          for (const raw of entry.docs) {
            if (!isRecord(raw) || !Number.isFinite(raw.seq) || !Number.isFinite(raw.time)
              || typeof raw.text !== 'string') continue
            if (raw.kind === 'tool' || raw.kind === 'reasoning' || raw.kind === 'file') {
              droppedOptional = true
              continue
            }
            docs.push(toIndexedDoc(raw))
          }
          docsBySession.set(id, docs)
          docRevision.set(id, entry.revision)
        }
        if (droppedOptional) scheduleCacheSave()
      } catch (error) {
        if (error?.code !== 'ENOENT') {
          console.warn('[session-finder] could not read index cache:', error)
        }
      }
    })()
    try {
      await cacheLoadPromise
    } finally {
      cacheLoaded = true
    }
  }

  async function readRevisions(signal) {
    const persistence = persistenceService()
    if (persistence === undefined || typeof persistence.list !== 'function') return null
    try {
      const snapshots = await persistence.list(signal === undefined ? undefined : { signal })
      if (!Array.isArray(snapshots)) return null
      const map = new Map()
      for (const snapshot of snapshots) {
        const id = snapshot?.header?.id
        if (id !== undefined && typeof snapshot.revision === 'string') {
          map.set(String(id), snapshot.revision)
        }
      }
      return map
    } catch (error) {
      if (signal?.aborted) throw error
      console.warn('[session-finder] could not read persistence revisions:', error)
      return null
    }
  }

  function scheduleCacheSave() {
    if (cachePath === null || cacheDisposed) return
    if (cacheTimer !== null) clearTimeout(cacheTimer)
    cacheTimer = setTimeout(() => {
      cacheTimer = null
      enqueueCacheWrite()
    }, 300)
    cacheTimer.unref?.()
  }

  function enqueueCacheWrite() {
    cacheWriteChain = cacheWriteChain.then(writeCache, writeCache)
    return cacheWriteChain
  }

  async function writeCache() {
    if (cachePath === null || cacheDisposed) return
    try {
      const sessions = {}
      for (const [id, docs] of docsBySession) {
        const revision = docRevision.get(id)
        if (typeof revision !== 'string') continue
        sessions[id] = {
          revision,
          docs: docs.filter(doc => doc.kind === 'message').map(toStoredDoc),
        }
      }
      const data = JSON.stringify({ version: CACHE_VERSION, savedAt: Date.now(), sessions })
      const cacheDir = dirname(cachePath)
      await fs.mkdir(cacheDir, { recursive: true, mode: CACHE_DIR_MODE })
      await fs.chmod(cacheDir, CACHE_DIR_MODE)
      const temporary = `${cachePath}.${process.pid}.${Date.now()}.${randomUUID()}.tmp`
      await fs.writeFile(temporary, data, { encoding: 'utf8', mode: CACHE_FILE_MODE, flag: 'wx' })
      await fs.chmod(temporary, CACHE_FILE_MODE)
      await fs.rename(temporary, cachePath)
    } catch (error) {
      console.warn('[session-finder] could not write index cache:', error)
    }
  }

  async function flushCache() {
    if (cachePath === null) return
    if (cacheTimer !== null) {
      clearTimeout(cacheTimer)
      cacheTimer = null
    }
    await enqueueCacheWrite()
  }

  function dispose() {
    cacheDisposed = true
    if (cacheTimer !== null) {
      clearTimeout(cacheTimer)
      cacheTimer = null
    }
  }

  async function handle(endpoint, payload, signal, peer) {
    try {
      if (peer?.principal?.kind !== 'owner') {
        throw new FinderError('forbidden', 'Session Finder is only available to the local owner.')
      }
      if (endpoint === 'warm') {
        return { ok: true, value: await warm(signal) }
      }
      if (endpoint === 'workspaces') {
        const query = queryService()
        if (query === undefined) {
          throw new FinderError('unavailable', 'Session search is unavailable because sessionQuery is not mounted.')
        }
        await ensureCorpus(query, signal, null)
        return { ok: true, value: { workspaces: listWorkspaces() } }
      }
      if (endpoint !== 'search') {
        throw new FinderError('not-found', `Unknown Session Finder endpoint: ${String(endpoint)}`)
      }
      const request = parseRequest(payload)
      const value = await search(request, signal)
      return { ok: true, value }
    } catch (error) {
      if (error instanceof FinderError) {
        return failure(error.code, error.message, error.details)
      }
      if (signal?.aborted) {
        return failure('aborted', 'Search was cancelled.')
      }
      console.warn('[session-finder] search failed:', error)
      return failure('search-failed', error instanceof Error ? error.message : String(error))
    }
  }

  async function search(request, signal) {
    const started = performance.now()
    const query = queryService()
    if (query === undefined) {
      throw new FinderError('unavailable', 'Session search is unavailable because sessionQuery is not mounted.')
    }

    const includeOptional = request.content.tool || request.content.reasoning || request.content.files
    await ensureCorpus(query, signal, request.scope === 'session' ? request.sessionId : null, includeOptional)
    if (request.scope === 'session' && !recordsById.has(request.sessionId)) {
      throw new FinderError('session-not-found', 'The requested session was not found.')
    }

    const scopedSessionIds = request.scope === 'session'
      ? [request.sessionId]
      : [...recordsById.keys()]
    const excludedSessionIds = new Set(request.excludeSessionIds)
    const sessionIds = (request.workspace === null
      ? scopedSessionIds
      : scopedSessionIds.filter(id => sameWorkspace(recordsById.get(id)?.header?.cwd, request.workspace))
    ).filter(id => !excludedSessionIds.has(id))
    await ensureTitles(query, sessionIds, signal)
    const sessionMatches = []
    if (!request.hasMarkdownFormatting) {
      for (const sessionId of sessionIds) {
        const record = recordsById.get(sessionId)
        const header = record?.header ?? {}
        const title = titles.get(sessionId) ?? displayBase(header.cwd) ?? ''
        if (title === '') continue
        const normalizedTitle = normalizeQuery(title)
        let matched = true
        for (const term of request.terms) {
          if (countOccurrences(normalizedTitle, term.plainNormalized) === 0) {
            matched = false
            break
          }
        }
        if (matched) {
          const count = countAlternationMatches(normalizedTitle, request.terms.map(term => term.plain))
          sessionMatches.push({ sessionId, title, count })
        }
      }
      sessionMatches.sort((left, right) => compareSessionHits(left, right, request.plainNormalizedQuery))
    }

    const matches = []
    let indexedDocs = 0

    for (const sessionId of sessionIds) {
      const docs = docsBySession.get(sessionId)
      if (docs === undefined) continue
      indexedDocs += docs.length
      for (const doc of docs) {
        if (!docIncluded(doc, request)) continue
        let matched = true
        let matchedViaRaw = false
        for (const term of request.terms) {
          const haystack = term.formatted ? doc.formattedSearchText : doc.searchText
          let found = countOccurrences(haystack, term.needle)
          if (found === 0 && !term.formatted) {
            found = countOccurrences(doc.rawSearchText ?? '', term.needle)
            if (found > 0) matchedViaRaw = true
          }
          if (found === 0) {
            matched = false
            break
          }
        }
        if (matched) {
          const count = countAlternationMatches(
            matchedViaRaw ? doc.rawSearchText ?? '' : doc.searchText,
            request.terms.map(term => term.plain),
          )
          matches.push({ sessionId, doc, count, matchedViaRaw })
        }
      }
    }

    matches.sort(compareMatches)
    const ordered = [
      ...sessionMatches.map(hit => ({ kind: 'session', ...hit })),
      ...matches.map(match => ({ kind: 'message', ...match })),
    ]
    const total = ordered.length
    const top = ordered.slice(0, request.limit)
    const items = top.map(entry => entry.kind === 'session'
      ? sessionResultOf(entry)
      : resultOf(entry, request))

    return {
      query: request.normalizedQuery,
      plainQuery: request.plainQuery,
      terms: request.terms.map(term => term.plain),
      scope: request.scope,
      sessionId: request.sessionId,
      role: request.role,
      timeFrom: request.timeFrom,
      timeTo: request.timeTo,
      workspace: request.workspace,
      content: request.content,
      sort: 'session-first-time-desc',
      items,
      total,
      hasMore: total > items.length,
      sessionCount: sessionIds.length,
      indexedDocs,
      skippedSessions,
      workspaces: listWorkspaces(),
      tookMs: Math.round((performance.now() - started) * 10) / 10,
      stats: refreshStats,
    }
  }

  async function refresh(signal) {
    const query = queryService()
    if (query === undefined) throw new FinderError('unavailable', 'sessionQuery is not mounted.')
    await ensureCorpus(query, signal, null)
    await ensureTitles(query, [...recordsById.keys()], signal)
    return {
      sessions: recordsById.size,
      docs: [...docsBySession.values()].reduce((total, docs) => total + docs.length, 0),
      skippedSessions,
    }
  }

  async function warm(signal) {
    const started = performance.now()
    const query = queryService()
    if (query === undefined) throw new FinderError('unavailable', 'sessionQuery is not mounted.')
    await ensureCorpus(query, signal, null)
    return {
      ready: true,
      sessions: recordsById.size,
      docs: [...docsBySession.values()].reduce((total, docs) => total + docs.length, 0),
      skippedSessions,
      tookMs: Math.round((performance.now() - started) * 10) / 10,
      stats: refreshStats,
    }
  }

  function optionalIsLoaded(onlySessionId) {
    if (onlySessionId !== null) return optionalLoaded.has(onlySessionId)
    for (const id of recordsById.keys()) {
      if (!optionalLoaded.has(id)) return false
    }
    return true
  }

  async function ensureCorpus(query, signal, onlySessionId, includeOptional = false) {
    while (refreshPromise !== null) {
      const activeScope = refreshScope
      try {
        await refreshPromise
        throwIfAborted(signal)
        const sameScope = onlySessionId === null || activeScope === null || activeScope === onlySessionId
        if (sameScope && (!includeOptional || optionalIsLoaded(onlySessionId))) return
      } catch {
        // The next caller retries with its own cancellation signal.
      }
      throwIfAborted(signal)
    }
    const task = refreshCorpus(query, signal, onlySessionId, includeOptional)
    refreshPromise = task
    refreshScope = onlySessionId
    try {
      return await task
    } finally {
      if (refreshPromise === task) {
        refreshPromise = null
        refreshScope = null
      }
    }
  }

  async function refreshCorpus(query, signal, onlySessionId, includeOptional) {
    await ensureCacheLoaded()
    const records = await query.listSessions(signal)
    throwIfAborted(signal)
    const revisions = await readRevisions(signal)
    const seen = new Set()
    for (const record of records) {
      const id = String(record.header.id)
      seen.add(id)
      recordsById.set(id, record)
    }
    let changed = false
    for (const id of [...recordsById.keys()]) {
      if (seen.has(id)) continue
      changed = true
      recordsById.delete(id)
      docsBySession.delete(id)
      titles.delete(id)
      titleFetchedAt.delete(id)
      indexedSeq.delete(id)
      liveMeta.delete(id)
      docRevision.delete(id)
      optionalLoaded.delete(id)
      toolNamesBySession.delete(id)
    }

    const liveSessions = typeof ctx.get === 'function' ? ctx.get('sessions') : undefined
    const liveOf = (id) => liveSessions?.get?.(id)
    const pending = records.filter((record) => {
      const id = String(record.header.id)
      if (onlySessionId !== null && id !== onlySessionId) return false
      if (includeOptional && !optionalLoaded.has(id)) return true
      const live = liveOf(id)
      if (live !== undefined) {
        if (!docsBySession.has(id)) return true
        const meta = liveMeta.get(id)
        return meta === undefined
          || meta.seq !== Number(live.seq)
          || meta.replaceGeneration !== Number(live.surface.replaceGeneration ?? 0)
      }
      if (!docsBySession.has(id)) return true
      if (revisions === null) {
        const recorded = docRevision.get(id)
        return recorded === undefined || typeof recorded === 'string' || record.live === true
      }
      return docRevision.get(id) !== revisions.get(id)
    })

    let skipped = 0
    const stats = {
      liveReads: 0, surfaceReads: 0, liveIncremental: 0, liveRebuilds: 0,
      liveAvailable: liveSessions !== undefined,
    }
    let cursor = 0
    const worker = async () => {
      for (;;) {
        throwIfAborted(signal)
        const index = cursor
        cursor += 1
        if (index >= pending.length) return
        const record = pending[index]
        const id = String(record.header.id)
        try {
          const live = liveOf(id)
          if (live !== undefined) {
            const liveSeq = Number(live.seq)
            const replaceGeneration = Number(live.surface.replaceGeneration ?? 0)
            const prior = liveMeta.get(id)
            if (prior !== undefined && docsBySession.has(id)
              && prior.replaceGeneration === replaceGeneration && prior.seq <= liveSeq) {
              if (prior.seq < liveSeq) {
                const newEvents = await live.readEvents(prior.seq, liveSeq)
                throwIfAborted(signal)
                const toolNames = toolNamesBySession.get(id) ?? new Map()
                const newDocs = extractDocsFromEvents(newEvents, toolNames).map(toIndexedDoc)
                if (toolNames.size > 0) toolNamesBySession.set(id, toolNames)
                if (newDocs.length > 0) {
                  docsBySession.set(id, (docsBySession.get(id) ?? []).concat(newDocs))
                }
              }
              stats.liveIncremental += 1
            } else {
              const allEvents = await live.readEvents()
              throwIfAborted(signal)
              const bySeq = new Map(allEvents.map(event => [Number(event.seq), event]))
              const surfaceEvents = live.surface.nodes.map(seq => bySeq.get(Number(seq))).filter(Boolean)
              const toolNames = buildToolNameMap(allEvents)
              const events = withSurfaceToolCalls(surfaceEvents, allEvents, toolNames)
              docsBySession.set(id, extractDocsFromEvents(events, toolNames).map(toIndexedDoc))
              toolNamesBySession.set(id, toolNames)
              stats.liveRebuilds += 1
            }
            optionalLoaded.add(id)
            docRevision.set(id, revisions?.get(id) ?? null)
            indexedSeq.set(id, liveSeq)
            liveMeta.set(id, { seq: liveSeq, replaceGeneration })
            stats.liveReads += 1
            changed = true
          } else {
            const surface = await query.readSurface(record.header.id)
            throwIfAborted(signal)
            const surfaceEvents = surface?.events ?? []
            let events = surfaceEvents
            let toolNames = new Map()
            if (includeOptional && typeof query.readSession === 'function') {
              const snapshot = await query.readSession(record.header.id)
              throwIfAborted(signal)
              const allEvents = snapshot?.events ?? []
              toolNames = buildToolNameMap(allEvents)
              events = withSurfaceToolCalls(surfaceEvents, allEvents, toolNames)
            }
            docsBySession.set(id, extractDocsFromEvents(events, toolNames).map(toIndexedDoc))
            if (toolNames.size > 0) toolNamesBySession.set(id, toolNames)
            if (includeOptional) optionalLoaded.add(id)
            docRevision.set(id, revisions?.get(id) ?? null)
            const capturedThrough = Number(surface.capturedThroughSeq ?? NaN)
            if (Number.isFinite(capturedThrough)) indexedSeq.set(id, capturedThrough + 1)
            else indexedSeq.delete(id)
            liveMeta.delete(id)
            stats.surfaceReads += 1
            changed = true
          }
        } catch (error) {
          if (signal?.aborted) throw error
          skipped += 1
          if (onlySessionId === id) {
            throw new FinderError(
              'session-unavailable',
              error instanceof Error ? error.message : 'The requested session could not be read.',
            )
          }
          if (!docsBySession.has(id)) {
            docsBySession.set(id, [])
            docRevision.set(id, null)
            changed = true
          }
          console.warn(`[session-finder] skipped session ${id}:`, error)
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, pending.length) }, worker))
    skippedSessions = skipped
    refreshStats = stats
    if (changed) scheduleCacheSave()
  }

  async function ensureTitles(query, sessionIds, signal) {
    const now = Date.now()
    const pending = sessionIds.filter((id) => {
      const last = titleFetchedAt.get(id)
      return last === undefined || (recordsById.get(id)?.live === true && now - last > 15000)
    })
    if (pending.length === 0) return
    try {
      const results = await query.readTitleSnapshots(pending, signal)
      throwIfAborted(signal)
      for (const result of results) {
        const id = String(result.sessionId ?? result.value?.session?.header?.id ?? '')
        if (id === '') continue
        const title = result.status === 'fulfilled' ? result.value?.title?.title : undefined
        if (typeof title === 'string' && title.trim() !== '') titles.set(id, title.trim())
        else titles.delete(id)
        titleFetchedAt.set(id, now)
      }
    } catch (error) {
      if (signal?.aborted) throw error
      // Titles are display metadata; search results remain useful without them.
    }
  }

  function resultOf(match, request) {
    const record = recordsById.get(match.sessionId)
    const header = record?.header ?? {}
    const text = match.doc.text
    const plainText = match.doc.plainText || text
    const useSourceExcerpt = match.matchedViaRaw === true || request.hasMarkdownFormatting
    const excerptText = useSourceExcerpt ? text : plainText
    const terms = request.terms.map(term => term.plain)
    const excerptTerms = request.hasMarkdownFormatting
      ? request.terms.map(term => term.raw)
      : terms
    const docKind = match.doc.kind
    return {
      id: `${match.sessionId}:${match.doc.seq}:${docKind}`,
      kind: 'message',
      docKind,
      sessionId: match.sessionId,
      sessionTitle: titles.get(match.sessionId) ?? displayBase(header.cwd) ?? '',
      cwd: header.cwd ?? null,
      origin: header.origin ?? null,
      live: record?.live === true,
      seq: match.doc.seq,
      time: match.doc.time,
      type: match.doc.type,
      role: match.doc.role,
      toolName: match.doc.toolName ?? null,
      toolKind: match.doc.toolKind ?? null,
      snippet: buildExcerptTerms(excerptText, excerptTerms, 200, true),
      snippetMarkdown: docKind === 'message' && match.matchedViaRaw !== true
        ? buildMarkdownSnippetTerms(text, excerptTerms, 600)
        : null,
      preview: buildExcerptTerms(excerptText, excerptTerms, 800, false),
      markdown: text,
      render: docKind === 'message' && match.matchedViaRaw !== true ? 'markdown' : 'plain',
      matchCount: match.count,
      textLength: match.doc.length,
    }
  }

  function sessionResultOf(hit) {
    const record = recordsById.get(hit.sessionId)
    const header = record?.header ?? {}
    return {
      id: `session:${hit.sessionId}`,
      kind: 'session',
      sessionId: hit.sessionId,
      sessionTitle: hit.title,
      cwd: header.cwd ?? null,
      origin: header.origin ?? null,
      live: record?.live === true,
      seq: null,
      time: null,
      type: null,
      role: null,
      docKind: null,
      snippet: hit.title,
      preview: hit.title,
      matchCount: hit.count,
      textLength: hit.title.length,
    }
  }

  function listWorkspaces() {
    const byKey = new Map()
    for (const record of recordsById.values()) {
      const cwd = record?.header?.cwd
      const key = workspaceKey(cwd)
      if (key === null) continue
      const entry = byKey.get(key) ?? { cwd, name: displayBase(cwd) || cwd, count: 0 }
      entry.count += 1
      byKey.set(key, entry)
    }
    return [...byKey.values()].sort((left, right) =>
      left.name.localeCompare(right.name) || left.cwd.localeCompare(right.cwd))
  }

  return { handle, search, refresh, warm, flushCache, dispose }
}

function failure(code, message, details = {}) {
  return { ok: false, error: { code, message, details } }
}

function parseRequest(payload) {
  if (!isRecord(payload)) {
    throw new FinderError('bad-request', 'The search request must be an object.')
  }
  const {
    query, scope = 'global', sessionId = null, limit = DEFAULT_LIMIT, role = 'all',
    timeFrom = null, timeTo = null, workspace = null, content = null, excludeSessionIds = [],
  } = payload
  if (typeof query !== 'string' || query.trim() === '') {
    throw new FinderError('bad-request', 'Enter a search phrase.')
  }
  if (query.length > MAX_QUERY_LENGTH) {
    throw new FinderError('bad-request', `The search phrase must be at most ${MAX_QUERY_LENGTH} characters.`)
  }
  const normalizedQuery = normalizeQuery(query)
  if (normalizedQuery === '') {
    throw new FinderError('bad-request', 'Enter a search phrase.')
  }
  const terms = parseQueryTerms(query)
  if (terms.length === 0) {
    throw new FinderError('bad-request', 'Enter a search phrase.')
  }
  if (scope !== 'global' && scope !== 'session') {
    throw new FinderError('bad-request', 'The search scope must be "global" or "session".')
  }
  if (scope === 'session' && (typeof sessionId !== 'string' || sessionId === '' || sessionId.length > 200)) {
    throw new FinderError('bad-request', 'A session search needs a valid sessionId.')
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new FinderError('bad-request', `The result limit must be an integer from 1 to ${MAX_LIMIT}.`)
  }
  if (role !== 'all' && role !== 'user' && role !== 'assistant') {
    throw new FinderError('bad-request', 'The role filter must be "all", "user", or "assistant".')
  }
  const from = parseTimeBound(timeFrom, 'timeFrom')
  const to = parseTimeBound(timeTo, 'timeTo')
  if (from !== null && to !== null && from > to) {
    throw new FinderError('bad-request', 'The time range start must not be after its end.')
  }
  let workspaceValue = null
  if (workspace !== null && workspace !== undefined) {
    if (typeof workspace !== 'string' || workspace.trim() === '' || workspace.length > MAX_WORKSPACE_LENGTH) {
      throw new FinderError('bad-request', 'The workspace filter must be a valid workspace path.')
    }
    workspaceValue = workspace
  }
  if (content !== null && content !== undefined && !isRecord(content)) {
    throw new FinderError('bad-request', 'The content filter must be an object.')
  }
  if (!Array.isArray(excludeSessionIds)
    || excludeSessionIds.some(id => typeof id !== 'string' || id === '' || id.length > 200)) {
    throw new FinderError('bad-request', 'The excluded session list must contain valid session ids.')
  }
  const contentFlags = {
    tool: content?.tool === true,
    reasoning: content?.reasoning === true,
    files: content?.files === true,
  }
  const plainQuery = terms.map(term => term.plain).join(' ')
  const plainNormalizedQuery = normalizeQuery(plainQuery) || normalizedQuery
  const hasMarkdownFormatting = terms.some(term => term.formatted)
  return {
    query: String(query).replace(/\s+/gu, ' ').trim(),
    normalizedQuery,
    terms,
    plainQuery,
    plainNormalizedQuery,
    hasMarkdownFormatting,
    scope,
    sessionId: scope === 'session' ? sessionId : null,
    limit,
    role,
    timeFrom: from,
    timeTo: to,
    workspace: workspaceValue,
    content: contentFlags,
    excludeSessionIds: [...new Set(excludeSessionIds)],
  }
}

function parseTimeBound(value, name) {
  if (value === null || value === undefined) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new FinderError('bad-request', `${name} must be a non-negative timestamp.`)
  }
  return Math.floor(value)
}

/**
 * Split a query into quoted phrases and whitespace-separated terms.
 * Quotes are removed from the returned terms; an unmatched quote is kept as plain text.
 * @param {string} query - Raw user query.
 * @returns {Array<{raw: string, plain: string, plainNormalized: string, formatted: boolean, needle: string}>} Query terms.
 */
export function parseQueryTerms(query) {
  const parts = []
  const text = String(query ?? '')
  let buffer = ''
  let quote = null
  const flush = () => {
    const raw = buffer.trim()
    buffer = ''
    if (raw !== '') parts.push(raw)
  }
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quote !== null) {
      if (character === quote.close) quote = null
      else buffer += character
      continue
    }
    if (buffer === '' && (character === '"' || character === '“' || character === '「')) {
      quote = { open: character, close: character === '“' ? '”' : character === '「' ? '」' : '"' }
      continue
    }
    if (/\s/u.test(character)) {
      flush()
      continue
    }
    buffer += character
  }
  if (quote !== null) buffer = quote.open + buffer
  flush()

  const terms = []
  const seen = new Set()
  for (const raw of parts) {
    const plain = markdownToPlainText(raw).replace(/\s+/gu, ' ').trim()
      || raw.replace(/\s+/gu, ' ').trim()
    const plainNormalized = normalizeQuery(plain)
    if (plainNormalized === '') continue
    const formatted = markdownToFormattedSearchText(raw)
    const formattedNormalized = normalizeQuery(formatted)
    const hasFormatting = formattedNormalized !== '' && formattedNormalized !== plainNormalized
    const key = `${hasFormatting ? 'f' : 'p'}:${hasFormatting ? formattedNormalized : plainNormalized}`
    if (seen.has(key)) continue
    seen.add(key)
    terms.push({
      raw,
      plain,
      plainNormalized,
      formatted: hasFormatting,
      needle: hasFormatting ? formattedNormalized : plainNormalized,
    })
  }
  return terms
}

function docIncluded(doc, request) {
  if (request.timeFrom !== null && !(doc.time >= request.timeFrom)) return false
  if (request.timeTo !== null && !(doc.time <= request.timeTo)) return false
  if (doc.kind === 'message') return request.role === 'all' || doc.role === request.role
  if (doc.kind === 'tool') return request.content.tool && request.role !== 'user'
  if (doc.kind === 'reasoning') return request.content.reasoning && request.role !== 'user'
  if (doc.kind === 'file') return request.content.files && (request.role === 'all' || doc.role === request.role)
  return false
}

function toIndexedDoc(doc) {
  const text = String(doc.text ?? '')
  const kind = doc.kind === 'tool' || doc.kind === 'reasoning' || doc.kind === 'file'
    ? doc.kind
    : 'message'
  const type = typeof doc.type === 'string' && doc.type !== ''
    ? doc.type
    : kind === 'reasoning' ? 'reasoning' : kind === 'file' ? 'file' : 'user/message'
  const role = doc.role === 'assistant' || doc.role === 'user'
    ? doc.role
    : type === 'assistant/message' || kind === 'tool' || kind === 'reasoning' ? 'assistant' : 'user'
  const plainText = kind === 'message' || kind === 'reasoning' ? markdownToPlainText(text) : text
  return {
    seq: Number(doc.seq),
    time: Number(doc.time) || 0,
    type,
    kind,
    role,
    toolName: typeof doc.toolName === 'string' && doc.toolName !== '' ? doc.toolName : null,
    toolKind: doc.toolKind === 'call' || doc.toolKind === 'result' ? doc.toolKind : null,
    text,
    plainText,
    searchText: normalizeQuery(plainText || text),
    rawSearchText: normalizeQuery(text),
    formattedSearchText: normalizeQuery(markdownToFormattedSearchText(text)),
    length: text.length,
  }
}

function toStoredDoc(doc) {
  return {
    seq: doc.seq,
    time: doc.time,
    type: doc.type,
    kind: doc.kind,
    role: doc.role,
    text: doc.text,
    toolName: doc.toolName,
    toolKind: doc.toolKind,
  }
}

function buildToolNameMap(events, target = new Map()) {
  for (const event of events) {
    if (event?.type !== 'tool/call') continue
    const callId = event.data?.callId
    if (callId !== undefined && callId !== null) {
      target.set(String(callId), String(event.data?.name ?? ''))
    }
  }
  return target
}

function withSurfaceToolCalls(surfaceEvents, allEvents, toolNames) {
  const needed = new Set()
  for (const event of surfaceEvents) {
    if (event?.type !== 'tool/result') continue
    const callId = event.data?.message?.toolCallId
    if (callId !== undefined && callId !== null && toolNames.has(String(callId))) needed.add(String(callId))
  }
  if (needed.size === 0) return surfaceEvents
  const calls = allEvents.filter(event => event?.type === 'tool/call'
    && needed.has(String(event.data?.callId)))
  return calls.length === 0 ? surfaceEvents : [...surfaceEvents, ...calls]
}

function extractDocsFromEvents(events, toolNames = new Map()) {
  buildToolNameMap(events, toolNames)
  const docs = []
  for (const event of events) {
    const seq = Number(event.seq)
    const time = Number(event.time) || 0
    if (event.type === 'user/message' || event.type === 'assistant/message') {
      const role = event.type === 'user/message' ? 'user' : 'assistant'
      const sourceKind = event.data?.source?.kind
      if (role === 'user' && typeof sourceKind === 'string' && sourceKind !== 'user') continue
      const content = role === 'user' ? event.data?.content : event.data?.message?.content
      const text = textBlocks(content)
      if (text.trim() !== '') {
        docs.push({ seq, time, type: event.type, kind: 'message', role, text })
      }
      if (role === 'assistant') {
        const reasoning = reasoningBlocks(content)
        if (reasoning.trim() !== '') {
          docs.push({ seq, time, type: 'reasoning', kind: 'reasoning', role, text: reasoning })
        }
      }
      const names = attachmentNames(content)
      if (names.length > 0) {
        docs.push({ seq, time, type: 'file', kind: 'file', role, text: names.join('\n') })
      }
    } else if (event.type === 'tool/call') {
      const name = String(event.data?.name ?? '').trim()
      const args = String(event.data?.arguments ?? '')
      const text = [name, args].filter(part => part.trim() !== '').join('\n')
      if (text !== '') {
        docs.push({
          seq, time, type: 'tool/call', kind: 'tool', role: 'assistant', text,
          toolName: name === '' ? null : name, toolKind: 'call',
        })
      }
    } else if (event.type === 'tool/result') {
      const content = event.data?.message?.content
      const text = textBlocks(content)
      const toolName = toolNames.get(String(event.data?.message?.toolCallId ?? '')) || null
      if (text.trim() !== '') {
        docs.push({
          seq, time, type: 'tool/result', kind: 'tool', role: 'assistant', text,
          toolName, toolKind: 'result',
        })
      }
      const names = attachmentNames(content)
      if (names.length > 0) {
        docs.push({ seq, time, type: 'file', kind: 'file', role: 'assistant', text: names.join('\n') })
      }
    }
  }
  return docs
}

function textBlocks(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block?.type === 'text' && typeof block.text === 'string' && block.text.trim() !== '') {
      parts.push(block.text)
    }
  }
  return parts.join('\n')
}

function reasoningBlocks(content) {
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block?.type === 'reasoning' && typeof block.text === 'string' && block.text.trim() !== '') {
      parts.push(block.text)
    }
  }
  return parts.join('\n')
}

function attachmentNames(content) {
  if (!Array.isArray(content)) return []
  const names = new Set()
  for (const block of content) {
    if (block?.type !== 'file' && block?.type !== 'image') continue
    const name = block?.attachment?.name
    if (typeof name === 'string' && name.trim() !== '') names.add(name.trim())
  }
  return [...names]
}

function compareMatches(left, right) {
  return right.doc.time - left.doc.time
    || right.count - left.count
    || left.doc.length - right.doc.length
    || left.sessionId.localeCompare(right.sessionId)
    || left.doc.seq - right.doc.seq
}

function sessionTitleRank(title, query) {
  const normalized = normalizeQuery(title)
  if (normalized === query) return 0
  if (normalized.startsWith(query)) return 1
  return 2
}

function compareSessionHits(left, right, query) {
  return sessionTitleRank(left.title, query) - sessionTitleRank(right.title, query)
    || right.count - left.count
    || left.title.length - right.title.length
    || left.title.localeCompare(right.title)
}

/**
 * Normalize text for literal, case-insensitive phrase matching.
 * Whitespace runs collapse and NFKC folds full-width forms without touching display text.
 * @param {string} value - Raw user query or message text.
 * @returns {string} Search-normalized text.
 */
export function normalizeQuery(value) {
  return String(value).normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase()
}

/**
 * Count non-overlapping literal occurrences, capped to keep pathological queries cheap.
 * @param {string} haystack - Normalized message text.
 * @param {string} needle - Normalized non-empty query.
 * @returns {number} Occurrence count.
 */
export function countOccurrences(haystack, needle) {
  if (needle === '') return 0
  let count = 0
  let from = 0
  while (count < MAX_MATCH_COUNT) {
    const index = haystack.indexOf(needle, from)
    if (index === -1) break
    count += 1
    from = index + Math.max(needle.length, 1)
  }
  return count
}

/**
 * Build a short excerpt around the first literal query match.
 * @param {string} text - Original message text.
 * @param {string} rawQuery - User-visible phrase, before case folding.
 * @param {number} maxChars - Maximum excerpt length in Unicode code points.
 * @param {boolean} collapse - Collapse whitespace for a one-line result snippet.
 * @returns {string} Excerpt with ellipses where content was clipped.
 */
export function buildExcerpt(text, rawQuery, maxChars = 200, collapse = true) {
  const raw = String(text ?? '')
  if (raw === '') return ''
  const pattern = rawQuery.trim().split(/\s+/u).filter(Boolean).map(escapeRegExp).join('\\s+')
  let match = null
  if (pattern !== '') {
    try {
      match = new RegExp(pattern, 'iu').exec(raw)
    } catch {
      match = null
    }
  }
  const chars = Array.from(raw)
  const matchStart = match === null ? 0 : Array.from(raw.slice(0, match.index)).length
  const matchLength = match === null ? 0 : Array.from(match[0]).length
  const limit = Math.max(40, maxChars)
  const contextBefore = Math.min(60, Math.floor(limit * 0.35))
  let start = match === null ? 0 : Math.max(0, matchStart - contextBefore)
  let end = Math.min(chars.length, start + limit)
  if (match !== null && matchStart + matchLength > end) {
    end = Math.min(chars.length, matchStart + matchLength)
    start = Math.max(0, end - limit)
  }
  let excerpt = chars.slice(start, end).join('')
  if (collapse) excerpt = excerpt.replace(/\s+/gu, ' ').trim()
  else excerpt = excerpt.trim()
  return `${start > 0 ? '…' : ''}${excerpt}${end < chars.length ? '…' : ''}`
}

function termPattern(term) {
  return normalizeQuery(term ?? '').split(/\s+/u).filter(Boolean).map(escapeRegExp).join('\\s+')
}

function termsPattern(terms) {
  return terms.map(termPattern).filter(Boolean).sort((left, right) => right.length - left.length).join('|')
}

function normalizeWithOffsets(value) {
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

function findFirstTermRange(text, terms) {
  const pattern = termsPattern(terms)
  if (pattern === '') return null
  const normalized = normalizeWithOffsets(text)
  let match
  try {
    match = new RegExp(pattern, 'u').exec(normalized.text)
  } catch {
    return null
  }
  if (match === null || match[0].length === 0) return null
  const start = normalized.starts[match.index]
  const end = normalized.ends[match.index + match[0].length - 1]
  return { index: start, length: end - start, 0: text.slice(start, end) }
}

function firstTermMatch(text, terms) {
  return findFirstTermRange(text, terms)
}

function countAlternationMatches(haystack, terms) {
  const pattern = termsPattern(terms)
  if (pattern === '' || haystack === '') return 0
  let regex
  try {
    regex = new RegExp(pattern, 'gu')
  } catch {
    return 0
  }
  let count = 0
  let match
  while ((match = regex.exec(haystack)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1
      continue
    }
    count += 1
  }
  return count
}

function buildExcerptTerms(text, terms, maxChars = 200, collapse = true) {
  const raw = String(text ?? '')
  if (raw === '') return ''
  const match = firstTermMatch(raw, terms)
  const chars = Array.from(raw)
  const matchStart = match === null ? 0 : Array.from(raw.slice(0, match.index)).length
  const matchLength = match === null ? 0 : Array.from(match[0]).length
  const limit = Math.max(40, maxChars)
  const contextBefore = Math.min(60, Math.floor(limit * 0.35))
  let start = match === null ? 0 : Math.max(0, matchStart - contextBefore)
  let end = Math.min(chars.length, start + limit)
  if (match !== null && matchStart + matchLength > end) {
    end = Math.min(chars.length, matchStart + matchLength)
    start = Math.max(0, end - limit)
  }
  let excerpt = chars.slice(start, end).join('')
  if (collapse) excerpt = excerpt.replace(/\s+/gu, ' ').trim()
  else excerpt = excerpt.trim()
  return `${start > 0 ? '…' : ''}${excerpt}${end < chars.length ? '…' : ''}`
}

function buildMarkdownSnippetTerms(text, terms, maxChars = 600) {
  const raw = String(text ?? '')
  if (raw === '') return ''
  const match = firstTermMatch(raw, terms)
  const matchIndex = match === null ? -1 : match.index
  const matchLength = match === null ? 0 : match[0].length
  if (matchIndex < 0) {
    const excerpt = Array.from(raw).slice(0, maxChars).join('')
    return `${excerpt}${Array.from(raw).length > maxChars ? '…' : ''}`
  }

  let blockStart = raw.lastIndexOf('\n\n', matchIndex)
  blockStart = blockStart === -1 ? 0 : blockStart + 2
  let blockEnd = raw.indexOf('\n\n', matchIndex + Math.max(matchLength, 1))
  blockEnd = blockEnd === -1 ? raw.length : blockEnd
  let block = raw.slice(blockStart, blockEnd)

  if (block.length > maxChars) {
    const lineStart = raw.lastIndexOf('\n', matchIndex) + 1
    let lineEnd = raw.indexOf('\n', matchIndex + Math.max(matchLength, 1))
    if (lineEnd === -1) lineEnd = raw.length
    block = raw.slice(lineStart, lineEnd)
    blockStart = lineStart
    blockEnd = lineEnd
  }
  if (block.length > maxChars) {
    const chars = Array.from(block)
    const matchStartInBlock = Array.from(block.slice(0, matchIndex - blockStart)).length
    const matchLengthInBlock = Array.from(raw.slice(matchIndex, matchIndex + matchLength)).length
    let start = Math.max(0, matchStartInBlock - Math.min(120, Math.floor(maxChars * 0.3)))
    let end = Math.min(chars.length, start + maxChars)
    if (matchStartInBlock + matchLengthInBlock > end) {
      end = Math.min(chars.length, matchStartInBlock + matchLengthInBlock)
      start = Math.max(0, end - maxChars)
    }
    block = chars.slice(start, end).join('')
  }
  return `${blockStart > 0 ? '…' : ''}${block.trim()}${blockEnd < raw.length ? '…' : ''}`
}

function decodeMarkdownEntities(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/giu, (match, hex, dec, name) => {
    try {
      if (hex !== undefined) return String.fromCodePoint(Number.parseInt(hex, 16))
      if (dec !== undefined) return String.fromCodePoint(Number.parseInt(dec, 10))
      return named[String(name).toLowerCase()] ?? match
    } catch {
      return match
    }
  })
}

function inlineMarkdownToPlain(value) {
  const code = []
  let text = value.replace(/`+([^`\n]+?)`+/gu, (_match, content) => {
    code.push(content.trim())
    return `\uE000${code.length - 1}\uE001`
  })
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/gu, '$1')
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/gu, '$1')
  text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/gu, '$1')
  text = text.replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/giu, '$1')
  text = text.replace(/\*\*\*([^*\n]+?)\*\*\*/gu, '$1')
  text = text.replace(/\*\*([^*\n]+?)\*\*/gu, '$1')
  text = text.replace(/__([^_\n]+?)__/gu, '$1')
  text = text.replace(/~~([^~\n]+?)~~/gu, '$1')
  text = text.replace(/\*([^*\n]+?)\*/gu, '$1')
  text = text.replace(/\[\^[^\]]+\]/gu, '')
  text = text.replace(/\\([\\`*{}\[\]()#+\-.!_>~|])/gu, '$1')
  text = decodeMarkdownEntities(text)
  return text.replace(/\uE000(\d+)\uE001/gu, (_match, index) => code[Number(index)] ?? '')
}

/**
 * Project Markdown source to the text a reader actually sees.
 * The search index uses this so plain phrases match formatted messages too.
 * @param {string} markdown - Message Markdown source.
 * @returns {string} Plain-text projection.
 */
export function markdownToPlainText(markdown) {
  const source = String(markdown ?? '').replace(/\r\n?/gu, '\n')
  if (source === '') return ''
  const lines = source.split('\n')
  const out = []
  let fence = null
  for (let index = 0; index < lines.length; index++) {
    let line = lines[index]
    const fenceMatch = /^\s{0,3}(`{3,}|~{3,})(.*)$/u.exec(line)
    if (fenceMatch !== null) {
      if (fence === null) {
        fence = { marker: fenceMatch[1][0], length: fenceMatch[1].length }
        continue
      }
      if (fenceMatch[1][0] === fence.marker && fenceMatch[1].length >= fence.length
        && fenceMatch[2].trim() === '') {
        fence = null
        continue
      }
    }
    if (fence !== null) {
      out.push(line)
      continue
    }
    line = line.replace(/^\s{0,3}(?:>\s?)+/u, '')
    if (/^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/u.test(line)) continue
    if (/^\s{0,3}(?:=+|-+)\s*$/u.test(line)) continue
    line = line.replace(/^\s{0,3}#{1,6}(?:\s+|$)/u, '')
    line = line.replace(/\s+#+\s*$/u, '')
    line = line.replace(/^\s{0,3}(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/u, '')
    if (/^\s{0,3}\[[^\]]+\]:\s*\S+/u.test(line)) continue
    line = line.replace(/^\s{0,3}\[\^[^\]]+\]:\s*/u, '')
    if (/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/u.test(line)) continue
    if (/^\s*\|.*\|\s*$/u.test(line)) {
      line = line.trim().replace(/^\|/u, '').replace(/\|$/u, '').replace(/\|/gu, ' ')
    }
    out.push(inlineMarkdownToPlain(line))
  }
  return out.join('\n').replace(/\n{3,}/gu, '\n\n').trim()
}

const FORMAT_TOKEN = {
  boldOpen: '\uE100', boldClose: '\uE101',
  italicOpen: '\uE102', italicClose: '\uE103',
  strikeOpen: '\uE104', strikeClose: '\uE105',
  headingOpen: '\uE106', headingClose: '\uE107',
  codeOpen: '\uE108', codeClose: '\uE109',
  linkOpen: '\uE10A', linkClose: '\uE10B',
  imageOpen: '\uE10C', imageClose: '\uE10D',
}

function inlineMarkdownToFormatted(value) {
  const code = []
  let text = value.replace(/`+([^`\n]+?)`+/gu, (_match, content) => {
    code.push(`${FORMAT_TOKEN.codeOpen}${content.trim()}${FORMAT_TOKEN.codeClose}`)
    return `\uE000${code.length - 1}\uE001`
  })
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/gu, `${FORMAT_TOKEN.imageOpen}$1${FORMAT_TOKEN.imageClose}`)
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/gu, `${FORMAT_TOKEN.linkOpen}$1${FORMAT_TOKEN.linkClose}`)
  text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/gu, `${FORMAT_TOKEN.linkOpen}$1${FORMAT_TOKEN.linkClose}`)
  text = text.replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/giu, `${FORMAT_TOKEN.linkOpen}$1${FORMAT_TOKEN.linkClose}`)
  text = text.replace(/\*\*\*([^*\n]+?)\*\*\*/gu, `${FORMAT_TOKEN.boldOpen}${FORMAT_TOKEN.italicOpen}$1${FORMAT_TOKEN.italicClose}${FORMAT_TOKEN.boldClose}`)
  text = text.replace(/\*\*([^*\n]+?)\*\*/gu, `${FORMAT_TOKEN.boldOpen}$1${FORMAT_TOKEN.boldClose}`)
  text = text.replace(/__([^_\n]+?)__/gu, `${FORMAT_TOKEN.boldOpen}$1${FORMAT_TOKEN.boldClose}`)
  text = text.replace(/~~([^~\n]+?)~~/gu, `${FORMAT_TOKEN.strikeOpen}$1${FORMAT_TOKEN.strikeClose}`)
  text = text.replace(/\*([^*\n]+?)\*/gu, `${FORMAT_TOKEN.italicOpen}$1${FORMAT_TOKEN.italicClose}`)
  text = text.replace(/\[\^[^\]]+\]/gu, '')
  text = text.replace(/\\([\\`*{}\[\]()#+\-.!_>~|])/gu, '$1')
  text = decodeMarkdownEntities(text)
  return text.replace(/\uE000(\d+)\uE001/gu, (_match, index) => code[Number(index)] ?? '')
}

/**
 * Keep Markdown formatting as canonical private-use tokens around the visible
 * text. A formatted query such as `**全部五个**` then matches only bold
 * occurrences, while a plain query keeps using the plain-text projection.
 * @param {string} markdown - Message or query Markdown source.
 * @returns {string} Formatting-aware search text.
 */
export function markdownToFormattedSearchText(markdown) {
  const source = String(markdown ?? '').replace(/\r\n?/gu, '\n')
  if (source === '') return ''
  const lines = source.split('\n')
  const out = []
  let fence = null
  for (let index = 0; index < lines.length; index++) {
    let line = lines[index]
    const fenceMatch = /^\s{0,3}(`{3,}|~{3,})(.*)$/u.exec(line)
    if (fenceMatch !== null) {
      if (fence === null) {
        fence = { marker: fenceMatch[1][0], length: fenceMatch[1].length }
        continue
      }
      if (fenceMatch[1][0] === fence.marker && fenceMatch[1].length >= fence.length
        && fenceMatch[2].trim() === '') {
        fence = null
        continue
      }
    }
    if (fence !== null) {
      out.push(`${FORMAT_TOKEN.codeOpen}${line}${FORMAT_TOKEN.codeClose}`)
      continue
    }
    line = line.replace(/^\s{0,3}(?:>\s?)+/u, '')
    if (/^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/u.test(line)) continue
    if (/^\s{0,3}(?:=+|-+)\s*$/u.test(line)) continue
    const heading = /^\s{0,3}#{1,6}(?:\s+|$)/u.test(line)
    line = line.replace(/^\s{0,3}#{1,6}(?:\s+|$)/u, '')
    line = line.replace(/\s+#+\s*$/u, '')
    line = line.replace(/^\s{0,3}(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/u, '')
    if (/^\s{0,3}\[[^\]]+\]:\s*\S+/u.test(line)) continue
    line = line.replace(/^\s{0,3}\[\^[^\]]+\]:\s*/u, '')
    if (/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/u.test(line)) continue
    if (/^\s*\|.*\|\s*$/u.test(line)) {
      line = line.trim().replace(/^\|/u, '').replace(/\|$/u, '').replace(/\|/gu, ' ')
    }
    const inline = inlineMarkdownToFormatted(line)
    out.push(heading
      ? `${FORMAT_TOKEN.headingOpen}${inline}${FORMAT_TOKEN.headingClose}`
      : inline)
  }
  return out.join('\n').replace(/\n{3,}/gu, '\n\n').trim()
}

function displayBase(cwd) {
  if (typeof cwd !== 'string' || cwd === '') return ''
  const trimmed = cwd.replace(/[\\/]+$/u, '')
  return trimmed.split(/[\\/]/u).pop() ?? ''
}

function workspaceKey(cwd) {
  if (typeof cwd !== 'string') return null
  const trimmed = cwd.trim().replace(/[\\/]+$/u, '').replace(/\\/gu, '/')
  if (trimmed === '') return null
  return process.platform === 'win32' ? trimmed.toLowerCase() : trimmed
}

function sameWorkspace(left, right) {
  const key = workspaceKey(left)
  return key !== null && key === workspaceKey(right)
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function throwIfAborted(signal) {
  if (signal?.aborted) {
    throw signal.reason instanceof Error
      ? signal.reason
      : new DOMException('Search was cancelled.', 'AbortError')
  }
}
