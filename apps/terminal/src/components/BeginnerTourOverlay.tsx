import { useEffect, useState } from "react"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Compass,
  Path,
  ShieldWarning,
  Star,
  X
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface TourStep {
  readonly id: string
  readonly icon: typeof Compass
  readonly titleId: string
  readonly titleEn: string
  readonly subtitleId: string
  readonly subtitleEn: string
  readonly bodyId: string
  readonly bodyEn: string
  readonly tipId: string
  readonly tipEn: string
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "weather",
    icon: Compass,
    titleId: "1. Baca Cuaca Makro dalam 15 Detik",
    titleEn: "1. Read Macro Weather in 15 Seconds",
    subtitleId: "Regime Score (−2 s.d. +2) · Kuadran Dalio · 4 KPI Utama",
    subtitleEn: "Regime Score (−2 to +2) · Dalio Quadrant · 4 Core KPIs",
    bodyId:
      "Mulai setiap pagi dari bagian atas Overview. Regime Score positif berarti angin makro mendukung aset risiko; negatif berarti pasar sedang defensif. Empat kartu KPI (Real Yield TIPS, Dolar, Likuiditas Fed, HY OAS) memberi konteks cepat arah uang global.",
    bodyEn:
      "Start every morning at the top of Overview. A positive Regime Score signals macro tailwinds for risk assets; negative favors defensive positioning. The 4 KPI cards (TIPS Real Yield, Broad USD, Fed Net Liquidity, HY OAS) show global capital flow at a glance.",
    tipId: "Arahkan kursor ke istilah bergaris putus-putus (seperti TIPS atau OAS) untuk membaca arti singkatnya kapan saja.",
    tipEn: "Hover or tap dotted-underline terms (like TIPS or OAS) anytime for an instant plain-language definition."
  },
  {
    id: "domino",
    icon: Path,
    titleId: "2. Pahami Sebab-Akibat & Cerita Aset",
    titleEn: "2. Understand Cause-Effect & Asset Stories",
    subtitleId: "Peta Domino Makro · Cerita Harian XAUUSD / NQ1 / BTCUSD",
    subtitleEn: "Macro Domino Map · Daily Story for XAUUSD / NQ1 / BTCUSD",
    bodyId:
      "Lihat Peta Domino untuk melihat bagaimana kebijakan The Fed mengalir ke Real Yield, Dolar, hingga Emas, Indeks, dan Kripto. Klik panah di antara kotak untuk membaca mekanismenya dalam 2 kalimat sederhana, lalu cek Kartu Cerita Harian.",
    bodyEn:
      "Follow the live Domino Map to see how Fed policy transmits through Real Yields and USD into Gold, US Indices, and Crypto. Click any connecting arrow for a 2-sentence plain explanation, then read the Daily Asset Story Card.",
    tipId: "Mode Pemula menyembunyikan slider simulasi agar Anda fokus pada narasi utama yang paling penting.",
    tipEn: "Beginner Mode hides simulation sliders so you stay focused on the core narrative that moves prices."
  },
  {
    id: "alignment",
    icon: ShieldWarning,
    titleId: "3. Cocokkan Horizon 20D vs 1–5D & Cek Veto",
    titleEn: "3. Align 20D vs 1–5D Horizons & Respect Vetoes",
    subtitleId: "Matriks Keselarasan 14 Aset · Proteksi Risiko Kripto & Cash-Drain",
    subtitleEn: "14-Asset Alignment Matrix · Crypto Risk Guardrail & Cash-Drain",
    bodyId:
      "Cari status HIGH CONVICTION ALIGNED saat tren makro 20D searah dengan momentum 1–5D. Jika muncul peringatan Proteksi Risiko Kripto, EBP Tail Guard, atau Cash-Drain, prioritaskan proteksi modal dan hindari agresif melawan arah.",
    bodyEn:
      "Look for HIGH CONVICTION ALIGNED when the 20D macro backdrop agrees with 1–5D momentum. Whenever Crypto Risk Guardrail, EBP Tail Guard, or Cash-Drain triggers appear, prioritize capital protection and avoid fighting the veto.",
    tipId: "Semua Risk Veto tetap tampil menonjol baik di Mode Pemula maupun Mode Pro — tidak pernah disembunyikan.",
    tipEn: "All Risk Vetoes remain prominently visible in both Beginner and Pro modes — never hidden."
  },
  {
    id: "workflow",
    icon: Star,
    titleId: "4. Simpan Watchlist & Kirim 1-Klik ke ΦARK CRM",
    titleEn: "4. Pin Your Watchlist & 1-Click Sync to ΦARK CRM",
    subtitleId: "Watchlist Fokus Saya · Checklist 5 Langkah · Weekly Plan & Jurnal",
    subtitleEn: "My Focus Watchlist · 5-Step Checklist · Weekly Plan & Journal",
    bodyId:
      "Klik ikon bintang pada aset favorit Anda agar selalu muncul di strip Watchlist teratas & sidebar. Saat siap mengeksekusi swing trade di halaman Bedah 14 Aset, gunakan tombol 'Simpan ke Weekly Plan' atau 'Log Trade + Konteks Makro' untuk menyalin seluruh konteks otomatis ke ΦARK CRM.",
    bodyEn:
      "Star your favorite instruments to pin them to the top Watchlist strip and sidebar. When planning a swing setup on 14-Asset Deep Dive, click 'Save to Weekly Plan' or 'Log Trade + Macro Context' to pre-fill your thesis straight into ΦARK CRM.",
    tipId: "Siap naik level? Klik tombol 'Mode Pro' di bilah atas atau sidebar kapan saja untuk membuka 20 halaman penuh.",
    tipEn: "Ready for deeper quant tools? Switch to 'Pro Mode' in the top bar or sidebar anytime to unlock all 20 pages."
  }
]

export function BeginnerTourOverlay() {
  const { locale, uiMode, page, tourOpen, setTourOpen, tourDone, completeTour } = useTerminal()
  const isId = locale === "id"
  const [stepIdx, setStepIdx] = useState(0)
  const [autoPromptDismissed, setAutoPromptDismissed] = useState(false)

  useEffect(() => {
    if (tourOpen) {
      setStepIdx(0)
    }
  }, [tourOpen])

  const shouldShow =
    tourOpen || (page === "overview" && uiMode === "beginner" && !tourDone && !autoPromptDismissed)

  if (!shouldShow) return null

  const step = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0]
  const StepIcon = step.icon
  const isLast = stepIdx === TOUR_STEPS.length - 1

  const handleClose = () => {
    setAutoPromptDismissed(true)
    completeTour()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isId ? "Panduan Mulai dalam 60 Detik" : "Start in 60 Seconds Guide"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-[8px] border border-[var(--accent-phi)]/45 bg-card shadow-[var(--shadow-float)]">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-[var(--accent-phi-soft)]/35 px-4 py-3">
          <div className="flex items-center gap-2">
            <Badge variant="phi" className="text-[10px]">
              {isId ? "Mulai dalam 60 Detik" : "Start in 60 Seconds"}
            </Badge>
            <span className="font-mono-num text-[11px] text-[var(--ink-secondary)]">
              {stepIdx + 1} / {TOUR_STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={isId ? "Tutup panduan" : "Close guide"}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary text-[var(--ink-secondary)] hover:text-foreground"
          >
            <X size={14} />
          </button>
        </div>

        <div className="h-1 w-full bg-secondary">
          <div
            className="h-full bg-[var(--accent-phi)] transition-all duration-200"
            style={{ width: `${((stepIdx + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        <div className="space-y-3 p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-[6px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] text-[var(--accent-phi)]">
              <StepIcon size={20} weight="fill" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                {isId ? step.titleId : step.titleEn}
              </h2>
              <p className="font-mono-num mt-0.5 text-[11px] text-[var(--accent-phi)]">
                {isId ? step.subtitleId : step.subtitleEn}
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            {isId ? step.bodyId : step.bodyEn}
          </p>

          <div className="rounded-[5px] border border-border bg-secondary/50 px-3 py-2 text-[11px] text-foreground">
            <span className="font-mono-num mr-1.5 font-semibold text-[var(--semantic-profit)] uppercase">
              {isId ? "Tips:" : "Tip:"}
            </span>
            {isId ? step.tipId : step.tipEn}
          </div>

          <div className="flex items-center justify-center gap-1.5 pt-1">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Step ${idx + 1}`}
                className={cn(
                  "h-2 cursor-pointer rounded-full transition-all",
                  idx === stepIdx ? "w-6 bg-[var(--accent-phi)]" : "w-2 bg-border hover:bg-[var(--ink-muted)]"
                )}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border bg-secondary/25 px-4 py-3">
          <Button variant="ghost" size="xs" onClick={handleClose} className="text-[var(--ink-muted)]">
            {isId ? "Lewati" : "Skip"}
          </Button>
          <div className="flex items-center gap-1.5">
            {stepIdx > 0 && (
              <Button variant="outline" size="xs" onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
                <ArrowLeft size={12} />
                <span>{isId ? "Sebelumnya" : "Back"}</span>
              </Button>
            )}
            {isLast ? (
              <Button
                variant="phi"
                size="xs"
                onClick={() => {
                  setTourOpen(false)
                  handleClose()
                }}
              >
                <CheckCircle size={13} weight="fill" />
                <span>{isId ? "Mulai Eksplorasi" : "Start Exploring"}</span>
              </Button>
            ) : (
              <Button variant="phi" size="xs" onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}>
                <span>{isId ? "Lanjut" : "Next"}</span>
                <ArrowRight size={12} />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
