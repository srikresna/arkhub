import { useEffect, useState } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowsClockwise, CheckCircle, MagnifyingGlass, Trash, WarningCircle } from "@phosphor-icons/react"
import { ApiError, api, type AdminMemberItem } from "../lib/api"
import { useApp } from "../lib/context"
import { BlurFade, MagicCard, MagicPageHeader, NumberTicker } from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Select,
  SkeletonRows,
  SlideOver,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"

export function AdminMembersPage() {
  const { me, t, locale } = useApp()
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("")
  const [syncFilter, setSyncFilter] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; email: string } | null>(null)
  const [draftRoleIds, setDraftRoleIds] = useState<string[]>([])
  const [draftNote, setDraftNote] = useState("")

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250)
    return () => window.clearTimeout(timer)
  }, [search])

  const rolesQuery = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => api.admin.listRoles(),
    staleTime: 60_000
  })

  const membersQuery = useQuery({
    queryKey: ["admin", "members", debouncedSearch, roleFilter, syncFilter],
    queryFn: () =>
      api.admin.listMembers({
        q: debouncedSearch || undefined,
        roleId: roleFilter || undefined,
        syncStatus: syncFilter || undefined
      }),
    placeholderData: keepPreviousData,
    staleTime: 15_000
  })

  const detailQuery = useQuery({
    queryKey: ["admin", "member", selectedId],
    queryFn: () => api.admin.getMember(selectedId!),
    enabled: Boolean(selectedId)
  })

  const assignMutation = useMutation({
    mutationFn: (vars: { memberId: string; roleIds: string[]; adminNote: string }) =>
      api.admin.assignRoles(vars.memberId, {
        roleIds: vars.roleIds,
        adminNote: vars.adminNote
      }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "members"] })
      queryClient.invalidateQueries({ queryKey: ["admin", "member", vars.memberId] })
      queryClient.invalidateQueries({ queryKey: ["admin", "sync-logs"] })
      notify(
        locale === "id"
          ? "Role diperbarui dan job sinkronisasi Discord/Telegram masuk antrean."
          : "Roles updated and Discord/Telegram sync queued.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const resyncMutation = useMutation({
    mutationFn: (id: string) => api.admin.resyncMember(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "members"] })
      queryClient.invalidateQueries({ queryKey: ["admin", "sync-logs"] })
      notify(
        locale === "id" ? "Job sinkronisasi ulang bot ditambahkan." : "Bot re-sync job queued.",
        "info"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.admin.deleteMember(id),
    onSuccess: (_res, id) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "members"] })
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] })
      if (selectedId === id) {
        setSelectedId(null)
      }
      setDeleteTarget(null)
      notify(
        locale === "id" ? "Akun member berhasil dihapus." : "Member account deleted.",
        "success"
      )
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : t.common.errorGeneric
      notify(msg, "error")
    }
  })

  const openMember = (m: AdminMemberItem) => {
    setSelectedId(m.id)
    setDraftRoleIds(m.roles.map((r) => r.id))
    setDraftNote(m.adminNote ?? "")
  }

  const toggleDraftRole = (roleId: string) => {
    setDraftRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
    )
  }

  const members = membersQuery.data?.members ?? []
  const allRoles = rolesQuery.data?.roles ?? []

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="DESK OPS · DIRECTORY"
        title={t.admin.membersTitle}
        description={
          locale === "id"
            ? "Direktori member, penugasan role, dan status sinkronisasi Discord/Telegram."
            : "Member directory, role assignments, and Discord/Telegram sync status."
        }
        actions={
          membersQuery.data ? (
            <Badge tone="ink" className="px-3 py-1.5 font-mono-num text-xs">
              <span>Total:</span>
              <NumberTicker value={membersQuery.data.total} decimals={0} />
            </Badge>
          ) : null
        }
      />

      <MagicCard className="p-3.5">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Input
            aria-label="Search members"
            placeholder={t.admin.searchMembers}
            prefix={<MagnifyingGlass size={14} aria-hidden="true" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full min-w-0 sm:min-w-[240px] sm:flex-1"
          />
          <Select
            size="sm"
            ariaLabel="Filter by role"
            value={roleFilter}
            onChange={setRoleFilter}
            className="w-full sm:w-44"
            options={[
              { value: "", label: locale === "id" ? "Semua Role" : "All Roles" },
              ...allRoles.map((r) => ({ value: r.id, label: r.name }))
            ]}
          />
          <Select
            size="sm"
            ariaLabel="Filter by sync status"
            value={syncFilter}
            onChange={setSyncFilter}
            className="w-full sm:w-40"
            options={[
              { value: "", label: locale === "id" ? "Semua Sync" : "All Sync" },
              { value: "synced", label: locale === "id" ? "Tersinkron" : "Synced" },
              { value: "pending", label: "Pending" },
              { value: "failed", label: locale === "id" ? "Gagal" : "Failed" },
              { value: "unlinked", label: locale === "id" ? "Belum Taut" : "Unlinked" }
            ]}
          />
        </div>
      </MagicCard>

      {membersQuery.isLoading ? (
        <SkeletonRows rows={5} label={t.common.loading} />
      ) : membersQuery.isError ? (
        <ErrorState
          message={t.common.errorGeneric}
          onRetry={() => membersQuery.refetch()}
          retryLabel={t.common.retry}
        />
      ) : members.length === 0 ? (
        <EmptyState
          title={locale === "id" ? "Member tidak ditemukan" : "No members found"}
          description={
            locale === "id"
              ? "Member yang terdaftar tampil di direktori ini."
              : "Registered members appear in this directory."
          }
        />
      ) : (
        <MagicCard className="overflow-hidden p-0">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)]/70">
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Member</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Discord / Telegram</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">
                    {locale === "id" ? "Role Tertaut" : "Assigned Roles"}
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">
                    {locale === "id" ? "Status Sync" : "Sync Status"}
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">
                    {locale === "id" ? "Aksi" : "Actions"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => (
                  <TableRow key={m.id} className="border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]/40">
                    <TableCell className="px-4 py-3.5">
                      <p className="font-medium text-[var(--ink-primary)]">{m.name}</p>
                      <p className="text-xs text-[var(--ink-muted)]">{m.email}</p>
                    </TableCell>
                    <TableCell className="px-4 py-3.5 font-mono-num text-xs text-[var(--ink-secondary)]">
                      <div>DC: {m.discordUsername ?? m.discordUserId ?? "-"}</div>
                      <div>TG: {m.telegramUsername ? `@${m.telegramUsername}` : m.telegramUserId ?? "-"}</div>
                    </TableCell>
                    <TableCell className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {m.roles.map((r) => (
                          <Badge key={r.id} tone={r.badgeTone}>
                            {r.name}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3.5">
                      <Badge
                        tone={
                          m.syncStatus === "synced"
                            ? "profit"
                            : m.syncStatus === "failed"
                              ? "loss"
                              : "neutral"
                        }
                      >
                        {m.syncStatus === "synced" ? (
                          <CheckCircle size={12} aria-hidden="true" />
                        ) : m.syncStatus === "failed" ? (
                          <WarningCircle size={12} aria-hidden="true" />
                        ) : null}
                        <span>{m.syncStatus}</span>
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={resyncMutation.isPending}
                          onClick={() => resyncMutation.mutate(m.id)}
                          aria-label={`Resync ${m.name}`}
                        >
                          <ArrowsClockwise size={15} aria-hidden="true" />
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => openMember(m)}>
                          {t.admin.assignRole}
                        </Button>
                        {m.id !== me?.user.id ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={deleteMutation.isPending}
                            onClick={() => setDeleteTarget({ id: m.id, name: m.name, email: m.email })}
                            aria-label={`${locale === "id" ? "Hapus" : "Delete"} ${m.name}`}
                            className="text-[var(--ink-muted)] hover:text-[var(--semantic-loss)]"
                          >
                            <Trash size={15} aria-hidden="true" />
                          </Button>
                        ) : (
                          <span className="inline-block w-8" aria-hidden="true" />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] md:hidden">
            {members.map((m) => (
              <div key={m.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink-primary)]">{m.name}</p>
                    <p className="truncate text-xs text-[var(--ink-muted)]">{m.email}</p>
                  </div>
                  <Badge
                    tone={
                      m.syncStatus === "synced"
                        ? "profit"
                        : m.syncStatus === "failed"
                          ? "loss"
                          : "neutral"
                    }
                  >
                    {m.syncStatus}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {m.roles.map((r) => (
                    <Badge key={r.id} tone={r.badgeTone}>
                      {r.name}
                    </Badge>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => openMember(m)}>
                    {t.admin.assignRole}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={resyncMutation.isPending}
                    onClick={() => resyncMutation.mutate(m.id)}
                  >
                    <ArrowsClockwise size={14} aria-hidden="true" />
                    <span>Sync</span>
                  </Button>
                  {m.id !== me?.user.id ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => setDeleteTarget({ id: m.id, name: m.name, email: m.email })}
                      aria-label={`${locale === "id" ? "Hapus" : "Delete"} ${m.name}`}
                      className="text-[var(--semantic-loss)]"
                    >
                      <Trash size={14} aria-hidden="true" />
                      <span>{t.common.delete}</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </MagicCard>
      )}

      <SlideOver
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={detailQuery.data?.member.name ?? "Member Details"}
      >
        {detailQuery.isLoading ? (
          <SkeletonRows rows={3} label={t.common.loading} />
        ) : detailQuery.data ? (
          <div className="space-y-6">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs text-[var(--ink-secondary)]">
              <p className="font-semibold text-[var(--ink-primary)]">{detailQuery.data.member.email}</p>
              <p className="mt-1 font-mono-num">
                Discord: {detailQuery.data.member.discordUserId ?? "Not linked"}
              </p>
              <p className="mt-0.5 font-mono-num">
                Telegram: {detailQuery.data.member.telegramUserId ?? "Not linked"}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                Assign Roles · Discord &amp; Telegram Sync
              </p>
              <div className="space-y-2">
                {allRoles.map((role) => (
                  <div
                    key={role.id}
                    className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                  >
                    <Checkbox
                      checked={draftRoleIds.includes(role.id)}
                      onChange={() => toggleDraftRole(role.id)}
                      label={role.name}
                      description={`DC: ${role.discordRoleIds.length} · TG: ${role.telegramChatIds.length}`}
                    />
                    <Badge tone={role.badgeTone}>{role.slug}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <Field label="Internal Admin Note" htmlFor="member-admin-note">
              <Textarea
                id="member-admin-note"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Verification, mentor, or desk access notes..."
              />
            </Field>

            <div className="flex flex-wrap gap-2">
              <Button
                disabled={assignMutation.isPending || !selectedId}
                onClick={() => {
                  if (!selectedId) return
                  assignMutation.mutate({
                    memberId: selectedId,
                    roleIds: draftRoleIds,
                    adminNote: draftNote
                  })
                }}
              >
                {assignMutation.isPending ? t.common.loading : "Save Roles & Queue Sync"}
              </Button>
              <Button
                variant="secondary"
                disabled={resyncMutation.isPending}
                onClick={() => selectedId && resyncMutation.mutate(selectedId)}
              >
                {t.admin.forceResync}
              </Button>
              {detailQuery.data.member.id !== me?.user.id ? (
                <Button
                  variant="ghost"
                  disabled={deleteMutation.isPending}
                  onClick={() =>
                    setDeleteTarget({
                      id: detailQuery.data.member.id,
                      name: detailQuery.data.member.name,
                      email: detailQuery.data.member.email
                    })
                  }
                  className="text-[var(--semantic-loss)] hover:bg-[var(--semantic-loss-soft)]"
                >
                  <Trash size={14} aria-hidden="true" />
                  <span>{locale === "id" ? "Hapus Member" : "Delete Member"}</span>
                </Button>
              ) : null}
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-5">
              <p className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                Sync History
              </p>
              {detailQuery.data.syncLogs.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--ink-muted)]">No sync events logged yet.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {detailQuery.data.syncLogs.map((log) => (
                    <li
                      key={log.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num font-semibold uppercase">{log.platform}</span>
                        <Badge
                          tone={
                            log.status === "synced"
                              ? "profit"
                              : log.status === "failed"
                                ? "loss"
                                : "neutral"
                          }
                        >
                          {log.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-[var(--ink-secondary)]">{log.message}</p>
                      {log.errorDetail ? (
                        <p className="mt-1 font-mono-num text-[11px] text-[var(--semantic-loss)]">
                          {log.errorDetail}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </SlideOver>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget
            ? locale === "id"
              ? `Hapus akun "${deleteTarget.name}"?`
              : `Delete account "${deleteTarget.name}"?`
            : ""
        }
        description={
          deleteTarget
            ? locale === "id"
              ? `Akun ${deleteTarget.email} beserta seluruh sesi, plan, jurnal, dan data terkait akan dihapus permanen.`
              : `Account ${deleteTarget.email} and all linked sessions, plans, journals, and related records will be permanently removed.`
            : ""
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </BlurFade>
  )
}
