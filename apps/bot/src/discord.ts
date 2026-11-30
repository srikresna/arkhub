import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  type ChatInputCommandInteraction
} from "discord.js"
import { Context, Effect, Layer, Option, Redacted, Schedule } from "effect"
import { asc, eq } from "drizzle-orm"
import {
  DbService,
  liveSessions,
  roles,
  tradeJournals,
  userRoles,
  users,
  type PharkDatabase
} from "@phark/db"
import {
  DiscordSyncError,
  computeJournalAnalytics,
  type AssetClass,
  type TradeDirection
} from "@phark/shared"
import { BotConfigService } from "./config"

const retryPolicy = Schedule.exponential("500 millis").pipe(Schedule.compose(Schedule.recurs(3)))

const slashDefinitions = [
  new SlashCommandBuilder()
    .setName("status")
    .setDescription("Check your ΦARK role tier and trading journal performance"),
  new SlashCommandBuilder()
    .setName("schedule")
    .setDescription("View upcoming ΦARK live trading sessions for your role"),
  new SlashCommandBuilder()
    .setName("log")
    .setDescription("Quick-log a trade directly to your ΦARK journal")
    .addStringOption((opt) =>
      opt.setName("symbol").setDescription("Futures ticker, e.g. NQ1!, XAUUSD, BTCUSDT.P").setRequired(true)
    )
    .addStringOption((opt) =>
      opt
        .setName("side")
        .setDescription("Direction")
        .setRequired(true)
        .addChoices({ name: "Long", value: "long" }, { name: "Short", value: "short" })
    )
    .addStringOption((opt) =>
      opt
        .setName("asset")
        .setDescription("Futures asset class")
        .addChoices(
          { name: "Forex Futures", value: "forex" },
          { name: "Commodities Futures", value: "commodities" },
          { name: "Indices Futures", value: "indices" },
          { name: "Crypto Futures", value: "crypto" }
        )
    )
    .addNumberOption((opt) => opt.setName("rr").setDescription("R-Multiple result, e.g. 2.5 or -1"))
    .addNumberOption((opt) => opt.setName("pnl").setDescription("Net P&L"))
]

async function handleSlashCommand(db: PharkDatabase, interaction: ChatInputCommandInteraction) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.discordUserId, interaction.user.id))

  if (!user) {
    await interaction.reply({
      content:
        "Akun Discord kamu belum terhubung ke ΦARK. Login dulu lewat portal web menggunakan Discord.",
      ephemeral: true
    })
    return
  }

  const assigned = await db
    .select({ role: roles })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, user.id))

  const roleList = assigned.map((a) => a.role)
  const roleIds = roleList.map((r) => r.id)
  const isAdmin = roleList.some((r) => r.isAdmin)

  if (interaction.commandName === "status") {
    const trades = await db.select().from(tradeJournals).where(eq(tradeJournals.userId, user.id))
    const stats = computeJournalAnalytics(
      trades.map((t) => ({
        id: t.id,
        assetClass: t.assetClass,
        symbol: t.symbol,
        direction: t.direction,
        entryPrice: t.entryPrice,
        stopLoss: t.stopLoss,
        exitPrice: t.exitPrice,
        riskAmount: t.riskAmount,
        netPnl: t.netPnl,
        rMultiple: t.rMultiple,
        openedAt: t.openedAt.toISOString(),
        closedAt: t.closedAt ? t.closedAt.toISOString() : null
      }))
    )

    const roleNames = roleList.map((r) => r.name).join(", ") || "Free"
    await interaction.reply({
      content: [
        `**ΦARK Member Status**`,
        `Member: ${user.name}`,
        `Roles: ${roleNames}`,
        `Telegram: ${user.telegramUserId ? `@${user.telegramUsername ?? user.telegramUserId}` : "Not linked"}`,
        `Journal: ${stats.totalTrades} trades | Winrate ${stats.winrate}% | Total ${stats.totalR >= 0 ? "+" : ""}${stats.totalR}R`
      ].join("\n"),
      ephemeral: true
    })
    return
  }

  if (interaction.commandName === "schedule") {
    const upcoming = await db
      .select()
      .from(liveSessions)
      .orderBy(asc(liveSessions.startsAt))

    const now = Date.now()
    const visible = upcoming
      .filter((s) => s.endsAt.getTime() >= now)
      .filter(
        (s) =>
          isAdmin ||
          s.allowedRoleIds.length === 0 ||
          s.allowedRoleIds.some((rid) => roleIds.includes(rid))
      )
      .slice(0, 5)

    if (visible.length === 0) {
      await interaction.reply({
        content: "Tidak ada sesi live mendatang untuk role kamu saat ini.",
        ephemeral: true
      })
      return
    }

    const lines = visible.map(
      (s) =>
        `• **${s.title}** (${s.mentorName}) | ${s.startsAt.toISOString().replace("T", " ").slice(0, 16)} UTC\n  Join: ${s.joinUrl}`
    )
    await interaction.reply({
      content: `**ΦARK Upcoming Live Sessions**\n${lines.join("\n")}`,
      ephemeral: true
    })
    return
  }

  if (interaction.commandName === "log") {
    const symbol = interaction.options.getString("symbol", true).toUpperCase().trim()
    const side = interaction.options.getString("side", true) as TradeDirection
    const asset = (interaction.options.getString("asset") ?? "indices") as AssetClass
    const rr = interaction.options.getNumber("rr")
    const pnl = interaction.options.getNumber("pnl")

    const id = crypto.randomUUID()
    const now = new Date()

    await db.insert(tradeJournals).values({
      id,
      userId: user.id,
      assetClass: asset,
      symbol,
      direction: side,
      entryPrice: 0,
      rMultiple: rr ?? null,
      netPnl: pnl ?? null,
      currency: "USD",
      openedAt: now,
      closedAt: rr !== null || pnl !== null ? now : null,
      metadata: { market: "futures" },
      reviewStatus: "private"
    })

    await interaction.reply({
      content: `Trade **${symbol} ${side.toUpperCase()}** (${rr !== null ? `${rr > 0 ? "+" : ""}${rr}R` : "Draft"}) tersimpan ke ΦARK Journal. Buka web untuk melengkapi setup & chart HTF/MTF/LTF.`,
      ephemeral: true
    })
  }
}

export class DiscordBotService extends Context.Tag("@phark/DiscordBotService")<
  DiscordBotService,
  {
    readonly syncMemberRoles: (
      userId: string,
      discordUserId: string,
      addRoleIds: string[],
      removeRoleIds: string[]
    ) => Effect.Effect<void, DiscordSyncError>
    readonly postChannelMessage: (
      channelId: string,
      content: string
    ) => Effect.Effect<void, DiscordSyncError>
    readonly sendDm: (
      userId: string,
      discordUserId: string,
      content: string
    ) => Effect.Effect<void, DiscordSyncError>
  }
>() {}

export const DiscordBotServiceLive = Layer.scoped(
  DiscordBotService,
  Effect.gen(function* () {
    const dbService = yield* DbService
    const config = yield* BotConfigService
    const guildId = Option.getOrUndefined(config.discordGuildId)
    const clientId = Option.getOrUndefined(config.discordClientId)

    let activeClient: Client | null = null

    if (Option.isNone(config.discordBotToken)) {
      yield* Effect.logInfo("DiscordBotService skipped (DISCORD_BOT_TOKEN not set)")
    } else {
      const token = Redacted.value(config.discordBotToken.value)
      const client = new Client({
        intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
      })

      client.on("interactionCreate", (interaction) => {
        if (!interaction.isChatInputCommand()) return
        void Effect.runPromise(
          Effect.tryPromise({
            try: () => handleSlashCommand(dbService.db, interaction),
            catch: (cause) => cause
          }).pipe(
            Effect.withSpan(`discord.slash.${interaction.commandName}`),
            Effect.catchAll((err) => Effect.logError("Discord slash error", { error: String(err) }))
          )
        )
      })

      yield* Effect.tryPromise({
        try: () => client.login(token),
        catch: (cause) =>
          new DiscordSyncError({
            message: cause instanceof Error ? cause.message : "Discord login failed",
            userId: "system",
            retryable: false,
            cause
          })
      }).pipe(
        Effect.tap(() => Effect.logInfo(`DiscordBotService online as ${client.user?.tag ?? "bot"}`)),
        Effect.catchAll((err) =>
          Effect.logError("DiscordBotService failed to start", { message: err.message })
        )
      )

      if (client.isReady() || client.user) {
        activeClient = client
        if (clientId && guildId) {
          yield* Effect.tryPromise({
            try: () => {
              const rest = new REST({ version: "10" }).setToken(token)
              return rest.put(Routes.applicationGuildCommands(clientId, guildId), {
                body: slashDefinitions.map((c) => c.toJSON())
              })
            },
            catch: (cause) => cause
          }).pipe(
            Effect.catchAll((err) =>
              Effect.logWarning("Failed to register Discord slash commands", { error: String(err) })
            )
          )
        }
      }

      yield* Effect.addFinalizer(() =>
        Effect.gen(function* () {
          yield* Effect.logInfo("DiscordBotService shutting down")
          yield* Effect.sync(() => {
            client.destroy()
          }).pipe(Effect.ignore)
        })
      )
    }

    return {
      syncMemberRoles: (userId, discordUserId, addRoleIds, removeRoleIds) =>
        Effect.tryPromise({
          try: async () => {
            if (!activeClient || !guildId) {
              throw new Error("Discord bot or DISCORD_GUILD_ID not active")
            }
            const guild = await activeClient.guilds.fetch(guildId)
            const member = await guild.members.fetch(discordUserId)
            for (const roleId of addRoleIds) {
              if (!member.roles.cache.has(roleId)) {
                await member.roles.add(roleId)
              }
            }
            for (const roleId of removeRoleIds) {
              if (member.roles.cache.has(roleId)) {
                await member.roles.remove(roleId)
              }
            }
          },
          catch: (cause) =>
            new DiscordSyncError({
              message: cause instanceof Error ? cause.message : "Discord role sync failed",
              userId,
              retryable: true,
              cause
            })
        }).pipe(Effect.retry(retryPolicy), Effect.withSpan("discord.syncMemberRoles")),
      postChannelMessage: (channelId, content) =>
        Effect.tryPromise({
          try: async () => {
            if (!activeClient) throw new Error("Discord bot offline")
            const channel = await activeClient.channels.fetch(channelId)
            if (!channel || !channel.isTextBased() || !("send" in channel)) {
              throw new Error(`Discord channel ${channelId} is not sendable`)
            }
            await channel.send(content)
          },
          catch: (cause) =>
            new DiscordSyncError({
              message: cause instanceof Error ? cause.message : "Discord broadcast failed",
              userId: "broadcast",
              retryable: true,
              cause
            })
        }).pipe(Effect.retry(retryPolicy), Effect.withSpan("discord.postChannelMessage")),
      sendDm: (userId, discordUserId, content) =>
        Effect.tryPromise({
          try: async () => {
            if (!activeClient) throw new Error("Discord bot offline")
            const user = await activeClient.users.fetch(discordUserId)
            await user.send(content)
          },
          catch: (cause) =>
            new DiscordSyncError({
              message: cause instanceof Error ? cause.message : "Discord DM failed",
              userId,
              retryable: true,
              cause
            })
        }).pipe(Effect.retry(retryPolicy), Effect.withSpan("discord.sendDm"))
    }
  })
)
