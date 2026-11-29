import fs from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { isSfxBankJson, parseSfxBank, serializeSfxBank } from "./src/core/sfx/format";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const cartScriptPath = resolve(repoRoot, "src/game/carts/hello.script.ts");
const cartSfxPath = resolve(repoRoot, "src/game/carts/hello.sfx.json");
const cartSpritePath = resolve(repoRoot, "src/game/carts/hello.sprite.png");
const MAX_CART_SAVE_BYTES = 256 * 1024;
const MAX_SPRITE_SAVE_BYTES = 512 * 1024;

function beast2dCartSavePlugin(): Plugin {
  return {
    name: "beast2d-cart-save",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split("?")[0];
        if (url === "/__beast2d/dev" && req.method === "GET") {
          res.statusCode = 200;
          res.end("ok");
          return;
        }
        if (url === "/__beast2d/cart-sprite" && req.method === "GET") {
          if (!fs.existsSync(cartSpritePath)) {
            res.statusCode = 404;
            res.end("not found");
            return;
          }
          res.setHeader("Content-Type", "image/png");
          res.end(fs.readFileSync(cartSpritePath));
          return;
        }
        if (url === "/__beast2d/save-cart" && req.method === "POST") {
          let body = "";
          let tooLarge = false;
          req.on("data", (chunk: string | Buffer) => {
            if (tooLarge) return;
            body += chunk;
            if (Buffer.byteLength(body, "utf8") > MAX_CART_SAVE_BYTES) {
              tooLarge = true;
              res.statusCode = 413;
              res.end("payload too large");
              req.destroy();
            }
          });
          req.on("end", () => {
            if (tooLarge) return;
            try {
              const parsed = JSON.parse(body) as { source?: string; sfx?: unknown };
              if (typeof parsed.source !== "string") {
                res.statusCode = 400;
                res.end("bad request");
                return;
              }
              if (parsed.sfx !== undefined && !isSfxBankJson(parsed.sfx)) {
                res.statusCode = 400;
                res.end("bad sfx");
                return;
              }
              fs.writeFileSync(cartScriptPath, parsed.source, "utf8");
              if (parsed.sfx !== undefined) {
                const bank = serializeSfxBank(parseSfxBank(parsed.sfx));
                fs.writeFileSync(cartSfxPath, `${JSON.stringify(bank, null, 2)}\n`, "utf8");
              }
              res.statusCode = 200;
              res.end("ok");
            } catch {
              res.statusCode = 400;
              res.end("bad request");
            }
          });
          return;
        }
        if (url === "/__beast2d/save-sprite" && req.method === "POST") {
          let body = "";
          let tooLarge = false;
          req.on("data", (chunk: string | Buffer) => {
            if (tooLarge) return;
            body += chunk;
            if (Buffer.byteLength(body, "utf8") > MAX_SPRITE_SAVE_BYTES) {
              tooLarge = true;
              res.statusCode = 413;
              res.end("payload too large");
              req.destroy();
            }
          });
          req.on("end", () => {
            if (tooLarge) return;
            try {
              const parsed = JSON.parse(body) as { png?: string };
              if (typeof parsed.png !== "string" || parsed.png.length === 0) {
                res.statusCode = 400;
                res.end("bad request");
                return;
              }
              const buf = Buffer.from(parsed.png, "base64");
              if (buf.length < 8) {
                res.statusCode = 400;
                res.end("bad png");
                return;
              }
              fs.writeFileSync(cartSpritePath, buf);
              res.statusCode = 200;
              res.end("ok");
            } catch {
              res.statusCode = 400;
              res.end("bad request");
            }
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [beast2dCartSavePlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(repoRoot, "index.html"),
      },
    },
  },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json"],
      reportsDirectory: "coverage",
      include: ["src/**/*.ts"],
      all: true,
    },
  },
});
