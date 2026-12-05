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

const SHUTDOWN_TIMEOUT_MS = 10_000

async function main() {
  const runtime = ManagedRuntime.make(BotMainLayer)
  let workerFiber: Fiber.RuntimeFiber<unknown, unknown> | null = null
  let schedulerFiber: Fiber.RuntimeFiber<unknown, unknown> | null = null
  let shuttingDown = false
  let shutdownPromise: Promise<void> | null = null

  const handleShutdown = (signal: string, exitCode = 0) => {
    if (shutdownPromise) return shutdownPromise
    shuttingDown = true
    const forceTimer = setTimeout(() => {
      console.error(`Forced exit after ${SHUTDOWN_TIMEOUT_MS}ms shutdown timeout (${signal})`)
      process.exit(exitCode || 1)
    }, SHUTDOWN_TIMEOUT_MS)
    forceTimer.unref?.()

    shutdownPromise = (async () => {
      await runtime
        .runPromise(Effect.logInfo(`Shutting down ΦARK Bot Worker (${signal})`))
        .catch(() => undefined)
      const activeFibers = [workerFiber, schedulerFiber].filter(
        (f): f is Fiber.RuntimeFiber<unknown, unknown> => f !== null
      )
      if (activeFibers.length > 0) {
        await runtime.runPromise(Fiber.interruptAll(activeFibers)).catch(() => undefined)
      }
      await runtime.dispose().catch(() => undefined)
      clearTimeout(forceTimer)
      process.exit(exitCode)
    })()

    return shutdownPromise
  }

  process.once("SIGINT", () => {
    void handleShutdown("SIGINT", 0)
  })
  process.once("SIGTERM", () => {
    void handleShutdown("SIGTERM", 0)
  })
  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection in bot process:", reason)
  })
  process.once("uncaughtException", (err) => {
    console.error("Uncaught exception in bot process:", err)
    void handleShutdown("uncaughtException", 1)
  })

  try {
    await runtime.runPromise(ensureCoreExtensionTables)
    await runtime.runPromise(
      Effect.logInfo("Starting ΦARK Bot Worker & Auto-Scheduler (Effect + discord.js + grammY)")
    )

    if (shuttingDown) {
      await shutdownPromise
      return
    }

    const wf = runtime.runFork(botWorkerProgram)
    const sf = runtime.runFork(botSchedulerProgram)
    workerFiber = wf
    schedulerFiber = sf

    await runtime.runPromise(Fiber.joinAll([wf, sf]))
  } catch (err) {
    if (shuttingDown) {
      await shutdownPromise
      return
    }
    await runtime.dispose().catch(() => undefined)
    throw err
  }
}

main().catch((err) => {
  console.error("Fatal bot worker error:", err)
  process.exit(1)
})
