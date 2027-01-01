pub use noryth_core::IpcError;
use noryth_core::NorythError;

/// Validates that terminal dimensions are within safe, non-zero bounds.
pub fn validate_terminal_size(cols: u16, rows: u16) -> Result<(u16, u16), IpcError> {
    if cols == 0 || rows == 0 || cols > 500 || rows > 200 {
        return Err(NorythError::InvalidInput(format!(
            "invalid terminal dimensions: {cols}x{rows}"
        ))
        .into());
    }
    Ok((cols, rows))
}
