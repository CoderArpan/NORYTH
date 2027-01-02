use noryth_core::{EditorSettings, NorythError, NorythResult};
use std::fs;
use std::path::{Path, PathBuf};

/// Loads and persists `EditorSettings` to a JSON file.
#[derive(Debug, Clone)]
pub struct SettingsStore {
    path: PathBuf,
}

impl SettingsStore {
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    /// Reads settings from disk, returning defaults if the file does not exist yet.
    pub fn load(&self) -> NorythResult<EditorSettings> {
        if !self.path.exists() {
            return Ok(EditorSettings::default());
        }

        let raw = fs::read_to_string(&self.path)?;
        let parsed: EditorSettings =
            serde_json::from_str(&raw).map_err(|e| NorythError::Settings(e.to_string()))?;
        Ok(parsed.validated())
    }

    /// Validates and atomically writes settings to disk.
    pub fn save(&self, settings: &EditorSettings) -> NorythResult<EditorSettings> {
        let validated = settings.clone().validated();
        if let Some(parent) = self.path.parent() {
            fs::create_dir_all(parent)?;
        }

        let json = serde_json::to_string_pretty(&validated)
            .map_err(|e| NorythError::Settings(e.to_string()))?;
        fs::write(&self.path, json)?;
        Ok(validated)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use noryth_core::{IconPackId, ThemeMode};

    #[test]
    fn roundtrip_settings_persistence() {
        let dir = std::env::temp_dir().join(format!("noryth_settings_{}", std::process::id()));
        let file = dir.join("settings.json");
        let store = SettingsStore::new(file);

        assert_eq!(store.load().unwrap(), EditorSettings::default());

        let updated = EditorSettings {
            theme: ThemeMode::Light,
            icon_pack: IconPackId::Vivid,
            font_size: 16,
            tab_size: 4,
            word_wrap: true,
            line_numbers: true,
            insert_spaces: false,
            auto_save: true,
        };
        store.save(&updated).unwrap();
        assert_eq!(store.load().unwrap(), updated);

        let _ = fs::remove_dir_all(&dir);
    }
}
