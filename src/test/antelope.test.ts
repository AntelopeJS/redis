import { defineConfig } from "@antelopejs/interface-core/config";

import { projectConfig } from "./project-config";

export default defineConfig({
  name: "redis-test",
  cacheFolder: ".antelope/cache",
  modules: {
    local: {
      source: { type: "local", path: "." },
      config: projectConfig,
    },
  },
  test: {
    folder: "dist/test",
  },
});
