import { defineNginxUIPlugin, registerPlugin } from "@nginxui/plugin-sdk";
import FileManager from "./filemanager.vue";

registerPlugin(
  "io.github.aurakomputer.aio",
  defineNginxUIPlugin({
    setup(registry) {
      registry.registerRoute({
        path: "aio",
        name: "NginxUIAIO",
        component: FileManager,
        meta: { title: "Nginx UI AIO" },
      });
    },
    teardown() {},
  }),
);
