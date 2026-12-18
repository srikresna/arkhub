import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import sharp from "sharp"
import {
  buildQuestCrawlerPageHtml,
  countUniqueTimeframes,
  renderQuestResultOgPng,
  renderQuestResultSvg,
  renderQuestTeaserOgPng,
  renderQuestTeaserSvg
} from "./og"

describe("Quest OG cards and Caddyfile routing", () => {
  test("renderQuestTeaserSvg renders quest details, escapes unsafe XML, and omits spoilers", async () => {
    const svg = renderQuestTeaserSvg({
      questLabel: "QUEST #042",
      title: "NY AM Sweep & Reclaim <Trap> & Test \"Quote\" 'Single'",
      difficulty: "advanced",
      participantCount: 184,
      sessionLabel: "Wednesday · NY AM <Killzone>"
    })

    expect(svg).toContain('width="1200"')
    expect(svg).toContain('height="630"')
    expect(svg).toContain("QUEST #042")
    expect(svg).toContain("NY AM Sweep &amp; Reclaim &lt;Trap&gt; &amp; Test &quot;Quote&quot; &apos;Single&apos;")
    expect(svg).toContain("184")
    expect(svg).toContain("ADVANCED")
    expect(svg).toContain("Wednesday · NY AM &lt;Killzone&gt;")
    expect(svg).not.toMatch(/\b(LONG|SHORT)\b/i)
    expect(svg).not.toMatch(/\b(BTCUSDT|XAUUSD|EURUSD|ETHUSDT|NQ|ES)\b/i)
    expect(svg).not.toMatch(/\b20\d{2}-\d{2}-\d{2}\b/)

    const png = await renderQuestTeaserOgPng({
      questLabel: "QUEST #042",
      title: "NY AM Sweep & Reclaim",
      difficulty: "standard",
      participantCount: 42,
      sessionLabel: "London Open"
    })
    const meta = await sharp(png).metadata()
    expect(meta.format).toBe("png")
    expect(meta.width).toBe(1200)
    expect(meta.height).toBe(630)
  })

  test("renderQuestResultSvg renders +2.1R, 92/100, MTF 3/3, Brier calibration, and never leaks symbol, date, or direction", async () => {
    const svg = renderQuestResultSvg({
      questLabel: "QUEST #042",
      handle: "arief<script>&\"'",
      simulatedR: 2.1,
      processScore: 48,
      compositeScore: 92,
      timeframesCount: 3,
      brierScore: 0.04,
      outcomeLabel: "TARGET HIT"
    })

    expect(svg).toContain('width="1200"')
    expect(svg).toContain('height="630"')
    expect(svg).toContain("QUEST #042")
    expect(svg).toContain("+2.1R")
    expect(svg).toContain("92/100")
    expect(svg).toContain("48/50")
    expect(svg).not.toContain("/40")
    expect(svg).toContain("MTF 3/3")
    expect(svg).toContain("0.04")
    expect(svg).toContain("TARGET HIT")
    expect(svg).toContain("arief&lt;script&gt;&amp;&quot;&apos;")
    expect(svg).not.toMatch(/\b(LONG|SHORT)\b/i)
    expect(svg).not.toMatch(/\b(BTCUSDT|XAUUSD|EURUSD|ETHUSDT|NQ|ES)\b/i)
    expect(svg).not.toMatch(/\b20\d{2}-\d{2}-\d{2}\b/)

    const overMaxSvg = renderQuestResultSvg({
      questLabel: "QUEST #044",
      handle: "arief",
      simulatedR: 1.5,
      processScore: 65,
      compositeScore: 95,
      timeframesCount: 3,
      brierScore: 0.05,
      outcomeLabel: "TARGET HIT"
    })
    expect(overMaxSvg).toContain("50/50")

    const negativeSvg = renderQuestResultSvg({
      questLabel: "QUEST #043",
      handle: null,
      simulatedR: -1,
      processScore: 24,
      compositeScore: 48,
      timeframesCount: 2,
      brierScore: null,
      outcomeLabel: "STOPPED OUT"
    })

    expect(negativeSvg).toContain("QUEST #043")
    expect(negativeSvg).toContain("-1.0R")
    expect(negativeSvg).toContain("48/100")
    expect(negativeSvg).toContain("MTF 2/3")
    expect(negativeSvg).toContain("N/A")
    expect(negativeSvg).not.toMatch(/\b(LONG|SHORT)\b/i)

    const png = await renderQuestResultOgPng({
      questLabel: "QUEST #042",
      handle: "arief",
      simulatedR: 2.1,
      processScore: 38,
      compositeScore: 92,
      timeframesCount: 3,
      brierScore: 0.04,
      outcomeLabel: "TARGET HIT"
    })
    const meta = await sharp(png).metadata()
    expect(meta.format).toBe("png")
    expect(meta.width).toBe(1200)
    expect(meta.height).toBe(630)
  })

  test("buildQuestCrawlerPageHtml points to teaser or result OG image and canonical /q/:slug without spoilers", () => {
    const teaserHtml = buildQuestCrawlerPageHtml({
      webUrl: "https://ark.srikresna.tech",
      slug: "daily-042",
      questLabel: "QUEST #042",
      title: "Liquidity Sweep Setup",
      difficulty: "trap",
      participantCount: 99,
      sessionLabel: "London Open",
      result: null
    })

    expect(teaserHtml).toContain('<link rel="canonical" href="https://ark.srikresna.tech/q/daily-042" />')
    expect(teaserHtml).toContain('property="og:image" content="https://ark.srikresna.tech/api/og/quest/daily-042.png"')
    expect(teaserHtml).toContain('name="twitter:image" content="https://ark.srikresna.tech/api/og/quest/daily-042.png"')
    expect(teaserHtml).not.toMatch(/\b(LONG|SHORT)\b/i)

    const resultHtml = buildQuestCrawlerPageHtml({
      webUrl: "https://ark.srikresna.tech",
      slug: "daily-042",
      questLabel: "QUEST #042",
      title: "Liquidity Sweep Setup",
      difficulty: "trap",
      participantCount: 99,
      sessionLabel: "London Open",
      result: {
        attemptId: "att_abc123",
        simulatedR: 2.1,
        compositeScore: 92,
        timeframesCount: 3,
        outcomeLabel: "TARGET HIT"
      }
    })

    expect(resultHtml).toContain('<link rel="canonical" href="https://ark.srikresna.tech/q/daily-042" />')
    expect(resultHtml).toContain(
      'property="og:image" content="https://ark.srikresna.tech/api/og/quest-result/att_abc123.png"'
    )
    expect(resultHtml).toContain(
      'name="twitter:image" content="https://ark.srikresna.tech/api/og/quest-result/att_abc123.png"'
    )
    expect(resultHtml).not.toMatch(/\b(LONG|SHORT)\b/i)

    const clampedHtml = buildQuestCrawlerPageHtml({
      webUrl: "https://ark.srikresna.tech",
      slug: "daily-042",
      questLabel: "QUEST #042",
      title: "Liquidity Sweep Setup",
      difficulty: "trap",
      participantCount: 99,
      sessionLabel: "London Open",
      result: {
        attemptId: "att_clamped",
        simulatedR: 1.5,
        compositeScore: 84,
        timeframesCount: 7,
        outcomeLabel: "TARGET HIT"
      }
    })
    expect(clampedHtml).toContain("MTF 3/3")
  })

  test("badgeWidth and labelWidth are computed from raw trimmed length before XML escaping", () => {
    const rawLabel = "QUEST #042 & X"
    const teaserSvg = renderQuestTeaserSvg({
      questLabel: `  ${rawLabel}  `,
      title: "Title",
      difficulty: "standard",
      participantCount: 1,
      sessionLabel: "London"
    })
    const resultSvg = renderQuestResultSvg({
      questLabel: `  ${rawLabel}  `,
      handle: "arief",
      simulatedR: 1.0,
      processScore: 30,
      compositeScore: 80,
      timeframesCount: 3,
      brierScore: 0.1,
      outcomeLabel: "TARGET HIT"
    })
    const unescapedExpectedWidth = Math.max(136, Math.min(260, rawLabel.length * 11 + 36))
    expect(teaserSvg).toContain(`width="${unescapedExpectedWidth}"`)
    expect(resultSvg).toContain(`width="${unescapedExpectedWidth}"`)
    expect(countUniqueTimeframes(["htf", "HTF", "mtf", "ltf", "extra", " "])).toBe(3)
    expect(countUniqueTimeframes(["htf", "htf"])).toBe(1)
    expect(countUniqueTimeframes(null)).toBe(0)
  })

  test("Caddyfile routes /q/* crawlers, /embed/q/* without X-Frame-Options, /tma & /tma/* with Telegram frame-ancestors, and scopes SAMEORIGIN via @nonFrameable", () => {
    const caddyPath = resolve(import.meta.dir, "../../../../Caddyfile")
    const caddy = readFileSync(caddyPath, "utf8")

    const globalHeaderMatch = caddy.match(/\bheader\s*\{[^}]*\}/)
    expect(globalHeaderMatch).not.toBeNull()
    expect(globalHeaderMatch![0]).not.toContain("X-Frame-Options")

    expect(caddy).toMatch(/@nonFrameable\s*\{\s*not\s+path\s+\/embed\/q\/\*\s+\/tma\s+\/tma\/\*\s*\}/)
    expect(caddy).toContain('header @nonFrameable X-Frame-Options "SAMEORIGIN"')

    expect(caddy).toMatch(/@journalCrawler\s*\{\s*path\s+\/j\/\*\s+\/p\/\*\s+\/q\/\*/)

    const embedIdx = caddy.indexOf("handle /embed/q/*")
    const tmaMatcherIdx = caddy.indexOf("@tma path /tma /tma/*")
    const tmaHandleIdx = caddy.indexOf("handle @tma")
    const fallbackIdx = caddy.indexOf("handle {\n") >= 0 ? caddy.indexOf("handle {\n") : caddy.indexOf("handle {\r\n")

    expect(embedIdx).toBeGreaterThan(-1)
    expect(tmaMatcherIdx).toBeGreaterThan(-1)
    expect(tmaHandleIdx).toBeGreaterThan(tmaMatcherIdx)
    expect(fallbackIdx).toBeGreaterThan(embedIdx)
    expect(fallbackIdx).toBeGreaterThan(tmaHandleIdx)

    const embedBlock = caddy.slice(embedIdx, tmaMatcherIdx)
    expect(embedBlock).toContain("uri replace /embed/q/ /api/embed/shell/q/ 1")
    expect(embedBlock).not.toContain("rewrite * /api/embed/shell{path}")
    expect(embedBlock).toContain("reverse_proxy api:3001")
    expect(embedBlock).toContain("header_down -X-Frame-Options")

    const tmaBlock = caddy.slice(tmaHandleIdx, fallbackIdx)
    expect(tmaBlock).toContain("header_down -X-Frame-Options")
    expect(tmaBlock).toContain(
      'header_down Content-Security-Policy "frame-ancestors https://web.telegram.org https://*.telegram.org"'
    )
    expect(tmaBlock).toContain("reverse_proxy web:80")
    expect(tmaBlock).toContain('header_down Cache-Control "no-cache, must-revalidate"')
  })
})
