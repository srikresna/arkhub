---
title: "Arsitektur Keputusan, Dealer GEX, Pivot CTA, Macro Fair-Value & Risiko Portofolio CRO"
description: "Aturan resolusi konflik Daily Action Sheet, Black-76 Dealer GEX dan Zero-Gamma Flip dengan transparansi proksi OI unsigned, pivot CTA 4-horizon dan Vol-Control, PCA Korelasi Meucci (2009) N_eff dan risiko portofolio CRO, Macro Fair-Value Rolling Ridge PIT ketat lintas 16 jangkar dengan gerbang ECM, matriks bank sentral G8 (8 CB termasuk RBNZ) + 39 CB global, serta Impuls Kredit Tiongkok Biggs-Mayer-Pick (2010) eksak."
sidebar:
  order: 7
---

Sinyal makro saja belum cukup untuk menghasilkan eksekusi swing yang disiplin. Trader sering menghadapi konflik struktural berulang: latar makro 20 hari yang bullish bertabrakan dengan pullback taktis 1–5 hari yang bearish, harga yang sudah terlalu jauh dari rata-rata di dekat dinding gamma opsi, atau tiga posisi yang tampak berbeda namun sejatinya memegang taruhan USD atau yield riil yang sama. Workbench ini menyatukan **resolusi keputusan**, **telemetri derivatif & arus sistematis**, **valuasi lintas aset**, **dekomposisi risiko Chief Risk Officer (CRO)**, dan **impuls kebijakan/kredit global** dalam satu kerangka Glass-Box.

[Buka Daily Action Sheet di ΦARK WATCH ↗](https://watch.srikresna.tech/?page=overview) · [Buka Panel Risiko CRO ↗](https://watch.srikresna.tech/?page=quant_matrix) · [Buka Meja GEX & CTA ↗](https://watch.srikresna.tech/?page=flow_cme)

---

## 1. Daily Action Sheet, Aturan Konflik & Sizing True-ATR Kanonik

Setiap sesi perdagangan, **Daily Action Sheet** memeringkat seluruh instrumen swing ke dalam empat kelompok operasional yang saling eksklusif (`TOP_LONGS`, `TOP_SHORTS`, `WAIT_PULLBACK`, `FLAT_VETOED`) menggunakan **Aturan Resolusi Konflik (Conflict Rulebook)** yang deterministik.

```mermaid
flowchart TD
  IN["Input: Kompas Utama + IMPACT 20H + Fast 1-5H + Divergensi + Peluruhan WF + Event"] --> VETO{"Veto Keras Aktif?<br/>RQ-03 / BIS-1380 / RQ-02 / EBP / Cash-Drain / SOFR"}
  VETO -->|Ya| FLAT["Kelompok: FLAT_VETOED<br/>Skalar Risiko Maks = 0,00x"]
  VETO -->|Tidak| CONF["Tumpukan Konflik & Haircut<br/>Keselarasan Horizon · Div Inst/Ritel · WF 0,5x · ΔAR Z · σ_J 48j"]
  CONF --> STR{"Harga Terlalu Melar?<br/>|stretch20Atr| >= 2,0 ATR"}
  STR -->|Ya| WAIT["Kelompok: WAIT_PULLBACK<br/>Tunggu Pemicu Entry · Skalar Dibatasi"]
  STR -->|Tidak| DIR{"Keyakinan Arah"}
  DIR -->|Bullish| LONG["Kelompok: TOP_LONGS<br/>Skalar 0,25x..1,00x + Pemicu & Stop Numerik"]
  DIR -->|Bearish| SHORT["Kelompok: TOP_SHORTS<br/>Skalar 0,25x..1,00x + Pemicu & Stop Numerik"]
```

### Jaminan Keputusan & Pengukuran Posisi

- **Skalar Risiko Eksplisit (`0,00×`, `0,25×`, `0,50×`, `0,75×`, `1,00×`)**: Pertentangan antar-horizon (20H struktural vs 1–5H taktis), peluruhan walk-forward (`UNDERPERFORMING` → haircut `0,50×`), lonjakan keterkaitan sistemik (`ΔAR Z > +1,0σ`), korelasi buku terbuka (`ρ > +0,70` → haircut `0,50×`), dan rilis makro ber-`σ_J` tinggi dalam `<48` jam secara sistematis menurunkan ukuran risiko.
- **Ekspektansi Bersyarat PIT**: Setiap baris menampilkan statistik empiris point-in-time ketat bersyarat `(Aset × Kelompok Skor × Kuadran Dalio)`: tingkat keberhasilan 20H, median return searah, risiko ekor CVaR 5%, dan jumlah sampel `N` (dengan fallback transparan ke kelompok aset tanpa syarat kuadran bila `N < 15`).
- **Sizing Wilder True-Range `ATR(14)` Kanonik**: Pengukuran posisi memakai `ATR(14)` Wilder berbasis OHLC sejati dengan penyetahunan seragam (`√252` untuk TradFi, `√365` untuk kripto 7 hari) dan secara jujur menandai mode fallback close-only apabila data OHLC belum tersedia. Batas keras kripto RQ-03 (`≤ 1,00×` pada target vol 40%, `0,00×` saat veto, `≤ 0,25×` short saat headwind) serta overlay defensif logam mulia RQ-02 diterapkan konsisten di seluruh terminal.

---

## 2. Black-76 Dealer GEX, Vanna, Charm & Zero-Gamma Flip

Lintas **16 permukaan opsi CME** (indeks ekuitas `ES`/`NQ`, logam `OG`/`SO`/`HXE`/`PO`, energi `LO`, obligasi `ZN`, kripto `BTC`/`ETH`, ditambah **6 opsi FX CME**: `EUU`/`6E`, `JPU`/`6J`, `GBU`/`6B`, `ADU`/`6A`, `CAU`/`6C`, `CHU`/`6S`), mesin menyelesaikan volatilitas tersirat dan Greek **Black-76** opsi futures secara eksak per strike:

$$
\begin{aligned}
\Gamma_{\text{B76}} &= \frac{e^{-rT}\,\phi(d_1)}{F\,\sigma\sqrt{T}} \\
\text{Vanna}_{\text{B76}} &= -\frac{e^{-rT}\,\phi(d_1)\,d_2}{\sigma} \\
\text{GEX}_i(F) &= s_i \cdot \Gamma_{\text{B76}} \cdot \text{OI}_i \cdot M \cdot F^2 \cdot 0.01
\end{aligned}
$$

- **Charm Black-76 Eksak**: Karena kontrak futures memiliki drift carry nol di bawah model Black-76, Charm **tidak memiliki suku drift `2rT`** dan dilaporkan ketat dalam konvensi `dΔ/dt` per hari kalender.
- **Zero-Gamma Flip (`F_flip`)**: Dievaluasi pada grid 200 titik rentang `[0.80 · F₀, 1.20 · F₀]` lalu diperhalus dengan bisection hingga presisi `10⁻⁸ · F₀` pada titik `NetGEX(F_flip) = 0`. Di atas `F_flip` (**Positive Gamma**), hedging dealer cenderung meredam volatilitas intraday dan menahan harga di dekat Call/Put Wall; di bawah `F_flip` (**Negative Gamma**), penembusan arah cenderung mengalami akselerasi.

:::caution[Kejujuran Proksi Open Interest Unsigned & Konvensi FX Terbalik]
1. **Proksi OI Unsigned**: Open interest bursa CME publik bersifat unsigned (bukan inventori dealer berlabel pelanggan seperti OPRA/ISEE). Net GEX memakai konvensi tanda institusional (`s_i = +1` untuk call, `s_i = −1` untuk put) murni sebagai proksi transparan. Baca rezim GEX komoditas dan FX sebagai peta likuiditas kontekstual, bukan pembukuan dealer teraudit, karena produsen fisik sering menjual call sisi atas dan desk carry membentuk arus opsi FX yang asimetris.
2. **Kontrak FX CME Kuotasi Terbalik (`6J`, `6C`, `6S`)**: Futures CME Yen (`6J`), Dolar Kanada (`6C`), dan Franc Swiss (`6S`) dikutip sebagai mata uang asing per USD (kebalikan spot `USDJPY`, `USDCAD`, `USDCHF`). Seluruh Greek Black-76 dan penyelesaian Zero-Gamma Flip dihitung ketat pada ruang futures CME asli terlebih dahulu, lalu strike dan dinding dipetakan ke spot melalui `1/K` dengan **label Call/Put Wall yang dibalik** agar selaras dengan arah spot.
:::

---

## 3. Pivot Tren CTA Sistematis, Vol-Control Deleveraging & Matriks RV 10 Pasangan

### Komposit CTA 4-Horizon Berbobot Volatilitas & Pivot Eksak Hari Berikutnya

Mengikuti Moskowitz, Ooi & Pedersen (2012) dan Baltas & Kosowski (2013/2020), mesin tren CTA menghitung time-series momentum lintas empat horizon (`h ∈ {20, 50, 100, 200}` hari bursa) yang dinormalisasi oleh volatilitas harian EWMA 60 hari (`σ_d,t`):

$$
\begin{aligned}
s_{h,t} &= \operatorname{clip}\!\left(\frac{\ln(P_t / P_{t-h})}{\sigma_{d,t}\sqrt{h}},\; -2,\; +2\right) \\
S_t &= \frac{1}{4}\sum_{h \in \{20,50,100,200\}} s_{h,t} \in [-2, +2]
\end{aligned}
$$

Dengan menahan `σ_d,t` penutupan EOD tetap konstan, fungsi komposit hari berikutnya `S_(t+1)(P)` bersifat monoton ketat dalam log-harga. Solver bisection 75 iterasi mengekstrak level harga pivot CTA eksak `P*(τ)` untuk setiap ambang posisi `τ ∈ {−2, −1, 0, +1, +2}` (Strong Short, Short, Flat, Long, Strong Long).

### Leverage Mekanis Vol-Control & Pemicu Kejutan 1 Hari Tertutup

Dana target-volatilitas (Moreira & Muir, 2017; konvensi S&P Risk Control) menskalakan eksposur berbanding terbalik terhadap **nilai maksimum** volatilitas terealisasi cepat dan lambat (`10H`, `20H`, `60H`), memangkas leverage secara cepat saat lonjakan volatilitas namun menaikkan leverage kembali secara perlahan (`σ_target = 10%`, `L_max = 1,5×` TradFi, `1,0×` kripto; `A = 252` TradFi, `365` kripto):

$$
\begin{aligned}
L_t &= \min\!\left(L_{\max},\; \frac{\sigma_{\text{target}}}{\max(\text{RV}_{10}, \text{RV}_{20}, \text{RV}_{60})}\right) \\
\bigl|r^*_{t+1}\bigr| &= \sqrt{\max\!\left(0,\; \frac{10}{A}\,\sigma_{\text{trig}}^2 - \sum_{i=0}^{8} r_{t-i}^2\right)}
\end{aligned}
$$

Ketika `|r*_(t+1)|` menyempit di bawah `1,5%`, satu hari koreksi tajam cukup mendorong volatilitas terealisasi 10 hari melampaui ambang pemicu dan memicu aksi jual deleveraging mekanis.

### Matriks Nilai Relatif (RV) 10 Pasangan

Melengkapi posisi arah dengan sepuluh spread makro netral-beta/volatilitas (`XAU/XAG`, `XAU/HG`, `ES/NQ`, `SPY/IWM`, `ETH/BTC`, `CL/BZ`, `EUR/GBP`, `AUD/JPY`, `2s10s`, `5s30s`), memadukan **Z-score spread 252 hari**, **waktu paruh mean-reversion Ornstein–Uhlenbeck AR(1) 60 hari** (`HL = −ln(2) / ln(φ̂)`), momentum 20 hari, carry disesuaikan volatilitas, dan kesesuaian Kuadran Dalio.

---

## 4. PCA Korelasi Meucci (2009) `N_eff` & Risiko Portofolio CRO

Memegang lima posisi terpisah yang semuanya merugi saat yield riil naik +10 bp bukanlah diversifikasi. **Panel Risiko Portofolio CRO** mengevaluasi buku posisi terbuka secara langsung dalam **bobot relatif terhadap ekuitas sejati** (`w_i = SignedNotional_i / E`, tidak pernah dinormalisasi ke 100%) dengan kontrak FX terbalik (`6J1!`, `6C1!`, `6S1!`) dibalik tandanya ke arah spot kanonik.

```mermaid
flowchart TD
  BOOK["Buku Posisi Terbuka<br/>Bobot Relatif Ekuitas w_i = SignedNotional_i / Ekuitas"] --> COV["Kovarians Sampel Σ (W=126H/252H)<br/>Penyusutan Ledoit-Wolf bila W < 3N atau κ > 1000"]
  COV --> PCA["PCA Korelasi: R = D⁻¹ΣD⁻¹ = EΛEᵀ<br/>Eksposur Berbobot Vol w_vol = D w"]
  PCA --> NEFF["N_eff Shannon & N_eff HHI<br/>Peringatan bila N_eff < max(1.5, 0.45N) atau PC1 >= 65%"]
  COV --> VAR["VaR / CVaR 5H & 20H (95% & 99%)<br/>Historis + Parametrik + Component VaR Euler"]
  COV --> EVAR["Event-VaR Portofolio 72 Jam<br/>Terkoreksi Korelasi √(sᵀ R s) vs Kasus Terburuk"]
  NEFF --> SIM["Simulator Risiko Marjinal Pra-Transaksi<br/>Putusan: DIVERSIFYING / ADDITIVE / CONCENTRATING_WARNING"]
  VAR --> SIM
```

### Jumlah Taruhan Independen Sejati Meucci (2009)

Menjalankan dekomposisi nilai eigen pada **matriks korelasi** `R = D⁻¹ΣD⁻¹ = EΛEᵀ` dengan eksposur berbobot volatilitas `w_vol = Dw` menjaga total varians portofolio tetap eksak (`wᵀΣw = w_volᵀ R w_vol`) sekaligus mencegah satu aset bervolatilitas ekstrem (seperti BTC) membajak PC1 secara mekanis:

$$
\begin{aligned}
v_k &= \bigl(E^{\top} w_{\text{vol}}\bigr)_k^2 \,\lambda_k, \qquad p_k = \frac{v_k}{\sum_j v_j} \\
N_{\text{eff}}^{\text{Shannon}} &= \exp\!\left(-\sum_k p_k \ln p_k\right), \qquad N_{\text{eff}}^{\text{HHI}} = \frac{1}{\sum_k p_k^2}
\end{aligned}
$$

- **Penyusutan Diagonal Ledoit–Wolf**: Aktif otomatis ketika jendela observasi sempit (`W < 3N`) atau bilangan kondisi matriks kovarians memburuk (`κ > 1000`).
- **Pelabelan Faktor Makro Deterministik**: Setiap komponen utama diorientasikan dan diberi label terhadap lima jangkar makro (`US500`, `DXY`, `DGS10`, `XAUUSD`, `CL1`).
- **VaR Swing 5H/20H, Component CVaR Euler & Event-VaR 72 Jam**: Menghitung VaR dan Expected Shortfall (CVaR) 95%/99% secara historis maupun parametrik, porsi risiko per posisi Euler yang tepat berjumlah 100%, serta **Event-VaR 72 jam** yang menyilangkan bobot buku terbuka dengan lompatan tersirat DJKS (`σ_J`) rilis mendatang.
- **Simulator Risiko Marjinal Pra-Transaksi**: Mengevaluasi kandidat transaksi sebelum dieksekusi, menampilkan selisih sebelum/sesudah (`ΔVaR 5H`, `ΔCVaR 20H`, `ΔBook Heat`, `ΔN_eff`, `ΔPC1%`), korelasi bertanda maksimum dengan buku aktif, serta status `DIVERSIFYING`, `ADDITIVE`, atau `CONCENTRATING_WARNING`.

---

## 5. Macro Fair-Value Residual Z Lintas Aset (Ridge PIT Ketat + Gerbang ECM)

Lintas **16 jangkar lintas aset** (8 inti: `DXY`, `EURUSD`, `USDJPY`, `GBPUSD`, `AUDUSD`, `XAUUSD`, `DGS10`, `US500`; ditambah 8 perluasan: `USDCAD`, `USDCHF`, `NZDUSD`, `XAGUSD`, `CL1`, `HG1`, `NQ1`, `BTCUSD`), mesin fair-value mengestimasi residual valuasi makro out-of-sample bebas look-ahead bias (Clark & MacDonald, 1998; Hoerl & Kennard, 1970):

$$
\begin{aligned}
\hat{\beta}_{t-1} &= \arg\min_{\beta}\; \bigl\|y_{[t-W,t-1]} - \beta_0 - Z_{[t-W,t-1]}\beta\bigr\|_2^2 + \lambda\|\beta\|_2^2 \\
e_t &= y_t - \bigl(\hat{\beta}_0 + z_t^{\top}\hat{\beta}_{t-1}\bigr)
\end{aligned}
$$

$$
\begin{aligned}
Z_{\text{FV},t} &= \frac{e_t - \bar{e}_{126}}{s_{e,126}} \\
\Delta e_t &= \alpha + \gamma e_{t-1} + \varepsilon_t \quad \text{pada } [t-252, t-1]
\end{aligned}
$$

- **Parameter PIT Ketat**: Jendela latih bergulir `W = 504` hari bursa (minimum `126H`), penalti Ridge `λ = 15.0` dengan intersep tanpa penalti, standarisasi prediktor ketat pada `[t−W, t−1]`, dan Z-score residual 126 hari (`Z_FV`).
- **Gerbang Decoupling ECM (Engle & Granger, 1987)**: Dislokasi valuasi hanya bersifat mean-reverting apabila kemiringan error-correction `γ` negatif signifikan dan daya jelas out-of-sample terjaga. Ketika `half-life > 60` hari bursa, `t_γ > −2.87` (nilai kritis 5% Dickey–Fuller univariat OOS `N=1` MacKinnon 2010 pada `T=252`), atau `R²_OOS ≤ 0`, mesin menyalakan bendera **`REGIME DECOUPLED`** agar trader tidak keliru melawan perubahan rezim struktural (seperti pembelian emas bank sentral pasca-2022 yang memutus korelasi lama `XAUUSD` terhadap TIPS 10Y).
- **Penjaga Anti-Tautologi `DGS10`**: Model yield nominal 10Y AS secara ketat melarang penyertaan `FRED:DFII10` dan `FRED:T10YIE` secara bersamaan guna mencegah tautologi identitas Fisher (`DGS10 ≈ DFII10 + T10YIE`), serta disandingkan dengan Premi Risiko Inflasi 10Y Cleveland Fed (`CLEVE:IRP_10Y_MODEL`) dan likuiditas TIPS (`tipsLiq10yBp`).

---

## 6. Matriks Bank Sentral G8 (8 CB · 39 CB Global) & Impuls Kredit Tiongkok Biggs–Mayer–Pick

### Matriks Harga Suku Bunga Jangka Pendek 8 Bank Sentral G8 (+ Matriks 39 Bank Sentral Global)

| Bank Sentral | Kurva Pasar Uang Asli & Konvensi Bootstrap | Pengaman Metodologis Eksplisit |
|---|---|---|
| **Fed (`USD`)** | CME FedWatch Futures Fed Funds 30H vs Dot Plot SEP FOMC | Menampilkan selisih eksplisit `Market − Dot Plot (bp)` |
| **ECB (`EUR`)** | Kurva OIS `€STR` Zona Euro & bootstrap SVD | Penyelarasan langkah antar-rapat Dewan Gubernur ECB |
| **BoE (`GBP`)** | Kurva Spot BoE SONIA OIS (`1B–2T`) dalam **ruang log-DF SVD kontinu** (`−ln DF(T_k)`) | Menghindari jebakan bias `+8 hingga +12 bp` majemuk tahunan efektif |
| **BoJ (`JPY`)** | JSDA Tokyo GC Repo (`TRR`, DF sederhana ACT/365) disambung ke JGB pendek | Menghitung basis GC-repo terhadap BoJ call dan menandai **GC-Repo Specialness** |
| **RBA (`AUD`)** | Tabel Statistik Resmi RBA `F1` & `F17` yield zero-coupon kontinu | Menampilkan catatan eksplisit swap-spread AGS terhadap OIS |
| **BoC (`CAD`)** | Bank of Canada Valet resmi (`CORRA`, target kebijakan, GoC 2Y) | Melacak basis `CORRA − Target` bersama jalur harga 12B |
| **SNB (`CHF`)** | SNB `zirepo` resmi overnight (`H0`) + **forward SARON `H2–H5`** (ACT/360) | Mengecualikan indeks compound historis `H6–H8` secara ketat |
| **RBNZ (`NZD`)** | RBNZ OCR, BKBM & kurva pendek NZGB resmi (`rbnz_bkbm_swap_continuous_df`) | Bootstrap faktor diskonto kontinu berdampingan dengan 13/13 umpan RSS komunikasi resmi CB |

### Impuls Kredit Tiongkok Biggs–Mayer–Pick (2010) Eksak

Rasio kredit swasta terhadap PDB (`GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP`, seri BIS `770`) hanya mengukur **level stok** utang, bukan percepatan kredit baru. Mengikuti **Biggs, Mayer & Pick (2010, DNB WP 248)**, ΦARK WATCH menggabungkan stok kredit mata uang domestik (`GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC`) dengan rasio `% PDB` (`770`) untuk merekonstruksi PDB nominal 4 kuartal `Y_t` secara eksak dan menghitung turunan kedua aliran kredit baru:

$$
\begin{aligned}
Y_t &= \frac{100 \cdot C_{\text{XDC},t}}{R_{770,t}} \\
\text{CI}_{4Q,t} &= \frac{C_t - C_{t-4}}{Y_t} - \frac{C_{t-4} - C_{t-8}}{Y_{t-4}} \quad (\%\text{ PDB})
\end{aligned}
$$

Pendekatan ini menghilangkan bias pertumbuhan PDB nominal yang muncul pada selisih kedua rasio sederhana (dengan selisih rasio hanya dipakai sebagai fallback berlabel saat seri `XDC` absen). Dengan jeda publikasi PIT BIS ketat `+90` hari, pembalikan `DIY:CN_CREDIT_IMPULSE_GDP_PCT` secara historis mendahului tembaga (`HG1`), `AUDUSD`, dan aset siklikal EM 6–9 bulan lebih awal, dilengkapi **Difusi OECD CLI** (`DIY:OECD_CLI_DIFFUSION_PCT`) dan **Spread Kejutan Ekonomi Relatif 22 Ekonomi** (`ESI_US − ESI_X`).

---

## 7. Istilah Glosarium Terkait & Tautan Terminal Live

- **Glosarium**: [`dealer_gex_zero_gamma`](/id/glossary/dealer_gex_zero_gamma/) · [`cta_trend_pivots`](/id/glossary/cta_trend_pivots/) · [`vol_control_deleveraging`](/id/glossary/vol_control_deleveraging/) · [`meucci_pca_neff`](/id/glossary/meucci_pca_neff/) · [`macro_fair_value_z`](/id/glossary/macro_fair_value_z/) · [`g7_cb_pricing_matrix`](/id/glossary/g7_cb_pricing_matrix/) · [`biggs_credit_impulse`](/id/glossary/biggs_credit_impulse/) · [`ici_weekly_flows`](/id/glossary/ici_weekly_flows/) · [`relative_esi_spread`](/id/glossary/relative_esi_spread/) · [`rv_pair_matrix`](/id/glossary/rv_pair_matrix/)
- **Dokumentasi Pendamping**: [Korelasi Lintas Aset & Risiko Sistemik](/id/quant/cross-asset-systemic/) · [Intelijen Event Makro & Lompatan DJKS](/id/quant/event-intelligence/) · [Meja FX G8 & Bank Sentral](/id/desks/g8-fx-central-banks/) · [Hierarki Sumber Tier 0–2 & Katalog Data](/id/governance/data-catalog/)
- **Workspace Live**: [Daily Action Sheet ↗](https://watch.srikresna.tech/?page=overview) · [Panel Risiko CRO ↗](https://watch.srikresna.tech/?page=quant_matrix) · [Meja GEX, CTA & Matriks RV ↗](https://watch.srikresna.tech/?page=flow_cme) · [Matriks Bank Sentral G8 & 39 CB ↗](https://watch.srikresna.tech/?page=macro_rates)
