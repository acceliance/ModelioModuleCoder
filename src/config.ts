import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load .env manually (no dotenv dependency needed)
function loadEnv(): void {
  const envPath = join(__dirname, "..", ".env");
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !process.env[key]) process.env[key] = val;
  }
}

loadEnv();

export const config = {
  lmStudioBaseUrl: process.env.LMSTUDIO_BASE_URL ?? "http://localhost:1234/v1",
  model: process.env.LMSTUDIO_MODEL ?? "local-model",
  maxTokens: parseInt(process.env.MAX_TOKENS ?? "4096", 10),
  temperature: parseFloat(process.env.TEMPERATURE ?? "0.2"),
  workspaceRoot: process.env.WORKSPACE_ROOT ?? process.cwd(),
  modelioApiVersion: process.env.MODELIO_API_VERSION ?? "3.9.00",
} as const;
