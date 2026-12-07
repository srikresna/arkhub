import { useEffect, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Flask, Play, ShieldCheck, ShieldWarning, WarningCircle } from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS, type CroPreTradeMarginalResult } from "@phark/shared"
import { watchI101Api } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface QuantCroPreTradeSimProps {
  readonly isId: boolean
  readonly accountEquityUsd: number
  readonly windowDays: number
}

const SIM_SYMBOLS = [
  ...QUANT_CORE_ASSETS,
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "EURGBP",
  "EURJPY",
  "EURAUD",
  "EURCAD",
  "EURCHF",
  "EURNZD",
  "GBPJPY",
  "GBPAUD",
  "GBPCAD",
  "GBPCHF",
  "GBPNZD",
  "AUDJPY",
  "AUDCAD",
  "AUDCHF",
  "AUDNZD",
  "NZDJPY",
  "NZDCAD",
  "NZDCHF",
  "CADJPY",
  "CADCHF",
  "CHFJPY",
  "6J1!",
  "6C1!",
  "6S1!"
] as const

function formatSignedUsd(val: number, digits = 0): string {
  if (!Number.isFinite(val)) return "—"
  const sign = val > 0 ? "+" : val < 0 ? "-" : ""
  return `${sign}$${formatNumber(Math.abs(val), digits)}`
}

function verdictBadgeMeta(
  verdict: CroPreTradeMarginalResult["verdict"],
  isId: boolean
): { readonly variant: "profit" | "phi" | "loss"; readonly label: string } {
  if (verdict === "DIVERSIFYING") {
    return {
      variant: "profit",
      label: isId ? "Diversifying (Meredam Risiko)" : "Diversifying"
    }
  }
  if (verdict === "CONCENTRATING_WARNING") {
    return {
      variant: "loss",
      label: isId ? "Peringatan Konsentrasi" : "Concentrating Warning"
    }
  }
  return {
    variant: "phi",
    label: isId ? "Additive (Netral)" : "Additive"
  }
}

export function QuantCroPreTradeSim({
  isId,
  accountEquityUsd,
  windowDays
}: QuantCroPreTradeSimProps) {
  const [symbol, setSymbol] = useState<string>("XAUUSD")
  const [direction, setDirection] = useState<"LONG" | "SHORT">("LONG")
  const [riskPct, setRiskPct] = useState<string>("1.0")
  const [notionalOverride, setNotionalOverride] = useState<string>("")
  const [simResult, setSimResult] = useState<CroPreTradeMarginalResult | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    setSimResult(null)
    setErrorMsg(null)
  }, [accountEquityUsd, windowDays])

  const simMutation = useMutation({
    mutationFn: () => {
      const parsedRisk = Number(riskPct)
      const parsedNotional = Number(notionalOverride)
      return watchI101Api.croPortfolioRisk({
        accountEquityUsd,
        windowDays,
        candidateTrade: {
          symbol,
          direction,
          riskPct: Number.isFinite(parsedRisk) && parsedRisk > 0 ? parsedRisk : 1.0,
          notionalUsd:
            notionalOverride.trim() && Number.isFinite(parsedNotional) && parsedNotional > 0
              ? parsedNotional
              : null
        }
      })
    },
    onSuccess: (res) => {
      setErrorMsg(null)
      setSimResult(res.preTradeSimulation ?? null)
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isId
            ? "Gagal menjalankan simulasi marginal pra-trade."
            : "Failed to run pre-trade marginal risk simulation."
      )
    }
  })

  const badge = simResult ? verdictBadgeMeta(simResult.verdict, isId) : null

  return (
    <div className="space-y-3 rounded-[5px] border border-[var(--accent-phi)]/35 bg-secondary/20 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Flask size={14} className="text-[var(--accent-phi)]" />
          <span className="font-mono-num text-[11px] font-semibold text-foreground uppercase">
            {isId
              ? "Simulator Risiko Marginal Pra-Trade (Before vs After)"
              : "Pre-Trade Marginal Risk Simulator (Before vs After)"}
          </span>
        </div>
        {badge && (
          <Badge variant={badge.variant} className="gap-1">
            {simResult?.verdict === "CONCENTRATING_WARNING" ? (
              <ShieldWarning size={11} weight="fill" />
            ) : simResult?.verdict === "DIVERSIFYING" ? (
              <ShieldCheck size={11} weight="fill" />
            ) : (
              <WarningCircle size={11} />
            )}
            <span>{badge.label}</span>
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-12">
        <div className="space-y-1 sm:col-span-3">
          <label
            htmlFor="cro-sim-symbol"
            className="font-mono-num block text-[10px] text-[var(--ink-muted)] uppercase"
          >
            {isId ? "Kandidat Aset" : "Candidate Symbol"}
          </label>
          <select
            id="cro-sim-symbol"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground outline-none focus:border-[var(--accent-phi)] focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]/50"
          >
            {SIM_SYMBOLS.map((sym) => (
              <option key={sym} value={sym}>
                {sym}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1 sm:col-span-3">
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
            {isId ? "Arah" : "Direction"}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {(["LONG", "SHORT"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDirection(dir)}
                className={cn(
                  "font-mono-num h-8 cursor-pointer rounded-[4px] border text-[11px] font-semibold",
                  direction === dir
                    ? dir === "LONG"
                      ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                      : "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                    : "border-border bg-secondary/50 text-[var(--ink-secondary)]"
                )}
              >
                {dir}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label
            htmlFor="cro-sim-risk"
            className="font-mono-num block text-[10px] text-[var(--ink-muted)] uppercase"
          >
            Risk (%R)
          </label>
          <input
            id="cro-sim-risk"
            type="number"
            min="0.1"
            max="10"
            step="0.25"
            value={riskPct}
            onChange={(e) => setRiskPct(e.target.value)}
            className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground outline-none focus:border-[var(--accent-phi)] focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]/50"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label
            htmlFor="cro-sim-notional"
            className="font-mono-num block text-[10px] text-[var(--ink-muted)] uppercase"
          >
            {isId ? "Notional ($) Opt." : "Notional ($) Opt."}
          </label>
          <input
            id="cro-sim-notional"
            type="number"
            min="0"
            step="1000"
            placeholder="Auto"
            value={notionalOverride}
            onChange={(e) => setNotionalOverride(e.target.value)}
            className="font-mono-num h-8 w-full rounded-[4px] border border-border bg-secondary/60 px-2 text-xs text-foreground outline-none focus:border-[var(--accent-phi)] focus-visible:ring-2 focus-visible:ring-[var(--accent-phi)]/50"
          />
        </div>

        <div className="col-span-2 flex items-end sm:col-span-2">
          <Button
            variant="phi"
            size="sm"
            disabled={simMutation.isPending}
            onClick={() => simMutation.mutate()}
            className="h-8 w-full gap-1.5 text-xs"
          >
            <Play size={12} weight="fill" />
            <span>
              {simMutation.isPending
                ? isId
                  ? "Simulasi..."
                  : "Simulating..."
                : isId
                  ? "Simulasi"
                  : "Simulate"}
            </span>
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)]/35 px-2.5 py-1.5 text-[11px] text-[var(--semantic-loss)]">
          {errorMsg}
        </div>
      )}

      {simResult && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border/80 bg-background/50 px-3 py-2 text-[11px]">
            <div className="text-[var(--ink-secondary)]">
              <strong className="font-mono-num text-foreground">
                {simResult.candidate.effectiveDirection} {simResult.candidate.canonicalSymbol}
              </strong>
              {simResult.candidate.rawSymbol !== simResult.candidate.canonicalSymbol && (
                <span className="font-mono-num ml-1 text-[10px] text-[var(--accent-phi)]">
                  (via {simResult.candidate.rawSymbol})
                </span>
              )}{" "}
              · Notional ${formatNumber(simResult.candidate.notionalUsd, 0)} · Risk $
              {formatNumber(simResult.candidate.riskUsd, 0)} ({formatNumber(simResult.candidate.riskPct, 2)}%)
            </div>
            {simResult.maxCorrWithOpenBook !== null && (
              <Badge variant={simResult.maxCorrWithOpenBook > 0.7 ? "loss" : "outline"}>
                Max Signed ρ={formatSigned(simResult.maxCorrWithOpenBook, 2)}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                Δ 5D VaR 95%
              </div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{
                  color:
                    simResult.deltaVar5dPct < 0
                      ? "var(--semantic-profit)"
                      : simResult.deltaVar5dPct > 0
                        ? "var(--semantic-loss)"
                        : "var(--ink-secondary)"
                }}
              >
                {formatSigned(simResult.deltaVar5dPct, 2)}%
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                {formatNumber(simResult.before.var5dPct, 2)}% → {formatNumber(simResult.after.var5dPct, 2)}% ({formatSignedUsd(simResult.deltaVar5dUsd, 0)})
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                Δ 20D <GlossaryTerm termKey="cvar_expected_shortfall" label="CVaR" /> 95%
              </div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{
                  color:
                    simResult.deltaCvar20dPct < 0
                      ? "var(--semantic-profit)"
                      : simResult.deltaCvar20dPct > 0
                        ? "var(--semantic-loss)"
                        : "var(--ink-secondary)"
                }}
              >
                {formatSigned(simResult.deltaCvar20dPct, 2)}%
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                {formatNumber(simResult.before.cvar20dPct, 2)}% → {formatNumber(simResult.after.cvar20dPct, 2)}% ({formatSignedUsd(simResult.deltaCvar20dUsd, 0)})
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                Δ Book Heat
              </div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{
                  color:
                    simResult.after.bookHeatPct > 6
                      ? "var(--semantic-loss)"
                      : "var(--semantic-warn)"
                }}
              >
                {formatSigned(simResult.deltaBookHeatPct, 2)}%
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                {formatNumber(simResult.before.bookHeatPct, 2)}% → {formatNumber(simResult.after.bookHeatPct, 2)}%
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                Δ N_eff (Shannon)
              </div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{
                  color:
                    simResult.deltaNEffShannon >= 0
                      ? "var(--semantic-profit)"
                      : "var(--semantic-loss)"
                }}
              >
                {formatSigned(simResult.deltaNEffShannon, 2)}
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                {formatNumber(simResult.before.nEffShannon, 2)} → {formatNumber(simResult.after.nEffShannon, 2)} · HHI {formatSigned(simResult.deltaNEffHhi, 2)}
              </div>
            </div>

            <div className="rounded-[4px] border border-border bg-secondary/45 p-2">
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)] uppercase">
                Δ PC1 Share
              </div>
              <div
                className="font-mono-num mt-0.5 text-sm font-semibold"
                style={{
                  color:
                    simResult.deltaPc1SharePct <= 0
                      ? "var(--semantic-profit)"
                      : simResult.after.pc1SharePct >= 65
                        ? "var(--semantic-loss)"
                        : "var(--semantic-warn)"
                }}
              >
                {formatSigned(simResult.deltaPc1SharePct, 1)}%
              </div>
              <div className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                {formatNumber(simResult.before.pc1SharePct, 1)}% → {formatNumber(simResult.after.pc1SharePct, 1)}%
              </div>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
            {simResult.rationale}
          </p>
        </div>
      )}
    </div>
  )
}
