const esbuild = require("esbuild");

esbuild
  .build({
    entryPoints: ["src/index.ts"],
    bundle: true,
    platform: "node",
    target: "node18",
    outfile: "dist/index.js",
    format: "cjs",
    sourcemap: true,
    minify: false,
    external: [],
    banner: {
      js: "#!/usr/bin/env node",
    },
    logLevel: "info",
  })
  .then(() => {
    const { chmodSync } = require("fs");
    chmodSync("dist/index.js", 0o755);
    console.log("Build complete: dist/index.js");
  })
  .catch((err) => {
    console.error("Build failed:", err);
    process.exit(1);
  });
