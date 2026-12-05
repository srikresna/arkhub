import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ApiError, watchApi, type CreateWatchAlertRulePayload } from "@/lib/api"

export function useAlertRuleForm(isId: boolean) {
  const queryClient = useQueryClient()
  const [ruleName, setRuleName] = useState("")
  const [ruleType, setRuleTypeState] = useState("ASSET_SCORE_CROSS")
  const [symbol, setSymbol] = useState("XAUUSD")
  const [direction, setDirection] = useState("above")
  const [threshold, setThreshold] = useState("40")
  const [windowObs, setWindowObs] = useState("252")
  const [channel, setChannel] = useState("in_app")
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const setRuleType = (nextType: string) => {
    setRuleTypeState(nextType)
    if (nextType === "SERIES_THRESHOLD") {
      if (!symbol.includes(":")) setSymbol("OFR:FSI_TOTAL")
      setDirection("gt")
      setThreshold("2.0")
      setWindowObs("252")
    } else if (nextType === "INSTITUTIONAL_TRIGGER") {
      setSymbol("basis_trade_squeeze")
      setDirection("change")
      setThreshold("")
    } else if (nextType === "ASSET_SCORE_CROSS") {
      if (symbol.includes(":") || symbol.includes("_")) setSymbol("XAUUSD")
      setDirection("above")
      setThreshold("40")
    } else if (nextType === "RISK_GATE_FLIP") {
      if (symbol.includes(":") || symbol.includes("_")) setSymbol("XAUUSD")
      setDirection("change")
      setThreshold("")
    } else if (nextType === "REGIME_SHIFT") {
      setDirection("change")
      setThreshold("")
    }
  }

  const createRuleMutation = useMutation({
    mutationFn: (payload: CreateWatchAlertRulePayload) => watchApi.createAlertRule(payload),
    onSuccess: () => {
      setRuleName("")
      setStatusMsg(isId ? "Aturan notifikasi berhasil dibuat." : "Alert rule created.")
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "rules"] })
    },
    onError: (err) => {
      const isForbidden = err instanceof ApiError && err.status === 403
      setStatusMsg(
        isForbidden
          ? isId
            ? "Saluran eksternal (Telegram/Discord) khusus admin. Pilih saluran In-App untuk aturan personal."
            : "External channels (Telegram/Discord) are admin-only. Select In-App for personal alert rules."
          : err instanceof Error
            ? err.message
            : isId
              ? "Layanan notifikasi sedang tidak tersedia."
              : "Alert service unavailable."
      )
    }
  })

  const deleteRuleMutation = useMutation({
    mutationFn: watchApi.deleteAlertRule,
    onSuccess: () => {
      setStatusMsg(isId ? "Aturan notifikasi dihapus." : "Alert rule deleted.")
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts", "rules"] })
    },
    onError: (err) => {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : isId
            ? "Gagal menghapus aturan notifikasi."
            : "Failed to delete alert rule."
      )
    }
  })

  const handleCreateRule = () => {
    const isDirectionless =
      ruleType === "REGIME_SHIFT" ||
      ruleType === "RISK_GATE_FLIP" ||
      ruleType === "INSTITUTIONAL_TRIGGER"
    const trimmedThreshold = threshold.trim()
    const parsedNum = trimmedThreshold === "" ? Number.NaN : Number(trimmedThreshold)
    const effectiveDirection = isDirectionless ? "change" : direction
    const effectiveThreshold = isDirectionless
      ? null
      : Number.isFinite(parsedNum)
        ? parsedNum
        : null

    const parsedWindow = Number(windowObs.trim())
    const configJson =
      ruleType === "SERIES_THRESHOLD" && Number.isFinite(parsedWindow) && parsedWindow > 0
        ? direction === "pct_change_gt"
          ? { lookback: Math.round(parsedWindow) }
          : direction === "z_gt" || direction === "z_lt"
            ? { window: Math.round(parsedWindow) }
            : null
        : null

    const needsSymbol =
      ruleType === "ASSET_SCORE_CROSS" ||
      ruleType === "RISK_GATE_FLIP" ||
      ruleType === "SERIES_THRESHOLD" ||
      ruleType === "INSTITUTIONAL_TRIGGER"

    const cleanName =
      ruleName.trim() ||
      (isDirectionless
        ? `${needsSymbol ? `${symbol} ` : ""}${ruleType}`
        : `${needsSymbol ? symbol : ruleType} ${effectiveDirection}${effectiveThreshold !== null ? ` ${effectiveThreshold}` : ""}`)

    createRuleMutation.mutate({
      name: cleanName,
      ruleType,
      symbol: needsSymbol ? symbol : null,
      direction: effectiveDirection,
      threshold: effectiveThreshold,
      channel,
      configJson
    })
  }

  const handleCreatePreset = (preset: Omit<CreateWatchAlertRulePayload, "channel">) => {
    createRuleMutation.mutate({
      ...preset,
      channel
    })
  }

  return {
    ruleName,
    setRuleName,
    ruleType,
    setRuleType,
    symbol,
    setSymbol,
    direction,
    setDirection,
    threshold,
    setThreshold,
    windowObs,
    setWindowObs,
    channel,
    setChannel,
    statusMsg,
    isCreating: createRuleMutation.isPending,
    handleCreateRule,
    handleCreatePreset,
    handleDeleteRule: (id: string) => deleteRuleMutation.mutate(id)
  }
}
