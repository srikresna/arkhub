import { useState, type FormEvent } from "react"
import { ListChecks, Plus, Trash } from "@phosphor-icons/react"
import type { TradingRuleItem } from "@phark/shared"
import { Badge, Button, Input, Select } from "../ui/Primitives"
import { MagicCard } from "../magic/MagicPrimitives"

const CATEGORY_OPTIONS = [
  { value: "risk", labelId: "Risiko", labelEn: "Risk" },
  { value: "execution", labelId: "Eksekusi", labelEn: "Execution" },
  { value: "news", labelId: "News / Waktu", labelEn: "News / Time" },
  { value: "psychology", labelId: "Psikologi", labelEn: "Psychology" }
] as const

export function TradingRulesCard({
  rules,
  isOwnProfile,
  isId,
  saving,
  onSaveRules
}: {
  rules: TradingRuleItem[]
  isOwnProfile: boolean
  isId: boolean
  saving: boolean
  onSaveRules: (next: TradingRuleItem[]) => Promise<unknown> | void
}) {
  const [draftText, setDraftText] = useState("")
  const [draftCategory, setDraftCategory] = useState<"risk" | "execution" | "news" | "psychology">(
    "execution"
  )

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = draftText.trim()
    if (saving || trimmed.length < 2 || rules.length >= 20) return
    const next: TradingRuleItem[] = [
      ...rules,
      {
        id: crypto.randomUUID(),
        text: trimmed,
        category: draftCategory
      }
    ]
    try {
      await onSaveRules(next)
      setDraftText("")
    } catch {
      return
    }
  }

  const handleRemove = (id: string) => {
    onSaveRules(rules.filter((r) => r.id !== id))
  }

  return (
    <MagicCard className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks size={17} className="text-[var(--accent-phi)]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
            {isId ? "Manifesto & Aturan Trading Pribadi" : "Personal Trading Rules & Manifesto"}
          </h3>
        </div>
        <Badge tone="neutral" className="font-mono-num">
          {rules.length}/20
        </Badge>
      </div>

      <p className="mt-1 text-xs text-[var(--ink-muted)]">
        {isId
          ? "Aturan disiplin pribadimu tampil di profil publik dan muncul sebagai checklist saat mencatat jurnal trade."
          : "Your discipline rules appear on your public profile and load as a checklist when logging trades."}
      </p>

      {rules.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-5 text-center text-xs text-[var(--ink-muted)]">
          {isOwnProfile
            ? isId
              ? "Belum ada aturan pribadi. Tambahkan aturan pertama (mis. Maks 2 trade/hari, dilarang entry 15 menit sebelum CPI/NFP)."
              : "No personal rules yet. Add your first rule (e.g. Max 2 trades/day, no entries 15m before Red Folder News)."
            : isId
              ? "Member ini belum mempublikasikan aturan trading pribadi."
              : "This member has not published personal trading rules yet."}
        </div>
      ) : (
        <ol className="mt-4 grid gap-2 sm:grid-cols-2">
          {rules.map((rule, idx) => {
            const cat = CATEGORY_OPTIONS.find((c) => c.value === rule.category)
            return (
              <li
                key={rule.id}
                className="flex items-start justify-between gap-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="font-mono-num mt-0.5 text-[11px] font-semibold text-[var(--accent-phi)]">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="leading-relaxed text-[var(--ink-primary)]">{rule.text}</p>
                    {cat ? (
                      <span className="font-mono-num mt-0.5 inline-block text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                        {isId ? cat.labelId : cat.labelEn}
                      </span>
                    ) : null}
                  </div>
                </div>
                {isOwnProfile ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleRemove(rule.id)}
                    aria-label={isId ? "Hapus aturan" : "Delete rule"}
                    className="shrink-0 rounded-sm p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--semantic-loss-soft)] hover:text-[var(--semantic-loss)]"
                  >
                    <Trash size={14} aria-hidden="true" />
                  </button>
                ) : null}
              </li>
            )
          })}
        </ol>
      )}

      {isOwnProfile ? (
        <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="w-full sm:w-40">
            <Select
              value={draftCategory}
              onChange={(val) =>
                setDraftCategory(val as "risk" | "execution" | "news" | "psychology")
              }
              options={CATEGORY_OPTIONS.map((c) => ({
                value: c.value,
                label: isId ? c.labelId : c.labelEn
              }))}
            />
          </div>
          <div className="flex-1">
            <Input
              value={draftText}
              maxLength={240}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={
                isId
                  ? "Contoh: Maksimal 2 eksekusi per hari & berhenti jika -2R..."
                  : "Example: Max 2 trades per day & stop trading at -2R..."
              }
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            disabled={saving || draftText.trim().length < 2 || rules.length >= 20}
            className="gap-1.5"
          >
            <Plus size={14} aria-hidden="true" />
            <span>{isId ? "Tambah" : "Add"}</span>
          </Button>
        </form>
      ) : null}
    </MagicCard>
  )
}
