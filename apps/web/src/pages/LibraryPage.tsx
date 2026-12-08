import { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  CheckCircle,
  FilePdf,
  FileText,
  LockSimple,
  MagnifyingGlass,
  PlayCircle
} from "@phosphor-icons/react"
import { api } from "../lib/api"
import { useApp } from "../lib/context"
import { getEmbedVideoUrl } from "../lib/mediaHelpers"
import { BlurFade, MagicCard, MagicPageHeader } from "../components/magic/MagicPrimitives"
import { MarkdownView } from "../components/MarkdownView"
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FilterPillGroup,
  Input,
  SkeletonRows
} from "../components/ui/Primitives"

export function LibraryPage() {
  const { t, locale } = useApp()
  const [type, setType] = useState("")
  const [assetClass, setAssetClass] = useState("")
  const [search, setSearch] = useState("")

  const query = useQuery({
    queryKey: ["resources", type, assetClass, search],
    queryFn: () =>
      api.library.listResources({
        type: type || undefined,
        assetClass: assetClass || undefined,
        q: search || undefined
      }),
    placeholderData: keepPreviousData
  })

  const items = useMemo(() => query.data?.resources ?? [], [query.data?.resources])

  const readStats = useMemo(() => {
    let accessible = 0
    let read = 0
    for (const resource of items) {
      if (resource.hasAccess) {
        accessible += 1
        if ((resource as { isRead?: boolean }).isRead) {
          read += 1
        }
      }
    }
    return { accessible, read }
  }, [items])

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="ΦARK · ARCHIVE & PLAYBOOKS"
        title={t.library.title}
        description={
          locale === "id"
            ? "Playbook Time & Price, rekaman bedah chart, dan riset desk."
            : "Time & Price playbooks, chart studies, and desk research."
        }
        actions={
          <Input
            aria-label="Search resources"
            placeholder={t.library.searchPlaceholder}
            prefix={<MagnifyingGlass size={15} aria-hidden="true" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:w-72"
          />
        }
      />

      <MagicCard className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterPillGroup
            layoutId="library-type-filter"
            value={type}
            onChange={setType}
            options={[
              { value: "", label: t.library.allFormats },
              { value: "article", label: t.library.article },
              { value: "video", label: t.library.video },
              { value: "pdf", label: t.library.pdf }
            ]}
          />
          <FilterPillGroup
            layoutId="library-asset-filter"
            value={assetClass}
            onChange={setAssetClass}
            options={[
              { value: "", label: locale === "id" ? "Semua" : "All" },
              { value: "forex", label: t.journal.forexAsset },
              { value: "commodities", label: t.journal.commoditiesAsset },
              { value: "indices", label: t.journal.indicesAsset },
              { value: "crypto", label: t.journal.cryptoAsset }
            ]}
          />
        </div>
        {!query.isLoading && readStats.accessible > 0 ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
            <span className="font-mono-num text-[11px] tracking-[0.1em] text-[var(--ink-muted)] uppercase">
              {locale === "id" ? "Progres Baca" : "Reading Progress"}
            </span>
            <div className="flex items-center gap-3">
              <div className="h-1 w-24 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full bg-[var(--semantic-profit)] transition-all duration-300"
                  style={{
                    width: `${Math.round((readStats.read / readStats.accessible) * 100)}%`
                  }}
                />
              </div>
              <span className="font-mono-num text-xs font-medium text-[var(--ink-primary)]">
                {readStats.read}/{readStats.accessible}{" "}
                <span className="text-[var(--ink-muted)]">
                  {locale === "id" ? "dibaca" : "read"}
                </span>
              </span>
            </div>
          </div>
        ) : null}
      </MagicCard>

      {query.isLoading ? (
        <SkeletonRows rows={5} label={t.common.loading} />
      ) : query.isError ? (
        <ErrorState
          message={t.common.errorGeneric}
          onRetry={() => query.refetch()}
          retryLabel={t.common.retry}
        />
      ) : items.length === 0 ? (
        <EmptyState title={t.library.title} description={t.library.emptyLibrary} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => {
            const Icon =
              item.type === "pdf" ? FilePdf : item.type === "video" ? PlayCircle : FileText
            const isRead = Boolean((item as { isRead?: boolean }).isRead)
            return (
              <MagicCard key={item.id} gradientTone="phi" className="p-5">
                <div className="flex h-full flex-col justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
                      <Icon size={20} aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="neutral">{item.type.toUpperCase()}</Badge>
                        <span className="text-xs text-[var(--ink-muted)]">{item.category}</span>
                        {isRead ? (
                          <Badge tone="profit">
                            <CheckCircle size={12} weight="fill" aria-hidden="true" />
                            <span>{locale === "id" ? "Dibaca" : "Read"}</span>
                          </Badge>
                        ) : null}
                        {item.allowedRoles.map((r) => (
                          <Badge key={r.id} tone="phi">
                            {r.name}
                          </Badge>
                        ))}
                      </div>
                      <h2 className="mt-2 text-base font-semibold text-[var(--ink-primary)]">
                        {item.title}
                      </h2>
                      {item.summary ? (
                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                          {item.summary}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
                    <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                    {item.hasAccess ? (
                      <Link
                        to={`/app/library/${item.id}`}
                        className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70"
                      >
                        <span>{t.library.openResource}</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    ) : (
                      <Badge tone="neutral">
                        <LockSimple size={12} aria-hidden="true" />
                        <span>{t.schedule.lockedRole}</span>
                      </Badge>
                    )}
                  </div>
                </div>
              </MagicCard>
            )
          })}
        </div>
      )}
    </BlurFade>
  )
}

export function LibraryDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t, locale } = useApp()
  const queryClient = useQueryClient()

  const detailQuery = useQuery({
    queryKey: ["resources", "detail", id],
    queryFn: () => api.library.getResource(id!),
    enabled: Boolean(id)
  })

  useEffect(() => {
    if (!detailQuery.data?.resource.id) return
    queryClient.invalidateQueries({
      predicate: (q) => q.queryKey[0] === "resources" && q.queryKey[1] !== "detail"
    })
    queryClient.invalidateQueries({ queryKey: ["gamification"] })
    queryClient.invalidateQueries({ queryKey: ["notifications"] })
  }, [detailQuery.data?.resource.id, queryClient])

  if (detailQuery.isLoading) {
    return <SkeletonRows rows={4} label={t.common.loading} />
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        message={t.library.lockedHint}
        onRetry={() => detailQuery.refetch()}
        retryLabel={t.common.retry}
      />
    )
  }

  const { resource } = detailQuery.data
  const embedUrl =
    resource.type === "video" && resource.externalUrl
      ? getEmbedVideoUrl(resource.externalUrl)
      : null

  return (
    <BlurFade className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/app/library"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        <span>{t.common.back}</span>
      </Link>

      <MagicCard className="p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="ink">{resource.type.toUpperCase()}</Badge>
          <span className="text-xs text-[var(--ink-muted)]">{resource.category}</span>
          <span className="font-mono-num text-xs text-[var(--ink-muted)]">
            · {new Date(resource.createdAt).toLocaleDateString()}
          </span>
        </div>

        <h1 className="font-editorial mt-3 text-4xl font-semibold text-[var(--ink-primary)]">
          {resource.title}
        </h1>
        {resource.summary ? (
          <p className="mt-3 text-base leading-relaxed text-[var(--ink-secondary)]">
            {resource.summary}
          </p>
        ) : null}

        {resource.type === "video" && resource.externalUrl ? (
          <div className="mt-6 space-y-3">
            {embedUrl ? (
              <div className="aspect-video w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black">
                <iframe
                  title={resource.title}
                  src={embedUrl}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : null}
            <Button asChild variant={embedUrl ? "secondary" : "primary"} size="sm">
              <a href={resource.externalUrl} target="_blank" rel="noreferrer">
                <ArrowSquareOut size={16} aria-hidden="true" />
                <span>{locale === "id" ? "Buka Video di Tab Baru" : "Open Video in New Tab"}</span>
              </a>
            </Button>
          </div>
        ) : null}

        {resource.type === "pdf" && resource.pdfEndpoint ? (
          <div className="mt-6 space-y-4">
            <Button asChild variant="primary" size="sm">
              <a href={resource.pdfEndpoint} target="_blank" rel="noreferrer">
                <FilePdf size={16} aria-hidden="true" />
                <span>{t.library.downloadPdf}</span>
              </a>
            </Button>
            <iframe
              title={resource.title}
              src={resource.pdfEndpoint}
              loading="lazy"
              className="aspect-[4/5] w-full rounded-xl border border-[var(--border-subtle)]"
            />
          </div>
        ) : null}

        {resource.contentMarkdown ? (
          <div className="mt-6 border-t border-[var(--border-subtle)] pt-6">
            <MarkdownView content={resource.contentMarkdown} />
          </div>
        ) : null}
      </MagicCard>
    </BlurFade>
  )
}
