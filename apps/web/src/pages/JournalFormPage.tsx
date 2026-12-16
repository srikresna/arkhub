import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent
} from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, TrendDown, TrendUp } from "@phosphor-icons/react"
import type { AssetClass, ChartPhase, TradeChartInput } from "@phark/shared"
import { api, ApiError } from "../lib/api"
import { useApp } from "../lib/context"
import { BlurFade, MagicPageHeader, ShimmerButton } from "../components/magic/MagicPrimitives"
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  Field,
  Input,
  SkeletonRows
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"
import { cn } from "../lib/cn"
import {
  JournalExecutionFields,
  JournalSetupTagsField
} from "../components/journal/JournalExecutionFields"
import { JournalDailyPlanSection } from "../components/journal/JournalDailyPlanSection"
import { JournalPlaybookSection } from "../components/journal/JournalPlaybookSection"
import { JournalThesisSection } from "../components/journal/JournalThesisSection"
import {
  JOURNAL_TIER_CONFIG,
  JournalChartsSection
} from "../components/journal/JournalChartsSection"
import {
  SYMBOL_PRESETS,
  buildJournalTradePayload,
  createInitialJournalFormDraft,
  formatJournalPayloadError,
  hydrateJournalFormFromTrade,
  mergeSetupTags,
  moveChartWithinTierList,
  removeSetupTag,
  type JournalFormDraft
} from "./journalFormState"

export function JournalFormPage() {
  const { id } = useParams<{ id?: string }>()
  const [searchParams] = useSearchParams()
  const isEdit = Boolean(id)
  const { t, locale } = useApp()
  const { notify } = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const existingQuery = useQuery({
    queryKey: ["journal", "detail", id],
    queryFn: () => api.journal.get(id!),
    enabled: isEdit
  })

  const hydratedIdRef = useRef<string | null>(isEdit ? null : "__new__")
  const [draft, setDraft] = useState<JournalFormDraft>(() =>
    isEdit
      ? createInitialJournalFormDraft()
      : createInitialJournalFormDraft({
          symbol: searchParams.get("symbol"),
          planId: searchParams.get("planId"),
          playbookId: searchParams.get("playbookId")
        })
  )
  const [tagInput, setTagInput] = useState("")
  const [planAutoLinkDismissed, setPlanAutoLinkDismissed] = useState(false)
  const [activePasteTier, setActivePasteTier] = useState<ChartPhase>("htf")
  const [draggingTier, setDraggingTier] = useState<ChartPhase | null>(null)
  const [uploadingTier, setUploadingTier] = useState<ChartPhase | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const patchDraft = (patch: Partial<JournalFormDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  const activeDailyQuery = useQuery({
    queryKey: ["plans", "active-daily", draft.symbol.trim().toUpperCase()],
    queryFn: () => api.plans.activeDaily(draft.symbol.trim() || undefined)
  })

  const playbooksQuery = useQuery({
    queryKey: ["playbooks"],
    queryFn: () => api.playbooks.list(),
    staleTime: 60_000
  })

  const myProfileQuery = useQuery({
    queryKey: ["gamification", "profile", "me"],
    queryFn: () => api.gamification.profile("me"),
    staleTime: 60_000
  })

  const activePlanMatch = activeDailyQuery.data?.matched ?? null
  const recentDailyPlans = activeDailyQuery.data?.recentDailyPlans ?? []

  useEffect(() => {
    if (isEdit || planAutoLinkDismissed) return
    if (
      !draft.dailyPlanId &&
      activePlanMatch &&
      draft.symbol.trim() &&
      activePlanMatch.symbol.toUpperCase() === draft.symbol.trim().toUpperCase()
    ) {
      setDraft((prev) => ({
        ...prev,
        dailyPlanId: activePlanMatch.id,
        planAdherence: activePlanMatch.version > 1 ? "revised_plan" : "aligned"
      }))
    }
  }, [isEdit, planAutoLinkDismissed, draft.dailyPlanId, activePlanMatch, draft.symbol])

  useEffect(() => {
    const targetKey = id ?? "__new__"
    if (hydratedIdRef.current === targetKey) return
    if (!id) {
      hydratedIdRef.current = "__new__"
      setDraft(
        createInitialJournalFormDraft({
          symbol: searchParams.get("symbol"),
          planId: searchParams.get("planId"),
          playbookId: searchParams.get("playbookId")
        })
      )
      setTagInput("")
      setPlanAutoLinkDismissed(false)
      setError(null)
      return
    }
    hydratedIdRef.current = null
    setError(null)
  }, [id, searchParams])

  useEffect(() => {
    if (!isEdit || !id || !existingQuery.data) return
    if (existingQuery.data.trade.id !== id) return
    if (hydratedIdRef.current === id) return
    setDraft(hydrateJournalFormFromTrade(existingQuery.data.trade, existingQuery.data.charts))
    setTagInput("")
    hydratedIdRef.current = id
  }, [isEdit, id, existingQuery.data])

  const commitTagInput = () => {
    if (!tagInput.trim()) return
    setDraft((prev) => ({ ...prev, setupTags: mergeSetupTags(prev.setupTags, tagInput) }))
    setTagInput("")
  }

  const handleFilesForTier = async (tier: ChartPhase, fileList: FileList | File[]) => {
    const rawFiles = Array.from(fileList)
    if (rawFiles.length === 0) return
    const files = rawFiles.filter((f) => f.type.startsWith("image/"))
    if (files.length === 0) {
      notify(
        locale === "id"
          ? "Hanya file gambar (PNG, JPG, WebP) yang didukung untuk chart."
          : "Only image files (PNG, JPG, WebP) are supported for charts.",
        "error"
      )
      return
    }
    setUploadingTier(tier)
    setActivePasteTier(tier)
    setError(null)
    try {
      const res = await api.media.uploadCharts(files)
      const tierMeta = JOURNAL_TIER_CONFIG.find((cfg) => cfg.tier === tier) ?? JOURNAL_TIER_CONFIG[0]!
      setDraft((prev) => {
        const appended: TradeChartInput[] = res.charts.map((item, idx) => ({
          timeframe: tierMeta.defaultTf,
          phase: tier,
          imageUrl: item.imageUrl,
          thumbUrl: item.thumbUrl,
          width: item.width,
          height: item.height,
          sizeBytes: item.sizeBytes,
          caption: "",
          sortOrder: prev.charts.length + idx
        }))
        return { ...prev, charts: [...prev.charts, ...appended] }
      })
      notify(
        locale === "id"
          ? `${res.charts.length} chart ${tier.toUpperCase()} dioptimasi ke WebP.`
          : `${res.charts.length} ${tier.toUpperCase()} chart(s) optimized to WebP.`,
        "success"
      )
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to optimize chart image."
      setError(msg)
      notify(msg, "error")
    } finally {
      setUploadingTier(null)
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLFormElement>) => {
    const files: File[] = []
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile()
        if (f) files.push(f)
      }
    }
    if (files.length > 0) {
      e.preventDefault()
      handleFilesForTier(activePasteTier, files)
    }
  }

  const submitTrade = async (submitForReview: boolean) => {
    const built = buildJournalTradePayload(draft, {
      submitForReview,
      pendingTagInput: tagInput,
      hadClosedAt: isEdit && Boolean(existingQuery.data?.trade.closedAt)
    })
    if (!built.ok) {
      setError(formatJournalPayloadError(built.errorKey, locale))
      return
    }

    if (tagInput.trim()) {
      setDraft((prev) => ({ ...prev, setupTags: built.payload.setupTags ?? [] }))
      setTagInput("")
    }

    setSaving(true)
    setError(null)
    try {
      const saved = isEdit
        ? await api.journal.update(id!, built.payload)
        : await api.journal.create(built.payload)

      await queryClient.invalidateQueries({ queryKey: ["journal"] })
      await queryClient.invalidateQueries({ queryKey: ["gamification"] })
      await queryClient.invalidateQueries({ queryKey: ["notifications"] })
      await queryClient.invalidateQueries({ queryKey: ["plans"] })
      await queryClient.invalidateQueries({ queryKey: ["playbooks"] })
      await queryClient.invalidateQueries({ queryKey: ["reviews-ritual"] })
      notify(
        isEdit
          ? locale === "id"
            ? "Perubahan jurnal tersimpan."
            : "Trade changes saved."
          : submitForReview
            ? locale === "id"
              ? "Jurnal disimpan & masuk antrean review mentor."
              : "Trade saved and submitted for mentor review."
            : locale === "id"
              ? "Jurnal trading tersimpan."
              : "Trade journal saved.",
        "success"
      )
      navigate(`/app/journal/${saved.trade.id}`)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t.common.errorGeneric
      setError(msg)
      notify(msg, "error")
    } finally {
      setSaving(false)
    }
  }

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault()
    submitTrade(false)
  }

  if (isEdit && existingQuery.isLoading) {
    return <SkeletonRows rows={5} label={t.common.loading} />
  }

  if (isEdit && existingQuery.isError) {
    return (
      <ErrorState
        message={t.common.errorGeneric}
        onRetry={() => existingQuery.refetch()}
        retryLabel={t.common.retry}
      />
    )
  }

  const assetOptions: { value: AssetClass; label: string }[] = [
    { value: "forex", label: t.journal.forexAsset },
    { value: "commodities", label: t.journal.commoditiesAsset },
    { value: "indices", label: t.journal.indicesAsset },
    { value: "crypto", label: t.journal.cryptoAsset }
  ]

  const parsedRPreview =
    draft.rMultiple.trim() !== "" && !Number.isNaN(Number(draft.rMultiple))
      ? Number(draft.rMultiple)
      : null

  return (
    <BlurFade className="mx-auto max-w-4xl space-y-6 pb-10">
      <MagicPageHeader
        eyebrow="ΦARK · EXECUTION ENTRY"
        title={
          isEdit
            ? locale === "id"
              ? `Ubah Jurnal ${draft.symbol}`
              : `Edit Trade ${draft.symbol}`
            : t.desk.logNewTrade
        }
        description={
          locale === "id"
            ? "Rekam hasil eksekusi, kepatuhan Daily Plan, tesis setup, dan jejak chart top-down."
            : "Log execution metrics, Daily Plan adherence, setup thesis, and top-down charts."
        }
        actions={
          <Link
            to={isEdit ? `/app/journal/${id}` : "/app/journal"}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>{t.common.back}</span>
          </Link>
        }
      />

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--semantic-loss)]/50 bg-[var(--semantic-loss-soft)] px-4 py-3 text-sm text-[var(--semantic-loss)]"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={handleFormSubmit} onPaste={handlePaste} className="space-y-6">
        <Card magic>
          <CardHeader
            eyebrow="01 · ASSET & OUTCOME"
            title={locale === "id" ? "Instrumen Futures & Hasil Trade" : "Futures Instrument & Outcome"}
            description={
              locale === "id"
                ? "Instrumen futures, arah posisi, realisasi R, tag setup, dan struktur risiko."
                : "Futures instrument, direction, realized R, setup tags, and position risk."
            }
          />

          <div className="mt-5 space-y-5">
            <Field label={locale === "id" ? "Kelas Aset" : "Asset Class"} meta="Futures">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {assetOptions.map((opt) => {
                  const selected = draft.assetClass === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => patchDraft({ assetClass: opt.value })}
                      className={cn(
                        "flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition-all",
                        selected
                          ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                      )}
                    >
                      <span className="text-sm font-semibold">{opt.label}</span>
                      <span
                        className={cn(
                          "font-mono-num mt-0.5 text-[10px] tracking-wider uppercase",
                          selected ? "text-[var(--bg-canvas)]/75" : "text-[var(--ink-muted)]"
                        )}
                      >
                        {t.journal.futuresTag}
                      </span>
                    </button>
                  )
                })}
              </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label={locale === "id" ? "Simbol" : "Symbol"} htmlFor="trade-symbol" required>
                <Input
                  id="trade-symbol"
                  required
                  placeholder={SYMBOL_PRESETS[draft.assetClass][0]}
                  value={draft.symbol}
                  onChange={(e) => {
                    patchDraft({ symbol: e.target.value })
                    setPlanAutoLinkDismissed(false)
                  }}
                  className="font-mono-num uppercase"
                />
              </Field>

              <Field label={locale === "id" ? "Arah (Direction)" : "Direction"} required>
                <div className="grid grid-cols-2 gap-2">
                  {(["long", "short"] as const).map((side) => {
                    const active = draft.direction === side
                    const Icon = side === "long" ? TrendUp : TrendDown
                    return (
                      <button
                        key={side}
                        type="button"
                        onClick={() => patchDraft({ direction: side })}
                        className={cn(
                          "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold uppercase transition-all",
                          active
                            ? side === "long"
                              ? "border-[var(--semantic-profit)] bg-[var(--semantic-profit-soft)] text-[var(--semantic-profit)]"
                              : "border-[var(--semantic-loss)] bg-[var(--semantic-loss-soft)] text-[var(--semantic-loss)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                        )}
                      >
                        <Icon size={14} aria-hidden="true" />
                        <span>{side}</span>
                      </button>
                    )
                  })}
                </div>
              </Field>

              <Field
                label="R-Multiple (RR)"
                htmlFor="trade-rr"
                meta={
                  parsedRPreview !== null
                    ? `${parsedRPreview > 0 ? "+" : ""}${parsedRPreview.toFixed(2)}R`
                    : undefined
                }
              >
                <Input
                  id="trade-rr"
                  type="number"
                  step="any"
                  placeholder="2.50"
                  suffix="R"
                  value={draft.rMultiple}
                  onChange={(e) => patchDraft({ rMultiple: e.target.value })}
                  className="font-mono-num"
                />
              </Field>

              <Field label="Net P&L" htmlFor="trade-pnl">
                <Input
                  id="trade-pnl"
                  type="number"
                  step="any"
                  placeholder="480.00"
                  prefix="$"
                  value={draft.netPnl}
                  onChange={(e) => patchDraft({ netPnl: e.target.value })}
                  className="font-mono-num"
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono-num mr-1 text-[11px] text-[var(--ink-muted)]">
                {locale === "id" ? "Cepat:" : "Quick:"}
              </span>
              {SYMBOL_PRESETS[draft.assetClass].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    patchDraft({ symbol: preset })
                    setPlanAutoLinkDismissed(false)
                  }}
                  className={cn(
                    "font-mono-num rounded-md border px-2 py-0.5 text-[11px] transition-colors",
                    draft.symbol.toUpperCase() === preset
                      ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>

            <JournalSetupTagsField
              locale={locale}
              tags={draft.setupTags}
              inputValue={tagInput}
              onInputChange={setTagInput}
              onCommit={commitTagInput}
              onRemove={(tag) =>
                setDraft((prev) => ({
                  ...prev,
                  setupTags: removeSetupTag(prev.setupTags, tag)
                }))
              }
            />

            <JournalExecutionFields
              locale={locale}
              value={draft.execution}
              onChange={(patch) =>
                setDraft((prev) => ({ ...prev, execution: { ...prev.execution, ...patch } }))
              }
            />
          </div>
        </Card>

        <JournalDailyPlanSection
          locale={locale}
          isLoading={activeDailyQuery.isLoading}
          activePlanMatch={activePlanMatch}
          recentDailyPlans={recentDailyPlans}
          dailyPlanId={draft.dailyPlanId}
          planAdherence={draft.planAdherence}
          planAdherenceNote={draft.planAdherenceNote}
          onSelectPlan={(val) => {
            if (val) {
              setPlanAutoLinkDismissed(false)
              const found = recentDailyPlans.find((p) => p.id === val)
              setDraft((prev) => ({
                ...prev,
                dailyPlanId: val,
                planAdherence:
                  prev.planAdherence === "no_plan"
                    ? found && found.version > 1
                      ? "revised_plan"
                      : "aligned"
                    : prev.planAdherence
              }))
            } else {
              setPlanAutoLinkDismissed(true)
              patchDraft({
                dailyPlanId: "",
                planAdherence: "no_plan",
                planAdherenceNote: ""
              })
            }
          }}
          onChangeAdherence={(planAdherence) => patchDraft({ planAdherence })}
          onChangeAdherenceNote={(planAdherenceNote) => patchDraft({ planAdherenceNote })}
        />

        <JournalPlaybookSection
          locale={locale}
          playbooks={playbooksQuery.data?.playbooks ?? []}
          playbookId={draft.playbookId}
          playbookChecklistChecked={[...draft.playbookChecklistChecked]}
          tradingRules={myProfileQuery.data?.profile.tradingRules ?? []}
          tradingRulesChecked={[...draft.tradingRulesChecked]}
          onSelectPlaybook={(nextId) =>
            patchDraft({ playbookId: nextId, playbookChecklistChecked: [] })
          }
          onTogglePlaybookItem={(item) =>
            setDraft((prev) => ({
              ...prev,
              playbookChecklistChecked: prev.playbookChecklistChecked.includes(item)
                ? prev.playbookChecklistChecked.filter((x) => x !== item)
                : [...prev.playbookChecklistChecked, item]
            }))
          }
          onToggleTradingRule={(ruleId) =>
            setDraft((prev) => ({
              ...prev,
              tradingRulesChecked: prev.tradingRulesChecked.includes(ruleId)
                ? prev.tradingRulesChecked.filter((x) => x !== ruleId)
                : [...prev.tradingRulesChecked, ruleId]
            }))
          }
        />

        <JournalThesisSection
          locale={locale}
          labels={t.journal}
          bias={draft.bias}
          narrative={draft.narrative}
          confluence={draft.confluence}
          executionPsychology={draft.executionPsychology}
          postExecutionNotes={draft.postExecutionNotes}
          onChangeBias={(bias) => patchDraft({ bias })}
          onChangeNarrative={(narrative) => patchDraft({ narrative })}
          onChangeConfluence={(confluence) => patchDraft({ confluence })}
          onChangeExecutionPsychology={(executionPsychology) =>
            patchDraft({ executionPsychology })
          }
          onChangePostExecutionNotes={(postExecutionNotes) => patchDraft({ postExecutionNotes })}
        />

        <JournalChartsSection
          locale={locale}
          chartsTitle={t.journal.chartsTitle}
          uploadHint={t.journal.uploadHint}
          charts={[...draft.charts]}
          activePasteTier={activePasteTier}
          draggingTier={draggingTier}
          uploadingTier={uploadingTier}
          onSelectPasteTier={setActivePasteTier}
          onSetDraggingTier={setDraggingTier}
          onFilesForTier={handleFilesForTier}
          onUpdateChart={(idx, patch) =>
            setDraft((prev) => ({
              ...prev,
              charts: prev.charts.map((item, i) => (i === idx ? { ...item, ...patch } : item))
            }))
          }
          onMoveChart={(tier, globalIdx, delta) =>
            setDraft((prev) => ({
              ...prev,
              charts: moveChartWithinTierList(prev.charts, tier, globalIdx, delta)
            }))
          }
          onRemoveChart={(idx) =>
            setDraft((prev) => ({
              ...prev,
              charts: prev.charts.filter((_, i) => i !== idx)
            }))
          }
        />

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button
            type="submit"
            variant="secondary"
            size="lg"
            disabled={saving || uploadingTier !== null}
          >
            {t.journal.savePrivate}
          </Button>
          {!isEdit ? (
            <ShimmerButton
              type="button"
              size="lg"
              disabled={saving || uploadingTier !== null}
              onClick={() => submitTrade(true)}
            >
              {t.journal.saveAndSubmit}
            </ShimmerButton>
          ) : null}
        </div>
      </form>
    </BlurFade>
  )
}
