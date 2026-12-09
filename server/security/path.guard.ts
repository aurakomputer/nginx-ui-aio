import fs from "node:fs";
import path from "node:path";
import type { ConfigService } from "../config/config.service";
import { HttpError } from "../utils/http.util";

const PROTECTED_SYSTEM_PATHS = new Set([
  "/",
  "/bin",
  "/boot",
  "/dev",
  "/etc",
  "/lib",
  "/lib64",
  "/opt",
  "/proc",
  "/root",
  "/run",
  "/sbin",
  "/srv",
  "/sys",
  "/usr",
  "/var",
]);

export class PathGuard {
  constructor(private readonly configService: ConfigService) {}

  public resolveSafePath(requestedPath: string): string {
    const cfg = this.configService.getConfig();
    let rootAbs = path.resolve(cfg.root_dir);

    const cleanReq = path.posix.normalize("/" + (requestedPath || "/"));
    let targetAbs = path.join(rootAbs, cleanReq);

    try {
      targetAbs = fs.realpathSync(targetAbs);
    } catch {
      // Target belum ada (misal saat /create atau /upload), cek parent-nya jika perlu
      const parentDir = path.dirname(targetAbs);
      try {
        const realParent = fs.realpathSync(parentDir);
        targetAbs = path.join(realParent, path.basename(targetAbs));
      } catch {
        // Parent juga belum ada
      }
    }

    try {
      rootAbs = fs.realpathSync(rootAbs);
    } catch {
      // Gunakan rootAbs hasil resolve
    }

    const rel = path.relative(rootAbs, targetAbs);
    if (rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
      throw new HttpError(403, "access denied: path is outside root_dir");
    }

    return targetAbs;
  }

  public isProtectedSystemPath(targetAbs: string): boolean {
    const cfg = this.configService.getConfig();
    const rootAbs = path.resolve(cfg.root_dir);
    const cleanTarget = path.normalize(targetAbs);

    if (cleanTarget === path.normalize(rootAbs)) {
      return true;
    }
    return PROTECTED_SYSTEM_PATHS.has(cleanTarget);
  }

  public requireEditAccess(targetAbs: string, checkProtected = true): void {
    if (!this.configService.getConfig().allowed_edit) {
      throw new HttpError(403, "read-only mode is active (allowed_edit = false)");
    }
    if (checkProtected && this.isProtectedSystemPath(targetAbs)) {
      throw new HttpError(403, "operation denied: system or root directory is protected");
    }
  }
}
