import {createServer} from "vite";
import config from "./vite.config.js";
import {createRequire} from "node:module";
import {resolve} from "node:path";
const local = {
  name: "local-resolution",
  setup(build) {
    build.onResolve({filter: /.*/}, args => {
      if (!args.resolveDir || args.path.startsWith("vite:")) return;
      try {
        const req = createRequire(resolve(args.resolveDir, "entry.js"));
        const path = req.resolve(args.path);
        if (path !== args.path || path.includes("node_modules")) return {path};
      } catch {}
    });
  }
};
const server = await createServer({...config, configFile:false, optimizeDeps:{esbuildOptions:{plugins:[local],logLimit:4}}});
await server.listen();
server.printUrls();
