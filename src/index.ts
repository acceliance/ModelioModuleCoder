#!/usr/bin/env node
/**
 * modelio-module-coder — LM Studio vibe coder for Modelio Java Modules
 *
 * Usage:
 *   npm run dev            # interactive chat (default)
 *   npm run dev -- scaffold  # scaffold wizard
 */

import { createInterface } from "readline";
import chalk from "chalk";
import { Command } from "commander";
import { chat, clearHistory } from "./agent.js";
import { config } from "./config.js";
import { executeModelioTool } from "./tools/modelio-tools.js";

// ─── CLI setup ────────────────────────────────────────────────────────────────

const program = new Command()
  .name("modelio-coder")
  .description("LM Studio vibe coder expert in Modelio Module development")
  .version("1.0.0");

// ─── Interactive chat command ─────────────────────────────────────────────────

program
  .command("chat", { isDefault: true })
  .description("Start an interactive chat session with the Modelio expert")
  .action(runChat);

// ─── Scaffold command ─────────────────────────────────────────────────────────

program
  .command("scaffold")
  .description("Scaffold a new Modelio module interactively")
  .action(runScaffoldWizard);

// ─── List modules command ─────────────────────────────────────────────────────

program
  .command("list")
  .description("List all Modelio modules in the workspace")
  .action(async () => {
    const result = await executeModelioTool("list_workspace_modules", {});
    console.log(result);
  });

// ─── Chat loop ────────────────────────────────────────────────────────────────

async function runChat(): Promise<void> {
  printBanner();

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: chalk.green("\n💬 You: "),
  });

  rl.prompt();

  rl.on("line", async (line) => {
    const input = line.trim();

    if (!input) {
      rl.prompt();
      return;
    }

    // Built-in commands
    if (input === "/exit" || input === "/quit") {
      console.log(chalk.dim("Goodbye!"));
      rl.close();
      process.exit(0);
    }

    if (input === "/clear") {
      clearHistory();
      console.log(chalk.dim("History cleared."));
      rl.prompt();
      return;
    }

    if (input === "/help") {
      printHelp();
      rl.prompt();
      return;
    }

    if (input === "/list") {
      const result = await executeModelioTool("list_workspace_modules", {});
      console.log(chalk.cyan(result));
      rl.prompt();
      return;
    }

    try {
      rl.pause();
      await chat(input);
    } catch (err) {
      if (err instanceof Error && err.message.includes("ECONNREFUSED")) {
        console.error(
          chalk.red(
            "\n❌  Cannot connect to LM Studio at " + config.lmStudioBaseUrl + "\n" +
            "   Make sure LM Studio is running and the local server is started.\n" +
            "   LM Studio → Local Server → Start Server\n"
          )
        );
      } else {
        console.error(chalk.red(`\n❌  Error: ${err instanceof Error ? err.message : String(err)}`));
      }
    } finally {
      rl.resume();
      rl.prompt();
    }
  });

  rl.on("close", () => {
    process.exit(0);
  });
}

// ─── Scaffold wizard ──────────────────────────────────────────────────────────

async function runScaffoldWizard(): Promise<void> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q: string): Promise<string> =>
    new Promise((resolve) => rl.question(chalk.yellow(q), resolve));

  console.log(chalk.bold.cyan("\n✦  Modelio Module Scaffold Wizard\n"));

  try {
    const name = await ask("Module display name (e.g. MyGenerator): ");
    const moduleId = await ask(`Module id (e.g. com.acceliance.${name.toLowerCase()}): `);
    const version = (await ask("Version [1.0.00]: ")) || "1.0.00";
    const vendor = (await ask("Vendor [Acceliance]: ")) || "Acceliance";
    const description = await ask("Short description: ");
    const javaPackage =
      (await ask(`Root Java package [${moduleId}]: `)) || moduleId;
    const withStereotype =
      (await ask("Add sample stereotype? [Y/n]: ")).toLowerCase() !== "n";
    const withCommand =
      (await ask("Add sample command handler? [Y/n]: ")).toLowerCase() !== "n";

    rl.close();

    console.log(chalk.dim("\nScaffolding..."));

    const result = await executeModelioTool("scaffold_module", {
      moduleId,
      name,
      version,
      vendor,
      description,
      javaPackage,
      withSampleStereotype: withStereotype,
      withSampleCommand: withCommand,
    });

    console.log(chalk.green("\n✔  " + result));
  } catch (err) {
    rl.close();
    console.error(chalk.red("Error: " + String(err)));
  }
}

// ─── Print helpers ────────────────────────────────────────────────────────────

function printBanner(): void {
  console.log(
    chalk.bold.cyan(`
╔══════════════════════════════════════════════════════╗
║   🧩  Modelio Module Coder  ·  powered by LM Studio  ║
╚══════════════════════════════════════════════════════╝
`) +
      chalk.dim(
        `  Model  : ${config.model}\n` +
          `  Server : ${config.lmStudioBaseUrl}\n` +
          `  Workspace: ${config.workspaceRoot}\n`
      ) +
      chalk.dim('\n  Type your request or /help for commands.\n')
  );
}

function printHelp(): void {
  console.log(
    chalk.bold("\nAvailable slash commands:\n") +
      chalk.dim(
        "  /help   – show this message\n" +
          "  /clear  – reset conversation history\n" +
          "  /list   – list Modelio modules in workspace\n" +
          "  /exit   – quit\n\n" +
          "Example prompts:\n" +
          '  "scaffold a new module called DataVaultGenerator"\n' +
          '  "add a stereotype MyEntity to the modelioutils module"\n' +
          '  "show me how to read a tagged value"\n' +
          '  "generate a command that adds a prefix to all Class names"\n'
      )
  );
}

// ─── Run ──────────────────────────────────────────────────────────────────────

program.parse();
