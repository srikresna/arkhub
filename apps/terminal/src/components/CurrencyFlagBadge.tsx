import { cn } from "@/lib/utils"

export const SUPPORTED_FLAG_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "AUD",
  "CAD",
  "CHF",
  "NZD",
  "CNY"
] as const

export type FlagCurrencyCode = (typeof SUPPORTED_FLAG_CURRENCIES)[number]

const SUPPORTED_SET = new Set<string>(SUPPORTED_FLAG_CURRENCIES)

export const BANK_TO_CURRENCY: Readonly<Record<string, FlagCurrencyCode>> = {
  FED: "USD",
  ECB: "EUR",
  BOE: "GBP",
  BOJ: "JPY",
  RBA: "AUD",
  BOC: "CAD",
  SNB: "CHF",
  RBNZ: "NZD",
  PBOC: "CNY"
}

export const CURRENCY_TO_COUNTRY_CODES: Readonly<Record<FlagCurrencyCode, readonly string[]>> = {
  USD: ["US", "USA", "USD"],
  EUR: ["EU", "EUR", "EA", "EZ", "EMU", "DE", "FR", "IT", "ES"],
  GBP: ["GB", "UK", "GBR", "GBP"],
  JPY: ["JP", "JPN", "JPY"],
  AUD: ["AU", "AUS", "AUD"],
  CAD: ["CA", "CAN", "CAD"],
  CHF: ["CH", "CHE", "CHF"],
  NZD: ["NZ", "NZL", "NZD"],
  CNY: ["CN", "CHN", "CNY"]
}

export function isSupportedFlagCurrency(code: string | null | undefined): code is FlagCurrencyCode {
  if (!code) return false
  return SUPPORTED_SET.has(code.trim().toUpperCase())
}

export function splitFxCurrencies(symbol: string): [FlagCurrencyCode, FlagCurrencyCode] | null {
  const clean = symbol.trim().toUpperCase().replace(/[^A-Z]/g, "")
  if (clean === "DXY") return ["USD", "USD"]
  if (clean.length !== 6) return null
  const base = clean.slice(0, 3)
  const quote = clean.slice(3, 6)
  if (!isSupportedFlagCurrency(base) || !isSupportedFlagCurrency(quote)) return null
  return [base, quote]
}

const SIZE_PX: Readonly<Record<"xs" | "sm" | "md" | "lg", number>> = {
  xs: 14,
  sm: 18,
  md: 22,
  lg: 28
}

function renderFlagSvgInner(code: FlagCurrencyCode) {
  switch (code) {
    case "USD":
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#FFFFFF" />
          <rect y="0" width="24" height="2" fill="#B22234" />
          <rect y="4" width="24" height="2" fill="#B22234" />
          <rect y="8" width="24" height="2" fill="#B22234" />
          <rect y="12" width="24" height="2" fill="#B22234" />
          <rect y="16" width="24" height="2" fill="#B22234" />
          <rect y="20" width="24" height="2" fill="#B22234" />
          <rect width="12" height="12" fill="#3C3B6E" />
          <circle cx="3" cy="3" r="0.85" fill="#FFFFFF" />
          <circle cx="6" cy="3" r="0.85" fill="#FFFFFF" />
          <circle cx="9" cy="3" r="0.85" fill="#FFFFFF" />
          <circle cx="4.5" cy="6" r="0.85" fill="#FFFFFF" />
          <circle cx="7.5" cy="6" r="0.85" fill="#FFFFFF" />
          <circle cx="10.5" cy="6" r="0.85" fill="#FFFFFF" />
          <circle cx="3" cy="9" r="0.85" fill="#FFFFFF" />
          <circle cx="6" cy="9" r="0.85" fill="#FFFFFF" />
          <circle cx="9" cy="9" r="0.85" fill="#FFFFFF" />
        </svg>
      )
    case "EUR": {
      const stars = Array.from({ length: 12 }, (_, idx) => {
        const angle = (idx * Math.PI * 2) / 12 - Math.PI / 2
        return {
          cx: 12 + Math.cos(angle) * 7.2,
          cy: 12 + Math.sin(angle) * 7.2
        }
      })
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#003399" />
          {stars.map((s, i) => (
            <circle key={i} cx={s.cx} cy={s.cy} r="1.05" fill="#FFCC00" />
          ))}
        </svg>
      )
    }
    case "GBP":
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#012169" />
          <path d="M0 0 L24 24 M24 0 L0 24" stroke="#FFFFFF" strokeWidth="4.4" />
          <path d="M0 0 L24 24 M24 0 L0 24" stroke="#C8102E" strokeWidth="1.9" />
          <path d="M12 0 V24 M0 12 H24" stroke="#FFFFFF" strokeWidth="6.4" />
          <path d="M12 0 V24 M0 12 H24" stroke="#C8102E" strokeWidth="3.6" />
        </svg>
      )
    case "JPY":
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#FFFFFF" />
          <circle cx="12" cy="12" r="5.6" fill="#BC002D" />
        </svg>
      )
    case "AUD":
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#00008B" />
          <path d="M0 0 L12 12 M12 0 L0 12" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M0 0 L12 12 M12 0 L0 12" stroke="#C8102E" strokeWidth="0.9" />
          <path d="M6 0 V12 M0 6 H12" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M6 0 V12 M0 6 H12" stroke="#C8102E" strokeWidth="1.7" />
          <circle cx="6.2" cy="17.5" r="2.1" fill="#FFFFFF" />
          <circle cx="18" cy="6.2" r="1.1" fill="#FFFFFF" />
          <circle cx="15.3" cy="11.2" r="1.05" fill="#FFFFFF" />
          <circle cx="20.4" cy="11.5" r="1.05" fill="#FFFFFF" />
          <circle cx="18" cy="17.8" r="1.2" fill="#FFFFFF" />
          <circle cx="19.2" cy="14.5" r="0.65" fill="#FFFFFF" />
        </svg>
      )
    case "CAD":
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#FFFFFF" />
          <rect x="0" width="6.2" height="24" fill="#D80621" />
          <rect x="17.8" width="6.2" height="24" fill="#D80621" />
          <path
            d="M12 5.4 L13.1 8.5 L15.5 7.7 L14.5 10.6 L16.5 11.4 L14.7 13.1 L15.2 14.8 L12.5 14.3 L12.5 18.4 L11.5 18.4 L11.5 14.3 L8.8 14.8 L9.3 13.1 L7.5 11.4 L9.5 10.6 L8.5 7.7 L10.9 8.5 Z"
            fill="#D80621"
          />
        </svg>
      )
    case "CHF":
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#D52B1E" />
          <rect x="10" y="5.5" width="4" height="13" fill="#FFFFFF" />
          <rect x="5.5" y="10" width="13" height="4" fill="#FFFFFF" />
        </svg>
      )
    case "NZD":
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#00247D" />
          <path d="M0 0 L12 12 M12 0 L0 12" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M0 0 L12 12 M12 0 L0 12" stroke="#CC142B" strokeWidth="0.9" />
          <path d="M6 0 V12 M0 6 H12" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M6 0 V12 M0 6 H12" stroke="#CC142B" strokeWidth="1.7" />
          <circle cx="18" cy="6.2" r="1.45" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.55" />
          <circle cx="15.1" cy="11.4" r="1.35" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.55" />
          <circle cx="20.6" cy="11.2" r="1.3" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.55" />
          <circle cx="18" cy="17.8" r="1.6" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.55" />
        </svg>
      )
    case "CNY":
      return (
        <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
          <rect width="24" height="24" fill="#DE2910" />
          <polygon
            points="7.2,5.6 8.1,8.3 10.9,8.3 8.6,9.9 9.5,12.6 7.2,11 4.9,12.6 5.8,9.9 3.5,8.3 6.3,8.3"
            fill="#FFDE00"
          />
          <circle cx="13.2" cy="5.2" r="1.0" fill="#FFDE00" />
          <circle cx="15.3" cy="7.5" r="1.0" fill="#FFDE00" />
          <circle cx="15.1" cy="10.6" r="1.0" fill="#FFDE00" />
          <circle cx="13.1" cy="12.8" r="1.0" fill="#FFDE00" />
        </svg>
      )
  }
}

export interface CurrencyFlagBadgeProps {
  readonly currency: string
  readonly size?: "xs" | "sm" | "md" | "lg"
  readonly className?: string
  readonly title?: string
}

export function CurrencyFlagBadge({
  currency,
  size = "sm",
  className,
  title
}: CurrencyFlagBadgeProps) {
  const upper = currency.trim().toUpperCase()
  const resolved = isSupportedFlagCurrency(upper)
    ? upper
    : (BANK_TO_CURRENCY[upper] ?? null)
  const px = SIZE_PX[size]

  if (!resolved) {
    return (
      <span
        style={{ width: px, height: px }}
        title={title ?? upper}
        className={cn(
          "font-mono-num inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-[8px] font-semibold text-[var(--ink-secondary)]",
          className
        )}
      >
        {upper.slice(0, 2)}
      </span>
    )
  }

  return (
    <span
      role="img"
      aria-label={`${resolved} flag`}
      title={title ?? resolved}
      style={{ width: px, height: px }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ring-black/15 dark:ring-white/15",
        className
      )}
    >
      {renderFlagSvgInner(resolved)}
    </span>
  )
}

export interface CurrencyPairFlagProps {
  readonly symbol: string
  readonly size?: "xs" | "sm" | "md" | "lg"
  readonly className?: string
}

export function CurrencyPairFlag({ symbol, size = "sm", className }: CurrencyPairFlagProps) {
  const upper = symbol.trim().toUpperCase()
  if (upper === "DXY") {
    return (
      <span className={cn("inline-flex shrink-0 items-center", className)}>
        <CurrencyFlagBadge currency="USD" size={size} title="DXY (USD)" />
      </span>
    )
  }
  const split = splitFxCurrencies(upper)
  if (!split) return null
  const [base, quote] = split
  return (
    <span
      className={cn("inline-flex shrink-0 items-center", className)}
      title={`${base}/${quote}`}
    >
      <CurrencyFlagBadge currency={base} size={size} />
      <CurrencyFlagBadge
        currency={quote}
        size={size}
        className="-ml-1.5 ring-2 ring-card"
      />
    </span>
  )
}
