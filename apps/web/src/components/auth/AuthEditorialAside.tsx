import { Link } from "react-router-dom"
import { BrandMark } from "../BrandMark"

interface AuthEditorialAsideProps {
  readonly isId: boolean
  readonly homeAria: string
  readonly tagline: string
  readonly colophon: string
}

export function AuthEditorialAside({
  isId,
  homeAria,
  tagline,
  colophon
}: AuthEditorialAsideProps) {
  const editorialPoints = isId
    ? [
        { label: "Rencana", detail: "Peta bias bulanan, mingguan, dan harian terkunci sebelum Killzone dibuka." },
        { label: "Eksekusi", detail: "Buku eksekusi privat dengan konteks Time & Price, chart HTF/MTF/LTF, dan evaluasi mentor." },
        { label: "Ritme", detail: "Bedah chart live di Discord, Telegram, dan Google Meet dalam satu jadwal kolektif." }
      ]
    : [
        { label: "Plan", detail: "Monthly, weekly, and daily bias locked before the Killzone opens." },
        { label: "Execution", detail: "Private execution ledger with Time & Price context, HTF/MTF/LTF charts, and mentor review." },
        { label: "Rhythm", detail: "Live chart breakdowns across Discord, Telegram, and Google Meet on one collective schedule." }
      ]

  return (
    <section className="relative hidden min-w-0 flex-col justify-between overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 lg:col-span-5 lg:flex">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 22% 52%, color-mix(in srgb, var(--ink-primary) 5%, transparent), transparent 64%)"
          }}
        />
        <span
          data-auth-phi
          className="font-editorial absolute top-1/2 -left-24 -translate-y-1/2 text-[34rem] leading-none font-normal text-[var(--ink-primary)]/[0.06] dark:text-[var(--ink-primary)]/[0.08]"
        >
          Φ
        </span>
        <div
          data-auth-line-v
          className="absolute inset-y-0 left-10 w-px bg-[var(--border-subtle)]/60"
        />
        <div
          data-auth-line-h
          className="absolute inset-x-0 top-24 h-px bg-[var(--border-subtle)]/60"
        />
        <div
          data-auth-line-h
          className="absolute inset-x-0 bottom-24 h-px bg-[var(--border-subtle)]/60"
        />
      </div>

      <div className="relative z-10 flex items-center justify-between">
        <Link to="/" aria-label={homeAria}>
          <BrandMark variant="wordmark" className="h-6 w-auto" />
        </Link>
        <span className="font-mono-num text-[11px] tracking-[0.12em] text-[var(--ink-muted)] uppercase dark:text-[#b8b8c0]">
          FX · COMMODITIES · INDICES · CRYPTO
        </span>
      </div>

      <div className="relative z-10 my-auto max-w-sm pl-4">
        <p
          data-auth-left-item
          className="font-editorial text-5xl leading-[1.02] font-medium tracking-tight text-[var(--ink-primary)]"
        >
          ΦARK
        </p>
        <p
          data-auth-left-item
          className="mt-4 text-sm leading-relaxed text-[var(--ink-secondary)] dark:text-[#dcdbd6]"
        >
          {tagline}
        </p>

        <ul className="mt-8 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          {editorialPoints.map((item) => (
            <li
              key={item.label}
              data-auth-left-item
              className="grid grid-cols-12 gap-3 py-3.5 text-xs"
            >
              <h2 className="col-span-3 font-mono-num text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-primary)] uppercase dark:text-[#faf9f6]">
                {item.label}
                <span className="sr-only">: </span>
              </h2>
              <p className="col-span-9 leading-relaxed text-[var(--ink-secondary)] dark:text-[#dcdbd6]">
                {item.detail}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <p
        data-auth-left-item
        className="relative z-10 max-w-sm pl-4 text-xs leading-relaxed text-[var(--ink-muted)] dark:text-[#c4c4cc]"
      >
        {colophon}
      </p>
    </section>
  )
}
