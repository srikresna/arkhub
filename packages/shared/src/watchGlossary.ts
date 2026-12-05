import { WATCH_GLOSSARY_MACRO, type WatchGlossaryEntry } from "./watchGlossaryMacro"
import { WATCH_GLOSSARY_FLOW } from "./watchGlossaryFlow"
import { WATCH_GLOSSARY_QUANT } from "./watchGlossaryQuant"
import { WATCH_GLOSSARY_I095 } from "./watchGlossaryI095"
import { WATCH_GLOSSARY_I098 } from "./watchGlossaryI098"

export { WATCH_GLOSSARY_MACRO, type WatchGlossaryEntry, type WatchGlossaryStage } from "./watchGlossaryMacro"
export { WATCH_GLOSSARY_FLOW } from "./watchGlossaryFlow"
export { WATCH_GLOSSARY_QUANT } from "./watchGlossaryQuant"
export { WATCH_GLOSSARY_I095 } from "./watchGlossaryI095"
export { WATCH_GLOSSARY_I098 } from "./watchGlossaryI098"

export const WATCH_GLOSSARY: Readonly<Record<string, WatchGlossaryEntry>> = {
  ...WATCH_GLOSSARY_MACRO,
  ...WATCH_GLOSSARY_FLOW,
  ...WATCH_GLOSSARY_QUANT,
  ...WATCH_GLOSSARY_I095,
  ...WATCH_GLOSSARY_I098
}

export function getWatchGlossaryList(): readonly WatchGlossaryEntry[] {
  return Object.values(WATCH_GLOSSARY)
}
