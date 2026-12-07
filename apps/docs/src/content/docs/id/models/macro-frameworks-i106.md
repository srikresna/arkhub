---
title: "Kerangka Makro (I-106): Rotasi Sektor, Divergensi Fiskal G8 & Dollar Smile"
description: "Spesifikasi, formula, batas data PIT, dan catatan empiris untuk tiga overlay makro DISPLAY_ONLY: Investment Clock 11 Sektor GICS, Divergensi Fiskal G8 IMF CAPB, dan Dollar Smile Theory."
---

Item `I-106` menambahkan tiga kerangka analitik lintas aset institusional ke ΦARK WATCH: **Rotasi 11 Sektor GICS & Investment Clock**, **Divergensi Kebijakan Fiskal G8 (Impuls Fiskal CAPB IMF & Twin Deficits)**, serta **Dollar Smile Theory**. Ketiga mesin berjalan secara ketat point-in-time (PIT), terdegradasi aman apabila salah satu seri tertunda, dan berfungsi sebagai diagnostik kontekstual tanpa mengubah bobot pilar Master Compass v2 (`pillars.py`) maupun kalibrasi 39 aset IMPACT.

[Buka Rotasi Sektor & Investment Clock ↗](https://watch.srikresna.tech/?page=flow_equity) · [Buka Divergensi Fiskal G8 ↗](https://watch.srikresna.tech/?page=liq_fiscal) · [Buka Dollar Smile (Suku Bunga) ↗](https://watch.srikresna.tech/?page=macro_rates) · [Buka Dollar Smile (Meja FX G8) ↗](https://watch.srikresna.tech/?page=desk_global_fx)

:::caution[Batas Tata Kelola: Telemetri DISPLAY_ONLY]
Ketiga modul `I-106` membawa status `calibration_status: "DISPLAY_ONLY"`. Tidak ada perubahan apa pun pada `pillars.py`, skor rezim Master Compass v2, atau pengali ukuran posisi aktif. Gunakan modul ini untuk konfirmasi lintas aset, diagnostik rezim, dan konteks nilai relatif bersama sinyal yang sudah terkalibrasi PIT.
:::

---

## 1. Rotasi Sektor & Investment Clock (11 Sektor GICS)

Modul Rotasi Sektor & Investment Clock memetakan kepemimpinan internal sektor ekuitas AS pada seluruh **11 ETF sektor GICS** relatif terhadap `SPY`: Materials (`XLB`), Communication Services (`XLC`), Energy (`XLE`), Financials (`XLF`), Industrials (`XLI`), Information Technology (`XLK`), Consumer Staples (`XLP`), Real Estate (`XLRE`), Utilities (`XLU`), Health Care (`XLV`), dan Consumer Discretionary (`XLY`).

### Koordinat Rotasi Kekuatan Relatif (Gaya RRG)

Untuk setiap ETF sektor `i`, mesin menghitung imbal hasil 1D, 5D, 20D, dan 60D, imbal hasil relatif 20D terhadap `SPY`, serta koordinat Relative Rotation Graph (RRG) terbatasi di sekitar pusat `100`:

$$
\begin{aligned}
R_{i,t} &= \frac{P_{i,t}}{P_{\text{SPY},t}} \\
\text{RS-Ratio}_{i,t} &= \operatorname{clip}\!\left(100 + 2 \cdot z_{60d}\bigl(R_{i,t}\bigr),\; 90,\; 110\right) \\
\text{RS-Momentum}_{i,t} &= \operatorname{clip}\!\left(100 + 2 \cdot z_{20d}\bigl(\Delta_{20d}\text{RS-Ratio}_{i,t}\bigr),\; 90,\; 110\right)
\end{aligned}
$$

| Kuadran RRG | Kondisi | Interpretasi |
|---|---|---|
| `LEADING` | `RS-Ratio >= 100` dan `RS-Momentum >= 100` | Tren relatif positif dengan momentum yang masih menguat |
| `WEAKENING` | `RS-Ratio >= 100` dan `RS-Momentum < 100` | Masih mengungguli `SPY`, namun momentum relatif mulai melandai |
| `IMPROVING` | `RS-Ratio < 100` dan `RS-Momentum >= 100` | Tren relatif masih tertinggal, tetapi momentum mulai berbalik naik |
| `LAGGING` | `RS-Ratio < 100` dan `RS-Momentum < 100` | Tren relatif negatif dengan momentum yang terus melemah |

### Rasio Keranjang Siklikal vs Defensif

Untuk meringkas selera risiko ekuitas tanpa bias satu sektor tunggal, mesin menyusun rasio keranjang berbobot setara dari enam sektor siklikal (`XLY`, `XLI`, `XLF`, `XLK`, `XLB`, `XLE`) terhadap tiga sektor defensif (`XLP`, `XLU`, `XLV`):

$$
\begin{aligned}
\text{CycDef}_t &= \frac{\frac{1}{6}\sum_{c \in \mathcal{C}} \tilde{P}_{c,t}}{\frac{1}{3}\sum_{d \in \mathcal{D}} \tilde{P}_{d,t}} \\
Z_{\text{CycDef},t} &= z_{252d}\bigl(\text{CycDef}_t\bigr)
\end{aligned}
$$

Z-score rolling 252 hari tersebut mengklasifikasikan keluasan pasar internal ke `CYCLICAL_LEAD`, `NEUTRAL`, atau `DEFENSIVE_LEAD`, lengkap dengan perubahan persentase 20D/60D dan jejak rasio harian 120 sesi.

### Pemetaan Investment Clock & 4 Kuadran Dalio

Greetham (2004) memetakan kepemimpinan sektor ke empat fase pertumbuhan vs inflasi dalam kerangka Investment Clock. ΦARK WATCH menghubungkan peta ini langsung dengan Kuadran Dalio aktif (`dalio_quadrant`) dan fase Global Liquidity Index (`gli_phase`), menghitung `clock_alignment_pct` (persentase sektor unggulan yang mengungguli `SPY` 20D atau berada di kuadran `LEADING`/`IMPROVING`), serta matriks historis `quadrant_matrix` berisi median imbal hasil relatif 20D, tingkat keberhasilan (hit rate) terhadap `SPY`, dan jumlah observasi `n_obs`:

| Kuadran Dalio | Fase Investment Clock | Sektor GICS Unggulan | Mekanisme Makro Inti |
|---|---|---|---|
| `GOLDILOCKS` | Pemulihan / Pertumbuhan Disinflasi | `XLK`, `XLY`, `XLC`, `XLI` | Pertumbuhan ekspansif disertai inflasi menurun menopang valuasi sektor growth berdurasi panjang dan konsumsi |
| `REFLATION` | Overheat / Reflasi | `XLE`, `XLB`, `XLF`, `XLI` | Pertumbuhan nominal tinggi, penguatan harga komoditas, dan kurva imbal hasil lebih curam mendukung siklikal dan finansial |
| `STAGFLATION` | Stagflasi | `XLE`, `XLU`, `XLP`, `XLV` | Perlambatan aktivitas riil di tengah inflasi persisten menekan margin laba, menggeser arus ke energi dan sektor defensif |
| `DEFLATION` | Kontraksi / Deflasi | `XLU`, `XLP`, `XLV`, `XLRE` | Penurunan pertumbuhan dan imbal hasil obligasi mendukung sektor dividen berkarakter obligasi dan kebutuhan pokok |

:::caution[Catatan Empiris: Stangl, Jacobsen & Visaltanachoti (2009)]
Pengujian empiris lintas siklus bisnis AS oleh Stangl, Jacobsen & Visaltanachoti (2009) menunjukkan bahwa rotasi sektor berbasis siklus buku teks hanya menghasilkan keunggulan bersih `1,1%` hingga `2,3%` per tahun bahkan dengan asumsi pengetahuan sempurna atas titik balik NBER, dan jeda identifikasi real-time menggerus sebagian besar keunggulan tersebut. Jangan memakai pemetaan sektor Kuadran Dalio secara mekanis sendirian; selalu gabungkan keselarasan kuadran dengan konfirmasi `RS-Ratio` / `RS-Momentum` live dan rasio Siklikal/Defensif.
:::

**Referensi Glosarium:** [`sector_rotation_clock`](/id/glossary/sector_rotation_clock/) · [`sector_rotation_pe`](/id/glossary/sector_rotation_pe/) · [`dalio_quadrant`](/id/glossary/dalio_quadrant/)

**Tampilan Terminal Live:** [Buka Arus Ekuitas & Investment Clock di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=flow_equity)

**Referensi:**
- Greetham, T. (2004), *The Investment Clock: Making Money from Macro*, Merrill Lynch Global Asset Allocation
- Stangl, J., Jacobsen, B. & Visaltanachoti, N. (2009), *Sector Rotation over Business-Cycles*, Managerial Finance 35(10)
- S&P Dow Jones Indices, *Global Industry Classification Standard (GICS) Methodology*

---

## 2. Divergensi Kebijakan Fiskal G8 & Impuls Fiskal CAPB IMF

Selisih kebijakan moneter saja tidak cukup menjelaskan term premium obligasi negara atau tren struktural valas ketika lintasan fiskal antarnegara besar bergerak berlawanan arah. Modul Divergensi Fiskal G8 menarik data tahunan Tier-0 dari **IMF World Economic Outlook (WEO)** dan **Fiscal Monitor** DataMapper API untuk **10 ekonomi utama** (`USA`, `DEU`, `FRA`, `ITA`, `GBR`, `JPN`, `CAN`, `AUS`, `CHE`, `NZL`).

### Registri Seri Kanonik IMF

| Indikator IMF WEO | ID Seri Kanonik | Satuan | Makna Analitik |
|---|---|---|---|
| `GGXCNL_NGDP` | `IMF_FISCAL:{ISO3}_BALANCE_GDP` | `% PDB` | Keseimbangan fiskal pemerintah umum (net lending/borrowing) |
| `GGXWDG_NGDP` | `IMF_FISCAL:{ISO3}_DEBT_GDP` | `% PDB` | Stok utang bruto pemerintah umum |
| `GGCBP_G01_PGDP_PT` | `IMF_FISCAL:{ISO3}_CAPB_GDP` | `% PDB Potensial` | Keseimbangan primer disesuaikan siklus (CAPB) |
| `GGXONLB_G01_GDP_PT` | `IMF_FISCAL:{ISO3}_PRIMARY_GDP` | `% PDB` | Keseimbangan primer (sebelum beban bunga utang bersih) |
| `BCA_NGDPD` | `IMF_FISCAL:{ISO3}_CA_GDP` | `% PDB` | Keseimbangan transaksi berjalan (current account) |
| `GGXCNL_NGDP` (`t+1`) | `IMF_FISCAL:{ISO3}_BALANCE_F1` | `% PDB` | Proyeksi keseimbangan fiskal WEO tahun berikutnya (`2027F`) |
| `GGCBP_G01_PGDP_PT` (`t+1`) | `IMF_FISCAL:{ISO3}_CAPB_F1` | `% PDB Potensial` | Proyeksi CAPB WEO tahun berikutnya (`2027F`) |

### Impuls Fiskal (`-ΔCAPB`), Beban Bunga & Defisit Kembar (Twin Deficits)

Defisit fiskal utama melebar secara otomatis saat resesi karena penerimaan pajak turun dan belanja jaring pengaman sosial meningkat. Mengikuti Blanchard (1990) dan konvensi IMF Fiscal Monitor, ΦARK WATCH memisahkan sikap kebijakan fiskal diskresioner melalui negatif perubahan tahunan **Cyclically Adjusted Primary Balance (CAPB)**:

$$
\begin{aligned}
\text{FI}_t &= -\bigl(\text{CAPB}_t - \text{CAPB}_{t-1}\bigr) \\
\text{FI}_{t+1}^{F} &= -\bigl(\text{CAPB}_{t+1}^{F} - \text{CAPB}_t\bigr) \\
\Delta \text{Debt}_{3Y,t} &= \text{Debt}_t - \text{Debt}_{t-3} \\
\text{IntBurden}_t &= \max\!\left(0,\; \text{PrimaryBalance}_t - \text{FiscalBalance}_t\right) \\
\text{TwinBalance}_t &= \text{FiscalBalance}_t + \text{CurrentAccount}_t
\end{aligned}
$$

- **Konvensi Tanda**: Impuls Fiskal **positif** (`FI_t > 0`) berarti keseimbangan primer disesuaikan siklus menurun (ekspansi fiskal / stimulus diskresioner). Impuls Fiskal **negatif** (`FI_t < 0`) berarti konsolidasi fiskal diskresioner (pengetatan anggaran).
- **Klasifikasi Sikap Fiskal**:
  - `EXPANSIONARY`: `FI_t >= +0,35` poin persentase PDB potensial
  - `CONSOLIDATION`: `FI_t <= -0,35` poin persentase PDB potensial
  - `NEUTRAL`: `-0,35 < FI_t < +0,35` poin persentase
- **Divergensi AS vs G7 ex-AS**: Mesin menghitung selisih `us_minus_g7_balance_pp` dan `us_minus_g7_impulse_pp` untuk mengukur seberapa jauh dorongan fiskal AS melebar dibanding rata-rata negara G7 lain (`DEU`, `FRA`, `ITA`, `GBR`, `JPN`, `CAN`), yang memberi tekanan naik pada imbal hasil riil AS dan ACM term premium ketika kebijakan bank sentral tetap ketat.

:::caution[Pemisahan PIT Ketat: Realisasi (`<= 2026`) vs Proyeksi WEO (`2027F`)]
Rilis IMF WEO memuat realisasi historis bersamaan dengan proyeksi hingga `t+5`. Untuk mencegah bias look-ahead dan kontaminasi proyeksi pada tabel deret waktu historis, seri kanonik `IMF_FISCAL:{ISO3}_{METRIC}` hanya menyimpan tahun berjalan dan historis (`<= 2026`), sedangkan proyeksi tahun berikutnya (`2027F`) dipisahkan khusus ke seri `*_F1` (`IMF_FISCAL:{ISO3}_BALANCE_F1` dan `IMF_FISCAL:{ISO3}_CAPB_F1`).
:::

### Jalur Transmisi & Ketergantungan Kondisi Siklus

- **Multiplier Fiskal Bergantung Siklus (Auerbach & Gorodnichenko, 2012)**: Efek pengganda belanja fiskal terhadap output jauh lebih besar saat resesi dan kelonggaran pasar tenaga kerja dibandingkan saat ekonomi sudah beroperasi pada kapasitas penuh. Dorongan fiskal ekspansif pada fase akhir ekspansi cenderung mendorong tekanan inflasi, imbal hasil riil, dan term premium obligasi alih-alih pertumbuhan riil.
- **Transmisi Defisit Kembar (Corsetti & Müller, 2006)**: Defisit fiskal persisten yang berjalan beriringan dengan defisit transaksi berjalan (`TwinBalance_t < 0`) meningkatkan ketergantungan pada arus modal asing. Pada ekonomi terbuka dengan defisit berkepanjangan, ekspansi fiskal cenderung mendesak investasi swasta, mencuramkan imbal hasil tenor panjang, dan menciptakan kerentanan mata uang jangka menengah saat minat pembiayaan asing melambat.

**Referensi Glosarium:** [`imf_fiscal_impulse_capb`](/id/glossary/imf_fiscal_impulse_capb/) · [`twin_deficits_g8`](/id/glossary/twin_deficits_g8/) · [`acm_term_premium`](/id/glossary/acm_term_premium/) · [`net_liquidity`](/id/glossary/net_liquidity/)

**Tampilan Terminal Live:** [Buka Likuiditas & Divergensi Fiskal G8 di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=liq_fiscal)

**Referensi:**
- Blanchard, O. (1990), *Suggestions for a New Set of Fiscal Indicators*, OECD Economics Department Working Papers No. 79
- Auerbach, A. J. & Gorodnichenko, Y. (2012), *Measuring the Output Responses to Fiscal Policy*, American Economic Journal: Economic Policy 4(2)
- Corsetti, G. & Müller, G. J. (2006), *Twin Deficits: Squaring Theory, Evidence and Common Sense*, Economic Policy 21(48)
- International Monetary Fund (IMF), *World Economic Outlook & Fiscal Monitor DataMapper API*

---

## 3. Dollar Smile Theory & Faktor Risiko Global USD

**Dollar Smile Theory**, yang dirumuskan Stephen Jen (2001, 2005), menjelaskan hubungan non-linear berbentuk huruf U antara kondisi makroekonomi global dan kinerja Dolar AS. Alih-alih bergerak searah secara monoton dengan pertumbuhan global, Dolar AS menguat pada **dua ekstrem berlawanan** (stres pendanaan risk-off global di Sayap Kiri, dan keunggulan pertumbuhan serta suku bunga AS di Sayap Kanan) dan melemah di bagian **Lembah (Trough)** ketika pemulihan global berlangsung serempak dengan kondisi pendanaan yang tenang.

Riset lanjutan Bank for International Settlements (BIS) oleh Avdjiev, Du, Koch & Shin (2016/2019, BIS WP 592) dan Avdjiev, Bruno, Koch & Shin (2019, BIS WP 695) memformalkan mekanisme Sayap Kiri: karena Dolar AS merupakan mata uang utama pendanaan grosir dan transaksi perdagangan lintas negara, penguatan USD secara luas memperketat kapasitas leverage perbankan global, memperlebar deviasi negatif basis lintas mata uang Covered Interest Parity (CIP), dan bekerja sebagai **faktor risiko global** independen yang menekan kredit lintas batas serta investasi riil.

### Spesifikasi Koordinat 2-Sumbu PIT

ΦARK WATCH membangun koordinat Dollar Smile secara ketat point-in-time dari seri aktif pada `raw_observations` dan `instrument_prices`, memakai rata-rata Z-score rolling 252 hari pada seluruh komponen yang tersedia di tiap sumbu:

$$
\begin{aligned}
X_t &= \frac{1}{|L_X|} \sum_{k \in L_X} z_{252d}\bigl(\text{Leg}_{X,k,t}\bigr) \\
Y_t &= \frac{1}{|L_Y|} \sum_{j \in L_Y} z_{252d}\bigl(\text{Leg}_{Y,j,t}\bigr)
\end{aligned}
$$

| Sumbu | Domain Faktor | Komponen Penyusun (Z-Score Rolling 252D) | Polaritas |
|---|---|---|---|
| **Sumbu X (`x_us_exceptionalism_z`)** | Keunggulan Pertumbuhan & Suku Bunga AS vs Negara Lain | 1. Selisih yield 2Y AS vs G7 (`FRED:DGS2` dikurangi rata-rata yield 2Y `DE`, `UK`, `JP`, `CA`, `AU`, `CH`)<br/>2. Selisih Economic Surprise AS vs negara lain (`ESI:US_MINUS_EU` atau `ESI:US` vs `EA`/`GB`/`JP`)<br/>3. Selisih suku bunga kebijakan AS vs G7 (`FRED:DFF` dikurangi rata-rata suku bunga kebijakan G7)<br/>4. Selisih OECD CLI AS vs Euro/G7 (jika tersedia) | `X` lebih tinggi = keunggulan pertumbuhan dan suku bunga AS lebih kuat |
| **Sumbu Y (`y_global_stress_z`)** | Stres Risiko Global & Ketatnya Pendanaan USD | 1. `OFR:FSI_TOTAL` (OFR Financial Stress Index)<br/>2. `FRED:VIXCLS` dan `YAHOO:MOVE` (volatilitas ekuitas dan obligasi Treasury)<br/>3. `FRED:BAMLH0A0HYM2` (spread kredit High-Yield OAS AS)<br/>4. Negatif basis CIP 3M lintas mata uang (`-XCCY_3M` pada `EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `USDCHF`, `USDCAD`) | `Y` lebih tinggi = penghindaran risiko tinggi dan kelangkaan pendanaan USD lepas pantai |

### Ambang Batas Rezim & Pemetaan Posisi Smile

Stres pendanaan global mendominasi selisih pertumbuhan saat likuiditas terganggu, sehingga sumbu `Y` dievaluasi lebih dahulu:

$$
\text{Rezim}(X_t, Y_t) =
\begin{cases}
\text{LEFT\_WING\_SAFE\_HAVEN}, & Y_t \ge +0.75 \\
\text{RIGHT\_WING\_US\_EXCEPTIONALISM}, & Y_t < +0.75 \text{ dan } X_t > +0.35 \\
\text{TROUGH\_GLOBAL\_RECOVERY}, & Y_t < +0.75 \text{ dan } X_t \le +0.35
\end{cases}
$$

$$
\text{smile\_position}_t =
\begin{cases}
-\min(2.5,\; 0.75 + Y_t), & \text{Sayap Kiri} \\
\min(2.5,\; X_t), & \text{Sayap Kanan} \\
\operatorname{clip}(X_t,\; -0.50,\; +0.35), & \text{Lembah (Trough)}
\end{cases}
$$

Mesin menyandingkan koordinat live dengan indeks Broad Trade-Weighted USD (`FRED:DTWEXBGS`), indeks spot `DXY`, dan jejak historis PIT 12 hingga 24 bulan (`trail`), di mana setiap titik akhir bulan hanya menggunakan observasi yang tersedia pada atau sebelum tanggal akhir bulan tersebut.

### Implikasi Lintas Aset per Zona Dollar Smile

| Zona | Bias USD (`smile_usd_bias`) | Broad USD / DXY | Ekuitas AS | Emas & Logam | Kripto | FX G8 & EM |
|---|---|---|---|---|---|---|
| **Sayap Kiri (`Y >= +0,75`)** | `USD_BULLISH_STRESS` | Menguat tajam akibat kelangkaan pendanaan USD dan deleveraging | Tekanan koreksi luas seiring pengetatan kondisi finansial | Campuran di awal saat perburuan kas, lalu tertopang bila yield riil turun | Tekanan kuat akibat penyusutan likuiditas aset berbeta tinggi | Mata uang pendanaan (`USD`, `JPY`, `CHF`) mengungguli carry dan FX EM |
| **Lembah (`Y < +0,75`, `X <= +0,35`)** | `USD_BEARISH_RECOVERY` | USD melemah luas seiring rotasi modal keluar dari AS | Mendukung keluasan pasar global; ekuitas non-AS dan siklikal mengejar | Dukungan konstruktif dari USD yang lunak dan pendanaan tenang | Dukungan kuat dari ekspansi likuiditas dolar global | Mata uang pro-siklikal dan carry (`AUD`, `NZD`, `EUR`, EM) mengungguli |
| **Sayap Kanan (`Y < +0,75`, `X > +0,35`)** | `USD_BULLISH_GROWTH` | USD kokoh ditopang carry, selisih suku bunga, dan arus modal masuk | Ketahanan kepemimpinan ekuitas AS, terutama saham kualitas dan growth | Tekanan dari yield riil yang lebih tinggi dan USD yang kuat | Selektif; bergantung pada keseimbangan likuiditas bersih vs yield riil | USD mengungguli rekan G8 berimbal hasil lebih rendah (`EUR`, `JPY`, `CHF`) |

**Referensi Glosarium:** [`dollar_smile_theory`](/id/glossary/dollar_smile_theory/) · [`xccy_basis`](/id/glossary/xccy_basis/) · [`ofr_stfm_fsi`](/id/glossary/ofr_stfm_fsi/) · [`lustig_verdelhan_dol_carry`](/id/glossary/lustig_verdelhan_dol_carry/)

**Tampilan Terminal Live:** [Buka Suku Bunga & Dolar ↗](https://watch.srikresna.tech/?page=macro_rates) · [Buka Meja FX G8 & Bank Sentral ↗](https://watch.srikresna.tech/?page=desk_global_fx)

**Referensi:**
- Jen, S. (2001, 2005), *The Dollar Smile Theory*, Morgan Stanley Global Currency Research
- Avdjiev, S., Du, W., Koch, C. & Shin, H. S. (2016; 2019), *The Dollar, Bank Leverage and Deviations from Covered Interest Parity*, BIS Working Papers No. 592 / AER: Insights 1(2)
- Avdjiev, S., Bruno, V., Koch, C. & Shin, H. S. (2019), *The Dollar Exchange Rate as a Global Risk Factor: Evidence from Investment*, BIS Working Papers No. 695 / IMF Economic Review 67(1)
