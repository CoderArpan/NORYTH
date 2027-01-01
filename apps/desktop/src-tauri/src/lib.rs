mod commands;
mod filesystem;
mod security;
mod terminal;

use commands::{AgentState, AiState, SettingsState};
use filesystem::WorkspaceState;
use noryth_ai::{AiConfigStore, AiGateway};
use noryth_settings::SettingsStore;
use tauri::Manager;
use terminal::TerminalState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let config_dir = app
                .path()
                .app_config_dir()
                .unwrap_or_else(|_| std::env::temp_dir().join("noryth"));
            let settings_path = config_dir.join("settings.json");
            let ai_config_path = config_dir.join("ai-config.json");

            app.manage(WorkspaceState::default());
            app.manage(TerminalState::default());
            app.manage(SettingsState {
                store: SettingsStore::new(settings_path),
            });
            app.manage(AiState {
                store: AiConfigStore::new(ai_config_path),
                gateway: AiGateway::new(),
            });
            app.manage(AgentState::default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::open_workspace,
            commands::get_workspace_info,
            commands::list_workspace_tree,
            commands::read_workspace_file,
            commands::write_workspace_file,
            commands::create_workspace_file,
            commands::create_workspace_dir,
            commands::rename_workspace_entry,
            commands::delete_workspace_entry,
            commands::search_workspace_text,
            commands::get_settings,
            commands::update_settings,
            commands::list_terminal_shells,
            commands::spawn_terminal,
            commands::write_terminal,
            commands::resize_terminal,
            commands::close_terminal,
            commands::get_ai_status,
            commands::save_ai_config,
            commands::set_ai_api_key,
            commands::delete_ai_api_key,
            commands::list_ollama_models,
            commands::ai_chat,
            commands::ai_chat_stream,
            commands::agent_execute_tool,
            commands::agent_list_pending,
            commands::agent_approve_action,
            commands::agent_reject_action,
            commands::agent_get_audit_log,
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                let terminal = window.state::<TerminalState>();
                terminal.manager.close_all();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running NORYTH desktop application");
}
