export interface SeriesBeginnerGuide {
  readonly explainsId: string
  readonly explainsEn: string
  readonly readId: string
  readonly readEn: string
}

const SERIES_GUIDES: Readonly<Record<string, SeriesBeginnerGuide>> = {
  "FRED:DFF": {
    explainsId: "Suku bunga acuan harian The Fed (Effective Federal Funds Rate).",
    explainsEn: "Daily Federal Reserve policy interest rate (Effective Fed Funds Rate).",
    readId: "Naik = uang makin mahal (rem ekonomi); turun = pelonggaran yang mendorong aset berisiko.",
    readEn: "Rising = tighter monetary brakes; falling = easing that supports risk assets."
  },
  "FRED:T10Y3M": {
    explainsId: "Selisih imbal hasil obligasi AS 10 tahun dikurangi 3 bulan (indikator kurva yield paling akurat untuk resesi).",
    explainsEn: "10-year minus 3-month US Treasury spread (classic recession/policy-curve gauge).",
    readId: "Positif (>0) = kurva normal sehat; negatif (<0) = kurva terbalik (rem moneter ketat).",
    readEn: "Positive = normal upward curve; negative = inverted warning of tight brakes."
  },
  "FRED:T10Y2Y": {
    explainsId: "Selisih yield obligasi AS 10 tahun dikurangi 2 tahun (2s10s spread).",
    explainsEn: "10-year minus 2-year US Treasury yield spread (2s10s).",
    readId: "Di bawah 0 menandakan inversi; kembali naik melintasi 0 sering menandai transisi siklus.",
    readEn: "Below 0 signals inversion; un-inverting back above 0 often marks cycle transitions."
  },
  "FRED:DGS2": {
    explainsId: "Yield obligasi pemerintah AS tenor 2 tahun — paling sensitif terhadap ekspektasi suku bunga The Fed.",
    explainsEn: "2-year US Treasury nominal yield — most sensitive to expected Fed rate path.",
    readId: "Melonjak cepat = pasar memprediksi The Fed lebih hawkish (Dolar kuat).",
    readEn: "Spiking = market pricing a more hawkish Fed (USD bullish)."
  },
  "FRED:DGS10": {
    explainsId: "Yield obligasi pemerintah AS tenor 10 tahun — patokan utama biaya pinjaman global.",
    explainsEn: "10-year US Treasury nominal yield — global benchmark discount rate.",
    readId: "Terlalu tinggi membebani valuasi saham & properti; turun melonggarkan kondisi keuangan.",
    readEn: "Higher yields pressure equity valuations; falling yields ease financial conditions."
  },
  "FRED:DGS30": {
    explainsId: "Yield obligasi AS tenor 30 tahun — mencerminkan kekhawatiran inflasi & defisit fiskal jangka panjang.",
    explainsEn: "30-year US Treasury yield — captures long-run inflation and fiscal supply premia.",
    readId: "Naik lebih cepat dari tenor pendek (bear steepening) menandakan pasar menuntut premi risiko fiskal lebih besar.",
    readEn: "Rising faster than short yields (bear steepening) flags rising term/fiscal risk premia."
  },
  "FRED:DFII10": {
    explainsId: "Bunga riil (TIPS 10 Tahun) — imbal hasil obligasi AS setelah dikurangi ekspektasi inflasi.",
    explainsEn: "10-year US TIPS real yield — Treasury return after subtracting expected inflation.",
    readId: "Sign −1: naik = musuh utama Emas (XAUUSD) & BTC; turun = bahan bakar terkuat reli Emas.",
    readEn: "Sign −1: rising = primary headwind for Gold & BTC; falling = strongest tailwind for Gold."
  },
  "FRED:DFII5": {
    explainsId: "Bunga riil obligasi AS tenor 5 tahun (TIPS 5Y).",
    explainsEn: "5-year US TIPS real yield.",
    readId: "Mengukur ketatnya suku bunga riil jangka menengah; turun mendukung aset pertumbuhan dan logam mulia.",
    readEn: "Measures medium-term real borrowing tightness; falling supports growth assets and metals."
  },
  "FRED:T10YIE": {
    explainsId: "Breakeven Inflation 10 Tahun — perkiraan inflasi rata-rata 10 tahun versi pasar obligasi.",
    explainsEn: "10-year Breakeven Inflation — bond market's implied average inflation rate.",
    readId: "Stabil dekat 2.0–2.3% = ekspektasi terjaga; lonjakan > 2.6% = pasar cemas inflasi membandel.",
    readEn: "Anchored near 2.0–2.3% = healthy; > 2.6% flags de-anchoring inflation worries."
  },
  "FRED:CPIAUCSL": {
    explainsId: "Indeks Harga Konsumen AS (Headline CPI) — ukuran biaya hidup bulanan masyarakat AS.",
    explainsEn: "US Headline Consumer Price Index (CPI) — broad consumer inflation gauge.",
    readId: "Dievaluasi dari jaraknya terhadap target 2% The Fed: terlalu panas (>3%) maupun deflasi (<0%) sama-sama memberi skor negatif.",
    readEn: "Scored by distance from the Fed's 2% target: both overheating and deflation hurt stability."
  },
  "FRED:PCEPILFE": {
    explainsId: "Core PCE — ukuran inflasi inti favorit resmi The Fed (tanpa pangan & energi yang bergejolak).",
    explainsEn: "Core PCE Price Index — the Federal Reserve's preferred core inflation metric.",
    readId: "Menurun stabil menuju 2% membuka pintu pemangkasan suku bunga The Fed.",
    readEn: "Cooling steadily toward 2% unlocks Fed rate cuts."
  },
  "FRED:ICSA": {
    explainsId: "Klaim pengangguran awal mingguan AS (Initial Jobless Claims) — detektor dini PHK.",
    explainsEn: "Weekly US Initial Jobless Claims — timely early detector of labor-market layoffs.",
    readId: "Sign −1: rendah = tenaga kerja sehat (positif); lonjakan tajam beruntun = sinyal peringatan resesi.",
    readEn: "Sign −1: low = resilient employment; sharp sustained spikes warn of recession."
  },
  "FRED:CCSA": {
    explainsId: "Klaim pengangguran lanjutan mingguan (Continuing Claims) — mengukur berapa sulit mencari kerja baru.",
    explainsEn: "Continuing Jobless Claims — gauges how hard it is for laid-off workers to find new jobs.",
    readId: "Sign −1: tren naik terus-menerus menandakan pasar kerja mendingin lebih dalam.",
    readEn: "Sign −1: persistent upward trend signals cooling hiring demand."
  },
  "FRED:WALCL": {
    explainsId: "Total aset pada neraca The Fed (dalam juta USD) — sumber utama likuiditas dolar global.",
    explainsEn: "Total Federal Reserve Balance Sheet assets ($M) — core base of USD liquidity.",
    readId: "Naik (QE/injeksi) = air pasang bagi BTC & saham; turun (QT) = likuiditas menyusut.",
    readEn: "Expanding (QE) = tailwind for BTC & equities; shrinking (QT) = liquidity drag."
  },
  "FISCAL:TGA_DAILY": {
    explainsId: "Saldo rekening kas Departemen Keuangan AS di The Fed (Treasury General Account).",
    explainsEn: "US Treasury cash balance held at the Fed (TGA).",
    readId: "TGA naik berarti pemerintah menyedot kas dari pasar (negatif likuiditas); TGA turun berarti kas dibelanjakan ke ekonomi.",
    readEn: "Rising TGA drains market liquidity; falling TGA injects cash into markets."
  },
  "FRED:RRPONTSYD": {
    explainsId: "Overnight Reverse Repo (RRP) — dana parkir sementara bank/money market di The Fed.",
    explainsEn: "Fed Overnight Reverse Repo Facility (RRP) — parked excess cash.",
    readId: "RRP turun = uang parkir keluar kembali ke pasar keuangan (menambah likuiditas).",
    readEn: "Falling RRP releases parked cash back into markets (liquidity tailwind)."
  },
  "FRED:BAMLH0A0HYM2": {
    explainsId: "High-Yield Corporate Credit Spread (ICE BofA HY OAS) — premi risiko gagal bayar perusahaan AS.",
    explainsEn: "US High-Yield Credit Spread (HY OAS) — corporate default risk premium.",
    readId: "Sign −1: rendah/sempit = investor tenang; melebar cepat = alarm stres kredit RISK-OFF.",
    readEn: "Sign −1: tight spreads = calm credit; sharp widening = active RISK-OFF alarm."
  },
  "FRED:VIXCLS": {
    explainsId: "Indeks Volatilitas S&P 500 30-hari (VIX / 'Fear Gauge').",
    explainsEn: "CBOE 30-day S&P 500 implied volatility index (VIX).",
    readId: "< 15 = sangat tenang; 15–22 = normal; > 25–30 = ketakutan tinggi & ayunan harga lebar.",
    readEn: "< 15 = calm; 15–22 = normal; > 25–30 = elevated fear and wide swings."
  },
  "CBOE:VIX9D": {
    explainsId: "Volatilitas tersirat S&P 500 jangka sangat pendek (9 hari).",
    explainsEn: "CBOE 9-day short-dated S&P 500 implied volatility.",
    readId: "Jika VIX9D naik melampaui VIX 30-hari (Backwardation), pasar sedang panik terhadap event dekat.",
    readEn: "When VIX9D exceeds 30-day VIX (Backwardation), markets price acute near-term event panic."
  },
  "FRED:VXVCLS": {
    explainsId: "Volatilitas tersirat S&P 500 tenor 3 bulan (VIX3M).",
    explainsEn: "CBOE 3-month S&P 500 implied volatility (VIX3M).",
    readId: "Normalnya lebih tinggi dari VIX; jika VIX > VIX3M, struktur volatilitas sedang stres.",
    readEn: "Normally above spot VIX; VIX > VIX3M flags stressed hedging structure."
  },
  "FRED:DTWEXBGS": {
    explainsId: "Indeks Dolar AS Luas (Trade-Weighted Broad Dollar Index).",
    explainsEn: "Trade-Weighted Broad US Dollar Index.",
    readId: "Dolar menguat tajam umumnya menekan komoditas (Emas/Minyak) dan mata uang negara berkembang.",
    readEn: "Sharp USD strength generally pressures commodities and non-USD currencies."
  },
  "FRED:SAHMREALTIME": {
    explainsId: "Sahm Rule Recession Indicator — memicu peringatan resesi jika naik ≥ 0.50 poin persentase.",
    explainsEn: "Sahm Rule Recession Indicator — historically triggers recession alert at ≥ 0.50 pp.",
    readId: "Di bawah 0.50 = belum memicu sinyal resesi historis; ≥ 0.50 = alarm resesi aktif.",
    readEn: "Below 0.50 = no historical trigger; ≥ 0.50 = recession rule triggered."
  }
}

export function getSeriesBeginnerGuide(
  seriesId: string,
  meta?: { readonly name?: string; readonly block?: string; readonly unit?: string; readonly freq?: string } | null
): SeriesBeginnerGuide {
  const exact = SERIES_GUIDES[seriesId]
  if (exact) return exact
  const label = meta?.name || seriesId
  const unitTxt = meta?.unit ? ` (${meta.unit})` : ""
  const blockTxt = meta?.block ? ` Blok ${meta.block}` : ""
  return {
    explainsId: `Indikator makro resmi "${label}"${unitTxt} yang tercatat pada${blockTxt || " registri makro"} untuk mengukur kondisi ekonomi riil tanpa revisi tersembunyi.`,
    explainsEn: `Official macro series "${label}"${unitTxt} tracked in the registry to measure real economic conditions.`,
    readId: "Bandingkan posisi angka terbaru terhadap tren historis pada grafik di atas: pergerakan tajam keluar dari rentang normal sering mendahului perubahan sentimen pasar.",
    readEn: "Compare the latest reading against its historical chart range: sharp moves outside normal bands often lead market regime shifts."
  }
}

export function explainRole(role: string, isId: boolean): string {
  const r = role.toLowerCase()
  if (r === "z") {
    return isId ? "Masuk rumus Z-score" : "Feeds Z-score math"
  }
  if (r === "state") {
    return isId ? "Penentu label status" : "Drives state label"
  }
  if (r === "display") {
    return isId ? "Konteks tampilan" : "Context display only"
  }
  return role
}

export function explainWindow(win: number | null | undefined, isId: boolean): string {
  if (!win) return "—"
  if (win >= 1200) return isId ? `${win} hari (~5 thn)` : `${win}d (~5y)`
  if (win >= 700) return isId ? `${win} hari (~3 thn)` : `${win}d (~3y)`
  if (win >= 240 && win <= 270) return isId ? `${win} hari (~1 thn)` : `${win}d (~1y)`
  if (win === 48) return isId ? "48 bln (4 thn)" : "48m (4y)"
  if (win === 52) return isId ? "52 mgg (1 thn)" : "52w (1y)"
  return String(win)
}
