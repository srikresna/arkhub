import { pgTable, text, boolean, timestamp, integer, index } from "drizzle-orm/pg-core"
import { users } from "./schema"

export const passkeys = pgTable(
  "passkeys",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull(),
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: boolean("backed_up").notNull(),
    transports: text("transports"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    aaguid: text("aaguid")
  },
  (table) => [
    index("passkeys_user_idx").on(table.userId),
    index("passkeys_credential_idx").on(table.credentialID)
  ]
)
