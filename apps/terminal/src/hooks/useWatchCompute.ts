import { useEffect, useMemo, useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { isModifiedFromDefault, serializeParamsToQuery, type CalcParams } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type WatchComputeResponse } from "@/lib/api"

interface UseWatchComputeOptions {
  readonly symbol?: string | null
  readonly forceEnabled?: boolean
  readonly disabled?: boolean
}

export function useWatchCompute(options: UseWatchComputeOptions = {}) {
  const { calcParams } = useTerminal()
  const { symbol = null, forceEnabled = false, disabled = false } = options
  const [debouncedParams, setDebouncedParams] = useState<CalcParams>(calcParams)

  useEffect(() => {
    const delayMs = calcParams.presetId === "custom" ? 220 : 0
    if (delayMs === 0) {
      setDebouncedParams(calcParams)
      return
    }
    const timer = window.setTimeout(() => {
      setDebouncedParams(calcParams)
    }, delayMs)
    return () => window.clearTimeout(timer)
  }, [calcParams])

  const modified = isModifiedFromDefault(debouncedParams)
  const targetModified = isModifiedFromDefault(calcParams)
  const enabled = !disabled && (forceEnabled || modified)
  const targetEnabled = !disabled && (forceEnabled || targetModified)
  const paramKey = useMemo(() => serializeParamsToQuery(debouncedParams) || "pit", [debouncedParams])
  const isDebouncing = serializeParamsToQuery(calcParams) !== serializeParamsToQuery(debouncedParams)

  const query = useQuery<WatchComputeResponse>({
    queryKey: ["watch", "compute", paramKey, symbol ?? ""],
    queryFn: ({ signal }) => watchApi.compute({ params: debouncedParams, symbol }, signal),
    enabled,
    retry: false,
    staleTime: 30_000,
    placeholderData: keepPreviousData
  })

  return {
    data: enabled ? (query.data ?? null) : null,
    isComputing: (enabled && query.isFetching) || (targetEnabled && isDebouncing),
    isError: enabled && query.isError,
    error: query.error,
    refetch: query.refetch
  }
}
