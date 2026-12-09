import fs from "node:fs";
import path from "node:path";
import type { PluginConfig } from "../types";

export class ConfigService {
  private config: PluginConfig = {
    root_dir: "/var/www",
    allowed_edit: true,
  };

  constructor() {
    this.loadFromEnv();
    this.loadFromFile();
  }

  private getConfigFilePath(): string {
    const dataDir = process.env.NGINX_UI_PLUGIN_DATA_DIR || ".";
    return path.join(dataDir, "config.json");
  }

  private normalizeRootDir(dir?: string): string {
    const trimmed = (dir ?? "").trim();
    return path.normalize(trimmed || "/var/www");
  }

  private loadFromEnv(): void {
    const rawCfg = process.env.NGINX_UI_PLUGIN_CONFIG;
    if (!rawCfg) return;
    try {
      const parsed = JSON.parse(rawCfg) as Partial<PluginConfig>;
      if (typeof parsed.root_dir === "string") {
        this.config.root_dir = this.normalizeRootDir(parsed.root_dir);
      }
      if (typeof parsed.allowed_edit === "boolean") {
        this.config.allowed_edit = parsed.allowed_edit;
      }
    } catch {
      // Abaikan jika env tidak valid
    }
  }

  private loadFromFile(): void {
    try {
      const raw = fs.readFileSync(this.getConfigFilePath(), "utf-8");
      const parsed = JSON.parse(raw) as Partial<PluginConfig>;
      if (typeof parsed.root_dir === "string") {
        this.config.root_dir = this.normalizeRootDir(parsed.root_dir);
      }
      if (typeof parsed.allowed_edit === "boolean") {
        this.config.allowed_edit = parsed.allowed_edit;
      }
    } catch {
      // File belum ada saat pertama kali berjalan
    }
  }

  public applySettings(raw?: Record<string, any>): void {
    if (!raw) return;

    if (typeof raw.root_dir === "string" && raw.root_dir.trim() !== "") {
      this.config.root_dir = this.normalizeRootDir(raw.root_dir);
    }
    if (typeof raw.allowed_edit === "boolean") {
      this.config.allowed_edit = raw.allowed_edit;
    }

    try {
      fs.writeFileSync(this.getConfigFilePath(), JSON.stringify(this.config, null, 2), {
        mode: 0o600,
      });
    } catch (err) {
      console.error("Failed to persist config.json:", err);
    }
  }

  public getConfig(): PluginConfig {
    return { ...this.config };
  }
}
