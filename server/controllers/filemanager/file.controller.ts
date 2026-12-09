import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { ConfigService } from "../../config/config.service";
import type { PathGuard } from "../../security/path.guard";
import type { FileItem } from "../../types";
import { errorResponse, HttpError, jsonResponse } from "../../utils/http.util";

function formatModTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatMode(mode: number): string {
  return (mode & 0o777).toString(8).padStart(4, "0");
}

export class FileController {
  constructor(
    private readonly configService: ConfigService,
    private readonly pathGuard: PathGuard,
  ) {}

  // GET /list
  public async list(url: URL): Promise<Response> {
    try {
      const reqPath = url.searchParams.get("path") || "/";
      const targetAbs = this.pathGuard.resolveSafePath(reqPath);
      const entries = await fsp.readdir(targetAbs, { withFileTypes: true });

      const items: FileItem[] = await Promise.all(
        entries.map(async (entry) => {
          const fullPath = path.join(targetAbs, entry.name);
          let size = 0;
          let mod_time = "";
          let mode = "";

          try {
            const stat = await fsp.stat(fullPath);
            size = stat.size;
            mod_time = formatModTime(stat.mtime);
            mode = formatMode(stat.mode);
          } catch {
            // Abaikan jika broken symlink
          }

          return {
            name: entry.name,
            path: path.posix.join(reqPath, entry.name),
            is_dir: entry.isDirectory(),
            size,
            mod_time,
            mode,
          };
        }),
      );

      return jsonResponse({
        path: reqPath,
        allowed_edit: this.configService.getConfig().allowed_edit,
        items,
      });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // GET /search
  public async search(url: URL): Promise<Response> {
    try {
      const basePath = url.searchParams.get("path") || "/";
      const query = (url.searchParams.get("q") || "").trim().toLowerCase();
      if (!query) {
        throw new HttpError(400, "search query is required");
      }

      const startAbs = this.pathGuard.resolveSafePath(basePath);
      const rootAbs = fs.realpathSync(path.resolve(this.configService.getConfig().root_dir));
      const results: FileItem[] = [];

      const walk = async (dir: string): Promise<void> => {
        if (results.length >= 200) return;
        let entries: fs.Dirent[];
        try {
          entries = await fsp.readdir(dir, { withFileTypes: true });
        } catch {
          return;
        }

        for (const entry of entries) {
          if (results.length >= 200) break;
          const fullPath = path.join(dir, entry.name);

          if (entry.name.toLowerCase().includes(query)) {
            const rel = path.relative(rootAbs, fullPath).split(path.sep).join("/");
            let size = 0;
            let mod_time = "";
            let mode = "";
            try {
              const stat = await fsp.stat(fullPath);
              size = stat.size;
              mod_time = formatModTime(stat.mtime);
              mode = formatMode(stat.mode);
            } catch {}

            results.push({
              name: entry.name,
              path: `/${rel}`,
              is_dir: entry.isDirectory(),
              size,
              mod_time,
              mode,
            });
          }

          if (entry.isDirectory()) {
            await walk(fullPath);
          }
        }
      };

      await walk(startAbs);
      return jsonResponse({ items: results });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // GET /read
  public async read(url: URL): Promise<Response> {
    try {
      const reqPath = url.searchParams.get("path") || "";
      const targetAbs = this.pathGuard.resolveSafePath(reqPath);
      const stat = await fsp.stat(targetAbs).catch(() => null);

      if (!stat || stat.isDirectory()) {
        throw new HttpError(400, "invalid file or target is a directory");
      }
      if (stat.size > 5 * 1024 * 1024) {
        throw new HttpError(400, "file size exceeds 5MB limit for text editor");
      }

      const content = await Bun.file(targetAbs).text();
      return jsonResponse({ content });
    } catch (err) {
      return errorResponse(err, 500);
    }
  }

  // GET /download
  public async download(url: URL): Promise<Response> {
    try {
      const reqPath = url.searchParams.get("path") || "";
      const targetAbs = this.pathGuard.resolveSafePath(reqPath);
      const stat = await fsp.stat(targetAbs).catch(() => null);

      if (!stat || stat.isDirectory()) {
        throw new HttpError(400, "cannot download a directory or missing file");
      }

      const inline = url.searchParams.get("inline") === "1";
      const disposition = inline ? "inline" : "attachment";
      const file = Bun.file(targetAbs);

      return new Response(file, {
        headers: {
          "Content-Disposition": `${disposition}; filename="${path.basename(targetAbs)}"`,
          "Content-Type": file.type || "application/octet-stream",
        },
      });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // POST /create
  public async create(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as {
        path?: string;
        is_dir?: boolean;
        content?: string;
      };
      if (!body?.path) throw new HttpError(400, "invalid payload");

      const targetAbs = this.pathGuard.resolveSafePath(body.path);
      this.pathGuard.requireEditAccess(targetAbs, true);

      if (fs.existsSync(targetAbs)) {
        throw new HttpError(409, "file or folder already exists");
      }

      if (body.is_dir) {
        await fsp.mkdir(targetAbs, { recursive: true, mode: 0o755 });
      } else {
        await Bun.write(targetAbs, body.content ?? "");
        await fsp.chmod(targetAbs, 0o644);
      }

      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // POST /save
  public async save(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as { path?: string; content?: string };
      if (!body?.path || typeof body.content !== "string") {
        throw new HttpError(400, "invalid payload");
      }

      const targetAbs = this.pathGuard.resolveSafePath(body.path);
      this.pathGuard.requireEditAccess(targetAbs, true);

      await Bun.write(targetAbs, body.content);
      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }
}
