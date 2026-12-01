import { BookOpen } from "@phosphor-icons/react"
import { WATCH_GLOSSARY } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"

export function GlossaryModal() {
  const { glossaryKey, closeGlossary, locale } = useTerminal()
  const entry = glossaryKey ? WATCH_GLOSSARY[glossaryKey] : null
  const isId = locale === "id"

  return (
    <Dialog open={Boolean(entry)} onOpenChange={(open) => !open && closeGlossary()}>
      <DialogContent className="max-w-lg">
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
                  ? "Panduan konsep dasar dari nol untuk membaca metrik di ΦARK WATCH."
                  : "Plain-language guide to interpreting this metric in ΦARK WATCH."}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-3 space-y-2.5 text-xs leading-relaxed">
              <div className="rounded-[4px] border border-border bg-secondary p-3">
                <div className="font-mono-num mb-1 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                  {isId ? "Apa itu sebenarnya?" : "What is it?"}
                </div>
                <p className="text-foreground">{isId ? entry.plainId : entry.plainEn}</p>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-3">
                <div className="font-mono-num mb-1 text-[10px] font-semibold tracking-wider text-[var(--accent-phi)] uppercase">
                  ◇ {isId ? "Analogi sehari-hari" : "Everyday analogy"}
                </div>
                <p className="text-[var(--ink-secondary)]">
                  {isId ? entry.analogyId : entry.analogyEn}
                </p>
              </div>

              <div className="rounded-[4px] border border-border bg-secondary p-3">
                <div className="font-mono-num mb-1 text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
                  ↗ {isId ? "Apa artinya buat posisi trading kamu?" : "Trading implication"}
                </div>
                <p className="text-foreground">
                  {isId ? entry.marketImpactId : entry.marketImpactEn}
                </p>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
