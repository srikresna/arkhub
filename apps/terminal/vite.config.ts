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
        manualChunks: {
          "vendor-react": ["react", "react-dom"],
          "vendor-query": ["@tanstack/react-query"],
          "vendor-radix": ["radix-ui"],
          "vendor-motion": ["motion"],
          "vendor-recharts": ["recharts"],
          "vendor-icons": ["@phosphor-icons/react"]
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
