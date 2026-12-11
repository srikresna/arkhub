import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  BookOpenText,
  Broadcast,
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
import { ExecutionLogCandleStage, type ExecutionPinId } from "./CurriculumCandleStages"
import { LiveCycleTimelineSvg, SacredSectionDivider } from "./SacredGeometry"
import { MentorReviewChatCard } from "./MentorReviewChatCard"
import { cn } from "../../lib/cn"

type PinId = ExecutionPinId
type ScheduleTab = "upcoming" | "recordings"
type StudyStage = "foundations" | "deep"

export function TraderWorkflowSection() {
  const { t, locale } = useApp()
  const reduced = useReducedMotion()
  const [activePin, setActivePin] = useState<PinId>("I")
  const [chartPaused, setChartPaused] = useState(false)
  const [chartSeek, setChartSeek] = useState<{ step: number; nonce: number } | null>(null)
  const [scheduleTab, setScheduleTab] = useState<ScheduleTab>("upcoming")
  const [studyStage, setStudyStage] = useState<StudyStage>("foundations")

  const handleSelectPin = (pinId: PinId) => {
    setActivePin(pinId)
    const stepIdx = pinId === "II" ? 1 : pinId === "I" ? 2 : 3
    setChartSeek((prev) => ({ step: stepIdx, nonce: (prev?.nonce ?? 0) + 1 }))
  }

  const handleReplayChart = () => {
    setChartPaused(false)
    setChartSeek((prev) => ({ step: 0, nonce: (prev?.nonce ?? 0) + 1 }))
  }

  const pins: {
    id: PinId
    label: string
    title: string
    detail: string
  }[] = [
    {
      id: "I",
      label: t.landing.journalPin1Label,
      title: t.landing.journalPin1Title,
      detail: t.landing.journalPin1Detail
    },
    {
      id: "II",
      label: t.landing.journalPin2Label,
      title: t.landing.journalPin2Title,
      detail: t.landing.journalPin2Detail
    },
    {
      id: "III",
      label: t.landing.journalPin3Label,
      title: t.landing.journalPin3Title,
      detail: t.landing.journalPin3Detail
    }
  ]

  const currentPin = pins.find((p) => p.id === activePin) ?? pins[0]

  const libraryRows = [
    {
      id: "playbook-time-price",
      format: t.landing.libraryFormatPlaybook,
      icon: BookOpenText,
      title: t.landing.previewLibraryItemPlaybook,
      foundationsOpen: true
    },
    {
      id: "playbook-time-cycle",
      format: t.landing.libraryFormatPlaybook,
      icon: BookOpenText,
      title: t.landing.libraryItem4Title,
      foundationsOpen: true
    },
    {
      id: "video-quarterly-crt",
      format: t.landing.libraryFormatVideo,
      icon: VideoCamera,
      title: t.landing.previewLibraryItemVideo,
      foundationsOpen: false
    },
    {
      id: "notes-mmxm",
      format: t.landing.libraryFormatPdf,
      icon: FileText,
      title: t.landing.previewLibraryItemPdf,
      foundationsOpen: false
    }
  ]

  return (
    <>
      <section
        id="workflow"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 md:px-8 md:py-24"
      >
        <SacredSectionDivider
          roman="CAPUT III"
          label={t.landing.workflowChapterLabel}
          formula="I · ENTRY · II · STOP · III · TARGET · Φ"
        />

        <div className="max-w-2xl" data-scroll-reveal>
          <h2 className="phark-heading-sans text-3xl leading-[1.1] font-semibold text-balance text-[var(--ink-primary)] sm:text-4xl">
            {locale === "id" ? (
              <>
                Buku Eksekusi Jujur dalam{" "}
                <em className="phark-editorial-italic font-normal">Satu Siklus</em> Evaluasi.
              </>
            ) : (
              <>
                Honest Execution Logs in{" "}
                <em className="phark-editorial-italic font-normal">One Review</em> Cycle.
              </>
            )}
          </h2>
          <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-[var(--ink-secondary)]">
            {t.landing.workflowSectionDesc}
          </p>
        </div>

        <div className="mt-12 grid items-start gap-10 lg:grid-cols-12" data-scroll-reveal>
          <div className="min-w-0 lg:col-span-7">
            <div className="phark-crosshair-card overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className="font-editorial text-base font-semibold text-[var(--accent-phi)]">
                    Δ
                  </span>
                  <span className="font-mono-num text-xs font-medium text-[var(--ink-primary)]">
                    EURUSD · CRT + PO3
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <UnderlineTabs
                    value={activePin}
                    onChange={handleSelectPin}
                    ariaLabel={t.landing.journalPinAria}
                    options={pins.map((pin) => ({
                      value: pin.id,
                      label: pin.label,
                      prefix: pin.id
                    }))}
                  />

                  {!reduced ? (
                    <div className="inline-flex items-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setChartPaused((prev) => !prev)}
                        aria-label={chartPaused ? (locale === "id" ? "Lanjutkan animasi" : "Resume animation") : (locale === "id" ? "Jeda animasi" : "Pause animation")}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        {chartPaused ? <Play size={13} weight="fill" aria-hidden="true" /> : <Pause size={13} weight="fill" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleReplayChart}
                        aria-label={locale === "id" ? "Putar ulang candle" : "Replay candles"}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <ArrowCounterClockwise size={13} aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="mt-4">
                <ExecutionLogCandleStage
                  activePin={activePin}
                  paused={chartPaused}
                  seekRequest={chartSeek}
                  labels={{
                    entry: t.landing.journalPin1Label,
                    stop: t.landing.journalPin2Label,
                    target: t.landing.journalPin3Label
                  }}
                  ariaLabel={t.landing.journalSchematicAria}
                />
              </div>

              <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={currentPin.id}
                    initial={reduced ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: PHARK_EASE }}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                        {currentPin.title}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                        {currentPin.detail}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="font-mono-num shrink-0 text-sm text-[var(--accent-phi)]"
                    >
                      ◆
                    </span>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <h3 className="font-editorial text-2xl leading-[1.15] font-semibold text-balance text-[var(--ink-primary)] sm:text-3xl">
              {t.landing.moduleJournalTitle}
            </h3>
            <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
              {t.landing.moduleJournalDesc}
            </p>
            <ul className="mt-6 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
              {t.landing.moduleJournalPoints.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 py-3.5 text-sm leading-relaxed text-[var(--ink-primary)]"
                >
                  <span
                    aria-hidden="true"
                    className="font-mono-num mt-0.5 text-xs text-[var(--accent-phi)]"
                  >
                    ◆
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <MentorReviewChatCard />
      </section>

      <section
        id="library-live"
        className="scroll-mt-20 border-y border-[var(--border-subtle)] bg-[var(--bg-subtle)] py-16 md:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 md:px-8">
          <SacredSectionDivider
            roman="CAPUT IV"
            label={t.landing.liveChapterLabel}
            formula="TELEGRAM · DISCORD · GOOGLE MEET · GDRIVE"
          />

          <div className="grid gap-12 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-5">
              <h3 className="font-editorial text-2xl leading-[1.15] font-semibold text-balance text-[var(--ink-primary)] sm:text-3xl">
                {t.landing.moduleScheduleTitle}
              </h3>
              <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
                {t.landing.moduleScheduleDesc}
              </p>

              <div className="mt-5">
                <SegmentedTabs
                  layoutId="workflow-schedule-tab"
                  ariaLabel={t.landing.scheduleTabsAria}
                  compact
                  value={scheduleTab}
                  onChange={setScheduleTab}
                  options={[
                    { value: "upcoming", label: t.landing.scheduleTabUpcoming },
                    { value: "recordings", label: t.landing.scheduleTabRecordings }
                  ]}
                />
              </div>

              <div className="mt-5 min-h-[416px]">
                <AnimatePresence mode="wait" initial={false}>
                  {scheduleTab === "upcoming" ? (
                    <motion.div
                      key="sched-upcoming"
                      initial={reduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: PHARK_EASE }}
                      className="space-y-3"
                    >
                      <BorderBeam active tone="live">
                        <div className="p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-[11px] font-semibold text-[var(--semantic-loss)]">
                              [ {t.landing.previewCalendarLiveBadge} ]
                            </span>
                            <span className="font-mono-num text-[11px] text-[var(--accent-phi)]">
                              {t.landing.scheduleLiveAction}
                            </span>
                          </div>
                          <p className="font-editorial mt-2 text-xl font-semibold text-[var(--ink-primary)]">
                            {t.landing.scheduleLiveTitle}
                          </p>
                          <p className="mt-1 font-mono-num text-xs text-[var(--ink-muted)]">
                            {t.landing.scheduleLiveHost}
                          </p>
                          <div className="mt-3 border-t border-[var(--border-subtle)] pt-2">
                            <LiveCycleTimelineSvg labels={t.landing.previewCalendarTimelineNodes} />
                          </div>
                        </div>
                      </BorderBeam>

                      <div className="divide-y divide-[var(--border-subtle)] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
                        <div className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[var(--ink-primary)]">
                              {t.landing.scheduleNext1Title}
                            </p>
                            <p className="font-mono-num mt-0.5 text-xs text-[var(--ink-muted)]">
                              {t.landing.scheduleNext1Time}
                            </p>
                          </div>
                          <Broadcast size={16} className="shrink-0 text-[var(--accent-phi)]" aria-hidden="true" />
                        </div>

                        <div className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[var(--ink-primary)]">
                              {t.landing.scheduleNext2Title}
                            </p>
                            <p className="font-mono-num mt-0.5 text-xs text-[var(--ink-muted)]">
                              {t.landing.scheduleNext2Time}
                            </p>
                          </div>
                          <Broadcast size={16} className="shrink-0 text-[var(--accent-phi)]" aria-hidden="true" />
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="sched-recordings"
                      initial={reduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: PHARK_EASE }}
                      className="divide-y divide-[var(--border-subtle)] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4"
                    >
                      <div className="flex items-start justify-between gap-3 py-4">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <VideoCamera
                            size={18}
                            className="mt-0.5 shrink-0 text-[var(--ink-primary)]"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[var(--ink-primary)]">
                              {t.landing.scheduleRec1Title}
                            </p>
                            <p className="font-mono-num mt-1 text-xs text-[var(--ink-muted)]">
                              {t.landing.scheduleRec1Meta}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-num inline-flex shrink-0 items-center gap-1 text-xs text-[var(--accent-phi)]">
                          <span>{t.landing.scheduleDriveCue}</span>
                          <ArrowSquareOut size={13} aria-hidden="true" />
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-3 py-4">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <VideoCamera
                            size={18}
                            className="mt-0.5 shrink-0 text-[var(--ink-primary)]"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[var(--ink-primary)]">
                              {t.landing.scheduleRec2Title}
                            </p>
                            <p className="font-mono-num mt-1 text-xs text-[var(--ink-muted)]">
                              {t.landing.scheduleRec2Meta}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-num inline-flex shrink-0 items-center gap-1 text-xs text-[var(--accent-phi)]">
                          <span>{t.landing.scheduleDriveCue}</span>
                          <ArrowSquareOut size={13} aria-hidden="true" />
                        </span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-7" data-scroll-reveal>
              <h3 className="font-editorial text-2xl leading-[1.15] font-semibold text-balance text-[var(--ink-primary)] sm:text-3xl">
                {t.landing.moduleLibraryTitle}
              </h3>
              <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
                {t.landing.moduleLibraryDesc}
              </p>

              <div className="phark-crosshair-card mt-5 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3.5">
                  <span className="font-mono-num text-[11px] font-medium tracking-[0.06em] text-[var(--ink-secondary)] uppercase">
                    {t.landing.previewLibraryTag}
                  </span>
                  <SegmentedTabs
                    layoutId="workflow-library-stage"
                    ariaLabel={t.landing.previewLibraryRoleAria}
                    compact
                    value={studyStage}
                    onChange={setStudyStage}
                    options={[
                      { value: "foundations", label: t.landing.previewLibraryRoleFree },
                      { value: "deep", label: t.landing.previewLibraryRoleMember }
                    ]}
                  />
                </div>

                <div className="divide-y divide-[var(--border-subtle)]">
                  {libraryRows.map((row) => {
                    const Icon = row.icon
                    const unlocked = studyStage === "deep" || row.foundationsOpen
                    return (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-3 py-3.5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <Icon
                            size={18}
                            className="shrink-0 text-[var(--ink-primary)]"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                              {row.title}
                            </p>
                            <p className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                              {row.format}
                            </p>
                          </div>
                        </div>

                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span
                            key={`${row.id}-${unlocked ? "open" : "progress"}`}
                            initial={reduced ? false : { opacity: 0, y: 2 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduced ? undefined : { opacity: 0, y: -2 }}
                            transition={{ duration: 0.14 }}
                            className={cn(
                              "font-mono-num inline-flex shrink-0 items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[11px] font-medium",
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
                          </motion.span>
                        </AnimatePresence>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
