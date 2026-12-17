import type { PageId } from "./navigation"
import {
  CORE_PAGE_STORIES,
  type PageStoryEntry,
  type PageStoryNextStep,
  type ProTrackId
} from "./pageStoryGuideCore"
import { PRO_PAGE_STORIES } from "./pageStoryGuidePro"

export type { PageStoryEntry, PageStoryNextStep, ProTrackId }

export const PAGE_STORY_GUIDE: Readonly<Record<PageId, PageStoryEntry>> = {
  ...CORE_PAGE_STORIES,
  ...PRO_PAGE_STORIES
}

export function getPageStoryGuide(pageId: PageId): PageStoryEntry {
  return PAGE_STORY_GUIDE[pageId] ?? PAGE_STORY_GUIDE.overview
}
