import { X, BookOpen } from "@phosphor-icons/react"
import { WATCH_GLOSSARY } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"

export function GlossaryModal() {
  const { glossaryKey, closeGlossary, locale } = useTerminal()
  if (!glossaryKey) return null
  const entry = WATCH_GLOSSARY[glossaryKey]
  if (!entry) return null

  const isId = locale === "id"

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0, 0, 0, 0.55)" }}
      onClick={closeGlossary}
    >
      <div
        className="floating-layer w-full max-w-lg p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen size={18} style={{ color: "var(--accent-phi)" }} />
            <div>
              <div
                className="font-mono-num text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: "var(--accent-phi)" }}
              >
                {entry.domain} · {entry.stage}
              </div>
              <h3 className="text-base font-semibold">
                {isId ? entry.titleId : entry.titleEn}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={closeGlossary}
            className="rounded-[4px] p-1 hover:opacity-75"
            style={{ border: "1px solid var(--border-subtle)", color: "var(--ink-secondary)" }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm leading-relaxed">
          <div className="hairline-subtle p-3">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              {isId ? "Apa itu sebenarnya?" : "What is it?"}
            </div>
            <p>{isId ? entry.plainId : entry.plainEn}</p>
          </div>

          <div className="hairline-subtle p-3">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent-phi)" }}>
              ◇ {isId ? "Analogi sehari-hari" : "Everyday analogy"}
            </div>
            <p style={{ color: "var(--ink-secondary)" }}>
              {isId ? entry.analogyId : entry.analogyEn}
            </p>
          </div>

          <div className="hairline-subtle p-3">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--semantic-profit)" }}>
              ↗ {isId ? "Apa artinya buat posisi trading kamu?" : "Trading implication"}
            </div>
            <p>{isId ? entry.marketImpactId : entry.marketImpactEn}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
