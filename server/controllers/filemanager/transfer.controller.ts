import path from "node:path";
import type { PathGuard } from "../../security/path.guard";
import { errorResponse, HttpError, jsonResponse } from "../../utils/http.util";

export class TransferController {
  constructor(private readonly pathGuard: PathGuard) {}

  // POST /upload
  public async upload(req: Request): Promise<Response> {
    try {
      const formData = await req.formData();
      const dirPath = String(formData.get("path") || "/");
      const uploaded = formData.get("file");

      if (!(uploaded instanceof File)) {
        throw new HttpError(400, "missing file in multipart form");
      }

      const safeFileName = path.basename(uploaded.name);
      const targetAbs = this.pathGuard.resolveSafePath(path.posix.join(dirPath, safeFileName));
      this.pathGuard.requireEditAccess(targetAbs, true);

      await Bun.write(targetAbs, uploaded);
      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }

  // POST /upload-url
  public async uploadFromUrl(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as {
        dir?: string;
        url?: string;
        filename?: string;
      };
      if (!body?.url) throw new HttpError(400, "invalid payload");

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(body.url);
      } catch {
        throw new HttpError(400, "invalid URL (must be http/https)");
      }

      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        throw new HttpError(400, "invalid URL (must be http/https)");
      }

      let filename = (body.filename || "").trim();
      if (!filename) {
        filename = path.basename(parsedUrl.pathname);
        if (!filename || filename === "." || filename === "/") {
          filename = `download-${Math.floor(Date.now() / 1000)}`;
        }
      }

      const targetAbs = this.pathGuard.resolveSafePath(
        path.posix.join(body.dir || "/", path.basename(filename)),
      );
      this.pathGuard.requireEditAccess(targetAbs, true);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60_000);

      let resp: Response;
      try {
        resp = await fetch(body.url, { signal: controller.signal });
      } catch (err) {
        throw new HttpError(502, `failed to download file: ${(err as Error).message}`);
      } finally {
        clearTimeout(timeout);
      }

      if (!resp.ok) {
        throw new HttpError(502, `remote server returned status ${resp.status}`);
      }

      await Bun.write(targetAbs, resp);
      return jsonResponse({ success: true });
    } catch (err) {
      return errorResponse(err, 400);
    }
  }
}
