import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  CheckCircle2,
  Flame,
  KeyRound,
  Loader2,
  RefreshCw,
  Send,
  Settings2,
  Shield,
  Sparkles,
  Square,
  Terminal,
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
import { MarkdownMessage } from "./MarkdownMessage";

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
  {
    id: "antigravity",
    label: "Antigravity (agy CLI)",
    defaultUrl: "https://antigravity.google",
    defaultModel: "gemini-helium-medium",
  },
];

const ANTIGRAVITY_MODELS = [
  { id: "gemini-helium-medium", label: "Gemini Helium (Medium)" },
  { id: "gemini-helium-high", label: "Gemini Helium (High)" },
  { id: "gemini-helium-xhigh", label: "Gemini Helium (XHigh)" },
  { id: "gemini-helium-low", label: "Gemini Helium (Low)" },
  { id: "gemini-4-hydrogen-medium", label: "Gemini Hydrogen (Medium)" },
  { id: "gemini-4-hydrogen-high", label: "Gemini Hydrogen (High)" },
  { id: "gemini-4-hydrogen-xhigh", label: "Gemini Hydrogen (XHigh)" },
  { id: "gemini-4-hydrogen-low", label: "Gemini Hydrogen (Low)" },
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
  const [mode, setMode] = useState<AssistantMode>(() => {
    try {
      const saved = window.localStorage.getItem("noryth.ai.mode");
      if (saved === "chat" || saved === "agent" || saved === "turbo") {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return "agent";
  });
  const [turboAutoCommands, setTurboAutoCommands] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("noryth.ai.turboAutoCommands") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem("noryth.ai.mode", mode);
    } catch {
      // ignore storage errors
    }
  }, [mode]);

  useEffect(() => {
    try {
      window.localStorage.setItem("noryth.ai.turboAutoCommands", String(turboAutoCommands));
    } catch {
      // ignore storage errors
    }
  }, [turboAutoCommands]);
  const [sandboxTick, setSandboxTick] = useState(0);

  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agentsInstructions, setAgentsInstructions] = useState<string | null>(null);
  const [agentSteps, setAgentSteps] = useState<string[]>([]);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (!workspace || !isTauriRuntime()) {
      setAgentsInstructions(null);
      return;
    }
    let cancelled = false;
    const loadRules = async () => {
      for (const candidate of ["AGENTS.md", "CLAUDE.md"]) {
        try {
          const doc = await norythApi.readFile(candidate);
          if (!cancelled && doc.content.trim()) {
            setAgentsInstructions(doc.content.slice(0, 6000));
            return;
          }
        } catch {
          // File not present in workspace
        }
      }
      if (!cancelled) setAgentsInstructions(null);
    };
    void loadRules();
    return () => {
      cancelled = true;
    };
  }, [workspace]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    norythApi
      .getAiStatus()
      .then((status) => {
        if (!cancelled) {
          const normalizedConfig =
            status.config.provider === "antigravity" &&
            status.config.model.trim().toLowerCase() === "helium"
              ? { ...status.config, model: "gemini-helium-medium" }
              : status.config;
          setConfig(normalizedConfig);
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

    if (agentsInstructions) {
      sys.push({
        role: "system",
        content: `Workspace Agent Instructions (AGENTS.md):\n${agentsInstructions}`,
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
    cancelRef.current = false;
    setAgentSteps([]);
    const maxSteps = mode === "chat" || !workspace ? 1 : 6;
    for (let step = 0; step < maxSteps; step++) {
      if (cancelRef.current) break;
      const payload = [...buildSystemMessages(), ...workingHistory];
      const reply = await streamSingleTurn(payload);
      workingHistory.push({ role: "assistant", content: reply });

      if (cancelRef.current || mode === "chat" || !workspace) break;

      const toolReq = tryParseToolCall(reply);
      if (!toolReq) break;

      const stepLabel =
        "relativePath" in toolReq && toolReq.relativePath
          ? `${toolReq.tool} (${toolReq.relativePath})`
          : "command" in toolReq && toolReq.command
            ? `${toolReq.tool}: ${toolReq.command}`
            : toolReq.tool;
      setAgentSteps((prev) => [...prev, stepLabel]);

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
          <img
            src="/noryth-ai-logo.png"
            alt="NORYTH AI"
            className="h-4 w-4 shrink-0 object-contain"
          />
          NORYTH AI
          {agentsInstructions && (
            <span
              title="Workspace AGENTS.md instructions loaded"
              className="rounded border border-[var(--noryth-border-subtle)] bg-[var(--noryth-accent-muted)] px-1 py-0.5 font-mono text-[9px] font-normal normal-case text-[var(--noryth-accent)]"
            >
              AGENTS.md
            </span>
          )}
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
              <>
                <input
                  list={config.provider === "antigravity" ? "antigravity-models" : undefined}
                  value={config.model}
                  onChange={(e) => setConfig({ ...config, model: e.target.value })}
                  onBlur={() => void persistConfig(config)}
                  className="w-full rounded-md border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-elevated)] px-2 py-1 font-mono text-xs text-[var(--noryth-text-primary)] outline-none"
                />
                {config.provider === "antigravity" && (
                  <datalist id="antigravity-models">
                    {ANTIGRAVITY_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </datalist>
                )}
              </>
            )}
          </div>

          {config.provider !== "ollama" && config.provider !== "antigravity" && (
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
            const parsedTool = msg.role === "assistant" ? tryParseToolCall(msg.content) : null;
            if (parsedTool) {
              const target =
                "relativePath" in parsedTool && parsedTool.relativePath
                  ? parsedTool.relativePath
                  : "command" in parsedTool && parsedTool.command
                    ? parsedTool.command
                    : "query" in parsedTool && parsedTool.query
                      ? parsedTool.query
                      : "";
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-surface)] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="flex min-w-0 items-center gap-1.5 font-mono text-[var(--noryth-text-primary)]">
                    <Terminal className="h-3 w-3 shrink-0 text-[var(--noryth-accent)]" />
                    <span className="font-semibold">{parsedTool.tool}</span>
                    {target && (
                      <span className="truncate text-[var(--noryth-text-muted)]">{target}</span>
                    )}
                  </span>
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-[var(--noryth-success)]" />
                </div>
              );
            }

            const isToolOutput =
              msg.role === "assistant" &&
              (msg.content.startsWith("Command \"") ||
                msg.content.startsWith("Action staged for your approval"));
            if (msg.role === "user") {
              return (
                <div
                  key={idx}
                  className="ml-8 rounded-xl bg-[var(--noryth-bg-elevated)] px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap text-[var(--noryth-text-primary)]"
                >
                  {msg.content}
                </div>
              );
            }

            if (isToolOutput) {
              return (
                <div
                  key={idx}
                  className="whitespace-pre-wrap border-l-2 border-[var(--noryth-warning)] bg-[var(--noryth-bg-surface)] px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-[var(--noryth-text-secondary)]"
                >
                  {msg.content}
                </div>
              );
            }

            return <MarkdownMessage key={idx} content={msg.content} />;
          })
        )}
        {sending && (
          <div className="space-y-1.5 rounded-lg border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-surface)] p-2 text-xs text-[var(--noryth-text-muted)]">
            <div className="flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--noryth-accent)]" />
              <span>{mode === "turbo" ? "Turbo agent working..." : "Thinking..."}</span>
            </div>
            {agentSteps.length > 0 && (
              <div className="space-y-0.5 pl-5 font-mono text-[10px]">
                {agentSteps.map((s, i) => (
                  <div key={i} className="truncate text-[var(--noryth-text-secondary)]">
                    ✓ {s}
                  </div>
                ))}
              </div>
            )}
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
          {sending ? (
            <Button
              size="md"
              variant="danger"
              onClick={() => {
                cancelRef.current = true;
              }}
              title="Stop agent"
            >
              <Square className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              size="md"
              variant="primary"
              disabled={!prompt.trim()}
              onClick={() => void handleSend()}
              title="Send"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
