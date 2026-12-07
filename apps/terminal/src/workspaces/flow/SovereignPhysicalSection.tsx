import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import type { DomainSectionProps } from "./types"

export function SovereignPhysicalSection({ summary, asOfUtc, isId }: DomainSectionProps) {
  const etfSummary = summary as {
    readonly sovereign_physical?: {
      readonly pboc_gold?: {
        readonly latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly delta?: number | null
        readonly share_latest?: { readonly period: string; readonly value: number } | null
      }
      readonly lbma_vaults?: {
        readonly gold_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly gold_delta?: number | null
        readonly silver_latest?: { readonly period: string; readonly value: number; readonly unit: string } | null
        readonly silver_delta?: number | null
      }
      readonly lme_copper?: {
        readonly owsr_latest?: { readonly period: string; readonly value: number } | null
        readonly offwarrant_latest?: { readonly period: string; readonly value: number } | null
      }
      readonly tic_holders?: readonly {
        readonly kind: string
        readonly label: string
        readonly period: string
        readonly value: number
      }[]
    } | null
  } | null

  const sovPhys = etfSummary?.sovereign_physical ?? null

  if (!sovPhys) {
    return (
      <FunnelPanel
        title={
          isId
            ? "Arus Sovereign & Brankas Fisik (TIC Foreign UST · PBoC Gold · LBMA · LME Copper)"
            : "Sovereign & Physical Vault Flows (TIC UST · PBoC Gold · LBMA · LME)"
        }
        stage="LOCAL"
        glossaryKey="sovereign_physical_flows"
        asOfUtc={asOfUtc}
      >
        <div className="hairline-subtle flex h-40 items-center justify-center text-xs" style={{ color: "var(--ink-muted)" }}>
          {isId ? "Menunggu snapshot arus sovereign & brankas fisik." : "Awaiting sovereign & physical vault snapshot."}
        </div>
      </FunnelPanel>
    )
  }

  return (
    <FunnelPanel
      title={
        isId
          ? "Arus Sovereign & Brankas Fisik (TIC Foreign UST · PBoC Gold · LBMA · LME Copper)"
          : "Sovereign & Physical Vault Flows (TIC UST · PBoC Gold · LBMA · LME)"
      }
      stage="LOCAL"
      glossaryKey="sovereign_physical_flows"
      asOfUtc={asOfUtc}
      beginnerSummary={
        isId
          ? "Memantau permintaan jangka menengah lintas negara: kepemilikan obligasi AS oleh negara asing (TIC), akumulasi cadangan emas resmi Tiongkok (PBoC), stok fisik brankas London (LBMA), dan stok off-warrant tembaga LME."
          : "Tracks structural sovereign demand (US Treasury TIC foreign holders, PBoC official gold reserves) alongside physical LBMA vaults and LME off-warrant copper."
      }
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {sovPhys.pboc_gold?.latest && (
            <div className="hairline-subtle p-2.5">
              <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>PBoC Gold Reserves</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold" style={{ color: "var(--accent-phi)" }}>
                {sovPhys.pboc_gold.latest.value.toLocaleString("en-US", { maximumFractionDigits: 1 })} {sovPhys.pboc_gold.latest.unit || "t"}
              </div>
              <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                {sovPhys.pboc_gold.latest.period}
                {sovPhys.pboc_gold.delta != null
                  ? ` · ${sovPhys.pboc_gold.delta > 0 ? "+" : ""}${sovPhys.pboc_gold.delta.toFixed(1)} ${sovPhys.pboc_gold.latest.unit || "t"}`
                  : ""}
                {sovPhys.pboc_gold.share_latest ? ` · Share ${sovPhys.pboc_gold.share_latest.value.toFixed(1)}%` : ""}
              </div>
            </div>
          )}
          {sovPhys.lbma_vaults?.gold_latest && (
            <div className="hairline-subtle p-2.5">
              <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>LBMA London Gold Vault</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {sovPhys.lbma_vaults.gold_latest.value.toLocaleString("en-US", { maximumFractionDigits: 1 })} {sovPhys.lbma_vaults.gold_latest.unit || "t"}
              </div>
              <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                {sovPhys.lbma_vaults.gold_latest.period}
                {sovPhys.lbma_vaults.gold_delta != null
                  ? ` · ${sovPhys.lbma_vaults.gold_delta > 0 ? "+" : ""}${sovPhys.lbma_vaults.gold_delta.toFixed(1)} ${sovPhys.lbma_vaults.gold_latest.unit || "t"}`
                  : ""}
              </div>
            </div>
          )}
          {sovPhys.lbma_vaults?.silver_latest && (
            <div className="hairline-subtle p-2.5">
              <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>LBMA London Silver Vault</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {sovPhys.lbma_vaults.silver_latest.value.toLocaleString("en-US", { maximumFractionDigits: 0 })} {sovPhys.lbma_vaults.silver_latest.unit || "t"}
              </div>
              <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                {sovPhys.lbma_vaults.silver_latest.period}
                {sovPhys.lbma_vaults.silver_delta != null
                  ? ` · ${sovPhys.lbma_vaults.silver_delta > 0 ? "+" : ""}${sovPhys.lbma_vaults.silver_delta.toFixed(0)} ${sovPhys.lbma_vaults.silver_latest.unit || "t"}`
                  : ""}
              </div>
            </div>
          )}
          {(sovPhys.lme_copper?.owsr_latest ?? sovPhys.lme_copper?.offwarrant_latest) && (
            <div className="hairline-subtle p-2.5">
              <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>LME Off-Warrant Copper</div>
              <div className="font-mono-num mt-0.5 text-sm font-semibold">
                {(sovPhys.lme_copper?.owsr_latest ?? sovPhys.lme_copper?.offwarrant_latest)!.value.toLocaleString("en-US", { maximumFractionDigits: 0 })} t
              </div>
              <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>
                {(sovPhys.lme_copper?.owsr_latest ?? sovPhys.lme_copper?.offwarrant_latest)!.period}
              </div>
            </div>
          )}
        </div>

        {sovPhys.tic_holders && sovPhys.tic_holders.length > 0 && (
          <div>
            <div className="font-mono-num mb-1.5 text-[10px] uppercase" style={{ color: "var(--ink-muted)" }}>
              US Treasury International Capital (TIC) Foreign Holders
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
              {sovPhys.tic_holders.map((t) => (
                <div key={t.kind} className="hairline-subtle p-2">
                  <div className="truncate text-[10px]" style={{ color: "var(--ink-muted)" }}>{t.label}</div>
                  <div className="font-mono-num mt-0.5 font-semibold">${t.value.toLocaleString("en-US", { maximumFractionDigits: 1 })}B</div>
                  <div className="font-mono-num text-[9px]" style={{ color: "var(--ink-muted)" }}>{t.period}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </FunnelPanel>
  )
}
