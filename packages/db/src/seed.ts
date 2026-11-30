import { eq } from "drizzle-orm"
import { createDbClient } from "./client"
import { roles } from "./schema"

async function seed() {
  const { db, client } = createDbClient()

  const baseRoles = [
    {
      id: "role_admin",
      slug: "admin",
      name: "Admin",
      description: "Full CRM, role mapping, content, and bot governance access.",
      priority: 100,
      badgeTone: "ink" as const,
      isDefault: false,
      isSystem: true,
      isMentor: true,
      isAdmin: true
    },
    {
      id: "role_mentor",
      slug: "mentor",
      name: "Mentor",
      description: "Reviews submitted member trading journals and hosts live sessions.",
      priority: 80,
      badgeTone: "phi" as const,
      isDefault: false,
      isSystem: true,
      isMentor: true,
      isAdmin: false
    },
    {
      id: "role_free",
      slug: "free",
      name: "Free",
      description: "Default tier for public sign-ups with private journaling and starter resources.",
      priority: 10,
      badgeTone: "neutral" as const,
      isDefault: true,
      isSystem: true,
      isMentor: false,
      isAdmin: false
    }
  ]

  for (const role of baseRoles) {
    const existing = await db.select().from(roles).where(eq(roles.slug, role.slug))
    if (existing.length === 0) {
      await db.insert(roles).values(role)
    }
  }

  console.log("Seeded base ΦARK system roles (Admin, Mentor, Free).")
  await client.end()
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
