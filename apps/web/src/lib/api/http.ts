export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code = "ApiError") {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {})
    }
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new ApiError(
      data.error ?? data.message ?? `Request failed (${res.status})`,
      res.status,
      data.code ?? "HttpError"
    )
  }
  return data as T
}
