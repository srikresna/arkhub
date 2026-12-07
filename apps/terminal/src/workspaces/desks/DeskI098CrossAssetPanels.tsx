import { Cube, CurrencyBtc } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatHashRateTh, formatVenueName, humanizeDeskToken, joinDeskSub } from "./deskFormat"
import {
  asArr,
  asRec,
  extractRowTs,
  findEthBurnMetric,
  findFinraShortPosition,
  findSeries,
  findSeriesExact,
  findSeriesExactHit,
  findSeriesHit,
  fmt,
  fmtCompactShares,
  fmtCompactUsd,
  fmtS,
  num,
  pickLatestTs,
  resolveEthBurnEntry,
  str
} from "./deskI098Helpers"
import { DeskShell, type DeskI098PanelProps } from "./DeskI098Shell"
import { DeskI098GlobalFxPanel, DeskI098PlumbingPanel } from "./DeskI098FxPlumbingPanels"

export {
  DeskI098GlobalFxPanel,
  DeskI098PlumbingPanel,
  findEthBurnMetric,
  findFinraShortPosition,
  findSeries,
  findSeriesExact,
  fmtCompactShares,
  type DeskI098PanelProps
}

export function DeskI098CryptoPanel({ isId, deepBundles, asOfUtc }: DeskI098PanelProps) {
  const { openSeriesProvenance, openGlossary } = useTerminal()
  const root = asRec(deepBundles?.i098_cross_asset)
  const hlRows = asArr(asRec(root?.hyperliquidFunding)?.rows)
  const cf = asRec(root?.cryptoFundamentals)
  const cfMetrics = asArr(cf?.metrics)
  const btcOn = asArr(cf?.onchainExtended).find((o) => str(o.asset)?.toUpperCase() === "BTC") ?? null
  const cmeBasis = asRec(asRec(root?.diySignals)?.cmeCryptoBasisVsSofr)
  const btcBasis = asRec(cmeBasis?.BTC)
  const ethBasis = asRec(cmeBasis?.ETH)
  const puell = num(btcOn?.puellMultiple)
  const exSupply = num(btcOn?.exchangeSupplyPct)
  const btcOnTs = extractRowTs(btcOn)
  const ethTvlHit =
    findSeriesExactHit(cfMetrics, "TVL_ETHEREUM_USD") ??
    findSeriesHit(cfMetrics, "ETH_TVL") ??
    findSeriesHit(cfMetrics, "DEFILLAMA_ETH_TVL")
  const lidoAprHit = findSeriesExactHit(
    cfMetrics,
    "ETH_LIDO_STETH_APR_PCT",
    "ETH_LIDO_STETH_APY_30D_PCT",
    "LIDO_STETH_APR_PCT"
  )
  const l2L1Hit = findSeriesExactHit(cfMetrics, "TVL_L2_L1_RATIO")
  const ethBurnEntry = resolveEthBurnEntry(cfMetrics)
  const ethBurnSid = ethBurnEntry?.sid ?? "CRYPTO_FUND:BTC_MEMPOOL_FEE_FASTEST_SATVB"
  const blobHit =
    findSeriesExactHit(cfMetrics, "ETH_BLOB_ROLLUP_TOTAL_BLOBS") ??
    findSeriesHit(cfMetrics, "ROLLUP_TOTAL_BLOBS")
  const mempoolHit =
    findSeriesExactHit(cfMetrics, "BTC_MEMPOOL_FEE_FASTEST_SATVB") ??
    findSeriesHit(cfMetrics, "MEMPOOL_FEE_FASTEST")
  const fngHit = findSeriesExactHit(cfMetrics, "CRYPTO_FNG") ?? findSeriesHit(cfMetrics, "FEAR_GREED")
  const cryptoFng = fngHit?.value ?? null
  const btcB = num(btcBasis?.basis_vs_sofr_pct)
  const ethB = num(ethBasis?.basis_vs_sofr_pct)
  const cmeBasisTs = pickLatestTs(extractRowTs(btcBasis), extractRowTs(ethBasis), extractRowTs(cmeBasis))
  const ethBurnDisplay = ethBurnEntry
    ? ethBurnEntry.kind === "pct"
      ? fmtS(ethBurnEntry.value, 2, "% ann")
      : fmtS(ethBurnEntry.value, 0, " ETH")
    : fmt(mempoolHit?.value ?? null, 0, " sat/vB")
  const fngSub =
    cryptoFng !== null && cryptoFng <= 25
      ? isId
        ? "Kontrarian · Takut Ekstrem"
        : "Contrarian · Extreme Fear"
      : cryptoFng !== null && cryptoFng >= 75
        ? isId
          ? "Kontrarian · Euforia"
          : "Contrarian · Extreme Greed"
        : "Alternative.me"

  return (
    <DeskShell
      icon={<CurrencyBtc size={16} className="text-[var(--accent-phi)]" />}
      title={
        isId
          ? "Kripto Institusional · Hyperliquid, On-Chain Siklus & CME Basis vs SOFR"
          : "Crypto Institutional · Hyperliquid, On-Chain Cycles & CME Basis vs SOFR"
      }
      desc={
        isId
          ? "Funding multi-venue (Binance Perp, Bybit Perp, Hyperliquid), Puell Multiple & Hash Ribbons, DeFiLlama ETH/L2/Lido, Ultrasound/Blobscan/Mempool, F&G & CME Basis."
          : "Multi-venue funding (Binance Perp, Bybit Perp, Hyperliquid), Puell Multiple & Hash Ribbons, DeFiLlama ETH/L2/Lido, Ultrasound/Blobscan/Mempool, F&G & CME Basis."
      }
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "Puell · HashRate",
          value: fmt(puell, 2, "x"),
          sub: formatHashRateTh(num(btcOn?.hashRate)) ?? "CoinMetrics",
          asOf: btcOnTs,
          tone: puell === null ? "neutral" : puell <= 0.6 ? "profit" : puell >= 2.2 ? "loss" : "neutral",
          onClick: () => openGlossary("puell_hash_ribbons")
        },
        {
          label: isId ? "Suplai Bursa BTC%" : "BTC Exch Supply %",
          value: fmt(exSupply, 2, "%"),
          sub: "CoinMetrics Community",
          asOf: btcOnTs,
          tone: "neutral",
          onClick: () => openSeriesProvenance("ONCHAIN:BTC_EX_SUPPLY_PCT")
        },
        {
          label: "DeFiLlama ETH · Lido",
          value: fmtCompactUsd(ethTvlHit?.value ?? null),
          sub: joinDeskSub(
            `Lido ${fmt(lidoAprHit?.value ?? null, 2, "%")} APR`,
            l2L1Hit ? `L2/L1 ${(l2L1Hit.value * 100).toFixed(1)}%` : null
          ),
          asOf: pickLatestTs(ethTvlHit?.ts, lidoAprHit?.ts, l2L1Hit?.ts),
          tone: "neutral",
          onClick: () => openSeriesProvenance("CRYPTO_FUND:TVL_ETHEREUM_USD")
        },
        {
          label: "Burn · Blob · Mempool",
          value: ethBurnDisplay,
          sub: `Blob ${fmt(blobHit?.value ?? null, 0)} · Mem ${fmt(mempoolHit?.value ?? null, 0, " s/vB")}`,
          asOf: pickLatestTs(ethBurnEntry?.ts, blobHit?.ts, mempoolHit?.ts),
          tone: "neutral",
          onClick: () => openSeriesProvenance(ethBurnSid)
        },
        {
          label: "Crypto Fear & Greed",
          value: cryptoFng !== null ? `${Math.round(cryptoFng)}/100` : "—",
          sub: fngSub,
          asOf: fngHit?.ts ?? null,
          tone: cryptoFng === null ? "neutral" : cryptoFng <= 25 ? "profit" : cryptoFng >= 75 ? "warn" : "neutral",
          onClick: () => openSeriesProvenance("CRYPTO_FUND:CRYPTO_FNG")
        },
        {
          label: "CME Basis vs SOFR",
          value: `BTC ${fmtS(btcB, 2, "%")}`,
          sub: joinDeskSub(`ETH ${fmtS(ethB, 2, "%")}`, humanizeDeskToken(str(btcBasis?.state), "CME")),
          asOf: cmeBasisTs,
          tone: btcB === null || btcB === 0 ? "neutral" : btcB >= 8 ? "warn" : btcB < 0 ? "loss" : "profit",
          onClick: () => openSeriesProvenance("DIY:CME_BTC_BASIS_VS_SOFR_PCT")
        }
      ]}
      extra={
        hlRows.length > 0 ? (
          <div className="overflow-x-auto rounded-[6px] border border-border/70">
            <table className="w-full text-left font-mono-num text-[11px]">
              <thead>
                <tr className="border-b border-border bg-secondary/30 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-1.5">Coin</th>
                  <th className="px-2.5 py-1.5">Venue</th>
                  <th className="px-2.5 py-1.5 text-right">8h Funding</th>
                  <th className="px-2.5 py-1.5 text-right">Ann %</th>
                  <th className="px-2.5 py-1.5 text-right">OI USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {hlRows.map((r, idx) => (
                  <tr key={`${str(r.coin) ?? "C"}-${str(r.venue) ?? idx}`}>
                    <td className="px-2.5 py-1 font-semibold text-foreground">{str(r.coin) ?? "—"}</td>
                    <td className="px-2.5 py-1 text-[var(--ink-secondary)]">
                      {formatVenueName(str(r.venue), "Composite")}
                    </td>
                    <td className="px-2.5 py-1 text-right">{fmtS(num(r.funding8hBps), 2, " bp")}</td>
                    <td className="px-2.5 py-1 text-right">{fmtS(num(r.fundingAnnPct), 1, "%")}</td>
                    <td className="px-2.5 py-1 text-right text-[var(--ink-secondary)]">
                      {fmtCompactUsd(num(r.oiUsd))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null
      }
    />
  )
}

export function DeskI098CommoditiesPanel({ isId, deepBundles, asOfUtc }: DeskI098PanelProps) {
  const { openSeriesProvenance, openGlossary } = useTerminal()
  const root = asRec(deepBundles?.i098_cross_asset)
  const eia = asRec(root?.eiaWpsrSteo)
  const wpsrRows = asArr(eia?.wpsr)
  const comm = asRec(root?.commoditiesAlt)
  const rigs = asArr(comm?.bakerHughesRigs)
  const deliveries = asArr(comm?.comexDeliveries)
  const energyBm = asArr(comm?.energyBasisMomentum).filter(
    (e) => num(e.annBasisPct) !== null || num(e.bm20dPct) !== null
  )
  const leaseGsr = asRec(asRec(root?.diySignals)?.metalsImpliedLeaseAndGsr)
  const gsr = asRec(leaseGsr?.gsr)
  const gcLease = asRec(asRec(leaseGsr?.implied_lease)?.GC)
  const siLease = asRec(asRec(leaseGsr?.implied_lease)?.SI)
  const globGroups = asRec(asRec(root?.globalOfficialI098)?.groups)
  const boeBisRows = asArr(globGroups?.boe_bis)
  const cliRows = asArr(globGroups?.oecd_cli)
  const usProdHit = findSeriesHit(wpsrRows, "WCRFPUS2")
  const refUtilHit = findSeriesHit(wpsrRows, "WPULEUS3")
  const opecSpare = num(asRec(eia?.derivedBalances)?.opecSpareCapacityMmbd)
  const rigsUsHit =
    findSeriesExactHit(rigs, "BAKER_US_TOTAL_RIGS") ??
    findSeriesHit(rigs, "US_TOTAL")
  const rigsUs = rigsUsHit?.value ?? num(rigs[0]?.value)
  const rigsTs = rigsUsHit?.ts ?? extractRowTs(rigs[0])
  const goldDeliveries = deliveries.filter(
    (r) => str(r.metal)?.toUpperCase().includes("GOLD") && num(r.mtdCumulative) !== null
  )
  const gcMtdTotal =
    goldDeliveries.length > 0
      ? goldDeliveries.reduce((acc, r) => acc + (num(r.mtdCumulative) ?? 0), 0)
      : null
  const gcMtdTs = pickLatestTs(...goldDeliveries.map((r) => extractRowTs(r)))
  const gcLeasePct = num(gcLease?.implied_lease_pct)
  const leaseTs = pickLatestTs(extractRowTs(gcLease), extractRowTs(siLease), extractRowTs(leaseGsr))
  const gsrVal = num(gsr?.gsr)
  const gsrZ = num(gsr?.z_252d)
  const gsrTs = pickLatestTs(extractRowTs(gsr), extractRowTs(leaseGsr))
  const bisCnHit = findSeriesHit(boeBisRows, "GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP")
  const cliChnHit = findSeriesHit(cliRows, "OECD:CLI_CHN")
  const cliG20Hit = findSeriesHit(cliRows, "OECD:CLI_G20")
  const gsrContrarianTag =
    gsrZ !== null && gsrZ >= 1.5
      ? isId
        ? "Kontrarian · Perak Murah"
        : "Contrarian · Silver Cheap"
      : gsrZ !== null && gsrZ <= -1.5
        ? isId
          ? "Kontrarian · Emas Murah"
          : "Contrarian · Gold Cheap"
        : humanizeDeskToken(str(gsr?.state), "GSR")

  return (
    <DeskShell
      icon={<Cube size={16} className="text-[var(--accent-phi)]" />}
      title={
        isId
          ? "Komoditas & Siklus Fisik · EIA WPSR/STEO, Baker Hughes, COMEX MTD, Lease/GSR & Impuls Kredit Tiongkok"
          : "Physical Commodities & Cycle · EIA WPSR/STEO, Baker Hughes, COMEX MTD, Lease/GSR & China Credit Impulse"
      }
      desc={
        isId
          ? "Neraca produksi/kilang/OPEC EIA, rig aktif mingguan Baker Hughes, pengiriman MTD COMEX, tingkat sewa logam tersirat, BIS Credit-to-GDP & OECD CLI."
          : "EIA production/refinery/OPEC balance, Baker Hughes NA weekly rigs, COMEX MTD delivery notices, implied metals lease & GSR, BIS Credit-to-GDP & OECD CLI."
      }
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "EIA WPSR · STEO OPEC",
          value: usProdHit ? `${(usProdHit.value / 1000).toFixed(2)} Mb/d` : fmt(refUtilHit?.value ?? null, 1, "%"),
          sub: `Ref ${fmt(refUtilHit?.value ?? null, 1, "%")} · OPEC Spare ${fmt(opecSpare, 2, " Mb/d")}`,
          asOf: pickLatestTs(usProdHit?.ts, refUtilHit?.ts, extractRowTs(eia)),
          tone: "neutral",
          onClick: () => openSeriesProvenance("EIA:CRUDE_PROD_KBD")
        },
        {
          label: "Baker Hughes NA Rigs",
          value: rigsUs !== null ? `${Math.round(rigsUs)} rigs` : "—",
          sub: isId ? "Jumlah Rig Mingguan NA" : "Weekly NA Rig Count",
          asOf: rigsTs,
          tone: "neutral",
          onClick: () => openSeriesProvenance("COMMOD_ALT:BAKER_US_TOTAL_RIGS")
        },
        {
          label: "COMEX MTD Delivery",
          value: gcMtdTotal !== null ? `${Math.round(gcMtdTotal).toLocaleString("en-US")} lots` : "—",
          sub:
            goldDeliveries.length > 0
              ? joinDeskSub(
                  isId ? "Emas COMEX" : "COMEX Gold",
                  `${goldDeliveries.length} ${isId ? "kontrak" : goldDeliveries.length === 1 ? "contract" : "contracts"}`
                )
              : "Issues & Stops PDF",
          asOf: gcMtdTs,
          tone: "neutral",
          onClick: () => openSeriesProvenance("COMMOD_ALT:COMEX_GOLD_MTD")
        },
        {
          label: "DIY Metals Lease",
          value: `GC ${fmtS(gcLeasePct, 2, "%")}`,
          sub: joinDeskSub(
            `SI ${fmtS(num(siLease?.implied_lease_pct), 2, "%")}`,
            humanizeDeskToken(str(gcLease?.state), "SOFR−Carry")
          ),
          asOf: leaseTs,
          tone: gcLeasePct !== null && gcLeasePct >= 1 ? "warn" : "neutral",
          onClick: () => openSeriesProvenance("DIY:GC_IMPLIED_LEASE_PCT")
        },
        {
          label: "Gold–Silver Ratio",
          value: fmt(gsrVal, 2, "x"),
          sub: joinDeskSub(`Z252 ${fmtS(gsrZ, 2, "σ")}`, gsrContrarianTag),
          asOf: gsrTs,
          tone: gsrZ !== null && gsrZ >= 1.5 ? "profit" : "neutral",
          onClick: () => openSeriesProvenance("DIY:GSR")
        },
        {
          label: "BIS CN Credit · CLI",
          value: fmt(bisCnHit?.value ?? null, 1, "% GDP"),
          sub: `CLI CHN ${fmt(cliChnHit?.value ?? null, 1)} · G20 ${fmt(cliG20Hit?.value ?? null, 1)}`,
          asOf: bisCnHit?.ts ?? cliChnHit?.ts ?? cliG20Hit?.ts ?? null,
          tone: "neutral",
          onClick: () => openGlossary("china_credit_impulse")
        }
      ]}
      extra={
        energyBm.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-border/70 bg-secondary/20 px-3 py-2">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
              {isId ? "Basis-Momentum Energi" : "Energy Basis-Momentum"}
            </span>
            {energyBm.map((e, idx) => (
              <span
                key={str(e.symbol) ?? idx}
                className="font-mono-num rounded border border-border bg-card px-2 py-0.5 text-[10px] text-foreground"
              >
                <strong>{str(e.symbol) ?? "—"}</strong> · Basis {fmtS(num(e.annBasisPct), 1, "%")} · BM20{" "}
                {fmtS(num(e.bm20dPct), 2, "pp")}
                {str(e.regime) ? ` · ${humanizeDeskToken(str(e.regime), "")}` : ""}
              </span>
            ))}
          </div>
        ) : null
      }
    />
  )
}
