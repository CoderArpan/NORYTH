use keyring::Entry;
use noryth_core::{NorythError, NorythResult};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

const KEYRING_SERVICE: &str = "dev.noryth.editor";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum AiProviderKind {
    #[default]
    Ollama,
    OpenAiCompatible,
    Anthropic,
    Gemini,
}

impl AiProviderKind {
    pub fn key_name(self) -> &'static str {
        match self {
            Self::Ollama => "ai_key_ollama",
            Self::OpenAiCompatible => "ai_key_openai_compatible",
            Self::Anthropic => "ai_key_anthropic",
            Self::Gemini => "ai_key_gemini",
        }
    }

    pub fn default_base_url(self) -> &'static str {
        match self {
            Self::Ollama => "http://localhost:11434",
            Self::OpenAiCompatible => "https://api.openai.com/v1",
            Self::Anthropic => "https://api.anthropic.com/v1",
            Self::Gemini => "https://generativelanguage.googleapis.com/v1beta",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiConfig {
    pub provider: AiProviderKind,
    pub base_url: String,
    pub model: String,
    pub temperature: f32,
}

impl Default for AiConfig {
    fn default() -> Self {
        Self {
            provider: AiProviderKind::Ollama,
            base_url: AiProviderKind::Ollama.default_base_url().to_string(),
            model: "llama3.2".to_string(),
            temperature: 0.2,
        }
    }
}

impl AiConfig {
    pub fn validated(mut self) -> NorythResult<Self> {
        let trimmed_url = self.base_url.trim().trim_end_matches('/').to_string();
        if trimmed_url.is_empty() {
            self.base_url = self.provider.default_base_url().to_string();
        } else {
            validate_endpoint_url(&trimmed_url)?;
            self.base_url = trimmed_url;
        }
        let trimmed_model = self.model.trim().to_string();
        if trimmed_model.is_empty() {
            return Err(NorythError::InvalidInput(
                "AI model name cannot be empty".to_string(),
            ));
        }
        self.model = trimmed_model;
        self.temperature = self.temperature.clamp(0.0, 2.0);
        Ok(self)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiStatus {
    pub config: AiConfig,
    pub has_api_key: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AiRole {
    System,
    User,
    Assistant,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiMessage {
    pub role: AiRole,
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiChatResponse {
    pub content: String,
    pub model: String,
    pub provider: AiProviderKind,
}

/// Validates that an AI endpoint uses HTTPS, or HTTP strictly for local loopback hosts.
pub fn validate_endpoint_url(url: &str) -> NorythResult<()> {
    let parsed = reqwest::Url::parse(url)
        .map_err(|e| NorythError::InvalidInput(format!("invalid AI endpoint URL: {e}")))?;

    match parsed.scheme() {
        "https" => Ok(()),
        "http" => {
            let host = parsed.host_str().unwrap_or_default();
            if matches!(host, "localhost" | "127.0.0.1" | "::1" | "[::1]") {
                Ok(())
            } else {
                Err(NorythError::PermissionDenied(
                    "plain HTTP AI endpoints are restricted to localhost/loopback; use HTTPS for remote hosts".to_string(),
                ))
            }
        }
        other => Err(NorythError::InvalidInput(format!(
            "unsupported AI endpoint scheme: {other}"
        ))),
    }
}

/// Persists non-secret AI provider configuration to disk.
#[derive(Debug, Clone)]
pub struct AiConfigStore {
    path: PathBuf,
}

impl AiConfigStore {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    pub fn load(&self) -> NorythResult<AiConfig> {
        if !self.path.exists() {
            return Ok(AiConfig::default());
        }
        let raw = fs::read_to_string(&self.path)?;
        let parsed: AiConfig =
            serde_json::from_str(&raw).map_err(|e| NorythError::Settings(e.to_string()))?;
        parsed.validated()
    }

    pub fn save(&self, config: AiConfig) -> NorythResult<AiConfig> {
        let validated = config.validated()?;
        if let Some(parent) = self.path.parent() {
            fs::create_dir_all(parent)?;
        }
        let json = serde_json::to_string_pretty(&validated)
            .map_err(|e| NorythError::Settings(e.to_string()))?;
        fs::write(&self.path, json)?;
        Ok(validated)
    }
}

/// OS-native keyring storage for BYOK API keys (never stored in plaintext config files).
pub struct AiKeyStore;

impl AiKeyStore {
    pub fn set_key(provider: AiProviderKind, api_key: &str) -> NorythResult<()> {
        let trimmed = api_key.trim();
        if trimmed.is_empty() {
            return Err(NorythError::InvalidInput(
                "API key cannot be empty".to_string(),
            ));
        }
        let entry = Entry::new(KEYRING_SERVICE, provider.key_name())
            .map_err(|e| NorythError::Settings(format!("keyring init failed: {e}")))?;
        entry
            .set_password(trimmed)
            .map_err(|e| NorythError::Settings(format!("keyring write failed: {e}")))
    }

    pub fn get_key(provider: AiProviderKind) -> NorythResult<Option<String>> {
        let entry = Entry::new(KEYRING_SERVICE, provider.key_name())
            .map_err(|e| NorythError::Settings(format!("keyring init failed: {e}")))?;
        match entry.get_password() {
            Ok(secret) => Ok(Some(secret)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(NorythError::Settings(format!("keyring read failed: {e}"))),
        }
    }

    pub fn has_key(provider: AiProviderKind) -> bool {
        matches!(Self::get_key(provider), Ok(Some(_)))
    }

    pub fn delete_key(provider: AiProviderKind) -> NorythResult<()> {
        let entry = Entry::new(KEYRING_SERVICE, provider.key_name())
            .map_err(|e| NorythError::Settings(format!("keyring init failed: {e}")))?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(NorythError::Settings(format!("keyring delete failed: {e}"))),
        }
    }
}

/// Local-first & BYOK AI gateway supporting Ollama, OpenAI-compatible, Anthropic, and Gemini.
pub struct AiGateway {
    client: Client,
}

impl Default for AiGateway {
    fn default() -> Self {
        Self::new()
    }
}

impl AiGateway {
    pub fn new() -> Self {
        let client = Client::builder()
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(300))
            .pool_max_idle_per_host(0)
            .no_proxy()
            .build()
            .unwrap_or_else(|_| Client::new());
        Self { client }
    }

    /// Queries local Ollama `/api/tags` for installed models.
    pub async fn list_ollama_models(&self, base_url: &str) -> NorythResult<Vec<String>> {
        let clean = base_url.trim().trim_end_matches('/');
        validate_endpoint_url(clean)?;

        #[derive(Deserialize)]
        struct TagsResponse {
            models: Vec<TagEntry>,
        }
        #[derive(Deserialize)]
        struct TagEntry {
            name: String,
        }

        let url = format!("{clean}/api/tags");
        let resp = match self.client.get(&url).send().await {
            Ok(r) => r,
            Err(e) if e.is_connect() && clean.contains("://localhost") => {
                let fallback = format!(
                    "{}/api/tags",
                    clean.replacen("://localhost", "://127.0.0.1", 1)
                );
                self.client.get(fallback).send().await.map_err(|err| {
                    NorythError::Ai(format!("Ollama request failed: {}", format_err(&err)))
                })?
            }
            Err(e) => {
                return Err(NorythError::Ai(format!(
                    "Ollama request failed: {}",
                    format_err(&e)
                )));
            }
        };

        if !resp.status().is_success() {
            return Err(NorythError::Ai(format!(
                "Ollama returned HTTP {}",
                resp.status()
            )));
        }

        let parsed: TagsResponse = resp
            .json()
            .await
            .map_err(|e| NorythError::Ai(format!("invalid Ollama response: {e}")))?;

        Ok(parsed.models.into_iter().map(|m| m.name).collect())
    }

    /// Sends a chat completion request, streaming tokens to `on_chunk` when supported.
    pub async fn chat_stream(
        &self,
        config: &AiConfig,
        api_key: Option<&str>,
        messages: &[AiMessage],
        fast_mode: bool,
        on_chunk: Arc<dyn Fn(String) + Send + Sync>,
    ) -> NorythResult<AiChatResponse> {
        if messages.is_empty() {
            return Err(NorythError::InvalidInput(
                "chat messages cannot be empty".to_string(),
            ));
        }
        validate_endpoint_url(&config.base_url)?;

        if config.provider == AiProviderKind::Ollama {
            return self
                .chat_ollama_stream(config, messages, fast_mode, on_chunk)
                .await;
        }

        let resp = self.chat(config, api_key, messages).await?;
        on_chunk(resp.content.clone());
        Ok(resp)
    }

    async fn chat_ollama_stream(
        &self,
        config: &AiConfig,
        messages: &[AiMessage],
        fast_mode: bool,
        on_chunk: Arc<dyn Fn(String) + Send + Sync>,
    ) -> NorythResult<AiChatResponse> {
        #[derive(Deserialize)]
        struct OllamaMsg {
            content: Option<String>,
        }
        #[derive(Deserialize)]
        struct OllamaChunk {
            message: Option<OllamaMsg>,
            done: Option<bool>,
        }

        let mut body = serde_json::json!({
            "model": config.model,
            "messages": messages,
            "stream": true,
            "options": { "temperature": config.temperature }
        });
        if fast_mode {
            body["think"] = serde_json::json!(false);
        }

        let url = format!("{}/api/chat", config.base_url);
        let mut resp = match self.client.post(&url).json(&body).send().await {
            Ok(r) => r,
            Err(e) if e.is_connect() && config.base_url.contains("://localhost") => {
                let fallback = format!(
                    "{}/api/chat",
                    config.base_url.replacen("://localhost", "://127.0.0.1", 1)
                );
                self.client
                    .post(fallback)
                    .json(&body)
                    .send()
                    .await
                    .map_err(|err| {
                        NorythError::Ai(format!("Ollama chat failed: {}", format_err(&err)))
                    })?
            }
            Err(e) => {
                return Err(NorythError::Ai(format!(
                    "Ollama chat failed: {}",
                    format_err(&e)
                )));
            }
        };

        if !resp.status().is_success() {
            let status = resp.status();
            let err_text = resp.text().await.unwrap_or_default();
            return Err(NorythError::Ai(format!("Ollama HTTP {status}: {err_text}")));
        }

        let mut full = String::new();
        let mut line_buf = String::new();

        while let Some(chunk) = resp
            .chunk()
            .await
            .map_err(|e| NorythError::Ai(format!("Ollama stream error: {}", format_err(&e))))?
        {
            line_buf.push_str(&String::from_utf8_lossy(&chunk));
            while let Some(nl) = line_buf.find('\n') {
                let line = line_buf[..nl].trim().to_string();
                line_buf.drain(..=nl);
                if line.is_empty() {
                    continue;
                }
                if let Ok(parsed) = serde_json::from_str::<OllamaChunk>(&line) {
                    if let Some(delta) = parsed.message.and_then(|m| m.content) {
                        if !delta.is_empty() {
                            full.push_str(&delta);
                            on_chunk(delta);
                        }
                    }
                    if parsed.done == Some(true) {
                        break;
                    }
                }
            }
        }

        Ok(AiChatResponse {
            content: full,
            model: config.model.clone(),
            provider: config.provider,
        })
    }

    /// Sends a chat completion request to the configured provider.
    pub async fn chat(
        &self,
        config: &AiConfig,
        api_key: Option<&str>,
        messages: &[AiMessage],
    ) -> NorythResult<AiChatResponse> {
        if messages.is_empty() {
            return Err(NorythError::InvalidInput(
                "chat messages cannot be empty".to_string(),
            ));
        }
        validate_endpoint_url(&config.base_url)?;

        match config.provider {
            AiProviderKind::Ollama => self.chat_ollama(config, messages).await,
            AiProviderKind::OpenAiCompatible => {
                self.chat_openai_compatible(config, api_key, messages).await
            }
            AiProviderKind::Anthropic => self.chat_anthropic(config, api_key, messages).await,
            AiProviderKind::Gemini => self.chat_gemini(config, api_key, messages).await,
        }
    }

    async fn chat_ollama(
        &self,
        config: &AiConfig,
        messages: &[AiMessage],
    ) -> NorythResult<AiChatResponse> {
        #[derive(Deserialize)]
        struct OllamaMessage {
            content: String,
        }
        #[derive(Deserialize)]
        struct OllamaResp {
            message: OllamaMessage,
        }

        let body = serde_json::json!({
            "model": config.model,
            "messages": messages,
            "stream": false,
            "options": { "temperature": config.temperature }
        });

        let url = format!("{}/api/chat", config.base_url);
        let resp = match self.client.post(&url).json(&body).send().await {
            Ok(r) => r,
            Err(e) if e.is_connect() && config.base_url.contains("://localhost") => {
                let fallback = format!(
                    "{}/api/chat",
                    config.base_url.replacen("://localhost", "://127.0.0.1", 1)
                );
                self.client
                    .post(fallback)
                    .json(&body)
                    .send()
                    .await
                    .map_err(|err| {
                        NorythError::Ai(format!("Ollama chat failed: {}", format_err(&err)))
                    })?
            }
            Err(e) => {
                return Err(NorythError::Ai(format!(
                    "Ollama chat failed: {}",
                    format_err(&e)
                )));
            }
        };

        if !resp.status().is_success() {
            let status = resp.status();
            let err_text = resp.text().await.unwrap_or_default();
            return Err(NorythError::Ai(format!("Ollama HTTP {status}: {err_text}")));
        }

        let parsed: OllamaResp = resp
            .json()
            .await
            .map_err(|e| NorythError::Ai(format!("invalid Ollama chat response: {e}")))?;

        Ok(AiChatResponse {
            content: parsed.message.content,
            model: config.model.clone(),
            provider: config.provider,
        })
    }

    async fn chat_openai_compatible(
        &self,
        config: &AiConfig,
        api_key: Option<&str>,
        messages: &[AiMessage],
    ) -> NorythResult<AiChatResponse> {
        #[derive(Deserialize)]
        struct ChoiceMsg {
            content: Option<String>,
        }
        #[derive(Deserialize)]
        struct Choice {
            message: ChoiceMsg,
        }
        #[derive(Deserialize)]
        struct OpenAiResp {
            choices: Vec<Choice>,
        }

        let body = serde_json::json!({
            "model": config.model,
            "messages": messages,
            "temperature": config.temperature
        });

        let mut req = self
            .client
            .post(format!("{}/chat/completions", config.base_url))
            .json(&body);

        if let Some(key) = api_key.filter(|k| !k.trim().is_empty()) {
            req = req.bearer_auth(key);
        }

        let resp = req.send().await.map_err(|e| {
            NorythError::Ai(format!(
                "OpenAI-compatible request failed: {}",
                format_err(&e)
            ))
        })?;

        if !resp.status().is_success() {
            let status = resp.status();
            let err_text = resp.text().await.unwrap_or_default();
            return Err(NorythError::Ai(format!(
                "OpenAI-compatible HTTP {status}: {err_text}"
            )));
        }

        let parsed: OpenAiResp = resp
            .json()
            .await
            .map_err(|e| NorythError::Settings(format!("invalid OpenAI response: {e}")))?;

        let content = parsed
            .choices
            .into_iter()
            .next()
            .and_then(|c| c.message.content)
            .unwrap_or_default();

        Ok(AiChatResponse {
            content,
            model: config.model.clone(),
            provider: config.provider,
        })
    }

    async fn chat_anthropic(
        &self,
        config: &AiConfig,
        api_key: Option<&str>,
        messages: &[AiMessage],
    ) -> NorythResult<AiChatResponse> {
        let key = api_key
            .filter(|k| !k.trim().is_empty())
            .ok_or_else(|| NorythError::PermissionDenied("Anthropic API key is not set".into()))?;

        #[derive(Deserialize)]
        struct Block {
            text: Option<String>,
        }
        #[derive(Deserialize)]
        struct AnthropicResp {
            content: Vec<Block>,
        }

        let system_prompt = messages
            .iter()
            .filter(|m| m.role == AiRole::System)
            .map(|m| m.content.as_str())
            .collect::<Vec<_>>()
            .join("\n\n");

        let non_system: Vec<&AiMessage> = messages
            .iter()
            .filter(|m| m.role != AiRole::System)
            .collect();

        let body = serde_json::json!({
            "model": config.model,
            "max_tokens": 2048,
            "temperature": config.temperature,
            "system": system_prompt,
            "messages": non_system,
        });

        let resp = self
            .client
            .post(format!("{}/messages", config.base_url))
            .header("x-api-key", key)
            .header("anthropic-version", "2023-06-01")
            .json(&body)
            .send()
            .await
            .map_err(|e| {
                NorythError::Ai(format!("Anthropic request failed: {}", format_err(&e)))
            })?;

        if !resp.status().is_success() {
            let status = resp.status();
            let err_text = resp.text().await.unwrap_or_default();
            return Err(NorythError::Ai(format!(
                "Anthropic HTTP {status}: {err_text}"
            )));
        }

        let parsed: AnthropicResp = resp
            .json()
            .await
            .map_err(|e| NorythError::Settings(format!("invalid Anthropic response: {e}")))?;

        let content = parsed
            .content
            .into_iter()
            .filter_map(|b| b.text)
            .collect::<Vec<_>>()
            .join("");

        Ok(AiChatResponse {
            content,
            model: config.model.clone(),
            provider: config.provider,
        })
    }

    async fn chat_gemini(
        &self,
        config: &AiConfig,
        api_key: Option<&str>,
        messages: &[AiMessage],
    ) -> NorythResult<AiChatResponse> {
        let key = api_key
            .filter(|k| !k.trim().is_empty())
            .ok_or_else(|| NorythError::PermissionDenied("Gemini API key is not set".into()))?;

        #[derive(Deserialize)]
        struct GeminiPart {
            text: Option<String>,
        }
        #[derive(Deserialize)]
        struct GeminiContent {
            parts: Vec<GeminiPart>,
        }
        #[derive(Deserialize)]
        struct GeminiCandidate {
            content: GeminiContent,
        }
        #[derive(Deserialize)]
        struct GeminiResp {
            candidates: Option<Vec<GeminiCandidate>>,
        }

        let contents: Vec<serde_json::Value> = messages
            .iter()
            .filter(|m| m.role != AiRole::System)
            .map(|m| {
                let role = if m.role == AiRole::Assistant {
                    "model"
                } else {
                    "user"
                };
                serde_json::json!({
                    "role": role,
                    "parts": [{ "text": m.content }]
                })
            })
            .collect();

        let system_text = messages
            .iter()
            .filter(|m| m.role == AiRole::System)
            .map(|m| m.content.as_str())
            .collect::<Vec<_>>()
            .join("\n\n");

        let mut body = serde_json::json!({
            "contents": contents,
            "generationConfig": { "temperature": config.temperature }
        });
        if !system_text.is_empty() {
            body["systemInstruction"] = serde_json::json!({
                "parts": [{ "text": system_text }]
            });
        }

        let url = format!(
            "{}/models/{}:generateContent",
            config.base_url, config.model
        );
        let resp = self
            .client
            .post(url)
            .header("x-goog-api-key", key)
            .json(&body)
            .send()
            .await
            .map_err(|e| NorythError::Ai(format!("Gemini request failed: {}", format_err(&e))))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let err_text = resp.text().await.unwrap_or_default();
            return Err(NorythError::Ai(format!("Gemini HTTP {status}: {err_text}")));
        }

        let parsed: GeminiResp = resp
            .json()
            .await
            .map_err(|e| NorythError::Settings(format!("invalid Gemini response: {e}")))?;

        let content = parsed
            .candidates
            .and_then(|c| c.into_iter().next())
            .map(|c| {
                c.content
                    .parts
                    .into_iter()
                    .filter_map(|p| p.text)
                    .collect::<Vec<_>>()
                    .join("")
            })
            .unwrap_or_default();

        Ok(AiChatResponse {
            content,
            model: config.model.clone(),
            provider: config.provider,
        })
    }
}

fn format_err(err: &dyn std::error::Error) -> String {
    let mut msg = err.to_string();
    let mut src = err.source();
    while let Some(cause) = src {
        msg.push_str(": ");
        msg.push_str(&cause.to_string());
        src = cause.source();
    }
    msg
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn endpoint_validation_blocks_remote_http_and_file_schemes() {
        assert!(validate_endpoint_url("http://localhost:11434").is_ok());
        assert!(validate_endpoint_url("http://127.0.0.1:1234/v1").is_ok());
        assert!(validate_endpoint_url("https://api.openai.com/v1").is_ok());
        assert!(validate_endpoint_url("http://example.com/v1").is_err());
        assert!(validate_endpoint_url("file:///etc/passwd").is_err());
    }

    #[test]
    fn config_validation_clamps_temperature_and_rejects_empty_model() {
        let cfg = AiConfig {
            provider: AiProviderKind::Ollama,
            base_url: "http://localhost:11434/".to_string(),
            model: "  qwen2.5-coder  ".to_string(),
            temperature: 5.0,
        }
        .validated()
        .unwrap();

        assert_eq!(cfg.base_url, "http://localhost:11434");
        assert_eq!(cfg.model, "qwen2.5-coder");
        assert_eq!(cfg.temperature, 2.0);

        let bad = AiConfig {
            model: "   ".to_string(),
            ..Default::default()
        };
        assert!(bad.validated().is_err());
    }
}
