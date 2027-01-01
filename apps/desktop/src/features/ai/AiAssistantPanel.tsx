import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { KeyRound, Loader2, RefreshCw, Send, Settings2, Sparkles, Trash2, Zap } from "lucide-react";
import type { AiConfig, AiMessage, AiProviderKind, AiStreamChunkEvent } from "@noryth/shared-types";
import { Button } from "@noryth/design-system";
import { formatIpcError, isTauriRuntime, norythApi } from "../../services/ipc";
import { useWorkbenchStore } from "../../stores/workbenchStore";
import { AgentSandboxDrawer } from "./AgentSandboxDrawer";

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

export function AiAssistantPanel() {
  const { tabs, activeTabPath } = useWorkbenchStore();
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
  const [includeActiveFile, setIncludeActiveFile] = useState(false);
  const [fastMode, setFastMode] = useState(true);

  const [messages, setMessages] = useState<AiMessage[]>([]);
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

  const handleSend = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || sending) return;

    const userMsg: AiMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    const streamId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setMessages([...nextHistory, { role: "assistant", content: "" }]);
    setPrompt("");
    setSending(true);
    setError(null);

    const payload: AiMessage[] = [
      {
        role: "system",
        content:
          "You are NORYTH AI, a concise, accurate software engineering assistant inside the NORYTH code editor.",
      },
    ];

    if (includeActiveFile && activeTab) {
      payload.push({
        role: "system",
        content: `Active file (${activeTab.path}, language: ${activeTab.language}):\n\`\`\`${activeTab.language}\n${activeTab.content.slice(0, 12000)}\n\`\`\``,
      });
    }

    payload.push(...nextHistory);

    let unlisten: (() => void) | null = null;
    try {
      unlisten = await listen<AiStreamChunkEvent>("ai-stream-chunk", (event) => {
        if (event.payload.streamId !== streamId) return;
        setMessages((prev) => {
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
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.role === "assistant" && !last.content) {
          updated[updated.length - 1] = { role: "assistant", content: resp.content };
        }
        return updated;
      });
    } catch (err) {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        return last && last.role === "assistant" && !last.content ? prev.slice(0, -1) : prev;
      });
      setError(formatIpcError(err));
    } finally {
      unlisten?.();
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
            onClick={() => setMessages([])}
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

      <AgentSandboxDrawer />

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3 select-text">
        {messages.length === 0 ? (
          <div className="rounded-lg border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] p-3 text-xs text-[var(--noryth-text-secondary)]">
            <p className="font-medium text-[var(--noryth-text-primary)]">
              Local-First &amp; BYOK AI
            </p>
            <p className="mt-1 text-[11px] text-[var(--noryth-text-muted)]">
              Provider: <span className="font-mono">{config.provider}</span> ({config.model}). Zero
              telemetry—API keys stay in your OS keychain.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-lg px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "ml-4 bg-[var(--noryth-accent-muted)] text-[var(--noryth-text-primary)]"
                  : "border border-[var(--noryth-border-subtle)] bg-[var(--noryth-bg-canvas)] text-[var(--noryth-text-secondary)]"
              }`}
            >
              {msg.content}
            </div>
          ))
        )}
        {sending && (
          <div className="flex items-center gap-2 text-xs text-[var(--noryth-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Thinking...</span>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-[var(--noryth-border-subtle)] p-2.5">
        <div className="flex items-center justify-between gap-2">
          {activeTab ? (
            <label className="flex min-w-0 cursor-pointer items-center gap-1.5 text-[11px] text-[var(--noryth-text-muted)]">
              <input
                type="checkbox"
                checked={includeActiveFile}
                onChange={(e) => setIncludeActiveFile(e.target.checked)}
                className="h-3 w-3 accent-[var(--noryth-accent)]"
              />
              <span className="truncate">Include: {activeTab.name}</span>
            </label>
          ) : (
            <span />
          )}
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
            placeholder="Ask NORYTH AI (Enter to send)..."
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
