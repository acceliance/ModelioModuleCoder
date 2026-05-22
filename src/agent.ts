import OpenAI from "openai";
import type {
  ChatCompletionMessageParam,
  ChatCompletionChunk,
} from "openai/resources/chat/completions.js";
import chalk from "chalk";
import { config } from "./config.js";
import { SYSTEM_PROMPT } from "./system-prompt.js";
import { ALL_TOOLS, executeTool } from "./tools/index.js";

// ─── LM Studio OpenAI-compatible client ───────────────────────────────────────

const client = new OpenAI({
  baseURL: config.lmStudioBaseUrl,
  apiKey: "lm-studio", // LM Studio ignores the key but the SDK requires it
});

// ─── Conversation history ──────────────────────────────────────────────────────

const history: ChatCompletionMessageParam[] = [
  { role: "system", content: SYSTEM_PROMPT },
];

export function clearHistory(): void {
  history.splice(1); // keep the system prompt
}

// ─── Streaming helper ─────────────────────────────────────────────────────────

async function streamResponse(
  stream: AsyncIterable<ChatCompletionChunk>
): Promise<{ content: string; toolCalls: Array<{ id: string; name: string; args: string }> }> {
  let content = "";
  const toolMap: Record<
    number,
    { id: string; name: string; args: string }
  > = {};

  process.stdout.write(chalk.cyan("\n🤖 "));

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta;
    if (!delta) continue;

    // Text token
    if (delta.content) {
      process.stdout.write(chalk.white(delta.content));
      content += delta.content;
    }

    // Tool call deltas
    if (delta.tool_calls) {
      for (const tc of delta.tool_calls) {
        const idx = tc.index;
        if (!toolMap[idx]) {
          toolMap[idx] = { id: tc.id ?? "", name: "", args: "" };
        }
        if (tc.id) toolMap[idx].id = tc.id;
        if (tc.function?.name) toolMap[idx].name += tc.function.name;
        if (tc.function?.arguments) toolMap[idx].args += tc.function.arguments;
      }
    }
  }

  process.stdout.write("\n");
  return { content, toolCalls: Object.values(toolMap) };
}

// ─── Agentic loop ──────────────────────────────────────────────────────────────

export async function chat(userMessage: string): Promise<void> {
  history.push({ role: "user", content: userMessage });

  let continueLoop = true;

  while (continueLoop) {
    const stream = await client.chat.completions.create({
      model: config.model,
      messages: history,
      tools: ALL_TOOLS,
      tool_choice: "auto",
      max_tokens: config.maxTokens,
      temperature: config.temperature,
      stream: true,
    });

    const { content, toolCalls } = await streamResponse(stream);

    if (toolCalls.length > 0) {
      // Append assistant message with tool calls
      history.push({
        role: "assistant",
        content: content || null,
        tool_calls: toolCalls.map((tc) => ({
          id: tc.id,
          type: "function" as const,
          function: { name: tc.name, arguments: tc.args },
        })),
      });

      // Execute each tool and append results
      for (const tc of toolCalls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(tc.args);
        } catch {
          args = {};
        }

        console.log(
          chalk.yellow(`\n⚙  Tool call: ${tc.name}`) +
            chalk.dim(` (${JSON.stringify(args).slice(0, 80)}...)`)
        );

        const result = await executeTool(tc.name, args);

        // Print a preview of the result
        const preview = result.length > 300 ? result.slice(0, 300) + "..." : result;
        console.log(chalk.dim(`   → ${preview.replace(/\n/g, "\n     ")}`));

        history.push({
          role: "tool",
          tool_call_id: tc.id,
          content: result,
        });
      }

      // Continue — model will process tool results
    } else {
      // No tool calls — final answer
      if (content) {
        history.push({ role: "assistant", content });
      }
      continueLoop = false;
    }
  }
}
