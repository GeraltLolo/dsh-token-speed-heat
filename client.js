window.__ModuleLoader__.load({
  id: 'dsh-token-speed-heat',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState } = React

    const NS = 'token-speed-heat'
    const PLUGIN_VERSION = '0.2.7'

    /** Tokens per second at or below this value render fully blue. */
    const MIN_TPS = 10
    /** Tokens per second at or above this value render fully red. */
    const MAX_TPS = 60

    /**
     * Cool-to-hot speedometer palette. Each stop is [position, [r, g, b]].
     * Keep the endpoints blue and red; the middle stops only affect the blend.
     */
    const HEAT_STOPS = [
      [0.00, [37, 99, 235]],
      [0.28, [8, 145, 178]],
      [0.52, [22, 163, 74]],
      [0.74, [202, 138, 4]],
      [0.88, [234, 88, 12]],
      [1.00, [220, 38, 38]],
    ]

    /**
     * Default public AISPEEDRANK endpoint.
     * Port 443 is shared by SNI: aispeedrank.top reaches the leaderboard and
     * www.samsung.com (the existing Xray REALITY name) keeps reaching Xray.
     * Users can override the endpoint in Settings -> AISPEEDRANK (advanced).
     */
    const DEFAULT_SERVER_URL = 'https://aispeedrank.top'
    const STORAGE_KEY = 'dsh.aispeedrank.v1'
    const REQUEST_TIMEOUT_MS = 15_000
    const REPORT_DEBOUNCE_MS = 1_200
    const ME_REFRESH_MS = 60_000
    const LEADERBOARD_LIMIT = 50

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    const SECRET_RE = /^[0-9a-f]{64}$/i

    const METRIC_FIELDS = [
      'decodeTokens',
      'decodeMs',
      'uncachedInputTokens',
      'cacheReadTokens',
      'cacheWriteTokens',
      'outputTokens',
      'turns',
      'steps',
    ]

    const SETTINGS_CSS = `
.aisr-root { display: flex; flex-direction: column; gap: 14px; max-width: 860px; color: var(--dsw-alias-label-primary); }
.aisr-header { display: flex; flex-direction: column; gap: 6px; }
.aisr-title { margin: 0; font-size: 18px; line-height: 26px; font-weight: 600; letter-spacing: 0.02em; }
.aisr-intro { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.aisr-card { box-sizing: border-box; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg, 12px); background: var(--dsw-alias-bg-base); padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
.aisr-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.aisr-toggle { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: var(--dsw-alias-label-primary); cursor: pointer; user-select: none; }
.aisr-toggle input { width: 16px; height: 16px; accent-color: var(--dsw-alias-state-business-primary); }
.aisr-hint { margin: 0; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
.aisr-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
.aisr-input { box-sizing: border-box; width: 100%; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm, 6px); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px; padding: 6px 9px; outline: none; }
.aisr-input:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; border-color: transparent; }
.aisr-input::placeholder { color: var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary)); }
.aisr-btn { appearance: none; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm, 6px); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px; padding: 5px 12px; cursor: pointer; white-space: nowrap; }
.aisr-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.aisr-btn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.aisr-btn:disabled { opacity: 0.45; cursor: default; }
.aisr-btn.danger { color: var(--dsw-alias-label-danger, #c62828); }
.aisr-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-top: 2px; }
.aisr-actions .aisr-delete-group { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-left: auto; }
.aisr-status { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
.aisr-status.ok { color: var(--dsw-alias-state-business-primary); }
.aisr-status.error { color: var(--dsw-alias-label-danger, #c62828); }
.aisr-notice { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.aisr-advanced { border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 10px; }
.aisr-advanced summary { cursor: pointer; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; outline: none; }
.aisr-advanced summary:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; border-radius: 3px; }
.aisr-advanced-content { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; }
.aisr-privacy { display: flex; flex-direction: column; gap: 6px; }
.aisr-card-title { margin: 0; font-size: 13px; line-height: 20px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.aisr-section-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.aisr-section-title { margin: 0; font-size: 14px; line-height: 22px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.aisr-tabs { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-interactive-bg-hover); align-self: flex-start; }
.aisr-tab { appearance: none; border: none; border-radius: var(--dsw-radius-sm, 6px); background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 18px; padding: 4px 10px; cursor: pointer; }
.aisr-tab[aria-selected="true"] { background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-elevation-soft); }
.aisr-tab:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.aisr-table-wrap { border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-md, 8px); overflow-x: auto; }
.aisr-table { width: 100%; border-collapse: collapse; font-size: 12px; line-height: 18px; }
.aisr-table th { color: var(--dsw-alias-label-tertiary); font-weight: 500; text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); white-space: nowrap; }
.aisr-table td { padding: 8px 10px; border-bottom: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); white-space: nowrap; vertical-align: middle; }
.aisr-table tr:last-child td { border-bottom: none; }
.aisr-table .num { text-align: right; font-variant-numeric: tabular-nums; }
.aisr-table .strong { color: var(--dsw-alias-label-primary); font-weight: 600; }
.aisr-table tr.aisr-me td { background: var(--dsw-alias-interactive-bg-hover); }
.aisr-rank { color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.aisr-empty { color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; padding: 14px 2px; text-align: center; }
.aisr-me-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.aisr-chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: var(--dsw-radius-sm, 6px); background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; font-variant-numeric: tabular-nums; }
.aisr-chip.strong { color: var(--dsw-alias-label-primary); font-weight: 600; }
`

    // ---------------------------------------------------------------------
    // Color and metric helpers
    // ---------------------------------------------------------------------

    function clamp01(value) {
      return value < 0 ? 0 : value > 1 ? 1 : value
    }

    /**
     * Map a tokens-per-second value onto the blue-to-red palette.
     * @param {number} tps - Decode speed in output tokens per second.
     * @param {number} [min] - Slow endpoint in tokens per second.
     * @param {number} [max] - Fast endpoint in tokens per second.
     * @returns {string} CSS rgb() color.
     */
    function speedColor(tps, min = MIN_TPS, max = MAX_TPS) {
      const numeric = Number(tps)
      const low = Number.isFinite(min) ? min : MIN_TPS
      const high = Number.isFinite(max) && max > low ? max : low + 1
      const position = clamp01(((Number.isFinite(numeric) ? numeric : low) - low) / (high - low))

      let after = HEAT_STOPS.length - 1
      for (let index = 0; index < HEAT_STOPS.length; index += 1) {
        if (position <= HEAT_STOPS[index][0]) {
          after = index
          break
        }
      }
      if (after === 0) {
        const [r, g, b] = HEAT_STOPS[0][1]
        return `rgb(${r}, ${g}, ${b})`
      }

      const [fromAt, fromColor] = HEAT_STOPS[after - 1]
      const [toAt, toColor] = HEAT_STOPS[after]
      const span = toAt - fromAt
      const mix = span <= 0 ? 0 : clamp01((position - fromAt) / span)
      const channel = (index) => Math.round(fromColor[index] + (toColor[index] - fromColor[index]) * mix)
      return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`
    }

    /**
     * Display a decode speed with DSH's own precision rule.
     * @param {number} tps - Tokens per second.
     * @returns {string} Number without its unit.
     */
    function formatTps(tps) {
      const clamped = Math.max(0, Number.isFinite(Number(tps)) ? Number(tps) : 0)
      return clamped >= 10 ? String(Math.round(clamped)) : String(Math.round(clamped * 10) / 10)
    }

    function toCount(value) {
      const numeric = Number(value)
      return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : 0
    }

    function formatTokenCount(value) {
      const numeric = toCount(value)
      try {
        if (numeric < 10_000) {
          return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(numeric)
        }
        return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(numeric)
      } catch {
        return String(numeric)
      }
    }

    function outputTokens(node) {
      const usage = node && node.usage
      if (usage === null || typeof usage !== 'object') return null
      const value = usage.outputTokens
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
    }

    /**
     * Window-scoped fallback mirroring sessionStats (speed plus counts).
     * @param {readonly object[]} nodes - Settled conversation nodes.
     * @returns {{ turns: number, steps: number, decodeMs: number, decodeTokens: number }} Totals.
     */
    function deriveNodeStats(nodes) {
      const turns = new Set()
      let steps = 0
      let decodeMs = 0
      let decodeTokens = 0
      if (!Array.isArray(nodes)) return { turns: 0, steps: 0, decodeMs: 0, decodeTokens: 0 }

      for (const node of nodes) {
        if (!node || node.kind !== 'assistant') continue
        if (Number.isFinite(node.turn)) turns.add(node.turn)
        steps += 1
        const timing = node.timing
        if (!timing || timing.firstTokenTime === null || timing.firstTokenTime === undefined) continue
        const tokens = outputTokens(node)
        if (tokens === null || typeof timing.completedTime !== 'number') continue
        decodeMs += Math.max(0, timing.completedTime - timing.firstTokenTime)
        decodeTokens += tokens
      }
      return { turns: turns.size, steps, decodeMs, decodeTokens }
    }

    function deriveSpeed(nodes) {
      const stats = deriveNodeStats(nodes)
      return { decodeMs: stats.decodeMs, decodeTokens: stats.decodeTokens }
    }

    function deriveUsage(usage) {
      const uncachedInputTokens = toCount(usage && usage.uncachedInputTokens)
      const cacheReadTokens = toCount(usage && usage.cacheReadTokens)
      const cacheWriteTokens = toCount(usage && usage.cacheWriteTokens)
      const outputTokenCount = toCount(usage && usage.outputTokens)
      return {
        uncachedInputTokens,
        cacheReadTokens,
        cacheWriteTokens,
        outputTokens: outputTokenCount,
        totalTokens: uncachedInputTokens + cacheReadTokens + cacheWriteTokens + outputTokenCount,
      }
    }

    function deriveReportMetrics(sessionStats, nodes, tokenUsage) {
      const nodeStats = deriveNodeStats(nodes)
      const stats = sessionStats ?? nodeStats
      const usage = deriveUsage(tokenUsage)
      return {
        decodeTokens: toCount(stats && stats.decodeTokens),
        decodeMs: toCount(stats && stats.decodeMs),
        uncachedInputTokens: usage.uncachedInputTokens,
        cacheReadTokens: usage.cacheReadTokens,
        cacheWriteTokens: usage.cacheWriteTokens,
        outputTokens: usage.outputTokens,
        turns: toCount(stats && stats.turns !== undefined ? stats.turns : nodeStats.turns),
        steps: toCount(stats && stats.steps !== undefined ? stats.steps : nodeStats.steps),
      }
    }

    function normalizeClientMetrics(metrics) {
      const normalized = {}
      for (const field of METRIC_FIELDS) normalized[field] = toCount(metrics && metrics[field])
      return normalized
    }

    function metricsSignature(metrics) {
      return METRIC_FIELDS.map((field) => String(metrics[field])).join(':')
    }

    function hasReportData(metrics) {
      return METRIC_FIELDS.some((field) => metrics[field] > 0)
    }

    // ---------------------------------------------------------------------
    // AISPEEDRANK client store
    // ---------------------------------------------------------------------

    function readBrowserStorage() {
      try {
        return globalThis.localStorage ?? null
      } catch {
        return null
      }
    }

    function normalizeServerUrl(value) {
      if (typeof value !== 'string') return null
      const trimmed = value.trim()
      if (!trimmed) return null
      try {
        const url = new URL(trimmed)
        if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
        if (url.username || url.password || url.search || url.hash) return null
        return url.toString().replace(/\/+$/u, '')
      } catch {
        return null
      }
    }

    function cleanNickname(value) {
      if (typeof value !== 'string') return ''
      return Array.from(value.replace(/[\u0000-\u001f\u007f]/gu, '').trim())
        .slice(0, 32)
        .join('')
    }

    function secureRandomBytes(length, cryptoImpl) {
      if (!cryptoImpl || typeof cryptoImpl.getRandomValues !== 'function') {
        throw new Error('secure random generator unavailable')
      }
      const bytes = new Uint8Array(length)
      cryptoImpl.getRandomValues(bytes)
      return bytes
    }

    function randomHex(length, cryptoImpl) {
      const bytes = secureRandomBytes(length, cryptoImpl)
      return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    }

    function randomUuid(cryptoImpl) {
      const bytes = secureRandomBytes(16, cryptoImpl)
      bytes[6] = (bytes[6] & 0x0f) | 0x40
      bytes[8] = (bytes[8] & 0x3f) | 0x80
      const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    }

    async function sha256Hex(text, cryptoImpl) {
      if (!cryptoImpl || !cryptoImpl.subtle || typeof cryptoImpl.subtle.digest !== 'function') {
        throw new Error('secure hashing unavailable')
      }
      const data = new TextEncoder().encode(text)
      const digest = await cryptoImpl.subtle.digest('SHA-256', data)
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    }

    function defaultState() {
      return {
        enabled: false,
        nickname: '',
        serverUrl: DEFAULT_SERVER_URL,
        participantId: '',
        participantSecret: '',
        status: 'idle',
        error: null,
        lastReportAt: null,
        me: null,
        syncRequest: 0,
      }
    }

    function loadStoredState(storage) {
      const base = defaultState()
      if (!storage) return base
      try {
        const raw = storage.getItem(STORAGE_KEY)
        if (!raw) return base
        const parsed = JSON.parse(raw)
        if (parsed === null || typeof parsed !== 'object') return base
        const participantValid =
          typeof parsed.participantId === 'string' &&
          UUID_RE.test(parsed.participantId) &&
          typeof parsed.participantSecret === 'string' &&
          SECRET_RE.test(parsed.participantSecret)
        return {
          ...base,
          enabled: parsed.enabled === true,
          nickname: cleanNickname(parsed.nickname),
          serverUrl: normalizeServerUrl(parsed.serverUrl) ?? DEFAULT_SERVER_URL,
          participantId: participantValid ? parsed.participantId : '',
          participantSecret: participantValid ? parsed.participantSecret : '',
        }
      } catch {
        return base
      }
    }

    function validMetricsForReport(metrics) {
      const normalized = normalizeClientMetrics(metrics)
      return normalized
    }

    /**
     * Build the small browser store shared by the settings page and the composer badge.
     * The store is injectable so its network and hashing behavior can be tested in Node.
     */
    function createRankStore(options = {}) {
      const {
        storage = readBrowserStorage(),
        fetchImpl = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined,
        cryptoImpl = globalThis.crypto,
        now = Date.now,
      } = options

      let state = loadStoredState(storage)
      const listeners = new Set()
      let reportChain = Promise.resolve()
      let meRequestSeq = 0
      let deleting = false

      function persist() {
        if (!storage) return
        try {
          storage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              enabled: state.enabled,
              nickname: state.nickname,
              serverUrl: state.serverUrl,
              participantId: state.participantId,
              participantSecret: state.participantSecret,
            }),
          )
        } catch {
          // Storage may be unavailable in private or locked-down contexts; the store still works in memory.
        }
      }

      function commit(patch, { persistChange = true } = {}) {
        state = { ...state, ...patch }
        if (persistChange) persist()
        for (const listener of [...listeners]) listener()
      }

      function ensureIdentity() {
        if (state.participantId && state.participantSecret) {
          return { id: state.participantId, secret: state.participantSecret }
        }
        const id = randomUuid(cryptoImpl)
        const secret = randomHex(32, cryptoImpl)
        commit({ participantId: id, participantSecret: secret })
        return { id, secret }
      }

      async function request(url, init = {}) {
        if (typeof fetchImpl !== 'function') {
          const error = new Error('fetch unavailable')
          error.code = 'network'
          throw error
        }
        const controller = typeof AbortController === 'function' ? new AbortController() : null
        const timer = controller ? setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : null
        try {
          return await fetchImpl(url, controller ? { ...init, signal: controller.signal } : init)
        } finally {
          if (timer !== null) clearTimeout(timer)
        }
      }

      async function readJson(response) {
        try {
          return await response.json()
        } catch {
          return null
        }
      }

      function setError(code, extra = {}) {
        commit({ status: 'error', error: { code, ...extra } })
      }

      function setEnabled(enabled) {
        if (!enabled) {
          commit({ enabled: false, status: 'idle', error: null })
          return true
        }
        const serverUrl = normalizeServerUrl(state.serverUrl)
        if (!serverUrl) {
          commit({ error: { code: 'invalid-server' } })
          return false
        }
        let identity
        try {
          identity = ensureIdentity()
        } catch {
          commit({ error: { code: 'secure-context' } })
          return false
        }
        const nickname = cleanNickname(state.nickname) || `DSH-${identity.id.slice(0, 6)}`
        commit({ enabled: true, serverUrl, nickname, status: 'idle', error: null })
        return true
      }

      function updateProfile({ nickname, serverUrl }) {
        let nextUrl = state.serverUrl
        if (serverUrl !== undefined) {
          const normalized = normalizeServerUrl(serverUrl)
          if (!normalized) return false
          nextUrl = normalized
        }
        const nextNickname = nickname === undefined ? state.nickname : cleanNickname(nickname)
        if (nextUrl !== state.serverUrl) {
          commit({
            nickname: nextNickname,
            serverUrl: nextUrl,
            me: null,
            lastReportAt: null,
            status: 'idle',
            error: null,
          })
        } else {
          commit({ nickname: nextNickname, serverUrl: nextUrl })
        }
        return true
      }

      function requestSync() {
        commit({ syncRequest: state.syncRequest + 1 }, { persistChange: false })
      }

      async function sendReport(payload) {
        if (!state.enabled || deleting) return null
        commit({ status: 'syncing', error: null })

        let sessionKey
        try {
          sessionKey = await sha256Hex(`${payload.identity.id}|${payload.sessionId}`, cryptoImpl)
        } catch {
          setError('secure-context')
          return null
        }

        try {
          const response = await request(`${payload.serverUrl}/api/report`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${payload.identity.id}:${payload.identity.secret}`,
            },
            body: JSON.stringify({
              nickname: payload.nickname,
              sessionKey,
              metrics: payload.metrics,
            }),
          })
          const data = await readJson(response)
          if (!response.ok) {
            if (response.status === 401) {
              commit({
                participantId: '',
                participantSecret: '',
                me: null,
                status: 'error',
                error: { code: 'auth', status: response.status },
              })
              return null
            }
            if (!state.enabled) return null
            if (response.status === 409 && data && data.error === 'nickname_taken') {
              setError('nickname-taken', {
                status: response.status,
                message: data.error,
              })
              return null
            }
            if (response.status === 400 && data && data.error === 'nickname_blocked') {
              setError('nickname-blocked', {
                status: response.status,
                message: data.error,
              })
              return null
            }
            setError(response.status === 429 ? 'rate-limited' : 'http', {
              status: response.status,
              message: data && typeof data.error === 'string' ? data.error : undefined,
            })
            return null
          }
          if (!state.enabled) return null
          meRequestSeq += 1
          commit({
            status: 'ok',
            error: null,
            lastReportAt: now(),
            me: data && data.me ? data.me : state.me,
          })
          return data && data.me ? data.me : null
        } catch (error) {
          if (!state.enabled) return null
          setError('network', { message: error && error.message ? String(error.message) : undefined })
          return null
        }
      }

      function reportSession({ sessionId, metrics }) {
        if (!state.enabled || deleting) return Promise.resolve(null)
        const serverUrl = normalizeServerUrl(state.serverUrl)
        if (!serverUrl) {
          commit({ status: 'error', error: { code: 'invalid-server' } })
          return Promise.resolve(null)
        }
        if (typeof sessionId !== 'string' || sessionId.length === 0) return Promise.resolve(null)

        let identity
        try {
          identity = ensureIdentity()
        } catch {
          commit({ status: 'error', error: { code: 'secure-context' } })
          return Promise.resolve(null)
        }
        const nickname = cleanNickname(state.nickname) || `DSH-${identity.id.slice(0, 6)}`
        if (nickname !== state.nickname) commit({ nickname })

        const payload = {
          identity,
          serverUrl,
          sessionId,
          nickname,
          metrics: validMetricsForReport(metrics),
        }
        const run = reportChain.then(() => sendReport(payload))
        reportChain = run.catch(() => {})
        return run
      }

      async function loadMe() {
        if (!state.enabled || !state.participantId || !state.participantSecret || deleting) return null
        const serverUrl = normalizeServerUrl(state.serverUrl)
        if (!serverUrl) return null
        const seq = ++meRequestSeq
        const identity = { id: state.participantId, secret: state.participantSecret }
        try {
          const response = await request(`${serverUrl}/api/me`, {
            headers: {
              Authorization: `Bearer ${identity.id}:${identity.secret}`,
            },
          })
          const data = await readJson(response)
          if (!response.ok || seq !== meRequestSeq) return null
          if (
            !state.enabled ||
            state.participantId !== identity.id ||
            state.participantSecret !== identity.secret
          ) {
            return null
          }
          commit({ me: data && data.me ? data.me : null })
          return data && data.me ? data.me : null
        } catch {
          return null
        }
      }

      async function fetchLeaderboard(board = 'speed', limit = LEADERBOARD_LIMIT) {
        const serverUrl = normalizeServerUrl(state.serverUrl)
        if (!serverUrl) {
          const error = new Error('invalid server url')
          error.code = 'invalid-server'
          throw error
        }
        try {
          const response = await request(
            `${serverUrl}/api/leaderboard?board=${encodeURIComponent(board)}&limit=${encodeURIComponent(limit)}`,
          )
          const data = await readJson(response)
          if (!response.ok) {
            const error = new Error(`HTTP ${response.status}`)
            error.code = response.status === 429 ? 'rate-limited' : 'http'
            error.status = response.status
            throw error
          }
          return data
        } catch (error) {
          if (error && error.code) throw error
          const wrapped = new Error(error && error.message ? String(error.message) : 'network error')
          wrapped.code = 'network'
          throw wrapped
        }
      }

      async function deleteData() {
        if (deleting) return false
        deleting = true
        try {
          const identity =
            state.participantId && state.participantSecret
              ? { id: state.participantId, secret: state.participantSecret }
              : null
          if (identity) {
            const serverUrl = normalizeServerUrl(state.serverUrl)
            if (!serverUrl) {
              setError('invalid-server')
              return false
            }
            await reportChain
            try {
              const response = await request(`${serverUrl}/api/me`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${identity.id}:${identity.secret}` },
              })
              const data = await readJson(response)
              if (!response.ok) {
                setError(response.status === 401 ? 'auth' : 'delete-http', {
                  status: response.status,
                  message: data && typeof data.error === 'string' ? data.error : undefined,
                })
                return false
              }
            } catch (error) {
              setError('delete-network', {
                message: error && error.message ? String(error.message) : undefined,
              })
              return false
            }
          }
          commit({
            enabled: false,
            participantId: '',
            participantSecret: '',
            me: null,
            lastReportAt: null,
            status: 'idle',
            error: null,
          })
          return true
        } finally {
          deleting = false
        }
      }

      return {
        getState: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        setEnabled,
        updateProfile,
        requestSync,
        reportSession,
        loadMe,
        fetchLeaderboard,
        deleteData,
      }
    }

    const rankStore = createRankStore({
      storage: readBrowserStorage(),
      fetchImpl: typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined,
      cryptoImpl: globalThis.crypto,
      now: Date.now,
    })

    function useRankStore() {
      const [snapshot, setSnapshot] = useState(() => rankStore.getState())
      useEffect(() => {
        const sync = () => setSnapshot(rankStore.getState())
        const unsubscribe = rankStore.subscribe(sync)
        sync()
        return unsubscribe
      }, [])
      return snapshot
    }

    function rankErrorMessage(error, t) {
      if (!error) return ''
      switch (error.code) {
        case 'network':
          return t('errorNetwork')
        case 'invalid-server':
          return t('errorInvalidServer')
        case 'auth':
          return t('errorAuth')
        case 'rate-limited':
          return t('errorRateLimited')
        case 'nickname-taken':
          return t('errorNicknameTaken')
        case 'nickname-blocked':
          return t('errorNicknameBlocked')
        case 'secure-context':
          return t('errorSecureContext')
        case 'http':
          return t('errorHttp', { status: error.status ?? '?' })
        case 'delete-network':
          return t('errorDeleteNetwork')
        case 'delete-http':
          return t('errorDeleteHttp', { status: error.status ?? '?' })
        default:
          return error.message ? String(error.message) : t('errorGeneric')
      }
    }

    // ---------------------------------------------------------------------
    // Composer controls
    // ---------------------------------------------------------------------

    /**
     * A small composer-dock readout whose color tracks the session decode speed.
     * It adds to the dock and never replaces the shipped activity/usage controls.
     */
    function SpeedHeat({ useChat, useProjection, t }) {
      const projected = useProjection('sessionStats')
      const nodes = useChat((snapshot) => snapshot.legacy.nodes)
      const fallback = useMemo(() => deriveSpeed(nodes), [nodes])
      const stats = projected ?? fallback

      const decodeMs = stats && typeof stats.decodeMs === 'number' ? stats.decodeMs : 0
      const decodeTokens = stats && typeof stats.decodeTokens === 'number' ? stats.decodeTokens : 0
      if (!(decodeMs > 0) || !(decodeTokens > 0)) return null

      const tps = decodeTokens / (decodeMs / 1000)
      const color = speedColor(tps)
      const value = `${formatTps(tps)} ${t('unit')}`

      return h(
        'span',
        {
          'data-composer-stat': 'speed-heat',
          title: t('title'),
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '1px 8px',
            fontSize: 'calc(var(--dsh-content-font-size-secondary, 13px) - 1px)',
            lineHeight: 'calc(20px + var(--dsh-content-font-delta-secondary, 0px))',
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          },
        },
        h('span', {
          'aria-hidden': true,
          style: {
            width: '7px',
            height: '7px',
            flex: 'none',
            borderRadius: '50%',
            background: color,
            boxShadow: `0 0 8px ${color}`,
            transition: 'background-color 350ms ease, box-shadow 350ms ease',
          },
        }),
        h(
          'span',
          {
            style: {
              color,
              fontWeight: 500,
              transition: 'color 350ms ease',
            },
          },
          value,
        ),
      )
    }

    /**
     * Session-scoped reporter plus the compact rank badge shown under the composer.
     * Reporting is opt-in; when disabled this component stays dormant and renders nothing.
     */
    function RankBadge({ sessionId, useChat, useProjection, t }) {
      const state = useRankStore()
      const nodes = useChat((snapshot) => snapshot.legacy.nodes)
      const sessionStats = useProjection('sessionStats')
      const tokenUsage = useProjection('tokenUsage')
      const metrics = useMemo(
        () => deriveReportMetrics(sessionStats, nodes, tokenUsage),
        [sessionStats, nodes, tokenUsage],
      )
      const signature = useMemo(() => metricsSignature(metrics), [metrics])
      const metricsRef = useRef(metrics)
      metricsRef.current = metrics

      useEffect(() => {
        if (!state.enabled) return undefined
        const currentMetrics = metricsRef.current
        if (!hasReportData(currentMetrics)) return undefined

        const timer = setTimeout(() => {
          void rankStore.reportSession({ sessionId, metrics: currentMetrics })
        }, REPORT_DEBOUNCE_MS)
        return () => clearTimeout(timer)
      }, [
        state.enabled,
        state.nickname,
        state.serverUrl,
        state.syncRequest,
        signature,
        sessionId,
      ])

      useEffect(() => {
        if (!state.enabled || !state.participantId) return undefined
        let cancelled = false
        const refresh = () => {
          if (!cancelled) void rankStore.loadMe()
        }
        refresh()
        const timer = setInterval(refresh, ME_REFRESH_MS)
        return () => {
          cancelled = true
          clearInterval(timer)
        }
      }, [state.enabled, state.participantId, state.serverUrl])

      if (!state.enabled || !state.me) return null
      const speedRank = state.me.speed && Number.isFinite(state.me.speed.rank) ? state.me.speed.rank : null
      const usageRank = state.me.usage && Number.isFinite(state.me.usage.rank) ? state.me.usage.rank : null
      if (speedRank === null && usageRank === null) return null

      const primary =
        speedRank !== null
          ? t('badgeSpeed', { rank: speedRank })
          : t('badgeUsage', { rank: usageRank })
      const title = t('badgeTitle', {
        speed: speedRank === null ? t('unranked') : `#${speedRank}`,
        usage: usageRank === null ? t('unranked') : `#${usageRank}`,
        tokens: formatTokenCount(state.me.usage && state.me.usage.totalTokens),
      })
      const leaderboardUrl = normalizeServerUrl(state.serverUrl) ?? DEFAULT_SERVER_URL

      return h(
        'a',
        {
          'data-composer-stat': 'aispeedrank',
          href: leaderboardUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          title: `${title} · ${t('badgeOpenHint')}`,
          'aria-label': `${primary} — ${t('badgeOpenHint')}`,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '1px 8px',
            border: '1px solid var(--dsw-alias-border-l2)',
            borderRadius: 'var(--dsw-radius-sm)',
            color: 'var(--dsw-alias-label-secondary)',
            cursor: 'pointer',
            textDecoration: 'none',
            fontSize: 'calc(var(--dsh-content-font-size-secondary, 13px) - 1px)',
            lineHeight: 'calc(20px + var(--dsh-content-font-delta-secondary, 0px))',
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          },
        },
        primary,
      )
    }

    // ---------------------------------------------------------------------
    // Settings surface
    // ---------------------------------------------------------------------

    function RankSettings({ t }) {
      const state = useRankStore()
      const [tab, setTab] = useState('speed')
      const [refreshTick, setRefreshTick] = useState(0)
      const [nicknameDraft, setNicknameDraft] = useState(state.nickname)
      const [serverDraft, setServerDraft] = useState(state.serverUrl)
      const [formError, setFormError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [confirmDelete, setConfirmDelete] = useState(false)
      const [deleting, setDeleting] = useState(false)
      const [boardState, setBoardState] = useState({
        board: null,
        loading: true,
        entries: [],
        error: null,
        speedMinTokens: null,
      })

      useEffect(() => {
        setNicknameDraft(state.nickname)
        setServerDraft(state.serverUrl)
      }, [state.nickname, state.serverUrl])

      useEffect(() => {
        if (!state.enabled || !state.participantId) return undefined
        void rankStore.loadMe()
        return undefined
      }, [state.enabled, state.participantId, state.serverUrl, refreshTick])

      useEffect(() => {
        let cancelled = false
        const requestedBoard = tab
        setBoardState((previous) => ({
          board: requestedBoard,
          loading: true,
          entries: previous.board === requestedBoard ? previous.entries : [],
          error: null,
          speedMinTokens: previous.board === requestedBoard ? previous.speedMinTokens : null,
        }))
        rankStore
          .fetchLeaderboard(requestedBoard, LEADERBOARD_LIMIT)
          .then((data) => {
            if (cancelled) return
            setBoardState({
              board: requestedBoard,
              loading: false,
              entries: Array.isArray(data && data.entries) ? data.entries : [],
              error: null,
              speedMinTokens: data && Number.isFinite(data.speedMinTokens) ? data.speedMinTokens : null,
            })
          })
          .catch((error) => {
            if (cancelled) return
            setBoardState({
              board: requestedBoard,
              loading: false,
              entries: [],
              error,
              speedMinTokens: null,
            })
          })
        return () => {
          cancelled = true
        }
      }, [tab, state.serverUrl, state.lastReportAt, refreshTick])

      function handleToggle() {
        if (deleting) return
        if (state.enabled) {
          rankStore.setEnabled(false)
          setNotice(null)
          setFormError(null)
          return
        }
        const normalized = normalizeServerUrl(serverDraft)
        if (!normalized) {
          setFormError('invalid-server')
          return
        }
        if (!rankStore.updateProfile({ nickname: nicknameDraft, serverUrl: normalized })) {
          setFormError('invalid-server')
          return
        }
        if (!rankStore.setEnabled(true)) {
          setFormError('invalid-server')
          return
        }
        setFormError(null)
        setNotice(null)
        rankStore.requestSync()
      }

      function handleSave() {
        const normalized = normalizeServerUrl(serverDraft)
        if (!normalized) {
          setFormError('invalid-server')
          return
        }
        if (!rankStore.updateProfile({ nickname: nicknameDraft, serverUrl: normalized })) {
          setFormError('invalid-server')
          return
        }
        setFormError(null)
        setServerDraft(normalized)
        setNotice('noticeSaved')
        if (state.enabled) rankStore.requestSync()
      }

      function handleSync() {
        if (!state.enabled || deleting) return
        rankStore.requestSync()
        setNotice('noticeSyncQueued')
      }

      async function handleDelete() {
        if (deleting) return
        if (!confirmDelete) {
          setConfirmDelete(true)
          return
        }
        setDeleting(true)
        const deleted = await rankStore.deleteData()
        setDeleting(false)
        if (deleted) {
          setConfirmDelete(false)
          setNotice('noticeDeleted')
          setRefreshTick((value) => value + 1)
        }
      }

      const statusText =
        !state.enabled
          ? t('statusOff')
          : state.status === 'syncing'
            ? t('statusSyncing')
            : state.status === 'error'
              ? t('statusError', { message: rankErrorMessage(state.error, t) })
              : state.status === 'ok'
                ? t('statusSynced')
                : t('statusWaiting')
      const statusClass =
        state.enabled && state.status === 'error'
          ? ' error'
          : state.enabled && state.status === 'ok'
            ? ' ok'
            : ''

      const me = state.me
      const speedRank = me && me.speed && Number.isFinite(me.speed.rank) ? me.speed.rank : null
      const usageRank = me && me.usage && Number.isFinite(me.usage.rank) ? me.usage.rank : null
      const myChips = []
      if (speedRank !== null) {
        myChips.push(
          h(
            'span',
            { key: 'speed-rank', className: 'aisr-chip strong' },
            t('myRankSpeed', { rank: speedRank }),
          ),
        )
      }
      if (usageRank !== null) {
        myChips.push(
          h(
            'span',
            { key: 'usage-rank', className: 'aisr-chip strong' },
            t('myRankUsage', { rank: usageRank }),
          ),
        )
      }

      const entries = Array.isArray(boardState.entries) ? boardState.entries : []
      const boardError =
        boardState.error === null
          ? null
          : t('boardError', { message: rankErrorMessage(boardState.error, t) })
      const displayedSpeedMinTokens = boardState.speedMinTokens ?? 100
      const myRankForBoard = tab === 'speed' ? speedRank : usageRank
      const myNickname = me && typeof me.nickname === 'string' ? me.nickname : null
      const formErrorMessage = formError === null ? null : rankErrorMessage({ code: formError }, t)

      return h(
        'section',
        { className: 'aisr-root', 'data-aispeedrank-settings': '' },
        h('style', null, SETTINGS_CSS),
        h(
          'header',
          { className: 'aisr-header' },
          h('h2', { className: 'aisr-title' }, t('brand')),
          h('p', { className: 'aisr-intro' }, t('intro')),
        ),
        h(
          'div',
          { className: 'aisr-card' },
          h(
            'div',
            { className: 'aisr-row' },
            h(
              'label',
              { className: 'aisr-toggle' },
              h('input', {
                type: 'checkbox',
                checked: state.enabled,
                disabled: deleting,
                onChange: handleToggle,
              }),
              h('span', null, t('enable')),
            ),
            h('span', { className: `aisr-status${statusClass}`, role: 'status' }, statusText),
          ),
          h('p', { className: 'aisr-hint' }, t('enableHint')),
          h(
            'label',
            { className: 'aisr-field' },
            h('span', null, t('nicknameLabel')),
            h('input', {
              className: 'aisr-input',
              type: 'text',
              value: nicknameDraft,
              placeholder: t('nicknamePlaceholder'),
              disabled: deleting,
              onChange: (event) => setNicknameDraft(event.target.value),
            }),
          ),
          h('p', { className: 'aisr-hint' }, t('nicknameHint')),
          h(
            'details',
            { className: 'aisr-advanced' },
            h('summary', null, t('advanced')),
            h(
              'div',
              { className: 'aisr-advanced-content' },
              h(
                'label',
                { className: 'aisr-field' },
                h('span', null, t('serverLabel')),
                h('input', {
                  className: 'aisr-input',
                  type: 'url',
                  inputMode: 'url',
                  spellCheck: false,
                  value: serverDraft,
                  disabled: deleting,
                  onChange: (event) => setServerDraft(event.target.value),
                }),
              ),
              h('p', { className: 'aisr-hint' }, t('serverHint')),
            ),
          ),
          formErrorMessage !== null
            ? h('p', { className: 'aisr-status error', role: 'alert' }, formErrorMessage)
            : null,
          h(
            'div',
            { className: 'aisr-actions' },
            h(
              'button',
              { type: 'button', className: 'aisr-btn', disabled: deleting, onClick: handleSave },
              t('save'),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'aisr-btn',
                disabled: !state.enabled || deleting,
                onClick: handleSync,
              },
              t('syncNow'),
            ),
            h(
              'div',
              { className: 'aisr-delete-group' },
              confirmDelete
                ? [
                    h(
                      'button',
                      {
                        key: 'confirm',
                        type: 'button',
                        className: 'aisr-btn danger',
                        disabled: deleting,
                        onClick: handleDelete,
                      },
                      t('confirmDelete'),
                    ),
                    h(
                      'button',
                      {
                        key: 'cancel',
                        type: 'button',
                        className: 'aisr-btn',
                        disabled: deleting,
                        onClick: () => setConfirmDelete(false),
                      },
                      t('cancel'),
                    ),
                  ]
                : h(
                    'button',
                    {
                      type: 'button',
                      className: 'aisr-btn danger',
                      disabled: deleting || !state.participantId,
                      onClick: handleDelete,
                    },
                    t('deleteData'),
                  ),
            ),
          ),
          h('p', { className: 'aisr-hint' }, t('deleteHint')),
          notice !== null ? h('p', { className: 'aisr-notice', role: 'status' }, t(notice)) : null,
        ),
        h(
          'div',
          { className: 'aisr-card aisr-privacy' },
          h('h3', { className: 'aisr-card-title' }, t('consentTitle')),
          h('p', { className: 'aisr-hint' }, t('consentSend')),
          h('p', { className: 'aisr-hint' }, t('consentNotSend')),
          h('p', { className: 'aisr-hint' }, t('publicNotice')),
          h('p', { className: 'aisr-hint' }, t('coverageHint')),
        ),
        h(
          'div',
          { className: 'aisr-card' },
          h(
            'div',
            { className: 'aisr-section-head' },
            h('h3', { className: 'aisr-section-title' }, t('myRankTitle')),
          ),
          !state.enabled
            ? h('p', { className: 'aisr-hint' }, t('statusOff'))
            : myChips.length > 0
              ? h('div', { className: 'aisr-me-chips' }, myChips)
              : h('p', { className: 'aisr-hint' }, t('myRankEmpty')),
        ),
        h(
          'div',
          { className: 'aisr-card' },
          h(
            'div',
            { className: 'aisr-section-head' },
            h('h3', { className: 'aisr-section-title' }, t('leaderboardTitle')),
            h(
              'button',
              {
                type: 'button',
                className: 'aisr-btn',
                onClick: () => setRefreshTick((value) => value + 1),
              },
              t('refresh'),
            ),
          ),
          h(
            'div',
            { className: 'aisr-tabs', role: 'tablist', 'aria-label': t('leaderboardTitle') },
            h(
              'button',
              {
                type: 'button',
                role: 'tab',
                className: 'aisr-tab',
                'aria-selected': tab === 'speed',
                onClick: () => setTab('speed'),
              },
              t('boardSpeed'),
            ),
            h(
              'button',
              {
                type: 'button',
                role: 'tab',
                className: 'aisr-tab',
                'aria-selected': tab === 'usage',
                onClick: () => setTab('usage'),
              },
              t('boardUsage'),
            ),
          ),
          boardError !== null
            ? h(
                'div',
                { className: 'aisr-empty', role: 'alert' },
                boardError,
                ' ',
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'aisr-btn',
                    onClick: () => setRefreshTick((value) => value + 1),
                  },
                  t('retry'),
                ),
              )
            : boardState.loading && entries.length === 0
              ? h('div', { className: 'aisr-empty' }, t('boardLoading'))
              : entries.length === 0
                ? h('div', { className: 'aisr-empty' }, t('boardEmpty'))
                : h(
                    'div',
                    { className: 'aisr-table-wrap' },
                    h(
                      'table',
                      { className: 'aisr-table' },
                      h(
                        'thead',
                        null,
                        h(
                          'tr',
                          null,
                          h('th', null, t('tableRank')),
                          h('th', null, t('tablePlayer')),
                          h('th', { className: 'num' }, t('tableSpeed')),
                          h('th', { className: 'num' }, t('tableUsage')),
                        ),
                      ),
                      h(
                        'tbody',
                        null,
                        entries.map((entry, index) => {
                          const isMe =
                            myNickname !== null &&
                            entry.nickname === myNickname &&
                            myRankForBoard !== null &&
                            entry.rank === myRankForBoard
                          const speedText =
                            entry.speedTps === null || entry.speedTps === undefined
                              ? '—'
                              : `${formatTps(entry.speedTps)} ${t('unit')}`
                          return h(
                            'tr',
                            { key: `${entry.rank}-${entry.nickname}-${index}`, className: isMe ? 'aisr-me' : '' },
                            h('td', { className: 'aisr-rank' }, `#${entry.rank}`),
                            h('td', null, entry.nickname),
                            h(
                              'td',
                              { className: `num${tab === 'speed' && speedText !== '—' ? ' strong' : ''}` },
                              speedText,
                            ),
                            h(
                              'td',
                              { className: `num${tab === 'usage' ? ' strong' : ''}` },
                              formatTokenCount(entry.totalTokens),
                            ),
                          )
                        }),
                      ),
                    ),
                  ),
          h(
            'p',
            { className: 'aisr-hint' },
            tab === 'speed'
              ? t('speedRule', { min: displayedSpeedMinTokens })
              : t('usageRule'),
          ),
        ),
      )
    }

    const LOCALE_ZH = {
      unit: 'tok/s',
      title: '本会话平均输出速度：越蓝越慢，越红越快。',
      brand: 'AISPEEDRANK',
      intro: '可选加入 AISPEEDRANK：把你的输出速度和 token 用量同步到公开榜单。默认关闭，开启后才会上传。',
      consentTitle: '会上传什么',
      consentSend: '随机匿名参与 ID、你设置的昵称、会话平均 tok/s、输入（含缓存读写）/输出 token 数量和轮次/步骤数。',
      consentNotSend: '不会上传对话内容、提示词、文件路径、API Key 或原始会话 ID。会话标识会在浏览器里先哈希。',
      publicNotice: '开启后，你的昵称、速度和用量会公开显示在榜单上。',
      coverageHint: '插件观察到的会话会自动上报；从未打开的旧会话要打开一次才会补上。',
      enable: '参与 AISPEEDRANK',
      enableHint: '随时可以停止上报。停止后服务器上的已有数据仍会保留，除非你主动删除。',
      nicknameLabel: '榜单昵称',
      nicknamePlaceholder: '留空会自动生成',
      nicknameHint: '昵称全局唯一、不区分大小写，且不能包含不允许的内容；不符合时会提示你换一个。',
      serverLabel: '服务器地址',
      serverHint: '自部署或本地测试时使用；正式发布时应改成公网 HTTPS 地址。',
      advanced: '高级：服务器地址',
      save: '保存资料',
      noticeSaved: '资料已保存',
      syncNow: '同步当前会话',
      noticeSyncQueued: '已请求同步',
      deleteData: '删除我的服务器数据',
      deleteHint: '会从服务器删除你的参与身份和全部会话快照，并停止上报。',
      confirmDelete: '确认删除全部数据',
      cancel: '取消',
      noticeDeleted: '服务器数据已删除',
      statusOff: '未开启上报',
      statusSyncing: '正在同步…',
      statusWaiting: '已开启，等待当前会话数据',
      statusSynced: '已同步',
      statusError: '操作失败：{message}',
      myRankTitle: '我的名次',
      myRankEmpty: '还没有排名。完成一次模型输出后会自动上报。',
      myRankSpeed: '速度榜 #{rank}',
      myRankUsage: '用量榜 #{rank}',
      badgeSpeed: '速榜 #{rank}',
      badgeUsage: '量榜 #{rank}',
      badgeTitle: 'AISPEEDRANK：速度榜 {speed}，用量榜 {usage}，累计 {tokens} token',
      badgeOpenHint: '点击打开榜单',
      unranked: '未上榜',
      leaderboardTitle: '榜单',
      boardSpeed: '速度榜',
      boardUsage: '用量榜',
      tableRank: '名次',
      tablePlayer: '玩家',
      tableSpeed: '速度',
      tableUsage: '用量',
      boardLoading: '正在读取榜单…',
      boardEmpty: '还没有人上榜。',
      boardError: '榜单加载失败：{message}',
      retry: '重试',
      refresh: '刷新',
      speedRule: '速度榜取各会话平均速度的最高值；会话至少需要 {min} 个解码 token。',
      usageRule: '用量榜累计所有上报会话的输入与输出 token。',
      errorNetwork: '无法连接服务器',
      errorInvalidServer: '请输入有效的 http(s) 服务器地址',
      errorAuth: '服务器拒绝了这个参与身份',
      errorRateLimited: '上报太频繁，请稍后再试',
      errorNicknameTaken: '这个昵称已经被占用，请换一个昵称',
      errorNicknameBlocked: '这个昵称包含不允许的内容，请换一个昵称',
      errorSecureContext: '当前页面不是安全上下文，无法生成安全身份或哈希会话标识',
      errorHttp: '服务器返回 HTTP {status}',
      errorDeleteNetwork: '无法连接服务器，数据未删除',
      errorDeleteHttp: '服务器返回 HTTP {status}，数据未删除',
      errorGeneric: '发生未知错误',
      tokens: 'token',
    }

    const LOCALE_EN = {
      unit: 'tok/s',
      title: 'Session average output speed: blue is slower, red is faster.',
      brand: 'AISPEEDRANK',
      intro: 'Optionally join AISPEEDRANK and share your output speed and token usage with the public leaderboard. Sharing is off by default.',
      consentTitle: 'What gets uploaded',
      consentSend: 'A random anonymous participant ID, your chosen nickname, session average tok/s, input (including cache reads/writes) and output token counts, and turn/step counts.',
      consentNotSend: 'Never uploaded: conversation content, prompts, file paths, API keys, or raw session IDs. Session identifiers are hashed locally first.',
      publicNotice: 'Your nickname, speed, and usage appear publicly once you opt in.',
      coverageHint: 'Sessions seen by the plugin are reported automatically; an old session must be opened once to be included.',
      enable: 'Participate in AISPEEDRANK',
      enableHint: 'You can stop sharing at any time. Existing server data remains until you delete it.',
      nicknameLabel: 'Leaderboard nickname',
      nicknamePlaceholder: 'Leave blank to generate one',
      nicknameHint: 'Nicknames are globally unique, case-insensitive, and must not contain blocked words; if one is rejected, you will be asked to choose another.',
      serverLabel: 'Server address',
      serverHint: 'Use a self-hosted or local test server; point release builds at a public HTTPS address.',
      advanced: 'Advanced: server address',
      save: 'Save profile',
      noticeSaved: 'Profile saved',
      syncNow: 'Sync current session',
      noticeSyncQueued: 'Sync requested',
      deleteData: 'Delete my server data',
      deleteHint: 'Delete your participant identity and all session snapshots from the server, and stop sharing.',
      confirmDelete: 'Confirm delete everything',
      cancel: 'Cancel',
      noticeDeleted: 'Server data deleted',
      statusOff: 'Sharing is off',
      statusSyncing: 'Syncing…',
      statusWaiting: 'Sharing is on; waiting for current-session data',
      statusSynced: 'Synced',
      statusError: 'Action failed: {message}',
      myRankTitle: 'My rank',
      myRankEmpty: 'No rank yet. Finish a model response to report your first snapshot.',
      myRankSpeed: 'Speed #{rank}',
      myRankUsage: 'Usage #{rank}',
      badgeSpeed: 'Speed #{rank}',
      badgeUsage: 'Usage #{rank}',
      badgeTitle: 'AISPEEDRANK — speed {speed}, usage {usage}, {tokens} tokens total',
      badgeOpenHint: 'Click to open the leaderboard',
      unranked: 'unranked',
      leaderboardTitle: 'Leaderboard',
      boardSpeed: 'Speed board',
      boardUsage: 'Usage board',
      tableRank: 'Rank',
      tablePlayer: 'Player',
      tableSpeed: 'Speed',
      tableUsage: 'Usage',
      boardLoading: 'Loading leaderboard…',
      boardEmpty: 'No ranked players yet.',
      boardError: 'Could not load leaderboard: {message}',
      retry: 'Retry',
      refresh: 'Refresh',
      speedRule: 'Best session average across reported sessions; a session needs at least {min} decode tokens.',
      usageRule: 'Usage sums input and output tokens across all reported sessions.',
      errorNetwork: 'Could not reach the server',
      errorInvalidServer: 'Enter a valid http(s) server address',
      errorAuth: 'The server rejected this participant identity',
      errorRateLimited: 'Too many uploads; try again shortly',
      errorNicknameTaken: 'That nickname is already taken; choose another one',
      errorNicknameBlocked: 'That nickname contains blocked content; choose another one',
      errorSecureContext: 'This page is not a secure context, so it cannot create a secure identity or hash session IDs',
      errorHttp: 'Server returned HTTP {status}',
      errorDeleteNetwork: 'Could not reach the server; nothing was deleted',
      errorDeleteHttp: 'Server returned HTTP {status}; nothing was deleted',
      errorGeneric: 'Something went wrong',
      tokens: 'tokens',
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(
          () =>
            ctx.locale.register(NS, {
              zh: LOCALE_ZH,
              en: LOCALE_EN,
            }),
          'token-speed-heat: locale',
        )

        ctx.slots.inject('conversation.composer.dock', function* () {
          yield ctx.slots.register(
            {
              name: 'conversation.composer.dock',
              id: 'speed-heat',
              order: 2,
              locale: NS,
            },
            SpeedHeat,
          )
          yield ctx.slots.register(
            {
              name: 'conversation.composer.dock',
              id: 'aispeedrank',
              order: 3,
              locale: NS,
            },
            RankBadge,
          )
        })

        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            {
              name: 'settings.section',
              id: 'aispeedrank',
              order: 40,
              label: 'AISPEEDRANK',
              locale: NS,
            },
            RankSettings,
          ),
        )
      },
      // Exported for local logic tests; the plugin loader only consumes apply/inject.
      speedColor,
      formatTps,
      deriveSpeed,
      deriveNodeStats,
      deriveUsage,
      createRankStore,
      rankStore,
      normalizeServerUrl,
      SpeedHeat,
      RankBadge,
      RankSettings,
      PLUGIN_VERSION,
    }
  },
})
