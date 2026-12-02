import fs from "node:fs"
import path from "node:path"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

const proxyTarget = process.env.VITE_API_PROXY || "http://localhost:3001"
const localImpactFile = process.env.VITE_LOCAL_IMPACT_FILE || ""

function localImpactDevPlugin(): Plugin {
  return {
    name: "local-impact-dev",
    configureServer(server) {
      if (!localImpactFile) return
      server.middlewares.use((req, res, next) => {
        if (req.method === "GET" && req.url?.startsWith("/api/watch/impact")) {
          try {
            const raw = fs.readFileSync(localImpactFile, "utf-8")
            const parsed = JSON.parse(raw)
            res.setHeader("Content-Type", "application/json")
            res.end(
              JSON.stringify({
                impact: parsed,
                asOfUtc: parsed?.built_at_utc ?? null
              })
            )
            return
          } catch {
            next()
            return
          }
        }
        next()
      })
    }
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localImpactDevPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src")
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normId = id.replace(/\\/g, "/")
          if (!normId.includes("/node_modules/")) return undefined
          if (
            normId.includes("/node_modules/react/") ||
            normId.includes("/node_modules/react-dom/") ||
            normId.includes("/node_modules/scheduler/")
          ) {
            return "vendor-react"
          }
          if (normId.includes("/node_modules/@tanstack/")) return "vendor-query"
          if (normId.includes("/node_modules/radix-ui/") || normId.includes("/node_modules/@radix-ui/")) {
            return "vendor-radix"
          }
          if (normId.includes("/node_modules/motion/") || normId.includes("/node_modules/framer-motion/")) {
            return "vendor-motion"
          }
          if (
            normId.includes("/node_modules/clsx/") ||
            normId.includes("/node_modules/tailwind-merge/") ||
            normId.includes("/node_modules/class-variance-authority/")
          ) {
            return "vendor-ui"
          }
          if (normId.includes("/node_modules/recharts/") || normId.includes("/node_modules/d3-")) {
            return "vendor-recharts"
          }
          if (normId.includes("/node_modules/@phosphor-icons/")) return "vendor-icons"
          return undefined
        }
      }
    }
  },
  server: {
    port: 5174,
    proxy: {
      "/api": {
        target: proxyTarget,
        changeOrigin: true,
        secure: false,
        cookieDomainRewrite: "localhost",
        cookiePathRewrite: "/",
        configure(proxy) {
          proxy.on("proxyReq", (proxyReq) => {
            if (proxyTarget.startsWith("https://")) {
              proxyReq.setHeader("origin", proxyTarget)
              proxyReq.setHeader("referer", `${proxyTarget}/`)
            }
          })
        }
      }
    }
  }
})
