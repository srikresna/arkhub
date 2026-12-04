import { WATCH_GLOSSARY_MACRO, type WatchGlossaryEntry } from "./watchGlossaryMacro"
import { WATCH_GLOSSARY_FLOW } from "./watchGlossaryFlow"
import { WATCH_GLOSSARY_QUANT } from "./watchGlossaryQuant"

export { WATCH_GLOSSARY_MACRO, type WatchGlossaryEntry, type WatchGlossaryStage } from "./watchGlossaryMacro"
export { WATCH_GLOSSARY_FLOW } from "./watchGlossaryFlow"
export { WATCH_GLOSSARY_QUANT } from "./watchGlossaryQuant"

export const WATCH_GLOSSARY: Readonly<Record<string, WatchGlossaryEntry>> = {
  ...WATCH_GLOSSARY_MACRO,
  ...WATCH_GLOSSARY_FLOW,
  ...WATCH_GLOSSARY_QUANT
}

export function getWatchGlossaryList(): readonly WatchGlossaryEntry[] {
  return Object.values(WATCH_GLOSSARY)
}
