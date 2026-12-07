import { Link } from "react-router-dom"
import { BookOpen, CheckSquare, ListChecks, Square } from "@phosphor-icons/react"
import type { Locale, TradingRuleItem } from "@phark/shared"
import type { PlaybookRecord } from "../../lib/api"
import { Badge, Button, Card, CardHeader, Field, Select } from "../ui/Primitives"
import { cn } from "../../lib/cn"

export function JournalPlaybookSection({
  locale,
  playbooks,
  playbookId,
  playbookChecklistChecked,
  tradingRules,
  tradingRulesChecked,
  onSelectPlaybook,
  onTogglePlaybookItem,
  onToggleTradingRule
}: {
  locale: Locale
  playbooks: PlaybookRecord[]
  playbookId: string
  playbookChecklistChecked: string[]
  tradingRules: TradingRuleItem[]
  tradingRulesChecked: string[]
  onSelectPlaybook: (id: string) => void
  onTogglePlaybookItem: (item: string) => void
  onToggleTradingRule: (ruleId: string) => void
}) {
  const isId = locale === "id"
  const selectedPlaybook = playbooks.find((p) => p.id === playbookId) ?? null
  const totalChecks = selectedPlaybook?.checklistItems.length ?? 0
  const matchedChecks = selectedPlaybook
    ? selectedPlaybook.checklistItems.filter((item) => playbookChecklistChecked.includes(item)).length
    : 0

  return (
    <Card magic gradientTone={selectedPlaybook && totalChecks > 0 && matchedChecks === totalChecks ? "profit" : "phi"}>
      <CardHeader
        eyebrow="PLAYBOOK & DISCIPLINE CHECKLIST"
        title={isId ? "Model Setup & Checklist Pra-Eksekusi" : "Playbook Model & Pre-Trade Checklist"}
        description={
          isId
            ? "Hubungkan eksekusi ini ke model Playbook agar winrate & expectancy tiap setup terukur otomatis."
            : "Link this execution to a Playbook model to track setup winrate and expectancy automatically."
        }
        action={
          <Link to="/app/playbooks">
            <Button type="button" variant="secondary" size="sm" className="gap-1.5">
              <BookOpen size={14} aria-hidden="true" />
              <span>{isId ? "Kelola Playbook" : "Manage Playbooks"}</span>
            </Button>
          </Link>
        }
      />

      <div className="mt-5 space-y-4">
        {playbooks.length === 0 && !playbookId ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs">
            <span className="text-[var(--ink-secondary)]">
              {isId
                ? "Belum ada Playbook Setup. Buat model setup seperti Q2 Sweep + M5 CISD agar performa tiap model terukur."
                : "No Playbooks created yet. Define setup models like Q2 Sweep + M5 CISD to track model expectancy."}
            </span>
            <Link to="/app/playbooks">
              <Button type="button" variant="secondary" size="sm">
                {isId ? "Buat Playbook" : "Create Playbook"}
              </Button>
            </Link>
          </div>
        ) : (
          <Field
            label={isId ? "Pilih Playbook Setup" : "Select Playbook Model"}
            meta={
              selectedPlaybook && totalChecks > 0
                ? `${matchedChecks}/${totalChecks} ${isId ? "terpenuhi" : "checked"}`
                : undefined
            }
          >
            <Select
              value={playbookId}
              onChange={onSelectPlaybook}
              options={[
                {
                  value: "",
                  label: isId ? "Tanpa Playbook / Setup Bebas" : "No Playbook / Freeform Setup"
                },
                ...(playbookId && !selectedPlaybook
                  ? [
                      {
                        value: playbookId,
                        label: isId
                          ? "Playbook Terhapus (pilih ulang untuk melepas)"
                          : "Deleted Playbook (select another to unlink)"
                      }
                    ]
                  : []),
                ...playbooks.map((pb) => ({
                  value: pb.id,
                  label: `${pb.name}${pb.setupType ? ` · ${pb.setupType}` : ""}${
                    pb.stats.totalTrades > 0 && pb.stats.winrate !== null
                      ? ` (${pb.stats.winrate}% WR · ${pb.stats.totalTrades}T)`
                      : ""
                  }`
                }))
              ]}
            />
          </Field>
        )}

        {selectedPlaybook ? (
          <div className="space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {selectedPlaybook.name}
                </span>
                {selectedPlaybook.setupType ? (
                  <Badge tone="phi" className="font-mono-num">
                    {selectedPlaybook.setupType}
                  </Badge>
                ) : null}
              </div>
              {totalChecks > 0 ? (
                <Badge
                  tone={matchedChecks === totalChecks ? "profit" : "neutral"}
                  className="font-mono-num"
                >
                  {matchedChecks}/{totalChecks}
                </Badge>
              ) : null}
            </div>

            {selectedPlaybook.checklistItems.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {selectedPlaybook.checklistItems.map((item) => {
                  const checked = playbookChecklistChecked.includes(item)
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => onTogglePlaybookItem(item)}
                      className={cn(
                        "flex items-start gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors",
                        checked
                          ? "border-[var(--semantic-profit)]/55 bg-[var(--semantic-profit-soft)]/55 text-[var(--ink-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                      )}
                    >
                      {checked ? (
                        <CheckSquare
                          size={15}
                          weight="fill"
                          className="mt-0.5 shrink-0 text-[var(--semantic-profit)]"
                        />
                      ) : (
                        <Square size={15} className="mt-0.5 shrink-0 text-[var(--ink-muted)]" />
                      )}
                      <span className="leading-snug">{item}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--ink-secondary)]">
                {selectedPlaybook.entryCriteria}
              </p>
            )}
          </div>
        ) : null}

        {tradingRules.length > 0 ? (
          <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
                <ListChecks size={15} className="text-[var(--accent-phi)]" aria-hidden="true" />
                <span>
                  {isId ? "Checklist Aturan Trading Pribadi" : "Personal Trading Rules Checklist"}
                </span>
              </div>
              <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                {tradingRules.filter((r) => tradingRulesChecked.includes(r.id)).length}/
                {tradingRules.length}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {tradingRules.map((rule) => {
                const checked = tradingRulesChecked.includes(rule.id)
                return (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => onToggleTradingRule(rule.id)}
                    className={cn(
                      "flex items-start gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors",
                      checked
                        ? "border-[var(--accent-phi)]/60 bg-[var(--accent-phi-soft)]/50 text-[var(--ink-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]"
                    )}
                  >
                    {checked ? (
                      <CheckSquare
                        size={15}
                        weight="fill"
                        className="mt-0.5 shrink-0 text-[var(--accent-phi)]"
                      />
                    ) : (
                      <Square size={15} className="mt-0.5 shrink-0 text-[var(--ink-muted)]" />
                    )}
                    <span className="leading-snug">{rule.text}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  )
}
