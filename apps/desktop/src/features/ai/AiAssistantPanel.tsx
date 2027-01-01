import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  Flame,
  KeyRound,
  Loader2,
  RefreshCw,
  Send,
  Settings2,
  Shield,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  AgentToolRequest,
  AiConfig,
  AiMessage,
  AiProviderKind,
  AiStreamChunkEvent,
  FileNode,
} from "@noryth/shared-types";
import { Button } from "@noryth/design-system";
import { formatIpcError, isTauriRuntime, norythApi } from "../../services/ipc";
import { useWorkbenchStore } from "../../stores/workbenchStore";
import { AgentSandboxDrawer } from "./AgentSandboxDrawer";

type AssistantMode = "chat" | "agent" | "turbo";

const PROVIDERS: {
  id: AiProviderKind;
  label: string;
  defaultUrl: string;
  defaultModel: string;
}[] = [
  {
    id: "ollama",
    label: "Ollama (Local)",
    defaultUrl: "http://localhost:11434",
    defaultModel: "llama3.2",
  },
  {
    id: "openAiCompatible",
    label: "OpenAI / LM Studio",
    defaultUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    defaultUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.5-flash",
  },
  {
    id: "anthropic",
    label: "Anthropic",
    defaultUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-sonnet-4-20250514",
  },
];

const MODE_DESCRIPTIONS: Record<AssistantMode, string> = {
  chat: "Q&A only — no file edits or commands.",
  agent: "Auto-reads repo; asks before edits or commands.",
  turbo: "Auto-reads & applies edits; optionally auto-runs non-destructive commands.",
};

function isDestructiveCommand(cmd: string): boolean {
  const lower = cmd.toLowerCase();
  return (
    /\brm\s+-rf\b/.test(lower) ||
    /\bdel\s+\/[sq]/i.test(lower) ||
    /\bformat\b/.test(lower) ||
    /\bmkfs\b/.test(lower) ||
    /\bshutdown\b/.test(lower) ||
    /\bcurl\b.*\|/.test(lower)
  );
}

function flattenPaths(nodes: FileNode[], limit = 100): string[] {
  const out: string[] = [];
  const walk = (list: FileNode[]) => {
    for (const n of list) {
      if (out.length >= limit) return;
      out.push(n.isDir ? `${n.path}/` : n.path);
      if (n.isDir && n.children) walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

const KNOWN_TOOLS = new Set([
  "readFile",
  "listFiles",
  "searchText",
  "getFileInfo",
  "proposeEdit",
  "createFile",
  "renameEntry",
  "deleteEntry",
  "gitStatus",
  "gitDiff",
  "gitLog",
  "gitBranches",
  "runCommand",
  "listTools",
]);

function tryParseToolCall(text: string): AgentToolRequest | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : text).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1)) as Partial<AgentToolRequest>;
    if (parsed && typeof parsed.tool === "string" && KNOWN_TOOLS.has(parsed.tool)) {
      return parsed as AgentToolRequest;
    }
  } catch {
    return null;
  }
  return null;
}

export function AiAssistantPanel() {
  const {
    workspace,
    tree,
    tabs,
    activeTabPath,
    aiMessages,
    setAiMessages,
    clearAiMessages,
    refreshTree,
    reloadOpenTab,
    appendOutput,
  } = useWorkbenchStore();
  const activeTab = tabs.find((t) => t.path === activeTabPath) ?? null;

  const [config, setConfig] = useState<AiConfig>({
    provider: "ollama",
    baseUrl: "http://localhost:11434",
    model: "llama3.2",
    temperature: 0.2,
  });
  const [hasApiKey, setHasApiKey] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const [showConfig, setShowConfig] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [includeRepoContext, setIncludeRepoContext] = useState(true);
  const [fastMode, setFastMode] = useState(true);
  const [mode, setMode] = useState<AssistantMode>("agent");
  const [turboAutoCommands, setTurboAutoCommands] = useState(false);
  const [sandboxTick, setSandboxTick] = useState(0);

  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    norythApi
      .getAiStatus()
      .then((status) => {
        if (!cancelled) {
          setConfig(status.config);
          setHasApiKey(status.hasApiKey);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(formatIpcError(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const persistConfig = async (next: AiConfig) => {
    setConfig(next);
    if (!isTauriRuntime()) return;
    try {
      const status = await norythApi.saveAiConfig(next);
      setConfig(status.config);
      setHasApiKey(status.hasApiKey);
      setError(null);
    } catch (err) {
      setError(formatIpcError(err));
    }
  };

  const handleProviderChange = (provider: AiProviderKind) => {
    const preset = PROVIDERS.find((p) => p.id === provider);
    if (!preset) return;
    void persistConfig({
      ...config,
      provider,
      baseUrl: preset.defaultUrl,
      model: preset.defaultModel,
    });
  };

  const handleDetectOllama = async () => {
    setError(null);
    try {
      const models = await norythApi.listOllamaModels(config.baseUrl);
      setOllamaModels(models);
      if (models.length > 0 && !models.includes(config.model)) {
        await persistConfig({ ...config, model: models[0] });
      }
    } catch (err) {
      setError(formatIpcError(err));
    }
  };

  const handleSaveKey = async () => {
    if (!apiKeyDraft.trim()) return;
    setError(null);
    try {
      const saved = await norythApi.setAiApiKey(config.provider, apiKeyDraft);
      setHasApiKey(saved);
      setApiKeyDraft("");
    } catch (err) {
      setError(formatIpcError(err));
    }
  };

  const handleClearKey = async () => {
    setError(null);
    try {
      const saved = await norythApi.deleteAiApiKey(config.provider);
      setHasApiKey(saved);
    } catch (err) {
      setError(formatIpcError(err));
    }
  };

  const buildSystemMessages = (): AiMessage[] => {
    const sys: AiMessage[] = [
      {
        role: "system",
        content: [
          "You are NORYTH AI, a concise, accurate software engineering assistant inside the NORYTH code editor.",
          "STRICT GROUNDING RULES (ANTI-HALLUCINATION):",
          "1. Never invent, guess, or assume file contents, symbol names, function signatures, or command outputs you did not directly observe.",
          "2. Seeing a path in the file tree does NOT tell you what is inside that file. Call readFile or searchText first before describing its code or proposing an edit.",
          "3. If something cannot be verified from observed files or tool outputs, explicitly state what you checked and what is unknown.",
        ].join("\n"),
      },
    ];

    if (includeRepoContext && workspace) {
      const paths = flattenPaths(tree, 100);
      sys.push({
        role: "system",
        content: `Open workspace: "${workspace.name}". Files:\n${paths.join("\n")}`,
      });
    }

    if (includeRepoContext && activeTab) {
      sys.push({
        role: "system",
        content: `Active file (${activeTab.path}, language: ${activeTab.language}):\n\`\`\`${activeTab.language}\n${activeTab.content.slice(0, 12000)}\n\`\`\``,
      });
    }

    if (mode !== "chat" && workspace) {
      const isWindows =
        typeof navigator !== "undefined" &&
        /windows/i.test(`${navigator.platform} ${navigator.userAgent}`);
      const shellHint = isWindows
        ? "Shell environment: Windows PowerShell 5.1. Do NOT use '&&' or '||' (PowerShell 5.1 rejects them). Use ';' between commands (e.g., 'cd dir; ./cmd') or 'if ($?) { ... }'."
        : "Shell environment: POSIX sh (macOS/Linux).";

      sys.push({
        role: "system",
        content: [
          "You have access to sandboxed workspace tools. Never ask permission before calling read/search/git tools—call them directly.",
          shellHint,
          "To call a tool, respond ONLY with a single JSON object (no surrounding prose):",
          '- {"tool":"readFile","relativePath":"path/to/file"}',
          '- {"tool":"listFiles","maxDepth":4}',
          '- {"tool":"searchText","query":"text","caseSensitive":false}',
          '- {"tool":"getFileInfo","relativePath":"path/to/file"}',
          '- {"tool":"proposeEdit","relativePath":"path/to/file","newContent":"full file content","summary":"short reason"}',
          '- {"tool":"createFile","relativePath":"path/to/file","content":"initial content"}',
          '- {"tool":"renameEntry","fromRelative":"old","toRelative":"new"}',
          '- {"tool":"deleteEntry","relativePath":"path/to/file"}',
          '- {"tool":"gitStatus"} | {"tool":"gitDiff"} | {"tool":"gitLog","limit":10} | {"tool":"gitBranches"}',
          '- {"tool":"runCommand","command":"command to run"}',
          '- {"tool":"listTools"}',
          "When you have the final answer for the user, respond in normal plain text/markdown without a tool JSON block.",
        ].join("\n"),
      });
    }

    return sys;
  };

  const streamSingleTurn = async (payload: AiMessage[]): Promise<string> => {
    const streamId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setAiMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    let unlisten: (() => void) | null = null;
    try {
      unlisten = await listen<AiStreamChunkEvent>("ai-stream-chunk", (event) => {
        if (event.payload.streamId !== streamId) return;
        setAiMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last && last.role === "assistant") {
            updated[updated.length - 1] = {
              ...last,
              content: last.content + event.payload.delta,
            };
          }
          return updated;
        });
      });

      const resp = await norythApi.aiChatStream(streamId, payload, fastMode);
      setAiMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.role === "assistant" && !last.content) {
          updated[updated.length - 1] = { role: "assistant", content: resp.content };
        }
        return updated;
      });
      return resp.content;
    } catch (err) {
      setAiMessages((prev) => {
        const last = prev[prev.length - 1];
        return last && last.role === "assistant" && !last.content ? prev.slice(0, -1) : prev;
      });
      throw err;
    } finally {
      unlisten?.();
    }
  };

  const runAgentLoop = async (workingHistory: AiMessage[]) => {
    const maxSteps = mode === "chat" || !workspace ? 1 : 5;
    for (let step = 0; step < maxSteps; step++) {
      const payload = [...buildSystemMessages(), ...workingHistory];
      const reply = await streamSingleTurn(payload);
      workingHistory.push({ role: "assistant", content: reply });

      if (mode === "chat" || !workspace) break;

      const toolReq = tryParseToolCall(reply);
      if (!toolReq) break;

      const res = await norythApi.agentExecuteTool(toolReq);
      setSandboxTick((t) => t + 1);

      if (res.status === "completed") {
        const toolResultMsg: AiMessage = {
          role: "user",
          content: `Tool "${toolReq.tool}" result:\n${JSON.stringify(res.output).slice(0, 8000)}`,
        };
        workingHistory.push(toolResultMsg);
        continue;
      }

      if (
        mode === "turbo" &&
        res.status === "requiresApproval" &&
        (res.action.payload.kind === "editProposal" ||
          res.action.payload.kind === "createProposal")
      ) {
        const approved = await norythApi.agentApproveAction(res.action.id);
        setSandboxTick((t) => t + 1);
        if (approved.payload.kind === "editProposal") {
          appendOutput(`Turbo applied edit: ${approved.payload.relativePath}`);
          await refreshTree();
          await reloadOpenTab(approved.payload.relativePath);
          workingHistory.push({
            role: "user",
            content: `Tool "proposeEdit" auto-approved in Turbo mode and applied to ${approved.payload.relativePath}.`,
          });
          continue;
        }
        if (approved.payload.kind === "createProposal") {
          appendOutput(`Turbo created file: ${approved.payload.relativePath}`);
          await refreshTree();
          workingHistory.push({
            role: "user",
            content: `Tool "createFile" auto-approved in Turbo mode and created ${approved.payload.relativePath}.`,
          });
          continue;
        }
      }

      if (
        mode === "turbo" &&
        turboAutoCommands &&
        res.status === "requiresApproval" &&
        res.action.payload.kind === "commandExecution" &&
        !isDestructiveCommand(res.action.payload.command)
      ) {
        const approved = await norythApi.agentApproveAction(res.action.id);
        setSandboxTick((t) => t + 1);
        const exec = approved.executionOutput;
        const cmdText =
          approved.payload.kind === "commandExecution" ? approved.payload.command : "";
        const outSummary = exec
          ? `Command "${cmdText}" exited (${exec.exitCode}):\n${exec.stdout || exec.stderr || "(no output)"}`
          : `Command "${cmdText}" executed.`;
        appendOutput(outSummary);
        workingHistory.push({ role: "user", content: outSummary });
        continue;
      }

      // In Agent mode (or for runCommand/delete in Turbo mode), stop and wait for user approval in Approval Gate.
      setAiMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Action staged for your approval in the Approval Gate above (${res.action.payload.kind}).`,
        },
      ]);
      break;
    }
  };

  const handleSend = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || sending) return;

    const userMsg: AiMessage = { role: "user", content: trimmed };
    const workingHistory: AiMessage[] = [...aiMessages, userMsg];
    setAiMessages(workingHistory);
    setPrompt("");
    setSending(true);
    setError(null);

    try {
      await runAgentLoop(workingHistory);
    } catch (err) {
      setError(formatIpcError(err));
    } finally {
      setSending(false);
    }
  };

  const handleActionResolved = async (summary: string) => {
    if (!summary || sending || !workspace || mode === "chat") return;
    setSending(true);
    setError(null);
    try {
      const workingHistory: AiMessage[] = [
        ...aiMessages,
        {
          role: "user",
          content: `Approval Gate result:\n${summary.slice(0, 8000)}\n\nContinue based on this result and respond to the user.`,
        },
      ];
      await runAgentLoop(workingHistory);
    } catch (err) {
      setError(formatIpcError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="noryth-fade-slide flex h-full flex-col select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--noryth-border-subtle)] px-3">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--noryth-text-secondary)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--noryth-accent)]" />
          NORYTH AI
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Provider & Keyring Settings"
            onClick={() => setShowConfig((v) => !v)}
            className={`rounded p-1 transition-colors ${
              showConfig
                ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                : "text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Clear Conversation"
            onClick={clearAiMessages}
            className="rounded p-1 text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {showConfig && (
        <div className="noryth-fade-slide space-y-2.5 border-b border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] p-3 text-xs">
          <div className="space-y-1">
            <label className="block text-[11px] text-[var(--noryth-text-muted)]">Provider</label>
            <select
              value={config.provider}
              onChange={(e) => handleProviderChange(e.target.value as AiProviderKind)}
              className="w-full rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-elevated)] px-2 py-1 text-xs text-[var(--noryth-text-primary)] outline-none"
            >
              {PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] text-[var(--noryth-text-muted)]">Endpoint URL</label>
            <input
              value={config.baseUrl}
              onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
              onBlur={() => void persistConfig(config)}
              className="w-full rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-elevated)] px-2 py-1 font-mono text-[11px] text-[var(--noryth-text-primary)] outline-none"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] text-[var(--noryth-text-muted)]">Model</label>
              {config.provider === "ollama" && (
                <button
                  type="button"
                  onClick={() => void handleDetectOllama()}
                  className="flex items-center gap-1 text-[10px] text-[var(--noryth-accent)] hover:underline"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  Detect Local
                </button>
              )}
            </div>
            {ollamaModels.length > 0 && config.provider === "ollama" ? (
              <select
                value={config.model}
                onChange={(e) => void persistConfig({ ...config, model: e.target.value })}
                className="w-full rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-elevated)] px-2 py-1 font-mono text-xs text-[var(--noryth-text-primary)] outline-none"
              >
                {ollamaModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={config.model}
                onChange={(e) => setConfig({ ...config, model: e.target.value })}
                onBlur={() => void persistConfig(config)}
                className="w-full rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-elevated)] px-2 py-1 font-mono text-xs text-[var(--noryth-text-primary)] outline-none"
              />
            )}
          </div>

          {config.provider !== "ollama" && (
            <div className="space-y-1.5 border-t border-[var(--noryth-border-subtle)] pt-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[11px] text-[var(--noryth-text-muted)]">
                  <KeyRound className="h-3 w-3" />
                  OS Keychain
                </span>
                <span
                  className={`text-[10px] ${
                    hasApiKey ? "text-[var(--noryth-success)]" : "text-[var(--noryth-text-muted)]"
                  }`}
                >
                  {hasApiKey ? "Key saved" : "No key"}
                </span>
              </div>
              <div className="flex gap-1">
                <input
                  type="password"
                  value={apiKeyDraft}
                  onChange={(e) => setApiKeyDraft(e.target.value)}
                  placeholder="Paste API key..."
                  className="min-w-0 flex-1 rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-elevated)] px-2 py-1 text-xs text-[var(--noryth-text-primary)] outline-none"
                />
                <Button size="sm" variant="primary" onClick={() => void handleSaveKey()}>
                  Save
                </Button>
                {hasApiKey && (
                  <Button size="sm" variant="danger" onClick={() => void handleClearKey()}>
                    Clear
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="border-b border-[rgba(251,113,133,0.3)] bg-[rgba(251,113,133,0.1)] px-3 py-1.5 text-[11px] text-[var(--noryth-danger)]">
          {error}
        </div>
      )}

      <AgentSandboxDrawer
        refreshTrigger={sandboxTick}
        onActionResolved={(summary) => void handleActionResolved(summary)}
      />

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3 select-text">
        {aiMessages.length === 0 ? (
          <div className="rounded-lg border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] p-3 text-xs text-[var(--noryth-text-secondary)]">
            <p className="font-medium text-[var(--noryth-text-primary)]">
              Local-First &amp; BYOK AI
            </p>
            <p className="mt-1 text-[11px] text-[var(--noryth-text-muted)]">
              {workspace
                ? `Connected to "${workspace.name}". `
                : "Open a folder for automatic repo access. "}
              Provider: <span className="font-mono">{config.provider}</span> ({config.model}).
            </p>
          </div>
        ) : (
          aiMessages.map((msg, idx) => {
            const isToolOutput =
              msg.role === "assistant" &&
              (msg.content.startsWith("Command \"") ||
                msg.content.startsWith("Action staged for your approval"));
            return (
              <div
                key={idx}
                className={`rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "ml-6 bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                    : isToolOutput
                      ? "border-l-2 border-[var(--noryth-warning)] bg-[var(--noryth-bg-elevated)] font-mono text-[11px] text-[var(--noryth-text-secondary)]"
                      : "border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] text-[var(--noryth-text-secondary)]"
                }`}
              >
                {msg.content}
              </div>
            );
          })
        )}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-[var(--noryth-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{mode === "turbo" ? "Turbo running..." : "Thinking..."}</span>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-[var(--noryth-border-subtle)] p-2.5">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 rounded-md border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] p-0.5 text-[10px]">
            {(
              [
                { id: "chat", label: "Chat", icon: Sparkles },
                { id: "agent", label: "Agent", icon: Shield },
                { id: "turbo", label: "Turbo", icon: Flame },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                title={
                  id === "turbo"
                    ? "Turbo: auto-reads & auto-applies workspace edits (commands still require approval)"
                    : id === "agent"
                      ? "Agent: auto-reads workspace; edits & commands require approval"
                      : "Chat: Q&A only"
                }
                className={`flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors ${
                  mode === id
                    ? "bg-[var(--noryth-accent-muted)] font-medium text-[var(--noryth-text-primary)]"
                    : "text-[var(--noryth-text-muted)] hover:text-[var(--noryth-text-primary)]"
                }`}
              >
                <Icon className="h-2.5 w-2.5" />
                {label}
              </button>
            ))}
          </div>

          {config.provider === "ollama" && (
            <button
              type="button"
              title="Fast Mode disables long internal thinking on models like qwen3.5"
              onClick={() => setFastMode((v) => !v)}
              className={`flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition-colors ${
                fastMode
                  ? "bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                  : "text-[var(--noryth-text-muted)] hover:text-[var(--noryth-text-primary)]"
              }`}
            >
              <Zap className="h-2.5 w-2.5" />
              {fastMode ? "Fast" : "Think"}
            </button>
          )}
        </div>

        <div className="text-[10px] text-[var(--noryth-text-muted)]">{MODE_DESCRIPTIONS[mode]}</div>

        {mode === "turbo" && (
          <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-[var(--noryth-warning)]">
            <input
              type="checkbox"
              checked={turboAutoCommands}
              onChange={(e) => setTurboAutoCommands(e.target.checked)}
              className="h-3 w-3 accent-[var(--noryth-warning)]"
            />
            <span>Auto-run non-destructive commands</span>
          </label>
        )}

        <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-[var(--noryth-text-muted)]">
          <input
            type="checkbox"
            checked={includeRepoContext}
            onChange={(e) => setIncludeRepoContext(e.target.checked)}
            className="h-3 w-3 accent-[var(--noryth-accent)]"
          />
          <span className="truncate">
            Auto repo context{workspace ? `: ${workspace.name}` : ""}
            {activeTab ? ` + ${activeTab.name}` : ""}
          </span>
        </label>

        <div className="flex items-end gap-1.5">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={
              mode === "turbo"
                ? "Turbo Mode: ask AI to inspect & edit repo..."
                : "Ask NORYTH AI (Enter to send)..."
            }
            className="min-w-0 flex-1 resize-none rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--noryth-text-primary)] outline-none placeholder:text-[var(--noryth-text-muted)]"
          />
          <Button
            size="md"
            variant="primary"
            disabled={sending || !prompt.trim()}
            onClick={() => void handleSend()}
            title="Send"
          >
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
