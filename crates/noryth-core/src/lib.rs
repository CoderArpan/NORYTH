use serde::{Deserialize, Serialize};
use thiserror::Error;

/// Unified domain error type for NORYTH backend operations.
#[derive(Debug, Error)]
pub enum NorythError {
    #[error("invalid path: {0}")]
    InvalidPath(String),

    #[error("path escapes workspace boundary: {0}")]
    PathTraversal(String),

    #[error("resource not found: {0}")]
    NotFound(String),

    #[error("resource already exists: {0}")]
    AlreadyExists(String),

    #[error("permission denied: {0}")]
    PermissionDenied(String),

    #[error("file exceeds maximum supported size ({size} bytes > {limit} bytes)")]
    FileTooLarge { size: u64, limit: u64 },

    #[error("file is not valid UTF-8: {0}")]
    InvalidUtf8(String),

    #[error("invalid input: {0}")]
    InvalidInput(String),

    #[error("terminal error: {0}")]
    Terminal(String),

    #[error("AI error: {0}")]
    Ai(String),

    #[error("settings error: {0}")]
    Settings(String),

    #[error("i/o error: {0}")]
    Io(#[from] std::io::Error),
}

pub type NorythResult<T> = Result<T, NorythError>;

/// Machine-readable IPC error codes shared with the TypeScript frontend.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum IpcErrorCode {
    InvalidPath,
    PathTraversal,
    NotFound,
    AlreadyExists,
    PermissionDenied,
    FileTooLarge,
    InvalidUtf8,
    InvalidInput,
    TerminalError,
    AiError,
    SettingsError,
    IoError,
}

/// Predictable, structured IPC error payload returned by all Tauri commands.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IpcError {
    pub code: IpcErrorCode,
    pub message: String,
}

impl From<NorythError> for IpcError {
    fn from(err: NorythError) -> Self {
        let code = match &err {
            NorythError::InvalidPath(_) => IpcErrorCode::InvalidPath,
            NorythError::PathTraversal(_) => IpcErrorCode::PathTraversal,
            NorythError::NotFound(_) => IpcErrorCode::NotFound,
            NorythError::AlreadyExists(_) => IpcErrorCode::AlreadyExists,
            NorythError::PermissionDenied(_) => IpcErrorCode::PermissionDenied,
            NorythError::FileTooLarge { .. } => IpcErrorCode::FileTooLarge,
            NorythError::InvalidUtf8(_) => IpcErrorCode::InvalidUtf8,
            NorythError::InvalidInput(_) => IpcErrorCode::InvalidInput,
            NorythError::Terminal(_) => IpcErrorCode::TerminalError,
            NorythError::Ai(_) => IpcErrorCode::AiError,
            NorythError::Settings(_) => IpcErrorCode::SettingsError,
            NorythError::Io(_) => IpcErrorCode::IoError,
        };
        Self {
            code,
            message: err.to_string(),
        }
    }
}

/// Supported UI themes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum ThemeMode {
    #[default]
    Dark,
    Midnight,
    Nord,
    Forest,
    Amber,
    Catppuccin,
    Rose,
    Dracula,
    Gruvbox,
    Solarized,
    Kanagawa,
    Everforest,
    Monokai,
    Zenburn,
    Vesper,
    Graphite,
    Tokyonight,
    Ayu,
    Palenight,
    Onedark,
    Githubdark,
    Nightowl,
    Cobalt,
    Moonlight,
    Oxocarbon,
    Poimandres,
    Horizon,
    Sonokai,
    Iceberg,
    Material,
    Kimbie,
    Copper,
    Light,
    Paper,
    Alabaster,
    Latte,
    Solarlight,
    Eink,
}

/// Supported file & folder icon packs.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum IconPackId {
    #[default]
    Noryth,
    Minimal,
    Symbols,
    Vivid,
    Pastel,
    Nordic,
    Amber,
    Blueprint,
    Terminal,
    Outline,
    Duotone,
    Brutalist,
    Pill,
    Eink,
    Ocean,
    Autumn,
}

/// Core editor configuration persisted across sessions.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EditorSettings {
    pub theme: ThemeMode,
    #[serde(default)]
    pub icon_pack: IconPackId,
    pub font_size: u16,
    pub tab_size: u8,
    pub word_wrap: bool,
    pub line_numbers: bool,
    pub insert_spaces: bool,
    #[serde(default)]
    pub auto_save: bool,
}

impl Default for EditorSettings {
    fn default() -> Self {
        Self {
            theme: ThemeMode::Dark,
            icon_pack: IconPackId::Noryth,
            font_size: 14,
            tab_size: 2,
            word_wrap: false,
            line_numbers: true,
            insert_spaces: true,
            auto_save: false,
        }
    }
}

impl EditorSettings {
    /// Clamps numeric settings to safe, usable bounds.
    pub fn validated(mut self) -> Self {
        self.font_size = self.font_size.clamp(10, 32);
        self.tab_size = self.tab_size.clamp(1, 8);
        self
    }
}

/// Zero-based cursor or text position.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub struct Position {
    pub line: u32,
    pub column: u32,
}

/// Text range between two positions.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub struct Range {
    pub start: Position,
    pub end: Position,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settings_validation_clamps_bounds() {
        let settings = EditorSettings {
            font_size: 4,
            tab_size: 99,
            ..Default::default()
        }
        .validated();

        assert_eq!(settings.font_size, 10);
        assert_eq!(settings.tab_size, 8);
    }
}
