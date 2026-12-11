import { Link } from "react-router-dom"
import { Compass } from "@phosphor-icons/react"
import type { FavoriteSession, TradingStyle } from "@phark/shared"
import { MagicCard, ShimmerButton } from "../magic/MagicPrimitives"
import { Field, Input, Select, Switch } from "../ui/Primitives"

interface TraderIdentityCardProps {
  readonly isId: boolean
  readonly publicProfileUrl: string | null
  readonly publicProfileOptIn: boolean
  readonly publicHandle: string
  readonly handleError: string | null
  readonly tradingStyle: TradingStyle | ""
  readonly primarySymbolsRaw: string
  readonly favoriteSession: FavoriteSession | ""
  readonly timezone: string
  readonly timezoneOptions: readonly { readonly value: string; readonly label: string }[]
  readonly saving: boolean
  readonly loadingLabel: string
  readonly onChangePublicProfileOptIn: (val: boolean) => void
  readonly onChangePublicHandle: (val: string) => void
  readonly onChangeTradingStyle: (val: TradingStyle | "") => void
  readonly onChangePrimarySymbolsRaw: (val: string) => void
  readonly onChangeFavoriteSession: (val: FavoriteSession | "") => void
  readonly onChangeTimezone: (val: string) => void
  readonly onSubmit: () => void
}

export function TraderIdentityCard({
  isId,
  publicProfileUrl,
  publicProfileOptIn,
  publicHandle,
  handleError,
  tradingStyle,
  primarySymbolsRaw,
  favoriteSession,
  timezone,
  timezoneOptions,
  saving,
  loadingLabel,
  onChangePublicProfileOptIn,
  onChangePublicHandle,
  onChangeTradingStyle,
  onChangePrimarySymbolsRaw,
  onChangeFavoriteSession,
  onChangeTimezone,
  onSubmit
}: TraderIdentityCardProps) {
  return (
    <MagicCard className="space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass size={16} className="text-[var(--accent-phi)]" aria-hidden="true" />
          <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            {isId ? "Identitas Trader & Profil Publik" : "Trader Identity & Public Profile"}
          </h2>
        </div>
        {publicProfileUrl ? (
          <Link
            to={publicProfileUrl}
            target="_blank"
            rel="noreferrer"
            className="font-mono-num text-xs text-[var(--accent-phi)] hover:underline"
          >
            {publicProfileUrl}
          </Link>
        ) : null}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (handleError) return
          onSubmit()
        }}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-[var(--ink-primary)]">
              {isId ? "Aktifkan Halaman Profil Publik (/p/@handle)" : "Enable Public Profile Page (/p/@handle)"}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {isId
                ? "Dapat diakses tanpa login lengkap dengan OG preview card, Rank Φ, dan Public Dossiers."
                : "Accessible without login with OG preview card, Φ Rank, and Public Dossiers."}
            </p>
          </div>
          <Switch
            inline
            checked={publicProfileOptIn}
            onChange={onChangePublicProfileOptIn}
            label={isId ? "Publik" : "Public"}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Custom @handle"
            htmlFor="settings-handle"
            hint={
              handleError
                ? undefined
                : isId
                  ? "Huruf kecil, angka, _ atau - (3-24 karakter)."
                  : "Lowercase letters, numbers, _ or - (3-24 chars)."
            }
          >
            <Input
              id="settings-handle"
              prefix="@"
              maxLength={24}
              value={publicHandle}
              onChange={(e) =>
                onChangePublicHandle(
                  e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24)
                )
              }
              placeholder="srikresna"
              className="font-mono-num"
            />
            {handleError ? (
              <p role="alert" className="mt-1 text-[11px] text-[var(--semantic-loss)]">
                {handleError}
              </p>
            ) : null}
          </Field>

          <Field label={isId ? "Gaya Trading" : "Trading Style"}>
            <Select
              value={tradingStyle}
              onChange={(val) => onChangeTradingStyle(val as TradingStyle | "")}
              options={[
                { value: "", label: isId ? "Belum ditentukan" : "Not specified" },
                { value: "scalper", label: "Scalper" },
                { value: "intraday", label: "Intraday" },
                { value: "swing", label: "Swing" },
                { value: "position", label: "Position" }
              ]}
            />
          </Field>

          <Field
            label={isId ? "Instrumen Utama" : "Primary Symbols"}
            htmlFor="settings-symbols"
            hint={
              isId
                ? "Pisahkan dengan koma (mis. NQ1!, ES1!, XAUUSD)."
                : "Comma-separated (e.g. NQ1!, ES1!, XAUUSD)."
            }
          >
            <Input
              id="settings-symbols"
              value={primarySymbolsRaw}
              onChange={(e) => onChangePrimarySymbolsRaw(e.target.value)}
              placeholder="NQ1!, ES1!, XAUUSD"
              className="font-mono-num uppercase"
            />
          </Field>

          <Field label={isId ? "Sesi Favorit" : "Favorite Session"}>
            <Select
              value={favoriteSession}
              onChange={(val) => onChangeFavoriteSession(val as FavoriteSession | "")}
              options={[
                { value: "", label: isId ? "Belum ditentukan" : "Not specified" },
                { value: "asia", label: isId ? "Sesi Asia" : "Asia Session" },
                { value: "london", label: isId ? "Sesi London" : "London Session" },
                { value: "ny_am", label: "NY AM Killzone" },
                { value: "ny_pm", label: "NY PM Session" }
              ]}
            />
          </Field>

          <Field label="Timezone">
            <Select
              value={timezone}
              onChange={onChangeTimezone}
              options={[...timezoneOptions]}
            />
          </Field>
        </div>

        <div className="flex justify-end">
          <ShimmerButton type="submit" disabled={saving || Boolean(handleError)}>
            {saving
              ? loadingLabel
              : isId
                ? "Simpan Identitas Trader"
                : "Save Trader Identity"}
          </ShimmerButton>
        </div>
      </form>
    </MagicCard>
  )
}
