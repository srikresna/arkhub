export interface BotCommandSpec {
  command: string
  group: "trade" | "plan" | "market" | "gamification" | "utility" | "admin"
  description: string
  helpLines: string[]
  adminOnly?: boolean
  mentorOnly?: boolean
}

export const COMMAND_CATALOG: readonly BotCommandSpec[] = [
  {
    command: "journal",
    group: "trade",
    description: "Catat trade (guided wizard + foto)",
    helpLines: ["/journal — Guided wizard step-by-step dengan tombol &amp; screenshot"]
  },
  {
    command: "log",
    group: "trade",
    description: "Catat trade cepat 1 baris",
    helpLines: ["/log &lt;PAIR&gt; &lt;long|short&gt; [RR] [PNL] — Quick log 1 baris"]
  },
  {
    command: "open",
    group: "trade",
    description: "Lihat & tutup trade yang masih OPEN",
    helpLines: ["/open — Tutup posisi OPEN langsung pakai tombol WIN/LOSS/BE"]
  },
  {
    command: "history",
    group: "trade",
    description: "Riwayat trade (Edit, Hapus, Submit Review)",
    helpLines: ["/history — Riwayat trade berhalaman (Edit, Hapus, Submit Mentor)"]
  },
  {
    command: "undo",
    group: "trade",
    description: "Hapus 1 trade terakhir",
    helpLines: ["/undo — Hapus trade terakhir yang baru dicatat"]
  },
  {
    command: "cancel",
    group: "trade",
    description: "Batalkan wizard / sesi edit aktif",
    helpLines: ["/cancel — Batalkan wizard atau sesi edit yang sedang berjalan"]
  },
  {
    command: "plan",
    group: "plan",
    description: "Lihat & buat Daily/Weekly Trading Plan",
    helpLines: ["/plan — Lihat plan aktif &amp; buat Trading Plan via guided wizard"]
  },
  {
    command: "review",
    group: "plan",
    description: "After-Day Review (Valid/Invalid/No Trade)",
    helpLines: ["/review — Selesaikan After-Day Review untuk plan hari ini"]
  },
  {
    command: "plans",
    group: "plan",
    description: "Ringkasan Community Plans hari ini",
    helpLines: ["/plans — Lihat ringkasan bias komunitas hari ini"]
  },
  {
    command: "killzone",
    group: "market",
    description: "Live Killzone, Macro & Silver Bullet (WIB/NY)",
    helpLines: ["/killzone — Cek sesi live, Macro/Silver Bullet aktif &amp; countdown WIB/NY"]
  },
  {
    command: "news",
    group: "market",
    description: "Jadwal berita Forex Factory (WIB)",
    helpLines: ["/news [today|week] [high|all] [USD|EUR|...] — Kalender berita Forex Factory"]
  },
  {
    command: "stats",
    group: "gamification",
    description: "Statistik trading & R-Curve sparkline",
    helpLines: [
      "/stats [week|month] [pair] [session] — Statistik lengkap &amp; R-Curve",
      "/stats @user [week|month] — Lihat statistik member lain"
    ]
  },
  {
    command: "profile",
    group: "gamification",
    description: "Φ Rank, ΦP progress & Daily/Weekly Streak",
    helpLines: ["/profile — Cek Φ Rank (I–VI), progress bar ΦP &amp; Streak"]
  },
  {
    command: "quest",
    group: "gamification",
    description: "Mainkan Blind Daily Chart Quest hari ini",
    helpLines: ["/quest — Buka Blind Daily Chart Quest hari ini (tanpa spoiler)"]
  },
  {
    command: "quests",
    group: "gamification",
    description: "Progress Daily, Weekly & Collective Quest",
    helpLines: ["/quests — Cek misi harian, mingguan &amp; kolektif komunitas"]
  },
  {
    command: "badges",
    group: "gamification",
    description: "Koleksi 80-Tier Medals",
    helpLines: ["/badges — Lihat progress 80-Tier Medals kamu"]
  },
  {
    command: "challenge",
    group: "gamification",
    description: "Weekly Challenge & tombol Join",
    helpLines: ["/challenge — Lihat Weekly Challenge aktif, klasemen &amp; tombol Join"]
  },
  {
    command: "leaderboard",
    group: "gamification",
    description: "Klasemen ΦARK (ΦP, Plan %, R, Streak)",
    helpLines: ["/leaderboard [month|all] [phi|accuracy|rr|streak] — Klasemen komunitas"]
  },
  {
    command: "report",
    group: "utility",
    description: "Ringkasan performa mingguan komunitas",
    helpLines: ["/report — Laporan ringkasan komunitas minggu ini"]
  },
  {
    command: "export",
    group: "utility",
    description: "Export jurnal ke CSV / PDF",
    helpLines: ["/export [csv|pdf] [week|month|all] — Unduh jurnal langsung di chat"]
  },
  {
    command: "schedule",
    group: "utility",
    description: "Jadwal sesi live mentor (WIB)",
    helpLines: ["/schedule — Lihat jadwal sesi live terdekat dalam WIB"]
  },
  {
    command: "reminder",
    group: "utility",
    description: "Atur pengingat harian jurnal & plan (WIB)",
    helpLines: ["/reminder [on|off] [jam 0-23 WIB] — Pengingat harian personal atau grup"]
  },
  {
    command: "status",
    group: "utility",
    description: "Status koneksi akun & ringkasan singkat",
    helpLines: ["/status — Cek koneksi akun, role aktif &amp; ringkasan cepat"]
  },
  {
    command: "verify",
    group: "utility",
    description: "Tautkan Telegram ke akun web ΦARK",
    helpLines: ["/verify &lt;KODE&gt; — Tautkan akun Telegram ke portal web ΦARK"]
  },
  {
    command: "help",
    group: "utility",
    description: "Panduan lengkap ΦARK Bot",
    helpLines: ["/help — Tampilkan panduan semua perintah"]
  },
  {
    command: "pending",
    group: "admin",
    description: "Antrian trade menunggu review mentor",
    helpLines: ["/pending — Lihat antrian jurnal menunggu review mentor"],
    mentorOnly: true
  },
  {
    command: "scheduler",
    group: "admin",
    description: "Pengaturan auto-scheduler & alert (Admin)",
    helpLines: ["/scheduler — Panel pengaturan jadwal otomatis (Report, Challenge, News, Reminder)"],
    adminOnly: true
  },
  {
    command: "broadcast",
    group: "admin",
    description: "Kirim pengumuman ke grup target (Admin)",
    helpLines: ["/broadcast &lt;pesan&gt; — Kirim pengumuman ke target grup komunitas"],
    adminOnly: true
  }
]

export function getPublicCommandMenu(): { command: string; description: string }[] {
  return COMMAND_CATALOG.filter((c) => !c.adminOnly && !c.mentorOnly).map((c) => ({
    command: c.command,
    description: c.description
  }))
}

export function getAdminCommandMenu(): { command: string; description: string }[] {
  return COMMAND_CATALOG.map((c) => ({
    command: c.command,
    description: c.description
  }))
}

export function formatHelpMessage(opts: { isAdmin: boolean; isMentor: boolean }): string {
  const sections: { key: BotCommandSpec["group"]; title: string; extra?: string }[] = [
    {
      key: "trade",
      title: "📊 Mencatat &amp; Kelola Trade",
      extra: [
        "• Atau kirim pesan langsung (bisa dengan foto chart):",
        "<pre>#journal\nPair: XAUUSD\nType: BUY\nRR: +2.5\nSession: London\nConfluence: FVG + SMT 15m</pre>"
      ].join("\n")
    },
    { key: "plan", title: "🗺 Trading Plan &amp; Disiplin" },
    { key: "market", title: "🕐 Live Killzones &amp; News" },
    { key: "gamification", title: "🏆 Statistik, Rank &amp; Arena" },
    { key: "utility", title: "🛠 Export, Jadwal &amp; Koneksi" }
  ]

  const lines: string[] = ["🏛 <b>ΦARK Telegram Control Center</b>", ""]

  for (const sec of sections) {
    lines.push(`<b>${sec.title}</b>`)
    for (const cmd of COMMAND_CATALOG) {
      if (cmd.group !== sec.key || cmd.adminOnly || cmd.mentorOnly) continue
      for (const h of cmd.helpLines) {
        lines.push(`• ${h}`)
      }
    }
    if (sec.extra) lines.push(sec.extra)
    lines.push("")
  }

  if (opts.isMentor || opts.isAdmin) {
    lines.push("<b>🔐 Mentor &amp; Admin Controls</b>")
    for (const cmd of COMMAND_CATALOG) {
      if (cmd.group !== "admin") continue
      if (cmd.adminOnly && !opts.isAdmin) continue
      if (cmd.mentorOnly && !opts.isMentor) continue
      for (const h of cmd.helpLines) {
        lines.push(`• ${h}`)
      }
    }
    lines.push("")
  }

  lines.push(
    "<b>Tips:</b>",
    "• RR menerima <code>+2</code>, <code>-1</code>, <code>0</code> (BE), atau <code>WIN 2R</code>, <code>LOSS 1R</code>, <code>BE</code>",
    "• Kosongkan RR untuk mencatat posisi sebagai <b>OPEN</b> lalu tutup via /open"
  )

  return lines.join("\n")
}
