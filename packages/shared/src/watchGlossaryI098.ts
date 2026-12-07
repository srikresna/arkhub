import type { WatchGlossaryEntry } from "./watchGlossaryMacro"

export const WATCH_GLOSSARY_I098: Readonly<Record<string, WatchGlossaryEntry>> = {
  djks_event_jump: {
    key: "djks_event_jump",
    stage: "local",
    domain: "audit",
    titleId: "Lompatan Event Tersirat Opsi DJKS (σ_J) & Gerak Ekspektasi 0,798σ",
    titleEn: "DJKS Options-Implied Event Jump (σ_J) & 0.798σ Expected Move",
    plainId:
      "Mengukur besarnya lonjakan harga yang sudah diperhitungkan pasar opsi khusus untuk hari rilis data makro (CPI, NFP, FOMC) berdasarkan selisih volatilitas tersirat tenor pendek vs menengah pada S&P 500, BTC, dan ETH. Nilai gerak ekspektasi tinggi berarti pasar sudah membayar mahal proteksi kejutan (rawan pembalikan pasca rilis), sedangkan nilai rendah berarti risiko kejutan belum banyak dihargai.",
    plainEn:
      "Estimates the options-implied price jump priced specifically for scheduled macro release days (CPI, NFP, FOMC) from short- versus medium-tenor implied volatility across S&P 500, BTC, and ETH. High expected moves mean event risk is heavily priced (raising post-release vol-crush odds), whereas low readings mean markets are pricing little gap risk.",
    formula:
      "σ_J = √(max(0, (σ_1^2 − σ_2^2) / (1/T_1 − 1/T_2))) · E[|r_J|] = √(2/π) · σ_J ≈ 0.798 · σ_J",
    foundationId:
      "Dubinsky, Johannes, Kaeck & Seeger (2019, Review of Financial Studies) membuktikan bahwa lonjakan varians tersirat pada tenor pendek sebelum pengumuman terjadwal secara langsung mencerminkan varians lompatan terantisipasi oleh pasar opsi. Penggabungan dengan persentil IV pra-rilis (Hu, Pan, Wang & Zhu, 2022) memisahkan sesi ketidakpastian tinggi yang sudah terharga penuh dari sesi ketika opsi masih murah relatif terhadap risiko kejutan makro.",
    foundationEn:
      "Dubinsky, Johannes, Kaeck & Seeger (2019, Review of Financial Studies) show that front-tenor implied variance elevation ahead of scheduled announcements isolates option-implied jump variance cleanly. Pairing σ_J with the pre-event IV percentile (Hu, Pan, Wang & Zhu, 2022) distinguishes fully priced uncertainty buildup from underpriced macro event risk.",
    references: [
      "Dubinsky, Johannes, Kaeck & Seeger (2019), Option Pricing of Earnings Announcement Risks, Review of Financial Studies 32(2)",
      "Hu, Pan, Wang & Zhu (2022), Premium for Heightened Uncertainty: Explaining Pre-Announcement Market Returns, Journal of Financial Economics 145(3)"
    ],
    marketImpactId:
      "Ketika gerak ekspektasi 0,798·σ_J dan persentil IV pra-rilis sudah sangat tinggi (> P80), kejutan sesuai konsensus sering memicu kompresi volatilitas (vol crush) dan pembalikan cepat; sebaliknya, σ_J rendah menjelang katalis CPI/FOMC berisiko memicu re-pricing tajam bila kejutan melampaui ±1σ.",
    marketImpactEn:
      "When 0.798·σ_J and pre-event IV percentile are elevated (> P80), in-line prints frequently trigger volatility crush and rapid mean reversion; conversely, compressed σ_J ahead of CPI or FOMC catalysts raises gap-risk if actual surprises breach ±1σ."
  },
  regime_conditional_surprise: {
    key: "regime_conditional_surprise",
    stage: "local",
    domain: "macro",
    titleId: "Matriks Kejutan Makro Bersyarat Rezim (ρ_SB × COT_Z × JK × HAR-RV-J)",
    titleEn: "Regime-Conditional Macro Surprise Matrix (ρ_SB × COT_Z × JK × HAR-RV-J)",
    plainId:
      "Memetakan bagaimana reaksi historis aset terhadap 10 keluarga kejutan data makro utama (CPI, NFP, FOMC, PDB, dll.) berubah sesuai rezim korelasi Saham–Obligasi dan kepadatan posisi COT. Kejutan yang searah rezim aktif cenderung berlanjut beberapa hari, sedangkan kejutan yang menabrak posisi COT padat lebih sering berbalik cepat.",
    plainEn:
      "Maps how asset reactions across 10 major macro surprise families (CPI, NFP, FOMC, GDP, etc.) depend on the active Stock–Bond correlation regime and pre-event COT crowding. Regime-aligned surprises tend to follow through over multiple sessions, whereas surprises colliding with crowded COT positioning fade more often.",
    formula:
      "S_k(t) = (Actual_t − Consensus_t) / σ_{k, ≤t−1} · Regime(ρ_{SB}) = {INFLATION_RATES if ρ_{SB} > 0.1; GROWTH if ρ_{SB} < −0.1}",
    foundationId:
      "Boyd, Hu & Jagannathan (2005) dan Cieslak & Pang (2021) menunjukkan bahwa berita ekonomi yang sama memicu reaksi ekuitas berlawanan tergantung rezim korelasi Saham–Obligasi: saat ρ_SB positif (rezim inflasi/suku bunga), kejutan panas menekan saham sekaligus obligasi; saat ρ_SB negatif (rezim pertumbuhan), kejutan pertumbuhan kuat menopang ekuitas. Dekomposisi HAR-RV-J (Andersen, Bollerslev & Diebold, 2007) mengukur seberapa cepat komponen lompatan volatilitas meluruh pasca rilis.",
    foundationEn:
      "Boyd, Hu & Jagannathan (2005) and Cieslak & Pang (2021) demonstrate that identical macro surprises flip equity sign across Stock–Bond correlation regimes: under positive ρ_SB (inflation/rates regime), hot prints hurt both equities and bonds, whereas under negative ρ_SB (growth regime), firm growth lifts equities. HAR-RV-J decomposition (Andersen, Bollerslev & Diebold, 2007) tracks how rapidly jump volatility decays post-release.",
    references: [
      "Boyd, Hu & Jagannathan (2005), The Stock Market's Reaction to Unemployment News: Why Bad News Is Usually Good for Stocks, Journal of Finance 60(2)",
      "Cieslak & Pang (2021), Common Shocks in Stocks and Bonds, Journal of Financial Economics 142(2)",
      "Andersen, Bollerslev & Diebold (2007), Roughing It Up: Including Jump Components in the Measurement, Modeling, and Forecasting of Return Volatility, Review of Economics and Statistics 89(4)"
    ],
    marketImpactId:
      "Kejutan makro yang menabrak posisi COT padat (|z| ≥ 1,5) memiliki probabilitas fade lebih tinggi bila retensi yield D0 gagal bertahan, sedangkan kejutan searah rezim ρ_SB aktif dengan peluruhan HAR-RV-J lambat cenderung berlanjut sepanjang horizon D+1 hingga D+5.",
    marketImpactEn:
      "Macro surprises colliding with crowded COT positioning (|z| ≥ 1.5) show elevated fade rates when D0 yield retention stalls, whereas regime-aligned surprises with persistent HAR-RV-J variance tend to extend across D+1 through D+5."
  },
  constituent_dix: {
    key: "constituent_dix",
    stage: "local",
    domain: "finra",
    titleId: "DIY Indeks Dark Pool Konstituen (DIX · Reg SHO FINRA)",
    titleEn: "DIY Constituent Dark Pool Index (DIX · FINRA Reg SHO)",
    plainId:
      "Mengukur akumulasi beli institusional di luar bursa utama (dark pool) pada saham konstituen S&P 500 dan Nasdaq-100 menggunakan volume short berbobot nilai dolar FINRA Reg SHO. Nilai DIX tinggi (≥ 45%) menandakan penyerapan saham aktif oleh institusi besar, sedangkan nilai rendah (< 40%) menandakan minat beli institusional yang tipis.",
    plainEn:
      "Measures institutional off-exchange (dark-pool) buying across S&P 500 and Nasdaq-100 constituents using dollar-weighted FINRA Reg SHO short-sale volume. High DIX readings (≥ 45%) signal active institutional accumulation, whereas low readings (< 40%) point to thin institutional sponsorship.",
    formula:
      "DIX_t = Σ_{i ∈ Index} (ShortVol_{i,t} · Close_{i,t}) / Σ_{i ∈ Index} (TotalVol_{i,t} · Close_{i,t}) · z_{60d} = (DIX_t − μ_{60}) / σ_{60}",
    foundationId:
      "Dalam mikrostruktur ekuitas AS (metodologi SqueezeMetrics pada laporan FINRA Reg SHO), market maker off-exchange sering mencatat transaksi jual-pendek secara teknis ketika memenuhi order beli institusional berukuran besar pada dark pool. Oleh karena itu, rasio DIX konstituen yang tinggi (≥ 45% atau z_60d ≥ +1,0) mencerminkan bias akumulasi institusional, berlawanan polaritas dengan rasio short ETF tunggal yang kerap mencerminkan lindung nilai.",
    foundationEn:
      "In US equity microstructure (SqueezeMetrics methodology on FINRA Reg SHO feeds), off-exchange market makers mechanically print short sales when filling large institutional buy blocks inside dark pools. Elevated constituent DIX (≥ 45% or z_60d ≥ +1.0) therefore indicates institutional accumulation bias, opposite in polarity to single-ETF short ratios driven by hedging.",
    references: [
      "FINRA Reg SHO Daily Short Sale Volume Files (TRF / ADF / ORF)",
      "SqueezeMetrics White Paper, Dark Pools, Short Volume, and the Dark Index (DIX)"
    ],
    marketImpactId:
      "Lonjakan DIX konstituen S&P 500/NDX100 di atas 45% saat indeks mengalami koreksi jangka pendek menandakan penyerapan pasokan oleh dana institusional; DIX lemah di bawah 40% saat reli memperingatkan tipisnya dukungan beli riil.",
    marketImpactEn:
      "S&P 500/NDX100 constituent DIX rising above 45% during pullbacks signals institutional dip absorption; depressed DIX below 40% during index rallies warns of narrow real-money sponsorship."
  },
  buyback_blackout: {
    key: "buyback_blackout",
    stage: "local",
    domain: "finra",
    titleId: "Persentase Bobot Buyback Blackout Korporasi (Rule 10b-18)",
    titleEn: "Corporate Buyback Blackout Weight Percentage (Rule 10b-18)",
    plainId:
      "Mengukur persentase bobot indeks S&P 500 dan Nasdaq-100 yang sedang terlarang melakukan pembelian kembali saham (buyback) sukarela menjelang rilis laporan keuangan kuartalan. Persentase blackout tinggi (≥ 50%) menipiskan bantalan beli korporasi sehingga indeks lebih rentan koreksi, sedangkan persentase rendah berarti dukungan beli korporasi kembali aktif.",
    plainEn:
      "Measures the capitalization weight of S&P 500 and Nasdaq-100 companies currently inside their voluntary pre-earnings share-repurchase blackout window. High blackout percentages (≥ 50%) thin corporate bid support and raise drawdown sensitivity, whereas low levels signal active corporate buyback liquidity.",
    formula:
      "BlackoutPct_t = Σ_{i : t ∈ [E_i − 30d, E_i + 2d]} w_i · PeakBlackout ⇔ BlackoutPct_t ≥ 50%",
    foundationId:
      "Pembelian kembali saham korporasi (corporate buybacks) merupakan salah satu sumber permintaan pasif terbesar dan paling tidak sensitif terhadap volatilitas di pasar ekuitas AS (Busch & Obernberger, 2017). Menjelang musim laporan keuangan, mayoritas emiten menghentikan eksekusi buyback diskresioner di luar rencana Rule 10b5-1 untuk menghindari risiko informasi orang dalam di bawah kerangka SEC Rule 10b-18.",
    foundationEn:
      "Corporate share repurchases form one of the largest volatility-insensitive bids in US equities (Busch & Obernberger, 2017). Ahead of quarterly earnings releases, most issuers pause discretionary repurchases outside pre-scheduled Rule 10b5-1 plans to comply with SEC Rule 10b-18 insider-trading safeguards.",
    references: [
      "SEC Rule 10b-18 Safe Harbor & Rule 10b5-1 Repurchase Governance",
      "Busch & Obernberger (2017), Actual Share Repurchases, Price Efficiency, and the Information Content of Stock Prices, Review of Financial Studies 30(1)"
    ],
    marketImpactId:
      "Saat bobot blackout menembus ≥ 50% (puncak blackout), kedalaman bid korporasi menipis sehingga ekuitas AS (ES1/NQ1) lebih rentan terhadap penurunan cepat ketika kejutan makro atau kenaikan volatilitas VIX terjadi.",
    marketImpactEn:
      "When blackout weight reaches ≥ 50% (peak blackout), corporate bid depth thins, leaving US equity indices (ES1/NQ1) more vulnerable to sharp liquidity-gap drawdowns during macro shocks or VIX spikes."
  },
  puell_hash_ribbons: {
    key: "puell_hash_ribbons",
    stage: "local",
    domain: "crypto_deriv",
    titleId: "Bitcoin Puell Multiple, Hash Ribbons & % Suplai di Bursa",
    titleEn: "Bitcoin Puell Multiple, Hash Ribbons & % Supply on Exchanges",
    plainId:
      "Melacak kesehatan ekonomi penambang Bitcoin (Puell Multiple dan Hash Ribbons) serta porsi suplai BTC yang parkir di bursa dari data on-chain CoinMetrics. Nilai Puell rendah bersama pemulihan hashrate dan turunnya suplai bursa menandakan fase akumulasi nilai, sedangkan Puell tinggi dengan arus masuk bursa menandakan fase distribusi.",
    plainEn:
      "Tracks Bitcoin miner profitability and capitulation cycles (Puell Multiple and Hash Ribbons) alongside the share of BTC supply sitting on exchanges. Low Puell readings with recovering hashrate and falling exchange supply flag accumulation zones, whereas high Puell readings with rising exchange balances indicate late-cycle distribution.",
    formula:
      "Puell_t = IssUSD_t / MA_{365}(IssUSD)_t · ExSupplyPct_t = (SplyExNtv_t / SplyCur_t) × 100%",
    foundationId:
      "Penambang Bitcoin merupakan penjual struktural alami karena menanggung biaya listrik dan perangkat keras dalam mata uang fiat. Ketika Puell Multiple jatuh di bawah 0,6x bersamaan dengan inversi Hash Ribbons (MA30 < MA60), margin penambang tertekan tajam hingga memicu kapitulasi pasokan; pemulihan MA30 menembus di atas MA60 menandai meredanya tekanan jual paksa, sementara penurunan % suplai di bursa mengonfirmasi akumulasi kustodi jangka panjang.",
    foundationEn:
      "Bitcoin miners are natural structural sellers due to fiat-denominated electricity and hardware expenses. When the Puell Multiple falls below 0.6x alongside a Hash Ribbons inversion (30D < 60D hashrate), miner margins compress into forced capitulation; subsequent 30D-above-60D recovery marks easing forced supply, while declining exchange supply share confirms long-term custody accumulation.",
    references: [
      "CoinMetrics Community Network Data v4, Issuance, HashRate & Exchange Supply Specifications",
      "Capriole Investments (2019), Hash Ribbons & Bitcoin Bottoms; Puell (2019), Bitcoin Miner Revenue Cycle"
    ],
    marketImpactId:
      "Puell Multiple rendah (< 0,6x) dengan pemulihan Hash Ribbons dan penurunan persisten suplai bursa secara historis bertepatan dengan fase akumulasi nilai tinggi BTCUSD; Puell > 2,2x disertai lonjakan arus masuk bursa menandakan fase distribusi lanjutan.",
    marketImpactEn:
      "Depressed Puell Multiples (< 0.6x) paired with Hash Ribbons recovery and falling exchange supply share historically mark high-value BTCUSD accumulation zones; Puell > 2.2x with rising exchange balances flags late-cycle distribution."
  },
  china_credit_impulse: {
    key: "china_credit_impulse",
    stage: "local",
    domain: "macro",
    titleId: "Impuls Kredit Tiongkok BIS (WS_TC) & Indikator Utama OECD CLI",
    titleEn: "BIS China Credit Impulse (WS_TC) & OECD Composite Leading Indicators (CLI)",
    plainId:
      "Mengukur percepatan aliran kredit baru Tiongkok terhadap PDB (data BIS) bersamaan dengan indikator pendahulu siklus manufaktur OECD CLI untuk ekonomi utama dunia. Kenaikan impuls kredit dan CLI di atas 100 menandakan ekspansi permintaan komoditas industri, sedangkan penurunan keduanya memperingatkan perlambatan siklus manufaktur global.",
    plainEn:
      "Measures the acceleration of new Chinese private credit relative to GDP (BIS data) alongside OECD Composite Leading Indicators across major global economies. Rising credit impulse and CLI readings above 100 point to industrial commodity expansion, while falling readings signal global manufacturing deceleration.",
    formula:
      "CreditImpulse_{CN,t} = Δ_4(CreditGDP_t) − Δ_4(CreditGDP_{t−1}) · CLI_{100} = Trend-Restored Amplitude-Adjusted Cycle",
    foundationId:
      "Biggs, Mayer & Pick (2010) membuktikan bahwa permintaan agregat riil dan siklus investasi tetap lebih dipengaruhi oleh perubahan laju pertumbuhan kredit baru (impuls kredit, turunan kedua stok kredit terhadap PDB) daripada tingkat stok utang semata. Karena Tiongkok mengonsumsi lebih dari separuh pasokan tembaga dan logam industri global, perputaran impuls kredit Tiongkok bersama tren OECD CLI di atas/bawah 100 memimpin siklus komoditas dan FX siklikal 2–3 kuartal lebih awal.",
    foundationEn:
      "Biggs, Mayer & Pick (2010) establish that real aggregate demand and fixed-asset investment respond to changes in new credit flow (credit impulse, the second derivative of credit-to-GDP) rather than debt levels alone. Because China accounts for over half of global copper and industrial-metals demand, turns in China's credit impulse paired with OECD CLI inflections around 100 lead industrial commodities and cyclical FX by 2–3 quarters.",
    references: [
      "Bank for International Settlements (BIS), Total Credit Statistics (WS_TC v2.0)",
      "OECD Main Economic Indicators, Composite Leading Indicators (DF_CLI)",
      "Biggs, Mayer & Pick (2010), Credit and Economic Recovery: Demystifying Phoenix Miracles, SSRN 1595980"
    ],
    marketImpactId:
      "Rebound impuls kredit Tiongkok bersama kenaikan OECD CLI CHN dan G20 menjadi penopang utama tembaga (HG1), perak (XAGUSD), energi, dan mata uang pro-siklikal; kontraksi serentak menekan logam industri dan mendukung penguatan defensif USD.",
    marketImpactEn:
      "An inflection higher in China's credit impulse alongside rising OECD CLI CHN and G20 creates a structural tailwind for copper (HG1), silver (XAGUSD), energy, and cyclical FX; simultaneous contraction weighs on industrial metals and supports defensive USD strength."
  },
  shiller_ecy: {
    key: "shiller_ecy",
    stage: "local",
    domain: "macro",
    titleId: "Yale Shiller CAPE & Excess CAPE Yield (ECY)",
    titleEn: "Yale Shiller CAPE & Excess CAPE Yield (ECY)",
    plainId:
      "Mengukur valuasi saham AS jangka panjang (rasio CAPE 10 tahun Robert Shiller) serta keunggulannya dibandingkan imbal hasil obligasi riil 10 tahun (Excess CAPE Yield / ECY). Nilai ECY tinggi berarti saham menawarkan imbal hasil relatif menarik terhadap obligasi, sedangkan ECY rendah menandakan valuasi mahal dengan bantalan tipis saat yield naik.",
    plainEn:
      "Measures long-term US equity valuation (Robert Shiller's 10-year CAPE ratio) and its yield advantage over 10-year real Treasury bonds (Excess CAPE Yield / ECY). High ECY signals attractive relative equity compensation, whereas compressed ECY indicates rich valuations with little cushion against rising real yields.",
    formula:
      "CAPE_t = P^{real}_t / ((1/10) Σ_{k=0}^{9} E^{real}_{t−k}) · ECY_t = (1 / CAPE_t) − r^{real}_{10Y,t}",
    foundationId:
      "Campbell & Shiller (1998) dan Shiller, Black & Jivraj (2020) menunjukkan bahwa meskipun CAPE absolut tidak efektif untuk timing jangka pendek, Excess CAPE Yield (ECY) yang membandingkan imbal hasil laba siklikal dengan imbal hasil obligasi riil 10 tahun secara konsisten menjelaskan perbedaan imbal hasil ekses saham terhadap obligasi dalam horizon multi-tahun.",
    foundationEn:
      "Campbell & Shiller (1998) and Shiller, Black & Jivraj (2020) show that while raw CAPE is a poor short-term timing tool, Excess CAPE Yield (ECY) comparing cyclically adjusted earnings yield against 10-year real bond yields consistently frames long-term excess returns of equities over Treasuries.",
    references: [
      "Campbell & Shiller (1998), Valuation Ratios and the Long-Run Stock Market Outlook, Journal of Portfolio Management 24(2)",
      "Shiller, Black & Jivraj (2020), Making Sense of Sky-High Stock Prices (Excess CAPE Yield), Yale Economics / Barclays"
    ],
    marketImpactId:
      "ECY yang terkompresi di bawah 1,5% menandakan tipisnya bantalan valuasi ekuitas AS terhadap kenaikan yield riil TIPS, memperbesar sensitivitas indeks durasi panjang (NQ1/ES1) saat kejutan inflasi atau lonjakan DFII10 terjadi.",
    marketImpactEn:
      "ECY compressed below 1.5% signals a thin US equity valuation buffer against rising TIPS real yields, amplifying downside sensitivity of long-duration indices (NQ1/ES1) during inflation shocks or DFII10 spikes."
  },
  prediction_market_skew: {
    key: "prediction_market_skew",
    stage: "local",
    domain: "intel",
    titleId: "Skew Nowcast Pra-Rilis & Probabilitas Pasar Prediksi (Kalshi / Polymarket)",
    titleEn: "Pre-Release Nowcast Skew & Prediction Market Odds (Kalshi / Polymarket)",
    plainId:
      "Membandingkan proyeksi real-time resmi (Cleveland Fed Inflation Nowcast, Atlanta Fed GDPNow) dan probabilitas pasar prediksi (Kalshi, Polymarket) terhadap konsensus ekonom menjelang rilis data makro. Deviasi besar dari konsensus memberi peringatan dini potensi kejutan satu arah, sedangkan pembacaan mendekati nol berarti ekspektasi pasar dan ekonom selaras.",
    plainEn:
      "Compares real-time official nowcasts (Cleveland Fed Inflation, Atlanta Fed GDPNow) and prediction-market odds (Kalshi, Polymarket) against economist consensus before macro releases. Large deviations warn of asymmetric surprise risk, while readings near zero show market pricing and consensus agree.",
    formula:
      "nowcastSkewZ = (EnsembleNowcast_t − Consensus_t) / σ_{PIT, ≤t−1} · Dispersion = Std(Sources_t)",
    foundationId:
      "Pasar prediksi berinsentif modal (Wolfers & Zitzewitz, 2004; Snowberg, Wolfers & Zitzewitz, 2013) dan nowcast berfrekuensi tinggi memperbarui ekspektasi lebih cepat dibanding survei ekonom yang terkunci beberapa hari sebelum rilis. Dalam sistem ini, nowcastSkewZ dan dispersi lintas sumber disajikan ketat sebagai konteks probabilistik risiko ekor, bukan ramalan titik deterministik.",
    foundationEn:
      "Real-money prediction markets (Wolfers & Zitzewitz, 2004; Snowberg, Wolfers & Zitzewitz, 2013) and high-frequency official nowcasts update faster than economist consensus polls locked days ahead of release. Within this terminal, nowcastSkewZ and cross-source dispersion are framed strictly as probabilistic tail-risk context rather than deterministic point forecasts.",
    references: [
      "Wolfers & Zitzewitz (2004), Prediction Markets, Journal of Economic Perspectives 18(2)",
      "Federal Reserve Bank of Cleveland Inflation Nowcasting & Federal Reserve Bank of Atlanta GDPNow"
    ],
    marketImpactId:
      "Deviasi |nowcastSkewZ| ≥ 1,0σ disertai dispersi antar-sumber rendah memberi peringatan dini potensi kejutan satu arah sebelum rilis CPI/PCE/GDP/FOMC sehingga manajemen risiko dan ukuran posisi dapat disesuaikan sebelumnya.",
    marketImpactEn:
      "Deviations of |nowcastSkewZ| ≥ 1.0σ with low cross-source dispersion provide early warning of directional surprise risk ahead of CPI, PCE, GDP, or FOMC prints so risk budgets and position sizing can adjust beforehand."
  }
}
