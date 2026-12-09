export interface PluginConfig {
  root_dir: string;
  allowed_edit: boolean;
}

export interface FileItem {
  name: string;
  path?: string;
  is_dir: boolean;
  size: number;
  mod_time: string;
  mode: string;
}

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: number | string | null;
  method: string;
  params?: Record<string, any>;
}
