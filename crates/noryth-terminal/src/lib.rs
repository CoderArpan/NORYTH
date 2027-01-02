use noryth_core::{NorythError, NorythResult};
use portable_pty::{native_pty_system, CommandBuilder, MasterPty, PtySize};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::thread;
use uuid::Uuid;

/// Maximum concurrent PTY sessions allowed per application instance.
pub const MAX_TERMINAL_SESSIONS: usize = 12;
/// Maximum bytes accepted in a single terminal `write` call (64 KiB).
pub const MAX_TERMINAL_WRITE_BYTES: usize = 64 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ShellProfile {
    pub id: String,
    pub label: String,
    pub program: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminalSessionInfo {
    pub id: String,
    pub shell: String,
    pub cwd: String,
}

pub type OutputCallback = Arc<dyn Fn(String, String) + Send + Sync>;
pub type ExitCallback = Arc<dyn Fn(String) + Send + Sync>;

struct PtySession {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn portable_pty::Child + Send + Sync>,
}

/// Discovers safe, allowlisted interactive shells available on the host OS.
pub fn list_available_shells() -> Vec<ShellProfile> {
    let mut shells = Vec::new();

    #[cfg(target_os = "windows")]
    {
        if command_exists("pwsh.exe") {
            shells.push(ShellProfile {
                id: "pwsh".to_string(),
                label: "PowerShell 7".to_string(),
                program: "pwsh.exe".to_string(),
            });
        }
        shells.push(ShellProfile {
            id: "powershell".to_string(),
            label: "Windows PowerShell".to_string(),
            program: "powershell.exe".to_string(),
        });
        let comspec = std::env::var("COMSPEC").unwrap_or_else(|_| "cmd.exe".to_string());
        shells.push(ShellProfile {
            id: "cmd".to_string(),
            label: "Command Prompt".to_string(),
            program: comspec,
        });
        let git_bash = Path::new(r"C:\Program Files\Git\bin\bash.exe");
        if git_bash.exists() {
            shells.push(ShellProfile {
                id: "git-bash".to_string(),
                label: "Git Bash".to_string(),
                program: git_bash.display().to_string(),
            });
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(default) = std::env::var("SHELL") {
            if !default.is_empty() {
                let label = Path::new(&default)
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("Default Shell")
                    .to_string();
                shells.push(ShellProfile {
                    id: "default".to_string(),
                    label,
                    program: default,
                });
            }
        }
        for (id, label, path) in [
            ("zsh", "Zsh", "/bin/zsh"),
            ("bash", "Bash", "/bin/bash"),
            ("sh", "POSIX sh", "/bin/sh"),
        ] {
            if Path::new(path).exists() && !shells.iter().any(|s| s.program == path) {
                shells.push(ShellProfile {
                    id: id.to_string(),
                    label: label.to_string(),
                    program: path.to_string(),
                });
            }
        }
    }

    shells
}

#[cfg(target_os = "windows")]
fn command_exists(name: &str) -> bool {
    std::env::var_os("PATH")
        .map(|paths| std::env::split_paths(&paths).any(|dir| dir.join(name).is_file()))
        .unwrap_or(false)
}

fn strip_windows_verbatim_prefix(path: &Path) -> std::path::PathBuf {
    #[cfg(windows)]
    {
        let s = path.to_string_lossy();
        if let Some(rest) = s.strip_prefix(r"\\?\") {
            let bytes = rest.as_bytes();
            if bytes.len() >= 3 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
                return std::path::PathBuf::from(rest);
            }
        }
    }
    path.to_path_buf()
}

fn resolve_shell_program(shell_id: Option<&str>) -> NorythResult<ShellProfile> {
    let available = list_available_shells();
    if let Some(requested) = shell_id {
        available
            .into_iter()
            .find(|s| s.id == requested)
            .ok_or_else(|| NorythError::InvalidInput(format!("unsupported shell id: {requested}")))
    } else {
        available
            .into_iter()
            .next()
            .ok_or_else(|| NorythError::Terminal("no available system shell found".to_string()))
    }
}

struct PendingSpawnGuard {
    pending: Arc<Mutex<usize>>,
}

impl Drop for PendingSpawnGuard {
    fn drop(&mut self) {
        if let Ok(mut guard) = self.pending.lock() {
            *guard = guard.saturating_sub(1);
        }
    }
}

/// Manages active PTY terminal sessions backed by `portable-pty`.
#[derive(Default)]
pub struct TerminalManager {
    sessions: Arc<Mutex<HashMap<String, PtySession>>>,
    pending_spawns: Arc<Mutex<usize>>,
}

impl TerminalManager {
    pub fn new() -> Self {
        Self {
            sessions: Arc::new(Mutex::new(HashMap::new())),
            pending_spawns: Arc::new(Mutex::new(0)),
        }
    }

    pub fn active_session_count(&self) -> usize {
        self.sessions.lock().map(|g| g.len()).unwrap_or(0)
    }

    /// Spawns a new PTY shell inside `cwd` and streams stdout/stderr via `on_output`.
    pub fn create_session(
        &self,
        cwd: &Path,
        cols: u16,
        rows: u16,
        shell_id: Option<&str>,
        on_output: OutputCallback,
        on_exit: ExitCallback,
    ) -> NorythResult<TerminalSessionInfo> {
        if !cwd.exists() || !cwd.is_dir() {
            return Err(NorythError::InvalidPath(format!(
                "terminal cwd does not exist: {}",
                cwd.display()
            )));
        }

        // Atomically reserve a session slot before spawning the PTY so concurrent callers
        // cannot race past `MAX_TERMINAL_SESSIONS`.
        {
            let sessions_guard = self
                .sessions
                .lock()
                .map_err(|_| NorythError::Terminal("session lock poisoned".to_string()))?;
            let mut pending_guard = self
                .pending_spawns
                .lock()
                .map_err(|_| NorythError::Terminal("pending spawn lock poisoned".to_string()))?;
            if sessions_guard.len() + *pending_guard >= MAX_TERMINAL_SESSIONS {
                return Err(NorythError::PermissionDenied(format!(
                    "maximum concurrent terminal sessions ({MAX_TERMINAL_SESSIONS}) reached"
                )));
            }
            *pending_guard += 1;
        }
        let _spawn_guard = PendingSpawnGuard {
            pending: Arc::clone(&self.pending_spawns),
        };

        let profile = resolve_shell_program(shell_id)?;
        let pty_system = native_pty_system();
        let pair = pty_system
            .openpty(PtySize {
                rows: rows.max(4),
                cols: cols.max(10),
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| NorythError::Terminal(e.to_string()))?;

        let mut cmd = CommandBuilder::new(&profile.program);
        // Strip Windows `\\?\` extended-length prefix for drive paths so PowerShell 5.1
        // displays a clean prompt (`PS E:\...`) instead of `Microsoft.PowerShell.Core\FileSystem::\\?\E:\...`.
        let clean_cwd = strip_windows_verbatim_prefix(cwd);
        cmd.cwd(&clean_cwd);

        let child = pair
            .slave
            .spawn_command(cmd)
            .map_err(|e| NorythError::Terminal(e.to_string()))?;

        let mut reader = pair
            .master
            .try_clone_reader()
            .map_err(|e| NorythError::Terminal(e.to_string()))?;
        let writer = pair
            .master
            .take_writer()
            .map_err(|e| NorythError::Terminal(e.to_string()))?;

        let id = Uuid::new_v4().to_string();
        let session_id = id.clone();

        let session = PtySession {
            master: pair.master,
            writer,
            child,
        };

        {
            let mut guard = self
                .sessions
                .lock()
                .map_err(|_| NorythError::Terminal("session lock poisoned".to_string()))?;
            guard.insert(id.clone(), session);
        }

        let sessions_ref = Arc::clone(&self.sessions);
        thread::spawn(move || {
            let mut buf = [0u8; 4096];
            loop {
                match reader.read(&mut buf) {
                    Ok(0) => break,
                    Ok(n) => {
                        let text = String::from_utf8_lossy(&buf[..n]).to_string();
                        on_output(session_id.clone(), text);
                    }
                    Err(_) => break,
                }
            }

            // Reap child process and clean up session entry on EOF/exit.
            let removed = sessions_ref
                .lock()
                .ok()
                .and_then(|mut guard| guard.remove(&session_id));
            if let Some(mut session) = removed {
                let _ = session.child.wait();
            }
            on_exit(session_id);
        });

        Ok(TerminalSessionInfo {
            id,
            shell: profile.label,
            cwd: cwd.display().to_string(),
        })
    }

    pub fn write(&self, session_id: &str, data: &str) -> NorythResult<()> {
        if data.len() > MAX_TERMINAL_WRITE_BYTES {
            return Err(NorythError::InvalidInput(format!(
                "terminal input exceeds {MAX_TERMINAL_WRITE_BYTES} bytes"
            )));
        }
        let mut guard = self
            .sessions
            .lock()
            .map_err(|_| NorythError::Terminal("session lock poisoned".to_string()))?;
        let session = guard
            .get_mut(session_id)
            .ok_or_else(|| NorythError::NotFound(format!("terminal session {session_id}")))?;
        session
            .writer
            .write_all(data.as_bytes())
            .map_err(|e| NorythError::Terminal(e.to_string()))?;
        session
            .writer
            .flush()
            .map_err(|e| NorythError::Terminal(e.to_string()))?;
        Ok(())
    }

    pub fn resize(&self, session_id: &str, cols: u16, rows: u16) -> NorythResult<()> {
        let guard = self
            .sessions
            .lock()
            .map_err(|_| NorythError::Terminal("session lock poisoned".to_string()))?;
        let session = guard
            .get(session_id)
            .ok_or_else(|| NorythError::NotFound(format!("terminal session {session_id}")))?;
        session
            .master
            .resize(PtySize {
                rows: rows.max(4),
                cols: cols.max(10),
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| NorythError::Terminal(e.to_string()))?;
        Ok(())
    }

    pub fn close(&self, session_id: &str) -> NorythResult<()> {
        let mut guard = self
            .sessions
            .lock()
            .map_err(|_| NorythError::Terminal("session lock poisoned".to_string()))?;
        if let Some(mut session) = guard.remove(session_id) {
            let _ = session.child.kill();
            let _ = session.child.wait();
        }
        Ok(())
    }

    pub fn close_all(&self) {
        if let Ok(mut guard) = self.sessions.lock() {
            for (_, mut session) in guard.drain() {
                let _ = session.child.kill();
                let _ = session.child.wait();
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;
    use std::time::Duration;

    #[test]
    fn discovers_available_shells_and_rejects_unknown_shell() {
        let shells = list_available_shells();
        assert!(!shells.is_empty());
        assert!(resolve_shell_program(Some("not_a_real_shell")).is_err());

        let manager = TerminalManager::new();
        let oversized = "x".repeat(MAX_TERMINAL_WRITE_BYTES + 1);
        assert!(matches!(
            manager.write("missing", &oversized),
            Err(NorythError::InvalidInput(_))
        ));
    }

    #[test]
    fn spawns_and_closes_real_pty_session() {
        let manager = TerminalManager::new();
        let cwd = std::env::temp_dir();
        let (tx, rx) = mpsc::channel::<String>();

        let info = manager
            .create_session(
                &cwd,
                80,
                24,
                None,
                Arc::new(move |_id, data| {
                    let _ = tx.send(data);
                }),
                Arc::new(|_id| {}),
            )
            .unwrap();

        assert!(!info.id.is_empty());
        manager.write(&info.id, "echo NORYTH_PTY_OK\r\n").unwrap();
        manager.resize(&info.id, 100, 30).unwrap();

        let mut collected = String::new();
        for _ in 0..25 {
            if let Ok(chunk) = rx.recv_timeout(Duration::from_millis(200)) {
                collected.push_str(&chunk);
                if collected.contains("NORYTH_PTY_OK") {
                    break;
                }
            }
        }

        manager.close(&info.id).unwrap();
        assert_eq!(manager.active_session_count(), 0);
        assert!(
            collected.contains("NORYTH_PTY_OK"),
            "expected PTY output to contain marker, got: {collected}"
        );
    }
}
