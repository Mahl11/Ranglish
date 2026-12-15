import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Local development middleware plugin to execute api/lookup.js during 'npm run dev'
function devApiPlugin() {
  return {
    name: "dev-api-lookup",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.startsWith("/api/lookup")) {
          try {
            const env = loadEnv("", process.cwd(), "");
            process.env.GEMINI_API_KEY =
              process.env.GEMINI_API_KEY ||
              env.GEMINI_API_KEY ||
              env.VITE_GEMINI_API_KEY;
            process.env.GROQ_API_KEY =
              process.env.GROQ_API_KEY ||
              env.GROQ_API_KEY ||
              env.VITE_GROQ_API_KEY;
            process.env.OPENROUTER_API_KEY =
              process.env.OPENROUTER_API_KEY ||
              env.OPENROUTER_API_KEY ||
              env.VITE_OPENROUTER_API_KEY;

            let bodyStr = "";
            req.on("data", (chunk) => {
              bodyStr += chunk;
            });
            req.on("end", async () => {
              try {
                req.body = bodyStr ? JSON.parse(bodyStr) : {};
              } catch {
                req.body = {};
              }

              const mockRes = {
                statusCode: 200,
                headers: {},
                setHeader(k, v) {
                  res.setHeader(k, v);
                },
                status(code) {
                  this.statusCode = code;
                  return this;
                },
                json(data) {
                  res.statusCode = this.statusCode;
                  res.setHeader("Content-Type", "application/json");
                  res.end(JSON.stringify(data));
                },
                end(body = "") {
                  res.statusCode = this.statusCode;
                  res.end(body);
                },
              };

              try {
                const { default: handler } = await import("./api/lookup.js");
                await handler(req, mockRes);
              } catch (innerErr) {
                console.error("Dev API handler error:", innerErr);
                mockRes.status(500).json({ error: innerErr.message });
              }
            });
            return;
          } catch (err) {
            console.error("Dev API proxy error:", err);
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
        }
        if (req.url?.startsWith("/api/chat")) {
          try {
            const env = loadEnv("", process.cwd(), "");
            process.env.GEMINI_API_KEY =
              process.env.GEMINI_API_KEY ||
              env.GEMINI_API_KEY ||
              env.VITE_GEMINI_API_KEY;
            process.env.GROQ_API_KEY =
              process.env.GROQ_API_KEY ||
              env.GROQ_API_KEY ||
              env.VITE_GROQ_API_KEY;
            process.env.OPENROUTER_API_KEY =
              process.env.OPENROUTER_API_KEY ||
              env.OPENROUTER_API_KEY ||
              env.VITE_OPENROUTER_API_KEY;

            let bodyStr = "";
            req.on("data", (chunk) => {
              bodyStr += chunk;
            });
            req.on("end", async () => {
              try {
                req.body = bodyStr ? JSON.parse(bodyStr) : {};
              } catch {
                req.body = {};
              }

              const mockRes = {
                statusCode: 200,
                headers: {},
                setHeader(k, v) {
                  res.setHeader(k, v);
                },
                status(code) {
                  this.statusCode = code;
                  return this;
                },
                json(data) {
                  res.statusCode = this.statusCode;
                  res.setHeader("Content-Type", "application/json");
                  res.end(JSON.stringify(data));
                },
                end(body = "") {
                  res.statusCode = this.statusCode;
                  res.end(body);
                },
              };

              try {
                const { default: chatHandler } = await import("./api/chat.js");
                await chatHandler(req, mockRes);
              } catch (innerErr) {
                console.error("Dev Chat handler error:", innerErr);
                mockRes.status(500).json({ error: innerErr.message });
              }
            });
            return;
          } catch (err) {
            console.error("Dev Chat API proxy error:", err);
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
        }
        if (req.url?.startsWith("/api/config")) {
          try {
            const env = loadEnv("", process.cwd(), "");
            process.env.VITE_SUPABASE_URL =
              process.env.VITE_SUPABASE_URL ||
              env.VITE_SUPABASE_URL ||
              env.NEXT_PUBLIC_SUPABASE_URL ||
              env.SUPABASE_URL ||
              "";
            process.env.VITE_SUPABASE_ANON_KEY =
              process.env.VITE_SUPABASE_ANON_KEY ||
              env.VITE_SUPABASE_ANON_KEY ||
              env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
              env.SUPABASE_ANON_KEY ||
              "";
            const mockRes = {
              statusCode: 200,
              setHeader(k, v) {
                res.setHeader(k, v);
              },
              status(code) {
                this.statusCode = code;
                return this;
              },
              json(data) {
                res.statusCode = this.statusCode;
                res.setHeader("Content-Type", "application/json");
                res.end(JSON.stringify(data));
              },
              end(body = "") {
                res.statusCode = this.statusCode;
                res.end(body);
              },
            };
            const { default: configHandler } = await import("./api/config.js");
            await configHandler(req, mockRes);
            return;
          } catch (err) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ configured: false, error: err.message }));
            return;
          }
        }
        if (req.url?.startsWith("/api/tts")) {
          try {
            const { default: ttsHandler } = await import("./api/tts.js");
            await ttsHandler(req, res);
            return;
          } catch (err) {
            console.error("Dev TTS proxy error:", err);
            res.statusCode = 500;
            res.end(err.message);
            return;
          }
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devApiPlugin()],
  envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  server: {
    port: 3000,
    open: true,
    allowedHosts: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, "/");
          if (
            normalized.includes("/node_modules/react/") ||
            normalized.includes("/node_modules/react-dom/")
          ) {
            return "vendor-react";
          }
          if (normalized.includes("/node_modules/@supabase/")) {
            return "vendor-supabase";
          }
          if (normalized.includes("/node_modules/lucide-react/")) {
            return "vendor-icons";
          }
          if (
            normalized.includes("/src/data/vocab1000.json") ||
            normalized.includes("/src/services/instantEngine.js") ||
            normalized.includes("/src/services/freeTranslator.js") ||
            normalized.includes("/src/utils/sentenceTranslator.js")
          ) {
            return "vocab-engine";
          }
        },
      },
    },
  },
});
