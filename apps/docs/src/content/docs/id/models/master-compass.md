---
title: "Kompas Utama v2 & Kuadran Dalio v2"
description: "Formula aktif, bobot, batas winsorization, dan referensi akademik untuk Pilar A–F serta matriks 4 kuadran Pertumbuhan × Inflasi."
---

## Persamaan Skor Rezim Komposit

Kompas Utama v2 mengagregasi enam pilar makro ortogonal ke satu skor komposit pada rentang `−2,0` (restriktif / stres) hingga `+2,0` (akomodatif / ekspansif). Setiap sub-faktor z-score di-winsorize pada batas `±3σ` sebelum pembobotan agar satu observasi ekstrem tidak mendominasi skor rezim.

$$
\text{Regime Score} = \operatorname{clip}\!\left(\frac{\sum_{k \in \{A..F\}} W_k \cdot z_k}{\sum_{k \in \{A..F\}} W_k},\; -2,\; +2\right), \qquad z_i^{\text{clip}} = \operatorname{clip}(z_i, -3, +3)
$$

| Zona Skor | Label | Interpretasi |
|---|---|---|
| `score ≥ +0.30` | **RISK-ON** | Latar makro akomodatif yang menopang eksposur aset risiko siklikal |
| `−0.30 < score < +0.30` | **NEUTRAL / TRANSITION** | Pilar saling berlawanan atau zona transisi; hindari ekstrapolasi arah dari skor agregat saja |
| `score ≤ −0.30` | **RISK-OFF** | Kebijakan restriktif, kontraksi likuiditas, atau stres kredit meningkat |

:::caution[Batas Empiris: Jangan Terapkan Linear ke XAUUSD]
TEMUAN PENTING: Kompas Utama (RISK-ON/OFF) TIDAK searah untuk XAUUSD (20d Sharpe −0,08, Win Rate 48,5%, hac_p 0,58) karena Emas reli baik saat perlambatan pertumbuhan (Pilar D negatif, IC −0,080) maupun saat pelonggaran likuiditas. Gunakan skor spesifik IMPACT XAUUSD + Kuadran DEFLATION + EBP.
:::

## Spesifikasi Pilar A–F

### Pilar A (20%): Kebijakan Moneter & Kurva (Policy Gap r−r*, Δ60d 2Y, 10Y−3M)

$$
z_A = 0.45\cdot\bigl(-z((r_{\text{DFF}} - \pi_{1Y}^{e}) - r^*_{\text{HLW}}, 1260d)\bigr) + 0.35\cdot\bigl(-z(\Delta_{60d}\text{DGS2}, 1260d)\bigr) + 0.20\cdot z(\text{T10Y3M}, 1260d)
$$

**Seri Utama:** `FRED:DFF`, `CLEVE:EXPINF_1Y`, `NYFED:HLW_RSTAR`, `FRED:DGS2`, `FRED:T10Y3M`

**Referensi Glosarium:** [`pillar_a`](/id/glossary/pillar_a/)

Mengukur ketatnya suku bunga riil jangka pendek terhadap suku bunga natural r* Holston–Laubach–Williams (45%), kecepatan repricing ekspektasi FOMC pada obligasi 2Y bebas distorsi term premium (35%), serta kemiringan kurva perbankan 10Y−3M (20%). Kombinasi ini mencegah false Risk-On saat bull-steepening menjelang resesi.

**Referensi:**
- Holston, Laubach & Williams (2017; 2023), NY Fed Staff Report No. 1063
- Engstrom & Sharpe (2019), Financial Analysts Journal 75(4); FEDS Notes (2022)
- Estrella & Mishkin (1998), Review of Economics and Statistics

### Pilar B (20%): Suku Bunga Riil & Term Premium (Δ60d DFII10, Level DFII10, Δ60d ACM10Y)

$$
z_B = 0.40\cdot\bigl(-z(\Delta_{60d}\text{DFII10}, 1260d)\bigr) + 0.30\cdot\bigl(-z(\text{DFII10}, 1260d)\bigr) + 0.30\cdot\bigl(-z(\Delta_{60d}\text{ACMTP10}, 1260d)\bigr)
$$

**Seri Utama:** `FRED:DFII10`, `NYFED:ACMTP10`

**Referensi Glosarium:** [`pillar_b`](/id/glossary/pillar_b/)

Memprioritaskan perubahan 60 hari suku bunga riil TIPS 10Y (40%) dibanding level mentahnya (30%) untuk menghilangkan bias permanen era suku bunga nol (2020–2021), ditambah perubahan 60 hari ACM 10Y Term Premium (30%) untuk memisahkan tekanan pasokan fiskal obligasi dari ekspektasi kebijakan The Fed.

**Referensi:**
- Adrian, Crump & Moench (2013), 'Pricing the Term Structure with Linear Regressions', JFE 110(1)
- Ilmanen, Maloney & Ross (2014), AQR / JPM 40(3)
- Erb & Harvey (2013), 'The Golden Dilemma', Financial Analysts Journal

### Pilar C (15%): Persistensi Inflasi Inti vs Mandat 2% (Core PCE, NY Fed MCT, Dallas Trim)

$$
z_C = 0.40\cdot\bigl(-z(|\text{CorePCE}_{\text{YoY}} - 2\%|, 60m)\bigr) + 0.35\cdot\bigl(-z(|\text{MCT} - 2\%|, 60m)\bigr) + 0.25\cdot\bigl(-z(|\text{DallasTrim} - 2\%|, 60m)\bigr)
$$

**Seri Utama:** `FRED:PCEPILFE`, `NYFED:MCT`, `FRED:DALLAS_TRIM_12M`, `FRED:CPIAUCSL`

**Referensi Glosarium:** [`pillar_c`](/id/glossary/pillar_c/)

Menghitung deviasi absolut |π − 2%| bertanda negatif terhadap mandat 2% The Fed (keputusan I-071) agar baik inflasi panas maupun deflasi sama-sama menekan skor stabilitas. Memakai Core PCE (40%), NY Fed Multivariate Core Trend Bayesian (35%), dan Dallas Trimmed Mean PCE (25%) untuk menyaring noise bensin/pangan, plus heat_z bertanda khusus sumbu Y Kuadran Dalio.

**Referensi:**
- Almuzara, Audoly & Melcangi (2023), NY Fed Multivariate Core Trend
- Neville, Draaisma, Funnell, Harvey & Van Hemert (2021), Man AHL / JPM 47(8)
- Dolmas & Koenig (Federal Reserve Bank of Dallas Trimmed Mean PCE)

### Pilar D (15%): Pertumbuhan Ekonomi Riil & Tenaga Kerja (CFNAI-MA3, Sahm Rule, ICSA, CCSA)

$$
z_D = 0.45\cdot z(\text{CFNAI-MA3}, 60m) + 0.20\cdot\bigl(-z(\text{Sahm}, 60m)\bigr) + 0.20\cdot\bigl(-z(\text{ICSA}, 260w)\bigr) + 0.15\cdot\bigl(-z(\text{CCSA}, 260w)\bigr)
$$

**Seri Utama:** `FRED:CFNAIMA3`, `FRED:SAHMREALTIME`, `FRED:ICSA`, `FRED:CCSA`

**Referensi Glosarium:** [`pillar_d`](/id/glossary/pillar_d/)

Menggabungkan komposit 85 indikator Chicago Fed CFNAI-MA3 (45%), indikator resesi real-time Sahm Rule (20%), klaim pengangguran awal ICSA (20%), dan klaim lanjutan CCSA (15%). Dalam backtest 1973–2026, Pilar D adalah salah satu penyumbang alpha paling konsisten bagi indeks saham AS dan kripto.

**Referensi:**
- Stock & Watson (1999), 'Forecasting Inflation / Principal Component Activity Indexes' (basis CFNAI)
- Sahm (2019), 'Direct Stimulus Payments to Individuals', Brookings / Hamilton Project (Sahm Rule ≥ 0.50)

### Pilar E (15%): Likuiditas Bersih The Fed & Cadangan Bank (WALCL − TGA − RRP, WRESBAL)

$$
z_E = 0.60\cdot z\bigl(\Delta_{13w}(\text{WALCL} - \text{TGA} - 1000\cdot\text{RRP}), 260w\bigr) + 0.40\cdot z(\Delta_{13w}\text{WRESBAL}, 260w)
$$

**Seri Utama:** `FRED:WALCL`, `FISCAL:TGA_DAILY`, `FRED:RRPONTSYD`, `FRED:WRESBAL`

**Referensi Glosarium:** [`pillar_e`](/id/glossary/pillar_e/)

Mengukur perubahan 13 pekan (1 kuartal) likuiditas bersih sistem perbankan (WALCL − TGA − RRP, 60%) dan cadangan bank di The Fed WRESBAL (40%) pada jendela rolling 5 tahun (260 pekan). Perubahan arus likuiditas kuartalan menangkap transisi QE/QT dan siklus penarikan rekening kas Departemen Keuangan AS.

**Referensi:**
- Federal Reserve H.4.1 Statistical Release & U.S. Treasury Daily Treasury Statement (DTS)
- Lopez-Salido & Vissing-Jorgensen (2023), 'Reserve Demand, Interest Rate Control, and Quantitative Tightening'

### Pilar F (15%): Stres Kredit, Kondisi Finansial & Volatilitas (ANFCI, CMDI, VIX/VXV)

$$
z_F = 0.45\cdot\bigl(-z(\text{ANFCI}, 520w)\bigr) + 0.35\cdot\bigl(-z(\text{CMDI}, 520w)\bigr) + 0.20\cdot\bigl(-z(\text{VIX}/\text{VXV}, 1260d)\bigr)
$$

**Seri Utama:** `FRED:ANFCI`, `EODHD:CMDI`, `FRED:VIXCLS`, `FRED:VXVCLS`

**Referensi Glosarium:** [`pillar_f`](/id/glossary/pillar_f/)

Menggabungkan Chicago Fed Adjusted NFCI yang merangkum 105 seri pasar uang/kredit/ekuitas (45%, 520w), Corporate Market Distress Index CMDI (35%, 520w) untuk mengatasi pemotongan lisensi 3 tahun pada FRED HY OAS (D-032), dan struktur kurva volatilitas VIX/VXV (20%, 1260d). Terbukti sebagai filter penghindar crash terkuat untuk kripto (Sharpe +0,82).

**Referensi:**
- Brave & Butters (2011; 2012), Chicago Fed Adjusted National Financial Conditions Index (ANFCI)
- Boyarchenko, Kovner & Shachar (2022), NY Fed Corporate Bond Market Distress Index (CMDI)

## Kuadran Dalio v2 (Pertumbuhan × Panas Inflasi Bertanda)

Skor stabilitas Pilar C memberi penalti pada deviasi absolut `|π − 2%|` karena baik inflasi panas maupun deflasi mengganggu stabilitas aset risiko. Sumbu Y Kuadran Dalio memisahkan tanda secara eksplisit melalui `heat_z` (`+` di atas mandat 2%, `−` di bawah mandat 2%) yang disilangkan dengan sumbu X pertumbuhan riil Pilar D.

$$
X = z_D, \qquad Y = \text{heat\_z} = 0.40\cdot z(\text{CorePCE} - 2\%) + 0.35\cdot z(\text{MCT} - 2\%) + 0.25\cdot z(\text{DallasTrim} - 2\%)
$$

```mermaid
flowchart TD
  X["Axis X: Pillar D (CFNAI-MA3 + Sahm + Claims)"] --> Q1["GOLDILOCKS<br/>X >= 0, Y < 0<br/>Equities, Crypto, Duration"]
  X --> Q2["REFLATION<br/>X >= 0, Y >= 0<br/>Commodities, Cyclicals, USD"]
  X --> Q3["STAGFLATION<br/>X < 0, Y >= 0<br/>Defensive Cash, Gold, Energy"]
  X --> Q4["DEFLATION<br/>X < 0, Y < 0<br/>Sovereign Duration, Gold (Top Quadrant)"]
  Y["Axis Y: Signed heat_z (Core PCE, MCT, Dallas Trim vs 2%)"] --> Q1
  Y --> Q2
  Y --> Q3
  Y --> Q4
```

Lihat statistik return historis 1973–2026 tiap kuadran pada halaman [Hasil Backtest PIT](/id/backtest/results/) atau pantau bacaan pilar live pada [Kompas Rezim & Dalio di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=macro_compass).
