import { build } from "esbuild";

const common = { bundle: true, platform: "node", target: "node22", format: "esm", logLevel: "info",
  // Some bundled CJS deps call require(); give ESM output a real require.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } };

await build({ ...common, entryPoints: ["src/action/main.ts"], outfile: "dist/index.js" });
await build({ ...common, entryPoints: ["src/cli/main.ts"], outfile: "dist/cli.js",
  banner: { js: "#!/usr/bin/env node\n" + common.banner.js } });

// The exam app (React + shadcn) served by the GitHub App at /g/:id → dist/web.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
if (existsSync("web/package.json")) {
  if (!existsSync("web/node_modules")) execSync("npm ci", { cwd: "web", stdio: "inherit" });
  execSync("npm run build", { cwd: "web", stdio: "inherit" });
}
