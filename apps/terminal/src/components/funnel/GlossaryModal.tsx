import { useEffect } from "react"
import { ArrowSquareOut, BookOpen } from "@phosphor-icons/react"
import { WATCH_GLOSSARY } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { buildWikiUrl } from "@/lib/navigation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export function GlossaryModal() {
  const { glossaryKey, closeGlossary, locale } = useTerminal()
  const entry = glossaryKey ? WATCH_GLOSSARY[glossaryKey] : null
  const isId = locale === "id"

  useEffect(() => {
    if (glossaryKey && !entry) {
      closeGlossary()
    }
  }, [glossaryKey, entry, closeGlossary])

  return (
    <Dialog open={Boolean(entry)} onOpenChange={(open) => !open && closeGlossary()}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        {entry && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2">
                <BookOpen size={17} className="text-[var(--accent-phi)]" />
                <Badge variant="phi">
                  {entry.domain} · {entry.stage}
                </Badge>
              </div>
              <DialogTitle className="mt-1">
                {isId ? entry.titleId : entry.titleEn}
              </DialogTitle>
              <DialogDescription>
                {isId
                  ? "Definisi mekanis, formula eksak, dan fondasi riset institusional."
                  : "Mechanical definition, exact formula, and institutional research foundation."}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-3 space-y-2.5 text-xs leading-relaxed">
              <div className="rounded-[4px] border border-border bg-secondary p-3">
                <div className="font-mono-num mb-1 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Definisi Mekanis" : "Mechanical Definition"}
                </div>
                <p className="text-foreground">{isId ? entry.plainId : entry.plainEn}</p>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-3">
                <div className="font-mono-num mb-1 text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
                  ↗ {isId ? "Implikasi Posisi Trading" : "Trading Implication"}
                </div>
                <p className="text-foreground">
                  {isId ? entry.marketImpactId : entry.marketImpactEn}
                </p>
              </div>

              <div className="space-y-2 rounded-[4px] border border-[var(--accent-phi)]/35 bg-secondary p-3">
                <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  ∑ {isId ? "Formula & Fondasi Riset (Kenapa Dihitung Demikian)" : "Formula & Research Foundation"}
                </div>
                {entry.formula && (
                  <div className="font-mono-num rounded-[3px] border border-border bg-background/70 px-2.5 py-1.5 text-[11px] text-foreground">
                    {entry.formula}
                  </div>
                )}
                <p className="text-[var(--ink-secondary)]">
                  {isId ? entry.foundationId : entry.foundationEn}
                </p>
                {entry.references && entry.references.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {entry.references.map((ref) => (
                      <Badge key={ref} variant="outline" className="text-left text-[10px] font-normal whitespace-normal">
                        {ref}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {glossaryKey && (
                <div className="flex justify-end pt-1">
                  <Button variant="outline" size="xs" asChild className="text-[var(--accent-phi)]">
                    <a
                      href={buildWikiUrl(`/glossary/${glossaryKey}/`, locale)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {isId
                        ? "Buka penjelasan lengkap di research.srikresna.tech"
                        : "Read full entry on research.srikresna.tech"}
                      <ArrowSquareOut size={12} />
                    </a>
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
