/// <reference types="vite/client" />

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<{}, {}, any>;
  export default component;
}

declare global {
  interface Window {
    NginxUI: {
      shared: {
        vue: typeof import("vue");
        antdvNext: Record<string, any>;
        antdvIcons: Record<string, any>;
        icons?: Record<string, any>;
        vueRouter: Record<string, any>;
      };
    };
  }
}

export {};
