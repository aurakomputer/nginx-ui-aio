#!/usr/bin/env bun

import fs from "node:fs";
import path from "node:path";
import { ConfigService } from "./config/config.service";
import { FileController } from "./controllers/filemanager/file.controller";
import { OperationController } from "./controllers/filemanager/operation.controller";
import { TransferController } from "./controllers/filemanager/transfer.controller";
import { PathGuard } from "./security/path.guard";
import type { JsonRpcRequest } from "./types";

const DATA_DIR = process.env.NGINX_UI_PLUGIN_DATA_DIR || ".";
const HTTP_SECRET = process.env.NGINX_UI_PLUGIN_HTTP_SECRET;
const SOCKET_PATH = path.join(DATA_DIR, "http.sock");

// Inisialisasi Dependency Injection
const configService = new ConfigService();
const pathGuard = new PathGuard(configService);
const fileController = new FileController(configService, pathGuard);
const transferController = new TransferController(pathGuard);
const operationController = new OperationController(pathGuard);

// ---------- JSON-RPC Helpers ----------
function reply(id: JsonRpcRequest["id"], result: unknown): void {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

function replyError(id: JsonRpcRequest["id"], code: number, message: string, data?: unknown): void {
  process.stdout.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id,
      error: { code, message, ...(data ? { data } : {}) },
    })}\n`,
  );
}

// ---------- Bun HTTP Server (Unix Socket) ----------
function startHttpServer() {
  if (!HTTP_SECRET) {
    console.error("NGINX_UI_PLUGIN_HTTP_SECRET missing");
    process.exit(1);
  }

  try {
    fs.unlinkSync(SOCKET_PATH);
  } catch {
    // Abaikan jika socket lama tidak ada
  }

  const server = Bun.serve({
    unix: SOCKET_PATH,
    async fetch(req: Request): Promise<Response> {
      // Validasi secret header dari host Nginx UI
      if (req.headers.get("nginx-ui-plugin-secret") !== HTTP_SECRET) {
        return new Response("unauthorized", { status: 401 });
      }

      const url = new URL(req.url);
      const route = `${req.method} ${url.pathname}`;

      switch (route) {
        // File Controller
        case "GET /list":
          return fileController.list(url);
        case "GET /search":
          return fileController.search(url);
        case "GET /read":
          return fileController.read(url);
        case "GET /download":
          return fileController.download(url);
        case "POST /create":
          return fileController.create(req);
        case "POST /save":
          return fileController.save(req);

        // Transfer Controller
        case "POST /upload":
          return transferController.upload(req);
        case "POST /upload-url":
          return transferController.uploadFromUrl(req);

        // Operation Controller
        case "POST /duplicate":
          return operationController.duplicate(req);
        case "POST /move":
          return operationController.move(req);
        case "POST /copy":
          return operationController.copy(req);
        case "POST /chmod":
          return operationController.chmod(req);
        case "POST /zip":
          return operationController.zip(req);
        case "POST /extract":
          return operationController.extract(req);
        case "DELETE /delete":
          return operationController.delete(req, url);

        default:
          return Response.json({ error: "not found" }, { status: 404 });
      }
    },
  });

  fs.chmodSync(SOCKET_PATH, 0o600);
  console.error("HTTP listening on", SOCKET_PATH);
  return server;
}

// ---------- JSON-RPC Protocol Loop (Bun.stdin) ----------
let httpServer: ReturnType<typeof Bun.serve> | null = null;

async function startRpcLoop(): Promise<void> {
  const decoder = new TextDecoder();
  let buffer = "";

  for await (const chunk of Bun.stdin.stream()) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      let msg: JsonRpcRequest;
      try {
        msg = JSON.parse(trimmed);
      } catch {
        continue;
      }

      const { id, method, params } = msg;

      switch (method) {
        case "plugin.initialize":
          if (params?.settings) {
            configService.applySettings(params.settings);
          }
          httpServer = startHttpServer();
          reply(id, {
            api_version: 1,
            capabilities: ["http"],
            transports: ["stdio"],
          });
          break;

        case "plugin.configure":
          configService.applySettings(params?.settings ?? params);
          reply(id, {});
          break;

        case "plugin.ping":
          reply(id, {});
          break;

        case "plugin.shutdown":
          if (httpServer) {
            httpServer.stop(true);
            httpServer = null;
          }
          reply(id, {});
          break;

        case "plugin.exit":
          process.exit(0);
          break;

        default:
          if (id !== undefined && id !== null) {
            replyError(id, -32601, `method not found: ${method}`);
          }
      }
    }
  }
}

console.error("File Manager plugin started (Bun runtime)");
startRpcLoop().catch((err) => {
  console.error("Fatal RPC loop error:", err);
  process.exit(1);
});
