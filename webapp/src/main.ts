import { defineNginxUIPlugin, registerPlugin } from "@nginxui/plugin-sdk";
import FileManager from "./filemanager.vue";
import Dashboard from "./dashboard.vue";

registerPlugin(
  "io.github.aurakomputer.aio",
  defineNginxUIPlugin({
    setup(registry) {
      registry.registerRoute({
        path: "aio",
        name: "Nginx UI AIO",
        component: Dashboard,
      });
    },
    teardown() {},
  }),
);
