import { useEffect, useState } from "react"
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  CaretDown,
  CaretUp,
  CheckCircle,
  Compass,
  ListChecks,
  Play,
  X
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { buildHubUrl, findNavItem } from "@/lib/navigation"
import type { ProTrackId } from "@/lib/pageStoryGuide"
import {
  computeTrackProgress,
  findProTrack,
  PRO_PLAYBOOK_TRACKS,
  PRO_TOUR_OPEN_EVENT,
  readProTourDoneSet,
  TOTAL_PRO_PLAYBOOK_STEPS,
  writeProTourDoneSet,
  type ProTourOpenDetail
} from "@/lib/proPlaybookData"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"

export interface ProPlaybookTourProps {
  readonly defaultHubOpen?: boolean
  readonly initialTrackId?: ProTrackId | null
  readonly onOpenBeginnerTour?: () => void
}

interface ActiveTrackSession {
  readonly trackId: ProTrackId
  readonly stepIdx: number
}

export function ProPlaybookTour({
  defaultHubOpen = false,
  initialTrackId = null,
  onOpenBeginnerTour
}: ProPlaybookTourProps = {}) {
  const { locale, page, uiMode, setUiMode, setPage, replayTour } = useTerminal()
  const isId = locale === "id"

  const [hubOpen, setHubOpen] = useState(defaultHubOpen)
  const [highlightTrackId, setHighlightTrackId] = useState<ProTrackId | null>(initialTrackId)
  const [doneSet, setDoneSet] = useState<Set<string>>(() => readProTourDoneSet())
  const [session, setSession] = useState<ActiveTrackSession | null>(null)
  const [minimized, setMinimized] = useState(false)

  const startTrack = (trackId: ProTrackId, preferPage = false) => {
    const track = findProTrack(trackId)
    if (uiMode !== "quant") setUiMode("quant")
    let startIdx = 0
    if (preferPage) {
      const matchIdx = track.steps.findIndex((s) => s.pageId === page)
      if (matchIdx >= 0) startIdx = matchIdx
    } else {
      const firstIncomplete = track.steps.findIndex((s) => !doneSet.has(s.id))
      if (firstIncomplete >= 0) startIdx = firstIncomplete
    }
    const targetStep = track.steps[startIdx] ?? track.steps[0]!
    setSession({ trackId: track.id, stepIdx: startIdx })
    setMinimized(false)
    setHubOpen(false)
    setPage(targetStep.pageId)
  }

  useEffect(() => {
    if (typeof window === "undefined") return
    const handleOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<ProTourOpenDetail>).detail ?? {}
      if (detail.trackId) setHighlightTrackId(detail.trackId)
      if (detail.autoStart && detail.trackId) {
        startTrack(detail.trackId, true)
      } else {
        setHubOpen(true)
      }
    }
    window.addEventListener(PRO_TOUR_OPEN_EVENT, handleOpen)
    return () => window.removeEventListener(PRO_TOUR_OPEN_EVENT, handleOpen)
  }, [page, uiMode, doneSet])

  const markStepDone = (stepId: string) => {
    setDoneSet((prev) => {
      if (prev.has(stepId)) return prev
      const next = new Set(prev)
      next.add(stepId)
      writeProTourDoneSet(next)
      return next
    })
  }

  const handleResetAll = () => {
    const empty = new Set<string>()
    setDoneSet(empty)
    writeProTourDoneSet(empty)
  }

  const totalCompleted = doneSet.size
  const totalPct = Math.round((totalCompleted / TOTAL_PRO_PLAYBOOK_STEPS) * 100)

  const activeTrack = session ? findProTrack(session.trackId) : null
  const activeStep = activeTrack && session ? (activeTrack.steps[session.stepIdx] ?? activeTrack.steps[0]!) : null
  const isLastStep = Boolean(activeTrack && session && session.stepIdx === activeTrack.steps.length - 1)
  const nextTrack = activeTrack
    ? (PRO_PLAYBOOK_TRACKS.find((t) => t.order === activeTrack.order + 1) ?? null)
    : null

  const handleAdvanceStep = () => {
    if (!activeTrack || !activeStep || !session) return
    markStepDone(activeStep.id)
    if (session.stepIdx < activeTrack.steps.length - 1) {
      const nextIdx = session.stepIdx + 1
      const nextStep = activeTrack.steps[nextIdx]!
      setSession({ trackId: activeTrack.id, stepIdx: nextIdx })
      setPage(nextStep.pageId)
    } else {
      setSession(null)
      setHubOpen(true)
    }
  }

  const handlePrevStep = () => {
    if (!activeTrack || !session || session.stepIdx <= 0) return
    const prevIdx = session.stepIdx - 1
    const prevStep = activeTrack.steps[prevIdx]!
    setSession({ trackId: activeTrack.id, stepIdx: prevIdx })
    setPage(prevStep.pageId)
  }

  return (
    <>
      <Dialog open={hubOpen} onOpenChange={setHubOpen}>
        <DialogContent className="z-[70] flex max-h-[88vh] w-[calc(100%-1.5rem)] max-w-3xl flex-col overflow-hidden border-[var(--accent-phi)]/45 p-0">
          <DialogHeader className="shrink-0 border-b border-border bg-[var(--accent-phi-soft)]/25 px-5 py-4 pr-12">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="phi">
                {isId ? "PRO PLAYBOOK TOUR · 5 TRACK RUTINITAS" : "PRO PLAYBOOK TOUR · 5 WORKFLOW TRACKS"}
              </Badge>
              <Badge variant="outline" className="font-mono-num">
                {totalCompleted} / {TOTAL_PRO_PLAYBOOK_STEPS} ({totalPct}%)
              </Badge>
            </div>
            <DialogTitle className="mt-1 text-base font-semibold text-foreground sm:text-lg">
              {isId
                ? "Kuasai 30 Halaman Mode Pro Secara Bertahap (Bukan Sekaligus)"
                : "Master All 30 Pro Workspaces Step-by-Step (Not All at Once)"}
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--ink-secondary)]">
              {isId
                ? "Pilih 1 track (3–5 menit) sesuai rutinitas nyata. Panduan akan melayang rapi di pojok layar dan otomatis membuka halaman asli agar kamu langsung berinteraksi dengan datanya."
                : "Pick 1 workflow track (3–5 min) matched to real desk routines. A non-blocking floating copilot auto-navigates to each live page so you explore real charts underneath."}
            </DialogDescription>
          </DialogHeader>

          <div className="h-1.5 w-full shrink-0 bg-secondary">
            <div
              className="h-full bg-[var(--accent-phi)] transition-all duration-200"
              style={{ width: `${totalPct}%` }}
            />
          </div>

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4 sm:p-5">
            {PRO_PLAYBOOK_TRACKS.map((track) => {
              const prog = computeTrackProgress(track, doneSet)
              const isHighlighted = highlightTrackId === track.id
              return (
                <div
                  key={track.id}
                  className={cn(
                    "space-y-2 rounded-[6px] border p-3.5 transition-colors",
                    isHighlighted
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/20"
                      : "border-border bg-card/90"
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={prog.isDone ? "profit" : "phi"}>
                          {isId ? track.dayHintId : track.dayHintEn}
                        </Badge>
                        <Badge variant="outline">{isId ? track.cadenceId : track.cadenceEn}</Badge>
                        <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                          {isId ? track.durationId : track.durationEn} · {prog.completed}/{prog.total}{" "}
                          {isId ? "langkah" : "steps"}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-foreground">
                        {isId ? track.titleId : track.titleEn}
                      </h3>
                      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {isId ? track.summaryId : track.summaryEn}
                      </p>
                    </div>

                    <Button
                      variant={prog.isDone ? "outline" : "phi"}
                      size="xs"
                      onClick={() => startTrack(track.id, false)}
                      className="shrink-0"
                    >
                      {prog.isDone ? <CheckCircle size={12} weight="fill" /> : <Play size={12} weight="fill" />}
                      <span>
                        {prog.isDone
                          ? isId
                            ? "Ulangi"
                            : "Replay"
                          : prog.completed > 0
                            ? isId
                              ? "Lanjutkan"
                              : "Resume"
                            : isId
                              ? "Mulai Track"
                              : "Start Track"}
                      </span>
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {track.steps.map((st, idx) => {
                      const done = doneSet.has(st.id)
                      const nav = findNavItem(st.pageId)
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            if (uiMode !== "quant") setUiMode("quant")
                            setSession({ trackId: track.id, stepIdx: idx })
                            setMinimized(false)
                            setHubOpen(false)
                            setPage(st.pageId)
                          }}
                          className={cn(
                            "font-mono-num inline-flex cursor-pointer items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[10px] transition-colors",
                            done
                              ? "border-[var(--semantic-profit)]/45 bg-[var(--semantic-profit-soft)]/30 text-[var(--semantic-profit)]"
                              : "border-border bg-secondary/40 text-[var(--ink-secondary)] hover:border-[var(--accent-phi)] hover:text-foreground"
                          )}
                        >
                          {done && <CheckCircle size={10} weight="fill" />}
                          <span>{idx + 1}. {isId ? nav.labelId : nav.labelEn}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-secondary/25 px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  setHubOpen(false)
                  if (onOpenBeginnerTour) onOpenBeginnerTour()
                  else replayTour()
                }}
              >
                <Compass size={12} />
                <span>{isId ? "Lihat Panduan Pemula 60d" : "Open 60s Beginner Tour"}</span>
              </Button>
              {totalCompleted > 0 && (
                <Button variant="ghost" size="xs" onClick={handleResetAll} className="text-[var(--ink-muted)]">
                  <ArrowCounterClockwise size={12} />
                  <span>{isId ? "Reset Progres" : "Reset Progress"}</span>
                </Button>
              )}
            </div>
            <a
              href={buildHubUrl("/app")}
              target="_blank"
              rel="noreferrer"
              className="font-mono-num inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-phi)] hover:underline"
            >
              <span>{isId ? "Buka ΦARK Hub (Eksekusi & Jurnal)" : "Open ΦARK Hub (Execution & Journal)"}</span>
              <ArrowSquareOut size={11} />
            </a>
          </div>
        </DialogContent>
      </Dialog>

      {activeTrack && activeStep && session && (
        <aside
          aria-label={isId ? "Panduan langkah Pro Playbook" : "Pro Playbook step copilot"}
          className="fixed right-3 bottom-3 z-[60] w-[min(430px,calc(100vw-1.5rem))] rounded-[8px] border border-[var(--accent-phi)]/60 bg-card shadow-2xl sm:right-5 sm:bottom-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-[var(--accent-phi-soft)]/30 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="phi" className="text-[9.5px]">
                  Track {activeTrack.order} · {session.stepIdx + 1}/{activeTrack.steps.length}
                </Badge>
                <span className="font-mono-num truncate text-[10px] font-semibold text-foreground">
                  {isId ? activeTrack.titleId : activeTrack.titleEn}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setHubOpen(true)}
                aria-label={isId ? "Buka daftar semua track" : "Open all tracks"}
              >
                <ListChecks size={13} />
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setMinimized((m) => !m)}
                aria-label={minimized ? (isId ? "Perbesar panduan" : "Expand guide") : (isId ? "Kecilkan panduan" : "Minimize guide")}
              >
                {minimized ? <CaretUp size={13} /> : <CaretDown size={13} />}
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setSession(null)}
                aria-label={isId ? "Tutup panduan melayang" : "Close floating guide"}
              >
                <X size={13} />
              </Button>
            </div>
          </div>

          {!minimized && (
            <>
              <div className="space-y-2.5 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <h4 className="text-sm font-semibold text-foreground">
                    {isId ? activeStep.titleId : activeStep.titleEn}
                  </h4>
                  {page !== activeStep.pageId && (
                    <Button variant="outline" size="xs" onClick={() => setPage(activeStep.pageId)}>
                      {isId ? "Kembali ke Halaman Ini" : "Jump to Step Page"}
                    </Button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="rounded-[5px] border border-border bg-secondary/20 px-2.5 py-2">
                    <div className="font-mono-num text-[9.5px] font-semibold text-[var(--ink-muted)] uppercase">
                      {isId ? "Kenapa di sini" : "Why this screen"}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-foreground">
                      {isId ? activeStep.whyHereId : activeStep.whyHereEn}
                    </p>
                  </div>

                  <div className="rounded-[5px] border border-border bg-secondary/20 px-2.5 py-2">
                    <div className="font-mono-num text-[9.5px] font-semibold text-[var(--accent-phi)] uppercase">
                      {isId ? "Fokus baca sekarang" : "What to inspect right now"}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-foreground">
                      {isId ? activeStep.lookForId : activeStep.lookForEn}
                    </p>
                  </div>

                  <div className="rounded-[5px] border border-border bg-secondary/20 px-2.5 py-2">
                    <div className="font-mono-num text-[9.5px] font-semibold text-[var(--semantic-profit)] uppercase">
                      {isId ? "Aturan keputusan" : "Decision rule"}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-foreground">
                      {isId ? activeStep.decisionRuleId : activeStep.decisionRuleEn}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border bg-secondary/25 px-3.5 py-2.5">
                <Button
                  variant="outline"
                  size="xs"
                  disabled={session.stepIdx <= 0}
                  onClick={handlePrevStep}
                >
                  <ArrowLeft size={11} />
                  <span>{isId ? "Sebelumnya" : "Back"}</span>
                </Button>

                <div className="flex items-center gap-1.5">
                  {isLastStep && nextTrack && (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        markStepDone(activeStep.id)
                        startTrack(nextTrack.id, false)
                      }}
                    >
                      <span>{isId ? `Lanjut Track ${nextTrack.order}` : `Next: Track ${nextTrack.order}`}</span>
                    </Button>
                  )}
                  <Button variant="phi" size="xs" onClick={handleAdvanceStep}>
                    {isLastStep ? <CheckCircle size={12} weight="fill" /> : <ArrowRight size={12} />}
                    <span>
                      {isLastStep
                        ? isId
                          ? "Selesaikan Track"
                          : "Finish Track"
                        : isId
                          ? "Selesai & Lanjut"
                          : "Done & Next"}
                    </span>
                  </Button>
                </div>
              </div>
            </>
          )}
        </aside>
      )}
    </>
  )
}
