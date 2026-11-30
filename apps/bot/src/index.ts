import { Effect, Fiber, Layer, ManagedRuntime } from "effect"
import { DbServiceLive, ensureCoreExtensionTables } from "@phark/db"
import { BotConfigServiceLive } from "./config"
import { DiscordBotServiceLive } from "./discord"
import { TelegramBotServiceLive } from "./telegram"
import { botSchedulerProgram } from "./telegram/scheduler"
import { botWorkerProgram } from "./worker"

const BaseLayer = Layer.mergeAll(BotConfigServiceLive, DbServiceLive)

const BotServicesLayer = Layer.mergeAll(
  DiscordBotServiceLive,
  TelegramBotServiceLive
).pipe(Layer.provide(BaseLayer))

const BotMainLayer = Layer.mergeAll(BaseLayer, BotServicesLayer)

async function main() {
  const runtime = ManagedRuntime.make(BotMainLayer)
  await runtime.runPromise(ensureCoreExtensionTables)
  await runtime.runPromise(
    Effect.logInfo("Starting ΦARK Bot Worker & Auto-Scheduler (Effect + discord.js + grammY)")
  )

  const workerFiber = runtime.runFork(botWorkerProgram)
  const schedulerFiber = runtime.runFork(botSchedulerProgram)

  let shuttingDown = false
  const handleShutdown = async (signal: string) => {
    if (shuttingDown) return
    shuttingDown = true
    await runtime
      .runPromise(Effect.logInfo(`Shutting down ΦARK Bot Worker (${signal})`))
      .catch(() => undefined)
    await runtime.runPromise(Fiber.interrupt(workerFiber)).catch(() => undefined)
    await runtime.runPromise(Fiber.interrupt(schedulerFiber)).catch(() => undefined)
    await runtime.dispose().catch(() => undefined)
    process.exit(0)
  }

  process.on("SIGINT", () => {
    void handleShutdown("SIGINT")
  })
  process.on("SIGTERM", () => {
    void handleShutdown("SIGTERM")
  })

  await runtime.runPromise(Fiber.joinAll([workerFiber, schedulerFiber]))
}

main().catch((err) => {
  console.error("Fatal bot worker error:", err)
  process.exit(1)
})
