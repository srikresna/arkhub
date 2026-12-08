import { WATCH_GLOSSARY_MACRO, type WatchGlossaryEntry } from "./watchGlossaryMacro"
import { WATCH_GLOSSARY_FLOW } from "./watchGlossaryFlow"
import { WATCH_GLOSSARY_QUANT } from "./watchGlossaryQuant"
import { WATCH_GLOSSARY_QUANT_EXTRA } from "./watchGlossaryQuantExtra"
import { WATCH_GLOSSARY_I095 } from "./watchGlossaryI095"
import { WATCH_GLOSSARY_I098 } from "./watchGlossaryI098"
import { WATCH_GLOSSARY_I101 } from "./watchGlossaryI101"
import { WATCH_GLOSSARY_FX_G8 } from "./watchGlossaryFxG8"

export { WATCH_GLOSSARY_MACRO, type WatchGlossaryEntry, type WatchGlossaryStage } from "./watchGlossaryMacro"
export { WATCH_GLOSSARY_FLOW } from "./watchGlossaryFlow"
export { WATCH_GLOSSARY_QUANT } from "./watchGlossaryQuant"
export { WATCH_GLOSSARY_QUANT_EXTRA } from "./watchGlossaryQuantExtra"
export { WATCH_GLOSSARY_I095 } from "./watchGlossaryI095"
export { WATCH_GLOSSARY_I098 } from "./watchGlossaryI098"
export { WATCH_GLOSSARY_I101 } from "./watchGlossaryI101"
export { WATCH_GLOSSARY_FX_G8 } from "./watchGlossaryFxG8"

export const WATCH_GLOSSARY: Readonly<Record<string, WatchGlossaryEntry>> = {
  ...WATCH_GLOSSARY_MACRO,
  ...WATCH_GLOSSARY_FLOW,
  ...WATCH_GLOSSARY_QUANT,
  ...WATCH_GLOSSARY_QUANT_EXTRA,
  ...WATCH_GLOSSARY_I095,
  ...WATCH_GLOSSARY_I098,
  ...WATCH_GLOSSARY_I101,
  ...WATCH_GLOSSARY_FX_G8,
  shapley_r2: WATCH_GLOSSARY_QUANT.active_drivers_shapley
}

export function getWatchGlossaryList(): readonly WatchGlossaryEntry[] {
  const seen = new Set<string>()
  const out: WatchGlossaryEntry[] = []
  for (const entry of Object.values(WATCH_GLOSSARY)) {
    if (seen.has(entry.key)) continue
    seen.add(entry.key)
    out.push(entry)
  }
  return out
}
