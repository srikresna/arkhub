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
    readId: "Naik = biaya pendanaan makin ketat; turun = pelonggaran moneter yang mendukung aset berisiko.",
    readEn: "Rising = tighter monetary conditions; falling = easing that supports risk assets."
  },
  "FRED:T10Y3M": {
    explainsId: "Selisih imbal hasil obligasi AS 10 tahun dikurangi 3 bulan (indikator kurva yield paling akurat untuk resesi).",
    explainsEn: "10-year minus 3-month US Treasury spread (classic recession/policy-curve gauge).",
    readId: "Positif (>0) = kurva normal; negatif (<0) = kurva terbalik (kebijakan moneter ketat).",
    readEn: "Positive = normal upward curve; negative = inverted curve signaling tight policy."
  },
  "FRED:T10Y2Y": {
    explainsId: "Selisih yield obligasi AS 10 tahun dikurangi 2 tahun (2s10s spread).",
    explainsEn: "10-year minus 2-year US Treasury yield spread (2s10s).",
    readId: "Di bawah 0 menandakan inversi; kembali naik melintasi 0 sering menandai transisi siklus.",
    readEn: "Below 0 signals inversion; un-inverting back above 0 often marks cycle transitions."
  },
  "FRED:DGS2": {
    explainsId: "Yield obligasi pemerintah AS tenor 2 tahun, paling sensitif terhadap ekspektasi suku bunga The Fed.",
    explainsEn: "2-year US Treasury nominal yield, most sensitive to the expected Fed rate path.",
    readId: "Melonjak cepat = pasar memprediksi The Fed lebih hawkish (Dolar kuat).",
    readEn: "Spiking = market pricing a more hawkish Fed (USD bullish)."
  },
  "FRED:DGS10": {
    explainsId: "Yield obligasi pemerintah AS tenor 10 tahun, patokan utama biaya pinjaman global.",
    explainsEn: "10-year US Treasury nominal yield, the global benchmark discount rate.",
    readId: "Terlalu tinggi membebani valuasi saham & properti; turun melonggarkan kondisi keuangan.",
    readEn: "Higher yields pressure equity valuations; falling yields ease financial conditions."
  },
  "FRED:DGS30": {
    explainsId: "Yield obligasi AS tenor 30 tahun, mencerminkan kekhawatiran inflasi & defisit fiskal jangka panjang.",
    explainsEn: "30-year US Treasury yield, capturing long-run inflation and fiscal supply premia.",
    readId: "Naik lebih cepat dari tenor pendek (bear steepening) menandakan pasar menuntut premi risiko fiskal lebih besar.",
    readEn: "Rising faster than short yields (bear steepening) flags rising term/fiscal risk premia."
  },
  "FRED:DFII10": {
    explainsId: "Bunga riil (TIPS 10 Tahun): imbal hasil obligasi AS setelah dikurangi ekspektasi inflasi.",
    explainsEn: "10-year US TIPS real yield: Treasury return after subtracting expected inflation.",
    readId: "Sign −1: naik = tekanan utama bagi Emas (XAUUSD) & BTC; turun = pendorong utama penguatan Emas.",
    readEn: "Sign −1: rising = primary headwind for Gold & BTC; falling = strongest tailwind for Gold."
  },
  "FRED:DFII5": {
    explainsId: "Bunga riil obligasi AS tenor 5 tahun (TIPS 5Y).",
    explainsEn: "5-year US TIPS real yield.",
    readId: "Mengukur ketatnya suku bunga riil jangka menengah; turun mendukung aset pertumbuhan dan logam mulia.",
    readEn: "Measures medium-term real borrowing tightness; falling supports growth assets and metals."
  },
  "FRED:T10YIE": {
    explainsId: "Breakeven Inflation 10 Tahun: perkiraan inflasi rata-rata 10 tahun versi pasar obligasi.",
    explainsEn: "10-year Breakeven Inflation: bond market's implied average inflation rate.",
    readId: "Stabil dekat 2.0–2.3% = ekspektasi terjaga; lonjakan > 2.6% = pasar cemas inflasi membandel.",
    readEn: "Anchored near 2.0–2.3% = healthy; > 2.6% flags de-anchoring inflation worries."
  },
  "FRED:CPIAUCSL": {
    explainsId: "Indeks Harga Konsumen AS (Headline CPI): ukuran biaya hidup bulanan masyarakat AS.",
    explainsEn: "US Headline Consumer Price Index (CPI): broad consumer inflation gauge.",
    readId: "Dievaluasi dari jaraknya terhadap target 2% The Fed: terlalu panas (>3%) maupun deflasi (<0%) sama-sama memberi skor negatif.",
    readEn: "Scored by distance from the Fed's 2% target: both overheating and deflation hurt stability."
  },
  "FRED:PCEPILFE": {
    explainsId: "Core PCE: ukuran inflasi inti favorit resmi The Fed (tanpa pangan & energi yang bergejolak).",
    explainsEn: "Core PCE Price Index: the Federal Reserve's preferred core inflation metric.",
    readId: "Menurun stabil menuju 2% membuka pintu pemangkasan suku bunga The Fed.",
    readEn: "Cooling steadily toward 2% creates room for Fed rate cuts."
  },
  "FRED:ICSA": {
    explainsId: "Klaim pengangguran awal mingguan AS (Initial Jobless Claims): detektor dini PHK.",
    explainsEn: "Weekly US Initial Jobless Claims: timely early detector of labor-market layoffs.",
    readId: "Sign −1: rendah = tenaga kerja sehat (positif); lonjakan tajam beruntun = sinyal peringatan resesi.",
    readEn: "Sign −1: low = resilient employment; sharp sustained spikes warn of recession."
  },
  "FRED:CCSA": {
    explainsId: "Klaim pengangguran lanjutan mingguan (Continuing Claims): mengukur berapa sulit mencari kerja baru.",
    explainsEn: "Continuing Jobless Claims: gauges how hard it is for laid-off workers to find new jobs.",
    readId: "Sign −1: tren naik terus-menerus menandakan pasar kerja mendingin lebih dalam.",
    readEn: "Sign −1: persistent upward trend signals cooling hiring demand."
  },
  "FRED:WALCL": {
    explainsId: "Total aset pada neraca The Fed (dalam juta USD): sumber utama likuiditas dolar global.",
    explainsEn: "Total Federal Reserve Balance Sheet assets ($M): core base of USD liquidity.",
    readId: "Naik (QE/ekspansi neraca) = tambahan likuiditas bagi BTC & saham; turun (QT) = likuiditas menyusut.",
    readEn: "Expanding (QE) = tailwind for BTC & equities; shrinking (QT) = liquidity drag."
  },
  "FISCAL:TGA_DAILY": {
    explainsId: "Saldo rekening kas Departemen Keuangan AS di The Fed (Treasury General Account).",
    explainsEn: "US Treasury cash balance held at the Fed (TGA).",
    readId: "TGA naik berarti pemerintah menyedot kas dari pasar (negatif likuiditas); TGA turun berarti kas dibelanjakan ke ekonomi.",
    readEn: "Rising TGA drains market liquidity; falling TGA injects cash into markets."
  },
  "FRED:RRPONTSYD": {
    explainsId: "Overnight Reverse Repo (RRP): dana parkir sementara bank/money market di The Fed.",
    explainsEn: "Fed Overnight Reverse Repo Facility (RRP): parked excess cash.",
    readId: "RRP turun = uang parkir keluar kembali ke pasar keuangan (menambah likuiditas).",
    readEn: "Falling RRP releases parked cash back into markets (liquidity tailwind)."
  },
  "FRED:BAMLH0A0HYM2": {
    explainsId: "High-Yield Corporate Credit Spread (ICE BofA HY OAS): premi risiko gagal bayar perusahaan AS.",
    explainsEn: "US High-Yield Credit Spread (HY OAS): corporate default risk premium.",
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
    explainsId: "Sahm Rule Recession Indicator: memicu peringatan resesi jika naik ≥ 0.50 poin persentase.",
    explainsEn: "Sahm Rule Recession Indicator: historically triggers recession alert at ≥ 0.50 pp.",
    readId: "Di bawah 0.50 = belum memicu sinyal resesi historis; ≥ 0.50 = alarm resesi aktif.",
    readEn: "Below 0.50 = no historical trigger; ≥ 0.50 = recession rule triggered."
  },
  "FRED:SOFR": {
    explainsId: "Secured Overnight Financing Rate: biaya pinjaman semalam beragun US Treasury yang menjadi patokan pasar uang repo AS.",
    explainsEn: "Secured Overnight Financing Rate: overnight Treasury-collateralized US money-market benchmark.",
    readId: "Normalnya menempel ketat di koridor Fed Funds; lonjakan mendadak di atas IORB/EFFR menandakan ketatnya likuiditas repo.",
    readEn: "Normally tracks the Fed Funds corridor; sudden spikes above IORB/EFFR signal repo funding tightness."
  },
  "FRED:IORB": {
    explainsId: "Interest on Reserve Balances: bunga yang dibayar The Fed atas simpanan cadangan bank komersial.",
    explainsEn: "Interest on Reserve Balances paid by the Federal Reserve on commercial bank reserves.",
    readId: "Menjadi lantai administratif koridor suku bunga The Fed.",
    readEn: "Acts as the administrative floor anchor of the Federal Reserve rate corridor."
  },
  "TREASURY:PAR_1_5Y": {
    explainsId: "Imbal hasil resmi US Treasury Par Curve tenor 1.5 Bulan dari publikasi Departemen Keuangan AS.",
    explainsEn: "Official US Treasury Par Yield Curve 1.5-Month tenor.",
    readId: "Sangat sensitif terhadap ekspektasi rapat FOMC terdekat (1–2 rapat ke depan).",
    readEn: "Tracks immediate 1–2 meeting FOMC policy expectations."
  },
  "TREASURY:PAR_7Y": {
    explainsId: "Imbal hasil resmi US Treasury Par Curve tenor 7 Tahun (tenor menengah kurva 5Y–10Y).",
    explainsEn: "Official US Treasury Par Yield Curve 7-Year tenor (mid-curve 5Y–10Y).",
    readId: "Mengukur tekanan durasi tenor menengah kurva (5Y–10Y) dan menjadi referensi pembiayaan korporasi jangka menengah.",
    readEn: "Measures mid-curve (5Y–10Y) duration pressure and medium-term corporate borrowing costs."
  },
  "TREASURY:PAR_20Y": {
    explainsId: "Imbal hasil resmi US Treasury Par Curve tenor 20 Tahun, ujung panjang yang sensitif terhadap pasokan lelang fiskal.",
    explainsEn: "Official US Treasury Par Yield Curve 20-Year tenor, a long-end maturity sensitive to fiscal supply.",
    readId: "Bila 20Y/30Y naik lebih tinggi dari 10Y, investor menuntut premi ekstra untuk risiko fiskal jangka panjang.",
    readEn: "When 20Y/30Y trade sharply above 10Y, investors demand extra fiscal/duration compensation."
  },
  "FRED:T5YIE": {
    explainsId: "5-Year Breakeven Inflation: ekspektasi inflasi rata-rata 5 tahun ke depan versi pasar obligasi Treasury vs TIPS.",
    explainsEn: "5-Year Breakeven Inflation: bond-market implied average inflation over the next 5 years.",
    readId: "Lebih sensitif terhadap harga energi dan kejutan CPI jangka pendek dibanding 10Y Breakeven.",
    readEn: "More responsive to energy shocks and near-term CPI surprises than 10Y Breakeven."
  },
  "FRED:T5YIFR": {
    explainsId: "5Y5Y Forward Inflation Expectation: ekspektasi inflasi 5 tahun yang dimulai 5 tahun dari sekarang (jangkar kredibilitas The Fed).",
    explainsEn: "5-Year, 5-Year Forward Inflation Expectation Rate: long-run Fed credibility anchor.",
    readId: "Tetap terjaga dekat 2.0–2.4% berarti kredibilitas The Fed utuh; menembus > 2.6% menandakan risiko de-anchoring.",
    readEn: "Anchored near 2.0–2.4% signals intact Fed credibility; > 2.6% warns of inflation de-anchoring."
  },
  "FRED:THREEFYTP10": {
    explainsId: "Kim-Wright 10Y Term Premium (Federal Reserve Board): pembanding independen terhadap model ACM NY Fed.",
    explainsEn: "Kim-Wright 10Y Term Premium (Federal Reserve Board): independent cross-check to NY Fed ACM.",
    readId: "Kenaikan bersamaan pada ACM10Y dan Kim-Wright 10Y mengonfirmasi premi risiko durasi sungguhan.",
    readEn: "Concurrent spikes in ACM10Y and Kim-Wright 10Y confirm genuine duration risk premia."
  },
  "NYFED:ACMTP01": {
    explainsId: "NY Fed ACM 1-Year Term Premium: kompensasi risiko durasi pada tenor 1 tahun.",
    explainsEn: "NY Fed ACM 1-Year Term Premium: duration risk premium at the 1Y tenor.",
    readId: "Biasanya kecil dan stabil; lonjakan mencerminkan ketidakpastian jalur suku bunga jangka pendek.",
    readEn: "Usually small and stable; rises reflect elevated near-term policy uncertainty."
  },
  "NYFED:ACMTP02": {
    explainsId: "NY Fed ACM 2-Year Term Premium: premi risiko tenor 2 tahun dari model Adrian–Crump–Moench.",
    explainsEn: "NY Fed ACM 2-Year Term Premium from the Adrian–Crump–Moench model.",
    readId: "Membantu memisahkan apakah pergerakan DGS2 berasal dari ekspektasi FOMC atau premi volatilitas.",
    readEn: "Separates DGS2 repricing into FOMC expectations versus volatility premia."
  },
  "NYFED:ACMTP05": {
    explainsId: "NY Fed ACM 5-Year Term Premium: premi durasi tenor menengah kurva (5Y–10Y).",
    explainsEn: "NY Fed ACM 5-Year Term Premium: mid-curve (5Y–10Y) duration risk compensation.",
    readId: "Kenaikan konsisten menekan saham durasi menengah dan memperketat kondisi finansial.",
    readEn: "Persistent rises tighten medium-term financial conditions."
  },
  "NYFED:ACMTP10": {
    explainsId: "NY Fed ACM 10-Year Term Premium: kompensasi risiko fiskal & durasi pada tenor 10Y (bobot 30% Pilar B).",
    explainsEn: "NY Fed ACM 10-Year Term Premium: fiscal and duration risk premium at 10Y (30% weight in Pillar B).",
    readId: "Sign −1: lonjakan cepat Δ60d membebani XAUUSD, NQ1, dan obligasi durasi panjang.",
    readEn: "Sign −1: rapid 60-day spikes weigh on Gold, Nasdaq, and long-duration bonds."
  },
  "NYFED:HLW_RSTAR": {
    explainsId: "Holston–Laubach–Williams r* (model NY Fed adaptasi 2023): estimasi suku bunga riil netral AS (input Pilar A).",
    explainsEn: "Holston–Laubach–Williams r* (NY Fed 2023 model): US natural real interest rate anchor for Pillar A.",
    readId: "Jika suku bunga riil (DFF − EXPINF_1Y) jauh di atas HLW r*, kebijakan moneter bersifat restriktif.",
    readEn: "When real short rates (DFF − EXPINF_1Y) sit well above HLW r*, policy is restrictive."
  },
  "NYFED:LW_RSTAR": {
    explainsId: "Laubach–Williams r*: model pembanding suku bunga riil netral satu sisi dari NY Fed.",
    explainsEn: "Laubach–Williams r*: one-sided natural real rate benchmark from NY Fed.",
    readId: "Dipakai bersama HLW r* untuk memverifikasi apakah kisaran bunga netral bergeser naik secara struktural.",
    readEn: "Paired with HLW r* to gauge structural shifts in the neutral real interest rate."
  },
  "CLEVE:EXPINF_1Y": {
    explainsId: "Ekspektasi Inflasi 1-Tahun model Cleveland Fed (gabungan survei, TIPS, dan swap inflasi), dipakai menghitung suku bunga riil jangka pendek Pilar A.",
    explainsEn: "Cleveland Fed 1-Year Expected Inflation model, used to compute the real short-term policy rate in Pillar A.",
    readId: "Semakin rendah EXPINF_1Y saat DFF tetap tinggi, semakin ketat suku bunga riil jangka pendek.",
    readEn: "Lower EXPINF_1Y with sticky DFF makes short-term real policy more restrictive."
  },
  "CLEVE:EXPINF_10Y": {
    explainsId: "Ekspektasi Inflasi 10-Tahun model Cleveland Fed: estimasi murni ekspektasi inflasi jangka panjang tanpa distorsi likuiditas TIPS.",
    explainsEn: "Cleveland Fed 10-Year Expected Inflation model: clean long-run expectation free of TIPS liquidity noise.",
    readId: "Selisih T10YIE − EXPINF_10Y mengukur premi risiko inflasi (IRP) di pasar obligasi.",
    readEn: "T10YIE minus EXPINF_10Y estimates the bond market's Inflation Risk Premium (IRP)."
  },
  "CLEVE:REALRATE_1Y": {
    explainsId: "Suku Bunga Riil 1-Tahun model Cleveland Fed.",
    explainsEn: "Cleveland Fed 1-Year Expected Real Interest Rate model.",
    readId: "Mengukur ketatnya biaya uang riil jangka pendek bagi rumah tangga dan korporasi.",
    readEn: "Tracks short-horizon real borrowing tightness."
  },
  "CLEVE:REALRATE_10Y": {
    explainsId: "Suku Bunga Riil 10-Tahun model Cleveland Fed: pembanding bebas distorsi likuiditas terhadap FRED:DFII10.",
    explainsEn: "Cleveland Fed 10-Year Expected Real Rate: liquidity-clean cross-check to FRED:DFII10.",
    readId: "Perbedaan lebar antara DFII10 dan REALRATE_10Y menandakan tekanan likuiditas pada pasar TIPS.",
    readEn: "Wide divergence from DFII10 highlights TIPS market liquidity premia."
  },
  "CLEVE:IRP_10Y_MODEL": {
    explainsId: "Inflation Risk Premium 10Y (Cleveland Fed): premi asuransi ekstra yang dibayar pasar atas ketidakpastian inflasi.",
    explainsEn: "Cleveland Fed 10-Year Inflation Risk Premium: insurance premium paid for inflation uncertainty.",
    readId: "Naik berarti pasar semakin cemas terhadap kejutan inflasi ekor atas.",
    readEn: "Rising IRP indicates heightened market anxiety over upside inflation tail risks."
  },
  "FRED:CFNAIMA3": {
    explainsId: "Chicago Fed National Activity Index (rata-rata 3 bulan dari 85 indikator produksi, tenaga kerja, konsumsi & pesanan), bobot 45% Pilar D.",
    explainsEn: "Chicago Fed National Activity Index 3M avg (85 real-economy indicators), 45% weight in Pillar D.",
    readId: "0.00 = tumbuh sesuai tren historis; > 0 = di atas tren; di bawah −0.70 secara historis menandai resesi.",
    readEn: "0.00 = trend growth; > 0 = above-trend expansion; below −0.70 historically signals recession."
  },
  "NYFED:MCT": {
    explainsId: "NY Fed Multivariate Core Trend: filter Bayesian untuk memisahkan inflasi inti persisten dari noise sementara (bobot 35% Pilar C).",
    explainsEn: "NY Fed Multivariate Core Trend: Bayesian dynamic factor filter of persistent core inflation (35% weight in Pillar C).",
    readId: "Mendekati 2.0% memberi keyakinan The Fed bahwa disinflasi bersifat tahan lama.",
    readEn: "Convergence toward 2.0% confirms durable underlying disinflation."
  },
  "FRED:DALLAS_TRIM_12M": {
    explainsId: "Dallas Fed Trimmed Mean PCE 12M: inflasi PCE setelah memangkas komponen naik/turun paling ekstrem (bobot 25% Pilar C).",
    explainsEn: "Dallas Fed 12M Trimmed Mean PCE: tail-trimmed core inflation gauge (25% weight in Pillar C).",
    readId: "Menyaring distorsi satu sektor; jaraknya terhadap 2% menunjukkan keluasan tekanan harga.",
    readEn: "Filters single-sector outliers; distance from 2% measures inflation breadth."
  },
  "FRED:ANFCI": {
    explainsId: "Chicago Fed Adjusted National Financial Conditions Index (105 variabel finansial diortogonalisasi terhadap siklus ekonomi), bobot 45% Pilar F.",
    explainsEn: "Chicago Fed Adjusted NFCI (105 financial variables orthogonalized to macro growth), 45% weight in Pillar F.",
    readId: "Sign −1: negatif (< 0) = kondisi finansial longgar/mendukung; positif (> 0) = kondisi ketat/stres.",
    readEn: "Sign −1: negative (< 0) = looser than average financial conditions; positive (> 0) = tight/stressed."
  },
  "EODHD:CDS_US": {
    explainsId: "Premi asuransi risiko gagal bayar obligasi pemerintah AS tenor 10 tahun (US 10Y Sovereign Credit Default Swap, Damodaran via EODHD) dalam satuan basis poin (bps).",
    explainsEn: "10-year US Sovereign Credit Default Swap (CDS) spread (Damodaran via EODHD) in basis points (bps), pricing insurance against US government default risk.",
    readId: "Sign −1: spread rendah (~25–45 bps) menandakan kepercayaan fiskal stabil; lonjakan cepat di atas 55–70 bps menandai stres plafon utang atau risiko fiskal AS.",
    readEn: "Sign −1: low spreads (~25–45 bps) reflect stable fiscal confidence; rapid spikes above 55–70 bps flag US debt-ceiling or sovereign fiscal stress."
  },
  "EODHD:CMDI": {
    explainsId: "NY Fed Corporate Market Distress Index (Headline Market, skala 0–1 sejak 2005), bobot 35% Pilar F.",
    explainsEn: "NY Fed Corporate Market Distress Index (Headline Market, 0–1 scale since 2005), 35% weight in Pillar F.",
    readId: "Sign −1: < 0.25 = pasar kredit berfungsi normal; > 0.40 = dislokasi pasar obligasi primer/sekunder (RISK-OFF).",
    readEn: "Sign −1: < 0.25 = normal bond market functioning; > 0.40 = systemic corporate debt distress (RISK-OFF)."
  },
  "EODHD:CMDI_IG": {
    explainsId: "NY Fed Corporate Market Distress Index: segmen Investment Grade (IG).",
    explainsEn: "NY Fed Corporate Market Distress Index: Investment Grade (IG) segment.",
    readId: "Stres pada IG jauh lebih serius dibanding HY karena menyentuh pendanaan korporasi kelas utama.",
    readEn: "IG distress is systemically more severe than HY spikes as it impacts prime corporate funding."
  },
  "EODHD:CMDI_HY": {
    explainsId: "NY Fed Corporate Market Distress Index: segmen High Yield (HY).",
    explainsEn: "NY Fed Corporate Market Distress Index: High Yield (HY) segment.",
    readId: "Sensitif terhadap risiko gagal bayar perusahaan ber-leverage tinggi; mendahului stres pasar ekuitas.",
    readEn: "Sensitive to leveraged corporate credit risk; often leads equity drawdowns."
  },
  "FRED:WRESBAL": {
    explainsId: "Saldo Cadangan Bank Komersial di The Fed (H.4.1, juta USD), bobot 40% Pilar E.",
    explainsEn: "Commercial bank reserve balances held at Federal Reserve Banks (H.4.1, $M), 40% weight in Pillar E.",
    readId: "Aliran 13-mingguan positif menopang likuiditas pasar; penurunan mendekati zona langka memicu gejolak repo.",
    readEn: "Positive 13-week reserve impulse supports risk assets; scarcity triggers repo/funding volatility."
  },
  "FRED:BAMLC0A0CM": {
    explainsId: "ICE BofA US Corporate Investment-Grade OAS: spread kredit obligasi korporasi berperingkat tinggi.",
    explainsEn: "ICE BofA US Corporate Investment-Grade Option-Adjusted Spread.",
    readId: "Baseline tenang ~0.8–1.2%; pelebaran cepat menandakan stres likuiditas institusi yang lebih dalam.",
    readEn: "Calm baseline ~0.8–1.2%; rapid widening signals deeper institutional funding stress."
  },
  "FRED:UNRATE": {
    explainsId: "Tingkat Pengangguran Resmi AS (U-3, BLS bulanan): input dasar perhitungan Sahm Rule.",
    explainsEn: "Official US U-3 Unemployment Rate (monthly BLS): core input for the Sahm Rule.",
    readId: "Kenaikan beruntun dari titik terendah siklus adalah pemicu utama peringatan resesi.",
    readEn: "Consecutive rises off cycle lows drive recession-onset alerts."
  },
  "NYFED:SRF_TOTAL": {
    explainsId: "Standing Repo Facility (NY Fed, dalam USD): fasilitas pinjaman repo darurat/penyangga dari The Fed ke dealer.",
    explainsEn: "NY Fed Standing Repo Facility daily take-up (USD): liquidity backstop for primary dealers.",
    readId: "Biasanya mendekati $0; lonjakan miliaran USD pada akhir bulan/kuartal menandakan tekanan likuiditas pasar uang.",
    readEn: "Normally near $0; multi-billion take-up signals money-market liquidity strain."
  },
  "STABLE:USDC_CHG30D_PCT": {
    explainsId: "Perubahan persentase 30 hari pasokan beredar stablecoin USDC (dalam %): proksi aliran dolar kripto yang teregulasi AS.",
    explainsEn: "30-day percentage change in circulating USDC stablecoin supply (%): regulated US dollar on-chain liquidity impulse.",
    readId: "Pertumbuhan positif menunjukkan pencetakan dolar baru masuk ke ekosistem kripto (tailwind likuiditas); kontraksi negatif menandai arus keluar modal.",
    readEn: "Positive 30D growth signals net fiat-to-crypto dollar minting (liquidity tailwind); negative readings reflect capital redemptions."
  },
  "CBOE:PC_DJX": {
    explainsId: "Rasio volume Put/Call opsi indeks Dow Jones 1/100 (DJX) di CBOE: ukuran sentimen lindung nilai opsi pada indeks Dow.",
    explainsEn: "CBOE Dow Jones Industrial Average 1/100 Index (DJX) options Put/Call volume ratio: hedging sentiment gauge on Dow index options.",
    readId: "Rasio tinggi menandakan permintaan proteksi penurunan (hedging) atau kecemasan pasar; lonjakan ekstrem pada volume tipis perlu dikonfirmasi dengan rasio SPX/Total.",
    readEn: "Elevated ratios signal heavier downside hedging demand; extreme spikes on thin DJX volume should be cross-checked against SPX and Total P/C ratios."
  }
}

export function isFractionBpsUnit(unit?: string, seriesId?: string): boolean {
  const low = (unit ?? "").trim().toLowerCase()
  if (!low.startsWith("fraction")) return false
  if (low.includes("bps") || low.includes("bp")) return true
  const idUp = (seriesId ?? "").trim().toUpperCase()
  return idUp.includes("CDS") || idUp.includes("SPREAD")
}

export function humanizeUnitText(unit?: string, seriesId?: string): string {
  const raw = (unit ?? "").trim()
  if (!raw) return ""
  if (isFractionBpsUnit(raw, seriesId)) return "bps"
  return raw
    .replace(/\s*\([^)]*(?:unit-registry|in the view|view\/|×10\^|x10\^|→)[^)]*\)/gi, "")
    .replace(/;[^)]*(?:unit-registry|in the view|view\/|×10\^|x10\^|→).*$/gi, "")
    .replace(/\s*\(\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()
}

export function getCuratedSeriesGuide(seriesId: string): SeriesBeginnerGuide | null {
  return SERIES_GUIDES[seriesId] ?? null
}

export function getSeriesBeginnerGuide(
  seriesId: string,
  meta?: { readonly name?: string; readonly block?: string; readonly unit?: string; readonly freq?: string } | null
): SeriesBeginnerGuide {
  const exact = SERIES_GUIDES[seriesId]
  if (exact) return exact
  const label = meta?.name || seriesId
  const cleanUnit = humanizeUnitText(meta?.unit, seriesId)
  const unitTxt = cleanUnit ? ` (${cleanUnit})` : ""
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
  if (win === 520) return isId ? "520 mgg (10 thn)" : "520w (10y)"
  if (win === 260) return isId ? "260 mgg (5 thn)" : "260w (5y)"
  if (win >= 240 && win <= 270) return isId ? `${win} hari (~1 thn)` : `${win}d (~1y)`
  if (win === 60) return isId ? "60 bln (5 thn)" : "60m (5y)"
  if (win === 48) return isId ? "48 bln (4 thn)" : "48m (4y)"
  if (win === 52) return isId ? "52 mgg (1 thn)" : "52w (1y)"
  return String(win)
}
