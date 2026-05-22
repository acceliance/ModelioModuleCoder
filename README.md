# Modelio Module Coder

A **vibe coder CLI** for [Modelio](https://www.modelio.org/) Java module development, powered by [Ollama](https://ollama.com) and the `qwen2.5-coder:7b` model.

Describe what you want in plain language — the agent reads your workspace, generates complete Modelio module code (module.xml, pom.xml, Java classes), and writes it to disk. It's your AI pair programmer specialized in the Modelio API.

## Why Ollama + Qwen 2.5 Coder?

- **Ollama** — simple model management, runs locally or on a remote server, no cloud dependency
- **qwen2.5-coder:7b** — best-in-class coding model at the 7B size, fast on consumer GPUs (runs on an RTX 3060 with 12 GB VRAM)
- **OpenAI-compatible API** — also works with LM Studio, vLLM, or any compatible backend
- **Private & offline** — your code never leaves your machine (or your own server)

---

## Prerequisites

| Requirement | Notes |
|---|---|
| Any OpenAI-compatible LLM backend | LM Studio, Ollama, vLLM, or any OpenAI-compatible API |
| A coding model (7B+ recommended) | Qwen2.5-Coder-7B, Devstral, Qwen3-8B, etc. |
| Node.js ≥ 20 | |
| npm ≥ 9 | |

### Recommended setup (Ollama)

```bash
# Install Ollama (https://ollama.com)
# Then pull the recommended model:
ollama pull qwen2.5-coder:7b
```

### Other supported backends

| Backend | Setup |
|---|---|
| **[Ollama](https://ollama.com) (local)** | `ollama pull qwen2.5-coder:7b` → set `LMSTUDIO_BASE_URL=http://localhost:11434/v1` **(recommended)** |
| [Ollama](https://ollama.com) (remote server) | Set `LMSTUDIO_BASE_URL=https://your-server/ollama/v1` |
| [LM Studio](https://lmstudio.ai) | Start Local Server → set `LMSTUDIO_BASE_URL=http://localhost:1234/v1` |
| [vLLM](https://docs.vllm.ai) | Set `LMSTUDIO_BASE_URL=http://localhost:8000/v1` |

---

## Quick start

```bash
# 1. Install and start Ollama with the coding model
ollama pull qwen2.5-coder:7b

# 2. Clone and install
git clone https://github.com/xigh/ModelioModuleCoder.git
cd ModelioModuleCoder
npm install

# 3. Configure
cp .env.example .env
# Edit .env:
#   LMSTUDIO_BASE_URL=http://localhost:11434/v1
#   LMSTUDIO_MODEL=qwen2.5-coder:7b
#   WORKSPACE_ROOT=/path/to/your/modelio/modules

# 4. Start the vibe coder
npm run dev
```

---

## LM Studio settings (recommended for 8-16GB RAM)

| Setting | Value |
|---|---|
| Model | Qwen2.5-Coder-7B-Instruct **Q4_K_M** (8 GB) or **Q5_K_M** (16 GB) |
| Context length | 4096–8192 |
| Flash Attention | ✅ ON |
| K/V Cache Quant | Q8_0 |
| Temperature | 0.2 (set in `.env`) |

---

## Commands

### Interactive chat (default)

```bash
npm run dev
# or
npm run dev -- chat
```

Once in the chat, type any Modelio request:

```
💬 You: scaffold a new module called DataVaultGenerator for com.acceliance

💬 You: add a stereotype "DataVaultHub" applied on Class to the modelioutils module

💬 You: generate a command handler that reads all tagged values of selected elements and prints them

💬 You: how do I iterate all Classes in a Package recursively?
```

**Slash commands inside the chat:**

| Command | Action |
|---|---|
| `/help` | Show available commands and example prompts |
| `/list` | List all Modelio modules in the workspace |
| `/clear` | Reset conversation history (keep system prompt) |
| `/exit` | Quit |

### Module scaffold wizard

```bash
npm run dev -- scaffold
```

Interactive wizard that asks module name, package, vendor, etc. and generates:
- `module.xml` (stereotypes, commands)
- `pom.xml` (Maven build, Modelio API dependencies)
- `src/main/java/.../XxxModule.java` (main class)
- `src/main/java/.../lifecycle/XxxLifeCycleHandler.java`
- `src/main/java/.../command/GenerateCommandHandler.java`

### List workspace modules

```bash
npm run dev -- list
```

---

## Tools the AI can use

The agent has access to these tools automatically:

| Tool | What it does |
|---|---|
| `read_file` | Read any file in the workspace |
| `write_file` | Create or overwrite a file |
| `list_files` | List files with a glob pattern |
| `search_code` | Search for text/regex inside Java files |
| `create_directory` | Create a directory |
| `scaffold_module` | Generate a full module skeleton |
| `get_snippet` | Fetch an idiomatic Modelio code example |
| `list_workspace_modules` | List modules with module.xml |
| `analyze_module` | Read and summarise an existing module |

---

## Configuration (`.env`)

| Variable | Default | Notes |
|---|---|---|
| `LMSTUDIO_BASE_URL` | `http://localhost:1234/v1` | LM Studio local server URL |
| `LMSTUDIO_MODEL` | `local-model` | Model identifier shown in LM Studio |
| `MAX_TOKENS` | `4096` | Max response tokens |
| `TEMPERATURE` | `0.2` | Lower = more deterministic code |
| `WORKSPACE_ROOT` | cwd | Root of your Modelio modules workspace |
| `MODELIO_API_VERSION` | `3.9.00` | Used in scaffolded pom.xml |

---

## Project structure

```
modelio_module_coder/
├── .env.example
├── package.json
├── tsconfig.json
└── src/
    ├── index.ts              ← CLI entry point
    ├── agent.ts              ← LM Studio agentic loop (streaming + tool calls)
    ├── config.ts             ← env-based configuration
    ├── system-prompt.ts      ← Modelio expert knowledge base
    ├── tools/
    │   ├── index.ts          ← tool registry
    │   ├── fs-tools.ts       ← read/write/search files
    │   └── modelio-tools.ts  ← scaffold, snippets, analyse
    └── templates/
        ├── module-scaffold.ts ← full module code generator
        └── snippets.ts        ← 15+ idiomatic Modelio patterns
```

---

## Extending the expert knowledge

- **Add new snippets:** edit `src/templates/snippets.ts` — add a `Snippet` object to the `SNIPPETS` array.
- **Expand the system prompt:** edit `src/system-prompt.ts` — add new sections or API details.
- **Add new tools:** add a schema to `src/tools/fs-tools.ts` or `modelio-tools.ts`, implement the executor, register in `src/tools/index.ts`.

---

## License

MIT

## Author

[zexigh](https://github.com/xigh)
