const RESEND_EMAILS_ENDPOINT = "https://api.resend.com/emails"
const RESEND_TIMEOUT_MS = 8_000

export type OtpEmailPurpose = "sign-in" | "email-verification" | "forget-password" | "change-email"

function resolveSubject(type: OtpEmailPurpose): string {
  if (type === "email-verification") return "ARK HUB — Verify your email"
  if (type === "forget-password") return "ARK HUB — Security verification code"
  if (type === "change-email") return "ARK HUB — Confirm email change"
  return "ARK HUB — Your 6-digit sign-in code"
}

function resolveHeadline(type: OtpEmailPurpose): string {
  if (type === "email-verification") return "Verify your email address"
  if (type === "forget-password") return "Security verification code"
  if (type === "change-email") return "Confirm your new email"
  return "Sign in to ARK HUB"
}

function buildOtpEmailHtml(otp: string, type: OtpEmailPurpose): string {
  const headline = resolveHeadline(type)
  return [
    "<!doctype html>",
    '<html lang="en"><body style="margin:0;padding:24px;background:#0a0b0e;color:#e5e7eb;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;">',
    '<div style="max-width:460px;margin:0 auto;background:#111318;border:1px solid #242936;border-radius:12px;padding:28px;">',
    '<div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#9ca3af;margin-bottom:8px;">ARK HUB</div>',
    `<h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#f9fafb;">${headline}</h1>`,
    '<p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#cbd5e1;">Use the 6-digit one-time code below to continue. It expires in 5 minutes.</p>',
    `<div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:0.28em;text-align:center;padding:16px 12px;background:#090b10;border:1px solid #334155;border-radius:10px;color:#f8fafc;">${otp}</div>`,
    '<p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#64748b;">If you did not request this code, you can safely ignore this email.</p>',
    "</div></body></html>"
  ].join("")
}

function buildOtpEmailText(otp: string, type: OtpEmailPurpose): string {
  const headline = resolveHeadline(type)
  return `${headline}\n\nYour ARK HUB 6-digit verification code is: ${otp}\n\nThis code expires in 5 minutes. If you did not request it, ignore this email.`
}

export async function sendOtpEmail(input: {
  readonly apiKey: string
  readonly from: string
  readonly to: string
  readonly otp: string
  readonly type: OtpEmailPurpose
}): Promise<{ readonly ok: boolean; readonly status: number | null }> {
  try {
    const res = await fetch(RESEND_EMAILS_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: input.from,
        to: [input.to],
        subject: resolveSubject(input.type),
        html: buildOtpEmailHtml(input.otp, input.type),
        text: buildOtpEmailText(input.otp, input.type)
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS)
    })

    if (!res.ok) {
      console.error(
        JSON.stringify({
          level: "error",
          event: "resend_otp_delivery_failed",
          status: res.status,
          type: input.type
        })
      )
      return { ok: false, status: res.status }
    }

    return { ok: true, status: res.status }
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "resend_otp_delivery_error",
        type: input.type,
        error: err instanceof Error ? err.name : "UnknownError"
      })
    )
    return { ok: false, status: null }
  }
}
