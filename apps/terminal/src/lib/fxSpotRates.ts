import { useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  watchApi,
  type AssetImpactItem,
  type WatchBootstrapResponse,
  type WatchImpactResponse
} from "@/lib/api"

export function buildFxSpotRatesFromAssets(
  assets: readonly Pick<AssetImpactItem, "symbol" | "price_eod">[] | null | undefined
): Record<string, number> {
  const rates: Record<string, number> = {}
  if (!assets) return rates
  for (const item of assets) {
    const close = item.price_eod?.close
    if (typeof close === "number" && Number.isFinite(close) && close > 0) {
      rates[item.symbol.trim().toUpperCase()] = close
    }
  }
  return rates
}

export function useLiveFxSpotRates(
  explicit?: Readonly<Record<string, number>> | null
): Readonly<Record<string, number>> {
  const queryClient = useQueryClient()
  const hasExplicit = Boolean(explicit && Object.keys(explicit).length > 0)
  const impactQuery = useQuery<WatchImpactResponse>({
    queryKey: ["watch", "impact"],
    queryFn: watchApi.impact,
    staleTime: 60_000,
    enabled: !hasExplicit
  })
  const cachedBootstrap = queryClient.getQueryData<WatchBootstrapResponse>(["watch", "bootstrap"])
  return useMemo(() => {
    if (hasExplicit && explicit) return explicit
    const assets = impactQuery.data?.impact?.assets ?? cachedBootstrap?.impact?.assets
    return buildFxSpotRatesFromAssets(assets)
  }, [hasExplicit, explicit, impactQuery.data?.impact?.assets, cachedBootstrap?.impact?.assets])
}
