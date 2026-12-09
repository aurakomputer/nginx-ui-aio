import fs from "node:fs";
import path from "node:path";
import { HttpError } from "./http.util";

/**
 * Mengompres daftar path menjadi file .zip menggunakan utilitas zip sistem / tar
 * atau library JS murni (fflate / jszip). Di lingkungan Linux server Nginx UI,
 * `zip` atau `python3` / `bsdtar` atau paket `fflate` dapat digunakan.
 * Menggunakan `fflate` direkomendasikan agar 100% pure JS/TS tanpa ketergantungan binary OS.
 */
import * as fflate from "fflate";

export async function createZipArchive(
  resolvedSources: string[],
  dstZipAbs: string,
): Promise<void> {
  const zipInput: fflate.Zippable = {};

  function addEntryToMap(baseDir: string, currentPath: string) {
    const stat = fs.statSync(currentPath);
    const relPath = path.relative(baseDir, currentPath).split(path.sep).join("/");

    if (stat.isDirectory()) {
      if (relPath) {
        zipInput[`${relPath}/`] = new Uint8Array(0);
      }
      for (const child of fs.readdirSync(currentPath)) {
        addEntryToMap(baseDir, path.join(currentPath, child));
      }
    } else {
      zipInput[relPath] = new Uint8Array(fs.readFileSync(currentPath));
    }
  }

  for (const srcAbs of resolvedSources) {
    const baseDir = path.dirname(srcAbs);
    addEntryToMap(baseDir, srcAbs);
  }

  const zipped = fflate.zipSync(zipInput, { level: 6 });
  await Bun.write(dstZipAbs, zipped);
}

export async function extractZipArchive(srcZipAbs: string, destDirAbs: string): Promise<void> {
  const zipData = new Uint8Array(await Bun.file(srcZipAbs).arrayBuffer());
  const unzipped = fflate.unzipSync(zipData);
  const cleanDest = path.normalize(destDirAbs) + path.sep;

  for (const [entryName, content] of Object.entries(unzipped)) {
    const targetPath = path.join(destDirAbs, entryName);
    const cleanTarget = path.normalize(targetPath);

    if (
      !`${cleanTarget}${path.sep}`.startsWith(cleanDest) &&
      cleanTarget !== path.normalize(destDirAbs)
    ) {
      throw new HttpError(400, `illegal file path in zip: ${entryName}`);
    }

    if (entryName.endsWith("/")) {
      fs.mkdirSync(targetPath, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      await Bun.write(targetPath, content);
    }
  }
}

export async function extractTarGzArchive(srcTarGzAbs: string, destDirAbs: string): Promise<void> {
  // Validasi daftar isi tar terlebih dahulu untuk mencegah Zip-Slip (path traversal)
  const listProc = Bun.spawnSync(["tar", "-tzf", srcTarGzAbs]);
  if (listProc.exitCode !== 0) {
    throw new HttpError(400, `failed to read tar.gz archive: ${listProc.stderr.toString()}`);
  }

  const cleanDest = path.normalize(destDirAbs) + path.sep;
  const entries = listProc.stdout.toString().split("\n").filter(Boolean);

  for (const entryName of entries) {
    const targetPath = path.join(destDirAbs, entryName);
    const cleanTarget = path.normalize(targetPath);
    if (
      !`${cleanTarget}${path.sep}`.startsWith(cleanDest) &&
      cleanTarget !== path.normalize(destDirAbs)
    ) {
      throw new HttpError(400, `illegal file path in tar.gz: ${entryName}`);
    }
  }

  fs.mkdirSync(destDirAbs, { recursive: true });
  const extractProc = Bun.spawnSync(["tar", "-xzf", srcTarGzAbs, "-C", destDirAbs]);
  if (extractProc.exitCode !== 0) {
    throw new HttpError(500, `failed to extract tar.gz: ${extractProc.stderr.toString()}`);
  }
}
