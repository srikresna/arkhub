import { useCallback, useEffect, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowCounterClockwise, Pause, Play } from "@phosphor-icons/react"
import { useApp } from "../../lib/context"
import { PHARK_EASE } from "../../lib/motion"
import { SacredSectionDivider } from "./SacredGeometry"
import {
  CrtCandleStage,
  MmxmDualCandleStage,
  OlhcCandleStage,
  Po3CandleStage,
  QuarterlyCandleStage,
  TimePriceCandleStage,
  type QuarterlyFractalKey
} from "./CurriculumCandleStages"
import { cn } from "../../lib/cn"

type TopicId = "olhc" | "po3" | "timePrice" | "quarterly" | "crt" | "mmxm"

export function CurriculumAtlasSection() {
  const { t, locale } = useApp()
  const reduced = useReducedMotion()
  const [activeTopic, setActiveTopic] = useState<TopicId>("olhc")
  const [step, setStep] = useState(0)
  const [olhcBullish, setOlhcBullish] = useState(true)
  const [mmxmBuy, setMmxmBuy] = useState(true)
  const [quarterlyFractal, setQuarterlyFractal] = useState<QuarterlyFractalKey>("daily")
  const [paused, setPaused] = useState(false)
  const [seekRequest, setSeekRequest] = useState<{ step: number; nonce: number } | null>(null)

  useEffect(() => {
    setStep(0)
    setSeekRequest(null)
  }, [activeTopic, olhcBullish, mmxmBuy])

  const handlePhaseChange = useCallback((nextPhase: number) => {
    setStep(nextPhase)
  }, [])

  const handleStepClick = (idx: number) => {
    setStep(idx)
    setSeekRequest((prev) => ({ step: idx, nonce: (prev?.nonce ?? 0) + 1 }))
  }

  const handleReplay = () => {
    setPaused(false)
    setStep(0)
    setSeekRequest((prev) => ({ step: 0, nonce: (prev?.nonce ?? 0) + 1 }))
  }

  const topics: {
    id: TopicId
    roman: string
    title: string
    subtitle: string
    summary: string
    steps: readonly string[]
  }[] = [
    {
      id: "olhc",
      roman: "I",
      title: t.landing.currOlhcTitle,
      subtitle: t.landing.currOlhcSub,
      summary: t.landing.currOlhcDesc,
      steps: t.landing.currOlhcSteps
    },
    {
      id: "po3",
      roman: "II",
      title: t.landing.currPo3Title,
      subtitle: t.landing.currPo3Sub,
      summary: t.landing.currPo3Desc,
      steps: t.landing.currPo3Steps
    },
    {
      id: "timePrice",
      roman: "III",
      title: t.landing.currTimePriceTitle,
      subtitle: t.landing.currTimePriceSub,
      summary: t.landing.currTimePriceDesc,
      steps: t.landing.currTimePriceSteps
    },
    {
      id: "quarterly",
      roman: "IV",
      title: t.landing.currQuarterlyTitle,
      subtitle: t.landing.currQuarterlySub,
      summary: t.landing.currQuarterlyDesc,
      steps: t.landing.currQuarterlySteps
    },
    {
      id: "crt",
      roman: "V",
      title: t.landing.currCrtTitle,
      subtitle: t.landing.currCrtSub,
      summary: t.landing.currCrtDesc,
      steps: t.landing.currCrtSteps
    },
    {
      id: "mmxm",
      roman: "VI",
      title: t.landing.currMmxmTitle,
      subtitle: t.landing.currMmxmSub,
      summary: t.landing.currMmxmDesc,
      steps: t.landing.currMmxmSteps
    }
  ]

  const current = topics.find((item) => item.id === activeTopic) ?? topics[0]

  return (
    <section
      id="curriculum"
      className="scroll-mt-20 border-y border-[var(--border-subtle)] bg-[var(--bg-subtle)] py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <SacredSectionDivider
          roman="CAPUT II"
          label={t.landing.currChapterLabel}
          formula="O → L → H → C · Q1 · Q2 · Q3 · Q4 · Φ"
        />

        <div className="max-w-3xl" data-scroll-reveal>
          <h2 className="phark-heading-sans text-3xl leading-[1.08] font-semibold text-balance text-[var(--ink-primary)] sm:text-4xl lg:text-[2.75rem]">
            {locale === "id" ? (
              <>
                Bahasa{" "}
                <em className="phark-editorial-italic font-normal">Waktu, Likuiditas</em>, dan Pembentukan Candle.
              </>
            ) : (
              <>
                The Language of{" "}
                <em className="phark-editorial-italic font-normal">Time, Liquidity</em>, and Candle Formation.
              </>
            )}
          </h2>
          <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-[var(--ink-secondary)]">
            {t.landing.currSectionDesc}
          </p>
        </div>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-12" data-scroll-reveal>
          <div
            role="tablist"
            aria-label={t.landing.currTabsAria}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1"
          >
            {topics.map((topic) => {
              const selected = topic.id === activeTopic
              return (
                <button
                  key={topic.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTopic(topic.id)}
                  className={cn(
                    "relative flex min-h-[60px] items-start gap-3.5 rounded-xl border px-4 py-3 text-left transition-all",
                    selected
                      ? "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-y-2.5 left-0 w-[3px] rounded-r bg-[var(--accent-phi)] transition-all duration-200",
                      selected ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"
                    )}
                  />
                  <span
                    className={cn(
                      "font-editorial mt-0.5 w-6 shrink-0 text-base font-semibold",
                      selected ? "text-[var(--accent-phi)]" : "text-[var(--ink-muted)]"
                    )}
                  >
                    {topic.roman}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug text-[var(--ink-primary)]">
                      {topic.title}
                    </p>
                    <p className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      {topic.subtitle}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="phark-fluted-frame min-w-0 rounded-[20px] border border-[var(--border-subtle)] p-2.5 sm:p-3 lg:col-span-8">
            <div className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-editorial text-lg font-semibold text-[var(--accent-phi)]">
                      {current.roman}.
                    </span>
                    <h3 className="font-editorial text-2xl font-semibold text-[var(--ink-primary)]">
                      {current.title}
                    </h3>
                  </div>
                  <p className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    {current.subtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeTopic === "olhc" ? (
                    <div className="inline-flex rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setOlhcBullish(true)}
                        className={cn(
                          "font-mono-num rounded-[3px] px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                          olhcBullish
                            ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        OLHC ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => setOlhcBullish(false)}
                        className={cn(
                          "font-mono-num rounded-[3px] px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                          !olhcBullish
                            ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        OHLC ↓
                      </button>
                    </div>
                  ) : null}

                  {activeTopic === "mmxm" ? (
                    <div className="inline-flex rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setMmxmBuy(true)}
                        className={cn(
                          "font-mono-num rounded-[3px] px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                          mmxmBuy
                            ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        MMBM
                      </button>
                      <button
                        type="button"
                        onClick={() => setMmxmBuy(false)}
                        className={cn(
                          "font-mono-num rounded-[3px] px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                          !mmxmBuy
                            ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                            : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        MMSM
                      </button>
                    </div>
                  ) : null}

                  {activeTopic === "quarterly" ? (
                    <div className="inline-flex flex-wrap rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      {(["yearly", "monthly", "weekly", "daily", "m90"] as const).map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setQuarterlyFractal(item)}
                          className={cn(
                            "font-mono-num rounded-[3px] px-2 py-1 text-[10px] font-medium uppercase transition-colors",
                            quarterlyFractal === item
                              ? "bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                              : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                          )}
                        >
                          {item === "yearly"
                            ? "1Y"
                            : item === "monthly"
                              ? "1M"
                              : item === "weekly"
                                ? "1W"
                                : item === "daily"
                                  ? "1D"
                                  : "90M"}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {!reduced ? (
                    <div className="inline-flex items-center rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
                      <button
                        type="button"
                        onClick={() => setPaused((prev) => !prev)}
                        aria-label={paused ? (locale === "id" ? "Lanjutkan animasi" : "Resume animation") : (locale === "id" ? "Jeda animasi" : "Pause animation")}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        {paused ? <Play size={13} weight="fill" aria-hidden="true" /> : <Pause size={13} weight="fill" aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleReplay}
                        aria-label={locale === "id" ? "Putar ulang candle" : "Replay candles"}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[3px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <ArrowCounterClockwise size={13} aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:p-4">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${activeTopic}-${olhcBullish ? "b" : "s"}-${mmxmBuy ? "b" : "s"}`}
                    initial={reduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.22, ease: PHARK_EASE }}
                  >
                    {activeTopic === "olhc" ? (
                      <OlhcCandleStage
                        bullish={olhcBullish}
                        paused={paused}
                        seekRequest={seekRequest}
                        onPhaseChange={handlePhaseChange}
                        labels={{
                          open: t.landing.currLblOpen,
                          opportunity: t.landing.currLblOpportunity,
                          expansion: t.landing.currLblExpansion,
                          close: t.landing.currLblClose,
                          htf: t.landing.currLblHtfCandle,
                          ltf: t.landing.currLblLtfPath
                        }}
                      />
                    ) : null}
                    {activeTopic === "po3" ? (
                      <Po3CandleStage
                        paused={paused}
                        seekRequest={seekRequest}
                        onPhaseChange={handlePhaseChange}
                        labels={{
                          acc: t.landing.currLblAcc,
                          manip: t.landing.currLblManip,
                          dist: t.landing.currLblDist,
                          open: t.landing.currLblTrueOpen,
                          sweep: t.landing.currLblSweep
                        }}
                      />
                    ) : null}
                    {activeTopic === "timePrice" ? (
                      <TimePriceCandleStage
                        paused={paused}
                        seekRequest={seekRequest}
                        onPhaseChange={handlePhaseChange}
                        labels={{
                          range: t.landing.currLblTimeRange,
                          cycle: t.landing.currLblTimeCycle,
                          liq: t.landing.currLblTimeLiq,
                          converge: t.landing.currLblConverge
                        }}
                      />
                    ) : null}
                    {activeTopic === "quarterly" ? (
                      <QuarterlyCandleStage
                        fractal={quarterlyFractal}
                        paused={paused}
                        seekRequest={seekRequest}
                        onPhaseChange={handlePhaseChange}
                      />
                    ) : null}
                    {activeTopic === "crt" ? (
                      <CrtCandleStage
                        paused={paused}
                        seekRequest={seekRequest}
                        onPhaseChange={handlePhaseChange}
                        labels={{
                          high: t.landing.currLblCrtHigh,
                          eq: t.landing.currLblEq,
                          low: t.landing.currLblCrtLow,
                          c1: t.landing.currLblRange,
                          c2: t.landing.currLblPurge,
                          c3: t.landing.currLblExpansion,
                          purge: "Turtle Soup"
                        }}
                      />
                    ) : null}
                    {activeTopic === "mmxm" ? (
                      <MmxmDualCandleStage
                        buyModel={mmxmBuy}
                        paused={paused}
                        seekRequest={seekRequest}
                        onPhaseChange={handlePhaseChange}
                      />
                    ) : null}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {current.steps.map((label, idx) => {
                  const active = idx === step
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => handleStepClick(idx)}
                      className={cn(
                        "rounded-[4px] border px-2.5 py-2 text-left transition-colors",
                        active
                          ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] text-[var(--ink-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                      )}
                    >
                      <span className="font-mono-num block text-[10px] text-[var(--accent-phi)]">
                        0{idx + 1}
                      </span>
                      <span className="mt-0.5 block text-xs font-medium leading-snug">
                        {label}
                      </span>
                    </button>
                  )
                })}
              </div>

              <p className="mt-4 max-w-[68ch] border-t border-[var(--border-subtle)] pt-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {current.summary}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
