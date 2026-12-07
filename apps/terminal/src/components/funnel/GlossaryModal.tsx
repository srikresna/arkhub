import { ArrowSquareOut, BookOpen, Info, X } from "@phosphor-icons/react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { WATCH_GLOSSARY } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { buildWikiUrl } from "@/lib/navigation"
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

export function GlossaryModal() {
  const { glossaryKey, closeGlossary, locale, uiMode } = useTerminal()
  const entry = glossaryKey ? (WATCH_GLOSSARY[glossaryKey] ?? null) : null
  const isId = locale === "id"
  const isBeginner = uiMode === "beginner"
  const isOpen = Boolean(glossaryKey)

  return (
    <Dialog
      open={isOpen}
      modal={true}
      onOpenChange={(open) => {
        if (!open) closeGlossary()
      }}
    >
      {glossaryKey && (
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay
            data-slot="glossary-overlay"
            className="fixed inset-0 z-[70] bg-black/60"
          />
          <DialogPrimitive.Content
            data-slot="glossary-content"
            onEscapeKeyDown={(e) => {
              e.stopPropagation()
              closeGlossary()
            }}
            onPointerDownOutside={(e) => {
              e.stopPropagation()
            }}
            className="fixed top-1/2 left-1/2 z-[70] max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[8px] border border-[var(--border-strong)] bg-card p-5 text-card-foreground shadow-[var(--shadow-float)] outline-none sm:w-full"
          >
            {entry ? (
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
                      {isBeginner
                        ? isId
                          ? "Penjelasan Ringkas"
                          : "Quick Explanation"
                        : isId
                          ? "Definisi Mekanis"
                          : "Mechanical Definition"}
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
                      ∑ {isId ? "Formula & Fondasi Riset" : "Formula & Research Foundation"}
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
                </div>
              </>
            ) : (
              <>
                <DialogHeader>
                  <div className="flex items-center gap-2">
                    <Info size={17} className="text-[var(--semantic-warn)]" />
                    <Badge variant="warn">
                      {isId ? "Entri Belum Tersedia" : "Entry Not Found"}
                    </Badge>
                  </div>
                  <DialogTitle className="mt-1 font-mono-num text-sm">
                    {glossaryKey}
                  </DialogTitle>
                  <DialogDescription>
                    {isId
                      ? "Kunci glosarium ini belum terdaftar di katalog lokal terminal."
                      : "This glossary key is not registered in the local terminal catalog yet."}
                  </DialogDescription>
                </DialogHeader>

                <div className="mt-3 space-y-3 text-xs leading-relaxed">
                  <div className="rounded-[4px] border border-border bg-secondary p-3 text-[var(--ink-secondary)]">
                    {isId
                      ? "Kamu dapat mencari istilah terkait melalui Command Palette (Ctrl/Cmd+K) atau membaca dokumentasi metodologi lengkap di Research Wiki."
                      : "You can search related terms via the Command Palette (Ctrl/Cmd+K) or read the full methodology documentation on the Research Wiki."}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <Button variant="outline" size="xs" asChild className="text-[var(--accent-phi)]">
                      <a
                        href={buildWikiUrl("/glossary/", locale)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {isId ? "Buka Indeks Glosarium Wiki" : "Open Wiki Glossary Index"}
                        <ArrowSquareOut size={12} />
                      </a>
                    </Button>
                    <Button variant="secondary" size="xs" onClick={closeGlossary}>
                      {isId ? "Tutup" : "Close"}
                    </Button>
                  </div>
                </div>
              </>
            )}

            <DialogPrimitive.Close
              type="button"
              aria-label="Close Glossary"
              onClick={(e) => {
                e.stopPropagation()
                closeGlossary()
              }}
              className="absolute top-3.5 right-3.5 inline-flex size-9 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary text-[var(--ink-secondary)] transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/70 sm:size-7"
            >
              <X size={14} />
            </DialogPrimitive.Close>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      )}
    </Dialog>
  )
}
