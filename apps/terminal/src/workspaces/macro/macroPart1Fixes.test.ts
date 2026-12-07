import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import type { WatchDomainRawRow } from "@/lib/api"
import { buildMultiFxXccyReceipt } from "@/lib/auditReceiptsI095"
import { getSeriesPolarity, isDeltaFavorable } from "@/lib/seriesPolarity"
import { computeYoYSeries, parseFiscalFallback } from "./macroHelpers"
import { shouldShowPillarCWindowDisclosure } from "./MacroCompassView"
import { resolveFairValueDeepDiveSymbol } from "./MacroFairValueCard"
import { cleanFedCopy } from "./MacroPolicyRatesSection"
import { resolveIrp10yDisplay } from "./MacroYieldCurveSection"

describe("V-06 computeYoYSeries calendar-date matching", () => {
  test("skips 2026-10 when 2025-10 is missing instead of computing a 13-month change", () => {
    const monthlyPts: (readonly [string, number])[] = [
      ["2025-08-01", 314.0],
      ["2025-09-01", 315.0],
      ["2025-11-01", 316.0],
      ["2025-12-01", 317.0],
      ["2026-01-01", 318.0],
      ["2026-02-01", 319.0],
      ["2026-03-01", 320.0],
      ["2026-04-01", 321.0],
      ["2026-05-01", 322.0],
      ["2026-06-01", 323.0],
      ["2026-07-01", 324.0],
      ["2026-08-01", 323.42],
      ["2026-09-01", 324.45],
      ["2026-10-01", 327.85],
      ["2026-11-01", 325.48]
    ]

    const yoy = computeYoYSeries(monthlyPts, 12)
    const byDate = new Map(yoy)

    expect(byDate.get("2026-08-01")).toBe(3)
    expect(byDate.get("2026-09-01")).toBe(3)
    expect(byDate.has("2026-10-01")).toBe(false)
    expect(byDate.get("2026-11-01")).toBe(3)
  })

  test("matches daily observations within +/-10 calendar days and skips large gaps", () => {
    const dailyPts: (readonly [string, number])[] = [
      ["2025-01-02", 100],
      ["2025-01-03", 100],
      ["2025-01-06", 100],
      ["2025-01-07", 100],
      ["2025-01-08", 100],
      ["2025-01-09", 100],
      ["2025-01-10", 100],
      ["2025-01-13", 100],
      ["2025-01-14", 100],
      ["2025-01-15", 100],
      ["2025-10-03", 200],
      ["2026-01-05", 105],
      ["2026-05-15", 120],
      ["2026-10-05", 210]
    ]

    const yoy = computeYoYSeries(dailyPts, 12)
    const byDate = new Map(yoy)

    expect(byDate.get("2026-01-05")).toBe(5)
    expect(byDate.get("2026-10-05")).toBe(5)
    expect(byDate.has("2026-05-15")).toBe(false)
  })
})

describe("V-18 parseFiscalFallback debt interest labels, dedup & sort", () => {
  test("prefers expense_type_desc, avoids mid-word truncation, deduplicates bare rows, and sorts descending", () => {
    const raw: WatchDomainRawRow[] = [
      {
        domain: "fiscal",
        subKey: "fd_interest_expense",
        entityKey: "public_1",
        recordTs: "2026-11-30",
        source: "treasury",
        fetchedAt: "2026-12-07T02:00:00Z",
        payloadJson: {
          expense_catg_desc: "INTEREST EXPENSE ON PUBLIC ISSUES",
          expense_type_desc: "TREASURY NOTES",
          current_month_expense_amt: 52_000_000_000,
          fytd_expense_amt: 104_000_000_000
        }
      },
      {
        domain: "fiscal",
        subKey: "fd_interest_expense:treasury_bonds",
        entityKey: "bonds",
        recordTs: "2026-11-30",
        source: "treasury",
        fetchedAt: "2026-12-07T02:00:00Z",
        payloadJson: {
          expense_catg_desc: "INTEREST EXPENSE ON PUBLIC ISSUES",
          expense_type_desc: "TREASURY BONDS",
          current_month_expense_amt: 18_000_000_000,
          fytd_expense_amt: 36_000_000_000
        }
      },
      {
        domain: "fiscal",
        subKey: "fd_interest_expense:treasury_notes",
        entityKey: "notes",
        recordTs: "2026-11-30",
        source: "treasury",
        fetchedAt: "2026-12-07T02:00:00Z",
        payloadJson: {
          expense_catg_desc: "INTEREST EXPENSE ON PUBLIC ISSUES",
          expense_type_desc: "TREASURY NOTES",
          current_month_expense_amt: 52_000_000_000,
          fytd_expense_amt: 104_000_000_000
        }
      },
      {
        domain: "fiscal",
        subKey: "fd_interest_expense:treasury_bills",
        entityKey: "bills",
        recordTs: "2026-11-30",
        source: "treasury",
        fetchedAt: "2026-12-07T02:00:00Z",
        payloadJson: {
          expense_catg_desc: "INTEREST EXPENSE ON PUBLIC ISSUES",
          expense_type_desc: "TREASURY BILLS",
          current_month_expense_amt: 31_000_000_000,
          fytd_expense_amt: 62_000_000_000
        }
      },
      {
        domain: "fiscal",
        subKey: "fd_interest_expense",
        entityKey: "special_dup",
        recordTs: "2026-11-30",
        source: "treasury",
        fetchedAt: "2026-12-07T02:00:00Z",
        payloadJson: {
          expense_catg_desc: "INTEREST EXPENSE ON SPECIAL ISSUES",
          current_month_expense_amt: 31_000_000_000,
          fytd_expense_amt: 62_000_000_000
        }
      },
      {
        domain: "fiscal",
        subKey: "fd_interest_expense:gas",
        entityKey: "gas",
        recordTs: "2026-11-30",
        source: "treasury",
        fetchedAt: "2026-12-07T02:00:00Z",
        payloadJson: {
          expense_catg_desc: "INTEREST EXPENSE ON SPECIAL ISSUES",
          expense_type_desc: "GOVERNMENT ACCOUNT SERIES",
          current_month_expense_amt: 14_000_000_000,
          fytd_expense_amt: 28_000_000_000
        }
      }
    ]

    const parsed = parseFiscalFallback(raw)
    expect(parsed.interestExpenses.map((e) => e.fytdB)).toEqual([104, 62, 36, 28])
    expect(parsed.interestExpenses[0].category).toBe("Treasury Notes")
    expect(parsed.interestExpenses[1].category).toBe("Treasury Bills")
    expect(parsed.interestExpenses[2].category).toBe("Treasury Bonds")
    expect(parsed.interestExpenses[3].category).toBe("Gov. Account Series")
    for (const item of parsed.interestExpenses) {
      expect(item.category).not.toContain("SPECIA")
      expect(item.category).not.toContain("INTEREST EXPENSE ON PUBLIC")
    }
  })
})

describe("V-07 inflation pipeline seriesPolarity", () => {
  test("classifies all 6 inflation pipeline & expectation series as higher_is_stress", () => {
    const requiredStress = [
      "FRED:CORESTICKM159SFRBATL",
      "FRED:MICH",
      "FRED:PPIFIS",
      "FRED:WPSFD49507",
      "FRED:PPCDFSA066MSFRBPHI",
      "NYFED:ESMS_PRICES_PAID"
    ]
    for (const sid of requiredStress) {
      expect(getSeriesPolarity(sid)).toBe("higher_is_stress")
      expect(isDeltaFavorable(sid, 0.2)).toBe(false)
      expect(isDeltaFavorable(sid, -0.2)).toBe(true)
    }
  })
})

describe("V-19 buildMultiFxXccyReceipt rate curve labels", () => {
  test("labels snb_saron_curve as SNB SARON Curve and rba_aonia_bab_curve as OIS / BAB Curve", () => {
    const receipt = buildMultiFxXccyReceipt(
      {
        as_of: "2026-12-04",
        method: "forward_to_forward_imm_cip",
        pairs: [
          {
            pair: "USDCHF",
            status: "ok",
            front_3m_bp: -20.0,
            tenor_1y_bp: -4.8,
            slope_1y_3m_bp: 15.2,
            state: "MILD_USD_SHORTAGE",
            rate_source: "snb_saron_curve",
            rate_quality: "secured_repo_curve"
          },
          {
            pair: "AUDUSD",
            status: "ok",
            front_3m_bp: -15.5,
            tenor_1y_bp: -21.0,
            slope_1y_3m_bp: -5.5,
            state: "MILD_USD_SHORTAGE",
            rate_source: "rba_aonia_bab_curve",
            rate_quality: "money_market_curve"
          },
          {
            pair: "USDJPY",
            status: "ok",
            front_3m_bp: -26.5,
            tenor_1y_bp: -20.4,
            slope_1y_3m_bp: 6.1,
            state: "NORMAL",
            rate_source: "jsda_trr_gc_repo",
            rate_quality: "secured_repo_curve"
          }
        ]
      },
      "2026-12-04"
    )

    const chf = receipt.steps.find((s) => s.label.startsWith("USDCHF"))
    const aud = receipt.steps.find((s) => s.label.startsWith("AUDUSD"))
    const jpy = receipt.steps.find((s) => s.label.startsWith("USDJPY"))

    expect(chf?.transformed).toContain("SNB SARON Curve")
    expect(chf?.transformed).not.toContain("JSDA GC Repo")
    expect(chf?.transformed).not.toContain("snb_saron_curve")

    expect(aud?.transformed).toContain("OIS / BAB Curve")
    expect(aud?.transformed).not.toContain("rba_aonia_bab_curve")
    expect(aud?.transformed).not.toContain("Sovereign Proxy")

    expect(jpy?.transformed).toContain("JSDA GC Repo")
  })
})

describe("V-04, V-15, V-22, V-23, V-25 & MacroCompassView UI contracts", () => {
  const dir = import.meta.dir

  test("V-04 & V-23: G8 CB Matrix points RBNZ to GLOBAL:POLICY_RBNZ and prevents mobile overflow", () => {
    const src = readFileSync(resolve(dir, "MacroI101G7CbMatrixCard.tsx"), "utf8")
    expect(src).toContain('RBNZ: { en: "Reserve Bank of New Zealand", id: "Reserve Bank of New Zealand", anchorSid: "GLOBAL:POLICY_RBNZ" }')
    expect(src).not.toContain('anchorSid: "RBNZ:OCR"')
    expect(src).toContain("max-w-full overflow-x-auto")
    expect(src).toContain("min-w-0")
  })

  test("V-25: MacroI095GlobalFxCard displays numeric CN 10Y yield when present and uses GLOBAL:POLICY_RBNZ", () => {
    const src = readFileSync(resolve(dir, "MacroI095GlobalFxCard.tsx"), "utf8")
    expect(src).toContain("global_sovereign_yields")
    expect(src).toContain("cn10y")
    expect(src).toContain('polSid: "GLOBAL:POLICY_RBNZ"')
  })

  test("V-25 & V-23: MacroPolicyRatesSection sanitizes UTF-8 mojibake and guards mobile table overflow", () => {
    const src = readFileSync(resolve(dir, "MacroPolicyRatesSection.tsx"), "utf8")
    expect(src).toContain("export function cleanFedCopy")
    expect(src).toContain("max-w-full overflow-x-auto")
    expect(src).toContain("min-w-0 lg:col-span-6")
    expect(cleanFedCopy("FOMC Press Conf \u00e2\u20ac\u201d Powell\u00e2\u20ac\u2122s view \u00e2\u20ac\u201c Q4 (truncated)")).toBe(
      "FOMC Press Conf — Powell's view – Q4"
    )
    expect(cleanFedCopy("Rate path \u00e2\u0080\u0094 \u00e2\u20ac\u0153higher\u00e2\u20ac\u009d \u00e2\u20ac\u2014 2026")).toBe(
      'Rate path — "higher" — 2026'
    )
  })

  test("V-15 & V-23: MacroFairValueCard maps US500 -> ES1 and guards mobile table overflow", () => {
    const src = readFileSync(resolve(dir, "MacroFairValueCard.tsx"), "utf8")
    expect(src).toContain("max-w-full overflow-x-auto")
    expect(src).toContain("min-w-0")
    expect(resolveFairValueDeepDiveSymbol("US500")).toBe("ES1")
    expect(resolveFairValueDeepDiveSymbol("SPX")).toBe("ES1")
    expect(resolveFairValueDeepDiveSymbol("XAUUSD")).toBe("XAUUSD")
  })

  test("V-25: MacroYieldCurveSection prioritizes CLEVE:IRP_10Y_MODEL over BEI-ExpInf on IRP 10Y tile", () => {
    const withModel = resolveIrp10yDisplay(
      { irp_10y_bp: -55.6, irp_model_10y_bp: 46.0 },
      { value: 0.46 }
    )
    expect(withModel).toEqual({ bp: 46, label: "IRP 10Y" })

    const fromBundleOnly = resolveIrp10yDisplay({ irp_10y_bp: -55.6 }, { value: 0.46 })
    expect(fromBundleOnly).toEqual({ bp: 46, label: "IRP 10Y" })

    const fallbackMarketDiff = resolveIrp10yDisplay({ irp_10y_bp: -55.6 }, null)
    expect(fallbackMarketDiff).toEqual({ bp: -55.6, label: "BEI − ExpInf" })
  })

  test("V-22: Cleveland Fed Nowcast cards use explicit light/dark semantic surface tokens with zero hardcoded dark classes", () => {
    const src = readFileSync(resolve(dir, "MacroI095PlumbingVolCard.tsx"), "utf8")
    expect(src).toContain("bg-[var(--bg-subtle)]")
    expect(src).toContain("text-[var(--ink-primary)]")
    expect(/bg-(slate|zinc|neutral|stone|gray|black)/.test(src)).toBe(false)
  })

  test("MacroCompassView: Pillar C 60M vs 3M disclosure pill and dark-mode Formula button contrast", () => {
    const src = readFileSync(resolve(dir, "MacroCompassView.tsx"), "utf8")
    expect(shouldShowPillarCWindowDisclosure(0.55, "REACCEL(high)")).toBe(true)
    expect(shouldShowPillarCWindowDisclosure(-0.2, "REACCEL(high)")).toBe(false)
    expect(shouldShowPillarCWindowDisclosure(0.55, "COOLING")).toBe(false)
    expect(src).toContain("60M vs 3M")
    expect(src).toContain("bg-[var(--bg-subtle)] text-[var(--ink-secondary)]")
    expect(src).not.toMatch(/variant="outline"[\s\S]{0,120}openGlossary\("regime_score"\)/)
  })

  test("enforces <= 650 LOC, zero comments, and zero Recharts Fragments across all edited files", () => {
    const editedFiles = [
      resolve(dir, "../../lib/seriesPolarity.ts"),
      resolve(dir, "../../lib/auditReceiptsI095.ts"),
      resolve(dir, "macroHelpers.ts"),
      resolve(dir, "MacroCompassView.tsx"),
      resolve(dir, "MacroInflationSection.tsx"),
      resolve(dir, "MacroI095PlumbingVolCard.tsx"),
      resolve(dir, "MacroPolicyRatesSection.tsx"),
      resolve(dir, "MacroI101G7CbMatrixCard.tsx"),
      resolve(dir, "MacroI095GlobalFxCard.tsx"),
      resolve(dir, "MacroFairValueCard.tsx"),
      resolve(dir, "MacroYieldCurveSection.tsx"),
      resolve(dir, "macroPart1Fixes.test.ts")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const rechartsFragmentRe = /<(LineChart|AreaChart|BarChart|ComposedChart|ScatterChart)\b[\s\S]*?<>/

    for (const filePath of editedFiles) {
      const content = readFileSync(filePath, "utf8")
      const lineCount = content.split("\n").length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(rechartsFragmentRe.test(content)).toBe(false)
    }
  })
})
