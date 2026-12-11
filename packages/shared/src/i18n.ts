import type { Locale } from "./schemas"

export const dictionaries = {
  id: {
    brand: {
      name: "ΦARK",
      tagline: "Satu sistem disiplin Time & Price: peta sesi, eksekusi terukur, tinjauan mentor, dan ritme kolektif."
    },
    nav: {
      memberHub: "Member Hub",
      tradingDeskGroup: "Trading Desk",
      communityArenaGroup: "Komunitas & Arena",
      educationLiveGroup: "Edukasi & Live",
      adminCrm: "Operasi Desk",
      desk: "Command Desk",
      watch: "ΦARK Watch",
      watchHint: "Terminal Makro & Flow",
      sessions: "Killzone & News",
      plans: "Trading Plan",
      playbooks: "Playbook Setup",
      communityPlans: "Plan Komunitas",
      challenges: "Tantangan Mingguan",
      journal: "Jurnal Trading",
      leaderboard: "Leaderboard",
      profile: "Profil & Rank",
      progress: "Profil & Rank",
      schedule: "Jadwal Live",
      library: "Materi Trading",
      settings: "Akun & Koneksi",
      members: "Direktori Member",
      roles: "Role & Bot Mapping",
      reviews: "Antrean Review",
      content: "Kelola Live & Materi",
      syncLogs: "Audit Sync Bot",
      menu: "Menu",
      collapse: "Perkecil sidebar",
      expand: "Perlebar sidebar",
      signOut: "Keluar"
    },
    landing: {
      skipToContent: "Lompat ke konten utama",
      homeAria: "Beranda ΦARK",
      menuOpenAria: "Buka navigasi",
      menuCloseAria: "Tutup navigasi",
      langSwitcherAria: "Pemilih bahasa",
      navPrimaryAria: "Navigasi utama",
      navMobileAria: "Navigasi seluler",
      navFooterAria: "Navigasi footer",
      themeToggleToDarkAria: "Ubah ke tema gelap",
      themeToggleToLightAria: "Ubah ke tema terang",
      navEcosystem: "Terminal & Riset",
      navCurriculum: "Kurikulum Chart",
      navWorkflow: "Jurnal & Review",
      navLibrary: "Sesi Live & Arsip",
      navAutomation: "Discord & Telegram",
      signIn: "Masuk",
      continueDiscord: "Masuk dengan Discord",
      openCommandDesk: "Buka Command Desk",
      headline: "Bongkar Struktur di Balik Chart. Bangun Disiplin dalam Satu Sistem.",
      subheadline:
        "Satu meja kerja Time & Price dari peta rencana sebelum Killzone hingga catatan eksekusi privat, tinjauan mentor, dan bedah chart kolektif.",
      heroPrimaryCta: "Mulai Belajar Gratis",
      heroSecondaryCta: "Masuk dengan Discord",
      heroFootnote:
        "Buku eksekusi privat dan fondasi Time & Price terbuka sejak hari pertama. Pratinjau interaktif ΦARK Terminal (tertunda 45 hari) dan portal ΦARK Research dapat diakses langsung tanpa login.",
      ecoChapterLabel: "EKOSISTEM · INTELIJEN MAKRO & RISET",
      ecoSectionDesc:
        "Selain kurikulum Time & Price dan buku eksekusi, ΦARK mengintegrasikan terminal makro institusional serta portal riset glass-box yang mempublikasikan seluruh formula dan bukti backtest secara terbuka.",
      ecoTerminalBadge: "ΦARK TERMINAL · WATCH.SRIKRESNA.TECH",
      ecoTerminalTitle: "Terminal Makro, Likuiditas & Quant Lintas Aset",
      ecoTerminalDesc:
        "Ruang kerja EOD-first untuk membaca rezim makro AS, aliran likuiditas global, desk institusional, dan kalibrasi risiko portofolio sebelum mengeksekusi rencana swing.",
      ecoTerminalTabsAria: "Pilih modul ΦARK Terminal",
      ecoTerminalTabMacro: "Makro & Kompas",
      ecoTerminalTabDesks: "Meja Institusi",
      ecoTerminalTabQuant: "Quant Workbench",
      ecoTerminalMacroItems: [
        {
          code: "COMPASS v2",
          title: "Master Compass & Kuadran Dalio",
          detail: "Pemetaan rezim pertumbuhan vs inflasi 4 kuadran dengan dekomposisi Shapley R² dan Daily Pulse."
        },
        {
          code: "IMPACT 39",
          title: "Matriks 39 Aset & Daily Action Sheet",
          detail: "Kalibrasi bias lintas logam, kripto, indeks AS, FX mayor, dan DXY dengan guard anti-overfit ketat."
        },
        {
          code: "REGIME",
          title: "Sector Clock, Fiskal G8 & Dollar Smile",
          detail: "Kerangka makro siklus sektor, divergensi fiskal IMF WEO CAPB, dan rezim volatilitas dolar."
        }
      ],
      ecoTerminalDesksItems: [
        {
          code: "PLUMBING",
          title: "Treasury Plumbing & Vol Surface",
          detail: "Likuiditas bersih Fed, TGA/RRP, struktur tenor yield curve, dan permukaan volatilitas obligasi."
        },
        {
          code: "G8 FX · CB",
          title: "Meja FX G8 & Bank Sentral",
          detail: "Jalur suku bunga kebijakan G8, spread imbal hasil riil, dan arus dolar kedaulatan global."
        },
        {
          code: "CRYPTO · COMM",
          title: "Kripto Institusional & Komoditas Fisik",
          detail: "Posisi opsi Deribit, metrik on-chain, likuidasi, serta persediaan fisik energi dan logam."
        }
      ],
      ecoTerminalQuantItems: [
        {
          code: "ANALOGUES",
          title: "Arsip Rezim Historis & Risiko Sistemik",
          detail: "Pencocokan analog rezim historis, deteksi gelembung BSADF, korelasi lintas aset, dan PCA."
        },
        {
          code: "EVENT LAB",
          title: "Event-Study CAR, DJKS Jump & Nowcast",
          detail: "Analisis dampak rilis CPI/NFP/FOMC, skenario pra-event, dan nowcast PIT transparan."
        },
        {
          code: "CRO · GEX",
          title: "Posisi GEX/CTA & Kontrol Risiko CRO",
          detail: "Estimasi eksposur gamma/CTA, stress testing portofolio, dan ukuran posisi berbasis volatilitas."
        }
      ],
      ecoTerminalMetrics: [
        { value: "30", label: "Workspace Analitik" },
        { value: "39", label: "Aset Terkalibrasi" },
        { value: "45H", label: "Pratinjau Tertunda" },
        { value: "EOD", label: "Protokol PIT" }
      ],
      ecoTerminalPreviewCta: "Buka Pratinjau Interaktif",
      ecoTerminalLiveCta: "Buka Terminal Live",
      ecoTerminalPreviewNote: "Dataset historis beku tertunda 45 hari · Read-only · Tanpa login",
      ecoResearchBadge: "ΦARK RESEARCH · RESEARCH.SRIKRESNA.TECH",
      ecoResearchTitle: "Portal Riset Glass-Box & Audit Empiris",
      ecoResearchDesc:
        "Tidak ada kotak hitam. Setiap rumus indikator, hierarki sumber data, hasil backtest Point-in-Time (1973–2026), hingga batasan data dipublikasikan terbuka untuk diverifikasi siapa saja.",
      ecoResearchPillars: [
        {
          tag: "FILOSOFI",
          title: "Arsitektur Glass-Box & Fondasi Dari Nol",
          detail: "Penjelasan konsep makro dan kuantitatif dari nol beserta garis keturunan setiap angka.",
          path: "start-here/glass-box/"
        },
        {
          tag: "BACKTEST PIT",
          title: "Hasil Empiris 1973–2026 & Fast Bias 1–5H",
          detail: "Protokol anti look-ahead ketat (RQ-01a–RQ-05) tanpa p-hacking.",
          path: "backtest/results/"
        },
        {
          tag: "FORMULA",
          title: "Model Aktif, Parameter & Glosarium Lengkap",
          detail: "Dokumentasi Master Compass v2, IMPACT Matrix, Shapley R², dan glosarium bilingual.",
          path: "models/master-compass/"
        },
        {
          tag: "TATA KELOLA",
          title: "Katalog Sumber Tier 0–2 & Jebakan Data",
          detail: "Transparansi jeda rilis data resmi, jendela lisensi, dan batasan sistem yang diketahui.",
          path: "governance/data-catalog/"
        }
      ],
      ecoResearchCta: "Jelajahi ΦARK Research",
      ecoLoopLabel: "ALUR TERPADU ΦARK",
      ecoLoopSteps: [
        { step: "01", name: "ΦARK Research", role: "Verifikasi rumus, sumber data & bukti PIT" },
        { step: "02", name: "ΦARK Terminal", role: "Baca rezim makro, likuiditas & konteks aset" },
        { step: "03", name: "ΦARK Hub", role: "Rencanakan sesi, eksekusi & evaluasi mentor" }
      ],
      previewDeskTitle: "Meja Observasi ΦARK",
      previewTabsAria: "Mode pratinjau ruang kerja",
      previewStatusLabel: "Sinkron Aktif",
      previewTabJournal: "Jurnal & Candle",
      previewTabCalendar: "Sesi Live",
      previewTabLibrary: "Jalur Studi",
      previewJournalSymbol: "XAUUSD · LONG · PO3",
      previewJournalSession: "Sesi London · OLHC Sweep & Ekspansi",
      previewJournalResult: "+2.40R",
      previewJournalEntryLabel: "Entry",
      previewJournalStopLabel: "Stop",
      previewJournalTargetLabel: "Target",
      previewJournalStatePrivate: "Privat",
      previewJournalStateSubmitted: "Antrean Mentor",
      previewJournalStateReviewed: "Terevaluasi",
      previewJournalStepAria: "Ubah tahap tinjauan eksekusi",
      previewJournalAdvanceCta: "Tahap Berikut",
      previewJournalNotePrivate:
        "Tersimpan privat di buku eksekusimu. Rapikan tesis Time & Price sebelum mengajukan tinjauan mentor.",
      previewJournalNoteSubmitted:
        "Terkunci di antrean mentor. Menunggu penilaian disiplin eksekusi dan catatan struktur.",
      previewJournalNoteReviewed:
        "Sabar menunggu sweep likuiditas di bawah Open sebelum masuk pada konfirmasi ekspansi.",
      previewJournalMentorScore: "Skor Disiplin: 4 dari 5",
      previewJournalDmCue: "Notifikasi DM terkirim ke Discord & Telegram",
      previewCalendarLiveBadge: "SESI LIVE",
      previewCalendarSessionTitle: "Bedah Time & Price, Siklus Mingguan & Q&A Chart",
      previewCalendarMeta: "Telegram · Discord · Google Meet",
      previewCalendarCountdown: "Mulai dalam 01j 24m",
      previewCalendarTimelineNodes: ["Briefing", "Bedah Live", "Q&A Chart", "Link GDrive"] as const,
      previewCalendarReminder:
        "Pengingat dikirim 1 jam sebelum sesi dan saat ruang Telegram, Discord, atau Google Meet dibuka.",
      previewCalendarArchiveLabel: "Rekaman Sesi via Google Drive",
      previewCalendarArchiveCue: "Link GDrive",
      previewLibraryTag: "Progres Studi Desk",
      previewLibraryRoleAria: "Pratinjau tahap studi desk",
      previewLibraryRoleFree: "Tahap Fondasi",
      previewLibraryRoleMember: "Tahap Mendalam",
      previewLibraryItemPlaybook: "Fondasi: Time & Price, OLHC/OHLC, dan PO3",
      previewLibraryItemVideo: "Bedah Rekaman: Quarterly Theory & CRT di GDrive",
      previewLibraryItemPdf: "Catatan Riset: Market Maker X Model & Time Liquidity",
      previewLibraryAccessOpen: "Terbuka",
      previewLibraryAccessLocked: "Terbuka Sesuai Progres",
      currChapterLabel: "TIME & PRICE · ARSITEKTUR",
      currSectionTitle: "Bahasa Waktu, Likuiditas, dan Pembentukan Candle.",
      currSectionDesc:
        "Bukan menebak arah harga. Setiap sesi dibaca lewat jendela waktu, siklus kuartalan, dan likuiditas di balik pembentukan candle.",
      currTabsAria: "Pilih materi kurikulum trading",
      currPlay: "Putar",
      currPause: "Jeda",
      currPlayAria: "Putar animasi materi",
      currPauseAria: "Jeda animasi materi",
      currOlhcTitle: "OLHC & OHLC Time",
      currOlhcSub: "O → L (Cari Peluang) → H (Ekspansi) → C",
      currOlhcDesc:
        "Setiap candle bercerita lewat waktu. Pada candle bullish (OLHC), Open membuka sesi, Low membentuk manipulasi untuk mencari peluang terbaik, High mendorong ekspansi utama, lalu Close mengunci struktur.",
      currOlhcSteps: ["Open · Pembukaan", "L/H · Cari Peluang", "Ekspansi Utama", "Close · Penutupan"] as const,
      currPo3Title: "Power of Three (PO3)",
      currPo3Sub: "Akumulasi · Manipulasi · Distribusi",
      currPo3Desc:
        "Harga bergerak dalam tiga babak yang selaras dengan waktu sesi: Akumulasi di sekitar Open, Manipulasi (Judas Swing) untuk menyapu likuiditas, lalu Distribusi menuju target ekspansi.",
      currPo3Steps: ["I · Akumulasi", "II · Manipulasi", "III · Distribusi"] as const,
      currTimePriceTitle: "Time & Price · Range · Cycle · Liquidity",
      currTimePriceSub: "Time Range · Time Cycle · Time Liquidity",
      currTimePriceDesc:
        "Harga tanpa waktu hanyalah kebisingan. Kita memetakan Time Range sesi, proyeksi harmonik Time Cycle, dan titik Time Liquidity tempat pasar menjemput order sebelum berbalik arah.",
      currTimePriceSteps: ["Time Range", "Time Cycle", "Time Liquidity", "Konvergensi"] as const,
      currQuarterlyTitle: "Quarterly Theory",
      currQuarterlySub: "Pembagian 4 Rentang Waktu · Q1–Q4",
      currQuarterlyDesc:
        "Pembagian setiap rentang waktu menjadi 4 kuartal fraktal yang sama besar dari tahunan, bulanan, mingguan, harian hingga 90 menit. Tidak terpaku pada pola tunggal seperti AMDX atau XAMD, melainkan membaca transisi waktu dan perilaku harga di tiap kuartal.",
      currQuarterlySteps: ["Q1 · Kuartal Pertama", "Q2 · Kuartal Kedua", "Q3 · Kuartal Ketiga", "Q4 · Kuartal Keempat"] as const,
      currCrtTitle: "Candle Range Theory (CRT)",
      currCrtSub: "Rentang Candle · Sapuan Ujung · Ekspansi",
      currCrtDesc:
        "Satu candle referensi mendefinisikan rentang High, 50% Equilibrium, dan Low. Ketika candle berikutnya menyapu ujung rentang lalu kembali masuk, ekspansi menuju sisi berlawanan menjadi fokus utama.",
      currCrtSteps: ["I · Rentang CRT", "II · Sapuan & Reclaim", "III · Ekspansi Target"] as const,
      currMmxmTitle: "Market Maker X Model (MMXM)",
      currMmxmSub: "Konsolidasi Awal · SMR · Ekspansi LRLR",
      currMmxmDesc:
        "Peta utuh siklus beli (MMBM) dan jual (MMSM): harga turun terstruktur dari konsolidasi awal menuju pool likuiditas, memicu Smart Money Reversal (SMR), lalu kembali menyapu konsolidasi awal.",
      currMmxmSteps: ["Konsolidasi Awal", "Smart Money Reversal", "Re-Akumulasi", "Target LRLR"] as const,
      currLblOpen: "OPEN",
      currLblOpportunity: "Cari Peluang",
      currLblExpansion: "Ekspansi",
      currLblClose: "Close",
      currLblHtfCandle: "CANDLE HTF",
      currLblLtfPath: "JALUR WAKTU LTF",
      currLblAcc: "Akumulasi",
      currLblManip: "Manipulasi",
      currLblDist: "Distribusi",
      currLblCont: "Kelanjutan",
      currLblTrueOpen: "TRUE OPEN",
      currLblSweep: "SAPUAN LIKUIDITAS",
      currLblTimeRange: "TIME RANGE",
      currLblTimeCycle: "SIKLUS",
      currLblTimeLiq: "TIME LIQUIDITY",
      currLblConverge: "TIME × PRICE",
      currLblCrtHigh: "CRT HIGH · TARGET",
      currLblEq: "EQUILIBRIUM",
      currLblCrtLow: "CRT LOW · PURGE",
      currLblRange: "Rentang",
      currLblPurge: "Sapuan",
      currLblOrigConsol: "KONSOLIDASI AWAL",
      currLblSmr: "SMR · REVERSAL",
      currLblReacc: "RE-AKUMULASI",
      currLblTarget: "TARGET LRLR",
      workflowChapterLabel: "DISIPLIN · EVALUASI",
      workflowSectionTitle: "Buku Eksekusi Jujur dalam Satu Siklus Evaluasi.",
      workflowSectionDesc:
        "Setiap catatan eksekusi memisahkan rencana dari impuls, lalu diuji ulang bersama mentor dan rekan desk.",
      moduleJournalTitle: "Buku Eksekusi Privat & Tinjauan Mentor",
      moduleJournalDesc:
        "Entry, stop, target, konteks sesi, dan tangkapan chart tersimpan privat di bukumu. Saat siap dievaluasi, satu entri langsung masuk ke antrean mentor untuk dinilai disiplinnya.",
      moduleJournalPoints: [
        "Privat secara default sampai kamu mengajukannya ke antrean mentor",
        "Kurva R-multiple, ekspektasi sesi, dan kalender P&L terbentuk otomatis dari buku eksekusi",
        "Skor disiplin dan catatan tertulis mentor terkirim langsung ke Discord dan Telegram"
      ],
      journalSchematicAria: "Grafik candlestick nyata untuk inspeksi entry, stop, dan target",
      journalPinAria: "Pilih titik evaluasi pada grafik candlestick",
      journalPin1Label: "Entry",
      journalPin1Title: "Titik I · Validasi Entry & Waktu",
      journalPin1Detail: "Masuk setelah sapuan likuiditas sesi dan konfirmasi perpindahan struktur di atas Open.",
      journalPin2Label: "Stop",
      journalPin2Title: "Titik II · Batas Invalidation",
      journalPin2Detail: "Stop diletakkan rapi di bawah titik sapuan manipulasi tanpa menggeser risiko.",
      journalPin3Label: "Target",
      journalPin3Title: "Titik III · Ekspansi Target",
      journalPin3Detail: "Realisasi profit bertahap di area likuiditas sisi lawan sesuai rencana awal.",
      mentorChatTitle: "Diskusi & Tinjauan Mentor",
      mentorChatDesc:
        "Setiap entri dari buku eksekusi bisa diajukan ke mentor untuk membedah waktu masuk, sapuan likuiditas, dan batas invalidation dalam satu alur.",
      mentorChatMessages: [
        {
          sender: "trader",
          text: "baru kirim jurnal EURUSD sesi London, entry-nya terlalu cepat ga ya?"
        },
        {
          sender: "mentor",
          text: "cek low Q2 tadi, sudah sapu likuiditas Asia dulu kan?"
        },
        {
          sender: "trader",
          text: "sudah, baru masuk setelah reclaim di atas Open"
        },
        {
          sender: "mentor",
          text: "rapi. stop di bawah sweep sudah pas, skor disiplin 4/5 terkirim ke DM"
        }
      ],
      liveChapterLabel: "RUANG LIVE · PERTUMBUHAN",
      moduleScheduleTitle: "Sesi Live Rutin & Arsip Rekaman",
      moduleScheduleDesc:
        "Bedah pasar berlangsung rutin di Telegram, Discord, dan Google Meet. Rekaman setiap sesi tersimpan rapi di arsip Google Drive.",
      scheduleTabsAria: "Mode jadwal sesi",
      scheduleTabUpcoming: "Jadwal Live",
      scheduleTabRecordings: "Arsip Google Drive",
      scheduleLiveTitle: "Bedah Time Liquidity & Rencana Sesi London",
      scheduleLiveHost: "Ruang Live: Telegram · Discord · Google Meet",
      scheduleLiveAction: "Ruang Dibuka",
      scheduleNext1Title: "Klinik Jurnal & Evaluasi Disiplin Mingguan",
      scheduleNext1Time: "Besok · 19:30 WIB · Discord & Google Meet",
      scheduleNext2Title: "Pemetaan Quarterly Theory & Sesi New York",
      scheduleNext2Time: "Jumat · 20:00 WIB · Telegram & Discord",
      scheduleRec1Title: "Rekaman: Membaca OLHC & PO3 Saat Volatilitas Tinggi",
      scheduleRec1Meta: "42 menit · Tautan Google Drive",
      scheduleRec2Title: "Rekaman: Bedah Kasus MMXM & Candle Range Theory",
      scheduleRec2Meta: "58 menit · Tautan Google Drive",
      scheduleDriveCue: "GDrive",
      moduleLibraryTitle: "Arsip Studi yang Terbuka Sesuai Progresmu",
      moduleLibraryDesc:
        "Materi fondasi Time & Price terbuka sejak hari pertama. Arsip riset lanjutan dan bedah kasus terbuka bertahap mengikuti konsistensi jurnal dan kehadiranmu di desk.",
      libraryFormatPlaybook: "Playbook",
      libraryFormatVideo: "Rekaman GDrive",
      libraryFormatPdf: "Catatan Riset",
      libraryItem4Title: "Fondasi: Mengenal Time Cycle & Jendela Sesi Harian",
      syncChapterLabel: "SINKRON · KOMUNITAS",
      syncSectionTitle: "Terhubung Langsung ke Discord dan Telegram Desk.",
      syncSectionDesc:
        "Akun web, kanal Discord, dan grup Telegram bergerak dalam satu sinkronisasi. Pengingat sesi, akses ruang diskusi, dan catatan mentor hadir di tempat kamu beraktivitas.",
      syncFlowAria: "Diagram alur sinkronisasi akun ke Discord dan Telegram",
      syncNodeWebLabel: "Akun Web ΦARK",
      syncNodeWebMeta: "Jurnal & Progres Studi",
      syncNodeHubLabel: "Sinkron Desk",
      syncNodeHubMeta: "Kanal & Notifikasi Otomatis",
      syncDiscordMobileTitle: "Bot Discord",
      syncTelegramMobileTitle: "Bot Telegram",
      syncTelegramSvgMeta: "/verify · undangan 24 jam · DM",
      syncTelegramMobileMeta: "/verify · 24 jam",
      syncDiscordTitle: "Koneksi & Kanal Discord",
      syncDiscordDesc:
        "Masuk lewat Discord OAuth. Akses kanal diskusi tersinkron otomatis dan catatan evaluasi mentor terkirim lewat DM.",
      syncTelegramTitle: "Verifikasi & Grup Telegram",
      syncTelegramDesc:
        "Buat kode verifikasi di Akun & Koneksi lalu kirim /verify ke Bot Telegram ΦARK untuk menerima tautan grup sekali pakai (24 jam).",
      syncCommandsLabel: "Perintah Bot Dua Arah",
      syncCommandTabsAria: "Pilih perintah bot untuk pratinjau",
      syncCmdStatusDesc: "Cek status koneksi akun, progres studi, dan ringkasan buku eksekusi terbaru",
      syncCmdScheduleDesc: "Lihat jadwal sesi live Telegram, Discord, dan Google Meet terdekat",
      syncCmdLogDesc: "Catat eksekusi cepat langsung dari chat Discord atau Telegram ke buku eksekusi web",
      syncCmdVerifyDesc: "Tautkan akun Telegram ke profil ΦARK menggunakan kode verifikasi 10 menit",
      syncCmdStatusOutput: "Akun Terhubung · Discord & Telegram Aktif · Buku Eksekusi Siap",
      syncCmdScheduleOutput: "Berikutnya: Bedah Time Liquidity Sesi London (19:30 WIB · Discord & GMeet)",
      syncCmdLogOutput: "Draft eksekusi tersimpan ke Buku Eksekusi sebagai Privat. Buka detail untuk lampiran chart.",
      syncCmdVerifyOutput: "Kode verifikasi terkonfirmasi. Tautan undangan grup sekali pakai (24 jam) telah dikirim.",
      ctaChapterLabel: "AKSES · GABUNG ΦARK",
      ctaHeadline: "Masuk ke Satu Meja Kerja. Baca Chart Lebih Jernih.",
      ctaDesc:
        "Mulai dengan buku eksekusi privat dan materi fondasi Time & Price, atau masuk lewat Discord bila kamu sudah tergabung di desk.",
      ctaPrimary: "Mulai Belajar Gratis",
      ctaSecondary: "Masuk ke Desk",
      faqChapterLabel: "INFO · PERTANYAAN",
      faqTitleLead: "Pertanyaan,",
      faqTitleItalic: "terjawab.",
      faqDesc:
        "Jawaban ringkas mengenai sistem studi Time & Price, privasi buku eksekusi, dan jadwal bedah live.",
      faqItems: [
        {
          tag: "Kurikulum",
          q: "Apa saja yang dipelajari di dalam sistem ΦARK?",
          a: "Fokus utama kita adalah membaca bahasa Time & Price di balik chart: OLHC/OHLC Time, Power of Three (PO3), Time Range, Time Cycle, Time Liquidity, Quarterly Theory sebagai pembagian 4 rentang waktu, Candle Range Theory (CRT), hingga Market Maker X Model (MMXM)."
        },
        {
          tag: "Sesi Live",
          q: "Di mana sesi live diadakan dan bagaimana akses rekamannya?",
          a: "Sesi live rutin berjalan di Telegram, Discord, dan Google Meet dengan pengingat 1 jam sebelum mulai. Jika berhalangan hadir, rekaman sesi tersimpan rapi melalui tautan Google Drive agar bisa kamu pelajari ulang kapan saja."
        },
        {
          tag: "Jurnal",
          q: "Apakah catatan jurnal trading saya terlihat oleh member lain?",
          a: "Tidak. Setiap catatan eksekusi bersifat privat secara default dan hanya kamu yang bisa melihatnya. Kamu yang menentukan kapan sebuah trade diajukan ke antrean mentor untuk mendapatkan skor disiplin dan catatan evaluasi."
        },
        {
          tag: "Terminal & Riset",
          q: "Bagaimana peran ΦARK Terminal dan ΦARK Research di ekosistem ini?",
          a: "ΦARK Research (research.srikresna.tech) adalah portal dokumentasi glass-box terbuka yang memuat seluruh rumus, studi backtest Point-in-Time 1973–2026, dan katalog sumber data. ΦARK Terminal (watch.srikresna.tech) adalah terminal makro & quant lintas aset yang bisa dicoba publik lewat Pratinjau Interaktif tertunda 45 hari, sementara data live penuh tersedia bagi member aktif."
        },
        {
          tag: "Desk",
          q: "Bagaimana cara mengakses materi dan ruang studi lanjutan?",
          a: "Akun gratis langsung membuka buku eksekusi privat dan materi fondasi Time & Price. Seiring konsistensi mencatat, hadir di sesi live, dan bertumbuh bersama desk, ruang studi serta arsip riset lanjutan terbuka secara bertahap."
        }
      ],
      navFaq: "FAQ",
      footerRiskNote:
        "Trading pasar finansial mengandung risiko tinggi. Seluruh materi, jurnal, dan sesi bedah chart di ΦARK ditujukan murni untuk edukasi, riset bersama, dan pengembangan disiplin pribadi, bukan sinyal atau nasihat investasi.",
      footerNavTerminal: "ΦARK Terminal",
      footerNavResearch: "ΦARK Research",
      footerNavLogin: "Masuk",
      footerNavRegister: "Daftar Gratis"
    },
    auth: {
      loginTitle: "Masuk ke ΦARK",
      loginSubtitle: "Masuk ke meja kerja Time & Price, buku eksekusi, dan jadwal sesi live.",
      registerTitle: "Daftar Akun Gratis",
      registerSubtitle: "Langsung aktif untuk buku eksekusi privat dan materi fondasi Time & Price.",
      email: "Email",
      password: "Kata Sandi",
      fullName: "Nama Lengkap",
      submitLogin: "Masuk ke Desk",
      submitRegister: "Buat Akun Gratis",
      orEmail: "atau gunakan email",
      noAccount: "Belum punya akun?",
      haveAccount: "Sudah punya akun?",
      switchToRegister: "Daftar Gratis",
      switchToLogin: "Masuk sekarang",
      colophon: "Akses awal mencakup buku eksekusi privat dan pustaka fondasi Time & Price. Pembaruan role dikelola tim Operasi Desk."
    },
    desk: {
      title: "Command Desk",
      linkBannerTitle: "Tautkan Telegram untuk pengingat sesi live dan undangan grup otomatis.",
      linkBannerAction: "Buat Kode /verify",
      nextLive: "Sesi Live Terdekat",
      liveNow: "Sedang Live",
      joinSession: "Gabung Sesi Live",
      viewSchedule: "Lihat Semua Jadwal",
      noUpcomingLive: "Belum ada sesi live terjadwal untuk role kamu saat ini.",
      monthlyEdge: "Ringkasan Performa",
      netR: "Total R",
      winrate: "Winrate",
      loggedTrades: "Total Trade",
      logNewTrade: "Catat Trade Baru",
      equityCurveTitle: "Kurva Ekuitas Kumulatif (R-Multiple)",
      recentTradesTitle: "Eksekusi Terbaru",
      openLedger: "Buka Jurnal Lengkap",
      emptyTradesTitle: "Belum ada eksekusi tercatat",
      emptyTradesDesc: "Catat eksekusi pertamamu beserta chart multi-timeframe untuk mulai membentuk kurva R."
    },
    journal: {
      title: "Jurnal Trading",
      ledgerTab: "Buku Eksekusi",
      analyticsTab: "Analitik",
      logTrade: "Catat Trade",
      allAssets: "Semua Futures",
      forexAsset: "Forex",
      commoditiesAsset: "Commodities",
      indicesAsset: "Indices",
      cryptoAsset: "Crypto",
      futuresTag: "Futures",
      biasLabel: "Bias",
      biasPlaceholder: "Arah utama HTF, struktur mingguan/harian, dan alasan bias...",
      narrativeLabel: "Narrative",
      narrativePlaceholder: "Cerita Time & Price, posisi kuartal, dan draw on liquidity...",
      confluenceLabel: "Confluence",
      confluencePlaceholder: "OLHC/OHLC, PO3, CRT, MMXM, Time Cycle, sweep, atau PD array...",
      executionPsychologyLabel: "Execution Psychology",
      executionPsychologyPlaceholder: "Kondisi mental saat menunggu dan eksekusi: sabar, disiplin, atau impulsif...",
      postExecutionNotesLabel: "Post-Execution Notes",
      postExecutionNotesPlaceholder: "Evaluasi setelah trade selesai: apa yang berjalan baik dan perlu diperbaiki...",
      allStatus: "Semua Status",
      statusPrivate: "Privat",
      statusSubmitted: "Menunggu Review",
      statusReviewed: "Sudah Direview",
      savePrivate: "Simpan Jurnal Privat",
      saveAndSubmit: "Simpan & Ajukan Review Mentor",
      submitForReview: "Ajukan Review Mentor",
      chartsTitle: "Lampiran Chart (HTF · MTF · LTF)",
      uploadPrompt: "Pilih, seret, atau tempel (Ctrl+V) tangkapan chart untuk HTF, MTF, dan LTF.",
      uploadHint: "Tangkapan chart dikompres otomatis ke WebP tajam (maks. 2560px).",
      grid2: "Grid 2 Kolom",
      grid3: "Grid 3 Kolom",
      singleView: "Fokus Tunggal",
      mentorReviewTitle: "Ulasan Mentor",
      noReviewYet: "Entri ini masih privat. Ajukan ke antrean mentor bila siap dievaluasi.",
      submittedWaiting: "Sudah masuk antrean review mentor. Notifikasi akan dikirim saat ulasan selesai.",
      disciplineScore: "Skor Disiplin Eksekusi",
      calendarTitle: "Kalender P&L Harian",
      assetBreakdownTitle: "Performa per Kelas Aset"
    },
    schedule: {
      title: "Jadwal Sesi Live",
      upcomingTab: "Akan Datang",
      recordingsTab: "Arsip Rekaman",
      joinNow: "Masuk ke Sesi",
      watchRecording: "Tonton Rekaman",
      lockedRole: "Terkunci oleh Role",
      emptyUpcoming: "Belum ada jadwal sesi live mendatang. Cek kembali secara berkala atau aktifkan bot Telegram.",
      emptyRecordings: "Belum ada arsip rekaman sesi yang tersedia."
    },
    library: {
      title: "Materi Trading",
      searchPlaceholder: "Cari materi atau topik...",
      allFormats: "Semua Format",
      article: "Playbook",
      video: "Video",
      pdf: "PDF",
      openResource: "Buka Materi",
      downloadPdf: "Unduh PDF",
      lockedHint: "Materi ini terbuka pada tahap role lanjutan. Hubungi Operasi Desk untuk pembaruan akses.",
      emptyLibrary: "Belum ada materi yang cocok dengan filter pencarianmu."
    },
    settings: {
      title: "Akun & Koneksi",
      activeMembership: "Status Keanggotaan Aktif",
      integrations: "Koneksi Discord & Telegram",
      discordLabel: "Discord",
      telegramLabel: "Telegram",
      connected: "Terhubung",
      notConnected: "Belum terhubung",
      generateCode: "Buat Kode Verifikasi Telegram",
      verifyInstruction: "Kirim perintah berikut ke Bot Telegram ΦARK dalam 10 menit:",
      preferences: "Preferensi Tampilan",
      language: "Bahasa Antarmuka",
      theme: "Tema Warna"
    },
    admin: {
      membersTitle: "Direktori Member",
      searchMembers: "Cari nama, email, handle Discord atau Telegram...",
      assignRole: "Ubah Role",
      forceResync: "Sinkron Ulang Bot",
      rolesTitle: "Manajemen Role & Mapping Bot",
      createRole: "Buat Role Baru",
      reviewsTitle: "Antrean Review Mentor",
      pendingQueue: "Menunggu Review",
      reviewedQueue: "Selesai Direview",
      publishFeedback: "Kirim Ulasan Mentor",
      notifyMemberDm: "Kirim notifikasi ke Discord / Telegram DM member",
      contentTitle: "Kelola Jadwal Live & Materi",
      createLive: "Tambah Jadwal Live",
      createResource: "Tambah Materi",
      announceOnPublish: "Umumkan otomatis ke Discord & Telegram saat dipublikasi",
      syncLogsTitle: "Operasional Bot & Audit Sync",
      failedJobs: "Job Gagal Memerlukan Tindakan",
      retryNow: "Coba Ulang",
      recentStream: "Riwayat Sinkronisasi Terbaru"
    },
    common: {
      loading: "Menyelaraskan ritme desk",
      retry: "Coba Lagi",
      save: "Simpan",
      cancel: "Batal",
      delete: "Hapus",
      edit: "Ubah",
      close: "Tutup",
      back: "Kembali",
      errorGeneric: "Terjadi kendala saat menghubungi server. Periksa koneksi lalu coba lagi."
    }
  },
  en: {
    brand: {
      name: "ΦARK",
      tagline: "One Time & Price discipline system: session plans, measured execution, mentor review, and collective rhythm."
    },
    nav: {
      memberHub: "Member Hub",
      tradingDeskGroup: "Trading Desk",
      communityArenaGroup: "Community & Arena",
      educationLiveGroup: "Education & Live",
      adminCrm: "Desk Ops",
      desk: "Command Desk",
      watch: "ΦARK Watch",
      watchHint: "Macro & Flow Terminal",
      sessions: "Killzones & News",
      plans: "Trading Plans",
      playbooks: "Playbooks",
      communityPlans: "Community Plans",
      challenges: "Weekly Challenges",
      journal: "Trading Journal",
      leaderboard: "Leaderboard",
      profile: "Profile & Rank",
      progress: "Profile & Rank",
      schedule: "Live Schedule",
      library: "Resource Library",
      settings: "Account & Links",
      members: "Member Directory",
      roles: "Roles & Bot Map",
      reviews: "Mentor Queue",
      content: "Live & Resources",
      syncLogs: "Bot Sync Audit",
      menu: "Menu",
      collapse: "Collapse sidebar",
      expand: "Expand sidebar",
      signOut: "Sign Out"
    },
    landing: {
      skipToContent: "Skip to main content",
      homeAria: "ΦARK Home",
      menuOpenAria: "Open navigation",
      menuCloseAria: "Close navigation",
      langSwitcherAria: "Language switcher",
      navPrimaryAria: "Primary",
      navMobileAria: "Mobile navigation",
      navFooterAria: "Footer navigation",
      themeToggleToDarkAria: "Switch to dark theme",
      themeToggleToLightAria: "Switch to light theme",
      navEcosystem: "Terminal & Research",
      navCurriculum: "Chart Curriculum",
      navWorkflow: "Journal & Review",
      navLibrary: "Live & Archive",
      navAutomation: "Discord & Telegram",
      signIn: "Sign In",
      continueDiscord: "Continue with Discord",
      openCommandDesk: "Open Command Desk",
      headline: "Read the Structure Behind the Chart. Build Discipline in One System.",
      subheadline:
        "One Time & Price desk connecting pre-session plans, Killzone timing, private execution logs, mentor review, and live collective breakdowns.",
      heroPrimaryCta: "Start Learning Free",
      heroSecondaryCta: "Continue with Discord",
      heroFootnote:
        "Private execution logs and Time & Price foundations open on day one. The 45-day delayed ΦARK Terminal preview and open ΦARK Research portal are accessible immediately without login.",
      ecoChapterLabel: "ECOSYSTEM · MACRO INTELLIGENCE & RESEARCH",
      ecoSectionDesc:
        "Beyond the Time & Price curriculum and execution ledger, ΦARK unifies an institutional macro terminal with an open glass-box research portal publishing every formula and empirical backtest.",
      ecoTerminalBadge: "ΦARK TERMINAL · WATCH.SRIKRESNA.TECH",
      ecoTerminalTitle: "Institutional Macro, Liquidity & Cross-Asset Terminal",
      ecoTerminalDesc:
        "An EOD-first analytical workspace for reading US macro regimes, global liquidity flows, institutional desks, and portfolio risk calibration before executing swing plans.",
      ecoTerminalTabsAria: "Select ΦARK Terminal module",
      ecoTerminalTabMacro: "Macro & Compass",
      ecoTerminalTabDesks: "Institutional Desks",
      ecoTerminalTabQuant: "Quant Workbench",
      ecoTerminalMacroItems: [
        {
          code: "COMPASS v2",
          title: "Master Compass & Dalio Quadrant",
          detail: "4-quadrant growth vs inflation regime mapping with Shapley R² attribution and Daily Pulse."
        },
        {
          code: "IMPACT 39",
          title: "39-Asset IMPACT Matrix & Action Sheet",
          detail: "Cross-asset bias calibration across metals, crypto, US indices, FX majors, and DXY with strict anti-overfit guards."
        },
        {
          code: "REGIME",
          title: "Sector Clock, G8 Fiscal & Dollar Smile",
          detail: "Business-cycle sector rotation, IMF WEO CAPB fiscal divergence, and dollar volatility regimes."
        }
      ],
      ecoTerminalDesksItems: [
        {
          code: "PLUMBING",
          title: "Treasury Plumbing & Vol Surface",
          detail: "Fed net liquidity, TGA/RRP balances, yield-curve tenor structure, and rates volatility surface."
        },
        {
          code: "G8 FX · CB",
          title: "G8 FX & Central Banks Desk",
          detail: "G8 policy rate paths, real yield differentials, and global sovereign dollar flows."
        },
        {
          code: "CRYPTO · COMM",
          title: "Crypto Institutional & Physical Commodities",
          detail: "Deribit options positioning, on-chain & liquidation telemetry, plus physical energy and metals stocks."
        }
      ],
      ecoTerminalQuantItems: [
        {
          code: "ANALOGUES",
          title: "Historical Regime Analogues & Systemic Risk",
          detail: "Point-in-time historical regime matching, BSADF bubble diagnostics, cross-asset correlations, and PCA."
        },
        {
          code: "EVENT LAB",
          title: "Event-Study CAR, DJKS Jump & Nowcast",
          detail: "CPI/NFP/FOMC release impact studies, pre-event scenario trees, and transparent PIT nowcasts."
        },
        {
          code: "CRO · GEX",
          title: "GEX/CTA Positioning & CRO Risk Controls",
          detail: "Gamma/CTA exposure inference, portfolio stress testing, and volatility-adjusted position sizing."
        }
      ],
      ecoTerminalMetrics: [
        { value: "30", label: "Analytical Workspaces" },
        { value: "39", label: "Mapped Assets" },
        { value: "45D", label: "Delayed Preview" },
        { value: "EOD", label: "PIT Calibration" }
      ],
      ecoTerminalPreviewCta: "Launch Interactive Preview",
      ecoTerminalLiveCta: "Open Live Terminal",
      ecoTerminalPreviewNote: "Frozen 45-day delayed historical dataset · Read-only · No login required",
      ecoResearchBadge: "ΦARK RESEARCH · RESEARCH.SRIKRESNA.TECH",
      ecoResearchTitle: "Open Glass-Box Research & Empirical Audit Portal",
      ecoResearchDesc:
        "Zero black boxes. Every active formula, source hierarchy, 1973–2026 Point-in-Time backtest study, and known data boundary is published openly for independent verification.",
      ecoResearchPillars: [
        {
          tag: "PHILOSOPHY",
          title: "Glass-Box Architecture & First-Principles Guides",
          detail: "Macro and quantitative concepts explained from scratch with full provenance for every metric.",
          path: "start-here/glass-box/"
        },
        {
          tag: "PIT BACKTEST",
          title: "1973–2026 & 1–5D Empirical PIT Results",
          detail: "Strict anti-look-ahead studies (RQ-01a–RQ-05) with disciplined p-hacking rejection.",
          path: "backtest/results/"
        },
        {
          tag: "FORMULAS",
          title: "Active Models, Parameters & Complete Glossary",
          detail: "Full specifications for Master Compass v2, IMPACT Matrix, Shapley R², and bilingual glossary.",
          path: "models/master-compass/"
        },
        {
          tag: "GOVERNANCE",
          title: "Tier 0–2 Source Catalog & Known Data Traps",
          detail: "Transparent official release lags, license windows, and documented system boundaries.",
          path: "governance/data-catalog/"
        }
      ],
      ecoResearchCta: "Explore ΦARK Research",
      ecoLoopLabel: "UNIFIED ΦARK LOOP",
      ecoLoopSteps: [
        { step: "01", name: "ΦARK Research", role: "Verify formulas, sources & PIT evidence" },
        { step: "02", name: "ΦARK Terminal", role: "Read macro regimes, liquidity & asset context" },
        { step: "03", name: "ΦARK Hub", role: "Plan sessions, execute & review with mentors" }
      ],
      previewDeskTitle: "ΦARK Observation Desk",
      previewTabsAria: "Workspace preview modes",
      previewStatusLabel: "Live Sync Active",
      previewTabJournal: "Journal & Candles",
      previewTabCalendar: "Live Sessions",
      previewTabLibrary: "Study Path",
      previewJournalSymbol: "XAUUSD · LONG · PO3",
      previewJournalSession: "London Session · OLHC Sweep & Expansion",
      previewJournalResult: "+2.40R",
      previewJournalEntryLabel: "Entry",
      previewJournalStopLabel: "Stop",
      previewJournalTargetLabel: "Target",
      previewJournalStatePrivate: "Private",
      previewJournalStateSubmitted: "Mentor Queue",
      previewJournalStateReviewed: "Reviewed",
      previewJournalStepAria: "Cycle execution review stage",
      previewJournalAdvanceCta: "Next Stage",
      previewJournalNotePrivate:
        "Stored privately in your ledger. Lock your Time & Price thesis before queuing mentor review.",
      previewJournalNoteSubmitted:
        "Locked in the mentor queue. Awaiting discipline grading and structure notes.",
      previewJournalNoteReviewed:
        "Waited for the liquidity sweep below Open before entering on expansion confirmation.",
      previewJournalMentorScore: "Discipline Score: 4 of 5",
      previewJournalDmCue: "DM alert dispatched to Discord & Telegram",
      previewCalendarLiveBadge: "LIVE SESSION",
      previewCalendarSessionTitle: "Time & Price Breakdown, Weekly Cycle & Chart Q&A",
      previewCalendarMeta: "Telegram · Discord · Google Meet",
      previewCalendarCountdown: "Starts in 01h 24m",
      previewCalendarTimelineNodes: ["Briefing", "Live Chart", "Chart Q&A", "GDrive Link"] as const,
      previewCalendarReminder:
        "Reminders dispatch 1 hour prior and the moment the Telegram, Discord, or Google Meet room opens.",
      previewCalendarArchiveLabel: "Session Recordings via Google Drive",
      previewCalendarArchiveCue: "GDrive Link",
      previewLibraryTag: "Desk Study Progression",
      previewLibraryRoleAria: "Preview desk study stage",
      previewLibraryRoleFree: "Foundations",
      previewLibraryRoleMember: "Deep Study",
      previewLibraryItemPlaybook: "Foundations: Time & Price, OLHC/OHLC, and PO3",
      previewLibraryItemVideo: "Session Recording: Quarterly Theory & CRT on GDrive",
      previewLibraryItemPdf: "Research Notes: Market Maker X Model & Time Liquidity",
      previewLibraryAccessOpen: "Open Now",
      previewLibraryAccessLocked: "Opens With Progress",
      currChapterLabel: "TIME & PRICE · ARCHITECTURE",
      currSectionTitle: "The Language of Time, Liquidity, and Candle Formation.",
      currSectionDesc:
        "Direction is never guessed. Every session is read through time windows, quarterly cycles, and liquidity engineering inside each candle.",
      currTabsAria: "Select trading curriculum module",
      currPlay: "Play",
      currPause: "Pause",
      currPlayAria: "Play topic animation",
      currPauseAria: "Pause topic animation",
      currOlhcTitle: "OLHC & OHLC Time",
      currOlhcSub: "O → L (Find Opportunity) → H (Expansion) → C",
      currOlhcDesc:
        "Every candle tells a story through time. In a bullish candle (OLHC), Open starts the session, Low engineers manipulation to find opportunity, High drives expansion, and Close seals the structure.",
      currOlhcSteps: ["Open · Session Start", "L/H · Find Opportunity", "Primary Expansion", "Close · Settlement"] as const,
      currPo3Title: "Power of Three (PO3)",
      currPo3Sub: "Accumulation · Manipulation · Distribution",
      currPo3Desc:
        "Price delivers in three rhythmic acts anchored to session time: Accumulation around Open, Manipulation (Judas Swing) sweeping resting liquidity, and Distribution into the expansion objective.",
      currPo3Steps: ["I · Accumulation", "II · Manipulation", "III · Distribution"] as const,
      currTimePriceTitle: "Time & Price · Range · Cycle · Liquidity",
      currTimePriceSub: "Time Range · Time Cycle · Time Liquidity",
      currTimePriceDesc:
        "Price without time is noise. We map session Time Ranges, harmonic Time Cycles, and Time Liquidity pools where the market hunts orders before reversing.",
      currTimePriceSteps: ["Time Range", "Time Cycle", "Time Liquidity", "Convergence"] as const,
      currQuarterlyTitle: "Quarterly Theory",
      currQuarterlySub: "4-Quarter Time Division · Q1–Q4",
      currQuarterlyDesc:
        "The fractal division of any time range into 4 equal quarters from yearly, monthly, weekly, and daily down to 90-minute intervals. It is not rigidly confined to AMDX or XAMD, focusing instead on time transitions and how price unfolds across each quarter.",
      currQuarterlySteps: ["Q1 · First Quarter", "Q2 · Second Quarter", "Q3 · Third Quarter", "Q4 · Fourth Quarter"] as const,
      currCrtTitle: "Candle Range Theory (CRT)",
      currCrtSub: "Candle Range · Liquidity Purge · Expansion",
      currCrtDesc:
        "One reference candle establishes High, 50% Equilibrium, and Low. When the next candle purges an extreme and reclaims inside the range, expansion toward the opposing boundary comes into focus.",
      currCrtSteps: ["I · CRT Range", "II · Purge & Reclaim", "III · Target Expansion"] as const,
      currMmxmTitle: "Market Maker X Model (MMXM)",
      currMmxmSub: "Original Consolidation · SMR · LRLR Expansion",
      currMmxmDesc:
        "The full buy (MMBM) and sell (MMSM) delivery curve: price steps away from original consolidation into HTF liquidity, triggers a Smart Money Reversal (SMR), and expands back to the origin.",
      currMmxmSteps: ["Original Consolidation", "Smart Money Reversal", "Re-Accumulation", "LRLR Target"] as const,
      currLblOpen: "OPEN",
      currLblOpportunity: "Find Opportunity",
      currLblExpansion: "Expansion",
      currLblClose: "Close",
      currLblHtfCandle: "HTF CANDLE",
      currLblLtfPath: "LTF TIME PATH",
      currLblAcc: "Accumulation",
      currLblManip: "Manipulation",
      currLblDist: "Distribution",
      currLblCont: "Continuation",
      currLblTrueOpen: "TRUE OPEN",
      currLblSweep: "LIQUIDITY SWEEP",
      currLblTimeRange: "TIME RANGE",
      currLblTimeCycle: "CYCLE",
      currLblTimeLiq: "TIME LIQUIDITY",
      currLblConverge: "TIME × PRICE",
      currLblCrtHigh: "CRT HIGH · TARGET",
      currLblEq: "EQUILIBRIUM",
      currLblCrtLow: "CRT LOW · PURGE",
      currLblRange: "Range",
      currLblPurge: "Purge",
      currLblOrigConsol: "ORIG CONSOLIDATION",
      currLblSmr: "SMR · REVERSAL",
      currLblReacc: "RE-ACCUMULATION",
      currLblTarget: "LRLR TARGET",
      workflowChapterLabel: "DISCIPLINE · REVIEW",
      workflowSectionTitle: "Honest Execution Logs in One Review Cycle.",
      workflowSectionDesc:
        "Every execution record separates plan from impulse, then gets stress-tested with mentors and desk peers.",
      moduleJournalTitle: "Private Execution Ledger & Mentor Review",
      moduleJournalDesc:
        "Your execution ledger holds entries, stops, targets, session context, and chart captures in private. When ready for critique, queue any trade for structured mentor grading.",
      moduleJournalPoints: [
        "Private by default until you queue an execution for mentor review",
        "R-multiple curves, session expectancy, and daily P&L roll up straight from the ledger",
        "Discipline scores and written mentor notes dispatch directly to Discord and Telegram"
      ],
      journalSchematicAria: "Real candlestick chart inspecting entry, stop, and target checkpoints",
      journalPinAria: "Select evaluation checkpoint on candlestick chart",
      journalPin1Label: "Entry",
      journalPin1Title: "Point I · Entry & Time Validation",
      journalPin1Detail: "Entered after session liquidity sweep and confirmed structure shift above Open.",
      journalPin2Label: "Stop",
      journalPin2Title: "Point II · Invalidation Boundary",
      journalPin2Detail: "Stop placed cleanly beneath the manipulation low without widening risk.",
      journalPin3Label: "Target",
      journalPin3Title: "Point III · Target Expansion",
      journalPin3Detail: "Staged profit realization at opposing liquidity aligned with the pre-session plan.",
      mentorChatTitle: "Direct Mentor Review",
      mentorChatDesc:
        "Queue any private execution log for direct mentor review of session timing, liquidity sweeps, and invalidation.",
      mentorChatMessages: [
        {
          sender: "trader",
          text: "just submitted my London EURUSD log, was the entry too early?"
        },
        {
          sender: "mentor",
          text: "check that Q2 low, did it sweep Asia liquidity first?"
        },
        {
          sender: "trader",
          text: "yes, entered right after the reclaim above Open"
        },
        {
          sender: "mentor",
          text: "clean execution. stop below the sweep is solid, 4/5 discipline score sent to DM"
        }
      ],
      liveChapterLabel: "LIVE DESK · PROGRESSION",
      moduleScheduleTitle: "Live Sessions & Recording Archive",
      moduleScheduleDesc:
        "Live market breakdowns run on Telegram, Discord, and Google Meet. Every session recording lands cleanly in the Google Drive archive.",
      scheduleTabsAria: "Session schedule view",
      scheduleTabUpcoming: "Live Schedule",
      scheduleTabRecordings: "Google Drive Archive",
      scheduleLiveTitle: "London Time Liquidity & Session Plan",
      scheduleLiveHost: "Live Rooms: Telegram · Discord · Google Meet",
      scheduleLiveAction: "Room Open",
      scheduleNext1Title: "Weekly Journal Clinic & Discipline Review",
      scheduleNext1Time: "Tomorrow · 19:30 WIB · Discord & Google Meet",
      scheduleNext2Title: "Quarterly Theory & New York Session Mapping",
      scheduleNext2Time: "Friday · 20:00 WIB · Telegram & Discord",
      scheduleRec1Title: "Recording: Reading OLHC & PO3 During High Volatility",
      scheduleRec1Meta: "42 min · Google Drive Link",
      scheduleRec2Title: "Recording: MMXM & Candle Range Theory Case Study",
      scheduleRec2Meta: "58 min · Google Drive Link",
      scheduleDriveCue: "GDrive",
      moduleLibraryTitle: "Shared Study Archive That Opens As You Grow",
      moduleLibraryDesc:
        "Foundational Time & Price notes open on day one. Deeper research archives and case breakdowns open progressively as your journaling and session attendance stay consistent.",
      libraryFormatPlaybook: "Playbook",
      libraryFormatVideo: "GDrive Recording",
      libraryFormatPdf: "Research Notes",
      libraryItem4Title: "Foundations: Mapping Time Cycles & Daily Session Windows",
      syncChapterLabel: "SYNC · COMMUNITY",
      syncSectionTitle: "Synced Directly With Desk Discord and Telegram.",
      syncSectionDesc:
        "Web workspace, Discord channels, and Telegram groups move in one sync loop. Session reminders, room access, and mentor notes arrive where you already operate.",
      syncFlowAria: "Account synchronization flow diagram to Discord and Telegram",
      syncNodeWebLabel: "ΦARK Web Account",
      syncNodeWebMeta: "Ledger & Study Progress",
      syncNodeHubLabel: "Desk Sync",
      syncNodeHubMeta: "Automated Rooms & Alerts",
      syncDiscordMobileTitle: "Discord Bot",
      syncTelegramMobileTitle: "Telegram Bot",
      syncTelegramSvgMeta: "/verify · 24h invite · DM",
      syncTelegramMobileMeta: "/verify · 24h",
      syncDiscordTitle: "Discord Channels & Alerts",
      syncDiscordDesc:
        "Sign in with Discord OAuth. Community channels stay synced and mentor review notes arrive by DM.",
      syncTelegramTitle: "Telegram Verification",
      syncTelegramDesc:
        "Generate a code in Account & Links and send /verify to the ΦARK Telegram Bot for a single-use 24-hour group invite.",
      syncCommandsLabel: "Two-Way Bot Commands",
      syncCommandTabsAria: "Select bot command to preview",
      syncCmdStatusDesc: "Check account link status, study progress, and latest ledger summary",
      syncCmdScheduleDesc: "View upcoming live sessions on Telegram, Discord, and Google Meet",
      syncCmdLogDesc: "Quick-log an execution from Discord or Telegram straight into your web ledger",
      syncCmdVerifyDesc: "Link your Telegram account to ΦARK with a 10-minute verification code",
      syncCmdStatusOutput: "Account Linked · Discord & Telegram Active · Ledger Ready",
      syncCmdScheduleOutput: "Next: London Time Liquidity Breakdown (19:30 WIB · Discord & GMeet)",
      syncCmdLogOutput: "Execution draft saved to Web Ledger as Private. Open detail view to attach charts.",
      syncCmdVerifyOutput: "Verification code confirmed. Single-use 24-hour group invite link dispatched.",
      ctaChapterLabel: "ACCESS · JOIN ΦARK",
      ctaHeadline: "Step Into One Unified Desk. Read the Chart With Clarity.",
      ctaDesc:
        "Start with a private execution ledger and Time & Price foundations, or sign in with Discord if you are already on the desk.",
      ctaPrimary: "Start Learning Free",
      ctaSecondary: "Enter Desk",
      faqChapterLabel: "INFO · FAQ",
      faqTitleLead: "Questions,",
      faqTitleItalic: "answered.",
      faqDesc:
        "Direct answers on the Time & Price curriculum, private execution records, and live breakdown rooms.",
      faqItems: [
        {
          tag: "Curriculum",
          q: "What core concepts are studied inside ΦARK?",
          a: "Our collective focus is reading the Time & Price mechanics behind price action: OLHC/OHLC Time, Power of Three (PO3), Time Range, Time Cycle, Time Liquidity, Quarterly Theory as a 4-quarter time division, Candle Range Theory (CRT), and the Market Maker X Model (MMXM)."
        },
        {
          tag: "Live Rooms",
          q: "Where are live sessions hosted and how are recordings shared?",
          a: "Live chart breakdowns run across Telegram, Discord, and Google Meet with reminders 1 hour before start. Every session recording is archived via Google Drive links so you can review them anytime."
        },
        {
          tag: "Journal",
          q: "Can other members see my private trade journal entries?",
          a: "No. Every execution log stays private by default and visible only to you. You choose when to queue a trade for mentor review, discipline scoring, and written feedback."
        },
        {
          tag: "Terminal & Research",
          q: "How do ΦARK Terminal and ΦARK Research fit into the ecosystem?",
          a: "ΦARK Research (research.srikresna.tech) is our open glass-box portal publishing all formulas, 1973–2026 Point-in-Time backtest studies, and data source governance. ΦARK Terminal (watch.srikresna.tech) is the cross-asset macro & quant terminal, open to anyone via the 45-day delayed Interactive Preview with live data unlocked for active desk members."
        },
        {
          tag: "Desk",
          q: "How do deeper study archives open up over time?",
          a: "A free account opens your private ledger and foundational Time & Price material right away. As you stay consistent with journaling and live sessions, deeper research archives open progressively."
        }
      ],
      navFaq: "FAQ",
      footerRiskNote:
        "Trading financial markets carries substantial risk. All playbooks, journals, and live chart breakdowns inside ΦARK exist strictly for collective education, research, and personal discipline, never financial advice or trade signals.",
      footerNavTerminal: "ΦARK Terminal",
      footerNavResearch: "ΦARK Research",
      footerNavLogin: "Sign In",
      footerNavRegister: "Join Free"
    },
    auth: {
      loginTitle: "Sign in to ΦARK",
      loginSubtitle: "Enter your Time & Price desk, execution ledger, and live session schedule.",
      registerTitle: "Create Free Account",
      registerSubtitle: "Open immediately for private execution logging and Time & Price foundations.",
      email: "Email",
      password: "Password",
      fullName: "Full Name",
      submitLogin: "Enter Desk",
      submitRegister: "Create Free Account",
      orEmail: "or continue with email",
      noAccount: "New to ΦARK?",
      haveAccount: "Already have an account?",
      switchToRegister: "Join Free",
      switchToLogin: "Sign in",
      colophon: "Starter access includes a private multi-asset ledger and foundational studies. Role progression is managed by Desk Ops."
    },
    desk: {
      title: "Command Desk",
      linkBannerTitle: "Link Telegram for live session reminders and automated group invites.",
      linkBannerAction: "Generate /verify Code",
      nextLive: "Next Live Session",
      liveNow: "Live Now",
      joinSession: "Join Live Session",
      viewSchedule: "View Full Schedule",
      noUpcomingLive: "No upcoming live sessions scheduled for your role right now.",
      monthlyEdge: "Performance Summary",
      netR: "Total R",
      winrate: "Winrate",
      loggedTrades: "Trades Logged",
      logNewTrade: "Log New Trade",
      equityCurveTitle: "Cumulative Equity Curve (R-Multiple)",
      recentTradesTitle: "Recent Executions",
      openLedger: "Open Full Ledger",
      emptyTradesTitle: "No trades logged yet",
      emptyTradesDesc: "Log your first execution with multi-timeframe charts to start building your R-curve."
    },
    journal: {
      title: "Trading Journal",
      ledgerTab: "Trade Ledger",
      analyticsTab: "Analytics",
      logTrade: "Log Trade",
      allAssets: "All Futures",
      forexAsset: "Forex",
      commoditiesAsset: "Commodities",
      indicesAsset: "Indices",
      cryptoAsset: "Crypto",
      futuresTag: "Futures",
      biasLabel: "Bias",
      biasPlaceholder: "Primary HTF directional bias, weekly/daily structure, and reasoning...",
      narrativeLabel: "Narrative",
      narrativePlaceholder: "Time & Price story, quarterly alignment, and draw on liquidity...",
      confluenceLabel: "Confluence",
      confluencePlaceholder: "OLHC/OHLC, PO3, CRT, MMXM, Time Cycle, liquidity sweep, or PD arrays...",
      executionPsychologyLabel: "Execution Psychology",
      executionPsychologyPlaceholder: "Mental state before and during entry: patience, discipline, or hesitation...",
      postExecutionNotesLabel: "Post-Execution Notes",
      postExecutionNotesPlaceholder: "Post-trade review: what went according to plan and what to refine next...",
      allStatus: "All Status",
      statusPrivate: "Private",
      statusSubmitted: "Pending Review",
      statusReviewed: "Reviewed",
      savePrivate: "Save Private Trade",
      saveAndSubmit: "Save & Submit for Mentor Review",
      submitForReview: "Submit for Mentor Review",
      chartsTitle: "Chart Attachments (HTF · MTF · LTF)",
      uploadPrompt: "Select, drag, or paste (Ctrl+V) chart captures across HTF, MTF, and LTF.",
      uploadHint: "Chart captures compress automatically to crisp WebP (max 2560px).",
      grid2: "2-Col Grid",
      grid3: "3-Col Grid",
      singleView: "Single Focus",
      mentorReviewTitle: "Mentor Review",
      noReviewYet: "This entry is private. Queue it for mentor review when ready.",
      submittedWaiting: "In the mentor review queue. You will be notified once feedback is published.",
      disciplineScore: "Execution Discipline Score",
      calendarTitle: "Daily P&L Calendar",
      assetBreakdownTitle: "Performance by Asset Class"
    },
    schedule: {
      title: "Live Schedule",
      upcomingTab: "Upcoming",
      recordingsTab: "Recordings",
      joinNow: "Join Session",
      watchRecording: "Watch Recording",
      lockedRole: "Role Restricted",
      emptyUpcoming: "No upcoming live sessions right now. Check back later or link the Telegram bot.",
      emptyRecordings: "No recorded sessions published yet."
    },
    library: {
      title: "Resource Library",
      searchPlaceholder: "Search playbooks or topics...",
      allFormats: "All Formats",
      article: "Playbook",
      video: "Video",
      pdf: "PDF",
      openResource: "Open Resource",
      downloadPdf: "Download PDF",
      lockedHint: "This study opens at a higher desk role. Contact Desk Ops to update access.",
      emptyLibrary: "No resources match your current filters."
    },
    settings: {
      title: "Account & Links",
      activeMembership: "Active Membership",
      integrations: "Discord & Telegram Connections",
      discordLabel: "Discord",
      telegramLabel: "Telegram",
      connected: "Connected",
      notConnected: "Not linked",
      generateCode: "Generate Telegram Verification Code",
      verifyInstruction: "Send the command below to the ΦARK Telegram Bot within 10 minutes:",
      preferences: "Workspace Preferences",
      language: "Interface Language",
      theme: "Color Theme"
    },
    admin: {
      membersTitle: "Member Directory",
      searchMembers: "Search name, email, Discord or Telegram handle...",
      assignRole: "Assign Role",
      forceResync: "Force Bot Sync",
      rolesTitle: "Dynamic Roles & Bot Mapping",
      createRole: "Create Role",
      reviewsTitle: "Mentor Review Queue",
      pendingQueue: "Pending Review",
      reviewedQueue: "Reviewed",
      publishFeedback: "Publish Mentor Feedback",
      notifyMemberDm: "Notify member via Discord / Telegram DM",
      contentTitle: "Manage Live Schedule & Resources",
      createLive: "Add Live Session",
      createResource: "Add Resource",
      announceOnPublish: "Announce automatically to Discord & Telegram on publish",
      syncLogsTitle: "Bot Operations & Sync Audit",
      failedJobs: "Failed Jobs Requiring Action",
      retryNow: "Retry Now",
      recentStream: "Recent Sync Events"
    },
    common: {
      loading: "Aligning desk rhythm",
      retry: "Retry",
      save: "Save",
      cancel: "Cancel",
      delete: "Delete",
      edit: "Edit",
      close: "Close",
      back: "Back",
      errorGeneric: "Unable to reach the server. Check your connection and try again."
    }
  }
} as const

export type Dictionary = (typeof dictionaries)[Locale]

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale]
}
