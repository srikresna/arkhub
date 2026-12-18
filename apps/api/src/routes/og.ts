import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm"
import sharp, { type OverlayOptions } from "sharp"
import { join, resolve } from "node:path"
import {
  DbService,
  chartQuestAttempts,
  chartQuestScenarios,
  roles,
  tradeJournalCharts,
  tradeJournals,
  tradeReviews,
  tradingPlans,
  userGamificationProfiles,
  userRoles,
  users
} from "@phark/db"
import { computeJournalAnalytics, formatAssetClassLabel, resolvePhiRank } from "@phark/shared"
import { MediaService } from "../services/media"
import { AppConfigService } from "../services/config"
import { appRuntime } from "../runtime"

const OG_PNG_CACHE_MAX = 100
const OG_PNG_CACHE_TTL_MS = 5 * 60_000
const OG_MISSING_CACHE_MAX = 200
const OG_MISSING_CACHE_TTL_MS = 60_000
const MAX_CONCURRENT_OG_RENDERS = 3
const SAFE_CHART_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}\.webp$/

interface OgPngCacheEntry {
  readonly buffer: Buffer
  readonly etag: string
  readonly expiresAt: number
}

const ogPngCache = new Map<string, OgPngCacheEntry>()
const ogMissingCache = new Map<string, number>()
const ogInFlight = new Map<string, Promise<OgPngCacheEntry | null>>()
const wordmarkCache = new Map<number, Promise<Buffer | null>>()
let fallbackOgEntryPromise: Promise<OgPngCacheEntry> | null = null

export function invalidatePerformanceOgCache(identifiers: readonly (string | null | undefined)[]): void {
  for (const raw of identifiers) {
    const clean = raw?.trim().replace(/^@/, "").toLowerCase()
    if (!clean) continue
    for (const period of ["weekly", "monthly"] as const) {
      const key = `p:${clean}:${period}`
      ogPngCache.delete(key)
      ogMissingCache.delete(key)
    }
  }
}

let activeOgRenders = 0
const ogRenderWaiters: (() => void)[] = []

async function withOgRenderSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeOgRenders >= MAX_CONCURRENT_OG_RENDERS) {
    await new Promise<void>((resolveWait) => {
      ogRenderWaiters.push(resolveWait)
    })
  }
  activeOgRenders += 1
  try {
    return await fn()
  } finally {
    activeOgRenders = Math.max(0, activeOgRenders - 1)
    const next = ogRenderWaiters.shift()
    if (next) next()
  }
}

function makeOgEntry(buffer: Buffer, ttlMs: number): OgPngCacheEntry {
  return {
    buffer,
    etag: `"og-${Bun.hash(buffer).toString(36)}"`,
    expiresAt: Date.now() + ttlMs
  }
}

function getCachedOgPng(key: string): OgPngCacheEntry | null {
  const entry = ogPngCache.get(key)
  if (!entry) return null
  if (entry.expiresAt <= Date.now()) {
    ogPngCache.delete(key)
    return null
  }
  ogPngCache.delete(key)
  ogPngCache.set(key, entry)
  return entry
}

function setCachedOgPng(key: string, buffer: Buffer): OgPngCacheEntry {
  const entry = makeOgEntry(buffer, OG_PNG_CACHE_TTL_MS)
  ogPngCache.delete(key)
  while (ogPngCache.size >= OG_PNG_CACHE_MAX) {
    const oldestKey = ogPngCache.keys().next().value
    if (oldestKey === undefined) break
    ogPngCache.delete(oldestKey)
  }
  ogPngCache.set(key, entry)
  return entry
}

function isKnownMissingOg(key: string): boolean {
  const expiresAt = ogMissingCache.get(key)
  if (expiresAt === undefined) return false
  if (expiresAt <= Date.now()) {
    ogMissingCache.delete(key)
    return false
  }
  return true
}

function markMissingOg(key: string): void {
  ogMissingCache.delete(key)
  while (ogMissingCache.size >= OG_MISSING_CACHE_MAX) {
    const oldestKey = ogMissingCache.keys().next().value
    if (oldestKey === undefined) break
    ogMissingCache.delete(oldestKey)
  }
  ogMissingCache.set(key, Date.now() + OG_MISSING_CACHE_TTL_MS)
}

function etagMatches(ifNoneMatchHeader: string | null, etag: string): boolean {
  if (!ifNoneMatchHeader) return false
  if (ifNoneMatchHeader.trim() === "*") return true
  const normalizedTarget = etag.replace(/^W\//, "")
  for (const part of ifNoneMatchHeader.split(",")) {
    const token = part.trim().replace(/^W\//, "")
    if (token === normalizedTarget) return true
  }
  return false
}

function buildOgPngResponse(
  request: Request,
  entry: OgPngCacheEntry,
  cacheControl: string
): Response {
  const headers = {
    "Content-Type": "image/png",
    "Cache-Control": cacheControl,
    ETag: entry.etag,
    "X-Content-Type-Options": "nosniff"
  }
  if (etagMatches(request.headers.get("if-none-match"), entry.etag)) {
    return new Response(null, { status: 304, headers })
  }
  return new Response(new Uint8Array(entry.buffer), { headers })
}

async function getFallbackOgEntry(): Promise<OgPngCacheEntry> {
  if (!fallbackOgEntryPromise) {
    fallbackOgEntryPromise = withOgRenderSlot(async () => {
      const png = await renderFallbackOgPng()
      return makeOgEntry(png, Number.MAX_SAFE_INTEGER)
    }).catch((err) => {
      fallbackOgEntryPromise = null
      throw err
    })
  }
  return fallbackOgEntryPromise
}

async function getOrRenderOgEntry(
  cacheKey: string,
  loader: () => Promise<Buffer | null>
): Promise<OgPngCacheEntry> {
  const cached = getCachedOgPng(cacheKey)
  if (cached) return cached
  if (isKnownMissingOg(cacheKey)) return getFallbackOgEntry()

  let pending = ogInFlight.get(cacheKey)
  if (!pending) {
    pending = (async () => {
      const rendered = await loader()
      if (!rendered) {
        markMissingOg(cacheKey)
        return null
      }
      ogMissingCache.delete(cacheKey)
      return setCachedOgPng(cacheKey, rendered)
    })().finally(() => {
      if (ogInFlight.get(cacheKey) === pending) {
        ogInFlight.delete(cacheKey)
      }
    })
    ogInFlight.set(cacheKey, pending)
  }

  const resolved = await pending
  return resolved ?? getFallbackOgEntry()
}

function escapeXml(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;")
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean)
  const lines: string[] = []
  let current = ""
  for (const w of words) {
    if (!current) {
      current = w.slice(0, maxChars)
      continue
    }
    if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`
    } else {
      lines.push(current)
      if (lines.length >= maxLines) break
      current = w.slice(0, maxChars)
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current)
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1]!.slice(0, Math.max(4, maxChars - 1))}…`
  }
  return lines
}

function formatRBadge(r: number | null): { text: string; color: string; bg: string } {
  if (r === null || !Number.isFinite(r)) {
    return { text: "OPEN", color: "#D8B86A", bg: "#221D12" }
  }
  const fixed = Number(r.toFixed(2))
  if (fixed > 0) {
    return { text: `+${fixed}R`, color: "#34D399", bg: "#0E241C" }
  }
  if (fixed < 0) {
    return { text: `${fixed}R`, color: "#F87171", bg: "#291416" }
  }
  return { text: "0.0R BE", color: "#D8B86A", bg: "#221D12" }
}

async function loadPublicJournalForOg(rawSlug: string) {
  const slug = rawSlug.replace(/\.png$/i, "").trim().toLowerCase()
  return appRuntime.runPromise(
    Effect.gen(function* () {
      const config = yield* AppConfigService
      if (!slug || slug.length > 120) {
        return { found: false as const, slug, webUrl: config.webUrl }
      }

      const dbService = yield* DbService
      const media = yield* MediaService

      const [trade] = yield* dbService.query(
        (db) =>
          db
            .select({
              id: tradeJournals.id,
              userId: tradeJournals.userId,
              assetClass: tradeJournals.assetClass,
              symbol: tradeJournals.symbol,
              direction: tradeJournals.direction,
              rMultiple: tradeJournals.rMultiple,
              netPnl: tradeJournals.netPnl,
              currency: tradeJournals.currency,
              openedAt: tradeJournals.openedAt,
              notes: tradeJournals.notes,
              metadata: tradeJournals.metadata
            })
            .from(tradeJournals)
            .where(
              and(
                sql`${tradeJournals.metadata}->'share'->>'slug' = ${slug}`,
                sql`${tradeJournals.metadata}->'share'->>'enabled' = 'true'`
              )
            )
            .limit(1),
        "ogGetPublicJournal"
      )

      if (!trade) return { found: false as const, slug, webUrl: config.webUrl }

      const share = trade.metadata?.share
      const showPnl = share?.showPnl ?? false
      const showMentorReview = share?.showMentorReview ?? true

      const [[authorRow], authorRoles, charts, reviews] = yield* Effect.all(
        [
          dbService.query(
            (db) =>
              db
                .select({
                  name: users.name,
                  discordUsername: users.discordUsername,
                  telegramUsername: users.telegramUsername
                })
                .from(users)
                .where(eq(users.id, trade.userId))
                .limit(1),
            "ogGetAuthor"
          ),
          dbService.query(
            (db) =>
              db
                .select({ name: roles.name, priority: roles.priority })
                .from(userRoles)
                .innerJoin(roles, eq(userRoles.roleId, roles.id))
                .where(eq(userRoles.userId, trade.userId))
                .orderBy(desc(roles.priority))
                .limit(1),
            "ogGetAuthorRoles"
          ),
          dbService.query(
            (db) =>
              db
                .select({
                  phase: tradeJournalCharts.phase,
                  timeframe: tradeJournalCharts.timeframe,
                  customTimeframe: tradeJournalCharts.customTimeframe,
                  imageUrl: tradeJournalCharts.imageUrl
                })
                .from(tradeJournalCharts)
                .where(eq(tradeJournalCharts.journalId, trade.id))
                .orderBy(tradeJournalCharts.sortOrder),
            "ogGetCharts"
          ),
          showMentorReview
            ? dbService.query(
                (db) =>
                  db
                    .select({ disciplineScore: tradeReviews.disciplineScore })
                    .from(tradeReviews)
                    .where(eq(tradeReviews.journalId, trade.id))
                    .orderBy(desc(tradeReviews.createdAt))
                    .limit(1),
                "ogGetReview"
              )
            : Effect.succeed([])
        ],
        { concurrency: "unbounded" }
      )

      const handle =
        share?.displayHandle ||
        authorRow?.discordUsername ||
        authorRow?.telegramUsername ||
        authorRow?.name ||
        "ΦARK Trader"

      const firstChart = charts[0] ?? null
      let firstChartPath: string | null = null
      if (firstChart?.imageUrl) {
        const filename = firstChart.imageUrl.split("/").pop()
        if (filename && SAFE_CHART_FILENAME_RE.test(filename)) {
          firstChartPath = media.resolveChartPath(filename)
        }
      }

      return {
        found: true as const,
        slug,
        webUrl: config.webUrl,
        trade,
        handle,
        roleName: authorRoles[0]?.name ?? "Member",
        chartsCount: charts.length,
        firstChart,
        firstChartPath,
        disciplineScore: reviews[0]?.disciplineScore ?? null,
        showPnl
      }
    })
  )
}

function resolveWordmarkPath(): string {
  const candidates = [
    resolve(import.meta.dir, "../../assets/phark-dark-wordmark.png"),
    resolve(process.cwd(), "apps/api/assets/phark-dark-wordmark.png"),
    resolve(process.cwd(), "assets/phark-dark-wordmark.png")
  ]
  for (const p of candidates) {
    if (Bun.file(p).size > 0) return p
  }
  return join(process.cwd(), "apps/web/public/brand/phark-dark-wordmark.png")
}

function getWordmarkBuffer(height: number): Promise<Buffer | null> {
  const cached = wordmarkCache.get(height)
  if (cached) return cached
  const task = sharp(resolveWordmarkPath())
    .resize({ height })
    .png({ compressionLevel: 6 })
    .toBuffer()
    .catch(() => null)
  wordmarkCache.set(height, task)
  return task
}

async function renderFallbackOgPng(): Promise<Buffer> {
  const svg = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0E0E11"/>
          <stop offset="100%" stop-color="#14120E"/>
        </linearGradient>
        <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#FFFFFF" stroke-opacity="0.035" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="1200" height="630" fill="url(#bg)"/>
      <rect width="1200" height="630" fill="url(#grid)"/>
      <rect x="28" y="28" width="1144" height="574" rx="22" fill="none" stroke="#C8A862" stroke-opacity="0.28" stroke-width="1.2"/>
      <text x="80" y="275" font-family="DejaVu Sans Mono, monospace" font-size="16" font-weight="600" letter-spacing="3.2" fill="#C8A862">VERIFIED TRADE DOSSIER</text>
      <text x="80" y="346" font-family="DejaVu Serif, Georgia, serif" font-size="56" font-weight="600" fill="#F5F3EE">Time &amp; Price Trading Desk</text>
      <text x="80" y="400" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" fill="#B5B1A7">Top-Down Plans, Multi-Timeframe Journal &amp; Discipline Ledger.</text>
      <text x="80" y="558" font-family="DejaVu Sans Mono, monospace" font-size="16" letter-spacing="2.2" fill="#E5DFD2">ARK.SRIKRESNA.TECH</text>
    </svg>
  `)

  const composites: OverlayOptions[] = []
  const wm = await getWordmarkBuffer(60)
  if (wm) {
    composites.push({ input: wm, left: 80, top: 86 })
  }

  return sharp(svg)
    .composite(composites)
    .png({ compressionLevel: 6, palette: true, quality: 90 })
    .toBuffer()
}

async function renderJournalOgPng(
  data: Extract<Awaited<ReturnType<typeof loadPublicJournalForOg>>, { found: true }>
): Promise<Buffer> {
  const { trade, handle, roleName, chartsCount, firstChart, firstChartPath, disciplineScore, showPnl, slug } =
    data
  const rBadge = formatRBadge(trade.rMultiple)
  const dirIsLong = trade.direction === "long"
  const dirLabel = dirIsLong ? "LONG" : "SHORT"
  const dirColor = dirIsLong ? "#34D399" : "#F87171"
  const dirBg = dirIsLong ? "#0E241C" : "#291416"

  const meta = trade.metadata ?? {}
  const thesisText =
    meta.bias?.trim() ||
    meta.confluence?.trim() ||
    meta.narrative?.trim() ||
    trade.notes?.trim() ||
    `${formatAssetClassLabel(trade.assetClass, "en")} execution dossier documented on ΦARK.`
  const thesisLines = wrapLines(thesisText, 40, 3)

  const dateLabel = trade.openedAt.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric"
  })

  const isIdr = (trade.currency ?? "USD").toUpperCase() === "IDR"
  const currencyPrefix = isIdr ? "Rp" : "$"
  const pnlLine =
    showPnl && trade.netPnl !== null && Number.isFinite(trade.netPnl)
      ? `${trade.netPnl >= 0 ? "+" : "-"}${currencyPrefix}${Math.abs(trade.netPnl).toLocaleString(isIdr ? "id-ID" : "en-US")}`
      : null

  let chartOverlay: Buffer | null = null
  if (firstChartPath && (await Bun.file(firstChartPath).exists())) {
    try {
      const cw = 576
      const ch = 392
      const maskSvg = Buffer.from(
        `<svg width="${cw}" height="${ch}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${cw}" height="${ch}" rx="16" fill="#FFFFFF"/></svg>`
      )
      const { data: rawChart, info } = await sharp(firstChartPath)
        .resize(cw, ch, { fit: "cover", position: "centre" })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })

      chartOverlay = await sharp(rawChart, {
        raw: { width: info.width, height: info.height, channels: info.channels }
      })
        .composite([{ input: maskSvg, blend: "dest-in" }])
        .png({ compressionLevel: 6 })
        .toBuffer()
    } catch {
      chartOverlay = null
    }
  }

  const chartTierTag = firstChart
    ? `${firstChart.phase.toUpperCase()} · ${firstChart.timeframe === "custom" ? firstChart.customTimeframe ?? "TF" : firstChart.timeframe}`
    : `${chartsCount} CHARTS`

  const rightPlaceholderSvg = chartOverlay
    ? `
      <rect x="564" y="88" width="584" height="400" rx="18" fill="#121216" stroke="#C8A862" stroke-opacity="0.38" stroke-width="1.5"/>
    `
    : `
      <rect x="564" y="88" width="584" height="400" rx="18" fill="#121216" stroke="#C8A862" stroke-opacity="0.28" stroke-width="1.2"/>
      <line x1="604" y1="210" x2="1108" y2="210" stroke="#C8A862" stroke-opacity="0.2" stroke-dasharray="6 6" stroke-width="1"/>
      <line x1="604" y1="340" x2="1108" y2="340" stroke="#FFFFFF" stroke-opacity="0.08" stroke-dasharray="4 4" stroke-width="1"/>
      <text x="604" y="142" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="600" letter-spacing="2.4" fill="#C8A862">EXECUTION SNAPSHOT</text>
      <text x="604" y="182" font-family="DejaVu Serif, Georgia, serif" font-size="34" font-weight="600" fill="#F5F3EE">${escapeXml(formatAssetClassLabel(trade.assetClass, "en"))}</text>
      <text x="604" y="275" font-family="DejaVu Sans Mono, monospace" font-size="15" fill="#9E9A90">DATE</text>
      <text x="604" y="305" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="600" fill="#F5F3EE">${escapeXml(dateLabel)}</text>
      <text x="860" y="275" font-family="DejaVu Sans Mono, monospace" font-size="15" fill="#9E9A90">MENTOR SCORE</text>
      <text x="860" y="305" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="600" fill="#D8B86A">${disciplineScore ? `${disciplineScore} / 5.0` : "VERIFIED"}</text>
      <text x="604" y="420" font-family="DejaVu Sans Mono, monospace" font-size="13" letter-spacing="2" fill="#8B8880">TIME &amp; PRICE · DISCIPLINE LEDGER</text>
    `

  const chartBadgeOverlaySvg = chartOverlay
    ? Buffer.from(`
      <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
        <rect x="582" y="106" width="160" height="32" rx="8" fill="#0B0B0D" fill-opacity="0.86" stroke="#C8A862" stroke-opacity="0.55" stroke-width="1"/>
        <text x="662" y="127" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="600" letter-spacing="1.2" fill="#F5F3EE">${escapeXml(chartTierTag.slice(0, 20))}</text>
        ${
          chartsCount > 1
            ? `<rect x="1032" y="106" width="98" height="32" rx="8" fill="#0B0B0D" fill-opacity="0.86" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="1"/>
               <text x="1081" y="127" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="12" font-weight="600" fill="#D8B86A">+${chartsCount - 1} MORE</text>`
            : ""
        }
      </svg>
    `)
    : null

  const thesisSvg = thesisLines
    .map(
      (line, idx) =>
        `<text x="64" y="${388 + idx * 28}" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" fill="#BDB9AF">${escapeXml(line)}</text>`
    )
    .join("")

  const bgSvg = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0E0E11"/>
          <stop offset="60%" stop-color="#0B0B0D"/>
          <stop offset="100%" stop-color="#15130E"/>
        </linearGradient>
        <radialGradient id="glow" cx="15%" cy="15%" r="55%">
          <stop offset="0%" stop-color="#C8A862" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#C8A862" stop-opacity="0"/>
        </radialGradient>
        <pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse">
          <path d="M 44 0 L 0 0 0 44" fill="none" stroke="#FFFFFF" stroke-opacity="0.032" stroke-width="1"/>
        </pattern>
      </defs>

      <rect width="1200" height="630" fill="url(#bg)"/>
      <rect width="1200" height="630" fill="url(#grid)"/>
      <rect width="1200" height="630" fill="url(#glow)"/>
      <rect x="24" y="24" width="1152" height="582" rx="22" fill="none" stroke="#C8A862" stroke-opacity="0.24" stroke-width="1.2"/>

      <text x="64" y="168" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="600" letter-spacing="2.8" fill="#C8A862">TRADE DOSSIER · @${escapeXml(handle.slice(0, 22).toUpperCase())}</text>
      <text x="64" y="240" font-family="DejaVu Serif, Georgia, serif" font-size="60" font-weight="700" fill="#F5F3EE">${escapeXml(trade.symbol.slice(0, 12))}</text>

      <rect x="64" y="264" width="106" height="40" rx="10" fill="${dirBg}" stroke="${dirColor}" stroke-opacity="0.55" stroke-width="1.2"/>
      <text x="117" y="290" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="16" font-weight="700" letter-spacing="1.4" fill="${dirColor}">${dirLabel}</text>

      <rect x="182" y="264" width="150" height="40" rx="10" fill="${rBadge.bg}" stroke="${rBadge.color}" stroke-opacity="0.55" stroke-width="1.2"/>
      <text x="257" y="290" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="18" font-weight="700" fill="${rBadge.color}">${escapeXml(rBadge.text)}</text>

      ${
        pnlLine
          ? `<rect x="344" y="264" width="144" height="40" rx="10" fill="#17171C" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1"/>
             <text x="416" y="290" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="16" font-weight="600" fill="#F5F3EE">${escapeXml(pnlLine)}</text>`
          : ""
      }

      <text x="64" y="346" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="2" fill="#8C8980">${escapeXml(formatAssetClassLabel(trade.assetClass, "en").toUpperCase())} · ${escapeXml(roleName.slice(0, 24).toUpperCase())}${disciplineScore ? ` · SCORE ${disciplineScore}/5` : ""}</text>
      ${thesisSvg}

      ${rightPlaceholderSvg}

      <line x1="64" y1="532" x2="1148" y2="532" stroke="#FFFFFF" stroke-opacity="0.09" stroke-width="1"/>
      <text x="64" y="568" font-family="DejaVu Sans Mono, monospace" font-size="14" font-weight="600" letter-spacing="1.8" fill="#E5DFD2">ARK.SRIKRESNA.TECH/J/${escapeXml(slug.slice(0, 32).toUpperCase())}</text>
      <text x="1148" y="568" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="13" letter-spacing="2" fill="#8E8B82">VERIFIED ΦARK TRADE DOSSIER</text>
    </svg>
  `)

  const overlays: OverlayOptions[] = []
  const wm = await getWordmarkBuffer(48)
  if (wm) {
    overlays.push({ input: wm, left: 64, top: 64 })
  }

  if (chartOverlay) {
    overlays.push({ input: chartOverlay, left: 568, top: 92 })
  }
  if (chartBadgeOverlaySvg) {
    overlays.push({ input: chartBadgeOverlaySvg, left: 0, top: 0 })
  }

  return sharp(bgSvg)
    .composite(overlays)
    .png({ compressionLevel: 6, palette: true, quality: 90 })
    .toBuffer()
}

const ogSlugParamSchema = t.Object({
  slug: t.String({ minLength: 1, maxLength: 128 })
})

const ogAttemptIdParamSchema = t.Object({
  attemptId: t.String({ minLength: 1, maxLength: 128 })
})

const ogUserIdParamSchema = t.Object({
  userId: t.String({ minLength: 1, maxLength: 132 })
})

const QUEST_OUTCOME_LABELS: Record<string, string> = {
  tp: "TARGET HIT",
  sl: "STOPPED OUT",
  expired: "TIME EXPIRED",
  unfilled: "LIMIT UNFILLED",
  no_trade_good: "DISCIPLINED PASS",
  no_trade_missed: "MISSED MOVE"
}

function formatQuestLabel(questNumber: number | null, kind: string): string {
  if (typeof questNumber === "number" && Number.isFinite(questNumber) && questNumber > 0) {
    return `QUEST #${String(Math.trunc(questNumber)).padStart(3, "0")}`
  }
  return kind === "daily" ? "DAILY QUEST" : "CHART QUEST"
}

function formatQuestR(r: number): string {
  if (!Number.isFinite(r)) return "0.0R"
  const rounded = Number(r.toFixed(2))
  const absStr = Number.isInteger(rounded) ? Math.abs(rounded).toFixed(1) : String(Math.abs(rounded))
  if (rounded > 0) return `+${absStr}R`
  if (rounded < 0) return `-${absStr}R`
  return "0.0R"
}

function resolveQuestGrade(compositeScore: number): string {
  if (compositeScore >= 90) return "S"
  if (compositeScore >= 80) return "A"
  if (compositeScore >= 70) return "B"
  if (compositeScore >= 55) return "C"
  return "D"
}

function resolveDifficultyPalette(difficulty: string): { label: string; color: string; bg: string } {
  const clean = difficulty.trim().toLowerCase()
  if (clean === "trap") {
    return { label: "TRAP", color: "#F87171", bg: "#291416" }
  }
  if (clean === "advanced") {
    return { label: "ADVANCED", color: "#D4B26A", bg: "#221D12" }
  }
  return {
    label: (difficulty.trim() || "STANDARD").toUpperCase().slice(0, 16),
    color: "#34D399",
    bg: "#0E241C"
  }
}

function normalizeMtfCount(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(3, Math.trunc(value)))
}

export function countUniqueTimeframes(timeframesViewed: unknown): number {
  if (!Array.isArray(timeframesViewed)) return 0
  const unique = new Set<string>()
  for (const item of timeframesViewed) {
    if (typeof item === "string") {
      const clean = item.trim().toLowerCase()
      if (clean) unique.add(clean)
    }
  }
  return normalizeMtfCount(unique.size)
}

export function renderQuestTeaserSvg(input: {
  questLabel: string
  title: string
  difficulty: string
  participantCount: number
  sessionLabel: string
}): string {
  const rawLabel = input.questLabel.trim().slice(0, 32) || "CHART QUEST"
  const safeLabel = escapeXml(rawLabel)
  const rawTitle = input.title.replace(/\s+/g, " ").trim() || "Blind Multi-Timeframe Setup"
  const titleLines = rawTitle.length <= 62 ? [rawTitle] : wrapLines(rawTitle, 52, 2)
  const titleFontSize = rawTitle.length <= 36 ? 42 : rawTitle.length <= 52 ? 32 : 26
  const diffPalette = resolveDifficultyPalette(input.difficulty)
  const safeParticipants = Math.max(
    0,
    Math.trunc(Number.isFinite(input.participantCount) ? input.participantCount : 0)
  )
  const safeSession = escapeXml(input.sessionLabel.trim().slice(0, 48) || "ACTIVE SESSION")
  const badgeWidth = Math.max(136, Math.min(260, rawLabel.length * 11 + 36))
  const diffWidth = Math.max(118, Math.min(200, diffPalette.label.length * 11 + 36))
  const diffX = 1136 - diffWidth
  const labelX = diffX - 12 - badgeWidth

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="64" y="${234 + idx * 42}" font-family="DejaVu Serif, Georgia, serif" font-size="${titleFontSize}" font-weight="700" fill="#F5F3EE">${escapeXml(line)}</text>`
    )
    .join("")

  return `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="qbg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0E0E11"/>
        <stop offset="60%" stop-color="#0B0B0D"/>
        <stop offset="100%" stop-color="#15130E"/>
      </linearGradient>
      <radialGradient id="qglow" cx="16%" cy="18%" r="58%">
        <stop offset="0%" stop-color="#C8A862" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#C8A862" stop-opacity="0"/>
      </radialGradient>
      <pattern id="qgrid" width="44" height="44" patternUnits="userSpaceOnUse">
        <path d="M 44 0 L 0 0 0 44" fill="none" stroke="#FFFFFF" stroke-opacity="0.032" stroke-width="1"/>
      </pattern>
    </defs>

    <rect width="1200" height="630" fill="url(#qbg)"/>
    <rect width="1200" height="630" fill="url(#qgrid)"/>
    <rect width="1200" height="630" fill="url(#qglow)"/>
    <rect x="24" y="24" width="1152" height="582" rx="22" fill="none" stroke="#C8A862" stroke-opacity="0.28" stroke-width="1.2"/>

    <rect x="${labelX}" y="68" width="${badgeWidth}" height="38" rx="10" fill="#181611" stroke="#D4B26A" stroke-opacity="0.55" stroke-width="1.2"/>
    <text x="${labelX + badgeWidth / 2}" y="92" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="14" font-weight="700" letter-spacing="1.6" fill="#D4B26A">${safeLabel}</text>

    <rect x="${diffX}" y="68" width="${diffWidth}" height="38" rx="10" fill="${diffPalette.bg}" stroke="${diffPalette.color}" stroke-opacity="0.55" stroke-width="1.2"/>
    <text x="${diffX + diffWidth / 2}" y="92" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.5" fill="${diffPalette.color}">${escapeXml(diffPalette.label)}</text>

    <text x="64" y="176" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="600" letter-spacing="2.8" fill="#C8A862">DAILY CHART QUEST · BLIND MULTI-TIMEFRAME SETUP</text>
    ${titleSvg}

    <rect x="64" y="318" width="576" height="190" rx="16" fill="#121216" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="1"/>
    <text x="92" y="356" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="2" fill="#8E8B82">SESSION CONTEXT</text>
    <text x="92" y="388" font-family="DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="600" fill="#F5F3EE">${safeSession}</text>

    <line x1="92" y1="414" x2="612" y2="414" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1"/>

    <text x="92" y="448" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="1.8" fill="#8E8B82">PARTICIPANTS</text>
    <text x="92" y="482" font-family="DejaVu Sans Mono, monospace" font-size="24" font-weight="700" fill="#D4B26A">${safeParticipants} TRADERS</text>

    <text x="348" y="448" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="1.8" fill="#8E8B82">BLIND PROTOCOL</text>
    <text x="348" y="482" font-family="DejaVu Sans Mono, monospace" font-size="16" font-weight="600" fill="#E5DFD2">NO TICKER · NO DATE</text>

    <rect x="668" y="318" width="468" height="190" rx="16" fill="#111115" stroke="#C8A862" stroke-opacity="0.34" stroke-width="1.2"/>
    <text x="696" y="354" font-family="DejaVu Sans Mono, monospace" font-size="12" font-weight="600" letter-spacing="2" fill="#D4B26A">REBASED PRICE ACTION · 100.0 BASE</text>
    <line x1="696" y1="410" x2="1108" y2="410" stroke="#C8A862" stroke-opacity="0.22" stroke-dasharray="6 6" stroke-width="1"/>
    <rect x="720" y="400" width="12" height="36" rx="2" fill="#34D399"/>
    <line x1="726" y1="390" x2="726" y2="444" stroke="#34D399" stroke-width="2"/>
    <rect x="756" y="388" width="12" height="28" rx="2" fill="#34D399"/>
    <line x1="762" y1="378" x2="762" y2="424" stroke="#34D399" stroke-width="2"/>
    <rect x="792" y="394" width="12" height="32" rx="2" fill="#F87171"/>
    <line x1="798" y1="384" x2="798" y2="434" stroke="#F87171" stroke-width="2"/>
    <rect x="828" y="376" width="12" height="40" rx="2" fill="#34D399"/>
    <line x1="834" y1="366" x2="834" y2="426" stroke="#34D399" stroke-width="2"/>
    <rect x="864" y="370" width="12" height="26" rx="2" fill="#D4B26A"/>
    <line x1="870" y1="360" x2="870" y2="408" stroke="#D4B26A" stroke-width="2"/>
    <text x="904" y="396" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#B5B1A7">HTF / MTF / LTF</text>
    <text x="904" y="422" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#8E8B82">CUTOFF SEALED</text>
    <rect x="696" y="454" width="412" height="36" rx="8" fill="#1C1912" stroke="#D4B26A" stroke-opacity="0.45" stroke-width="1"/>
    <text x="902" y="477" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.6" fill="#D4B26A">ACCEPT THE BLIND CHALLENGE</text>

    <line x1="64" y1="534" x2="1136" y2="534" stroke="#FFFFFF" stroke-opacity="0.09" stroke-width="1"/>
    <text x="64" y="568" font-family="DejaVu Sans Mono, monospace" font-size="14" font-weight="600" letter-spacing="1.8" fill="#E5DFD2">ARK.SRIKRESNA.TECH/Q</text>
    <text x="1136" y="568" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="13" letter-spacing="2" fill="#8E8B82">VERIFIED ΦARK BLIND QUEST</text>
  </svg>`
}

export function renderQuestResultSvg(input: {
  questLabel: string
  handle: string | null
  simulatedR: number
  processScore: number
  compositeScore: number
  timeframesCount: number
  brierScore: number | null
  outcomeLabel: string
}): string {
  const rawLabel = input.questLabel.trim().slice(0, 32) || "CHART QUEST"
  const safeLabel = escapeXml(rawLabel)
  const cleanHandle = input.handle?.trim().replace(/^@/, "").slice(0, 28)
  const displayHandle = cleanHandle ? `@${escapeXml(cleanHandle)}` : "CHALLENGER"
  const rText = formatQuestR(input.simulatedR)
  const rColor =
    Number.isFinite(input.simulatedR) && input.simulatedR > 0
      ? "#34D399"
      : Number.isFinite(input.simulatedR) && input.simulatedR < 0
        ? "#F87171"
        : "#D4B26A"
  const safeComposite = Math.max(
    0,
    Math.min(100, Math.round(Number.isFinite(input.compositeScore) ? input.compositeScore : 0))
  )
  const safeProcess = Math.max(
    0,
    Math.min(40, Math.round(Number.isFinite(input.processScore) ? input.processScore : 0))
  )
  const safeMtf = normalizeMtfCount(input.timeframesCount)
  const grade = resolveQuestGrade(safeComposite)
  const brierText =
    input.brierScore !== null && Number.isFinite(input.brierScore)
      ? input.brierScore.toFixed(2)
      : "N/A"
  const safeOutcome = escapeXml(input.outcomeLabel.trim().slice(0, 24) || "COMPLETED")
  const labelWidth = Math.max(136, Math.min(260, rawLabel.length * 11 + 36))
  const labelX = 1136 - labelWidth

  return `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="qrbg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0B0B0D"/>
        <stop offset="100%" stop-color="#14120F"/>
      </linearGradient>
      <radialGradient id="qrglow" cx="15%" cy="15%" r="55%">
        <stop offset="0%" stop-color="#D4B26A" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="#D4B26A" stop-opacity="0"/>
      </radialGradient>
      <pattern id="qrgrid" width="48" height="48" patternUnits="userSpaceOnUse">
        <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#FFFFFF" stroke-opacity="0.028" stroke-width="1"/>
      </pattern>
    </defs>

    <rect width="1200" height="630" fill="url(#qrbg)"/>
    <rect width="1200" height="630" fill="url(#qrgrid)"/>
    <rect width="1200" height="630" fill="url(#qrglow)"/>
    <rect x="24" y="24" width="1152" height="582" rx="22" fill="none" stroke="#D4B26A" stroke-opacity="0.32" stroke-width="1.2"/>

    <rect x="${labelX}" y="68" width="${labelWidth}" height="38" rx="10" fill="#181611" stroke="#D4B26A" stroke-opacity="0.55" stroke-width="1.2"/>
    <text x="${labelX + labelWidth / 2}" y="92" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="14" font-weight="700" letter-spacing="1.6" fill="#D4B26A">${safeLabel}</text>

    <text x="64" y="168" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="600" letter-spacing="2.6" fill="#D4B26A">SPOILER-FREE QUEST RESULT</text>
    <text x="64" y="216" font-family="DejaVu Serif, Georgia, serif" font-size="38" font-weight="600" fill="#F5F3EE">${displayHandle}</text>

    <rect x="64" y="238" width="212" height="36" rx="9" fill="#17171C" stroke="#D4B26A" stroke-opacity="0.45" stroke-width="1"/>
    <text x="170" y="261" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="14" font-weight="700" letter-spacing="1.4" fill="#E5DFD2">${safeOutcome}</text>

    <text x="64" y="334" font-family="DejaVu Sans Mono, monospace" font-size="13" letter-spacing="2" fill="#9E9B92">SIMULATED RETURN</text>
    <text x="64" y="420" font-family="DejaVu Serif, Georgia, serif" font-size="82" font-weight="700" fill="${rColor}">${escapeXml(rText)}</text>
    <text x="64" y="470" font-family="DejaVu Sans Mono, monospace" font-size="13" letter-spacing="1.8" fill="#8E8B82">TICKER, DATE &amp; DIRECTION SEALED</text>

    <rect x="576" y="176" width="560" height="320" rx="16" fill="#111115" stroke="#D4B26A" stroke-opacity="0.34" stroke-width="1.2"/>

    <text x="612" y="222" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="2" fill="#9E9B92">COMPOSITE SCORE</text>
    <text x="612" y="276" font-family="DejaVu Serif, Georgia, serif" font-size="54" font-weight="700" fill="#F5F3EE">${safeComposite}/100</text>

    <rect x="976" y="216" width="124" height="58" rx="12" fill="#1C1912" stroke="#D4B26A" stroke-opacity="0.55" stroke-width="1.2"/>
    <text x="1038" y="238" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="11" letter-spacing="1.6" fill="#C8A862">GRADE</text>
    <text x="1038" y="264" text-anchor="middle" font-family="DejaVu Serif, Georgia, serif" font-size="26" font-weight="700" fill="#D4B26A">${grade}</text>

    <line x1="612" y1="308" x2="1100" y2="308" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="1"/>

    <text x="612" y="346" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="1.6" fill="#8E8B82">TRACK A · PROCESS</text>
    <text x="612" y="380" font-family="DejaVu Sans Mono, monospace" font-size="24" font-weight="700" fill="#F5F3EE">${safeProcess}/40</text>
    <text x="612" y="406" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="600" fill="#D4B26A">MTF ${safeMtf}/3</text>

    <text x="876" y="346" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="1.6" fill="#8E8B82">TRACK B · CALIBRATION</text>
    <text x="876" y="380" font-family="DejaVu Sans Mono, monospace" font-size="24" font-weight="700" fill="#D4B26A">BRIER ${escapeXml(brierText)}</text>
    <text x="876" y="406" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#8E8B82">CONFIDENCE SCORE</text>

    <rect x="612" y="434" width="488" height="40" rx="9" fill="#1C1912" stroke="#D4B26A" stroke-opacity="0.45" stroke-width="1"/>
    <text x="856" y="459" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="700" letter-spacing="1.5" fill="#D4B26A">PLAY THIS BLIND QUEST · BEAT THIS SCORE</text>

    <line x1="64" y1="534" x2="1136" y2="534" stroke="#FFFFFF" stroke-opacity="0.09" stroke-width="1"/>
    <text x="64" y="568" font-family="DejaVu Sans Mono, monospace" font-size="14" font-weight="600" letter-spacing="1.8" fill="#E5DFD2">ARK.SRIKRESNA.TECH/Q</text>
    <text x="1136" y="568" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="13" letter-spacing="2" fill="#8E8B82">BLIND MULTI-TIMEFRAME QUEST LEDGER</text>
  </svg>`
}

export async function renderQuestTeaserOgPng(input: {
  questLabel: string
  title: string
  difficulty: string
  participantCount: number
  sessionLabel: string
}): Promise<Buffer> {
  const svg = Buffer.from(renderQuestTeaserSvg(input))
  const composites: OverlayOptions[] = []
  const wm = await getWordmarkBuffer(48)
  if (wm) {
    composites.push({ input: wm, left: 64, top: 64 })
  }
  return sharp(svg)
    .composite(composites)
    .png({ compressionLevel: 6, palette: true, quality: 90 })
    .toBuffer()
}

export async function renderQuestResultOgPng(input: {
  questLabel: string
  handle: string | null
  simulatedR: number
  processScore: number
  compositeScore: number
  timeframesCount: number
  brierScore: number | null
  outcomeLabel: string
}): Promise<Buffer> {
  const svg = Buffer.from(renderQuestResultSvg(input))
  const composites: OverlayOptions[] = []
  const wm = await getWordmarkBuffer(48)
  if (wm) {
    composites.push({ input: wm, left: 64, top: 64 })
  }
  return sharp(svg)
    .composite(composites)
    .png({ compressionLevel: 6, palette: true, quality: 90 })
    .toBuffer()
}

export function buildQuestCrawlerPageHtml(input: {
  webUrl: string
  slug: string
  questLabel: string
  title: string
  difficulty: string
  participantCount: number
  sessionLabel: string
  result: {
    attemptId: string
    simulatedR: number
    compositeScore: number
    timeframesCount: number
    outcomeLabel: string
  } | null
}): string {
  const rawOrigin = input.webUrl.replace(/\/$/, "")
  const origin = escapeXml(rawOrigin)
  const encodedSlug = encodeURIComponent(input.slug)
  const canonicalUrl = `${rawOrigin}/q/${encodedSlug}`
  const pageUrl = input.result
    ? `${rawOrigin}/q/${encodedSlug}?r=${encodeURIComponent(input.result.attemptId)}`
    : canonicalUrl
  const imageUrl = input.result
    ? `${rawOrigin}/api/og/quest-result/${encodeURIComponent(input.result.attemptId)}.png`
    : `${rawOrigin}/api/og/quest/${encodedSlug}.png`

  const title = input.result
    ? `${input.questLabel} · ${formatQuestR(input.result.simulatedR)} (${Math.round(input.result.compositeScore)}/100) | ΦARK`
    : `${input.questLabel} · ${input.title} | ΦARK`

  const safeMtf = input.result ? normalizeMtfCount(input.result.timeframesCount) : 0
  const desc = input.result
    ? `${input.result.outcomeLabel} · MTF ${safeMtf}/3 · Play this blind chart quest with zero spoilers.`
    : `Blind Chart Quest · ${input.difficulty.toUpperCase()} · ${input.sessionLabel} · ${input.participantCount} traders`

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>${escapeXml(title)}</title>
<meta name="description" content="${escapeXml(desc)}" />
<meta name="theme-color" content="#0B0B0C" />
<link rel="canonical" href="${escapeXml(canonicalUrl)}" />
<link rel="icon" type="image/png" sizes="32x32" href="${origin}/brand/favicon-32.png" />
<link rel="apple-touch-icon" sizes="180x180" href="${origin}/brand/apple-touch-icon.png" />
<meta property="og:site_name" content="ΦARK" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${escapeXml(title)}" />
<meta property="og:description" content="${escapeXml(desc)}" />
<meta property="og:url" content="${escapeXml(pageUrl)}" />
<meta property="og:image" content="${escapeXml(imageUrl)}" />
<meta property="og:image:secure_url" content="${escapeXml(imageUrl)}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${escapeXml(title)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeXml(title)}" />
<meta name="twitter:description" content="${escapeXml(desc)}" />
<meta name="twitter:image" content="${escapeXml(imageUrl)}" />
</head>
<body>
<h1>${escapeXml(title)}</h1>
<p>${escapeXml(desc)}</p>
<p><a href="${escapeXml(canonicalUrl)}">Open ΦARK Blind Chart Quest</a></p>
</body>
</html>`
}

async function loadQuestForOg(rawSlug: string) {
  const slug = rawSlug.replace(/\.png$/i, "").trim().toLowerCase()
  return appRuntime.runPromise(
    Effect.gen(function* () {
      const config = yield* AppConfigService
      if (!slug || slug.length > 120) {
        return { found: false as const, slug, webUrl: config.webUrl }
      }

      const dbService = yield* DbService
      const [scenario] = yield* dbService.query(
        (db) =>
          db
            .select({
              id: chartQuestScenarios.id,
              slug: chartQuestScenarios.slug,
              questNumber: chartQuestScenarios.questNumber,
              kind: chartQuestScenarios.kind,
              title: chartQuestScenarios.title,
              difficulty: chartQuestScenarios.difficulty,
              sessionLabel: sql<string>`COALESCE(${chartQuestScenarios.blindPayload}->>'sessionLabel', '')`
            })
            .from(chartQuestScenarios)
            .where(
              and(
                eq(chartQuestScenarios.slug, slug),
                eq(chartQuestScenarios.visibility, "public"),
                inArray(chartQuestScenarios.status, ["published", "archived"])
              )
            )
            .limit(1),
        "ogGetPublicQuest"
      )

      if (!scenario) {
        return { found: false as const, slug, webUrl: config.webUrl }
      }

      const [countRow] = yield* dbService.query(
        (db) =>
          db
            .select({ total: sql<number>`count(*)::int` })
            .from(chartQuestAttempts)
            .where(eq(chartQuestAttempts.scenarioId, scenario.id)),
        "ogGetQuestParticipantCount"
      )

      return {
        found: true as const,
        webUrl: config.webUrl,
        slug: scenario.slug,
        questLabel: formatQuestLabel(scenario.questNumber, scenario.kind),
        title: scenario.title,
        difficulty: scenario.difficulty,
        participantCount: Number(countRow?.total ?? 0),
        sessionLabel: scenario.sessionLabel || "ACTIVE SESSION"
      }
    })
  )
}

async function loadQuestResultForOg(rawAttemptId: string) {
  const attemptId = rawAttemptId.replace(/\.png$/i, "").trim()
  return appRuntime.runPromise(
    Effect.gen(function* () {
      const config = yield* AppConfigService
      if (!attemptId || attemptId.length > 128) {
        return { found: false as const, attemptId, webUrl: config.webUrl }
      }

      const dbService = yield* DbService
      const [row] = yield* dbService.query(
        (db) =>
          db
            .select({
              attemptId: chartQuestAttempts.id,
              userId: chartQuestAttempts.userId,
              simulatedR: chartQuestAttempts.simulatedR,
              processScore: chartQuestAttempts.processScore,
              compositeScore: chartQuestAttempts.compositeScore,
              timeframesViewed: chartQuestAttempts.timeframesViewed,
              brierScore: chartQuestAttempts.brierScore,
              outcome: chartQuestAttempts.outcome,
              slug: chartQuestScenarios.slug,
              questNumber: chartQuestScenarios.questNumber,
              kind: chartQuestScenarios.kind,
              userName: users.name,
              discordUsername: users.discordUsername,
              telegramUsername: users.telegramUsername
            })
            .from(chartQuestAttempts)
            .innerJoin(chartQuestScenarios, eq(chartQuestAttempts.scenarioId, chartQuestScenarios.id))
            .leftJoin(users, eq(chartQuestAttempts.userId, users.id))
            .where(
              and(
                eq(chartQuestAttempts.id, attemptId),
                eq(chartQuestScenarios.visibility, "public"),
                inArray(chartQuestScenarios.status, ["published", "archived"])
              )
            )
            .limit(1),
        "ogGetQuestResult"
      )

      if (!row) {
        return { found: false as const, attemptId, webUrl: config.webUrl }
      }

      const handle = row.userId
        ? row.discordUsername || row.telegramUsername || row.userName || null
        : null
      const timeframesCount = countUniqueTimeframes(row.timeframesViewed)

      return {
        found: true as const,
        webUrl: config.webUrl,
        attemptId: row.attemptId,
        slug: row.slug,
        questLabel: formatQuestLabel(row.questNumber, row.kind),
        handle,
        simulatedR: row.simulatedR,
        processScore: row.processScore,
        compositeScore: row.compositeScore,
        timeframesCount,
        brierScore: row.brierScore,
        outcomeLabel: QUEST_OUTCOME_LABELS[row.outcome] ?? "COMPLETED"
      }
    })
  )
}

export const ogRoutes = new Elysia({ name: "phark.routes.og", prefix: "/api/og" })
  .get(
    "/journal/:slug",
    async ({ request, params }) => {
      const cleanSlug = params.slug.replace(/\.png$/i, "").trim().toLowerCase()
      const entry = await getOrRenderOgEntry(`j:${cleanSlug}`, async () => {
        const data = await loadPublicJournalForOg(cleanSlug)
        if (!data.found) return null
        return withOgRenderSlot(() => renderJournalOgPng(data))
      })
      return buildOgPngResponse(request, entry, "public, max-age=300, s-maxage=600")
    },
    { params: ogSlugParamSchema }
  )
  .get(
    "/page/j/:slug",
    async ({ params }) => {
    const data = await loadPublicJournalForOg(params.slug)
    const origin = escapeXml(data.webUrl.replace(/\/$/, ""))

    if (!data.found) {
      const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>ΦARK | Time &amp; Price Trading Desk</title>
<meta name="description" content="Top-Down Trading Plans, Multi-Timeframe Journal (HTF/MTF/LTF), Live Killzones &amp; Forex Factory News." />
<meta property="og:site_name" content="ΦARK" />
<meta property="og:type" content="website" />
<meta property="og:title" content="ΦARK | Time &amp; Price Trading Desk" />
<meta property="og:description" content="Top-Down Trading Plans, Multi-Timeframe Journal (HTF/MTF/LTF), Live Killzones &amp; Forex Factory News." />
<meta property="og:image" content="${origin}/brand/og-banner.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:type" content="image/png" />
<meta property="og:url" content="${origin}/" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="${origin}/brand/og-banner.png" />
<link rel="icon" type="image/png" href="${origin}/brand/favicon-32.png" />
</head>
<body>ΦARK Trading Desk</body>
</html>`
      return new Response(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=120"
        }
      })
    }

    const rBadge = formatRBadge(data.trade.rMultiple)
    const dirLabel = data.trade.direction === "long" ? "LONG" : "SHORT"
    const title = `${data.trade.symbol} ${dirLabel} (${rBadge.text}) · @${data.handle} | ΦARK`
    const meta = data.trade.metadata ?? {}
    const snippet =
      meta.bias?.trim() ||
      meta.confluence?.trim() ||
      meta.narrative?.trim() ||
      data.trade.notes?.trim() ||
      `Eksekusi ${formatAssetClassLabel(data.trade.assetClass, "en")} tercatat di ΦARK.`
    const descText = `${snippet.replace(/\s+/g, " ").slice(0, 150)}${data.chartsCount > 0 ? ` · ${data.chartsCount} chart HTF/MTF/LTF` : ""}`
    const rawOrigin = data.webUrl.replace(/\/$/, "")
    const encodedSlug = encodeURIComponent(data.slug)
    const pageUrl = `${rawOrigin}/j/${encodedSlug}`
    const imageUrl = `${rawOrigin}/api/og/journal/${encodedSlug}.png`

    const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>${escapeXml(title)}</title>
<meta name="description" content="${escapeXml(descText)}" />
<meta name="theme-color" content="#0B0B0C" />
<link rel="canonical" href="${escapeXml(pageUrl)}" />
<link rel="icon" type="image/png" sizes="32x32" href="${origin}/brand/favicon-32.png" />
<link rel="apple-touch-icon" sizes="180x180" href="${origin}/brand/apple-touch-icon.png" />
<meta property="og:site_name" content="ΦARK" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${escapeXml(title)}" />
<meta property="og:description" content="${escapeXml(descText)}" />
<meta property="og:url" content="${escapeXml(pageUrl)}" />
<meta property="og:image" content="${escapeXml(imageUrl)}" />
<meta property="og:image:secure_url" content="${escapeXml(imageUrl)}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${escapeXml(title)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeXml(title)}" />
<meta name="twitter:description" content="${escapeXml(descText)}" />
<meta name="twitter:image" content="${escapeXml(imageUrl)}" />
</head>
<body>
<h1>${escapeXml(title)}</h1>
<p>${escapeXml(descText)}</p>
<p><a href="${escapeXml(pageUrl)}">Open ΦARK Trade Dossier</a></p>
</body>
</html>`

    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=180"
      }
    })
    },
    { params: ogSlugParamSchema }
  )
  .get(
    "/performance/:userId",
    async ({ request, params, query }) => {
      const cleanId = params.userId.replace(/\.png$/i, "").trim()
      const normalizedCacheId = cleanId.replace(/^@/, "").toLowerCase()
      const period: "weekly" | "monthly" = query.period === "monthly" ? "monthly" : "weekly"
      const entry = await getOrRenderOgEntry(`p:${normalizedCacheId}:${period}`, async () => {
        const data = await loadPerformanceForOg(cleanId, period)
        if (!data.found) return null
        return withOgRenderSlot(() => renderPerformanceOgPng(data))
      })
      return buildOgPngResponse(request, entry, "public, max-age=180, s-maxage=300")
    },
    { params: ogUserIdParamSchema }
  )
  .get(
    "/page/p/:userId",
    async ({ params, query }) => {
    const cleanId = params.userId.replace(/\.png$/i, "").trim()
    const period: "weekly" | "monthly" = query.period === "monthly" ? "monthly" : "weekly"
    const data = await loadPerformanceForOg(cleanId, period)
    const rawOrigin = data.webUrl.replace(/\/$/, "")
    const origin = escapeXml(rawOrigin)

    if (!data.found) {
      const html = `<!doctype html><html lang="id"><head><meta charset="UTF-8" /><title>ΦARK Performance Dossier</title><meta property="og:image" content="${origin}/brand/og-banner.png" /><meta name="twitter:card" content="summary_large_image" /></head><body>ΦARK</body></html>`
      return new Response(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=120"
        }
      })
    }

    const periodTitle = period === "monthly" ? "Monthly (30D)" : "Weekly (7D)"
    const netRText = `${data.netR > 0 ? "+" : ""}${data.netR.toFixed(2)}R`
    const title = `@${data.handle} · ${netRText} ${periodTitle} Performance | ΦARK`
    const desc = `${data.totalTrades} trades · ${data.winrate}% WR${data.planAccuracyPct !== null ? ` · ${data.planAccuracyPct}% Plan Accuracy` : ""} · ${data.noTradeDays} Disciplined No-Trade`
    const encodedId = encodeURIComponent(cleanId)
    const pageUrl = `${rawOrigin}/p/${encodedId}?period=${period}`
    const imageUrl = `${rawOrigin}/api/og/performance/${encodedId}.png?period=${period}`

    const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>${escapeXml(title)}</title>
<meta name="description" content="${escapeXml(desc)}" />
<meta name="theme-color" content="#0B0B0C" />
<link rel="canonical" href="${escapeXml(pageUrl)}" />
<link rel="icon" type="image/png" sizes="32x32" href="${origin}/brand/favicon-32.png" />
<meta property="og:site_name" content="ΦARK" />
<meta property="og:type" content="article" />
<meta property="og:title" content="${escapeXml(title)}" />
<meta property="og:description" content="${escapeXml(desc)}" />
<meta property="og:url" content="${escapeXml(pageUrl)}" />
<meta property="og:image" content="${escapeXml(imageUrl)}" />
<meta property="og:image:secure_url" content="${escapeXml(imageUrl)}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeXml(title)}" />
<meta name="twitter:description" content="${escapeXml(desc)}" />
<meta name="twitter:image" content="${escapeXml(imageUrl)}" />
</head>
<body>
<h1>${escapeXml(title)}</h1>
<p>${escapeXml(desc)}</p>
<p><a href="${escapeXml(pageUrl)}">Open ΦARK Member Dossier</a></p>
</body>
</html>`

    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=180"
      }
    })
    },
    { params: ogUserIdParamSchema }
  )
  .get(
    "/quest/:slug",
    async ({ request, params }) => {
      const cleanSlug = params.slug.replace(/\.png$/i, "").trim().toLowerCase()
      const entry = await getOrRenderOgEntry(`q:${cleanSlug}`, async () => {
        const data = await loadQuestForOg(cleanSlug)
        if (!data.found) return null
        return withOgRenderSlot(() =>
          renderQuestTeaserOgPng({
            questLabel: data.questLabel,
            title: data.title,
            difficulty: data.difficulty,
            participantCount: data.participantCount,
            sessionLabel: data.sessionLabel
          })
        )
      })
      return buildOgPngResponse(request, entry, "public, max-age=300, s-maxage=600")
    },
    { params: ogSlugParamSchema }
  )
  .get(
    "/quest-result/:attemptId",
    async ({ request, params }) => {
      const cleanAttemptId = params.attemptId.replace(/\.png$/i, "").trim()
      const entry = await getOrRenderOgEntry(`qr:${cleanAttemptId}`, async () => {
        const data = await loadQuestResultForOg(cleanAttemptId)
        if (!data.found) return null
        return withOgRenderSlot(() =>
          renderQuestResultOgPng({
            questLabel: data.questLabel,
            handle: data.handle,
            simulatedR: data.simulatedR,
            processScore: data.processScore,
            compositeScore: data.compositeScore,
            timeframesCount: data.timeframesCount,
            brierScore: data.brierScore,
            outcomeLabel: data.outcomeLabel
          })
        )
      })
      return buildOgPngResponse(request, entry, "public, max-age=300, s-maxage=600")
    },
    { params: ogAttemptIdParamSchema }
  )
  .get(
    "/page/q/:slug",
    async ({ params, query }) => {
      const questData = await loadQuestForOg(params.slug)
      const origin = escapeXml(questData.webUrl.replace(/\/$/, ""))

      if (!questData.found) {
        const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<title>ΦARK | Daily Chart Quest</title>
<meta name="description" content="Blind Multi-Timeframe Chart Quest on ΦARK." />
<meta property="og:site_name" content="ΦARK" />
<meta property="og:type" content="website" />
<meta property="og:title" content="ΦARK | Daily Chart Quest" />
<meta property="og:description" content="Blind Multi-Timeframe Chart Quest on ΦARK." />
<meta property="og:image" content="${origin}/brand/og-banner.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:type" content="image/png" />
<meta property="og:url" content="${origin}/q" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="${origin}/brand/og-banner.png" />
</head>
<body>ΦARK Daily Chart Quest</body>
</html>`
        return new Response(html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "public, max-age=120"
          }
        })
      }

      const rawAttemptId = typeof query.r === "string" ? query.r.trim() : ""
      let matchedResult: {
        attemptId: string
        simulatedR: number
        compositeScore: number
        timeframesCount: number
        outcomeLabel: string
      } | null = null

      if (rawAttemptId && rawAttemptId.length <= 128) {
        const loadedResult = await loadQuestResultForOg(rawAttemptId)
        if (loadedResult.found && loadedResult.slug === questData.slug) {
          matchedResult = {
            attemptId: loadedResult.attemptId,
            simulatedR: loadedResult.simulatedR,
            compositeScore: loadedResult.compositeScore,
            timeframesCount: loadedResult.timeframesCount,
            outcomeLabel: loadedResult.outcomeLabel
          }
        }
      }

      const html = buildQuestCrawlerPageHtml({
        webUrl: questData.webUrl,
        slug: questData.slug,
        questLabel: questData.questLabel,
        title: questData.title,
        difficulty: questData.difficulty,
        participantCount: questData.participantCount,
        sessionLabel: questData.sessionLabel,
        result: matchedResult
      })

      return new Response(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=180"
        }
      })
    },
    { params: ogSlugParamSchema }
  )

async function loadPerformanceForOg(rawIdentifier: string, period: "weekly" | "monthly") {
  return appRuntime.runPromise(
    Effect.gen(function* () {
      const config = yield* AppConfigService
      const identifier = rawIdentifier.trim().replace(/^@/, "")
      if (!identifier || identifier.length > 128) {
        return { found: false as const, webUrl: config.webUrl }
      }

      const dbService = yield* DbService
      const [profileMatch] = yield* dbService.query(
        (db) =>
          db
            .select({
              userId: userGamificationProfiles.userId,
              publicProfileOptIn: userGamificationProfiles.publicProfileOptIn,
              publicHandle: userGamificationProfiles.publicHandle
            })
            .from(userGamificationProfiles)
            .where(sql`lower(${userGamificationProfiles.publicHandle}) = ${identifier.toLowerCase()}`)
            .limit(1),
        "ogPerfResolveHandle"
      )

      const resolvedProfile =
        profileMatch ??
        (
          yield* dbService.query(
            (db) =>
              db
                .select({
                  userId: userGamificationProfiles.userId,
                  publicProfileOptIn: userGamificationProfiles.publicProfileOptIn,
                  publicHandle: userGamificationProfiles.publicHandle
                })
                .from(userGamificationProfiles)
                .where(eq(userGamificationProfiles.userId, identifier))
                .limit(1),
            "ogPerfResolveUserId"
          )
        )[0]

      if (!resolvedProfile || !resolvedProfile.publicProfileOptIn) {
        return { found: false as const, webUrl: config.webUrl }
      }

      const userId = resolvedProfile.userId
      const [userRow] = yield* dbService.query(
        (db) =>
          db
            .select({
              id: users.id,
              name: users.name,
              discordUsername: users.discordUsername,
              telegramUsername: users.telegramUsername
            })
            .from(users)
            .where(eq(users.id, userId))
            .limit(1),
        "ogPerfUser"
      )

      if (!userRow) {
        return { found: false as const, webUrl: config.webUrl }
      }

      const days = period === "monthly" ? 30 : 7
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
      const cutoffIso = cutoffDate.toISOString()

      const [windowTrades, [tradeCountRow], [planStatsRow], authorRoles] = yield* Effect.all(
        [
          dbService.query(
            (db) =>
              db
                .select({
                  id: tradeJournals.id,
                  assetClass: tradeJournals.assetClass,
                  symbol: tradeJournals.symbol,
                  direction: tradeJournals.direction,
                  entryPrice: tradeJournals.entryPrice,
                  stopLoss: tradeJournals.stopLoss,
                  exitPrice: tradeJournals.exitPrice,
                  riskAmount: tradeJournals.riskAmount,
                  netPnl: tradeJournals.netPnl,
                  rMultiple: tradeJournals.rMultiple,
                  openedAt: tradeJournals.openedAt,
                  closedAt: tradeJournals.closedAt,
                  planAdherence: sql<string | null>`${tradeJournals.metadata}->>'planAdherence'`,
                  dailyPlanId: sql<string | null>`${tradeJournals.metadata}->>'dailyPlanId'`
                })
                .from(tradeJournals)
                .where(
                  and(eq(tradeJournals.userId, userId), gte(tradeJournals.openedAt, cutoffDate))
                ),
            "ogPerfWindowTrades"
          ),
          dbService.query(
            (db) =>
              db
                .select({ total: sql<number>`count(*)::int` })
                .from(tradeJournals)
                .where(eq(tradeJournals.userId, userId)),
            "ogPerfTradeCount"
          ),
          dbService.query(
            (db) =>
              db
                .select({
                  totalCount: sql<number>`count(*)::int`,
                  validWindow: sql<number>`(count(*) filter (where ${tradingPlans.createdAt} >= ${cutoffIso}::timestamptz and ${tradingPlans.reviewOutcome} = 'valid'))::int`,
                  invalidWindow: sql<number>`(count(*) filter (where ${tradingPlans.createdAt} >= ${cutoffIso}::timestamptz and ${tradingPlans.reviewOutcome} = 'invalidated'))::int`,
                  noTradeWindow: sql<number>`(count(*) filter (where ${tradingPlans.createdAt} >= ${cutoffIso}::timestamptz and ${tradingPlans.reviewOutcome} = 'no_trade'))::int`
                })
                .from(tradingPlans)
                .where(eq(tradingPlans.userId, userId)),
            "ogPerfPlanStats"
          ),
          dbService.query(
            (db) =>
              db
                .select({ name: roles.name, priority: roles.priority })
                .from(userRoles)
                .innerJoin(roles, eq(userRoles.roleId, roles.id))
                .where(eq(userRoles.userId, userId))
                .orderBy(desc(roles.priority))
                .limit(1),
            "ogPerfRoles"
          )
        ],
        { concurrency: "unbounded" }
      )

      const analytics = computeJournalAnalytics(
        windowTrades.map((r) => ({
          id: r.id,
          assetClass: r.assetClass,
          symbol: r.symbol,
          direction: r.direction,
          entryPrice: r.entryPrice,
          stopLoss: r.stopLoss,
          exitPrice: r.exitPrice,
          riskAmount: r.riskAmount,
          netPnl: r.netPnl,
          rMultiple: r.rMultiple,
          openedAt: r.openedAt.toISOString(),
          closedAt: r.closedAt ? r.closedAt.toISOString() : null,
          planAdherence: r.planAdherence ?? null,
          dailyPlanId: r.dailyPlanId ?? null
        }))
      )

      const validPlans = Number(planStatsRow?.validWindow ?? 0)
      const invalidPlans = Number(planStatsRow?.invalidWindow ?? 0)
      const noTradeDays = Number(planStatsRow?.noTradeWindow ?? 0)
      const planAccuracyPct =
        validPlans + invalidPlans > 0
          ? Math.round((validPlans / (validPlans + invalidPlans)) * 100)
          : null

      const totalTradesEver = Number(tradeCountRow?.total ?? 0)
      const totalPlansEver = Number(planStatsRow?.totalCount ?? 0)
      const approxPoints = totalTradesEver * 25 + totalPlansEver * 20
      const rankInfo = resolvePhiRank(approxPoints)
      const handle =
        userRow.discordUsername || userRow.telegramUsername || userRow.name || "ΦARK Trader"

      return {
        found: true as const,
        webUrl: config.webUrl,
        period,
        handle,
        roleName: authorRoles[0]?.name ?? "Member",
        rankRoman: rankInfo.rank.roman,
        rankName: rankInfo.rank.name,
        netR: analytics.totalR,
        avgR: analytics.averageR,
        winrate: analytics.winrate,
        totalTrades: analytics.totalTrades,
        wins: analytics.wins,
        losses: analytics.losses,
        adherencePct: analytics.planAdherence.adherencePct,
        planAccuracyPct,
        noTradeDays,
        curvePoints: analytics.equityCurve.map((p) => p.cumulativeR)
      }
    })
  )
}

async function renderPerformanceOgPng(
  data: Extract<Awaited<ReturnType<typeof loadPerformanceForOg>>, { found: true }>
): Promise<Buffer> {
  const periodEyebrow =
    data.period === "monthly" ? "MONTHLY PERFORMANCE DOSSIER · 30D" : "WEEKLY PERFORMANCE DOSSIER · 7D"
  const netRSign = data.netR > 0 ? "+" : ""
  const netRStr = `${netRSign}${data.netR.toFixed(2)}R`
  const netRColor = data.netR > 0 ? "#D4B26A" : data.netR < 0 ? "#F87171" : "#F5F3EE"
  const dateRangeLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric"
  })

  const finiteCurve = data.curvePoints.filter((v) => Number.isFinite(v))
  const series = finiteCurve.length > 0 ? [0, ...finiteCurve] : [0, 0]
  const minVal = Math.min(0, ...series)
  const maxVal = Math.max(1, ...series)
  const span = Math.max(0.5, maxVal - minVal)

  const chartX = 620
  const chartY = 175
  const chartW = 500
  const chartH = 265

  const pts = series.map((val, idx) => {
    const x =
      series.length <= 1 ? chartX : chartX + (idx / (series.length - 1)) * chartW
    const y = chartY + chartH - ((val - minVal) / span) * (chartH - 28) - 14
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) }
  })

  const zeroY = Number(
    (chartY + chartH - ((0 - minVal) / span) * (chartH - 28) - 14).toFixed(1)
  )
  const polylinePoints = pts.map((p) => `${p.x},${p.y}`).join(" ")
  const areaPath =
    pts.length > 1
      ? `M ${pts[0]!.x} ${zeroY} ` +
        pts.map((p) => `L ${p.x} ${p.y}`).join(" ") +
        ` L ${pts[pts.length - 1]!.x} ${zeroY} Z`
      : ""
  const lastPt = pts[pts.length - 1]

  const svg = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="pbg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0B0B0D"/>
          <stop offset="100%" stop-color="#14120F"/>
        </linearGradient>
        <linearGradient id="curveFill" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#D4B26A" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#D4B26A" stop-opacity="0.01"/>
        </linearGradient>
        <pattern id="pgrid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#FFFFFF" stroke-opacity="0.025" stroke-width="1"/>
        </pattern>
      </defs>

      <rect width="1200" height="630" fill="url(#pbg)"/>
      <rect width="1200" height="630" fill="url(#pgrid)"/>
      <rect x="28" y="28" width="1144" height="574" rx="14" fill="none" stroke="#D4B26A" stroke-opacity="0.32" stroke-width="1.2"/>

      <text x="1120" y="96" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="600" letter-spacing="2.4" fill="#D4B26A">${escapeXml(periodEyebrow)}</text>
      <text x="1120" y="122" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="13" fill="#8E8B82">AS OF ${escapeXml(dateRangeLabel.toUpperCase())}</text>

      <line x1="72" y1="146" x2="1128" y2="146" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="1"/>

      <text x="72" y="198" font-family="DejaVu Sans Mono, monospace" font-size="14" letter-spacing="2" fill="#9E9B92">TRADER</text>
      <text x="72" y="238" font-family="DejaVu Serif, Georgia, serif" font-size="38" font-weight="600" fill="#F5F3EE">@${escapeXml(data.handle.slice(0, 22))}</text>
      <text x="72" y="268" font-family="DejaVu Sans Mono, monospace" font-size="14" letter-spacing="1.6" fill="#D4B26A">RANK ${escapeXml(data.rankRoman)} · ${escapeXml(data.rankName.toUpperCase())} · ${escapeXml(data.roleName.slice(0, 24).toUpperCase())}</text>

      <text x="72" y="330" font-family="DejaVu Sans Mono, monospace" font-size="13" letter-spacing="2" fill="#9E9B92">NET R-MULTIPLE</text>
      <text x="72" y="408" font-family="DejaVu Serif, Georgia, serif" font-size="78" font-weight="600" fill="${netRColor}">${escapeXml(netRStr)}</text>

      <line x1="72" y1="442" x2="564" y2="442" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="1"/>

      <text x="72" y="476" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="1.6" fill="#8E8B82">WINRATE</text>
      <text x="72" y="508" font-family="DejaVu Sans Mono, monospace" font-size="24" font-weight="600" fill="#F5F3EE">${data.winrate.toFixed(1)}%</text>
      <text x="72" y="528" font-family="DejaVu Sans Mono, monospace" font-size="12" fill="#8E8B82">${data.totalTrades} TRADES (${data.wins}W/${data.losses}L)</text>

      <text x="255" y="476" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="1.6" fill="#8E8B82">PLAN ACCURACY</text>
      <text x="255" y="508" font-family="DejaVu Sans Mono, monospace" font-size="24" font-weight="600" fill="#D4B26A">${data.planAccuracyPct !== null ? `${data.planAccuracyPct}%` : "N/A"}</text>
      <text x="255" y="528" font-family="DejaVu Sans Mono, monospace" font-size="12" fill="#8E8B82">${data.adherencePct !== null ? `${data.adherencePct}% ON-PLAN` : "TOP-DOWN"}</text>

      <text x="435" y="476" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="1.6" fill="#8E8B82">NO-TRADE</text>
      <text x="435" y="508" font-family="DejaVu Sans Mono, monospace" font-size="24" font-weight="600" fill="#F5F3EE">${data.noTradeDays}</text>
      <text x="435" y="528" font-family="DejaVu Sans Mono, monospace" font-size="12" fill="#8E8B82">DISCIPLINED</text>

      <rect x="600" y="170" width="528" height="296" rx="10" fill="#111114" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="1"/>
      <text x="622" y="196" font-family="DejaVu Sans Mono, monospace" font-size="11" letter-spacing="1.8" fill="#8E8B82">CUMULATIVE R CURVE</text>
      <text x="1106" y="196" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="11" fill="#D4B26A">AVG ${data.avgR > 0 ? "+" : ""}${data.avgR.toFixed(2)}R / TRADE</text>

      <line x1="${chartX}" y1="${zeroY}" x2="${chartX + chartW}" y2="${zeroY}" stroke="#FFFFFF" stroke-opacity="0.18" stroke-dasharray="4 5" stroke-width="1"/>
      ${areaPath ? `<path d="${areaPath}" fill="url(#curveFill)"/>` : ""}
      ${polylinePoints ? `<polyline fill="none" stroke="#D4B26A" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${polylinePoints}"/>` : ""}
      ${lastPt ? `<circle cx="${lastPt.x}" cy="${lastPt.y}" r="5" fill="#D4B26A" stroke="#0B0B0D" stroke-width="2"/>` : ""}

      <text x="622" y="496" font-family="DejaVu Sans Mono, monospace" font-size="12" letter-spacing="1.8" fill="#8E8B82">VERIFIED BY ΦARK DESK</text>
      <text x="622" y="522" font-family="DejaVu Sans Mono, monospace" font-size="15" font-weight="600" letter-spacing="2.2" fill="#E5DFD2">ARK.SRIKRESNA.TECH</text>
    </svg>
  `)

  const composites: OverlayOptions[] = []
  const wm = await getWordmarkBuffer(48)
  if (wm) {
    composites.push({ input: wm, left: 72, top: 72 })
  }

  return sharp(svg)
    .composite(composites)
    .png({ compressionLevel: 6, palette: true, quality: 92 })
    .toBuffer()
}
