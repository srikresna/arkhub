import type { WatchDomainRawRow } from "@/lib/api"

export interface DomainSectionProps {
  readonly summary: Record<string, unknown> | null
  readonly rawRows: readonly WatchDomainRawRow[]
  readonly activeEntity: string
  readonly asOfUtc: string | null | undefined
  readonly isId: boolean
}
