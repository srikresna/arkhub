import { useCallback, useEffect, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  BookOpenText,
  Check,
  FileText,
  LockSimple,
  Pause,
  Play,
  VideoCamera
} from "@phosphor-icons/react"
import { useApp } from "../../lib/context"
import { PHARK_EASE } from "../../lib/motion"
import { BorderBeam } from "../magic/MagicPrimitives"
import { SegmentedTabs, UnderlineTabs } from "../ui/Primitives"
import {
  HeroObservationCandleStage,
  type HeroJournalStage
} from "./CurriculumCandleStages"
import { LiveCycleTimelineSvg } from "./SacredGeometry"
import { cn } from "../../lib/cn"

type PreviewMode = "journal" | "calendar" | "library"
type JournalStage = HeroJournalStage
type StudyTrackPreview = "foundations" | "deep"

const BRAILLE_FRAMES = ["⠋", "⠙", "⠹", "⠸"] as const

export function HeroPreviewConsole() {
  const { t, locale } = useApp()
  const reduced = useReducedMotion()
  const [mode, setMode] = useState<PreviewMode>("journal")
  const [stage, setStage] = useState<JournalStage>(reduced ? "reviewed" : "private")
  const [studyTrack, setStudyTrack] = useState<StudyTrackPreview>("deep")
  const [brailleIdx, setBrailleIdx] = useState(0)
  const [chartPaused, setChartPaused] = useState(false)
  const [chartSeek, setChartSeek] = useState<{ stage: HeroJournalStage; nonce: number } | null>(null)

  useEffect(() => {
    if (reduced || mode !== "journal" || stage !== "submitted") return
    const timer = window.setInterval(() => {
      setBrailleIdx((prev) => (prev + 1) % BRAILLE_FRAMES.length)
    }, 360)
    return () => window.clearInterval(timer)
  }, [reduced, mode, stage])

  const handleStageChange = useCallback((nextStage: HeroJournalStage) => {
    setStage(nextStage)
  }, [])

  const selectStage = (nextStage: JournalStage) => {
    setStage(nextStage)
    setChartSeek((prev) => ({ stage: nextStage, nonce: (prev?.nonce ?? 0) + 1 }))
  }

  const advanceStage = () => {
    const nextStage: JournalStage =
      stage === "private" ? "submitted" : stage === "submitted" ? "reviewed" : "private"
    selectStage(nextStage)
  }

  const handleReplayChart = () => {
    setChartPaused(false)
    selectStage("private")
  }

  const stages: { value: JournalStage; glyph: string; label: string }[] = [
    { value: "private", glyph: "◇", label: t.landing.previewJournalStatePrivate },
    { value: "submitted", glyph: "◈", label: t.landing.previewJournalStateSubmitted },
    { value: "reviewed", glyph: "◆", label: t.landing.previewJournalStateReviewed }
  ]

  const libraryItems = [
    {
      id: "playbook",
      icon: BookOpenText,
      title: t.landing.previewLibraryItemPlaybook,
      foundationsOpen: true
    },
    {
      id: "video",
      icon: VideoCamera,
      title: t.landing.previewLibraryItemVideo,
      foundationsOpen: false
    },
    {
      id: "pdf",
      icon: FileText,
      title: t.landing.previewLibraryItemPdf,
      foundationsOpen: false
    }
  ]

  return (
    <div className="phark-fluted-frame rounded-[20px] border border-[var(--border-subtle)] p-2.5 sm:p-3">
      <div
        className="overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="font-editorial text-base font-semibold text-[var(--accent-phi)]"
          >
            Φ
          </span>
          <span className="text-xs font-semibold text-[var(--ink-primary)]">
            {t.landing.previewDeskTitle}
          </span>
        </div>
        <span className="font-mono-num inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
          <span aria-hidden="true" className="text-[var(--semantic-profit)]">
            ⇄
          </span>
          <span>{t.landing.previewStatusLabel}</span>
        </span>
      </div>

      <div className="border-b border-[var(--border-subtle)] px-4 py-2.5 sm:px-5">
        <div className="overflow-x-auto">
          <SegmentedTabs
            layoutId="hero-preview-tab"
            ariaLabel={t.landing.previewTabsAria}
            compact
            tabClassName="min-h-[44px] px-2 text-[11px] sm:min-h-[34px] sm:px-2.5 sm:text-xs"
            value={mode}
            onChange={setMode}
            options={[
              { value: "journal", label: t.landing.previewTabJournal },
              { value: "calendar", label: t.landing.previewTabCalendar },
              { value: "library", label: t.landing.previewTabLibrary }
            ]}
          />
        </div>
      </div>

      <div className="h-[468px] overflow-y-auto p-4 sm:h-[452px] sm:p-5">
        <AnimatePresence mode="wait" initial={false}>
          {mode === "journal" ? (
            <motion.div
              key="journal"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: PHARK_EASE }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                      {t.landing.previewJournalSymbol}
                    </span>
                    <span aria-hidden="true" className="text-xs text-[var(--semantic-profit)]">
                      ↗
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {t.landing.previewJournalSession}
                  </p>
                </div>
                <span className="font-mono-num text-sm font-semibold text-[var(--semantic-profit)]">
                  {t.landing.previewJournalResult}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                <UnderlineTabs
                  value={stage}
                  onChange={selectStage}
                  ariaLabel={t.landing.previewJournalStepAria}
                  options={stages.map((item) => ({
                    value: item.value,
                    label: item.label,
                    prefix: item.glyph
                  }))}
                />

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={advanceStage}
                    className="font-mono-num inline-flex min-h-[36px] items-center gap-1 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] sm:min-h-[30px]"
                  >
                    <span>{t.landing.previewJournalAdvanceCta}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                  {!reduced ? (
                    <div className="inline-flex items-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setChartPaused((prev) => !prev)}
                        aria-label={chartPaused ? (locale === "id" ? "Lanjutkan animasi" : "Resume animation") : (locale === "id" ? "Jeda animasi" : "Pause animation")}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[3px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        {chartPaused ? <Play size={11} weight="fill" aria-hidden="true" /> : <Pause size={11} weight="fill" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleReplayChart}
                        aria-label={locale === "id" ? "Putar ulang candle" : "Replay candles"}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-[3px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <ArrowCounterClockwise size={11} aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              <HeroObservationCandleStage
                paused={chartPaused}
                seekRequest={chartSeek}
                onStageChange={handleStageChange}
                labels={{
                  entry: t.landing.previewJournalEntryLabel,
                  stop: t.landing.previewJournalStopLabel,
                  target: t.landing.previewJournalTargetLabel,
                  draftTag: "◇ DRAFT · PO3 · 1:2.4R",
                  queueTag: locale === "id" ? "◈ ANTREAN #04 · LOCKED" : "◈ QUEUE #04 · LOCKED",
                  gradedTag: locale === "id" ? "◆ SKOR MENTOR · 4/5" : "◆ MENTOR GRADE · 4/5",
                  pinSweep: locale === "id" ? "Sabar Tunggu Sweep" : "Patient Sweep",
                  pinEntry: locale === "id" ? "Retest Valid" : "Clean Retest"
                }}
                ariaLabel={t.landing.journalSchematicAria}
              />

              <div className="min-h-[96px] pt-1">
                <AnimatePresence mode="wait" initial={false}>
                  {stage === "private" ? (
                    <motion.div
                      key="stage-private"
                      initial={reduced ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: PHARK_EASE }}
                      className="space-y-2"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {["HTF Bias", "OLHC Sweep", "R:R 1:2.4"].map((chip, idx) => (
                          <motion.span
                            key={chip}
                            initial={reduced ? false : { opacity: 0, scale: 0.94 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: reduced ? 0 : 0.12 + idx * 0.16, duration: 0.2 }}
                            className="font-mono-num inline-flex items-center gap-1 rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] text-[var(--ink-primary)]"
                          >
                            <span aria-hidden="true" className="text-[var(--semantic-profit)]">
                              ✓
                            </span>
                            <span>{chip}</span>
                          </motion.span>
                        ))}
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {t.landing.previewJournalNotePrivate}
                      </p>
                    </motion.div>
                  ) : null}

                  {stage === "submitted" ? (
                    <motion.div
                      key="stage-submitted"
                      initial={reduced ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: PHARK_EASE }}
                      className="space-y-2"
                    >
                      <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px]">
                        <span className="inline-flex items-center gap-1 rounded-[3px] border border-[var(--semantic-profit)]/50 bg-[var(--semantic-profit-soft)] px-2 py-0.5 text-[var(--semantic-profit)]">
                          ✓ Snapshot
                        </span>
                        <span aria-hidden="true" className="text-[var(--ink-muted)]">
                          →
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-[3px] border border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] px-2 py-0.5 font-semibold text-[var(--accent-phi)]">
                          <span aria-hidden="true">{reduced ? "◈" : BRAILLE_FRAMES[brailleIdx]}</span>
                          <span>{locale === "id" ? "Antrean #04" : "Queue #04"}</span>
                        </span>
                        <span aria-hidden="true" className="text-[var(--ink-muted)]">
                          →
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[var(--ink-muted)]">
                          ◇ Mentor
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {t.landing.previewJournalNoteSubmitted}
                      </p>
                    </motion.div>
                  ) : null}

                  {stage === "reviewed" ? (
                    <motion.div
                      key="stage-reviewed"
                      initial={reduced ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: PHARK_EASE }}
                      className="space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                          {t.landing.previewJournalMentorScore}
                        </span>
                        <span
                          aria-hidden="true"
                          className="font-mono-num inline-flex items-center gap-1 text-xs text-[var(--accent-phi)]"
                        >
                          {[true, true, true, true, false].map((filled, idx) => (
                            <motion.span
                              key={idx}
                              initial={reduced ? false : { opacity: 0.2, scale: 0.7 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: reduced ? 0 : 0.1 + idx * 0.1, duration: 0.2 }}
                            >
                              {filled ? "◆" : "◇"}
                            </motion.span>
                          ))}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {t.landing.previewJournalNoteReviewed}
                      </p>
                      <motion.p
                        initial={reduced ? false : { opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: reduced ? 0 : 0.45, duration: 0.24, ease: PHARK_EASE }}
                        className="font-mono-num text-[11px] text-[var(--semantic-profit)]"
                      >
                        ✓ {t.landing.previewJournalDmCue}
                      </motion.p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </motion.div>
          ) : null}

          {mode === "calendar" ? (
            <motion.div
              key="calendar"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: PHARK_EASE }}
              className="space-y-4"
            >
              <BorderBeam active tone="live">
                <div className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-semibold text-[var(--semantic-loss)]">
                      [ {t.landing.previewCalendarLiveBadge} ]
                    </span>
                    <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                      {t.landing.previewCalendarCountdown}
                    </span>
                  </div>
                  <h3 className="font-editorial mt-2 text-xl leading-snug font-semibold text-[var(--ink-primary)]">
                    {t.landing.previewCalendarSessionTitle}
                  </h3>
                  <p className="mt-1 font-mono-num text-xs text-[var(--ink-muted)]">
                    {t.landing.previewCalendarMeta}
                  </p>
                </div>
              </BorderBeam>

              <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-3">
                <LiveCycleTimelineSvg labels={t.landing.previewCalendarTimelineNodes} />
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {t.landing.previewCalendarReminder}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                <div className="flex items-center gap-2 text-[var(--ink-primary)]">
                  <VideoCamera size={16} aria-hidden="true" />
                  <span className="font-medium">{t.landing.previewCalendarArchiveLabel}</span>
                </div>
                <span className="font-mono-num inline-flex items-center gap-1 text-[var(--accent-phi)]">
                  <span>{t.landing.previewCalendarArchiveCue}</span>
                  <ArrowSquareOut size={13} aria-hidden="true" />
                </span>
              </div>
            </motion.div>
          ) : null}

          {mode === "library" ? (
            <motion.div
              key="library"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: PHARK_EASE }}
              className="space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-num text-[11px] font-medium tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
                  {t.landing.previewLibraryTag}
                </span>
                <SegmentedTabs
                  layoutId="hero-library-track"
                  ariaLabel={t.landing.previewLibraryRoleAria}
                  compact
                  tabClassName="min-h-[44px] sm:min-h-[34px]"
                  value={studyTrack}
                  onChange={setStudyTrack}
                  options={[
                    { value: "foundations", label: t.landing.previewLibraryRoleFree },
                    { value: "deep", label: t.landing.previewLibraryRoleMember }
                  ]}
                />
              </div>

              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {libraryItems.map((item) => {
                  const Icon = item.icon
                  const unlocked = studyTrack === "deep" || item.foundationsOpen
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <Icon
                          size={18}
                          className="shrink-0 text-[var(--ink-primary)]"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--ink-primary)]">
                          {item.title}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "font-mono-num inline-flex shrink-0 items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[11px]",
                          unlocked
                            ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]"
                        )}
                      >
                        {unlocked ? (
                          <Check size={12} aria-hidden="true" />
                        ) : (
                          <LockSimple size={12} aria-hidden="true" />
                        )}
                        <span>
                          {unlocked
                            ? t.landing.previewLibraryAccessOpen
                            : t.landing.previewLibraryAccessLocked}
                        </span>
                      </span>
                    </div>
                  )
                })}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      </div>
    </div>
  )
}
