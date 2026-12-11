import { Bell } from "@phosphor-icons/react"
import type { ReminderPreferences } from "@phark/shared"
import { MagicCard } from "../magic/MagicPrimitives"
import { Button, Field, Select, Switch } from "../ui/Primitives"

interface SmartRemindersCardProps {
  readonly isId: boolean
  readonly reminderPrefs: ReminderPreferences
  readonly onChange: (updater: (prev: ReminderPreferences) => ReminderPreferences) => void
  readonly onSave: () => void
  readonly saving: boolean
  readonly loadingLabel: string
}

export function SmartRemindersCard({
  isId,
  reminderPrefs,
  onChange,
  onSave,
  saving,
  loadingLabel
}: SmartRemindersCardProps) {
  return (
    <MagicCard className="space-y-4 p-6">
      <div className="flex items-center gap-2">
        <Bell size={16} className="text-[var(--accent-phi)]" aria-hidden="true" />
        <h2 className="font-mono-num text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
          {isId ? "Smart Reminders & Notifikasi" : "Smart Reminders & Notifications"}
        </h2>
      </div>

      <div className="space-y-3 text-xs">
        {(
          [
            {
              key: "killzone30m",
              title: isId ? "Pengingat Killzone (30 menit sebelum)" : "Killzone Reminder (30m before)",
              desc: isId
                ? "Notifikasi sebelum London / NY AM Killzone & Macro window."
                : "Alert before London / NY AM Killzones & Macro windows."
            },
            {
              key: "redNews30m",
              title: isId ? "Red Folder News Alert (30 menit sebelum)" : "Red Folder News Alert (30m before)",
              desc: isId
                ? "Peringatan menjelang rilis High-Impact seperti CPI, NFP, FOMC, PPI."
                : "Warning before High-Impact releases such as CPI, NFP, FOMC, PPI."
            },
            {
              key: "liveSession30m",
              title: isId ? "Jadwal Live Session (30 menit sebelum)" : "Live Session Reminder (30m before)",
              desc: isId
                ? "Pengingat sebelum sesi bedah chart & Q&A dimulai."
                : "Alert before live chart breakdowns & Q&A sessions start."
            },
            {
              key: "mentorReview",
              title: isId ? "Notifikasi Review Mentor" : "Mentor Review Alerts",
              desc: isId
                ? "Pemberitahuan segera saat mentor selesai menilai jurnalmu."
                : "Instant alert when a mentor finishes grading your trade journal."
            },
            {
              key: "dailyPlanStreak",
              title: isId ? "Pengingat Daily Plan & Jaga Streak" : "Daily Plan & Streak Guard",
              desc: isId
                ? "Ingatkan jika Daily Plan hari ini belum dibuat di jam check-in."
                : "Remind you at check-in hour if today's Daily Plan is still missing."
            }
          ] as const
        ).map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
          >
            <div>
              <p className="font-medium text-[var(--ink-primary)]">{item.title}</p>
              <p className="text-[11px] text-[var(--ink-muted)]">{item.desc}</p>
            </div>
            <Switch
              inline
              checked={reminderPrefs[item.key]}
              label={isId ? "Aktif" : "On"}
              onChange={(val) => onChange((prev) => ({ ...prev, [item.key]: val }))}
            />
          </div>
        ))}
      </div>

      <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="font-mono-num text-[11px] font-medium tracking-wider text-[var(--ink-muted)] uppercase">
            {isId ? "Kanal Pengiriman" : "Delivery Channels"}
          </p>
          <div className="flex flex-wrap gap-3">
            <Switch
              inline
              checked={reminderPrefs.channels.inApp}
              onChange={(val) =>
                onChange((prev) => ({
                  ...prev,
                  channels: { ...prev.channels, inApp: val }
                }))
              }
              label="In-App Bell"
            />
            <Switch
              inline
              checked={reminderPrefs.channels.telegram}
              onChange={(val) =>
                onChange((prev) => ({
                  ...prev,
                  channels: { ...prev.channels, telegram: val }
                }))
              }
              label="Telegram DM"
            />
            <Switch
              inline
              checked={reminderPrefs.channels.discord}
              onChange={(val) =>
                onChange((prev) => ({
                  ...prev,
                  channels: { ...prev.channels, discord: val }
                }))
              }
              label="Discord DM"
            />
          </div>
        </div>

        <Field label={isId ? "Jam Check-In Daily Plan (WIB)" : "Daily Plan Check-In Hour (WIB)"}>
          <Select
            value={String(reminderPrefs.dailyCheckInHourWib)}
            onChange={(val) =>
              onChange((prev) => ({ ...prev, dailyCheckInHourWib: Number(val) }))
            }
            options={Array.from({ length: 24 }, (_, hr) => ({
              value: String(hr),
              label: `${String(hr).padStart(2, "0")}:00 WIB`
            }))}
          />
        </Field>
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={saving}
          onClick={onSave}
        >
          {saving
            ? loadingLabel
            : isId
              ? "Simpan Preferensi Pengingat"
              : "Save Reminder Preferences"}
        </Button>
      </div>
    </MagicCard>
  )
}
