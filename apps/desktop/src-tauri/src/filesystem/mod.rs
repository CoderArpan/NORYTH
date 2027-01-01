use crate::security::IpcError;
use noryth_core::NorythError;
use noryth_filesystem::WorkspaceFs;
use std::path::Path;
use std::sync::Mutex;

#[derive(Default)]
pub struct WorkspaceState {
    inner: Mutex<Option<WorkspaceFs>>,
}

impl WorkspaceState {
    pub fn set_workspace(&self, path: &Path) -> Result<noryth_filesystem::WorkspaceInfo, IpcError> {
        let fs = WorkspaceFs::open(path)?;
        let info = fs.info();
        let mut guard = self
            .inner
            .lock()
            .map_err(|_| NorythError::InvalidInput("workspace lock poisoned".to_string()))?;
        *guard = Some(fs);
        Ok(info)
    }

    pub fn with_workspace<T, F>(&self, f: F) -> Result<T, IpcError>
    where
        F: FnOnce(&WorkspaceFs) -> noryth_core::NorythResult<T>,
    {
        let guard = self
            .inner
            .lock()
            .map_err(|_| NorythError::InvalidInput("workspace lock poisoned".to_string()))?;
        let ws = guard
            .as_ref()
            .ok_or_else(|| NorythError::NotFound("no workspace is currently open".to_string()))?;
        f(ws).map_err(IpcError::from)
    }

    pub fn info(&self) -> Result<Option<noryth_filesystem::WorkspaceInfo>, IpcError> {
        let guard = self
            .inner
            .lock()
            .map_err(|_| NorythError::InvalidInput("workspace lock poisoned".to_string()))?;
        Ok(guard.as_ref().map(|ws| ws.info()))
    }
}
