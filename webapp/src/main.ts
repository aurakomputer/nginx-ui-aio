import { defineNginxUIPlugin, registerPlugin } from "@nginxui/plugin-sdk";
import FileManager from "./filemanager.vue";

registerPlugin(
  "io.github.aurakomputer.aio",
  defineNginxUIPlugin({
    setup(registry) {
      registry.registerRoute({
        path: "aio",
        name: "File Manager",
        component: FileManager,
        meta: { title: "File Manager" },
        children: [
          {
            path: "filemanager",
            name: "File Manager",
            component: FileManager,
            meta: { title: "File Manager" },
          },
        ],
      });
    },
    teardown() {},
  }),
);
