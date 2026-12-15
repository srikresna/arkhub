import { describe, expect, test } from "bun:test"
import { app } from "../index"

describe("GET /api/watch/intraday/desk-context", () => {
  test("returns 401 when unauthenticated", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/watch/intraday/desk-context")
    )
    expect(res.status).toBe(401)
    const body = (await res.json()) as { code?: string }
    expect(body.code).toBe("UnauthorizedError")
  })

  test("preview mirror returns the null stub payload", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/watch/preview/desk-context")
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ asOfUtc: null, context: null })
  })
})

describe("GET /api/watch/intraday/desk-ledger", () => {
  test("returns 401 when unauthenticated", async () => {
    const res = await app.handle(new Request("http://localhost/api/watch/intraday/desk-ledger"))
    expect(res.status).toBe(401)
    const body = (await res.json()) as { code?: string }
    expect(body.code).toBe("UnauthorizedError")
  })
})
