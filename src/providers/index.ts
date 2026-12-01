import { claudeCliProvider } from "./claude-cli.js";
import { offlineProvider } from "./offline.js";
import type { Provider } from "./types.js";

export function getProvider(name: string | undefined): Provider {
  switch (name ?? process.env.CI_PROVIDER ?? "claude") {
    case "claude": case "claude-cli": return claudeCliProvider;
    case "offline": return offlineProvider;
    default: throw new Error(`Unknown provider "${name}". Use claude or offline.`);
  }
}
