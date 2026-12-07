import { Check, Lightning } from "@phosphor-icons/react"
import type { CreateWatchAlertRulePayload, WatchAlertRuleItem } from "@/lib/api"
import { cn } from "@/lib/utils"

export interface InstitutionalTriggerOption {
  readonly key: string
  readonly labelId: string
  readonly labelEn: string
  readonly descId: string
  readonly descEn: string
}

export const INSTITUTIONAL_TRIGGER_OPTIONS: readonly InstitutionalTriggerOption[] = [
  {
    key: "basis_trade_squeeze",
    labelId: "Treasury Basis-Trade Squeeze",
    labelEn: "Treasury Basis-Trade Squeeze",
    descId: "Short ekstrem leveraged funds UST (ZN/ZB/UB ≤ −1.5σ) atau DVP−SOFR ≥ 15bp",
    descEn: "Extreme UST futures shorts (ZN/ZB/UB ≤ −1.5σ) or DVP−SOFR ≥ 15bp"
  },
  {
    key: "xccy_shortage",
    labelId: "Kelangkaan USD XCCY Offshore",
    labelEn: "Offshore USD XCCY Shortage",
    descId: "Pasangan G4 masuk zona kelangkaan USD (≤ −25bp EUR/GBP, ≤ −45bp JPY)",
    descEn: "G4 pair enters USD shortage zone (≤ −25bp EUR/GBP, ≤ −45bp JPY)"
  },
  {
    key: "repo_sofr_stress",
    labelId: "Stres Repo Plumbing (DVP/GCF)",
    labelEn: "Repo Plumbing Stress (DVP/GCF)",
    descId: "DVP−SOFR ≥ 15bp, GCF−Tri ≥ 20bp, atau OFR FSI Funding ≥ 1.5 (flag akhir kuartal)",
    descEn: "DVP−SOFR ≥ 15bp, GCF−Tri ≥ 20bp, or OFR FSI Funding ≥ 1.5 (quarter-end tagged)"
  },
  {
    key: "stablecoin_depeg",
    labelId: "Depeg Stablecoin (≥ 50bp)",
    labelEn: "Stablecoin Depeg (≥ 50bp)",
    descId: "USDT/USDC/DAI/USDe menyimpang ≥ 50bp (peringatan) atau ≥ 100bp (kritis)",
    descEn: "USDT/USDC/DAI/USDe deviates ≥ 50bp (warn) or ≥ 100bp (critical)"
  },
  {
    key: "deribit_vol_shock",
    labelId: "Guncangan Vol Deribit Kripto",
    labelEn: "Deribit Crypto Vol Shock",
    descId: "Slope term IV < −5pp, RR25 30D ≤ −10pp, atau DVOL ≥ 80 pada BTC/ETH",
    descEn: "IV term slope < −5pp, 30D RR25 ≤ −10pp, or DVOL ≥ 80 on BTC/ETH"
  },
  {
    key: "comex_reg_drain",
    labelId: "Penipisan Stok Registered COMEX",
    labelEn: "COMEX Registered Drain",
    descId: "Rasio Registered Gold/Silver/Copper ≤ 15% atau turun ≥ 8% dalam 5 hari",
    descEn: "Gold/Silver/Copper Registered share ≤ 15% or 5D drain ≥ 8%"
  },
  {
    key: "eia_cushing_shock",
    labelId: "Kejutan Stok Cushing / Crude EIA",
    labelEn: "EIA Cushing / Crude Shock",
    descId: "Stok Cushing/Crude |Z musiman 5Y| ≥ 2.0σ atau Cushing < 22M bbl",
    descEn: "Cushing/Crude |5Y seasonal Z| ≥ 2.0σ or Cushing < 22M bbl"
  },
  {
    key: "fx_snb_sight_dep_surge",
    labelId: "Lonjakan SNB Sight Deposits (Z ≥ 2.0σ)",
    labelEn: "SNB Sight Deposits Surge (Z ≥ 2.0σ)",
    descId: "Perubahan 4-pekan SNB Sight Deposits ≥ +2.0σ (proksi intervensi CHF)",
    descEn: "SNB 4-week Sight Deposits change ≥ +2.0σ (CHF FX intervention proxy)"
  },
  {
    key: "fx_mof_jpy_intervention",
    labelId: "Intervensi Resmi JPY MoF Jepang",
    labelEn: "MoF Japan Official JPY Intervention",
    descId: "Terdeteksi aksi intervensi valuta asing resmi MoF Jepang dalam 14 hari terakhir",
    descEn: "Official Japan MoF FX intervention detected within trailing 14 days"
  },
  {
    key: "fx_carry_crash_gate",
    labelId: "Gerbang FX Carry-Crash (RQ-09b)",
    labelEn: "FX Carry-Crash Stress Gate (RQ-09b)",
    descId: "OFR FSI ≥ 2.0, VIX ≥ 28, MOVE ≥ 120, atau XCCY USD Shortage aktif",
    descEn: "OFR FSI ≥ 2.0, VIX ≥ 28, MOVE ≥ 120, or XCCY USD Shortage active"
  },
  {
    key: "fx_cb_verbal_intervention",
    labelId: "Intervensi Verbal Bank Sentral G8",
    labelEn: "G8 Central Bank Verbal Intervention",
    descId: "Rilis resmi atau pidato bank sentral G8 bertanda intervensi verbal FX aktif",
    descEn: "G8 central bank release or speech flagged for FX verbal intervention"
  }
]

interface PresetItem {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly payload: Omit<CreateWatchAlertRulePayload, "channel">
}

const ALERT_PRESETS: readonly PresetItem[] = [
  ...INSTITUTIONAL_TRIGGER_OPTIONS.map((opt) => ({
    id: `inst:${opt.key}`,
    labelId: opt.labelId,
    labelEn: opt.labelEn,
    payload: {
      name: opt.labelEn,
      ruleType: "INSTITUTIONAL_TRIGGER",
      symbol: opt.key,
      direction: "change",
      threshold: null
    }
  })),
  {
    id: "series:OFR:FSI_TOTAL",
    labelId: "OFR FSI Total > +2.0",
    labelEn: "OFR FSI Total > +2.0",
    payload: {
      name: "OFR FSI Total > +2.0",
      ruleType: "SERIES_THRESHOLD",
      symbol: "OFR:FSI_TOTAL",
      direction: "gt",
      threshold: 2.0
    }
  }
]

interface AlertPresetStripProps {
  readonly isId: boolean
  readonly rules: readonly WatchAlertRuleItem[]
  readonly isCreating: boolean
  readonly onCreatePreset: (payload: Omit<CreateWatchAlertRulePayload, "channel">) => void
}

export function AlertPresetStrip({
  isId,
  rules,
  isCreating,
  onCreatePreset
}: AlertPresetStripProps) {
  return (
    <div className="space-y-2 rounded-[6px] border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/15 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-num inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
          <Lightning size={12} weight="fill" />
          {isId ? "Preset Stres Institusi 1-Klik" : "1-Click Institutional Stress Presets"}
        </span>
        <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
          {ALERT_PRESETS.length} presets
        </span>
      </div>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {ALERT_PRESETS.map((pr) => {
          const exists = rules.some(
            (r) =>
              r.ruleType === pr.payload.ruleType &&
              (r.symbol ?? "").toLowerCase() === (pr.payload.symbol ?? "").toLowerCase()
          )
          return (
            <button
              key={pr.id}
              type="button"
              disabled={exists || isCreating}
              onClick={() => onCreatePreset(pr.payload)}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-2 rounded-[4px] border px-2.5 py-1.5 text-left text-[11px] transition-colors disabled:cursor-default",
                exists
                  ? "border-[var(--semantic-profit)]/40 bg-[var(--semantic-profit-soft)]/20 text-[var(--semantic-profit)]"
                  : "border-border bg-card text-foreground hover:border-[var(--accent-phi)]"
              )}
            >
              <span className="truncate font-medium">{isId ? pr.labelId : pr.labelEn}</span>
              <span className="font-mono-num inline-flex shrink-0 items-center gap-0.5 text-[9px] uppercase">
                {exists ? (
                  <>
                    <Check size={10} aria-hidden="true" />
                    <span>{isId ? "Aktif" : "Active"}</span>
                  </>
                ) : (
                  <span className="text-[var(--accent-phi)]">+ {isId ? "Tambah" : "Add"}</span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
