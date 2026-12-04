import { Info } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export type MacroDisclosureKind = "pillar_e" | "pillar_f"

interface MacroDisclosurePillProps {
  readonly kind: MacroDisclosureKind
  readonly isId: boolean
  readonly apiNote?: string | null
  readonly className?: string
}

const DISCLOSURE_COPY: Readonly<
  Record<
    MacroDisclosureKind,
    {
      readonly pillId: string
      readonly pillEn: string
      readonly titleId: string
      readonly titleEn: string
      readonly bodyId: string
      readonly bodyEn: string
    }
  >
> = {
  pillar_e: {
    pillId: "Info Basis 5T QT",
    pillEn: "5Y QT Baseline",
    titleId: "Pilar E · Basis 5T Era QT vs Arah 13M",
    titleEn: "Pillar E · 5Y QT-Era Mean vs 13W State",
    bodyId:
      "Skor Z Pilar E diukur terhadap rata-rata 5 tahun era pengetatan (QT), sedangkan Status (mis. MENYUSUT / CONTRACTING) mencerminkan arah 13 minggu terakhir. Karena itu, skor Z positif dapat muncul bersamaan dengan status 13 minggu yang menyusut.",
    bodyEn:
      "Pillar E Z-score is measured against the 5-year QT-era mean, while State (e.g. CONTRACTING) reflects the current 13-week direction. As a result, a positive Z-score can coexist with a contracting 13W state."
  },
  pillar_f: {
    pillId: "Info 3T HY OAS (D-032)",
    pillEn: "3Y HY OAS (D-032)",
    titleId: "Pilar F · Jendela Lisensi 3 Tahun HY OAS (D-032)",
    titleEn: "Pillar F · HY OAS 3-Year License Window (D-032)",
    bodyId:
      "Seri HY OAS menggunakan jendela 3 tahun terbatas lisensi (2023–2026). Untuk perbandingan histori stres kredit jangka panjang, Pilar F melengkapinya dengan NY Fed CMDI.",
    bodyEn:
      "HY OAS uses a 3-year license-bounded window (2023–2026) and is supplemented by NY Fed CMDI for longer multi-cycle credit history."
  }
}

export function MacroDisclosurePill({
  kind,
  isId,
  apiNote,
  className
}: MacroDisclosurePillProps) {
  const copy = DISCLOSURE_COPY[kind]
  const trimmedApiNote = typeof apiNote === "string" ? apiNote.trim() : ""
  const pillLabel = isId ? copy.pillId : copy.pillEn
  const heading = isId ? copy.titleId : copy.titleEn
  const body = isId ? copy.bodyId : copy.bodyEn

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={heading}
          className={cn(
            "font-mono-num inline-flex cursor-help items-center gap-1 rounded-full border border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/55 px-2 py-0.5 text-[10px] font-medium tracking-wide text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]/70 hover:bg-[var(--accent-phi-soft)]",
            className
          )}
        >
          <Info size={11} weight="bold" aria-hidden="true" />
          <span>{pillLabel}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-sm space-y-1.5 p-2.5 text-[11px] leading-relaxed">
        <div className="font-semibold text-foreground">{heading}</div>
        <p className="text-[var(--ink-secondary)]">{body}</p>
        {trimmedApiNote && (
          <div className="border-t border-border/70 pt-1.5 font-mono-num text-[10px] text-[var(--ink-muted)]">
            {trimmedApiNote}
          </div>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
