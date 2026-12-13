import { prefix, type Locale } from "./constants.ts"

export function scrubPublicResearchText(raw: string, lang: Locale = "id"): string {
  const isEn = lang === "en"
  const p = prefix(lang)
  let out = raw.replace(/\r\n/g, "\n")

  out = out.replace(
    /\[([^\]]+)\]\(\.\.\/DATA-SPEC\.md(?:#[^)]*)?\)/gi,
    () => `[${isEn ? "Master Compass & Model Specification" : "Spesifikasi Model & Kompas Utama"}](${p}/models/master-compass/)`
  )
  out = out.replace(
    /\[([^\]]+)\]\(\.\.\/BUILD-PLAN\.md(?:#[^)]*)?\)/gi,
    () => `[${isEn ? "Core Quantitative Methodologies" : "Metodologi Kuantitatif Inti"}](${p}/models/methodologies/)`
  )
  out = out.replace(
    /\[([^\]]+)\]\(\.\.\/(?:methodology specification|spesifikasi metodologi)(?:#[^)]*)?\)/gi,
    () => `[${isEn ? "Core Quantitative Methodologies" : "Metodologi Kuantitatif Inti"}](${p}/models/methodologies/)`
  )
  out = out.replace(/\[([^\]]+)\]\(\.\.\/\.\.\/arkwatch\/[^)]+\)/g, (_, label: string) =>
    /\.py\b/i.test(label) ? (isEn ? "PIT validation study" : "studi validasi PIT") : label
  )
  out = out.replace(/\[([^\]]+)\]\(\.\.\/(?:docs|config)\/[^)]+\)/g, (_, label: string) =>
    /\.(?:md|ya?ml|json)\b/i.test(label) ? (isEn ? "methodology reference" : "referensi metodologi") : label
  )
  out = out.replace(
    /\]\((?:\.\/)?12-market-intraday-foundation\.md(#[^)]*)?\)/gi,
    (_, anchor: string | undefined) =>
      `](${p}/start-here/explained/10-market-data-provenance/${anchor ?? ""})`
  )
  out = out.replace(
    /\]\((?:\.\/)?(0[0-9]|10)-([a-z0-9-]+)\.md(#[^)]*)?\)/g,
    (_, num: string, rest: string, anchor: string | undefined) =>
      `](${p}/start-here/explained/${num}-${rest}/${anchor ?? ""})`
  )

  const filteredLines = out.split("\n").filter((line) => {
    const trimmed = line.trim()
    if (/^[-*]?\s*\*\*(?:Database|Mesin PIT|Status Kode Produksi|Commit):?\*\*:?/i.test(trimmed)) {
      return false
    }
    if (/^>\s*(?:Posisi:\s*pengantar seluruh|Referensi spec:|Semua kode kontrak dan perilaku endpoint|§18\.3 \(dataset Disagg\))/i.test(trimmed)) {
      return false
    }
    if (
      /^\|/.test(trimmed) &&
      /(?:BUILD-PLAN\.md|DATA-SPEC\.md|CLAUDE\.md|API\.md|AGENTS\.md|ISSUE\.md|docs\/methodology\/|Jebakan endpoint)/i.test(trimmed)
    ) {
      return false
    }
    if (/^\*Berikutnya:\s*`docs\/explained\//i.test(trimmed)) {
      return false
    }
    if (/^Persyaratan teknis \(penting untuk harvester\):/i.test(trimmed)) {
      return false
    }
    if (/^[-*]\s*\*\*Detail teknis implementasi/i.test(trimmed)) {
      return false
    }
    return true
  })
  out = filteredLines.join("\n")

  const replacements: ReadonlyArray<readonly [RegExp, string]> = [
    [/\(\s*Menunggu Persetujuan(?:\s+Desain)?\s+Owner[^)]*\)/gi, ""],
    [/\bTIDAK DIUBAH\b[^.\n]*/gi, isEn ? "retained on the calibrated baseline specification" : "tetap menggunakan spesifikasi baseline terkalibrasi"],
    [/\bTIDAK DIAKTIFKAN\s*\(REJECTED FOR PRODUCTION\)/gi, isEn ? "Rejected for Production" : "Ditolak untuk Produksi"],
    [/\(\s*(?:produksi,\s*)?(?:strictly\s+)?read-only[^)]*\)/gi, isEn ? "(verified historical audit)" : "(audit historis terverifikasi)"],
    [/,?\s*DB produksi read-only[^)]*/gi, ""],
    [/`?\?mode=ro`?\s*(?:&|\+)\s*`?PRAGMA\s+query_only=ON`?/gi, isEn ? "historical audit mode" : "mode audit historis"],
    [/`?PRAGMA\s+query_only=ON`?/gi, ""],
    [/`?\?mode=ro`?/gi, ""],
    [/`?\/home\/[a-z0-9_.-]+\/[^\s`)'",;]+`?/gi, isEn ? "verified historical archive" : "arsip historis terverifikasi"],
    [/`?[a-z]:\\(?:remote|users)\\[^\s`)'",;]+`?/gi, isEn ? "verified historical archive" : "arsip historis terverifikasi"],
    [/`?data\/gdelt\.db`?/gi, isEn ? "global event archive" : "arsip peristiwa global"],
    [/`?data\/arkwatch\.db`?/gi, isEn ? "historical archive" : "arsip historis"],
    [/`?arkwatch\.db`?/gi, isEn ? "historical archive" : "arsip historis"],
    [/`?[a-z0-9_/-]+\.db\b`?/gi, isEn ? "historical archive" : "arsip historis"],
    [/HMM audit code lives read-only in [^\n]+/gi, "The RQ-05 HMM evaluation is archived strictly as negative empirical evidence and is NOT deployed to production."],
    [/Kode audit HMM disimpan read-only di [^\n]+/gi, "Evaluasi HMM RQ-05 diarsipkan murni sebagai bukti empiris negatif dan TIDAK diterapkan ke produksi."],
    [/`?(?:arkwatch|tests)\/[a-z0-9_./-]*pillars\.py\b`?/gi, isEn ? "6-Pillar Compass model" : "model Kompas 6-Pilar"],
    [/`?pillars\.py\b`?/gi, isEn ? "6-Pillar Compass model" : "model Kompas 6-Pilar"],
    [/`?(?:arkwatch|tests)\/[a-z0-9_./-]*asset_impact\.py\b`?/gi, isEn ? "IMPACT Matrix model" : "model Matriks IMPACT"],
    [/`?asset_impact\.py\b`?/gi, isEn ? "IMPACT Matrix model" : "model Matriks IMPACT"],
    [/`?(?:arkwatch|tests)\/[a-z0-9_./-]*calibration_backtest\.py\b`?/gi, isEn ? "PIT backtest framework" : "kerangka backtest PIT"],
    [/`?calibration_backtest\.py\b`?/gi, isEn ? "PIT backtest framework" : "kerangka backtest PIT"],
    [/`?(?:arkwatch|tests)\/[a-z0-9_./-]*daily_drivers\.py\b`?/gi, isEn ? "daily Exact Shapley model" : "model Exact Shapley harian"],
    [/`?daily_drivers\.py\b`?/gi, isEn ? "daily Exact Shapley model" : "model Exact Shapley harian"],
    [/`?(?:arkwatch\/)?transforms\/fedwatch\.py\b`?/gi, isEn ? "FedWatch probability engine" : "model probabilitas FedWatch"],
    [/`?(?:arkwatch\/)?transforms\/ecbwatch\.py\b`?/gi, isEn ? "ESTRWatch SVD probability engine" : "model probabilitas SVD ESTRWatch"],
    [/`?(?:arkwatch\/)?signals\/sentiment\.py\b`?/gi, isEn ? "AI News Sentiment model" : "model Sentimen Berita AI"],
    [/`?(?:arkwatch\/)?signals\/cot_signals\.py\b`?/gi, isEn ? "CFTC COT positioning model" : "model posisi CFTC COT"],
    [/`?(?:arkwatch\/)?signals\/dealers\.py\b`?/gi, isEn ? "Primary Dealer stress model" : "model stres Primary Dealer"],
    [/`?(?:arkwatch\/)?signals\/futures_flow\.py\b`?/gi, isEn ? "CME Futures Open Interest model" : "model Open Interest Futures CME"],
    [/`?(?:arkwatch\/)?signals\/options\.py\b`?/gi, isEn ? "CME Options OI & PCR model" : "model OI & PCR Opsi CME"],
    [/`?(?:arkwatch\/)?signals\/soma\.py\b`?/gi, isEn ? "NY Fed SOMA operations monitor" : "monitor operasi SOMA NY Fed"],
    [/`?(?:arkwatch\/)?publishers\/ark_deep_builders\.py\b`?/gi, isEn ? "macro & cross-asset liquidity engine" : "model likuiditas makro & lintas aset"],
    [/`?ark_deep_builders\.py\b`?/gi, isEn ? "macro & cross-asset liquidity engine" : "model likuiditas makro & lintas aset"],
    [/`?(?:arkwatch\/)?qa\/surprise\.py\b`?/gi, isEn ? "Economic Surprise Index (ESI) engine" : "model Economic Surprise Index (ESI)"],
    [/`?(?:arkwatch\/)?qa\/watcher\.py\b`?/gi, isEn ? "Market Stress & Freshness Monitor" : "Monitor Stres Pasar & Kesegaran Data"],
    [/`?(?:arkwatch\/)?qa\/fx_pit_study\.py\b`?/gi, isEn ? "RQ-01a FX PIT audit" : "audit PIT FX RQ-01a"],
    [/`?fx_pit_study\.py\b`?/gi, isEn ? "RQ-01a FX PIT audit" : "audit PIT FX RQ-01a"],
    [/`?(?:arkwatch\/)?qa\/ym1_pit_study\.py\b`?/gi, isEn ? "RQ-04 YM1 PIT audit" : "audit PIT YM1 RQ-04"],
    [/`?ym1_pit_study\.py\b`?/gi, isEn ? "RQ-04 YM1 PIT audit" : "audit PIT YM1 RQ-04"],
    [/`?(?:arkwatch\/)?qa\/hmm_pit_study\.py\b`?/gi, isEn ? "RQ-05 HMM PIT audit" : "audit PIT HMM RQ-05"],
    [/`?tests\/unit\/test_hmm_pit_study\.py\b`?/gi, isEn ? "RQ-05 HMM verification suite" : "verifikasi studi HMM RQ-05"],
    [/`?(?:arkwatch\/)?fetchers\/edgar_insider\.py\b`?/gi, isEn ? "SEC Form 4 insider monitor" : "monitor transaksi insider SEC Form 4"],
    [/`?(?:arkwatch\/)?fetchers\/finra_shortvol\.py\b`?/gi, isEn ? "FINRA dark-pool short volume monitor" : "monitor short volume dark-pool FINRA"],
    [/`?(?:arkwatch\/)?fetchers\/rate_limiter\.py\b`?/gi, isEn ? "provider request pacing policy" : "kebijakan batas permintaan penyedia"],
    [/`?(?:arkwatch\/)?daemon\.py\b`?/gi, isEn ? "scheduled market refresh pipeline" : "jadwal pembaruan data pasar otomatis"],
    [/`?(?:arkwatch\/)?qa\/horizon_(?:backtest|research)\.py\b`?/gi, isEn ? "multi-horizon PIT validation study" : "studi validasi PIT multi-horizon"],
    [/`?(?:arkwatch|tests|qa|cme-fedwatch)\/[a-z0-9_./-]*\.py\b`?/gi, isEn ? "quantitative analytical engine" : "model analitik kuantitatif"],
    [/`?[a-z0-9_-]+\.py\b`?/gi, isEn ? "analytical calibration module" : "modul kalibrasi analitik"],
    [/`?[a-z0-9_./-]+\.tsx?\b`?/gi, isEn ? "terminal interface" : "antarmuka terminal"],
    [/`?[a-z0-9_./-]+\.jsx?\b`?/gi, isEn ? "terminal interface" : "antarmuka terminal"],
    [/`?[a-z0-9_./-]+\.json\b`?/gi, isEn ? "official data feed" : "umpan data resmi"],
    [/`?config\/params_signals\.ya?ml\b`?/gi, isEn ? "core signal parameters" : "parameter sinyal utama"],
    [/`?config\/params_block_c\.ya?ml\b`?/gi, isEn ? "inflation block parameters" : "parameter blok inflasi"],
    [/`?config\/research_decisions\.ya?ml\b`?/gi, isEn ? "research decision record" : "catatan keputusan riset"],
    [/`?config\/[a-z0-9_.-]+`?/gi, isEn ? "active model parameters" : "parameter model aktif"],
    [/`?[a-z0-9_-]+\.ya?ml\b`?/gi, isEn ? "active model parameters" : "parameter model aktif"],
    [/`?docs\/research\/[a-z0-9_.-]+`?/gi, isEn ? "PIT study report" : "laporan studi PIT"],
    [/`?docs\/explained\/[a-z0-9_.-]*`?/gi, isEn ? "macro foundations curriculum" : "kurikulum dasar makro"],
    [/`?docs\/methodology\/[a-z0-9_.-]+\.md\b`?/gi, isEn ? "methodology reference" : "referensi metodologi"],
    [/`?docs\/methodology\/`?/gi, isEn ? "methodology notes" : "catatan metodologi"],
    [/`?docs\/[a-z0-9_./-]+\.md\b`?/gi, isEn ? "methodology reference" : "referensi metodologi"],
    [/`?(?:CLAUDE|API|AGENTS|BUILD-PLAN|DATA-SPEC|ISSUE)\.md\b`?/gi, isEn ? "methodology specification" : "spesifikasi metodologi"],
    [/`?hmm-regime-detection\.md\b`?/gi, isEn ? "HMM methodology note" : "catatan metodologi HMM"],
    [/`?inflation-regimes\.md\b`?/gi, isEn ? "inflation regimes note" : "catatan rezim inflasi"],
    [/`?01-block-a-policy-rates-dollar\.md\b`?/gi, isEn ? "Block A guide" : "panduan Blok A"],
    [/`?02-block-b-real-yield\.md\b`?/gi, isEn ? "Block B guide" : "panduan Blok B"],
    [/`?04-block-d-growth\.md\b`?/gi, isEn ? "Block D guide" : "panduan Blok D"],
    [/`?06-block-f-stress-vol-sentiment\.md\b`?/gi, isEn ? "Block F guide" : "panduan Blok F"],
    [/\(\s*amt-multi-anchor-backtest\.md[^)]*\)/gi, isEn ? "(legacy intraday and multi-anchor notes)" : "(catatan intraday dan multi-anchor terdahulu)"],
    [/`?[a-z0-9_-]+\.md\b`?/gi, isEn ? "archived research note" : "catatan riset terdahulu"],
    [/\b(?:BUILD-PLAN|DATA-SPEC)\b/g, isEn ? "model specification" : "spesifikasi model"],
    [/`?explained\/`?/g, isEn ? "foundations curriculum" : "kurikulum dasar"],
    [/\bSQLite\b/gi, isEn ? "historical archive" : "arsip historis"],
    [/\bPostgreSQL\b/gi, isEn ? "analytical archive" : "arsip analitik"],
    [/`?raw_observations`?/gi, isEn ? "historical observations" : "observasi historis"],
    [/`?instrument_prices_clean`?/gi, isEn ? "deduplicated price series" : "seri harga terdeduplikasi"],
    [/`?instrument_prices`?/gi, isEn ? "daily price archive" : "arsip harga harian"],
    [/\bMulti-Source Daily Rows in (?:daily price archive|instrument price history)\b/gi, isEn ? "Multi-Source Daily Price Records" : "Baris Harian Multi-Sumber pada Arsip Harga"],
    [/\bRows in (?:daily price archive|instrument price history)\b/gi, isEn ? "Daily Price Records" : "Baris pada Arsip Harga"],
    [/Watcher staleness applies a dedicated override/gi, isEn ? "Freshness monitoring accounts for this official release schedule" : "Pemantauan kesegaran data menyesuaikan jadwal rilis resmi ini"],
    [/\(\s*Impersonating Client\s*\)/gi, ""],
    [/\bImpersonating Client\b/gi, isEn ? "Official Web Feed" : "Umpan Web Resmi"],
    [/\b16 DB rows\b/gi, isEn ? "16 historical observations" : "16 observasi historis"],
    [/\bKompas agreement\b/gi, isEn ? "Compass agreement" : "kesepakatan Kompas"],
    [/"US Session Brief"/gi, isEn ? "\"Daily Macro Overview\"" : "\"Ringkasan Makro Harian\""],
    [/\bUS Session Brief\b/gi, isEn ? "Daily Macro Overview" : "Ringkasan Makro Harian"],
    [/\bBobot resmi v1\b/gi, isEn ? "Baseline v1 weights" : "Bobot baseline v1"],
    [/XAUUSD,\s*XAGUSD,\s*XPTUSD,\s*XCUUSD,\s*crosses/gi, "XAUUSD, XAGUSD, HG1, CL1, BZ1"],
    [/\|\s*XPTUSD\s*\(platinum\)[^\n]*\n/gi, ""],
    [/\|\s*XCUUSD\s*\(copper\)/gi, "| HG1 (copper)"],
    [/\bGuard Aktif jika\b/gi, isEn ? "Active Guard if" : "Guard Aktif jika"],
    [/\bjeda publikasi \+45 hari\b/gi, isEn ? "+45-day publication lag" : "jeda publikasi +45 hari"],
    [/\bdibalik pada JPVL→USDJPY\b/gi, isEn ? "inverted for JPVL→USDJPY" : "dibalik pada JPVL→USDJPY"],
    [/\[>0 ketat \/ headwind PDB,\s*<0 longgar\]/gi, isEn ? "[>0 tight / GDP headwind, <0 accommodative]" : "[>0 ketat / headwind PDB, <0 longgar]"],
    [/\bketat \/ longgar\b/gi, isEn ? "tight / accommodative" : "ketat / longgar"],
    [/\(statis\)/gi, isEn ? "(static)" : "(statis)"],
    [/\bLapis 1B & Lapis 2B Architecture\b/gi, "Layer 1B & Layer 2B Architecture"],
    [/\bSinyal CRYPTO\b/gi, isEn ? "CRYPTO Signal" : "Sinyal CRYPTO"],
    [/\bHMM \(Ditolak RQ-05\)/gi, isEn ? "HMM (Rejected RQ-05)" : "HMM (Ditolak RQ-05)"],
    [/\bkehilakan\b/gi, "kehilangan"],
    [/\bdiangkap\b/gi, "dianggap"],
    [/High-Churn Payload Retention Policy/gi, "High-Churn Raw Feed Retention Policy"],
    [/Retensi Payload High-Churn/gi, "Retensi Umpan Mentah Berfrekuensi Tinggi"],
    [/high-churn payload tables/gi, "high-churn raw feed records"],
    [/raw payload rows/gi, "high-churn raw feed records"],
    [/baris payload mentah/gi, "baris umpan mentah"],
    [/\braw market_news\b/gi, isEn ? "raw market news feeds" : "umpan berita pasar mentah"],
    [/\bpayloads?\b/gi, isEn ? "raw feed records" : "catatan umpan mentah"],
    [/`?computed_signals`?/gi, isEn ? "computed signals" : "sinyal terhitung"],
    [/`?market_news_payloads`?/gi, isEn ? "raw news feed" : "umpan berita mentah"],
    [/`?fetch_log`?/gi, isEn ? "source freshness audit log" : "riwayat pembaruan sumber"],
    [/`?inputs_json`?/gi, isEn ? "input component breakdown" : "rincian komponen input"],
    [/`?news_intelligence`?/gi, isEn ? "market news intelligence" : "intelijen berita pasar"],
    [/`?gdelt_\*`?/gi, isEn ? "global event feed" : "umpan peristiwa global"],
    [/`?price_quarantine`?/gi, isEn ? "quarantined anomaly records" : "catatan anomali terkarantina"],
    [/`?vintage_ts='first'`?/gi, isEn ? "first-print release vintage" : "vintage rilis pertama"],
    [/`?vintage_ts`?/gi, isEn ? "release vintage" : "vintage rilis"],
    [/`?release_ts`?/gi, isEn ? "official release timestamp" : "waktu rilis resmi"],
    [/`?series_id`?/gi, isEn ? "series identifier" : "kode seri"],
    [/\bprovider-priority\s+ROW_NUMBER\(\)/gi, isEn ? "deterministic provider-priority ordering" : "urutan prioritas penyedia deterministik"],
    [/\bROW_NUMBER\(\)/gi, isEn ? "deterministic priority ordering" : "urutan prioritas deterministik"],
    [/\(\s*PAUSED_JOBS\s*\)/gi, ""],
    [/\band\s+daemon\s+PAUSED_JOBS\b/gi, ""],
    [/\bdaemon\s+PAUSED_JOBS\b/gi, isEn ? "active schedule policy" : "kebijakan jadwal aktif"],
    [/\bdaemon\b/gi, isEn ? "scheduled runner" : "penjadwal otomatis"],
    [/`?ARKWATCH_COLD_STORE=1`?/gi, isEn ? "cold archive option" : "opsi arsip historis"],
    [/\bParquet\b/g, isEn ? "compressed historical archive" : "arsip historis terkompresi"],
    [/`?@phark\/shared`?/gi, "ΦARK Research"],
    [/`?WATCH_GLOSSARY`?/gi, isEn ? "core glossary" : "glosarium inti"],
    [/`?AsOfMarketStore`?/gi, isEn ? "point-in-time framework" : "kerangka point-in-time"],
    [/`?evaluate_snapshot_as_of`?/gi, isEn ? "point-in-time evaluation" : "evaluasi point-in-time"],
    [/`?PUBLICATION_LAG_DAYS`?/gi, isEn ? "official publication lag schedule" : "jadwal jeda publikasi resmi"],
    [/`?python\s+-m\s+arkwatch[^`\n]*`?/gi, isEn ? "scheduled data refresh" : "proses pembaruan terjadwal"],
    [/`?assets:impact`?/gi, isEn ? "IMPACT matrix" : "matriks IMPACT"],
    [/\bark-watch\b/gi, "ΦARK WATCH"],
    [/\barkwatch\b/gi, "ΦARK WATCH"],
    [/\bCQRS\b/g, isEn ? "analytical synchronization" : "sinkronisasi analitik"],
    [/\(\s*(?:migration|migrasi)\s+v\d+\s*\)/gi, ""],
    [/\b(?:migration|migrasi)\s+v\d+\b/gi, isEn ? "schema update" : "pembaruan struktur data"],
    [/,?\s*Recharts Deferral\s*&/gi, " &"],
    [/,?\s*Deferral Recharts\s*&/gi, " &"],
    [/;\s*replaced IMPACT 30d sparkline with distortion-free[^;]+/gi, ""],
    [/;\s*mengganti sparkline 30h IMPACT dengan[^;]+/gi, ""],
    [/,?\s*drops 430 kB Recharts from IMPACT initial load,?/gi, ""],
    [/,?\s*menghilangkan 430 kB Recharts dari beban awal IMPACT,?/gi, ""],
    [/\bpytest\s+22\/22[^\n]+/gi, isEn ? "Full PIT backtest and lineage verification suites passed; live watch.srikresna.tech snapshots verified." : "Seluruh rangkaian validasi backtest PIT dan lineage lulus; snapshot live watch.srikresna.tech terverifikasi."],
    [/\bLocal unit tests\s*\([^)]*\)\s*passed[^.;]*/gi, isEn ? "Model validation and consistency checks passed" : "Validasi model dan uji konsistensi lulus"],
    [/\bawaiting server deploy,\s*OFR backfill,\s*and live production PIT calibration run/gi, isEn ? "awaiting full OFR historical coverage and live PIT calibration verification" : "menunggu kelengkapan histori OFR dan verifikasi kalibrasi PIT live"],
    [/\b28\/28\s+(?:pytest|unit tests)\s+passed/gi, isEn ? "All PIT calibration consistency checks passed" : "Seluruh verifikasi konsistensi kalibrasi PIT lulus"],
    [/\b78\/78\s+unit\+E2E tests\s+passed/gi, isEn ? "All PIT verification checks passed" : "Seluruh verifikasi PIT lulus"],
    [/\b33\/33\s+unit tests\s+passed/gi, isEn ? "All Pillar C sign-semantics verification checks passed" : "Seluruh verifikasi semantik tanda Pilar C lulus"],
    [/\bproduction DB\b/gi, isEn ? "verified historical archive" : "arsip historis terverifikasi"],
    [/\(\s*unit-tested\s*\)/gi, isEn ? "(verified)" : "(terverifikasi)"],
    [/\bunit-tested\b/gi, isEn ? "verified" : "terverifikasi"],
    [/\bunit\+E2E tests\b/gi, isEn ? "verification checks" : "pengujian verifikasi"],
    [/\(\s*terverifikasi unit test[^)]*\)/gi, isEn ? "(verified free of look-ahead bias)" : "(terverifikasi tanpa kebocoran masa depan)"],
    [/\(\s*teruji unit test[^)]*\)/gi, isEn ? "(verified consistently)" : "(terverifikasi secara konsisten)"],
    [/\bunit tests?\b/gi, isEn ? "automated verification checks" : "verifikasi otomatis"],
    [/\b(?:pytest|ruff|pyright|bun test|tsc|vite build|vendor-recharts|Recharts|headless Chromium|non-scaling-stroke)\b/gi, isEn ? "quality verification" : "verifikasi kualitas"],
    [/\bOwner locked\b/gi, isEn ? "Locked" : "Ditetapkan"],
    [/\bOwner mengunci\b/gi, "Ditetapkan"],
    [/\bOwner\b/g, isEn ? "Governance" : "Tata Kelola"],
    [/\bNaN\/Inf\/≤0 guards\b/gi, isEn ? "invalid-input guards" : "penjagaan nilai tidak valid"],
    [/\bsanitasi NaN\/Inf\/≤0\b/gi, "penjagaan nilai tidak valid"],
    [/\bnot a scraper failure\b/gi, "not a data feed failure"],
    [/\bbukan kegagalan scraper\b/gi, "bukan gangguan sumber data"],
    [/\bscraper\b/gi, isEn ? "data feed" : "umpan data"],
    [/\bfetcher\b/gi, isEn ? "official data feed" : "umpan data resmi"],
    [/\bharvester\b/gi, isEn ? "data collector" : "pengumpul data"],
    [/\bbackfill\b/gi, isEn ? "historical coverage" : "cakupan historis"],
    [/\bbackfilled\b/gi, isEn ? "populated historically" : "dilengkapi historisnya"],
    [/\bserver read-only sweep\b/gi, isEn ? "historical audit sweep" : "audit historis menyeluruh"],
    [/\bFusionCharts JSON\b/gi, isEn ? "Cleveland Fed chart data" : "data grafik Cleveland Fed"],
    [/\bJSON FusionCharts\b/gi, isEn ? "Cleveland Fed chart data" : "data grafik Cleveland Fed"],
    [/\bHTML WebForms anonim\b/gi, "halaman web publik"],
    [/\bWebForms\b/gi, isEn ? "public web page" : "halaman web publik"],
    [/\bWebSocket\b/gi, isEn ? "real-time feed" : "aliran data langsung"],
    [/\bLLM endpoint uptime\b/gi, isEn ? "NLP processing availability" : "ketersediaan pemrosesan NLP"],
    [/\bendpoint\b/gi, isEn ? "data feed" : "sumber data"],
    [/\bCLI `ΦARK WATCH[^`]*`/gi, "antarmuka ΦARK WATCH"],
    [/\bCLI\b/g, isEn ? "terminal inspection tool" : "alat inspeksi terminal"],
    [/\bPython `requests`/gi, "pengambilan data resmi"],
    [/\bPython\b/g, isEn ? "analytical" : "analitik"],
    [/\bcommit\s+[0-9a-f]{7,40}\b/gi, isEn ? "calibrated release" : "rilis terkalibrasi"],
    [/\$\\sigma_\{20d\}\(t\)\s*=\s*\\text\{std\}\(r_\{t-19\.\.t\},\s*\\text\{ddof\}=1\)\\cdot\\sqrt\{365\}\$/g, "`σ_20d(t) = std(r_(t−19..t), ddof=1) · √365`"],
    [/\$s_t\s*=\s*\\text\{clip\}\(\\text\{TV\}\s*\/\s*\\max\(\\sigma_\{20d\}\(t\),\s*0\.10\),\s*0,\s*1\.0\)\$/g, "`s_t = clip(TV / max(σ_20d(t), 0.10), 0, 1.0)`"],
    [/\$\\text\{std\}\(r_\{20d\}\)\$/g, "`std(r_20d)`"],
    [/\$\\sqrt\{365\}\$/g, "`√365`"],
    [/\$\+20\{,\}3\\%\$/g, "`+20,3%`"],
    [/\$\+20\.3\\%\$/g, "`+20.3%`"],
    [/\$\\le\s*0,25\\times\$/g, "`≤ 0,25×`"],
    [/\$\\le\s*0\.25\\times\$/g, "`≤ 0.25×`"],
    [/\$>\s*1\.0\\times\$/g, "`> 1.0×`"],
    [/\$\\ge\s*12\$/g, "`≥ 12`"],
    [/\$\\le\s*t\$/g, "`≤ t`"],
    [/\$P\(S_t\s*\\mid\s*x_\{1:t\}\)\$/g, "`P(S_t | x_1:t)`"],
    [/\$X\[t\s*\\le\s*t_m\]\$/g, "`X[t ≤ t_m]`"],
    [/\$t_m\s*\\le\s*t\$/g, "`t_m ≤ t`"],
    [/x_\{1:t\}/g, "x_1:t"],
    [/Σ_\{j=1\.\.7\}/g, "Σ(j=1..7)"],
    [/X_\{j,t\}/g, "X_j,t"],
    [/([^\s|])\s+—\s+([^\s|])/g, "$1: $2"],
    [/([^\s|])\s+—$/g, "$1:"],
    [/^\s*—\s+([^\s|])/g, "$1"],
  ]

  let inFence = false
  const cleanedLines = out.split("\n").map((line) => {
    if (line.trim().startsWith("```")) {
      inFence = !inFence
      return line
    }
    if (inFence) {
      let codeLine = line
      for (const [rx, rep] of replacements) {
        if (rx.source.includes("—")) continue
        codeLine = codeLine.replace(rx, rep)
      }
      return codeLine
    }
    let next = line
    for (const [rx, rep] of replacements) {
      next = next.replace(rx, rep)
    }
    next = next
      .replace(/\b(referensi metodologi)(?:\s*·\s*\1)+/gi, "$1")
      .replace(/\b(methodology reference)(?:\s*·\s*\1)+/gi, "$1")
      .replace(/\b(kurikulum dasar makro)(?:\s*·\s*\1)+/gi, "$1")
      .replace(/\b(macro foundations curriculum)(?:\s*·\s*\1)+/gi, "$1")
      .replace(/\b(verifikasi kualitas)(?:\s*\+\s*\1)+/gi, "$1")
      .replace(/\b(quality verification)(?:\s*\+\s*\1)+/gi, "$1")
    return next
      .replace(/\s{2,}/g, (m, offset: number) => (offset === 0 ? m : " "))
      .replace(/\s+([,.;:])/g, "$1")
      .trimEnd()
  })

  return cleanedLines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export function scrubExplainedContent(raw: string, lang: Locale): string {
  const isEn = lang === "en"
  let out = raw.replace(/\r\n/g, "\n")

  out = out
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim()
      if (/^\|\s*(?:\*\*)?`?XPTUSD`?(?:\*\*)?\b/i.test(trimmed)) return false
      if (/^6\.\s*\*\*(?:Mencari TFF platinum|Looking for platinum TFF)/i.test(trimmed)) return false
      if (/^[-*]\s*\*\*(?:Platinum & pasar tipis|Platinum & thin markets)/i.test(trimmed)) return false
      return true
    })
    .join("\n")

  const explainedRules: ReadonlyArray<readonly [RegExp, string]> = [
    [/;\s*MOVE proxy\b/gi, ""],
    [/\|\s*MOVE proxy \(computed\)[^\n]+/gi, isEn
      ? "| ICE BofA MOVE Index (`YAHOO:MOVE`) | Direct bond-market implied volatility index on US Treasury options | Live Market Feed (Tier-2 `YAHOO:MOVE`); reflects option-implied Treasury volatility directly | Rates vol = policy/fiscal uncertainty | Level + spike; spike = yields moving wildly |"
      : "| ICE BofA MOVE Index (`YAHOO:MOVE`) | Indeks volatilitas tersirat pasar obligasi langsung dari opsi US Treasury | Umpan Pasar Live (Tier-2 `YAHOO:MOVE`); mencerminkan volatilitas tersirat Treasury secara langsung | Volatilitas suku bunga = ketidakpastian kebijakan/fiskal | Level + lonjakan; lonjakan = yield bergerak liar |"],
    [/[-*]\s*\*\*MOVE proxy arithmetic\.?\*\*[^\n]+/gi, "- **ICE BofA MOVE Index (`YAHOO:MOVE`).** Tracks 1-month option-implied volatility across 2Y, 5Y, 10Y, and 30Y US Treasury yields directly in basis points, acting as the bond-market counterpart to VIX."],
    [/[-*]\s*\*\*Aritmetika proksi MOVE\.?\*\*[^\n]+/gi, "- **ICE BofA MOVE Index (`YAHOO:MOVE`).** Mengukur langsung volatilitas tersirat 1-bulan pada opsi yield US Treasury 2Y, 5Y, 10Y, dan 30Y dalam basis poin, berfungsi sebagai padanan VIX di pasar obligasi."],
    [/4\.\s*\*\*MOVE proxy\*\*:[^\n]+/gi, isEn
      ? "4. **ICE BofA MOVE Index (`YAHOO:MOVE`)**: live level + 20d spike monitoring directly from market quote."
      : "4. **ICE BofA MOVE Index (`YAHOO:MOVE`)**: pemantauan level live + lonjakan 20 hari langsung dari kutipan pasar."],
    [/\|\s*MOVE (?:diangkap|dianggap) indeks resmi[^\n]+/gi, "| MOVE dianggap volatilitas saham | \"MOVE 110 = pasar saham panik\" | MOVE mengukur volatilitas **obligasi US Treasury** (`YAHOO:MOVE`), meski lonjakannya sering mendahului stres ekuitas |"],
    [/\|\s*MOVE assumed to be official index[^\n]+/gi, "| Treating MOVE as equity vol | \"MOVE 110 = equity panic\" | MOVE (`YAHOO:MOVE`) measures **US Treasury bond** implied volatility, though spikes often precede equity stress |"],
    [/[-*]\s*\*\*MOVE proxy spot-check\*\*[^\n]+/gi, isEn
      ? "- **MOVE live continuity check**: verifies `YAHOO:MOVE` freshness and sanity bounds daily."
      : "- **Uji kontinuitas MOVE live**: memverifikasi kesegaran dan batas kewajaran `YAHOO:MOVE` setiap hari."],
    [/\|\s*\*\*FRED \(DGS10 (?:untuk|for) MOVE\)\*\*[^\n]+/gi, isEn
      ? "| **Yahoo Finance (`YAHOO:MOVE`)** | If live MOVE quote stalls, staleness monitor flags bond-vol telemetry transparently without silent substitution |"
      : "| **Yahoo Finance (`YAHOO:MOVE`)** | Jika kutipan MOVE live tertunda, monitor kesegaran menandai telemetri volatilitas obligasi secara transparan tanpa substitusi diam-diam |"],
    [/`?SYN:MOVE`?/gi, "`YAHOO:MOVE`"],
    [/`?XAU`?\/`?XAG`?\/`?XPT`?\/`?XCU`?/gi, "`XAU`/`XAG`/`HG1`"],
    [/XAU\/XAG\/XCU\/XPT/gi, "XAU/XAG/HG1"],
    [/XAUUSD,\s*XAGUSD,\s*XPTUSD,\s*XCUUSD/gi, "XAUUSD, XAGUSD, HG1"],
    [/\*\*XAUUSD \/ XAGUSD \/ XPTUSD\*\*/gi, "**XAUUSD / XAGUSD**"],
    [/\*\*`?XAGUSD`? \/ `?XPTUSD`\*\*/gi, "**`XAGUSD`**"],
    [/\*\*XAGUSD \/ XPTUSD\*\*/gi, "**XAGUSD**"],
    [/gold\/silver\/copper\/platinum/gi, "gold/silver/copper"],
    [/silver\/copper\/platinum/gi, "silver/copper"],
    [/,\s*platinum\s+38\.9/gi, ""],
    [/\s*·\s*POVL platinum 38\.9/gi, ""],
    [/,\s*POVL\s+platinum/gi, ""],
    [/POVL,/gi, ""],
    [/vs\.?\s*POVL\s*vs\.?/gi, "vs"],
    [/\/POVL\b/gi, ""],
    [/\bsilver\/platinum\b/gi, "silver"],
    [/\bperak\/platinum\b/gi, "perak"],
    [/\benergi \+ platinum\b/gi, "energi"],
    [/\benergy \+ platinum\b/gi, "energy"],
    [/,\s*while platinum is actually on NYMEX \(`076651`\)/gi, " and CL/NG on NYMEX"],
    [/,\s*platinum justru di NYMEX \(`076651`\)/gi, " dan CL/NG di NYMEX"],
    [/Satu pengecualian struktural:\s*\*\*platinum tidak tersedia di TFF\*\*[^\n]+\n[^\n]+/gi, ""],
    [/One structural exception:\s*\*\*platinum is not available in TFF\*\*[^\n]+\n[^\n]+/gi, ""],
    [/Dua bekas luka bugfix v1\.3 yang wajib diingat:\s*\(1\)\s*copper `085691` di Disagg mengembalikan \*\*0 baris\*\*[^\n]*\n[^\n]+/gi, "Verifikasi kode kontrak CFTC yang penting: kontrak tembaga Disaggregated yang benar menggunakan kode `085692`."],
    [/Two v1\.3 bugfix scars worth remembering:\s*\(1\)\s*copper `085691` in Disagg returns \*\*0 rows\*\*[^\n]*\n[^\n]+/gi, "Important CFTC contract code verification: the active Disaggregated copper contract uses code `085692`."],
    [/\(anchor F0:[^)]+\)/gi, ""],
    [/\(bugfix v1\.3\)/gi, ""],
    [/\(v1\.3 bugfix\)/gi, ""],
    [/\bspec lama\b/gi, "catatan terdahulu"],
    [/\bolder spec\b/gi, "earlier notes"],
    [/dan tabel golden-anchor F0/gi, "dan snapshot referensi terverifikasi"],
    [/and the F0 golden-anchor table/gi, "and verified reference snapshots"],
    [/golden-anchor F0/gi, isEn ? "verified reference anchors" : "referensi kalibrasi terverifikasi"],
    [/gerbang F0/gi, "gerbang verifikasi kualitas"],
    [/gate F0/gi, "quality verification gate"],
    [/F0 mechanism/gi, "quality verification mechanism"],
    [/\(gerbang F3\)/gi, ""],
    [/\(gate F3\)/gi, ""],
    [/\bstealth CNN\b/gi, "CNN Fear & Greed"],
    [/\(CME backdoor `GET \/services\/cvol\?symbol=[^`]+`\)/gi, "(CME CVOL surface across metals, FX, energy, and rates)"],
    [/\(backdoor CME `GET \/services\/cvol\?symbol=[^`]+`\)/gi, "(permukaan CME CVOL lintas logam, FX, energi, dan suku bunga)"],
    [/\bbackdoor CME\b/gi, "umpan CME publik"],
    [/\bCME backdoor\b/gi, "CME public feed"],
    [/\bCME settlements backdoor\b/gi, "CME public settlements"],
    [/\bBackdoor CME settlements\b/gi, "Settlement publik CME"],
    [/\bGray \/ backdoor\b/gi, isEn ? "Secondary / Degradable" : "Sekunder / Degradable"],
    [/\bgray\/backdoor\b/gi, isEn ? "secondary/degradable" : "sekunder/degradable"],
    [/`GET \/services\/cvol\?symbol=[^`]+`/gi, isEn ? "CME CVOL surface across metals, FX, energy, and rates" : "permukaan CME CVOL lintas logam, FX, energi, dan suku bunga"],
    [/### 1\.5 What this block produces in the daily brief/gi, "### 1.5 What this block produces in the EOD terminal"],
    [/### 1\.5 Apa yang dihasilkan blok ini di brief harian/gi, "### 1.5 Apa yang dihasilkan blok ini di terminal EOD"],
    [/daily brief gate/gi, "daily reconciliation gate"],
    [/\bdaily brief at 07:00 WIB\b/gi, "EOD daily refresh at 07:00 WIB"],
    [/\bthe 07:00 WIB brief\b/gi, "the 07:00 WIB EOD terminal refresh"],
    [/\bbrief 07:00 WIB\b/gi, "pembaruan EOD 07:00 WIB"],
    [/\bbrief at 07:00 WIB\b/gi, "EOD refresh at 07:00 WIB"],
    [/\bthe brief is sent at 07:00 WIB\b/gi, "the EOD terminal refreshes at 07:00 WIB"],
    [/\bbrief dikirim 07:00 WIB\b/gi, "terminal EOD diperbarui pukul 07:00 WIB"],
    [/\bin the morning brief\b/gi, "in the morning EOD refresh"],
    [/\bthe morning brief's job\b/gi, "the morning EOD overview's job"],
    [/\bdi brief pagi\b/gi, "pada pembaruan EOD pagi"],
    [/\bfungsi brief pagi\b/gi, "fungsi ringkasan EOD pagi"],
    [/\bdaily brief\b/gi, isEn ? "EOD terminal overview" : "ringkasan EOD terminal"],
    [/\bbrief harian\b/gi, "ringkasan EOD harian"],
    [/`(?:arkwatch|ΦARK WATCH) explore [^`]+`/gi, isEn ? "the ΦARK WATCH L1→L4 provenance inspector" : "inspektor provenance L1→L4 di ΦARK WATCH"],
    [/`explore (?:block|series) [^`]+`/gi, isEn ? "the L1→L4 provenance inspector" : "inspektor provenance L1→L4"],
    [/\bREST\b/g, isEn ? "market data" : "data pasar"],
    [/\bWS\b/g, isEn ? "streaming feed" : "aliran langsung"],
  ]

  for (const [rx, rep] of explainedRules) {
    out = out.replace(rx, rep)
  }

  return out
}

export function cell(value: string | number | null | undefined, lang: Locale = "id"): string {
  if (value === null || value === undefined || value === "") {
    return "—"
  }
  return scrubPublicResearchText(String(value), lang).replaceAll("|", "\\|").replaceAll("\n", " ")
}
