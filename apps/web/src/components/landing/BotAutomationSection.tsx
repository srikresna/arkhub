import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { DiscordLogo, PaperPlaneTilt } from "@phosphor-icons/react"
import { useApp } from "../../lib/context"
import { PHARK_EASE } from "../../lib/motion"
import { SacredSectionDivider } from "./SacredGeometry"
import { FilterPillGroup } from "../ui/Primitives"

type BotCommand = "/status" | "/schedule" | "/log" | "/verify"

export function BotAutomationSection() {
  const { t, locale } = useApp()
  const reduced = useReducedMotion()
  const [activeCmd, setActiveCmd] = useState<BotCommand>("/status")

  const commands: { cmd: BotCommand; desc: string; output: string }[] = [
    {
      cmd: "/status",
      desc: t.landing.syncCmdStatusDesc,
      output: t.landing.syncCmdStatusOutput
    },
    {
      cmd: "/schedule",
      desc: t.landing.syncCmdScheduleDesc,
      output: t.landing.syncCmdScheduleOutput
    },
    {
      cmd: "/log",
      desc: t.landing.syncCmdLogDesc,
      output: t.landing.syncCmdLogOutput
    },
    {
      cmd: "/verify",
      desc: t.landing.syncCmdVerifyDesc,
      output: t.landing.syncCmdVerifyOutput
    }
  ]

  const currentCommand = commands.find((item) => item.cmd === activeCmd) ?? commands[0]

  return (
    <section
      id="automation"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 md:px-8 md:py-24"
    >
      <SacredSectionDivider
        roman="CAPUT IV"
        label={t.landing.syncChapterLabel}
        formula="DISCORD OAUTH · TELEGRAM /verify · ⇄"
      />
      <div className="max-w-2xl" data-scroll-reveal>
        <h2 className="phark-heading-sans text-3xl leading-[1.1] font-semibold text-balance text-[var(--ink-primary)] sm:text-4xl">
          {locale === "id" ? (
            <>
              Terhubung Langsung ke{" "}
              <em className="phark-editorial-italic font-normal">Discord &amp; Telegram</em> Desk.
            </>
          ) : (
            <>
              Synced Directly With Desk{" "}
              <em className="phark-editorial-italic font-normal">Discord &amp; Telegram</em>.
            </>
          )}
        </h2>
        <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-[var(--ink-secondary)]">
          {t.landing.syncSectionDesc}
        </p>
      </div>

      <div className="mt-10 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6" data-scroll-reveal>
        <svg
          viewBox="0 0 880 210"
          role="img"
          aria-label={t.landing.syncFlowAria}
          className="hidden h-auto w-full sm:block"
        >
          <path
            d="M 228 105 L 376 105"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <path
            d="M 228 105 L 376 105"
            fill="none"
            stroke="var(--accent-phi)"
            strokeWidth="2"
            className="phark-signal-line-phi"
          />

          <path
            d="M 504 105 L 564 105 L 564 52 L 622 52"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <path
            d="M 504 105 L 564 105 L 564 52 L 622 52"
            fill="none"
            stroke="var(--semantic-profit)"
            strokeWidth="2"
            className="phark-signal-line"
          />

          <path
            d="M 504 105 L 564 105 L 564 158 L 622 158"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <path
            d="M 504 105 L 564 105 L 564 158 L 622 158"
            fill="none"
            stroke="var(--ink-primary)"
            strokeWidth="2"
            className="phark-signal-line"
          />

          <rect
            x="20"
            y="65"
            width="208"
            height="80"
            rx="6"
            fill="var(--bg-canvas)"
            stroke="var(--border-strong)"
            strokeWidth="1.2"
          />
          <text
            x="40"
            y="99"
            fill="var(--ink-primary)"
            fontSize="14"
            fontWeight="600"
            fontFamily="Geist, sans-serif"
          >
            {t.landing.syncNodeWebLabel}
          </text>
          <text
            x="40"
            y="121"
            fill="var(--ink-muted)"
            fontSize="11"
            fontFamily="Geist Mono, monospace"
          >
            {t.landing.syncNodeWebMeta}
          </text>

          <circle
            cx="440"
            cy="105"
            r="64"
            fill="var(--bg-canvas)"
            stroke="var(--accent-phi)"
            strokeWidth="1.5"
          />
          <text
            x="440"
            y="99"
            textAnchor="middle"
            fill="var(--accent-phi)"
            fontSize="24"
            fontWeight="600"
            fontFamily="EB Garamond, Georgia, serif"
          >
            Φ
          </text>
          <text
            x="440"
            y="121"
            textAnchor="middle"
            fill="var(--ink-secondary)"
            fontSize="9.5"
            fontFamily="Geist Mono, monospace"
          >
            {t.landing.syncNodeHubLabel}
          </text>

          <rect
            x="622"
            y="16"
            width="246"
            height="72"
            rx="6"
            fill="var(--bg-canvas)"
            stroke="var(--border-strong)"
            strokeWidth="1.2"
          />
          <text
            x="638"
            y="46"
            fill="var(--ink-primary)"
            fontSize="12.5"
            fontWeight="600"
            fontFamily="Geist, sans-serif"
          >
            {t.landing.syncDiscordTitle}
          </text>
          <text
            x="638"
            y="67"
            fill="var(--ink-muted)"
            fontSize="11"
            fontFamily="Geist Mono, monospace"
          >
            /status · /schedule · /log
          </text>

          <rect
            x="622"
            y="122"
            width="246"
            height="72"
            rx="6"
            fill="var(--bg-canvas)"
            stroke="var(--border-strong)"
            strokeWidth="1.2"
          />
          <text
            x="638"
            y="152"
            fill="var(--ink-primary)"
            fontSize="12.5"
            fontWeight="600"
            fontFamily="Geist, sans-serif"
          >
            {t.landing.syncTelegramTitle}
          </text>
          <text
            x="638"
            y="173"
            fill="var(--ink-muted)"
            fontSize="11"
            fontFamily="Geist Mono, monospace"
          >
            {t.landing.syncTelegramSvgMeta}
          </text>
        </svg>

        <svg
          viewBox="0 0 320 264"
          role="img"
          aria-label={t.landing.syncFlowAria}
          className="block h-auto w-full sm:hidden"
        >
          <line
            x1="160"
            y1="62"
            x2="160"
            y2="98"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <line
            x1="160"
            y1="62"
            x2="160"
            y2="98"
            stroke="var(--accent-phi)"
            strokeWidth="2"
            className="phark-signal-line-phi"
          />

          <path
            d="M 160 148 L 160 166 L 82 166 L 82 184"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <path
            d="M 160 148 L 160 166 L 82 166 L 82 184"
            fill="none"
            stroke="var(--semantic-profit)"
            strokeWidth="2"
            className="phark-signal-line"
          />

          <path
            d="M 160 148 L 160 166 L 238 166 L 238 184"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
          />
          <path
            d="M 160 148 L 160 166 L 238 166 L 238 184"
            fill="none"
            stroke="var(--ink-primary)"
            strokeWidth="2"
            className="phark-signal-line"
          />

          <rect
            x="40"
            y="8"
            width="240"
            height="54"
            rx="6"
            fill="var(--bg-canvas)"
            stroke="var(--border-strong)"
            strokeWidth="1.2"
          />
          <text
            x="160"
            y="32"
            textAnchor="middle"
            fill="var(--ink-primary)"
            fontSize="12"
            fontWeight="600"
            fontFamily="Geist, sans-serif"
          >
            {t.landing.syncNodeWebLabel}
          </text>
          <text
            x="160"
            y="49"
            textAnchor="middle"
            fill="var(--ink-muted)"
            fontSize="10"
            fontFamily="Geist Mono, monospace"
          >
            {t.landing.syncNodeWebMeta}
          </text>

          <rect
            x="70"
            y="98"
            width="180"
            height="50"
            rx="6"
            fill="var(--bg-canvas)"
            stroke="var(--accent-phi)"
            strokeWidth="1.4"
          />
          <text
            x="160"
            y="122"
            textAnchor="middle"
            fill="var(--accent-phi)"
            fontSize="14"
            fontWeight="600"
            fontFamily="EB Garamond, Georgia, serif"
          >
            Φ · {t.landing.syncNodeHubLabel}
          </text>
          <text
            x="160"
            y="138"
            textAnchor="middle"
            fill="var(--ink-muted)"
            fontSize="9"
            fontFamily="Geist Mono, monospace"
          >
            {t.landing.syncNodeHubMeta}
          </text>

          <rect
            x="12"
            y="184"
            width="140"
            height="68"
            rx="6"
            fill="var(--bg-canvas)"
            stroke="var(--border-strong)"
            strokeWidth="1.2"
          />
          <text
            x="82"
            y="212"
            textAnchor="middle"
            fill="var(--ink-primary)"
            fontSize="12"
            fontWeight="600"
            fontFamily="Geist, sans-serif"
          >
            {t.landing.syncDiscordMobileTitle}
          </text>
          <text
            x="82"
            y="231"
            textAnchor="middle"
            fill="var(--ink-muted)"
            fontSize="10"
            fontFamily="Geist Mono, monospace"
          >
            /status · /log
          </text>

          <rect
            x="168"
            y="184"
            width="140"
            height="68"
            rx="6"
            fill="var(--bg-canvas)"
            stroke="var(--border-strong)"
            strokeWidth="1.2"
          />
          <text
            x="238"
            y="212"
            textAnchor="middle"
            fill="var(--ink-primary)"
            fontSize="12"
            fontWeight="600"
            fontFamily="Geist, sans-serif"
          >
            {t.landing.syncTelegramMobileTitle}
          </text>
          <text
            x="238"
            y="231"
            textAnchor="middle"
            fill="var(--ink-muted)"
            fontSize="10"
            fontFamily="Geist Mono, monospace"
          >
            {t.landing.syncTelegramMobileMeta}
          </text>
        </svg>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-12">
        <div className="min-w-0 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)] lg:col-span-5">
          <div className="py-5">
            <div className="flex items-center gap-2.5">
              <DiscordLogo size={20} className="text-[var(--ink-primary)]" aria-hidden="true" />
              <h3 className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
                {t.landing.syncDiscordTitle}
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {t.landing.syncDiscordDesc}
            </p>
          </div>

          <div className="py-5">
            <div className="flex items-center gap-2.5">
              <PaperPlaneTilt size={20} className="text-[var(--ink-primary)]" aria-hidden="true" />
              <h3 className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
                {t.landing.syncTelegramTitle}
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {t.landing.syncTelegramDesc}
            </p>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7" data-scroll-reveal>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
            <span className="text-xs font-semibold text-[var(--ink-primary)]">
              {t.landing.syncCommandsLabel}
            </span>
            <span aria-hidden="true" className="font-mono-num text-xs text-[var(--accent-phi)]">
              ⇄
            </span>
          </div>

          <FilterPillGroup
            value={activeCmd}
            onChange={(next) => setActiveCmd(next)}
            options={commands.map((item) => ({ value: item.cmd, label: item.cmd }))}
            className="mt-4"
          />

          <div className="mt-5 min-h-[120px] border-t border-[var(--border-subtle)] pt-4">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentCommand.cmd}
                initial={reduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: PHARK_EASE }}
                className="space-y-3"
              >
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {currentCommand.desc}
                </p>
                <div className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
                  <p className="font-mono-num text-xs leading-relaxed text-[var(--ink-primary)]">
                    <span aria-hidden="true" className="mr-2 text-[var(--semantic-profit)]">
                      ✓
                    </span>
                    {currentCommand.output}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
