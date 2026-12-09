import { defineNginxUIPlugin, registerPlugin } from "@nginxui/plugin-sdk";
import FileManager from "./filemanager.vue";

registerPlugin(
  "io.github.aurakomputer.aio",
  defineNginxUIPlugin({
    setup(registry) {
      registry.registerRoute({
        path: "aio/filemanager",
        name: "File Mangaer",
        component: FileManager,
        meta: { title: "File Manager" },
      });
    },
    teardown() {},
  }),
);
