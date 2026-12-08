---
title: "Skenario Pra-Event, Nowcast Strict-PIT & Katalis Berita Mendadak"
description: "Panduan dari nol mengenai ensemble nowcast makro strict-PIT (NFP, ISM Manufacturing, Retail Sales, CPI Inti Jepang, dan 7 bank sentral non-AS) dengan validasi OOS RQ-10, 1-Click Pre-Event Scenario Playbook lintas 16 aset, Studi Peristiwa Global G8+Tiongkok, jendela intraday 8 ETF 08:30/14:00 ET, serta mesin dampak Katalis Berita Mendadak empiris."
---

Setiap rilis data makroekonomi terjadwal dan berita geopolitik mendadak memaksa pasar menghitung ulang ekspektasi harga dalam hitungan detik. Menjelang angka resmi keluar, trader swing selalu menghadapi dua pertanyaan praktis: **apakah data frekuensi tinggi saat ini mengarah berbeda dari konsensus ekonom**, dan **jika angka rilis keluar panas, sesuai ekspektasi, atau dingin, seberapa besar potensi gerak tiap aset dan dampak P&L pada posisi terbuka saya?**

Halaman ini menjelaskan dari nol lima pilar mesin **Skenario Event, Nowcast Strict-PIT & Katalis Berita (I-107)** di ΦARK WATCH. Panduan ini memperluas fondasi [Intelijen Event Makro & Lompatan DJKS](/id/quant/event-intelligence/) dengan nowcast statistik kausal, simulasi skenario 1-klik lintas 16 aset (termasuk seluruh 7 FX Major), studi peristiwa Global G8+Tiongkok, pembedahan intraday 8 ETF, serta tabel dampak berita mendadak berbasis bukti empiris.

[Buka Skenario Event & Nowcast di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit) · [Buka Strip Katalis Berita Mendadak ↗](https://watch.srikresna.tech/?page=events_news)

:::caution[Konteks Probabilistik · Bukan Ramalan Titik (DISPLAY_ONLY)]
Seluruh kartu nowcast, baris skenario pra-event, studi peristiwa global, dan tabel katalis berita mendadak bertanda `displayOnly: true` (`DISPLAY_ONLY`). Tidak satu pun modul ini mengubah `arkwatch/signals/pillars.py`, bobot rezim Kompas Utama v2, maupun kalibrasi ukuran posisi 14 aset IMPACT sebelum lulus validasi PIT terpisah (`RQ-10`). Perlakukan setiap angka di halaman ini sebagai **konteks risiko probabilistik untuk persiapan pra-event**, bukan ramalan titik deterministik atas angka rilis maupun target harga pasti.
:::

---

## 1. Ensemble Nowcast Makro Strict-PIT & Validasi OOS `RQ-10`

### Memahami Dari Nol: Mengapa Nowcast Lebih Berguna daripada Menunggu Konsensus

Konsensus ekonom hanyalah rata-rata perkiraan analis bank beberapa hari sebelum pengumuman resmi. Karena ekspektasi konsensus sudah tertanam di harga sebelum pukul `08:30 ET` (`19:30 WIB` saat musim panas AS, `20:30 WIB` saat musim dingin AS), pasar hanya bergerak karena **kejutan** (angka aktual dikurangi konsensus). Bila Anda baru mengenal konsep kejutan ekonomi, mulai terlebih dahulu dari [Blok I: Kalender, Event & Surprise Index](/id/start-here/explained/09-block-i-calendar-surprise/).

**Nowcast** memperkirakan angka data bulan berjalan *sebelum* rilis resmi keluar dengan menggabungkan jejak aktivitas ekonomi yang terbit lebih awal: data tenaga kerja swasta, klaim pengangguran mingguan, survei pabrik bank sentral regional, sentimen konsumen, dan inflasi Tokyo. Masalah klasik model statistik adalah **bias look-ahead** (mengintip revisi data masa depan atau simpangan baku masa depan), sehingga model tampak hebat di backtest tetapi meleset parah saat live.

ΦARK WATCH menerapkan disiplin **Strict Point-in-Time (PIT)** pada setiap tanggal rilis `ev_day`:

1. **Pelatihan Kausal Ketat (`train_date < ev_day`)**: Regresi dilatih ulang dari awal sebelum setiap rilis historis hanya memakai data yang sudah terbit sebelum `ev_day`, dengan syarat kedalaman minimum `min_train = 24` rilis.
2. **Standardisasi & Winsorisasi di Dalam Jendela Latih**: Rata-rata dan simpangan baku prediktor dihitung murni di dalam jendela latih, lalu nilai ekstrem dipotong (*winsorize*) ke rentang `[-4, +4]` agar satu bulan krisis tidak mengacaukan bobot prediktor.
3. **Regresi Ridge Bentuk Tertutup (`λ = 10,0`)**: Alih-alih OLS biasa yang mudah overfit pada sampel makro bulanan, mesin memakai penalti Ridge untuk menyusutkan bobot prediktor yang bising ke arah nol:

$$
\begin{aligned}
\hat{\beta}_{<t} &= \left(X_{<t}^{\top} X_{<t} + \lambda I\right)^{-1} X_{<t}^{\top} y_{<t}, \qquad \lambda = 10.0 \\
\text{NowcastSkewZ}_t &= \frac{\hat{y}_t - \text{Konsensus}_t}{\sigma_{\text{PIT},\,\le t-1}}
\end{aligned}
$$

4. **Deduplikasi Kalender & Penjaga Kompatibilitas Satuan**: Kalender ekonomi produksi kadang menyimpan 2 hingga 3 baris identik pada tanggal rilis yang sama. Sebelum menghitung simpangan baku kejutan ekspansif 36 rilis (`σ_PIT`), mesin melakukan deduplikasi ketat per `(canonical_key, release_date)` agar baris ganda tidak mengecilkan `σ_PIT` atau menggelembungkan sampel `n`. Selain itu, jika satuan nowcast tidak cocok dengan konsensus (misalnya `%` dibanding `K`), mesin secara tegas mengembalikan `nowcastSkewZ = None` agar tidak pernah membagi dua satuan yang berbeda.

### 4 Ensemble Nowcast Statistik Strict-PIT + 7 Bank Sentral Non-AS

Bersamaan dengan nowcast resmi AS (Cleveland Fed Inflation Nowcasting, Atlanta Fed GDPNow, CME FedWatch) serta momen distribusi penuh pasar prediksi Kalshi/Polymarket (rata-rata, simpangan baku, skew, dan peluang ekor), modul `macro_news_nowcast.py` menjalankan empat ensemble Ridge kausal ditambah jalur suku bunga tersirat untuk tujuh bank sentral utama non-AS:

| Keluarga Rilis | Ekonomi & Satuan | Seri Target | Prediktor Kausal Lebih Awal (`ts < ev_day`) | Pengaman Institusional Utama |
|---|---|---|---|---|
| **`NFP`** | AS (`K`, ribuan pekerja) | `NON FARM PAYROLLS` (histori pra-2021 disambung dengan `ΔFRED:PAYEMS` hingga 100+ bulan) | `Δ(FRED:ADPMNUSNERSA / 1000.0)`, `ΔFRED:IC4WSA`, `NYFED:ESMS_EMPLOYMENT`, `RICHMOND:MFG_EMPLOYMENT`, `PHILLY:ADS`, `FRED:WEI`, lag `ΔPAYEMS` (`lag 1`) | **Penyelarasan Satuan ADP `/1000`**: FRED menyimpan tenaga kerja swasta ADP dalam satuan individu (sekitar `133.028.000` orang), sedangkan NFP dirilis dalam ribuan (`K`). Membagi ADP dengan `1000.0` sebelum menghitung selisih mencegah kesalahan skala `1000x`. |
| **`ISM_MFG`** | AS (`pts`) | `ISM MANUFACTURING PMI` | Survei manufaktur Regional Fed yang rilis 1 hingga 2 minggu lebih awal: `NYFED:ESMS_HEADLINE`, `NYFED:ESMS_NEW_ORDERS`, `FRED:GACDFSA066MSFRBPHI` (Philly), `RICHMOND:MFG_COMPOSITE`, `FRED:BACTSAMFRBDAL` (Dallas) | Seluruh survei regional bulan berjalan terbit sebelum ISM nasional (`ts < ev_day`), menangkap momentum pesanan pabrik tanpa bocoran masa depan. |
| **`RETAIL_SALES`** | AS (`%`, MoM) | `RETAIL SALES MOM` | `FRED:WEI` (selisih 4 minggu), `PHILLY:ADS`, `ΔFRED:UMCSENT`, `ΔFRED:IC4WSA` | Menggabungkan aktivitas ekonomi mingguan, klaim kerja, dan sentimen konsumen untuk mendeteksi belokan belanja sebelum angka resmi rilis. |
| **`JP_CORE_CPI`** | Jepang (`%`, YoY) | `JP:CORE INFLATION RATE YOY` | `JP:TOKYO CORE CPI YOY` (terbit sekitar 3 minggu lebih awal) ditambah lag nasional `JP:CORE INFLATION RATE YOY` | Inflasi Inti Tokyo merekam pergerakan harga metropolitan berminggu-minggu sebelum rilis nasional, menjadikannya indikator awal terkuat untuk CPI Jepang. |
| **7 Jalur CB Non-AS** | `EU`, `UK`, `JP`, `AU`, `CA`, `CH`, `NZ` | `ECB_RATE`, `BOE_RATE`, `BOJ_RATE`, `RBA_RATE`, `BOC_RATE`, `SNB_RATE`, `RBNZ_RATE` | Jalur suku bunga tersirat antar-rapat dari `g7_cb_watch` (kurva OIS, ESTR, SONIA, Tokyo GC Repo, AONIA, CORRA, SARON, OCR) | Membandingkan peluang kenaikan/pemangkasan pasar terhadap konsensus ekonom di seluruh bank sentral G8. |

### Gerbang Validasi Out-of-Sample (OOS) Ekspansif `RQ-10`

Sebuah nowcast statistik hanya layak dipercaya jika terbukti akurat atau memberi nilai tambah arah dibanding konsensus ekonom secara **out-of-sample** (pada rilis yang belum pernah dilihat model saat prediksi dibuat). Setiap kartu nowcast menampilkan metrik validasi OOS `RQ-10` secara transparan:

$$
\begin{aligned}
\text{RMSE} &= \sqrt{\frac{1}{n_{\text{OOS}}} \sum_{k=1}^{n_{\text{OOS}}} \left(\hat{y}_k - y_k\right)^2} \\
\text{Skill}_{\text{vs Cons}}(\%) &= \left(1 - \frac{\text{RMSE}_{\text{model}}}{\text{RMSE}_{\text{konsensus}}}\right) \times 100\% \\
\text{DirectionHitRate}(\%) &= \frac{1}{n_{\text{sig}}} \sum_{\substack{k:\; |\hat{y}_k - c_k| \ge 0.5\,\sigma_{\text{PIT},k}}} \mathbf{1}\!\left[\operatorname{sign}(\hat{y}_k - c_k) = \operatorname{sign}(y_k - c_k)\right] \times 100\%
\end{aligned}
$$

- **`nOos`**: Jumlah rilis out-of-sample kausal yang dievaluasi setelah fase pemanasan awal `min_train = 24`.
- **`RMSE vs Consensus` & `Skill %`**: Nilai `skillVsConsensusPct > 0` berarti galat kuadrat model PIT lebih kecil daripada konsensus ekonom; nilai negatif berarti konsensus masih lebih presisi pada angka level.
- **`Direction Hit Rate %`**: Mengukur seberapa sering model menebak *sisi* kejutan dengan benar (lebih panas vs lebih dingin dari konsensus) khusus saat deviasi nowcast cukup berarti (`|Nowcast - Konsensus| >= 0,5 * σ_PIT`).

| Lencana Validasi | Syarat Kualifikasi | Cara Memakainya Sebelum Rilis |
|---|---|---|
| **`VALIDATED`** | `nOos >= 12` DAN (`skillVsConsensusPct > 0` ATAU `directionHitRatePct >= 55,0%`) | Memiliki bukti keunggulan historis; layak dipakai sebagai konteks skew probabilistik saat menyiapkan lindung nilai atau membaca skenario. |
| **`EXPERIMENTAL`** | `nOos >= 12`, tetapi `skillVsConsensusPct <= 0` DAN `directionHitRatePct < 55,0%` | Informasi tambahan semata; riwayat OOS sudah cukup panjang namun belum konsisten melampaui konsensus. |
| **`LOW_SAMPLE`** | `nOos < 12` | Jumlah rilis OOS masih terlalu sedikit untuk menarik kesimpulan statistik; fokuskan persiapan pada rentang skenario penuh (`Hot / In-Line / Cold`). |

---

## 2. 1-Click Pre-Event Scenario Playbook (`Hot +1.5σ / In-Line 0σ / Cold -1.5σ`)

### Memahami Dari Nol: Mengapa Menyiapkan Peta Jika-Maka Sebelum Data Rilis

Begitu angka makro keluar, spread melebar dan candle melompat dalam milidetik. Mencoba menghitung jarak pip, mengecek harga volatilitas opsi, dan menghitung dampak P&L portofolio *setelah* angka muncul hampir selalu berujung keputusan emosional. **1-Click Pre-Event Scenario Playbook** (`packages/shared/src/watchEventScenario.ts`) menjalankan kalkulator matematika murni yang identik di API dan UI terminal sehingga Anda dapat melihat tiga skenario baku (`HOT +1,5σ`, `IN_LINE 0σ`, `COLD -1,5σ`) atau mengetik angka rilis kustom sebelum pengumuman.

```mermaid
flowchart TD
  RAW["Angka Rilis Kustom atau Slider Z (-3σ s.d. +3σ)<br/>z = clip((RawPrint - Konsensus) / σ_PIT, -5, +5)"] --> BETA["Slope Bersyarat Rezim β (%/σ)<br/>Rezim Aktif ρ_SB (n >= 5) atau Fallback Pooled (LOW_SAMPLE)"]
  BETA --> MOVE["Estimasi Gerak D0 %, Harga Target & Pips FX<br/>16 Aset termasuk Seluruh 7 FX Major"]
  MOVE --> VOL["Harga Volatilitas DJKS σ_J (18 Aset)<br/>UNDERPRICED_VOL / FAIRLY_PRICED / IV_CRUSH_RISK"]
  MOVE --> COT["Kepadatan COT CFTC FX Invers<br/>Balik Tanda 6J, 6C, 6S -> SQUEEZE_RISK / CROWDED_TAILWIND"]
  MOVE --> GEX["Penguat Gamma Dealer GEX<br/>NEG_GAMMA_ACCEL / POS_GAMMA_DAMPEN / NEUTRAL"]
  VOL --> BOOK["Dampak P&L Buku Terbuka CRM<br/>Estimasi PnL Dolar dan % Ekuitas pada HOT / IN_LINE / COLD"]
  COT --> BOOK
  GEX --> BOOK
```

### Langkah 1: Konversi Angka Rilis ke Z-Score Kejutan, Harga Target & Pips FX

Misalkan konsensus Core CPI AS adalah `0,3%` MoM dengan volatilitas kejutan historis `σ_PIT` sebesar `0,10%`. Jika Anda mengetik angka hipotetis `0,45%`, kalkulator otomatis mengubahnya menjadi `+1,5σ` (skenario `HOT`). Fungsi ini menolak `σ_PIT` nol atau tidak berhingga (mengembalikan `null`) dan membatasi input kustom ekstrem ke `[-5, +5]`:

$$
\begin{aligned}
z &= \operatorname{clip}\!\left(\frac{\text{RawPrint} - \text{Konsensus}}{\sigma_{\text{PIT}}},\; -5,\; +5\right) \\
\widehat{\Delta P}_{D0}(\%) &= \beta_{\text{terpilih}} \cdot z \\
\widehat{P}_{\text{target}} &= P_{\text{spot}} \cdot \left(1 + \frac{\widehat{\Delta P}_{D0}}{100}\right) \\
\widehat{\text{Pips}} &= \frac{\widehat{P}_{\text{target}} - P_{\text{spot}}}{\text{PipSize}}, \qquad \text{PipSize} = \begin{cases} 0.01 & \text{pasangan JPY (USDJPY)} \\ 0.0001 & \text{FX major non-JPY} \end{cases}
\end{aligned}
$$

- **Cakupan 16 Aset Lintas Kelas (`INTEL_ASSETS`)**: `ES1`, `NQ1`, `XAUUSD`, `XAGUSD`, `CL1`, `DXY`, seluruh **7 FX Major** (`EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `USDCAD`, `USDCHF`, `NZDUSD`), `BTCUSD`, `ETHUSD`, dan `TLT`.
- **Fallback Slope Transparan (`ACTIVE_REGIME` vs `POOLED_FALLBACK`)**: Sensitivitas makro `β` (`%/σ`) bergantung pada rezim korelasi Saham-Obligasi aktif, yakni **Rezim Inflasi / Suku Bunga** (`ρ_SB > +0,10`) versus **Rezim Pertumbuhan** (`ρ_SB < -0,10`). Namun pembagian rezim terkadang menyisakan jumlah sampel sedikit pada sel tertentu. Jika sel rezim aktif memiliki `n >= 5` kejadian, Playbook memakai slope rezim aktif (`slopeSource: "ACTIVE_REGIME"`). Jika `n < 5`, mesin secara transparan beralih ke slope gabungan seluruh rezim (`slopeSource: "POOLED_FALLBACK"`) sambil menyalakan penanda `lowSample: true` agar sampel mini tidak merusak estimasi.

### Langkah 2: Penilaian Volatilitas Tersirat Opsi DJKS (`σ_J`, 18 Aset)

Estimasi gerak `+0,90%` pada `EURUSD` memiliki implikasi trading yang sangat berbeda apabila pasar opsi sudah mematok lonjakan `1,10%` (premi mahal) dibandingkan bila opsi baru mematok `0,55%` (volatilitas murah). Playbook membandingkan besar gerak historis skenario terhadap ekspektasi lompatan absolut **Dubinsky-Johannes-Kaeck-Seeger (DJKS)** (`E[|r_J|] ≈ 0,798 * σ_J`) di **18 aset** (memperluas 15 aset sebelumnya dengan `USDCAD` via CME `CAVL`, `USDCHF` via `FXVL`/proksi RV20, dan `NZDUSD` via fallback volatilitas terealisasi 20 hari):

$$
\text{ImpliedMoveRatio} = \frac{\left|\widehat{\Delta P}_{D0}\right|}{\mathbb{E}\bigl[|r_J|\bigr]}
$$

| Label Harga Volatilitas | Kondisi Pemicu | Makna Praktis bagi Trader |
|---|---|---|
| **`UNDERPRICED_VOL`** | `ImpliedMoveRatio >= 1,15` | Sensitivitas historis menyiratkan potensi gerak minimal 15% lebih lebar daripada yang dihitung pasar opsi; peluang akselerasi breakout dan struktur long-gamma menjadi asimetris. |
| **`IV_CRUSH_RISK`** | `|z| < 0,35` DAN `preEventIvPctl >= 75` | Implied volatility pra-rilis berada di kuartil atas 252 hari; hasil rilis yang sesuai konsensus biasanya langsung mengempiskan premi opsi dan menjebak pengejar breakout. |
| **`FAIRLY_PRICED`** | Kondisi lainnya | Harga lompatan opsi sejalan dengan beta historis; fokus pada kepadatan posisi dan konfirmasi pasca-rilis ketimbang mengandalkan salah harga volatilitas. |

### Langkah 3: Kepadatan COT CFTC FX Invers & Asimetri Squeeze

Posisi institusional yang terlalu padat bekerja seperti bahan bakar kering saat berita keluar. Jika manajer dana terleverage sudah padat di posisi beli (`cotZ >= +1,5σ`) lalu kejutan makro mendorong harga *berlawanan arah*, likuidasi paksa mempercepat pergerakan (**risiko squeeze**).

Ada satu jebakan teknis klasik di pasar valas: **kontrak berjangka CME untuk Yen (`6J`), Dolar Kanada (`6C`), dan Franc Swiss (`6S`) dikutip sebagai mata uang asing per USD**, yakni kebalikan persis dari kuotasi spot (`USDJPY`, `USDCAD`, `USDCHF`). Saat dana institusi padat long di futures `6J` (bertaruh Yen menguat), posisi mereka di pasar spot sebenarnya adalah **short `USDJPY`**. Jika tanda `cot_z` tidak dibalik, label `CROWDED_LONG` dan `CROWDED_SHORT` akan tertukar dan seluruh peringatan squeeze menunjuk arah yang salah.

ΦARK WATCH memperbaiki konvensi ini langsung pada lapisan data (`INVERSE_SPOT_COT_ASSETS = {"USDJPY", "USDCAD", "USDCHF"}`, memakai kode kontrak CFTC terverifikasi `EURUSD: 099741`, `USDJPY: 097741`, `GBPUSD: 096742`, `AUDUSD: 232741`, `USDCAD: 090741`, `USDCHF: 092741`, `NZDUSD: 112741`, ditambah `XAGUSD: 084691`, `CL1: 067651`, `ETHUSD: 146021`):

$$
z_{\text{COT,spot}} = \begin{cases} -z_{\text{COT,CME}} & \text{jika } \text{sym} \in \{\text{USDJPY},\, \text{USDCAD},\, \text{USDCHF}\} \\ +z_{\text{COT,CME}} & \text{selainnya} \end{cases}
$$

Dengan polaritas seragam sehingga `+z` **selalu** berarti **Crowded Long Spot** (`>= +1,5σ` = `CROWDED_LONG`, `<= -1,5σ` = `CROWDED_SHORT`, selainnya `NEUTRAL`), Playbook memberi tiga penanda kepadatan pada setiap skenario:

- **`SQUEEZE_RISK`**: `|cotZ| >= 1,5` dan arah estimasi skenario menabrak sisi posisi yang padat (misalnya pasar padat long spot lalu terkena kejutan turun), memicu potensi pemaksaan stop-loss beruntun.
- **`CROWDED_TAILWIND`**: `|cotZ| >= 1,5` dan arah estimasi searah dengan posisi padat (dorongan awal relatif mulus, tetapi waspadai aksi ambil untung menjelang penutupan sesi).
- **`NEUTRAL`**: Posisi berada di rentang normal `(-1,5σ, +1,5σ)` tanpa ketimpangan ekstrem.

### Langkah 4: Penguat Gamma Dealer GEX & Estimasi P&L Buku Terbuka CRM

Dealer opsi terus melakukan delta-hedging sepanjang sesi (dibahas lengkap di [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)). Memadukan Dealer GEX Black-76 dengan skenario makro membantu melihat apakah market maker opsi akan **memperkuat** atau **meredam** lonjakan berita:

- **`NEG_GAMMA_ACCEL`**: Harga spot berada di bawah Zero-Gamma Flip (`Net GEX < 0`). Dealer terpaksa menjual saat harga turun dan membeli saat harga naik untuk menjaga delta netral, sehingga mempercepat gerak pasca-rilis.
- **`POS_GAMMA_DAMPEN`**: Harga spot berada di atas Zero-Gamma Flip (`Net GEX > 0`). Dealer menjual saat reli dan membeli saat koreksi, meredam kelanjutan tren dan menarik harga kembali ke dekat Call/Put Wall.
- **`NEUTRAL`**: Spot berada di zona gamma netral atau permukaan opsi CME tidak tersedia.

Terakhir, `computePortfolioEventScenarioImpact` memetakan setiap skenario (`HOT`, `IN_LINE`, `COLD`, `CUSTOM`) langsung ke seluruh posisi terbuka buku CRM Anda dengan konversi nosional mata uang kuotasi FX yang aman:

$$
\begin{aligned}
\widehat{\text{PnL}}_{\$,\,s} &= \sum_{i \in \text{OpenBook}} \text{SignedNotional}_{i} \cdot \frac{\widehat{\Delta P}_{i,s}}{100} \\
\widehat{\text{PnL}}_{\%,\,s} &= \frac{\widehat{\text{PnL}}_{\$,\,s}}{\text{EkuitasAkun}} \times 100\%
\end{aligned}
$$

Mengetahui *sebelum* pengumuman bahwa skenario `HOT +1,5σ` berpotensi menggerus `-2,4%` ekuitas di tiga posisi berkorelasi (misalnya long emas dan long `EURUSD`) memberi ruang bagi Anda untuk memangkas ukuran atau memasang lindung nilai dengan tenang sebelum likuiditas menipis.

---

## 3. Studi Peristiwa Global G8+Tiongkok & Intraday 8 ETF `08:30 / 14:00 ET`

### Mengapa Data Non-AS Penting & Arsitektur Snapshot Terpisah

CPI dan NFP AS memang menjadi magnet utama selera risiko global, tetapi pergerakan tajam pada `EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `USDCAD`, `USDCHF`, `NZDUSD`, emas, dan minyak mentah sering dipicu oleh bank sentral non-AS, kejutan inflasi domestik, serta PMI manufaktur Tiongkok.

Agar beban muat terminal tetap ringan tanpa membebani snapshot studi peristiwa AS (`quant:event_studies`, batas `900 KB`), ΦARK WATCH memisahkan studi non-AS ke snapshot khusus **`quant:global_event_studies`** dengan anggaran ketat **`<= 400 KB`** (secara otomatis memangkas riwayat `recentPrints` dari 10 menjadi 5 bila ukuran mendekati batas).

### Cakupan 8 Ekonomi Utama & Keluarga Rilis Kanonik

Setiap keluarga rilis menyelaraskan alias negara secara bersih (termasuk `GB`/`UK`), melakukan deduplikasi per `(family, ev_day)`, menghitung `surpriseZ` ekspansif (minimum 4 observasi, jendela 36 rilis), mengukur distribusi return `D0`, `D+1`, dan `D+5` lintas empat bucket kejutan (`ALL`, `BELOW_1SIGMA`, `IN_LINE`, `ABOVE_1SIGMA`), menghitung slope `β` (`%/σ`) baik gabungan (*pooled*) maupun per rezim `ρ_SB`, serta mengukur `continuationRatePct` murni pasca-rilis (`P_{t+5}/P_t - 1` searah dengan `D0`):

| Ekonomi | Keluarga Rilis Kanonik | Pasar Lintas Aset Utama yang Terdampak |
|---|---|---|
| **Zona Euro & Jerman (`EU`/`DE`)** | `EU_CPI`, `EU_ECB_RATE`, `EU_PMI`, `DE_IFO_ZEW` | `EURUSD`, `DXY`, `ES1`, `XAUUSD`, `TLT` |
| **Inggris (`UK`/`GB`)** | `UK_CPI`, `UK_BOE_RATE`, `UK_JOBS`, `UK_RETAIL` | `GBPUSD`, `EURUSD`, `DXY`, `TLT` |
| **Jepang (`JP`)** | `JP_TOKYO_CPI`, `JP_NATIONAL_CPI`, `JP_BOJ_RATE`, `JP_TANKAN` | `USDJPY`, `DXY`, `XAUUSD`, `ES1`, `NQ1` |
| **Australia (`AU`)** | `AU_CPI`, `AU_RBA_RATE`, `AU_JOBS` | `AUDUSD`, `NZDUSD`, `XAUUSD`, `CL1` |
| **Kanada (`CA`)** | `CA_CPI`, `CA_BOC_RATE`, `CA_JOBS` | `USDCAD`, `CL1`, `DXY` |
| **Swiss (`CH`)** | `CH_CPI`, `CH_SNB_RATE` | `USDCHF`, `EURUSD`, `XAUUSD` |
| **Selandia Baru (`NZ`)** | `NZ_CPI`, `NZ_RBNZ_RATE` | `NZDUSD`, `AUDUSD` |
| **Tiongkok (`CN`)** | `CN_PMI`, `CN_CPI_RETAIL` | `AUDUSD`, `CL1`, `XAUUSD`, `XAGUSD`, `ES1` |

### Pembedahan Intraday 8 ETF `08:30 / 14:00 ET` & Pemisahan Pernyataan vs Konferensi Pers FOMC

Candle harian penutupan-ke-penutupan (`D0`) kerap menyembunyikan gejolak intraday yang menentukan apakah stop-loss tersapu atau tidak. Rilis CPI panas pukul `08:30 ET` bisa menjatuhkan saham `-1,2%` dalam 15 menit pertama lalu berbalik hijau menjelang penutupan jika yield obligasi melandai. Modul studi intraday (`event_studies_intraday.py`) memperluas cakupan dari 4 menjadi **8 proksi ETF likuid** (`DEFAULT_INTRADAY_SYMBOLS`):

| Kelompok Aset | Proksi ETF Intraday Likuid | Dinamika yang Ditangkap Saat Rilis |
|---|---|---|
| **Ekuitas & Obligasi AS** | `SPY` (S&P 500), `QQQ` (Nasdaq 100), `TLT` (Treasury 20Y+) | Sensitivitas durasi saham dan repricing kurva Treasury seketika |
| **Logam Mulia** | `GLD` (Emas), `SLV` (Perak) | Impuls yield riil dan dolar terhadap emas serta perak berbeta tinggi |
| **Proksi FX Major** | `UUP` (Dolar AS), `FXE` (Euro), `FXY` (Yen Jepang) | Reaksi intraday mata uang utama tanpa menunggu penutupan harian |

Tiga penyempurnaan metodologi menjaga akurasi pembacaan intraday:

1. **Degradasi Parsial yang Aman**: Bila satu simbol ETF mengalami keterlambatan data, 7 simbol lainnya tetap dihitung lengkap di bawah status `PARTIAL` tanpa menggagalkan seluruh studi.
2. **Penyelarasan Penutupan Bar (`+interval`)**: Return intraday diukur ketat dari bar jangkar pra-rilis menuju batas penutupan bar `+interval` sehingga stempel waktu menit tidak pernah melihat ke depan melewati detik pengumuman.
3. **Pemisahan Pernyataan FOMC (`14:00 ET`) vs Konferensi Pers (`14:30 ET`)**: Hari FOMC sesungguhnya memuat **dua katalis terpisah** berselang 30 menit. Pernyataan resmi dan Dot Plot pukul `14:00 ET` memicu reaksi algoritmik instan, sedangkan sesi tanya jawab Konferensi Pers Ketua The Fed pukul `14:30 ET` sering kali memperkuat atau justru membalikkan arah awal secara total. Memisahkan jendela `14:00 ET` dan `14:30 ET` membantu trader swing mengevaluasi secara historis seberapa sering nada awal dikoreksi saat konferensi pers.

---

## 4. Mesin Dampak Katalis Berita Mendadak Empiris (Tanpa Halusinasi LLM)

### Memahami Dari Nol: Menangani Berita Tak Terjadwal Secara Objektif

Rilis kalender datang dengan hitung mundur; **katalis berita mendadak** (intervensi valas BoJ, pengumuman tarif dagang tiba-tiba, gangguan pasokan minyak geopolitik, atau kepanikan kredit perbankan) muncul tanpa peringatan. Meminta LLM generatif menebak "berapa persen `USDJPY` akan turun jika BoJ intervensi?" sangat rentan menghasilkan angka halusinasi yang tampak meyakinkan tetapi tidak berdasar.

ΦARK WATCH memilih jalur deterministik pada `news_catalyst_impact.py` (disimpan di snapshot **`quant:news_catalyst_impact <= 120 KB`**): **100% klasifikasi aturan tetap dan 100% pengukuran return historis empiris, tanpa panggilan LLM dan tanpa angka karangan**.

1. **Tiga Sumber Terverifikasi**: Mengklasifikasikan tajuk berita aktif memakai aturan kata kunci deterministik atas arsip `market_news`, skor nada hawk/dove pidato bank sentral di `fx_cb_communications`, serta lonjakan kecepatan berita (`news_velocity` dengan `velocity_ratio >= 1,8` dalam 24 jam terakhir).
2. **Deduplikasi Episode 5 Hari**: Satu badai berita sering memicu puluhan artikel susulan selama 2 hingga 3 hari. Menghitung tiap artikel sebagai peristiwa terpisah akan memalsukan ukuran sampel `n`. Mesin memadatkan pemicu historis menjadi **maksimal 1 episode per jendela 5 hari per arketipe**.
3. **Distribusi Empiris `D0 / D+1 / D+5` & Pengungkapan `LOW_SAMPLE`**: Untuk setiap arketipe dan aset terdampak, mesin mengukur **median return aktual**, **rentang antar-kuartil (IQR)**, **tingkat keberhasilan arah (hit rate)**, serta jumlah episode `n`. Setiap sel dengan **`n < 5`** secara otomatis ditandai **`lowSample: true` (`LOW_SAMPLE`)** agar preseden historis yang tipis tidak pernah diperlakukan seperti hukum pasti.

### 12 Arketipe Katalis Berita Deterministik

| # | ID Arketipe | Domain Pemicu Deterministik | Aset Utama yang Dipantau |
|---|---|---|---|
| 1 | `FED_HAWKISH` | Retorika The Fed suku bunga tinggi lebih lama, penolakan pemangkasan, peringatan inflasi | `DXY`, `TLT`, `ES1`, `NQ1`, `XAUUSD`, `USDJPY` |
| 2 | `FED_DOVISH` | Sinyal pivot pemangkasan, kekhawatiran pelemahan tenaga kerja, pelonggaran neraca | `DXY`, `TLT`, `ES1`, `NQ1`, `XAUUSD`, `BTCUSD` |
| 3 | `BOJ_INTERVENTION` | Peringatan verbal MoF/BoJ ("gerak valas berlebihan"), rate-check, intervensi Yen fisik | `USDJPY`, `DXY`, `ES1`, `XAUUSD` |
| 4 | `SNB_INTERVENTION` | Intervensi valas SNB via sight deposit, penolakan penguatan Franc Swiss, kejutan kebijakan SNB | `USDCHF`, `EURUSD`, `DXY` |
| 5 | `ECB_HAWKISH` | Kewaspadaan inflasi Dewan Gubernur ECB, percepatan QT, penolakan pemangkasan cepat | `EURUSD`, `DXY`, `TLT` |
| 6 | `BOE_HAWKISH` | Tekanan inflasi upah/jasa MPC BoE, kejutan komposisi suara hawkish | `GBPUSD`, `EURUSD`, `DXY` |
| 7 | `TARIFF_TRADE_SHOCK` | Eskalasi tarif impor luas, balasan dagang, pembatasan ekspor strategis | `DXY`, `ES1`, `NQ1`, `AUDUSD`, `USDCAD`, `XAUUSD` |
| 8 | `GEOPOLITICAL_OIL_SHOCK` | Ancaman jalur pasokan energi Timur Tengah, pemangkasan mendadak OPEC+, gangguan pelayaran | `CL1`, `XAUUSD`, `DXY`, `ES1`, `USDCAD` |
| 9 | `BANKING_CREDIT_STRESS` | Penarikan dana bank, gagal bayar kredit komersial/swasta, lonjakan fasilitas darurat | `ES1`, `TLT`, `XAUUSD`, `DXY`, `BTCUSD` |
| 10 | `CHINA_STIMULUS` | Paket stimulus fiskal Politbiro, pemangkasan RRR/suku bunga PBoC, penyelamatan sektor properti | `AUDUSD`, `XAGUSD`, `CL1`, `XAUUSD`, `ES1` |
| 11 | `CRYPTO_REGULATORY` | Persetujuan/penolakan ETF spot, tindakan hukum SEC/CFTC, regulasi stablecoin | `BTCUSD`, `ETHUSD`, `NQ1` |
| 12 | `SOVEREIGN_FISCAL_STRESS` | Penurunan peringkat utang negara, lelang obligasi lemah, kebuntuan defisit fiskal | `TLT`, `DXY`, `XAUUSD`, `GBPUSD`, `EURUSD` |

### Notifikasi Katalis Sadar-Portofolio Opt-In (`BREAKING_CATALYST_SPIKE`)

Untuk menghindari banjir notifikasi yang mengganggu fokus, peringatan berita mendadak bersifat **opt-in** dan **sadar-portofolio**: preset `BREAKING_CATALYST_SPIKE` hanya menyala ketika katalis aktif pada `quant:news_catalyst_impact` menyentuh langsung simbol yang sedang Anda pegang di buku terbuka CRM.

---

## 5. Batas Tata Kelola, Audit Glass-Box & Referensi Terkait

Seluruh perhitungan di atas dapat diaudit angka demi angka langsung di terminal melalui tombol **Audit Math (Glass-Box Receipt)** pada Scenario Playbook, yang menampilkan harga spot input, konsensus, `σ_PIT`, sumber slope rezim versus fallback pooled, tanda polaritas COT, lompatan tersirat DJKS, dan jumlah sampel `n`.

:::note[Ringkasan Pengaman Sistem Utama]
- **Pembekuan Model Terkalibrasi**: Bobot 6 pilar pada `pillars.py` dan aturan IMPACT 14 aset tetap utuh tanpa perubahan (`DISPLAY_ONLY`).
- **Bingkai Probabilistik**: Setiap permukaan UI menampilkan batas `"Konteks Probabilistik · Bukan Ramalan Titik"` bersama angka sampel `n` serta lencana `LOW_SAMPLE` / `EXPERIMENTAL`.
- **Keamanan Zona Waktu & Polaritas**: Seluruh stempel waktu disimpan dalam UTC dan ditampilkan dalam WIB dengan konversi DST AS yang akurat; futures FX CME invers (`6J`, `6C`, `6S`) dibalik tandanya agar `+z` selalu bermakna Crowded Long Spot.
:::

- **Panduan Kuantitatif Pendamping**: [Intelijen Event Makro & Lompatan DJKS](/id/quant/event-intelligence/) · [Studi Peristiwa CAR, Audit Walk-Forward & Stress Lab](/id/quant/events-audit-stress/) · [Arsitektur Keputusan, GEX/CTA, Fair-Value & Risiko CRO](/id/quant/decision-derivatives-cro/)
- **Fondasi & Disiplin PIT**: [Blok I: Kalender, Event & Surprise Index](/id/start-here/explained/09-block-i-calendar-surprise/) · [Protokol Anti Look-Ahead (PIT)](/id/backtest/protocol/)
- **Referensi Glosarium**: [`event_study_car_fan`](/id/glossary/event_study_car_fan/) · [`economic_surprise`](/id/glossary/economic_surprise/) · [`cme_options_walls`](/id/glossary/cme_options_walls/)
- **Terminal Live**: [Buka 1-Click Scenario Playbook di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=quant_events_audit)
