import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

function resolveVendorChunk(id: string): string | undefined {
  const normalized = id.replace(/\\/g, "/")
  if (!normalized.includes("/node_modules/")) return undefined

  if (
    normalized.includes("/node_modules/react/") ||
    normalized.includes("/node_modules/react-dom/") ||
    normalized.includes("/node_modules/scheduler/")
  ) {
    return "vendor-react"
  }

  if (
    normalized.includes("/node_modules/react-router") ||
    normalized.includes("/node_modules/@remix-run/")
  ) {
    return "vendor-router"
  }

  if (normalized.includes("/node_modules/@tanstack/")) {
    return "vendor-query"
  }

  if (normalized.includes("/node_modules/zod/")) {
    return "vendor-zod"
  }

  if (
    normalized.includes("/node_modules/radix-ui/") ||
    normalized.includes("/node_modules/@radix-ui/") ||
    normalized.includes("/node_modules/@floating-ui/") ||
    normalized.includes("/node_modules/react-remove-scroll") ||
    normalized.includes("/node_modules/aria-hidden/") ||
    normalized.includes("/node_modules/use-sidecar/") ||
    normalized.includes("/node_modules/react-style-singleton/")
  ) {
    return "vendor-radix"
  }

  if (
    normalized.includes("/node_modules/recharts/") ||
    normalized.includes("/node_modules/recharts-scale/") ||
    normalized.includes("/node_modules/victory-vendor/") ||
    normalized.includes("/node_modules/d3-") ||
    normalized.includes("/node_modules/internmap/") ||
    normalized.includes("/node_modules/decimal.js-light/") ||
    normalized.includes("/node_modules/lodash/") ||
    normalized.includes("/node_modules/react-smooth/") ||
    normalized.includes("/node_modules/eventemitter3/")
  ) {
    return "vendor-charts"
  }

  if (
    normalized.includes("/node_modules/motion/") ||
    normalized.includes("/node_modules/motion-dom/") ||
    normalized.includes("/node_modules/motion-utils/") ||
    normalized.includes("/node_modules/framer-motion/")
  ) {
    return "vendor-motion"
  }

  if (normalized.includes("/node_modules/gsap/")) {
    return "vendor-gsap"
  }

  if (normalized.includes("/node_modules/lucide-react/")) {
    return "vendor-lucide"
  }

  if (normalized.includes("/node_modules/@phosphor-icons/")) {
    return "vendor-phosphor"
  }

  if (
    normalized.includes("/node_modules/react-markdown/") ||
    normalized.includes("/node_modules/remark-") ||
    normalized.includes("/node_modules/rehype-") ||
    normalized.includes("/node_modules/unified/") ||
    normalized.includes("/node_modules/micromark") ||
    normalized.includes("/node_modules/mdast-") ||
    normalized.includes("/node_modules/hast-") ||
    normalized.includes("/node_modules/unist-") ||
    normalized.includes("/node_modules/vfile")
  ) {
    return "vendor-markdown"
  }

  if (normalized.includes("/node_modules/html-to-image/")) {
    return "vendor-export"
  }

  return undefined
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src")
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: resolveVendorChunk
      }
    }
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true
      },
      "/media": {
        target: "http://localhost:3001",
        changeOrigin: true
      }
    }
  }
})
