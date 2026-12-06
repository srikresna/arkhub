import { Fragment, useState, type ReactNode } from "react"
import { BookOpen } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"

export type MicroGlossaryKey = "TIPS" | "OAS" | "COT" | "Shapley R²" | "Hawkish" | "Contango"

interface MicroGlossaryDef {
  readonly label: MicroGlossaryKey
  readonly glossaryKey: string
  readonly titleId: string
  readonly titleEn: string
  readonly descId: string
  readonly descEn: string
}

const MICRO_GLOSSARY_MAP: Readonly<Record<MicroGlossaryKey, MicroGlossaryDef>> = {
  TIPS: {
    label: "TIPS",
    glossaryKey: "us10y_real",
    titleId: "TIPS (10Y Real Yield)",
    titleEn: "TIPS (10Y Real Yield)",
    descId:
      "Suku bunga riil obligasi AS setelah dikurangi ekspektasi inflasi. Saat TIPS naik, biaya uang makin mahal dan menekan emas (XAUUSD) serta saham growth.",
    descEn:
      "Inflation-adjusted US Treasury yield. Rising TIPS raises the real cost of capital and typically weighs on gold (XAUUSD) and growth equities."
  },
  OAS: {
    label: "OAS",
    glossaryKey: "hy_credit_oas",
    titleId: "OAS (Option-Adjusted Spread)",
    titleEn: "OAS (Option-Adjusted Spread)",
    descId:
      "Selisih bunga tambahan obligasi korporasi di atas US Treasury bebas risiko. OAS melebar cepat menandakan stres kredit dan fase risk-off.",
    descEn:
      "Extra yield spread demanded on corporate bonds over risk-free Treasuries. Rapidly widening OAS signals credit stress and risk-off positioning."
  },
  COT: {
    label: "COT",
    glossaryKey: "cot_leveraged_funds",
    titleId: "COT (Commitments of Traders)",
    titleEn: "COT (Commitments of Traders)",
    descId:
      "Laporan posisi bersih mingguan CFTC untuk hedge fund & institusi di pasar futures. Crowding ekstrem sering menandakan rawan reversal.",
    descEn:
      "Weekly CFTC positioning report tracking leveraged funds and asset managers in futures. Extreme crowding often signals reversal vulnerability."
  },
  "Shapley R²": {
    label: "Shapley R²",
    glossaryKey: "active_drivers_shapley",
    titleId: "Shapley R² (Dekomposisi Penggerak)",
    titleEn: "Shapley R² (Driver Attribution)",
    descId:
      "Mengukur porsi pergerakan harga aset yang benar-benar dijelaskan masing-masing faktor makro secara adil. Semakin tinggi % R², semakin dominan faktornya.",
    descEn:
      "Fairly attributes the exact percentage of an asset's recent variance explained by each macro driver. Higher % R² marks the dominant regime driver."
  },
  Hawkish: {
    label: "Hawkish",
    glossaryKey: "fed_communications",
    titleId: "Hawkish (Sikap Ketat Bank Sentral)",
    titleEn: "Hawkish (Tight Policy Stance)",
    descId:
      "Nada The Fed yang memprioritaskan pengendalian inflasi lewat bunga tinggi lebih lama. Umumnya menguatkan USD dan menekan emas/indeks jangka pendek.",
    descEn:
      "Central bank tone prioritizing inflation control via higher-for-longer rates. Typically supports USD and creates near-term headwinds for gold and equities."
  },
  Contango: {
    label: "Contango",
    glossaryKey: "futures_flow",
    titleId: "Contango (Kurva Futures Normal)",
    titleEn: "Contango (Upward-Sloping Futures Curve)",
    descId:
      "Kondisi saat harga kontrak futures bulan jauh lebih tinggi dari bulan dekat. Di VIX atau komoditas, contango menandakan pasar tenang tanpa kepanikan pasokan.",
    descEn:
      "Market state where longer-dated futures trade above front-month contracts. In VIX or commodities, contango reflects calm pricing without immediate squeeze."
  }
}

export function MicroGlossaryTerm({
  term,
  children,
  className
}: {
  readonly term: MicroGlossaryKey
  readonly children?: ReactNode
  readonly className?: string
}) {
  const { locale, openGlossary } = useTerminal()
  const [open, setOpen] = useState(false)
  const isId = locale === "id"
  const def = MICRO_GLOSSARY_MAP[term]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onMouseEnter={() => setOpen(true)}
          onClick={(e) => {
            e.stopPropagation()
            setOpen((prev) => !prev)
          }}
          className={cn(
            "inline cursor-help border-b border-dotted border-[var(--accent-phi)] font-medium text-foreground transition-colors hover:text-[var(--accent-phi)]",
            className
          )}
        >
          {children ?? term}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-72 space-y-2 p-3 text-xs"
        onMouseLeave={() => setOpen(false)}
      >
        <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
          {isId ? def.titleId : def.titleEn}
        </div>
        <p className="leading-relaxed text-[var(--ink-secondary)]">
          {isId ? def.descId : def.descEn}
        </p>
        <div className="pt-0.5">
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              setOpen(false)
              openGlossary(def.glossaryKey)
            }}
            className="w-full gap-1.5 text-[11px] text-[var(--accent-phi)]"
          >
            <BookOpen size={12} />
            <span>{isId ? "Buka Glosarium Lengkap" : "Open Full Glossary"}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

const TERM_PATTERN = /(?<!\w)(Shapley R²|TIPS|OAS|COT|Hawkish|Contango)(?!\w)/gi

function normalizeTermMatch(raw: string): MicroGlossaryKey | null {
  const low = raw.toLowerCase()
  if (low === "tips") return "TIPS"
  if (low === "oas") return "OAS"
  if (low === "cot") return "COT"
  if (low === "shapley r²") return "Shapley R²"
  if (low === "hawkish") return "Hawkish"
  if (low === "contango") return "Contango"
  return null
}

export function GlossaryEnrichedText({ text }: { readonly text: string }) {
  if (!text) return null
  const parts = text.split(TERM_PATTERN)
  if (parts.length <= 1) return <>{text}</>
  return (
    <>
      {parts.map((part, idx) => {
        const matched = normalizeTermMatch(part)
        if (!matched) return <Fragment key={idx}>{part}</Fragment>
        return (
          <MicroGlossaryTerm key={`${matched}-${idx}`} term={matched}>
            {part}
          </MicroGlossaryTerm>
        )
      })}
    </>
  )
}
