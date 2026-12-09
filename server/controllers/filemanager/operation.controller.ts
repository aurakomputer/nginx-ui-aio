import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { PathGuard } from "../../security/path.guard";
import { createZipArchive, extractTarGzArchive, extractZipArchive } from "../../utils/archive.util";
import { errorResponse, HttpError, jsonResponse } from "../../utils/http.util";

export class OperationController {
  constructor(private readonly pathGuard: PathGuard) {}

  // POST /duplicate
  public async duplicate(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as { path?: string };
      if (!body?.path) throw new HttpError(400, "invalid payload");

      const srcAbs = this.pathGuard.resolveSafePath(body.path);
      this.pathGuard.requireEditAccess(srcAbs, true);

      const dir = path.dirname(srcAbs);
      const ext = path.extname(srcAbs);
      const base = path.basename(srcAbs, ext);

      let dstAbs = path.join(dir, `${base}_copy${ext}`);
      for (let i = 2; fs.existsSync(dstAbs); i++) {
        dstAbs = path.join(dir, `${base}_copy_${i}${ext}`);
      }

      await fsp.cp(srcAbs, dstAbs, { recursive: true, preserveTimestamps: true });
      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // POST /move
  public async move(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as { source?: string; destination?: string };
      if (!body?.source || !body?.destination) {
        throw new HttpError(400, "invalid payload");
      }

      const srcAbs = this.pathGuard.resolveSafePath(body.source);
      const dstAbs = this.pathGuard.resolveSafePath(body.destination);

      this.pathGuard.requireEditAccess(srcAbs, true);
      this.pathGuard.requireEditAccess(dstAbs, true);

      if (fs.existsSync(dstAbs)) {
        throw new HttpError(409, "destination already exists");
      }

      await fsp.rename(srcAbs, dstAbs);
      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // POST /copy
  public async copy(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as { source?: string; destination?: string };
      if (!body?.source || !body?.destination) {
        throw new HttpError(400, "invalid payload");
      }

      const srcAbs = this.pathGuard.resolveSafePath(body.source);
      const dstAbs = this.pathGuard.resolveSafePath(body.destination);

      this.pathGuard.requireEditAccess(dstAbs, true);

      if (fs.existsSync(dstAbs)) {
        throw new HttpError(409, "destination already exists");
      }

      await fsp.cp(srcAbs, dstAbs, { recursive: true, preserveTimestamps: true });
      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // POST /chmod
  public async chmod(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as {
        path?: string;
        mode?: string;
        recursive?: boolean;
      };
      if (!body?.path || !body?.mode) {
        throw new HttpError(400, "invalid payload");
      }

      const targetAbs = this.pathGuard.resolveSafePath(body.path);
      this.pathGuard.requireEditAccess(targetAbs, true);

      const modeStr = body.mode.trim();
      if (!/^[0-7]{3,4}$/.test(modeStr)) {
        throw new HttpError(400, "invalid octal permission mode (e.g. 0644 or 0755)");
      }
      const perm = Number.parseInt(modeStr, 8);
      if (Number.isNaN(perm) || perm > 0o777) {
        throw new HttpError(400, "invalid octal permission mode (e.g. 0644 or 0755)");
      }

      if (body.recursive) {
        const applyRecursive = async (current: string): Promise<void> => {
          await fsp.chmod(current, perm);
          const stat = await fsp.lstat(current);
          if (stat.isDirectory()) {
            const entries = await fsp.readdir(current);
            for (const entry of entries) {
              await applyRecursive(path.join(current, entry));
            }
          }
        };
        await applyRecursive(targetAbs);
      } else {
        await fsp.chmod(targetAbs, perm);
      }

      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // POST /zip
  public async zip(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as {
        paths?: string[];
        destination?: string;
      };
      if (!body?.paths?.length || !body?.destination) {
        throw new HttpError(400, "invalid payload or empty paths");
      }

      const dstAbs = this.pathGuard.resolveSafePath(body.destination);
      this.pathGuard.requireEditAccess(dstAbs, true);

      const resolvedSources = body.paths.map((rawSrc) => this.pathGuard.resolveSafePath(rawSrc));

      await createZipArchive(resolvedSources, dstAbs);
      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // POST /extract
  public async extract(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as { path?: string; dir?: string };
      if (!body?.path || !body?.dir) {
        throw new HttpError(400, "invalid payload");
      }

      const srcAbs = this.pathGuard.resolveSafePath(body.path);
      const destDirAbs = this.pathGuard.resolveSafePath(body.dir);
      this.pathGuard.requireEditAccess(destDirAbs, false);

      const lower = srcAbs.toLowerCase();
      if (lower.endsWith(".zip")) {
        await extractZipArchive(srcAbs, destDirAbs);
      } else if (lower.endsWith(".tar.gz") || lower.endsWith(".tgz")) {
        await extractTarGzArchive(srcAbs, destDirAbs);
      } else {
        throw new HttpError(400, "unsupported archive format (supports .zip, .tar.gz, .tgz)");
      }

      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // DELETE /delete
  public async delete(req: Request, url: URL): Promise<Response> {
    try {
      let targetPath = url.searchParams.get("path") || "";
      if (!targetPath) {
        try {
          const body = (await req.json()) as { path?: string };
          targetPath = body?.path || "";
        } catch {
          // Body kosong
        }
      }

      const targetAbs = this.pathGuard.resolveSafePath(targetPath);
      this.pathGuard.requireEditAccess(targetAbs, true);

      await fsp.rm(targetAbs, { recursive: true, force: true });
      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }
}
