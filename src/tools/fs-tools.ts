import { readFileSync, writeFileSync, existsSync, statSync } from "fs";
import { ensureDirSync, readdirSync } from "fs-extra";
import { join, resolve, relative, extname } from "path";
import { glob } from "glob";
import type { ChatCompletionTool } from "openai/resources/chat/completions.js";
import { config } from "../config.js";

// ─── Tool schemas (OpenAI function-calling format) ───────────────────────────

export const fsToolSchemas: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read the content of a file in the workspace.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description:
              "Absolute or workspace-relative path to the file. " +
              "e.g. 'modelioutils/src/main/java/com/example/MyClass.java'",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description:
        "Create or overwrite a file with the given content. " +
        "Missing parent directories are created automatically.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Absolute or workspace-relative path to the file.",
          },
          content: {
            type: "string",
            description: "Full text content to write to the file.",
          },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_files",
      description:
        "List files in a directory matching an optional glob pattern.",
      parameters: {
        type: "object",
        properties: {
          directory: {
            type: "string",
            description:
              "Absolute or workspace-relative directory path. Defaults to workspace root.",
          },
          pattern: {
            type: "string",
            description:
              "Glob pattern relative to directory. Default: '**/*.java'",
          },
          maxResults: {
            type: "number",
            description: "Max number of results to return. Default: 50.",
          },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_code",
      description:
        "Search for a text pattern inside files. Returns matching lines with file paths.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Text or regex pattern to search for.",
          },
          directory: {
            type: "string",
            description: "Directory to search in. Default: workspace root.",
          },
          filePattern: {
            type: "string",
            description: "Glob filter. Default: '**/*.java'",
          },
          maxResults: {
            type: "number",
            description: "Max matching lines to return. Default: 30.",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_directory",
      description: "Create a directory (and all missing parents).",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Absolute or workspace-relative directory path.",
          },
        },
        required: ["path"],
      },
    },
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function resolvePath(p: string): string {
  if (p.startsWith("/") || /^[A-Za-z]:/.test(p)) return p;
  return join(config.workspaceRoot, p);
}

function safe(fn: () => unknown): string {
  try {
    const result = fn();
    return typeof result === "string" ? result : JSON.stringify(result, null, 2);
  } catch (err) {
    return `ERROR: ${err instanceof Error ? err.message : String(err)}`;
  }
}

// ─── Tool executors ──────────────────────────────────────────────────────────

export function readFile(args: { path: string }): string {
  return safe(() => {
    const abs = resolvePath(args.path);
    if (!existsSync(abs)) return `File not found: ${abs}`;
    const stat = statSync(abs);
    if (stat.size > 300_000) return `File too large (${stat.size} bytes). Use search_code instead.`;
    return readFileSync(abs, "utf-8");
  });
}

export function writeFile(args: { path: string; content: string }): string {
  return safe(() => {
    const abs = resolvePath(args.path);
    ensureDirSync(resolve(abs, ".."));
    writeFileSync(abs, args.content, "utf-8");
    return `Written: ${abs}`;
  });
}

export function listFiles(args: {
  directory?: string;
  pattern?: string;
  maxResults?: number;
}): string {
  return safe(() => {
    const dir = resolvePath(args.directory ?? ".");
    const pattern = args.pattern ?? "**/*.java";
    const max = args.maxResults ?? 50;
    const files = glob
      .sync(pattern, { cwd: dir, nodir: true })
      .slice(0, max)
      .map((f) => relative(config.workspaceRoot, join(dir, f)));
    return files.length ? files.join("\n") : "No files found.";
  });
}

export function searchCode(args: {
  query: string;
  directory?: string;
  filePattern?: string;
  maxResults?: number;
}): string {
  return safe(() => {
    const dir = resolvePath(args.directory ?? ".");
    const filePattern = args.filePattern ?? "**/*.java";
    const max = args.maxResults ?? 30;
    const re = new RegExp(args.query, "i");
    const files = glob.sync(filePattern, { cwd: dir, nodir: true });
    const matches: string[] = [];

    for (const f of files) {
      if (matches.length >= max) break;
      const abs = join(dir, f);
      try {
        const lines = readFileSync(abs, "utf-8").split("\n");
        lines.forEach((line, i) => {
          if (matches.length < max && re.test(line)) {
            matches.push(`${relative(config.workspaceRoot, abs)}:${i + 1}: ${line.trim()}`);
          }
        });
      } catch {
        // skip unreadable files
      }
    }

    return matches.length
      ? matches.join("\n")
      : `No matches for "${args.query}" in ${dir}`;
  });
}

export function createDirectory(args: { path: string }): string {
  return safe(() => {
    const abs = resolvePath(args.path);
    ensureDirSync(abs);
    return `Created: ${abs}`;
  });
}

// ─── Dispatcher ──────────────────────────────────────────────────────────────

export function executeFsTool(
  name: string,
  args: Record<string, unknown>
): string {
  switch (name) {
    case "read_file":
      return readFile(args as { path: string });
    case "write_file":
      return writeFile(args as { path: string; content: string });
    case "list_files":
      return listFiles(args as { directory?: string; pattern?: string; maxResults?: number });
    case "search_code":
      return searchCode(args as { query: string; directory?: string; filePattern?: string; maxResults?: number });
    case "create_directory":
      return createDirectory(args as { path: string });
    default:
      return `Unknown fs tool: ${name}`;
  }
}
