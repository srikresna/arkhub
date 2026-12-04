import { useMemo, useState } from "react"

export interface GlossaryItem {
  key: string
  stage: "raw" | "local" | "main"
  domain: string
  titleId: string
  titleEn: string
  plainId: string
  plainEn: string
  formula?: string
}

interface GlossaryBrowserProps {
  items: GlossaryItem[]
  lang: "id" | "en"
}

const DOMAIN_LABELS: Record<string, { id: string; en: string }> = {
  all: { id: "Semua", en: "All" },
  macro: { id: "Makro", en: "Macro" },
  impact: { id: "Impact", en: "Impact" },
  cot: { id: "CFTC COT", en: "CFTC COT" },
  futures_flow: { id: "CME Futures & Opsi", en: "CME Futures & Options" },
  etf_flows: { id: "ETF & Fisik", en: "ETF & Physical" },
  finra: { id: "FINRA Dark Pool", en: "FINRA Dark Pool" },
  crypto_deriv: { id: "Derivatif Kripto", en: "Crypto Derivatives" },
  insider: { id: "SEC Insider", en: "SEC Insider" },
  intel: { id: "Intel & Berita", en: "Intel & News" },
  quant: { id: "Quant Workbench", en: "Quant Workbench" },
  audit: { id: "Audit Lineage", en: "Audit Lineage" },
}

const STAGE_LABELS: Record<string, { id: string; en: string }> = {
  main: { id: "Lapis Utama", en: "Main Layer" },
  local: { id: "Sinyal Lokal", en: "Local Signal" },
  raw: { id: "Data Mentah", en: "Raw Metric" },
}

export function GlossaryBrowser({ items, lang }: GlossaryBrowserProps) {
  const [query, setQuery] = useState("")
  const [domain, setDomain] = useState("all")

  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length }
    for (const item of items) {
      counts[item.domain] = (counts[item.domain] ?? 0) + 1
    }
    return counts
  }, [items])

  const domains = useMemo(() => {
    const keys = Object.keys(domainCounts).filter((k) => k !== "all")
    keys.sort((a, b) => (domainCounts[b] ?? 0) - (domainCounts[a] ?? 0))
    return ["all", ...keys]
  }, [domainCounts])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((item) => {
      if (domain !== "all" && item.domain !== domain) {
        return false
      }
      if (!q) {
        return true
      }
      const title = (lang === "en" ? item.titleEn : item.titleId).toLowerCase()
      const plain = (lang === "en" ? item.plainEn : item.plainId).toLowerCase()
      const formula = (item.formula ?? "").toLowerCase()
      return (
        item.key.toLowerCase().includes(q) ||
        title.includes(q) ||
        plain.includes(q) ||
        formula.includes(q) ||
        item.domain.toLowerCase().includes(q)
      )
    })
  }, [items, domain, query, lang])

  const baseHref = lang === "id" ? "/id/glossary/" : "/glossary/"

  return (
    <div className="not-content">
      <div className="ark-filter-row">
        <input
          type="search"
          className="ark-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            lang === "en"
              ? "Filter by term, key, formula, or domain..."
              : "Saring istilah, kunci, rumus, atau domain..."
          }
          aria-label={lang === "en" ? "Filter glossary terms" : "Saring istilah glosarium"}
        />
        <span className="ark-badge ark-badge-accent">
          {filtered.length} / {items.length}
        </span>
      </div>

      <div className="ark-filter-row">
        {domains.map((key) => {
          const labelObj = DOMAIN_LABELS[key]
          const label = labelObj ? labelObj[lang] : key
          return (
            <button
              key={key}
              type="button"
              className="ark-filter-btn"
              data-active={domain === key ? "true" : "false"}
              onClick={() => setDomain(key)}
            >
              {label} ({domainCounts[key] ?? 0})
            </button>
          )
        })}
      </div>

      <div className="ark-glossary-grid">
        {filtered.map((item) => {
          const title = lang === "en" ? item.titleEn : item.titleId
          const plain = lang === "en" ? item.plainEn : item.plainId
          const stageLabel = STAGE_LABELS[item.stage]?.[lang] ?? item.stage
          const domLabel = DOMAIN_LABELS[item.domain]?.[lang] ?? item.domain
          return (
            <a key={item.key} href={`${baseHref}${item.key}/`} className="ark-glossary-card">
              <div className="ark-glossary-meta">
                <span className="ark-badge ark-badge-accent">{item.key}</span>
                <span className="ark-badge">{domLabel}</span>
                <span className="ark-badge">{stageLabel}</span>
              </div>
              <div className="ark-glossary-card-title">{title}</div>
              <div className="ark-glossary-card-plain">{plain}</div>
            </a>
          )
        })}
      </div>
    </div>
  )
}
