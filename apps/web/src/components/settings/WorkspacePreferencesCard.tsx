import { SpeakerHigh } from "@phosphor-icons/react"
import type { Locale, ThemeMode } from "@phark/shared"
import { MagicCard } from "../magic/MagicPrimitives"
import { Button, SegmentedTabs, Switch } from "../ui/Primitives"
import { playSound, setSoundEnabled } from "../../lib/soundEffects"

interface WorkspacePreferencesCardProps {
  readonly isId: boolean
  readonly title: string
  readonly languageLabel: string
  readonly themeLabel: string
  readonly locale: Locale
  readonly onChangeLocale: (next: Locale) => void
  readonly theme: ThemeMode
  readonly onChangeTheme: (next: ThemeMode) => void
  readonly soundEnabled: boolean
}

export function WorkspacePreferencesCard({
  isId,
  title,
  languageLabel,
  themeLabel,
  locale,
  onChangeLocale,
  theme,
  onChangeTheme,
  soundEnabled
}: WorkspacePreferencesCardProps) {
  return (
    <MagicCard className="space-y-4 p-6">
      <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
        {title}
      </h2>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="text-sm text-[var(--ink-primary)]">{languageLabel}</span>
        <SegmentedTabs
          layoutId="settings-lang-tab"
          value={locale}
          onChange={onChangeLocale}
          options={[
            { value: "id", label: "Bahasa Indonesia" },
            { value: "en", label: "English" }
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
        <span className="text-sm text-[var(--ink-primary)]">{themeLabel}</span>
        <SegmentedTabs
          layoutId="settings-theme-tab"
          value={theme}
          onChange={onChangeTheme}
          options={[
            { value: "light", label: "Swiss Light" },
            { value: "dark", label: "Obsidian Dark" }
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
        <div>
          <p className="text-sm text-[var(--ink-primary)]">
            {isId ? "Efek Suara Interaktif" : "Interactive Sound Effects"}
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            {isId
              ? "Chime halus saat buka medali, naik Rank Φ, simpan jurnal, dan navigasi tab."
              : "Subtle chimes for badge unlocks, Rank Φ promotions, saved actions, and tab switches."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => playSound("badge_unlock", true)}
            className="gap-1.5"
          >
            <SpeakerHigh size={14} aria-hidden="true" />
            <span>{isId ? "Tes Suara" : "Preview"}</span>
          </Button>
          <Switch
            inline
            checked={soundEnabled}
            onChange={(next) => {
              setSoundEnabled(next)
              if (next) playSound("success", true)
            }}
            label={soundEnabled ? (isId ? "Aktif" : "On") : isId ? "Senyap" : "Muted"}
          />
        </div>
      </div>
    </MagicCard>
  )
}
