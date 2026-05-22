import type { ChatCompletionTool } from "openai/resources/chat/completions.js";
import { fsToolSchemas, executeFsTool } from "./fs-tools.js";
import { modelioToolSchemas, executeModelioTool } from "./modelio-tools.js";

/** All tool schemas to pass to the OpenAI API call */
export const ALL_TOOLS: ChatCompletionTool[] = [
  ...fsToolSchemas,
  ...modelioToolSchemas,
];

/** Dispatch a tool call by name */
export async function executeTool(
  name: string,
  args: Record<string, unknown>
): Promise<string> {
  const fsNames = new Set(fsToolSchemas.map((t) => t.function.name));
  if (fsNames.has(name)) {
    return executeFsTool(name, args);
  }
  return executeModelioTool(name, args);
}
