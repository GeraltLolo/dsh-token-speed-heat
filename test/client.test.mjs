import { test } from 'node:test'
import assert from 'node:assert/strict'

let definition
globalThis.window = {
  __ModuleLoader__: {
    load(loaded) {
      definition = loaded
    },
  },
}

await import('../client.js')

const ReactStub = {
  createElement(type, props, ...children) {
    return { type, props: props || {}, children }
  },
  useEffect() {},
  useMemo(factory) {
    return factory()
  },
  useRef(value) {
    return { current: value }
  },
  useState(value) {
    return [typeof value === 'function' ? value() : value, () => {}]
  },
}

let defaultFetchHandler = async () => {
  throw new Error('unexpected default fetch')
}
globalThis.fetch = (url, init) => defaultFetchHandler(url, init)

const mod = definition.factory((name) => {
  if (name === 'react') return ReactStub
  throw new Error(`unexpected client require: ${name}`)
})

function memoryStorage() {
  const map = new Map()
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null
    },
    setItem(key, value) {
      map.set(key, String(value))
    },
    removeItem(key) {
      map.delete(key)
    },
  }
}

function metrics(overrides = {}) {
  return {
    decodeTokens: 1000,
    decodeMs: 20_000,
    uncachedInputTokens: 10,
    cacheReadTokens: 20,
    cacheWriteTokens: 0,
    outputTokens: 500,
    turns: 1,
    steps: 2,
    ...overrides,
  }
}

function makeStore(storage, fetchImpl = globalThis.fetch.bind(globalThis)) {
  return mod.createRankStore({
    storage,
    fetchImpl,
    cryptoImpl: globalThis.crypto,
    now: Date.now,
  })
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

test('registers composer controls and a settings section with bilingual copy', () => {
  let dictionaries
  const registrations = []
  const ctx = {
    effect(fn, label) {
      const dispose = fn()
      assert.equal(typeof dispose, 'function', label)
      return dispose
    },
    locale: {
      register(ns, dicts) {
        assert.equal(ns, 'token-speed-heat')
        dictionaries = dicts
        return () => {}
      },
    },
    slots: {
      inject(slot, fn) {
        if (fn.constructor.name === 'GeneratorFunction') {
          for (const _ of fn()) {
            // consume the generator so every yielded registration runs
          }
        } else {
          assert.equal(typeof fn(), 'function')
        }
        return () => {}
      },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
  mod.apply(ctx)

  assert.deepEqual(
    registrations.map((entry) => `${entry.options.name}:${entry.options.id}:${entry.options.order}`),
    [
      'conversation.composer.dock:speed-heat:2',
      'conversation.composer.dock:aispeedrank:3',
      'settings.section:aispeedrank:40',
    ],
  )
  const zhKeys = Object.keys(dictionaries.zh).sort()
  const enKeys = Object.keys(dictionaries.en).sort()
  assert.deepEqual(enKeys, zhKeys)
  assert.ok(zhKeys.includes('consentSend'))
  assert.ok(zhKeys.includes('boardError'))
  assert.ok(zhKeys.includes('badgeTitle'))
  assert.ok(zhKeys.includes('badgeOpenHint'))
  assert.ok(zhKeys.includes('nicknameHint'))
  assert.ok(zhKeys.includes('errorNicknameTaken'))
  assert.ok(zhKeys.includes('errorNicknameBlocked'))

  assert.equal(mod.speedColor(10), 'rgb(37, 99, 235)')
  assert.equal(mod.speedColor(60), 'rgb(220, 38, 38)')
  assert.equal(mod.formatTps(9.96), '10')
  assert.equal(mod.normalizeServerUrl('https://example.com/rank/'), 'https://example.com/rank')
  assert.equal(mod.normalizeServerUrl('javascript:alert(1)'), null)
})

test('rank badge is a link that opens the leaderboard in a new tab', async () => {
  const rankStore = mod.rankStore
  const me = {
    nickname: 'Alice',
    speed: { rank: 1, tps: 50 },
    usage: { rank: 1, totalTokens: 530, outputTokens: 500 },
    turns: 1,
    steps: 2,
    updatedAt: 1_700_000_000_000,
  }
  defaultFetchHandler = async (url, init = {}) => {
    const parsed = new URL(url)
    if (parsed.pathname === '/api/report' && init.method === 'POST') {
      return jsonResponse({ ok: true, me })
    }
    throw new Error(`unexpected default fetch: ${parsed.pathname}`)
  }

  assert.equal(rankStore.updateProfile({ nickname: 'Alice', serverUrl: 'https://rank.example.test/' }), true)
  assert.equal(rankStore.setEnabled(true), true)
  await rankStore.reportSession({ sessionId: 'session-link', metrics: metrics() })

  const badge = mod.RankBadge({
    sessionId: 'session-link',
    useChat: (select) => select({ legacy: { nodes: [] } }),
    useProjection: () => undefined,
    t: (key, values = {}) => (key === 'badgeSpeed' ? `速榜 #${values.rank}` : key),
  })

  assert.equal(badge.type, 'a')
  assert.equal(badge.props.href, 'https://rank.example.test')
  assert.equal(badge.props.target, '_blank')
  assert.equal(badge.props.rel, 'noopener noreferrer')
  assert.match(badge.props.title, /badgeOpenHint/u)
  assert.equal(badge.children[0], '速榜 #1')

  rankStore.setEnabled(false)
})

test('a nickname conflict surfaces as a dedicated error', async () => {
  const fakeFetch = async (url, init = {}) => {
    const parsed = new URL(url)
    if (parsed.pathname === '/api/report' && init.method === 'POST') {
      return jsonResponse({ ok: false, error: 'nickname_taken' }, 409)
    }
    throw new Error(`unexpected fetch: ${parsed.pathname}`)
  }
  const store = makeStore(memoryStorage(), fakeFetch)
  assert.equal(store.updateProfile({ nickname: 'Taken', serverUrl: 'https://rank.example.test' }), true)
  assert.equal(store.setEnabled(true), true)

  const result = await store.reportSession({ sessionId: 'session-1', metrics: metrics() })

  assert.equal(result, null)
  assert.equal(store.getState().status, 'error')
  assert.equal(store.getState().error.code, 'nickname-taken')
  assert.equal(store.getState().error.status, 409)
})

test('a blocked nickname surfaces as a dedicated error', async () => {
  const fakeFetch = async (url, init = {}) => {
    const parsed = new URL(url)
    if (parsed.pathname === '/api/report' && init.method === 'POST') {
      return jsonResponse({ ok: false, error: 'nickname_blocked' }, 400)
    }
    throw new Error(`unexpected fetch: ${parsed.pathname}`)
  }
  const store = makeStore(memoryStorage(), fakeFetch)
  assert.equal(store.updateProfile({ nickname: 'Blocked', serverUrl: 'https://rank.example.test' }), true)
  assert.equal(store.setEnabled(true), true)

  const result = await store.reportSession({ sessionId: 'session-1', metrics: metrics() })

  assert.equal(result, null)
  assert.equal(store.getState().status, 'error')
  assert.equal(store.getState().error.code, 'nickname-blocked')
  assert.equal(store.getState().error.status, 400)
})

test('opt-in store uploads a hashed snapshot, refreshes rank, and deletes it', async () => {
  const storage = memoryStorage()
  const serverUrl = 'https://rank.example.test'
  const calls = []
  const me = {
    nickname: 'Alice',
    speed: { rank: 1, tps: 50 },
    usage: { rank: 1, totalTokens: 530, outputTokens: 500 },
    turns: 1,
    steps: 2,
    updatedAt: 1_700_000_000_000,
  }

  const fakeFetch = async (url, init = {}) => {
    const parsed = new URL(url)
    calls.push({ url: parsed, init })

    if (parsed.pathname === '/api/report' && init.method === 'POST') {
      return jsonResponse({ ok: true, me })
    }
    if (parsed.pathname === '/api/me' && init.method === 'DELETE') {
      return jsonResponse({ ok: true, deleted: true })
    }
    if (parsed.pathname === '/api/me') {
      return jsonResponse({ ok: true, me })
    }
    if (parsed.pathname === '/api/leaderboard') {
      return jsonResponse({
        ok: true,
        board: parsed.searchParams.get('board'),
        limit: 10,
        speedMinTokens: 100,
        generatedAt: 1_700_000_000_000,
        entries: [{
          rank: 1,
          nickname: 'Alice',
          speedTps: 50,
          totalTokens: 530,
          outputTokens: 500,
          turns: 1,
          steps: 2,
          updatedAt: 1_700_000_000_000,
        }],
      })
    }
    throw new Error(`unexpected fetch: ${parsed.pathname}`)
  }

  const store = makeStore(storage, fakeFetch)

  assert.equal(store.getState().enabled, false)
  assert.equal(await store.reportSession({ sessionId: 'session-1', metrics: metrics() }), null)
  assert.equal(calls.length, 0)

  assert.equal(store.updateProfile({ nickname: 'Alice', serverUrl }), true)
  assert.equal(store.setEnabled(true), true)
  const firstMe = await store.reportSession({ sessionId: 'session-1', metrics: metrics() })
  assert.equal(firstMe.speed.rank, 1)
  assert.equal(firstMe.speed.tps, 50)
  assert.equal(firstMe.usage.totalTokens, 530)

  const reportCall = calls.find((call) => call.url.pathname === '/api/report')
  assert.ok(reportCall)
  assert.equal(reportCall.init.method, 'POST')
  assert.match(reportCall.init.headers.Authorization, /^Bearer [0-9a-f-]{36}:[0-9a-f]{64}$/u)
  const sent = JSON.parse(reportCall.init.body)
  assert.equal(sent.nickname, 'Alice')
  assert.match(sent.sessionKey, /^[0-9a-f]{64}$/u)
  assert.notEqual(sent.sessionKey, 'session-1')
  assert.deepEqual(sent.metrics, metrics())

  const state = store.getState()
  assert.equal(state.status, 'ok')
  assert.equal(state.me.speed.rank, 1)
  assert.match(state.participantId, /^[0-9a-f-]{36}$/u)
  assert.match(state.participantSecret, /^[0-9a-f]{64}$/u)

  const loadedMe = await store.loadMe()
  assert.equal(loadedMe.nickname, 'Alice')
  assert.equal(loadedMe.speed.rank, 1)
  assert.ok(calls.some((call) => call.url.pathname === '/api/me'))

  const persisted = makeStore(storage)
  assert.equal(persisted.getState().enabled, true)
  assert.equal(persisted.getState().nickname, 'Alice')
  assert.equal(persisted.getState().serverUrl, serverUrl)

  const board = await store.fetchLeaderboard('usage', 10)
  assert.equal(board.ok, true)
  assert.equal(board.entries[0].nickname, 'Alice')
  assert.equal(board.entries[0].totalTokens, 530)
  const boardCall = calls.filter((call) => call.url.pathname === '/api/leaderboard').at(-1)
  assert.equal(boardCall.url.searchParams.get('board'), 'usage')
  assert.equal(boardCall.url.searchParams.get('limit'), '10')

  const deleted = await store.deleteData()
  assert.equal(deleted, true)
  assert.equal(store.getState().enabled, false)
  assert.equal(store.getState().participantId, '')
  assert.ok(calls.some((call) => call.url.pathname === '/api/me' && call.init.method === 'DELETE'))
})

test('disabled store performs no network work and rejects invalid server addresses', async () => {
  let calls = 0
  const store = makeStore(memoryStorage(), async () => {
    calls += 1
    throw new Error('network should not run')
  })

  await store.reportSession({ sessionId: 's', metrics: metrics() })
  await store.loadMe()
  assert.equal(calls, 0)

  assert.equal(store.updateProfile({ serverUrl: 'file:///tmp/rank' }), false)
  assert.equal(store.setEnabled(true), true)
  assert.equal(store.getState().enabled, true)
  assert.equal(calls, 0)
})
