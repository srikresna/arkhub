import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  BookBookmark,
  BookOpen,
  ChartBar,
  Database,
  Flask,
  GitBranch,
  MagnifyingGlass,
  SlidersHorizontal
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatTimestamp } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { BlurFade } from "@/components/magicui/blur-fade"
import { ResearchModelsChapter } from "./research/ResearchModelsChapter"
import { ResearchBacktestChapter } from "./research/ResearchBacktestChapter"
import { ResearchMethodologyChapter } from "./research/ResearchMethodologyChapter"
import {
  ResearchDataIntegritySection,
  ResearchDecisionsSection,
  ResearchQueueSection
} from "./research/ResearchDecisionsChapter"
import type { ResearchChapterId } from "./research/researchTypes"

const CHAPTERS: readonly {
  readonly id: ResearchChapterId
  readonly step: number
  readonly titleId: string
  readonly titleEn: string
  readonly subtitleId: string
  readonly subtitleEn: string
  readonly icon: typeof SlidersHorizontal
}[] = [
  {
    id: "models",
    step: 1,
    titleId: "Model & Bobot Aktif",
    titleEn: "Model Registry",
    subtitleId: "Pilar A–F, Matriks 14 Aset, I-075 & YAML",
    subtitleEn: "Pillars A–F, 14-Asset Matrix, I-075 & YAML",
    icon: SlidersHorizontal
  },
  {
    id: "backtest",
    step: 2,
    titleId: "Bukti Backtest PIT",
    titleEn: "Empirical Backtest",
    subtitleId: "Anti Look-Ahead 1973–2026, EBP & Edge Map",
    subtitleEn: "1973–2026 Strict PIT, EBP & Edge Map",
    icon: ChartBar
  },
  {
    id: "methodology",
    step: 3,
    titleId: "Metodologi & Glosarium",
    titleEn: "Methodology & Glossary",
    subtitleId: "8 Pilar Paper Akademik & 54 Entri Glosarium",
    subtitleEn: "8 Academic Pillars & 54-Entry Glossary",
    icon: BookOpen
  },
  {
    id: "decisions",
    step: 4,
    titleId: "Log Keputusan (ADR)",
    titleEn: "Decision Register",
    subtitleId: "Keputusan I-*/D-* & Arsip Riset Ditinggalkan",
    subtitleEn: "Active I-*/D-* Policies & Superseded Archive",
    icon: GitBranch
  },
  {
    id: "integrity",
    step: 5,
    titleId: "Integritas Data & Traps",
    titleEn: "Data Integrity & Traps",
    subtitleId: "Hierarki Tier 0–2, Lag Rilis & 60 Anchor",
    subtitleEn: "Tier 0–2 Sources, Release Lags & 60 Anchors",
    icon: Database
  },
  {
    id: "queue",
    step: 6,
    titleId: "Antrean Riset Terbuka",
    titleEn: "Open Research Queue",
    subtitleId: "Hipotesis Berikutnya, Trigger & Pass Gate",
    subtitleEn: "Next Hypotheses, Triggers & Pass Gates",
    icon: Flask
  }
]

interface WikiSearchHit {
  readonly id: string
  readonly chapter: ResearchChapterId
  readonly badge: string
  readonly title: string
  readonly detail: string
  readonly glossaryKey?: string
}

export function ResearchWorkspace() {
  const { locale, timezone, openGlossary } = useTerminal()
  const isId = locale === "id"
  const [chapter, setChapter] = useState<ResearchChapterId>("models")
  const [wikiQuery, setWikiQuery] = useState("")

  const query = useQuery({
    queryKey: ["watch", "research"],
    queryFn: watchApi.research,
    staleTime: 60_000
  })

  const data = query.data
  const models = data?.models ?? null
  const calibration = data?.calibration ?? null
  const governance = data?.governance ?? null
  const glossary = data?.glossary ?? {}

  const searchHits = useMemo<readonly WikiSearchHit[]>(() => {
    const q = wikiQuery.trim().toLowerCase()
    if (q.length < 2) return []
    const hits: WikiSearchHit[] = []

    if (models) {
      for (const p of models.pillars) {
        const text = `${p.block} ${p.name_id} ${p.name_en} ${p.formula} ${p.rationale_id} ${p.references.join(" ")}`.toLowerCase()
        if (text.includes(q)) {
          hits.push({
            id: `pillar-${p.block}`,
            chapter: "models",
            badge: `BAB 1 · PILAR ${p.block}`,
            title: isId ? p.name_id : p.name_en,
            detail: p.formula
          })
        }
      }
      for (const p of models.yaml_parameters) {
        const text = `${p.key} ${p.family} ${p.rationale_id} ${p.rationale_en} ${p.reference}`.toLowerCase()
        if (text.includes(q)) {
          hits.push({
            id: `param-${p.key}`,
            chapter: "models",
            badge: "BAB 1 · YAML",
            title: `${p.key} = ${String(p.value)}`,
            detail: isId ? p.rationale_id : p.rationale_en
          })
        }
      }
    }

    if (calibration) {
      for (const a of calibration.impact_assets ?? []) {
        const text = `${a.symbol} ${a.group} ${a.note_id ?? ""} ${a.note_en ?? ""}`.toLowerCase()
        if (text.includes(q)) {
          hits.push({
            id: `bt-${a.symbol}`,
            chapter: "backtest",
            badge: "BAB 2 · BACKTEST",
            title: `${a.symbol} (${a.group})`,
            detail: isId ? (a.note_id ?? "") : (a.note_en ?? "")
          })
        }
      }
      for (const e of calibration.edge_vs_noise ?? []) {
        const text = `${e.name} ${e.group} ${e.classification} ${e.note_id ?? ""} ${e.note_en ?? ""}`.toLowerCase()
        if (text.includes(q)) {
          hits.push({
            id: `edge-${e.group}-${e.name}`,
            chapter: "backtest",
            badge: `BAB 2 · ${e.classification}`,
            title: `${e.name} (${e.group})`,
            detail: isId ? (e.note_id ?? "") : (e.note_en ?? "")
          })
        }
      }
    }

    if (governance) {
      for (const m of governance.methodologies) {
        const text = `${m.title_id} ${m.title_en} ${m.formula} ${m.evidence_id} ${m.references.join(" ")}`.toLowerCase()
        if (text.includes(q)) {
          hits.push({
            id: `meth-${m.id}`,
            chapter: "methodology",
            badge: "BAB 3 · METODOLOGI",
            title: isId ? m.title_id : m.title_en,
            detail: m.formula
          })
        }
      }
      for (const d of governance.decisions.active) {
        const text = `${d.id} ${d.title_id} ${d.title_en} ${d.summary_id} ${d.rationale_id}`.toLowerCase()
        if (text.includes(q)) {
          hits.push({
            id: `dec-${d.id}`,
            chapter: "decisions",
            badge: `BAB 4 · ${d.id}`,
            title: isId ? d.title_id : d.title_en,
            detail: isId ? d.summary_id : d.summary_en
          })
        }
      }
      for (const t of governance.known_traps) {
        const text = `${t.title_id} ${t.title_en} ${t.detail_id} ${t.detail_en}`.toLowerCase()
        if (text.includes(q)) {
          hits.push({
            id: `trap-${t.id}`,
            chapter: "integrity",
            badge: "BAB 5 · DATA TRAP",
            title: isId ? t.title_id : t.title_en,
            detail: isId ? t.detail_id : t.detail_en
          })
        }
      }
      for (const rq of governance.open_research_queue) {
        const text = `${rq.id} ${rq.title_id} ${rq.title_en} ${rq.hypothesis_id} ${rq.assets.join(" ")}`.toLowerCase()
        if (text.includes(q)) {
          hits.push({
            id: `rq-${rq.id}`,
            chapter: "queue",
            badge: `BAB 6 · ${rq.id}`,
            title: isId ? rq.title_id : rq.title_en,
            detail: isId ? rq.hypothesis_id : rq.hypothesis_en
          })
        }
      }
    }

    for (const g of Object.values(glossary)) {
      const text = `${g.key} ${g.titleId} ${g.titleEn} ${g.plainId} ${g.plainEn} ${g.formula ?? ""}`.toLowerCase()
      if (text.includes(q)) {
        hits.push({
          id: `gloss-${g.key}`,
          chapter: "methodology",
          badge: `GLOSARIUM · ${g.domain.toUpperCase()}`,
          title: isId ? g.titleId : g.titleEn,
          detail: isId ? g.plainId : g.plainEn,
          glossaryKey: g.key
        })
      }
    }

    return hits.slice(0, 12)
  }, [wikiQuery, models, calibration, governance, glossary, isId])

  const activeIdx = CHAPTERS.findIndex((c) => c.id === chapter)
  const prevChapter = activeIdx > 0 ? CHAPTERS[activeIdx - 1] : null
  const nextChapter = activeIdx < CHAPTERS.length - 1 ? CHAPTERS[activeIdx + 1] : null

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-20 w-full" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    )
  }

  const hasSnapshots = Boolean(models || calibration || governance)

  return (
    <div className="space-y-4">
      <Card className="border-[var(--border-strong)] bg-card">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="phi">
                  <BookBookmark size={11} />
                  <span>GLASS-BOX WIKI</span>
                </Badge>
                <Badge variant="profit">
                  {isId ? "ZERO DRIFT · SINGLE SOURCE OF TRUTH" : "ZERO DRIFT · SINGLE SOURCE OF TRUTH"}
                </Badge>
                {data?.asOfUtc && (
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    {formatTimestamp(data.asOfUtc, timezone)}
                  </span>
                )}
              </div>
              <h1 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {isId
                  ? "Wiki Riset, Metodologi & Bukti Empiris ΦARK WATCH"
                  : "ΦARK WATCH Research Wiki, Methodology & Empirical Evidence"}
              </h1>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {isId
                  ? "Ensiklopedia transparan seluruh perhitungan, bobot aktual kode produksi, referensi jurnal akademik, hasil backtest PIT anti look-ahead (1973–2026), log keputusan arsitektur, keterbatasan jujur, dan antrean riset terbuka."
                  : "Transparent encyclopedia of every formula, live production code weight, academic paper reference, strict PIT anti-look-ahead backtest (1973–2026), architecture decision register, honest data traps, and open research queue."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-[4px] border border-border bg-secondary/50 px-3 py-2 text-center">
                <div className="font-mono-num text-sm font-semibold text-[var(--accent-phi)]">
                  {models?.pillars.length ?? 6} / {models?.impact_matrix.total_assets ?? 14}
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Pilar / Aset" : "Pillars / Assets"}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-secondary/50 px-3 py-2 text-center">
                <div className="font-mono-num text-sm font-semibold text-foreground">
                  {Object.keys(glossary).length}
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Entri Glosarium" : "Glossary Terms"}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-secondary/50 px-3 py-2 text-center">
                <div className="font-mono-num text-sm font-semibold text-foreground">
                  {governance?.golden_anchors.total_anchors ?? 60}
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">Golden Anchors</div>
              </div>
              <div className="rounded-[4px] border border-border bg-secondary/50 px-3 py-2 text-center">
                <div className="font-mono-num text-sm font-semibold text-[var(--semantic-profit)]">
                  1973–2026
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">PIT Backtest</div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="relative">
              <MagnifyingGlass
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <Input
                value={wikiQuery}
                onChange={(e) => setWikiQuery(e.target.value)}
                placeholder={
                  isId
                    ? "Cari di seluruh 6 bab wiki (mis. EBP, FCI-G, Neville, VXN, D-032, JPVL, I-075, Sahm, ESTRWatch)..."
                    : "Search across all 6 wiki chapters (e.g. EBP, FCI-G, Neville, VXN, D-032, JPVL, I-075, Sahm, ESTRWatch)..."
                }
                className="h-9 pl-9 text-xs"
              />
            </div>
            {searchHits.length > 0 && (
              <div className="grid gap-1.5 rounded-[6px] border border-border bg-secondary/60 p-2 sm:grid-cols-2">
                {searchHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      if (hit.glossaryKey) {
                        openGlossary(hit.glossaryKey)
                      } else {
                        setChapter(hit.chapter)
                      }
                      setWikiQuery("")
                    }}
                    className="flex cursor-pointer flex-col gap-0.5 rounded-[4px] border border-border bg-card px-2.5 py-2 text-left transition-colors hover:border-[var(--accent-phi)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="phi">{hit.badge}</Badge>
                    </div>
                    <div className="text-xs font-semibold text-foreground">{hit.title}</div>
                    <div className="line-clamp-1 text-[11px] text-[var(--ink-muted)]">{hit.detail}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <nav
        aria-label={isId ? "6 Bab Wiki Riset" : "6 Research Wiki Chapters"}
        className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6"
      >
        {CHAPTERS.map((item) => {
          const Icon = item.icon
          const active = chapter === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setChapter(item.id)}
              className={cn(
                "flex cursor-pointer flex-col justify-between gap-1.5 rounded-[6px] border p-3 text-left transition-colors",
                active
                  ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]"
                  : "border-border bg-card hover:border-[var(--border-strong)] hover:bg-secondary/50"
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={cn(
                    "font-mono-num text-[10px] font-semibold uppercase",
                    active ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)]"
                  )}
                >
                  {isId ? `BAB ${item.step}` : `CH ${item.step}`}
                </span>
                <Icon
                  size={15}
                  weight={active ? "fill" : "regular"}
                  className={active ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)]"}
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {isId ? item.titleId : item.titleEn}
                </div>
                <div className="mt-0.5 text-[10px] leading-snug text-[var(--ink-muted)]">
                  {isId ? item.subtitleId : item.subtitleEn}
                </div>
              </div>
            </button>
          )
        })}
      </nav>

      <div className="sticky top-12 z-20 -mx-1 border-y border-border/80 bg-background/95 px-1 py-1.5 backdrop-blur-sm">
        <div
          role="tablist"
          aria-label={isId ? "Navigasi Cepat Bab Wiki" : "Quick Wiki Chapter Switcher"}
          className="flex items-center gap-1.5 overflow-x-auto"
        >
          {CHAPTERS.map((item) => {
            const Icon = item.icon
            const active = chapter === item.id
            return (
              <button
                key={`sticky-${item.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setChapter(item.id)}
                className={cn(
                  "font-mono-num inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors",
                  active
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]"
                    : "border-border bg-card text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
                )}
              >
                <Icon size={13} weight={active ? "fill" : "regular"} />
                <span>
                  {isId ? `BAB ${item.step}` : `CH ${item.step}`} · {isId ? item.titleId : item.titleEn}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {!hasSnapshots && (
        <Card className="border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]">
          <CardContent className="p-4 text-xs leading-relaxed text-foreground">
            {isId
              ? "Snapshot CQRS research:models / research:calibration / research:governance belum dipublikasikan ke database terminal. Jalankan `python -m arkwatch publish-ark --scope macro` dari server ark-watch untuk mengisi seluruh 6 bab secara zero-drift. Glosarium 54 entri tetap dapat diakses di Bab 3."
              : "CQRS snapshots research:models / research:calibration / research:governance have not been published yet. Run `python -m arkwatch publish-ark --scope macro` on the ark-watch server to populate all 6 chapters zero-drift. The 54-entry glossary remains available in Chapter 3."}
          </CardContent>
        </Card>
      )}

      <BlurFade key={chapter}>
        {chapter === "models" && models && <ResearchModelsChapter models={models} />}
        {chapter === "backtest" && calibration && (
          <ResearchBacktestChapter calibration={calibration} />
        )}
        {chapter === "methodology" && (
          <ResearchMethodologyChapter
            methodologies={governance?.methodologies ?? []}
            glossary={glossary}
          />
        )}
        {chapter === "decisions" && governance && (
          <ResearchDecisionsSection governance={governance} />
        )}
        {chapter === "integrity" && governance && (
          <ResearchDataIntegritySection governance={governance} />
        )}
        {chapter === "queue" && governance && <ResearchQueueSection governance={governance} />}
      </BlurFade>

      <div className="flex items-center justify-between border-t border-border pt-3">
        {prevChapter ? (
          <Button variant="secondary" size="sm" onClick={() => setChapter(prevChapter.id)}>
            <ArrowLeft size={13} />
            <span>
              {isId
                ? `Bab ${prevChapter.step}: ${prevChapter.titleId}`
                : `Ch ${prevChapter.step}: ${prevChapter.titleEn}`}
            </span>
          </Button>
        ) : (
          <div />
        )}
        {nextChapter && (
          <Button variant="secondary" size="sm" onClick={() => setChapter(nextChapter.id)}>
            <span>
              {isId
                ? `Bab ${nextChapter.step}: ${nextChapter.titleId}`
                : `Ch ${nextChapter.step}: ${nextChapter.titleEn}`}
            </span>
            <ArrowRight size={13} />
          </Button>
        )}
      </div>
    </div>
  )
}
