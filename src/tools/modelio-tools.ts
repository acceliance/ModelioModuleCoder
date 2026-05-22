import { join } from "path";
import { existsSync, readdirSync, readFileSync } from "fs";
import { glob } from "glob";
import type { ChatCompletionTool } from "openai/resources/chat/completions.js";
import { scaffoldModule, type ModuleSpec } from "../templates/module-scaffold.js";
import { getSnippet, listSnippets } from "../templates/snippets.js";
import { config } from "../config.js";

// ─── Tool schemas ─────────────────────────────────────────────────────────────

export const modelioToolSchemas: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "scaffold_module",
      description:
        "Generate a complete Modelio module skeleton: module.xml, pom.xml, main Java class, " +
        "lifecycle handler, and optionally a sample command. " +
        "Use this when the user asks to create a new Modelio module from scratch.",
      parameters: {
        type: "object",
        properties: {
          moduleId: {
            type: "string",
            description: "Reverse-domain module id, e.g. 'com.acceliance.mygenerator'",
          },
          name: {
            type: "string",
            description: "Display name / class prefix, e.g. 'MyGenerator'",
          },
          version: {
            type: "string",
            description: "Module version in Modelio format, e.g. '1.0.00'",
          },
          vendor: {
            type: "string",
            description: "Vendor / company name, e.g. 'Acceliance'",
          },
          description: {
            type: "string",
            description: "Short one-line module description.",
          },
          javaPackage: {
            type: "string",
            description: "Root Java package, e.g. 'com.acceliance.mygenerator'",
          },
          withSampleStereotype: {
            type: "boolean",
            description: "Add a sample stereotype definition in module.xml. Default: true",
          },
          withSampleCommand: {
            type: "boolean",
            description: "Add a sample command handler Java class. Default: true",
          },
        },
        required: ["moduleId", "name", "version", "vendor", "description", "javaPackage"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_snippet",
      description:
        "Retrieve an idiomatic Modelio Java code snippet by category and action. " +
        "Call with no arguments (or wrong names) to list all available snippets.",
      parameters: {
        type: "object",
        properties: {
          category: {
            type: "string",
            description:
              "Snippet category: transaction | stereotype | taggedvalue | element | " +
              "navigation | note | command | lifecycle | audit",
          },
          action: {
            type: "string",
            description:
              "Snippet action within the category, e.g. 'create', 'apply', 'read', 'write', " +
              "'handler_skeleton', etc. Call list to see all.",
          },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_workspace_modules",
      description:
        "List all Modelio module projects in the workspace (folders containing module.xml).",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "analyze_module",
      description:
        "Analyse an existing Modelio module: read its module.xml, list Java source files, " +
        "and summarise what commands/stereotypes it defines.",
      parameters: {
        type: "object",
        properties: {
          moduleName: {
            type: "string",
            description:
              "Name of the module folder inside the workspace, e.g. 'modelioutils'",
          },
        },
        required: ["moduleName"],
      },
    },
  },
];

// ─── Executors ────────────────────────────────────────────────────────────────

function executeScaffoldModule(args: Partial<ModuleSpec>): string {
  try {
    const spec: ModuleSpec = {
      moduleId: args.moduleId ?? "com.example.newmodule",
      name: args.name ?? "NewModule",
      version: args.version ?? "1.0.00",
      vendor: args.vendor ?? "Acceliance",
      description: args.description ?? "A new Modelio module",
      javaPackage: args.javaPackage ?? "com.example.newmodule",
      withSampleStereotype: args.withSampleStereotype ?? true,
      withSampleCommand: args.withSampleCommand ?? true,
    };
    const written = scaffoldModule(spec);
    return `Module '${spec.name}' scaffolded successfully.\n\nFiles created:\n` +
      written.map((f) => "  " + f).join("\n");
  } catch (err) {
    return `ERROR scaffolding module: ${err instanceof Error ? err.message : String(err)}`;
  }
}

function executeGetSnippet(args: { category?: string; action?: string }): string {
  if (!args.category && !args.action) return listSnippets();
  return getSnippet(args.category ?? "", args.action ?? "");
}

function executeListWorkspaceModules(): string {
  try {
    const root = config.workspaceRoot;
    const entries = readdirSync(root, { withFileTypes: true });
    const modules: string[] = [];
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const moduleXml = join(root, entry.name, "module.xml");
        if (existsSync(moduleXml)) {
          modules.push(entry.name);
        }
      }
    }
    return modules.length
      ? `Modelio modules in workspace:\n` + modules.map((m) => "  " + m).join("\n")
      : "No modules found (no folder with module.xml).";
  } catch (err) {
    return `ERROR: ${err instanceof Error ? err.message : String(err)}`;
  }
}

function executeAnalyzeModule(args: { moduleName: string }): string {
  try {
    const root = join(config.workspaceRoot, args.moduleName);
    if (!existsSync(root)) {
      return `Module folder not found: ${root}`;
    }

    const lines: string[] = [`=== Module: ${args.moduleName} ===`];

    // module.xml
    const moduleXmlPath = join(root, "module.xml");
    if (existsSync(moduleXmlPath)) {
      const xml = readFileSync(moduleXmlPath, "utf-8");
      lines.push("\n--- module.xml ---");
      lines.push(xml.slice(0, 3000) + (xml.length > 3000 ? "\n...(truncated)" : ""));
    } else {
      lines.push("\n(no module.xml found)");
    }

    // Java files
    const javaFiles = glob.sync("src/**/*.java", { cwd: root });
    if (javaFiles.length) {
      lines.push(`\n--- Java source files (${javaFiles.length}) ---`);
      lines.push(javaFiles.slice(0, 40).join("\n"));
      if (javaFiles.length > 40) lines.push("...(more)");
    }

    return lines.join("\n");
  } catch (err) {
    return `ERROR: ${err instanceof Error ? err.message : String(err)}`;
  }
}

// ─── Dispatcher ───────────────────────────────────────────────────────────────

export async function executeModelioTool(
  name: string,
  args: Record<string, unknown>
): Promise<string> {
  switch (name) {
    case "scaffold_module":
      return executeScaffoldModule(args as Partial<ModuleSpec>);
    case "get_snippet":
      return executeGetSnippet(args as { category?: string; action?: string });
    case "list_workspace_modules":
      return executeListWorkspaceModules();
    case "analyze_module":
      return await executeAnalyzeModule(args as { moduleName: string });
    default:
      return `Unknown modelio tool: ${name}`;
  }
}
