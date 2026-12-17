import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { TerminalProvider } from "@/context/TerminalContext"
import { ALL_NAV_ITEMS } from "@/lib/navigation"
import { getPageStoryGuide, PAGE_STORY_GUIDE } from "@/lib/pageStoryGuide"
import {
  computeTrackProgress,
  findProTrack,
  PRO_PLAYBOOK_TRACKS,
  TOTAL_PRO_PLAYBOOK_STEPS
} from "@/lib/proPlaybookData"
import { PageStoryRibbon } from "./PageStoryRibbon"
import { ProPlaybookTour } from "./ProPlaybookTour"

describe("Page Storytelling Registry & Pro Playbook Tour", () => {
  test("covers all 30 Terminal pages with complete bilingual reading order and valid next-step handoffs", () => {
    const validIds = new Set(ALL_NAV_ITEMS.map((item) => item.id))
    expect(ALL_NAV_ITEMS.length).toBe(30)

    for (const item of ALL_NAV_ITEMS) {
      const entry = PAGE_STORY_GUIDE[item.id]
      expect(entry).toBeDefined()
      expect(entry.pageId).toBe(item.id)
      expect(entry.roleId.length).toBeGreaterThan(20)
      expect(entry.roleEn.length).toBeGreaterThan(20)
      expect(entry.readOrderId).toHaveLength(3)
      expect(entry.readOrderEn).toHaveLength(3)
      expect(entry.nextSteps.length).toBeGreaterThanOrEqual(1)
      for (const ns of entry.nextSteps) {
        expect(validIds.has(ns.pageId)).toBe(true)
      }
      expect(findProTrack(entry.trackId).id).toBe(entry.trackId)
    }

    expect(getPageStoryGuide("quant_matrix").trackId).toBe("quant_lab")
    expect(getPageStoryGuide("desk_global_fx").trackId).toBe("specialist_desks")
  })

  test("defines 5 progressive Pro workflow tracks totaling 25 unique steps with valid page targets", () => {
    const validIds = new Set(ALL_NAV_ITEMS.map((item) => item.id))
    const seenStepIds = new Set<string>()
    expect(PRO_PLAYBOOK_TRACKS).toHaveLength(5)
    expect(TOTAL_PRO_PLAYBOOK_STEPS).toBe(25)

    for (const track of PRO_PLAYBOOK_TRACKS) {
      expect(track.steps.length).toBeGreaterThanOrEqual(4)
      for (const step of track.steps) {
        expect(seenStepIds.has(step.id)).toBe(false)
        seenStepIds.add(step.id)
        expect(validIds.has(step.pageId)).toBe(true)
        expect(step.whyHereId.length).toBeGreaterThan(15)
        expect(step.lookForId.length).toBeGreaterThan(15)
        expect(step.decisionRuleId.length).toBeGreaterThan(15)
      }
    }

    const track1 = PRO_PLAYBOOK_TRACKS[0]!
    const partial = computeTrackProgress(track1, new Set([track1.steps[0]!.id, track1.steps[1]!.id]))
    expect(partial.completed).toBe(2)
    expect(partial.pct).toBe(40)
    expect(partial.isDone).toBe(false)

    const full = computeTrackProgress(track1, new Set(track1.steps.map((s) => s.id)))
    expect(full.pct).toBe(100)
    expect(full.isDone).toBe(true)
  })

  test("renders PageStoryRibbon and ProPlaybookTour cleanly without runtime errors", () => {
    const qc = new QueryClient()
    const html = renderToStaticMarkup(
      <QueryClientProvider client={qc}>
        <TerminalProvider>
          <PageStoryRibbon />
          <ProPlaybookTour />
        </TerminalProvider>
      </QueryClientProvider>
    )
    expect(html).toContain("Panduan Halaman")
    expect(html).toContain("Langkah Lanjutan:")
    expect(html).not.toContain("<select")
  })

  test("hygiene: all storytelling & Pro Tour files obey <= 650 LOC, zero comments, zero one-sided borders", () => {
    const files = [
      resolve(import.meta.dir, "../lib/pageStoryGuide.ts"),
      resolve(import.meta.dir, "../lib/pageStoryGuideCore.ts"),
      resolve(import.meta.dir, "../lib/pageStoryGuidePro.ts"),
      resolve(import.meta.dir, "../lib/proPlaybookData.ts"),
      resolve(import.meta.dir, "PageStoryRibbon.tsx"),
      resolve(import.meta.dir, "ProPlaybookTour.tsx"),
      resolve(import.meta.dir, "TopCommandBar.tsx"),
      resolve(import.meta.dir, "AppSidebar.tsx"),
      resolve(import.meta.dir, "../App.tsx")
    ]
    for (const f of files) {
      const text = readFileSync(f, "utf8")
      expect(text.split(/\r?\n/).length).toBeLessThanOrEqual(650)
      expect(text).not.toMatch(/^\s*\/\//m)
      expect(text).not.toMatch(/\/\*/)
      expect(text).not.toMatch(/\bborder-[lr]-[24]\b/)
    }
  })
})
