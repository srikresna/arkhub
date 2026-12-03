function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function visitTree(node) {
  if (!node || typeof node !== "object") {
    return
  }
  if (Array.isArray(node.children)) {
    for (let i = 0; i < node.children.length; i += 1) {
      const child = node.children[i]
      if (child && child.type === "code" && child.lang === "mermaid") {
        const raw = typeof child.value === "string" ? child.value.trim() : ""
        const escaped = escapeHtml(raw)
        node.children[i] = {
          type: "html",
          value: `<div class="ark-mermaid" data-mermaid="${escaped}"><pre class="mermaid">${escaped}</pre></div>`,
        }
      } else {
        visitTree(child)
      }
    }
  }
}

export function remarkMermaid() {
  return (tree) => {
    visitTree(tree)
  }
}
