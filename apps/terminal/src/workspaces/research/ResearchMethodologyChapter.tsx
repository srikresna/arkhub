import { useMemo, useState } from "react"
import { BookOpen, CaretDown, CaretUp, MagnifyingGlass } from "@phosphor-icons/react"
import type { WatchGlossaryEntry } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ResearchMethodologyCard } from "./researchTypes"

interface ResearchMethodologyChapterProps {
  readonly methodologies: readonly ResearchMethodologyCard[]
  readonly glossary: Readonly<Record<string, WatchGlossaryEntry>>
  readonly initialSearch?: string
}

const DOMAIN_ORDER: readonly string[] = [
  "all",
  "macro",
  "cot",
  "futures_flow",
  "finra",
  "etf_flows",
  "crypto_deriv",
  "insider",
  "intel",
  "audit"
]

export function ResearchMethodologyChapter({
  methodologies,
  glossary,
  initialSearch = ""
}: ResearchMethodologyChapterProps) {
  const { locale, openGlossary } = useTerminal()
  const isId = locale === "id"
  const [expandedId, setExpandedId] = useState<string | null>(methodologies[0]?.id ?? null)
  const [glossaryQuery, setGlossaryQuery] = useState(initialSearch)
  const [domainFilter, setDomainFilter] = useState("all")

  const glossaryList = useMemo(() => Object.values(glossary), [glossary])

  const availableDomains = useMemo(() => {
    const present = new Set(glossaryList.map((g) => g.domain))
    const ordered = DOMAIN_ORDER.filter((d) => d === "all" || present.has(d))
    for (const d of present) {
      if (!ordered.includes(d)) ordered.push(d)
    }
    return ordered
  }, [glossaryList])

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase()
    return glossaryList.filter((g) => {
      if (domainFilter !== "all" && g.domain !== domainFilter) return false
      if (!q) return true
      return (
        g.key.toLowerCase().includes(q) ||
        g.titleId.toLowerCase().includes(q) ||
        g.titleEn.toLowerCase().includes(q) ||
        g.plainId.toLowerCase().includes(q) ||
        g.plainEn.toLowerCase().includes(q) ||
        (g.formula ?? "").toLowerCase().includes(q) ||
        (g.references ?? []).some((r) => r.toLowerCase().includes(q))
      )
    })
  }, [glossaryList, glossaryQuery, domainFilter])

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={
          isId
            ? `Pustaka Metodologi Akademik (${methodologies.length} Pilar Ilmu & Rumus)`
            : `Academic Methodology Library (${methodologies.length} Core Pillars & Formulas)`
        }
        stage="MAIN"
        beginnerSummary={
          isId
            ? "Setiap pilar metodologi disusun seperti artikel wiki ilmiah: Masalah → Rumus Matematis → Bukti Paper & Data → Penerapan di ΦARK WATCH → Batasan Jujur → Daftar Referensi."
            : "Each methodology article follows a structured research-wiki layout: Problem → Mathematical Formula → Paper & Data Evidence → ΦARK WATCH Implementation → Honest Limitations → References."
        }
      >
        <div className="space-y-3">
          {methodologies.map((card) => {
            const isOpen = expandedId === card.id
            const isExperimental = card.status !== "ACTIVE"
            return (
              <div
                key={card.id}
                className="overflow-hidden rounded-[6px] border border-border bg-secondary/35"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : card.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/70"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="phi">{card.category}</Badge>
                      <Badge variant={isExperimental ? "warn" : "profit"}>
                        {isExperimental
                          ? isId
                            ? "NLP AKTIF · HMM EKSPERIMENTAL (BELUM AKTIF)"
                            : "NLP ACTIVE · HMM EXPERIMENTAL (NOT ACTIVE)"
                          : isId
                            ? "AKTIF DI PRODUKSI"
                            : "ACTIVE IN PRODUCTION"}
                      </Badge>
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {isId ? card.title_id : card.title_en}
                    </h3>
                  </div>
                  <span className="shrink-0 text-[var(--ink-muted)]">
                    {isOpen ? <CaretUp size={16} /> : <CaretDown size={16} />}
                  </span>
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-border bg-card/70 px-4 py-3.5 text-xs">
                    <div className="font-mono-num rounded-[4px] border border-border bg-secondary px-3 py-2 text-[11px] leading-relaxed text-[var(--accent-phi)]">
                      {card.formula}
                    </div>

                    <div className="grid gap-3 lg:grid-cols-2">
                      <div className="space-y-1">
                        <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                          {isId ? "1. Masalah yang Dipecahkan" : "1. Problem Addressed"}
                        </div>
                        <p className="leading-relaxed text-[var(--ink-secondary)]">
                          {isId ? card.problem_id : card.problem_en}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                          {isId ? "2. Bukti Paper & Data Empiris" : "2. Paper & Empirical Evidence"}
                        </div>
                        <p className="leading-relaxed text-[var(--ink-secondary)]">
                          {isId ? card.evidence_id : card.evidence_en}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                          {isId ? "3. Penerapan di ΦARK WATCH" : "3. Implementation in ΦARK WATCH"}
                        </div>
                        <p className="leading-relaxed text-[var(--ink-secondary)]">
                          {isId ? card.implementation_id : card.implementation_en}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--semantic-warn)] uppercase">
                          {isId ? "4. Batasan & Keterbatasan Jujur" : "4. Honest Limitations"}
                        </div>
                        <p className="leading-relaxed text-[var(--ink-secondary)]">
                          {isId ? card.limitations_id : card.limitations_en}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-border pt-2.5">
                      <div className="font-mono-num mb-1 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                        {isId ? "Daftar Pustaka & Sumber Kode" : "Academic & Codebase Citations"}
                      </div>
                      <ul className="space-y-0.5 text-[11px] text-[var(--ink-secondary)]">
                        {card.references.map((ref) => (
                          <li key={ref}>• {ref}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? `Direktori Glosarium Institusional Terpadu (${glossaryList.length} Entri · Tanpa Analogi)`
            : `Unified Institutional Glossary Directory (${glossaryList.length} Entries · Zero Analogies)`
        }
        stage="LOCAL"
        beginnerSummary={
          isId
            ? "Seluruh definisi dijelaskan dari nol menggunakan terminologi keuangan presisi tanpa analogi sehari-hari, dilengkapi rumus dan daftar referensi akademik. Klik entri mana saja untuk membuka kartu studi lengkap."
            : "Every concept is explained from zero using precise institutional finance terminology without everyday analogies, complete with formulas and academic citations. Click any entry to open the full study card."
        }
        headerRight={
          <Badge variant="phi">
            {filteredGlossary.length} / {glossaryList.length}
          </Badge>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full max-w-md">
              <MagnifyingGlass
                size={13}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <Input
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder={
                  isId
                    ? "Cari istilah, rumus, atau nama penulis paper (mis. Sahm, ACM, EBP, COT)..."
                    : "Search concept, formula, or paper author (e.g. Sahm, ACM, EBP, COT)..."
                }
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {availableDomains.map((dom) => (
                <Button
                  key={dom}
                  size="xs"
                  variant={domainFilter === dom ? "default" : "secondary"}
                  onClick={() => setDomainFilter(dom)}
                >
                  {dom === "all" ? (isId ? "Semua" : "All") : dom}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {filteredGlossary.map((entry) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => openGlossary(entry.key)}
                className="flex cursor-pointer flex-col justify-between space-y-2 rounded-[6px] border border-border bg-secondary/40 p-3 text-left transition-colors hover:border-[var(--accent-phi)] hover:bg-secondary/70"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{entry.domain}</Badge>
                    <BookOpen size={13} className="shrink-0 text-[var(--accent-phi)]" />
                  </div>
                  <div className="text-xs font-semibold text-foreground">
                    {isId ? entry.titleId : entry.titleEn}
                  </div>
                  <p className="line-clamp-3 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                    {isId ? entry.plainId : entry.plainEn}
                  </p>
                  {entry.formula && (
                    <div className="font-mono-num truncate rounded-[3px] border border-border bg-card px-2 py-1 text-[10px] text-[var(--accent-phi)]">
                      {entry.formula}
                    </div>
                  )}
                </div>

                {entry.references && entry.references.length > 0 && (
                  <div className="truncate border-t border-border/60 pt-1.5 text-[10px] text-[var(--ink-muted)]">
                    {entry.references.join(" · ")}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      </FunnelPanel>
    </div>
  )
}
