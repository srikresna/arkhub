import type { ReactNode } from "react"

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index))
    }
    const raw = match[0]
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(
        <strong key={match.index} className="font-semibold text-[var(--ink-primary)]">
          {raw.slice(2, -2)}
        </strong>
      )
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(
        <code
          key={match.index}
          className="font-mono-num rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[0.85em] text-[var(--ink-primary)]"
        >
          {raw.slice(1, -1)}
        </code>
      )
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push(
        <em key={match.index} className="italic">
          {raw.slice(1, -1)}
        </em>
      )
    } else if (raw.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(raw)
      if (linkMatch) {
        tokens.push(
          <a
            key={match.index}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-[var(--ink-primary)] underline"
          >
            {linkMatch[1]}
          </a>
        )
      }
    }
    lastIndex = pattern.lastIndex
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex))
  }

  return tokens
}

export function MarkdownView({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n")
  const blocks: ReactNode[] = []
  let listItems: string[] = []
  let keyCounter = 0

  const flushList = () => {
    if (listItems.length === 0) return
    const items = listItems
    listItems = []
    blocks.push(
      <ul key={`ul-${keyCounter++}`} className="list-disc space-y-1.5 pl-5 text-sm leading-7 text-[var(--ink-secondary)]">
        {items.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ul>
    )
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()
    if (!line.trim()) {
      flushList()
      continue
    }

    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.slice(2))
      continue
    }

    flushList()

    if (line.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${keyCounter++}`}
          className="font-editorial pt-3 text-xl font-semibold text-[var(--ink-primary)]"
        >
          {renderInline(line.slice(4))}
        </h3>
      )
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${keyCounter++}`}
          className="font-editorial pt-4 text-2xl font-semibold text-[var(--ink-primary)]"
        >
          {renderInline(line.slice(3))}
        </h2>
      )
    } else if (line.startsWith("# ")) {
      blocks.push(
        <h2
          key={`h1-${keyCounter++}`}
          className="font-editorial pt-4 text-3xl font-semibold text-[var(--ink-primary)]"
        >
          {renderInline(line.slice(2))}
        </h2>
      )
    } else if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={`bq-${keyCounter++}`}
          className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-sm leading-7 text-[var(--ink-secondary)] italic"
        >
          {renderInline(line.slice(2))}
        </blockquote>
      )
    } else if (line === "---" || line === "***") {
      blocks.push(<hr key={`hr-${keyCounter++}`} className="border-[var(--border-subtle)]" />)
    } else {
      blocks.push(
        <p key={`p-${keyCounter++}`} className="max-w-[68ch] text-sm leading-7 text-[var(--ink-secondary)]">
          {renderInline(line)}
        </p>
      )
    }
  }

  flushList()

  return <div className="space-y-3">{blocks}</div>
}
