import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, Trash } from "@phosphor-icons/react"
import { api, type RoleRecord } from "../lib/api"
import { useApp } from "../lib/context"
import { BlurFade, MagicCard, MagicPageHeader, ShimmerButton } from "../components/magic/MagicPrimitives"
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Select,
  SkeletonRows,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea
} from "../components/ui/Primitives"
import { useToast } from "../components/ui/Toast"

export function AdminRolesPage() {
  const { t, locale } = useApp()
  const { notify } = useToast()
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<RoleRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RoleRecord | null>(null)

  const [name, setName] = useState("")
  const [slug, setSlug] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState("20")
  const [badgeTone, setBadgeTone] = useState<"neutral" | "ink" | "phi" | "profit">("neutral")
  const [isDefault, setIsDefault] = useState(false)
  const [isMentor, setIsMentor] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [discordRoleIds, setDiscordRoleIds] = useState("")
  const [telegramChatIds, setTelegramChatIds] = useState("")
  const [broadcastDiscord, setBroadcastDiscord] = useState("")
  const [broadcastTelegram, setBroadcastTelegram] = useState("")

  const rolesQuery = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => api.admin.listRoles(),
    staleTime: 60_000
  })

  const openCreate = () => {
    setEditing(null)
    setName("")
    setSlug("")
    setDescription("")
    setPriority("30")
    setBadgeTone("phi")
    setIsDefault(false)
    setIsMentor(false)
    setIsAdmin(false)
    setDiscordRoleIds("")
    setTelegramChatIds("")
    setBroadcastDiscord("")
    setBroadcastTelegram("")
    setModalOpen(true)
  }

  const openEdit = (role: RoleRecord) => {
    setEditing(role)
    setName(role.name)
    setSlug(role.slug)
    setDescription(role.description ?? "")
    setPriority(String(role.priority))
    setBadgeTone(role.badgeTone)
    setIsDefault(role.isDefault)
    setIsMentor(role.isMentor)
    setIsAdmin(role.isAdmin)
    setDiscordRoleIds(role.discordRoleIds.join(", "))
    setTelegramChatIds(role.telegramChatIds.join(", "))
    setBroadcastDiscord(role.broadcastDiscordChannelId ?? "")
    setBroadcastTelegram(role.broadcastTelegramChatId ?? "")
    setModalOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: (vars: {
      editId: string | null
      payload: {
        name: string
        slug: string
        description: string | null
        priority: number
        badgeTone: "neutral" | "ink" | "phi" | "profit"
        isDefault: boolean
        isMentor: boolean
        isAdmin: boolean
        discordRoleIds: string[]
        telegramChatIds: string[]
        broadcastDiscordChannelId: string | null
        broadcastTelegramChatId: string | null
      }
    }) =>
      vars.editId ? api.admin.updateRole(vars.editId, vars.payload) : api.admin.createRole(vars.payload),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] })
      setModalOpen(false)
      notify(
        vars.editId
          ? locale === "id"
            ? "Role berhasil diperbarui."
            : "Role updated."
          : locale === "id"
            ? "Role baru berhasil dibuat."
            : "New role created.",
        "success"
      )
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.admin.deleteRole(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "roles"] })
      setDeleteTarget(null)
      notify(locale === "id" ? "Role dihapus." : "Role deleted.", "info")
    },
    onError: () => notify(t.common.errorGeneric, "error")
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (saveMutation.isPending) return
    const parsedPriority = Number(priority)
    saveMutation.mutate({
      editId: editing?.id ?? null,
      payload: {
        name: name.trim(),
        slug: (slug.trim() || name.trim()).toLowerCase().replace(/\s+/g, "-"),
        description: description.trim() || null,
        priority: priority.trim() !== "" && Number.isFinite(parsedPriority) ? parsedPriority : 10,
        badgeTone,
        isDefault,
        isMentor,
        isAdmin,
        discordRoleIds: discordRoleIds
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        telegramChatIds: telegramChatIds
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        broadcastDiscordChannelId: broadcastDiscord.trim() || null,
        broadcastTelegramChatId: broadcastTelegram.trim() || null
      }
    })
  }

  const roles = rolesQuery.data?.roles ?? []

  return (
    <BlurFade className="space-y-6">
      <MagicPageHeader
        eyebrow="DESK OPS · ACCESS MAPPING"
        title={t.admin.rolesTitle}
        description={
          locale === "id"
            ? "Pemetaan tier desk ke role Discord, grup Telegram, dan kanal broadcast."
            : "Tier mapping for Discord roles, Telegram groups, and broadcast channels."
        }
        actions={
          <ShimmerButton onClick={openCreate}>
            <Plus size={16} aria-hidden="true" />
            <span>{t.admin.createRole}</span>
          </ShimmerButton>
        }
      />

      {rolesQuery.isLoading ? (
        <SkeletonRows rows={4} label={t.common.loading} />
      ) : rolesQuery.isError ? (
        <ErrorState
          message={t.common.errorGeneric}
          onRetry={() => rolesQuery.refetch()}
          retryLabel={t.common.retry}
        />
      ) : roles.length === 0 ? (
        <EmptyState
          title={locale === "id" ? "Belum ada role desk" : "No desk roles yet"}
          description={
            locale === "id"
              ? "Buat tier role untuk mengatur akses Discord, Telegram, dan pustaka."
              : "Create a role tier to configure Discord, Telegram, and library access."
          }
          action={
            <Button onClick={openCreate}>
              <Plus size={16} aria-hidden="true" />
              <span>{t.admin.createRole}</span>
            </Button>
          }
        />
      ) : (
        <MagicCard className="overflow-hidden p-0">
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)]/70">
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">
                    {locale === "id" ? "Prioritas" : "Priority"}
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Role</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Discord Role IDs</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Telegram Chat IDs</TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold text-[var(--ink-secondary)]">Flags</TableHead>
                  <TableHead className="px-4 py-3 text-right text-xs font-semibold text-[var(--ink-secondary)]">
                    {locale === "id" ? "Aksi" : "Actions"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((role) => (
                  <TableRow key={role.id} className="border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]/40">
                    <TableCell className="px-4 py-3.5 font-mono-num text-xs text-[var(--ink-muted)]">
                      {role.priority}
                    </TableCell>
                    <TableCell className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <Badge tone={role.badgeTone}>{role.name}</Badge>
                        <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                          {role.slug}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3.5 font-mono-num text-xs text-[var(--ink-secondary)]">
                      {role.discordRoleIds.length > 0 ? role.discordRoleIds.join(", ") : "-"}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 font-mono-num text-xs text-[var(--ink-secondary)]">
                      {role.telegramChatIds.length > 0 ? role.telegramChatIds.join(", ") : "-"}
                    </TableCell>
                    <TableCell className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {role.isDefault ? <Badge tone="neutral">Default Free</Badge> : null}
                        {role.isMentor ? <Badge tone="phi">Mentor</Badge> : null}
                        {role.isAdmin ? <Badge tone="ink">Admin</Badge> : null}
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button variant="secondary" size="sm" onClick={() => openEdit(role)}>
                          {t.common.edit}
                        </Button>
                        {!role.isSystem ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${role.name}`}
                            onClick={() => setDeleteTarget(role)}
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
            {roles.map((role) => (
              <div key={role.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Badge tone={role.badgeTone}>{role.name}</Badge>
                    <span className="font-mono-num truncate text-xs text-[var(--ink-muted)]">
                      {role.slug}
                    </span>
                  </div>
                  <span className="font-mono-num shrink-0 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                    P{role.priority}
                  </span>
                </div>

                {role.isDefault || role.isMentor || role.isAdmin ? (
                  <div className="flex flex-wrap gap-1.5">
                    {role.isDefault ? <Badge tone="neutral">Default Free</Badge> : null}
                    {role.isMentor ? <Badge tone="phi">Mentor</Badge> : null}
                    {role.isAdmin ? <Badge tone="ink">Admin</Badge> : null}
                  </div>
                ) : null}

                <div className="space-y-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-2.5 font-mono-num text-[11px] text-[var(--ink-secondary)]">
                  <div className="break-all">
                    <span className="text-[var(--ink-muted)]">DC: </span>
                    {role.discordRoleIds.length > 0 ? role.discordRoleIds.join(", ") : "-"}
                  </div>
                  <div className="break-all">
                    <span className="text-[var(--ink-muted)]">TG: </span>
                    {role.telegramChatIds.length > 0 ? role.telegramChatIds.join(", ") : "-"}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => openEdit(role)}>
                    {t.common.edit}
                  </Button>
                  {!role.isSystem ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${role.name}`}
                      onClick={() => setDeleteTarget(role)}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Role: ${editing.name}` : t.admin.createRole}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role Name" htmlFor="role-name">
              <Input
                id="role-name"
                required
                placeholder="e.g. Inner Circle, Desk Pro"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Slug" htmlFor="role-slug">
              <Input
                id="role-slug"
                required
                placeholder="inner-circle"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="font-mono-num"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Priority (higher = primary badge)" htmlFor="role-priority">
              <Input
                id="role-priority"
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="font-mono-num"
              />
            </Field>
            <Field label="Badge Tone" htmlFor="role-tone">
              <Select
                id="role-tone"
                value={badgeTone}
                onChange={(val) => setBadgeTone(val as typeof badgeTone)}
                options={[
                  { value: "neutral", label: "Neutral" },
                  { value: "ink", label: "Ink Monochrome" },
                  { value: "phi", label: "Phi Gold Accent" },
                  { value: "profit", label: "Profit Green" }
                ]}
              />
            </Field>
          </div>

          <Field label="Description" htmlFor="role-desc">
            <Textarea
              id="role-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Access scope for this tier..."
            />
          </Field>

          <Field
            label="Discord Role IDs (comma separated)"
            htmlFor="role-dc-ids"
            hint="Synced automatically with Discord when member roles change."
          >
            <Input
              id="role-dc-ids"
              placeholder="123456789012345678"
              value={discordRoleIds}
              onChange={(e) => setDiscordRoleIds(e.target.value)}
              className="font-mono-num"
            />
          </Field>

          <Field
            label="Telegram Group/Channel Chat IDs (comma separated)"
            htmlFor="role-tg-ids"
            hint="Sends single-use invites on grant and revokes access on removal."
          >
            <Input
              id="role-tg-ids"
              placeholder="-1001234567890"
              value={telegramChatIds}
              onChange={(e) => setTelegramChatIds(e.target.value)}
              className="font-mono-num"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Broadcast Discord Channel ID" htmlFor="role-bc-dc">
              <Input
                id="role-bc-dc"
                placeholder="Optional channel ID"
                value={broadcastDiscord}
                onChange={(e) => setBroadcastDiscord(e.target.value)}
                className="font-mono-num"
              />
            </Field>
            <Field label="Broadcast Telegram Chat ID" htmlFor="role-bc-tg">
              <Input
                id="role-bc-tg"
                placeholder="Optional chat ID"
                value={broadcastTelegram}
                onChange={(e) => setBroadcastTelegram(e.target.value)}
                className="font-mono-num"
              />
            </Field>
          </div>

          <div className="flex flex-wrap gap-5 pt-2">
            <Checkbox checked={isDefault} onChange={setIsDefault} label="Default Free Tier" />
            <Checkbox checked={isMentor} onChange={setIsMentor} label="Mentor Queue Access" />
            <Checkbox
              checked={isAdmin}
              onChange={setIsAdmin}
              label={locale === "id" ? "Akses Admin Desk" : "Desk Admin Access"}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete role "${deleteTarget.name}"?` : ""}
        description={
          locale === "id"
            ? "Menghapus role akan melepas mapping Discord/Telegram untuk tier ini."
            : "Deleting this role removes its Discord and Telegram mappings."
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
