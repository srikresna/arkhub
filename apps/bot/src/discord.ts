import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Client,
  DiscordAPIError,
  EmbedBuilder,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  type ChatInputCommandInteraction
} from "discord.js"
import { Context, Duration, Effect, Layer, Option, Redacted, Schedule } from "effect"
import { asc, eq, gte } from "drizzle-orm"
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
import { formatQuestNumberTag } from "./telegram/commands"
import { loadActiveDailyQuest } from "./telegram/services"

const retryPolicy = Schedule.exponential("500 millis").pipe(Schedule.compose(Schedule.recurs(3)))
const DISCORD_OP_TIMEOUT = Duration.seconds(15)
const DISCORD_LOGIN_TIMEOUT = Duration.seconds(20)
const DISCORD_MAX_MESSAGE_LEN = 2000

const NON_RETRYABLE_DISCORD_CODES = new Set<number>([
  10003,
  10004,
  10007,
  10011,
  10013,
  50001,
  50006,
  50007,
  50013,
  50035
])

function getDiscordErrorCode(cause: unknown): number | null {
  if (cause instanceof DiscordAPIError) {
    const numeric = Number(cause.code)
    return Number.isFinite(numeric) ? numeric : null
  }
  if (cause && typeof cause === "object" && "code" in cause) {
    const numeric = Number((cause as { code?: unknown }).code)
    return Number.isFinite(numeric) ? numeric : null
  }
  return null
}

function isRetryableDiscordError(cause: unknown): boolean {
  const code = getDiscordErrorCode(cause)
  if (code !== null && NON_RETRYABLE_DISCORD_CODES.has(code)) {
    return false
  }
  if (cause instanceof DiscordAPIError) {
    if (cause.status === 429) return true
    if (cause.status >= 400 && cause.status < 500) return false
    return true
  }
  if (cause && typeof cause === "object" && "status" in cause) {
    const status = Number((cause as { status?: unknown }).status)
    if (status === 429) return true
    if (status >= 400 && status < 500) return false
  }
  return true
}

function truncateDiscordContent(content: string): string {
  if (content.length <= DISCORD_MAX_MESSAGE_LEN) return content
  return `${content.slice(0, DISCORD_MAX_MESSAGE_LEN - 3)}...`
}

export interface DiscordQuestAnnouncementInput {
  readonly questNumber: number | null
  readonly slug: string
  readonly title: string
  readonly difficulty?: string | null
  readonly sessionLabel?: string | null
  readonly webUrl: string
}

export function buildDiscordQuestMessage(quest: DiscordQuestAnnouncementInput): {
  readonly embeds: [EmbedBuilder]
  readonly components: [ActionRowBuilder<ButtonBuilder>]
} {
  const baseUrl = quest.webUrl.trim().replace(/\/+$/, "")
  const encodedSlug = encodeURIComponent(quest.slug.trim())
  const publicUrl = `${baseUrl}/q/${encodedSlug}`
  const ogImageUrl = `${baseUrl}/api/og/quest/${encodedSlug}.png`
  const numberTag = formatQuestNumberTag(quest.questNumber)
  const embedTitle = numberTag
    ? `ΦARK Daily Chart Quest · ${numberTag} — ${quest.title}`
    : `ΦARK Daily Chart Quest — ${quest.title}`

  const embed = new EmbedBuilder()
    .setColor(0xc8a45c)
    .setTitle(embedTitle.slice(0, 256))
    .setURL(publicUrl)
    .setDescription(
      "Blind HTF · MTF · LTF scenario. Read structure, define risk, and calibrate conviction before unmasking."
    )
    .setImage(ogImageUrl)
    .setFooter({ text: "Zero spoilers · ΦARK Blind Chart Quest" })

  const fields: Array<{ name: string; value: string; inline: boolean }> = []
  if (quest.difficulty?.trim()) {
    fields.push({ name: "Difficulty", value: quest.difficulty.trim().toUpperCase(), inline: true })
  }
  if (quest.sessionLabel?.trim()) {
    fields.push({ name: "Session", value: quest.sessionLabel.trim(), inline: true })
  }
  if (fields.length > 0) {
    embed.addFields(fields)
  }

  const playButton = new ButtonBuilder()
    .setStyle(ButtonStyle.Link)
    .setLabel("Play Daily Quest")
    .setURL(publicUrl)

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(playButton)

  return {
    embeds: [embed],
    components: [row]
  }
}

export async function sendDailyQuestAnnouncement(
  client: Client,
  channelId: string,
  quest: DiscordQuestAnnouncementInput
): Promise<void> {
  const channel =
    client.channels.cache.get(channelId) ?? (await client.channels.fetch(channelId))
  if (!channel || !channel.isTextBased() || !("send" in channel)) {
    const err = new Error(`Discord channel ${channelId} is not sendable`)
    ;(err as { status?: number }).status = 400
    throw err
  }
  const message = buildDiscordQuestMessage(quest)
  await channel.send(message)
}

const slashDefinitions = [
  new SlashCommandBuilder()
    .setName("quest")
    .setDescription("Play today's ΦARK Blind Daily Chart Quest"),
  new SlashCommandBuilder()
    .setName("status")
    .setDescription("Check your ΦARK role tier and desk performance"),
  new SlashCommandBuilder()
    .setName("schedule")
    .setDescription("View upcoming ΦARK live sessions for your role"),
  new SlashCommandBuilder()
    .setName("log")
    .setDescription("Quick-log an execution to your ΦARK journal")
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

async function handleSlashCommand(
  db: PharkDatabase,
  interaction: ChatInputCommandInteraction,
  webUrl: string
) {
  await interaction.deferReply({ ephemeral: true })

  if (interaction.commandName === "quest") {
    const activeQuest = await loadActiveDailyQuest(db)
    if (!activeQuest) {
      await interaction.editReply({
        content: "Belum ada Daily Chart Quest aktif saat ini."
      })
      return
    }
    const payload = buildDiscordQuestMessage({
      questNumber: activeQuest.questNumber,
      slug: activeQuest.slug,
      title: activeQuest.title,
      difficulty: activeQuest.difficulty,
      sessionLabel: activeQuest.sessionLabel,
      webUrl
    })
    await interaction.editReply(payload)
    return
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.discordUserId, interaction.user.id))
    .limit(1)

  if (!user) {
    await interaction.editReply({
      content:
        "Akun Discord kamu belum terhubung ke ΦARK. Hubungkan lewat ΦARK Desk terlebih dahulu."
    })
    return
  }

  if (interaction.commandName === "log") {
    const symbol = interaction.options
      .getString("symbol", true)
      .trim()
      .toUpperCase()
      .replaceAll("/", "")
      .replace(/\s+/g, "")
      .slice(0, 32)
    if (!symbol) {
      await interaction.editReply({ content: "Symbol tidak valid. Contoh: `NQ1!`, `XAUUSD`." })
      return
    }
    const side = interaction.options.getString("side", true) as TradeDirection
    const asset = (interaction.options.getString("asset") ?? "indices") as AssetClass
    const rr = interaction.options.getNumber("rr")
    const pnl = interaction.options.getNumber("pnl")

    if ((rr !== null && !Number.isFinite(rr)) || (pnl !== null && !Number.isFinite(pnl))) {
      await interaction.editReply({ content: "Nilai RR atau PnL harus berupa angka yang valid." })
      return
    }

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

    await interaction.editReply({
      content: `Eksekusi **${symbol} ${side.toUpperCase()}** (${rr !== null ? `${rr > 0 ? "+" : ""}${rr}R` : "Draft"}) tercatat di ΦARK. Lengkapi chart HTF/MTF/LTF di ΦARK Desk.`
    })
    return
  }

  if (interaction.commandName === "status") {
    const [assigned, trades] = await Promise.all([
      db
        .select({ name: roles.name })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(eq(userRoles.userId, user.id)),
      db
        .select({
          id: tradeJournals.id,
          assetClass: tradeJournals.assetClass,
          symbol: tradeJournals.symbol,
          direction: tradeJournals.direction,
          entryPrice: tradeJournals.entryPrice,
          stopLoss: tradeJournals.stopLoss,
          exitPrice: tradeJournals.exitPrice,
          riskAmount: tradeJournals.riskAmount,
          netPnl: tradeJournals.netPnl,
          rMultiple: tradeJournals.rMultiple,
          openedAt: tradeJournals.openedAt,
          closedAt: tradeJournals.closedAt
        })
        .from(tradeJournals)
        .where(eq(tradeJournals.userId, user.id))
    ])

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

    const roleNames = assigned.map((r) => r.name).join(", ") || "Free"
    await interaction.editReply({
      content: truncateDiscordContent(
        [
          `**ΦARK Desk Status**`,
          `Member: ${user.name}`,
          `Roles: ${roleNames}`,
          `Telegram: ${user.telegramUserId ? `@${user.telegramUsername ?? user.telegramUserId}` : "Not linked"}`,
          `Journal: ${stats.totalTrades} trades · Winrate ${stats.winrate}% · Total ${stats.totalR >= 0 ? "+" : ""}${stats.totalR}R`
        ].join("\n")
      )
    })
    return
  }

  if (interaction.commandName === "schedule") {
    const now = new Date()
    const [assigned, upcoming] = await Promise.all([
      db
        .select({ id: roles.id, isAdmin: roles.isAdmin })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(eq(userRoles.userId, user.id)),
      db
        .select({
          title: liveSessions.title,
          mentorName: liveSessions.mentorName,
          startsAt: liveSessions.startsAt,
          joinUrl: liveSessions.joinUrl,
          allowedRoleIds: liveSessions.allowedRoleIds
        })
        .from(liveSessions)
        .where(gte(liveSessions.endsAt, now))
        .orderBy(asc(liveSessions.startsAt))
    ])

    const roleIdSet = new Set(assigned.map((r) => r.id))
    const isAdmin = assigned.some((r) => r.isAdmin)

    const visible = upcoming
      .filter(
        (s) =>
          isAdmin ||
          s.allowedRoleIds.length === 0 ||
          s.allowedRoleIds.some((rid) => roleIdSet.has(rid))
      )
      .slice(0, 5)

    if (visible.length === 0) {
      await interaction.editReply({
        content: "Tidak ada sesi live mendatang untuk role kamu saat ini."
      })
      return
    }

    const lines = visible.map(
      (s) =>
        `• **${s.title}** (${s.mentorName}) · ${s.startsAt.toISOString().replace("T", " ").slice(0, 16)} UTC\n  Join: ${s.joinUrl}`
    )
    await interaction.editReply({
      content: truncateDiscordContent(`**ΦARK Upcoming Live Sessions**\n${lines.join("\n")}`)
    })
    return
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
    readonly sendDailyQuestAnnouncement: (
      channelId: string,
      quest: DiscordQuestAnnouncementInput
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

      client.on("error", (err) => {
        console.error("Discord client error:", err)
      })

      client.on("interactionCreate", (interaction) => {
        if (!interaction.isChatInputCommand()) return
        void Effect.runPromise(
          Effect.tryPromise({
            try: () => handleSlashCommand(dbService.db, interaction, config.webUrl),
            catch: (cause) => cause
          }).pipe(
            Effect.withSpan(`discord.slash.${interaction.commandName}`),
            Effect.catchAll((err) =>
              Effect.logError("Discord slash error", { error: String(err) }).pipe(
                Effect.zipRight(
                  Effect.promise(async () => {
                    const msg = "Terjadi kesalahan saat memproses perintah. Coba lagi sebentar."
                    if (interaction.deferred || interaction.replied) {
                      await interaction.editReply({ content: msg }).catch(() => undefined)
                    } else {
                      await interaction.reply({ content: msg, ephemeral: true }).catch(() => undefined)
                    }
                  })
                )
              )
            )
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
        Effect.timeoutFail({
          duration: DISCORD_LOGIN_TIMEOUT,
          onTimeout: () =>
            new DiscordSyncError({
              message: "Discord login timed out",
              userId: "system",
              retryable: false
            })
        }),
        Effect.tap(() => Effect.logInfo(`DiscordBotService online as ${client.user?.tag ?? "bot"}`)),
        Effect.catchAll((err) =>
          Effect.sync(() => {
            client.destroy()
          }).pipe(
            Effect.ignore,
            Effect.zipRight(
              Effect.logError("DiscordBotService failed to start", { message: err.message })
            )
          )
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
            Effect.timeout(DISCORD_OP_TIMEOUT),
            Effect.catchAll((err) =>
              Effect.logWarning("Failed to register Discord slash commands", { error: String(err) })
            )
          )
        }
      }

      yield* Effect.addFinalizer(() =>
        Effect.gen(function* () {
          yield* Effect.logInfo("DiscordBotService shutting down")
          activeClient = null
          yield* Effect.sync(() => {
            client.destroy()
          }).pipe(Effect.ignore)
        })
      )
    }

    return {
      syncMemberRoles: (userId, discordUserId, addRoleIds, removeRoleIds) => {
        if (!activeClient || !guildId) {
          return Effect.fail(
            new DiscordSyncError({
              message: "Discord bot or DISCORD_GUILD_ID not active",
              userId,
              retryable: false
            })
          )
        }
        const client = activeClient
        const targetGuildId = guildId
        return Effect.tryPromise({
          try: async () => {
            const guild =
              client.guilds.cache.get(targetGuildId) ?? (await client.guilds.fetch(targetGuildId))
            const member = await guild.members.fetch(discordUserId)
            const addSet = new Set(addRoleIds)
            const toAdd = Array.from(addSet).filter((id) => !member.roles.cache.has(id))
            const toRemove = Array.from(new Set(removeRoleIds)).filter(
              (id) => !addSet.has(id) && member.roles.cache.has(id)
            )
            if (toAdd.length > 0) {
              await member.roles.add(toAdd)
            }
            if (toRemove.length > 0) {
              await member.roles.remove(toRemove)
            }
          },
          catch: (cause) =>
            new DiscordSyncError({
              message: cause instanceof Error ? cause.message : "Discord role sync failed",
              userId,
              retryable: isRetryableDiscordError(cause),
              cause
            })
        }).pipe(
          Effect.timeoutFail({
            duration: DISCORD_OP_TIMEOUT,
            onTimeout: () =>
              new DiscordSyncError({
                message: "Discord role sync timed out",
                userId,
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("discord.syncMemberRoles")
        )
      },
      postChannelMessage: (channelId, content) => {
        if (!activeClient) {
          return Effect.fail(
            new DiscordSyncError({
              message: "Discord bot offline",
              userId: "broadcast",
              retryable: false
            })
          )
        }
        const client = activeClient
        const safeContent = truncateDiscordContent(content)
        return Effect.tryPromise({
          try: async () => {
            const channel =
              client.channels.cache.get(channelId) ?? (await client.channels.fetch(channelId))
            if (!channel || !channel.isTextBased() || !("send" in channel)) {
              const err = new Error(`Discord channel ${channelId} is not sendable`)
              ;(err as { status?: number }).status = 400
              throw err
            }
            await channel.send(safeContent)
          },
          catch: (cause) =>
            new DiscordSyncError({
              message: cause instanceof Error ? cause.message : "Discord broadcast failed",
              userId: "broadcast",
              retryable: isRetryableDiscordError(cause),
              cause
            })
        }).pipe(
          Effect.timeoutFail({
            duration: DISCORD_OP_TIMEOUT,
            onTimeout: () =>
              new DiscordSyncError({
                message: "Discord channel message timed out",
                userId: "broadcast",
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("discord.postChannelMessage")
        )
      },
      sendDailyQuestAnnouncement: (channelId, quest) => {
        if (!activeClient) {
          return Effect.fail(
            new DiscordSyncError({
              message: "Discord bot offline",
              userId: "broadcast",
              retryable: false
            })
          )
        }
        const client = activeClient
        return Effect.tryPromise({
          try: () => sendDailyQuestAnnouncement(client, channelId, quest),
          catch: (cause) =>
            new DiscordSyncError({
              message:
                cause instanceof Error ? cause.message : "Discord daily quest broadcast failed",
              userId: "broadcast",
              retryable: isRetryableDiscordError(cause),
              cause
            })
        }).pipe(
          Effect.timeoutFail({
            duration: DISCORD_OP_TIMEOUT,
            onTimeout: () =>
              new DiscordSyncError({
                message: "Discord daily quest broadcast timed out",
                userId: "broadcast",
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("discord.sendDailyQuestAnnouncement")
        )
      },
      sendDm: (userId, discordUserId, content) => {
        if (!activeClient) {
          return Effect.fail(
            new DiscordSyncError({
              message: "Discord bot offline",
              userId,
              retryable: false
            })
          )
        }
        const client = activeClient
        const safeContent = truncateDiscordContent(content)
        return Effect.tryPromise({
          try: async () => {
            const user =
              client.users.cache.get(discordUserId) ?? (await client.users.fetch(discordUserId))
            await user.send(safeContent)
          },
          catch: (cause) => {
            const code = getDiscordErrorCode(cause)
            const isDmDisabled = code === 50007
            return new DiscordSyncError({
              message: isDmDisabled
                ? "Discord user disabled DMs (50007)"
                : cause instanceof Error
                  ? cause.message
                  : "Discord DM failed",
              userId,
              retryable: !isDmDisabled && isRetryableDiscordError(cause),
              cause
            })
          }
        }).pipe(
          Effect.timeoutFail({
            duration: DISCORD_OP_TIMEOUT,
            onTimeout: () =>
              new DiscordSyncError({
                message: "Discord DM timed out",
                userId,
                retryable: true
              })
          }),
          Effect.retry({ schedule: retryPolicy, while: (err) => err.retryable }),
          Effect.withSpan("discord.sendDm")
        )
      }
    }
  })
)
