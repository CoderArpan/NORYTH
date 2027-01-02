use noryth_core::{NorythError, NorythResult};
use noryth_language::{detect_language, LanguageId};
use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};

/// Maximum file size (10 MiB) allowed for editor read/write operations.
pub const MAX_FILE_SIZE_BYTES: u64 = 10 * 1024 * 1024;
/// Maximum file size (1 MiB) scanned per file during workspace text search.
pub const MAX_SEARCH_FILE_BYTES: u64 = 1024 * 1024;
/// Maximum number of files scanned during a single workspace text search.
pub const MAX_SEARCH_FILES: usize = 2_000;
/// Maximum total bytes read across all files during a single workspace text search (32 MiB).
pub const MAX_SEARCH_TOTAL_BYTES: u64 = 32 * 1024 * 1024;
/// Maximum directory traversal depth during workspace text search.
pub const MAX_SEARCH_DEPTH: usize = 16;
/// Maximum directory entries returned in a single tree scan to protect UI responsiveness.
pub const MAX_TREE_ENTRIES: usize = 5_000;

const IGNORED_DIRS: &[&str] = &[".git", "node_modules", "target", ".next", "dist"];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SearchMatch {
    pub path: String,
    pub line: usize,
    pub column: usize,
    pub line_text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SearchResult {
    pub matches: Vec<SearchMatch>,
    pub files_searched: usize,
    pub truncated: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileNode {
    pub name: String,
    /// Normalized workspace-relative path using forward slashes.
    pub path: String,
    pub is_dir: bool,
    pub children: Option<Vec<FileNode>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileDocument {
    pub path: String,
    pub name: String,
    pub content: String,
    pub language: LanguageId,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceInfo {
    pub name: String,
    pub root_path: String,
}

/// Workspace-scoped filesystem service with strict path traversal protection.
#[derive(Debug, Clone)]
pub struct WorkspaceFs {
    root: PathBuf,
}

impl WorkspaceFs {
    /// Opens an existing directory as a workspace root, canonicalizing its path.
    pub fn open(root: &Path) -> NorythResult<Self> {
        if !root.exists() {
            return Err(NorythError::NotFound(root.display().to_string()));
        }
        if !root.is_dir() {
            return Err(NorythError::InvalidPath(format!(
                "{} is not a directory",
                root.display()
            )));
        }
        let canonical = root.canonicalize()?;
        Ok(Self { root: canonical })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn info(&self) -> WorkspaceInfo {
        let name = self
            .root
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|n| !n.is_empty())
            .unwrap_or("Workspace")
            .to_string();

        WorkspaceInfo {
            name,
            root_path: self.root.display().to_string(),
        }
    }

    /// Resolves a workspace-relative path safely, rejecting traversal, absolute paths,
    /// drive prefixes, and symlink escapes outside `self.root`.
    pub fn resolve_existing(&self, relative: &str) -> NorythResult<PathBuf> {
        let rel = validate_relative_path(relative)?;
        let candidate = self.root.join(&rel);
        if !candidate.exists() {
            return Err(NorythError::NotFound(relative.to_string()));
        }
        let canonical = candidate.canonicalize()?;
        if !canonical.starts_with(&self.root) {
            return Err(NorythError::PathTraversal(relative.to_string()));
        }
        Ok(canonical)
    }

    /// Resolves a workspace-relative path for a target that does not yet exist.
    pub fn resolve_new(&self, relative: &str) -> NorythResult<PathBuf> {
        let rel = validate_relative_path(relative)?;
        let file_name = rel
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| NorythError::InvalidPath(relative.to_string()))?;

        if file_name.is_empty() || file_name == "." || file_name == ".." {
            return Err(NorythError::InvalidPath(relative.to_string()));
        }

        let parent_rel = rel.parent().unwrap_or_else(|| Path::new(""));
        let parent_abs = if parent_rel.as_os_str().is_empty() {
            self.root.clone()
        } else {
            let p = self.root.join(parent_rel);
            if !p.exists() {
                return Err(NorythError::NotFound(parent_rel.display().to_string()));
            }
            let canonical_parent = p.canonicalize()?;
            if !canonical_parent.starts_with(&self.root) {
                return Err(NorythError::PathTraversal(relative.to_string()));
            }
            canonical_parent
        };

        Ok(parent_abs.join(file_name))
    }

    /// Lists the workspace file tree up to `max_depth` levels.
    pub fn list_tree(&self, max_depth: usize) -> NorythResult<Vec<FileNode>> {
        let mut count = 0usize;
        self.read_dir_recursive(&self.root, Path::new(""), 0, max_depth, &mut count)
    }

    fn read_dir_recursive(
        &self,
        abs_dir: &Path,
        rel_dir: &Path,
        depth: usize,
        max_depth: usize,
        count: &mut usize,
    ) -> NorythResult<Vec<FileNode>> {
        if depth > max_depth || *count >= MAX_TREE_ENTRIES {
            return Ok(Vec::new());
        }

        let mut nodes = Vec::new();
        let entries = fs::read_dir(abs_dir)?;

        for entry_res in entries {
            if *count >= MAX_TREE_ENTRIES {
                break;
            }
            let entry = entry_res?;
            let file_type = entry.file_type()?;
            let name = entry.file_name().to_string_lossy().to_string();
            let is_dir = file_type.is_dir();

            if is_dir && IGNORED_DIRS.contains(&name.as_str()) {
                continue;
            }

            // Skip symlinks that escape the workspace root.
            if file_type.is_symlink() {
                if let Ok(canon) = entry.path().canonicalize() {
                    if !canon.starts_with(&self.root) {
                        continue;
                    }
                } else {
                    continue;
                }
            }

            *count += 1;
            let rel_path = if rel_dir.as_os_str().is_empty() {
                PathBuf::from(&name)
            } else {
                rel_dir.join(&name)
            };

            let children = if is_dir && depth < max_depth {
                Some(self.read_dir_recursive(
                    &entry.path(),
                    &rel_path,
                    depth + 1,
                    max_depth,
                    count,
                )?)
            } else if is_dir {
                Some(Vec::new())
            } else {
                None
            };

            nodes.push(FileNode {
                name,
                path: normalize_rel(&rel_path),
                is_dir,
                children,
            });
        }

        nodes.sort_by(|a, b| match (a.is_dir, b.is_dir) {
            (true, false) => Ordering::Less,
            (false, true) => Ordering::Greater,
            _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
        });

        Ok(nodes)
    }

    /// Walks each component from `self.root` verifying no component is a symlink
    /// escaping the workspace, reducing symlink-swap TOCTOU exposure.
    fn verify_no_escaping_symlinks(&self, rel: &Path) -> NorythResult<PathBuf> {
        let mut current = self.root.clone();
        for comp in rel.components() {
            if let Component::Normal(part) = comp {
                current.push(part);
                if let Ok(meta) = fs::symlink_metadata(&current) {
                    if meta.file_type().is_symlink() {
                        let target = current.canonicalize()?;
                        if !target.starts_with(&self.root) {
                            return Err(NorythError::PathTraversal(rel.display().to_string()));
                        }
                    }
                }
            }
        }
        Ok(current)
    }

    pub fn read_file(&self, relative: &str) -> NorythResult<FileDocument> {
        let rel = validate_relative_path(relative)?;
        let abs = self.resolve_existing(relative)?;
        self.verify_no_escaping_symlinks(&rel)?;

        let file = open_relative_beneath_root(&self.root, &rel, OpenMode::ReadOnly)?;
        let metadata = file.metadata()?;
        if metadata.is_dir() {
            return Err(NorythError::InvalidPath(format!(
                "{relative} is a directory"
            )));
        }
        if metadata.file_type().is_symlink() {
            return Err(NorythError::PathTraversal(relative.to_string()));
        }

        // Bounded read: never allocate more than MAX_FILE_SIZE_BYTES + 1 even if file grows concurrently.
        let mut bytes = Vec::with_capacity((metadata.len().min(MAX_FILE_SIZE_BYTES)) as usize);
        let mut limited = file.take(MAX_FILE_SIZE_BYTES + 1);
        limited.read_to_end(&mut bytes)?;

        if bytes.len() as u64 > MAX_FILE_SIZE_BYTES {
            return Err(NorythError::FileTooLarge {
                size: bytes.len() as u64,
                limit: MAX_FILE_SIZE_BYTES,
            });
        }

        let size_bytes = bytes.len() as u64;
        let content =
            String::from_utf8(bytes).map_err(|_| NorythError::InvalidUtf8(relative.to_string()))?;

        let name = abs
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or(relative)
            .to_string();

        Ok(FileDocument {
            path: normalize_rel(Path::new(relative)),
            name,
            content,
            language: detect_language(&abs),
            size_bytes,
        })
    }

    pub fn write_file(&self, relative: &str, content: &str) -> NorythResult<u64> {
        let byte_len = content.len() as u64;
        if byte_len > MAX_FILE_SIZE_BYTES {
            return Err(NorythError::FileTooLarge {
                size: byte_len,
                limit: MAX_FILE_SIZE_BYTES,
            });
        }

        let rel = validate_relative_path(relative)?;
        if self.root.join(&rel).exists() {
            self.resolve_existing(relative)?;
        } else {
            self.resolve_new(relative)?;
        }
        self.verify_no_escaping_symlinks(&rel)?;

        let mut file: File = open_relative_beneath_root(&self.root, &rel, OpenMode::WriteTruncate)?;
        if file.metadata()?.file_type().is_symlink() {
            return Err(NorythError::PathTraversal(relative.to_string()));
        }
        file.write_all(content.as_bytes())?;
        file.sync_data()?;
        Ok(byte_len)
    }

    pub fn create_file(&self, relative: &str) -> NorythResult<FileNode> {
        let rel = validate_relative_path(relative)?;
        let abs = self.resolve_new(relative)?;
        self.verify_no_escaping_symlinks(&rel)?;

        match open_relative_beneath_root(&self.root, &rel, OpenMode::CreateNew) {
            Ok(_) => {}
            Err(NorythError::Io(e)) if e.kind() == std::io::ErrorKind::AlreadyExists => {
                return Err(NorythError::AlreadyExists(relative.to_string()));
            }
            Err(e) => return Err(e),
        }

        let name = abs
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();
        Ok(FileNode {
            name,
            path: normalize_rel(Path::new(relative)),
            is_dir: false,
            children: None,
        })
    }

    pub fn create_dir(&self, relative: &str) -> NorythResult<FileNode> {
        let abs = self.resolve_new(relative)?;
        if abs.exists() {
            return Err(NorythError::AlreadyExists(relative.to_string()));
        }
        fs::create_dir(&abs)?;
        let name = abs
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_string();
        Ok(FileNode {
            name,
            path: normalize_rel(Path::new(relative)),
            is_dir: true,
            children: Some(Vec::new()),
        })
    }

    pub fn rename(&self, from_relative: &str, to_relative: &str) -> NorythResult<String> {
        let from_abs = self.resolve_existing(from_relative)?;
        let to_abs = self.resolve_new(to_relative)?;
        if to_abs.exists() {
            return Err(NorythError::AlreadyExists(to_relative.to_string()));
        }
        fs::rename(&from_abs, &to_abs)?;
        Ok(normalize_rel(Path::new(to_relative)))
    }

    pub fn delete(&self, relative: &str) -> NorythResult<()> {
        let abs = self.resolve_existing(relative)?;
        if abs == self.root {
            return Err(NorythError::PermissionDenied(
                "cannot delete workspace root".to_string(),
            ));
        }
        if abs.is_dir() {
            fs::remove_dir_all(&abs)?;
        } else {
            fs::remove_file(&abs)?;
        }
        Ok(())
    }

    /// Searches UTF-8 text files in the workspace for `query` with bounded per-file reads.
    pub fn search_text(
        &self,
        query: &str,
        case_sensitive: bool,
        max_results: usize,
    ) -> NorythResult<SearchResult> {
        self.search_text_filtered(query, case_sensitive, max_results, &|_| false)
    }

    /// Searches UTF-8 text files in the workspace while skipping any relative path where `should_skip` returns true.
    pub fn search_text_filtered<F>(
        &self,
        query: &str,
        case_sensitive: bool,
        max_results: usize,
        should_skip: &F,
    ) -> NorythResult<SearchResult>
    where
        F: Fn(&str) -> bool,
    {
        let trimmed = query.trim();
        if trimmed.is_empty() {
            return Err(NorythError::InvalidInput(
                "search query cannot be empty".to_string(),
            ));
        }

        let limit = max_results.clamp(1, 500);
        let needle = if case_sensitive {
            trimmed.to_string()
        } else {
            trimmed.to_lowercase()
        };

        let mut matches = Vec::new();
        let mut files_searched = 0usize;
        let mut total_bytes_read = 0u64;
        let mut truncated = false;

        self.search_dir_recursive(
            &self.root,
            Path::new(""),
            0,
            &needle,
            case_sensitive,
            limit,
            should_skip,
            &mut matches,
            &mut files_searched,
            &mut total_bytes_read,
            &mut truncated,
        )?;

        Ok(SearchResult {
            matches,
            files_searched,
            truncated,
        })
    }

    #[allow(clippy::too_many_arguments)]
    fn search_dir_recursive<F>(
        &self,
        abs_dir: &Path,
        rel_dir: &Path,
        depth: usize,
        needle: &str,
        case_sensitive: bool,
        limit: usize,
        should_skip: &F,
        matches: &mut Vec<SearchMatch>,
        files_searched: &mut usize,
        total_bytes_read: &mut u64,
        truncated: &mut bool,
    ) -> NorythResult<()>
    where
        F: Fn(&str) -> bool,
    {
        if *truncated || depth > MAX_SEARCH_DEPTH {
            if depth > MAX_SEARCH_DEPTH {
                *truncated = true;
            }
            return Ok(());
        }

        let entries = fs::read_dir(abs_dir)?;
        for entry_res in entries {
            if matches.len() >= limit
                || *files_searched >= MAX_SEARCH_FILES
                || *total_bytes_read >= MAX_SEARCH_TOTAL_BYTES
            {
                *truncated = true;
                break;
            }
            let entry = entry_res?;
            let file_type = entry.file_type()?;
            if file_type.is_symlink() {
                continue;
            }

            let name = entry.file_name().to_string_lossy().to_string();
            let rel_path = if rel_dir.as_os_str().is_empty() {
                PathBuf::from(&name)
            } else {
                rel_dir.join(&name)
            };

            let rel_str = rel_path.to_string_lossy().replace('\\', "/");
            if should_skip(&rel_str) {
                continue;
            }

            if file_type.is_dir() {
                if IGNORED_DIRS.contains(&name.as_str()) {
                    continue;
                }
                self.search_dir_recursive(
                    &entry.path(),
                    &rel_path,
                    depth + 1,
                    needle,
                    case_sensitive,
                    limit,
                    should_skip,
                    matches,
                    files_searched,
                    total_bytes_read,
                    truncated,
                )?;
            } else if file_type.is_file() {
                let mut opts = OpenOptions::new();
                opts.read(true);
                apply_no_follow_flags(&mut opts);
                let Ok(file) = opts.open(entry.path()) else {
                    continue;
                };
                let mut buf = Vec::new();
                if file
                    .take(MAX_SEARCH_FILE_BYTES + 1)
                    .read_to_end(&mut buf)
                    .is_err()
                {
                    continue;
                }
                *total_bytes_read += buf.len() as u64;
                if buf.len() as u64 > MAX_SEARCH_FILE_BYTES || buf.contains(&0) {
                    continue;
                }
                let Ok(text) = String::from_utf8(buf) else {
                    continue;
                };

                *files_searched += 1;
                let rel_str = normalize_rel(&rel_path);

                for (idx, line) in text.lines().enumerate() {
                    let found_col = if case_sensitive {
                        line.find(needle)
                    } else {
                        line.to_lowercase().find(needle)
                    };

                    if let Some(byte_col) = found_col {
                        let preview = line.trim();
                        let truncated_line: String = preview.chars().take(180).collect();
                        matches.push(SearchMatch {
                            path: rel_str.clone(),
                            line: idx + 1,
                            column: byte_col + 1,
                            line_text: truncated_line,
                        });
                        if matches.len() >= limit {
                            *truncated = true;
                            break;
                        }
                    }
                }
            }
        }

        Ok(())
    }
}

#[derive(Clone, Copy)]
enum OpenMode {
    ReadOnly,
    WriteTruncate,
    CreateNew,
}

/// Opens a workspace-relative path using handle-relative traversal (`openat` + `O_NOFOLLOW`
/// per directory component on Unix; `FILE_FLAG_OPEN_REPARSE_POINT` on Windows) to mitigate
/// parent-directory and leaf-component symlink TOCTOU races.
fn open_relative_beneath_root(root: &Path, rel: &Path, mode: OpenMode) -> NorythResult<File> {
    #[cfg(unix)]
    {
        use std::ffi::CString;
        use std::os::unix::ffi::OsStrExt;
        use std::os::unix::io::FromRawFd;

        let components: Vec<&std::ffi::OsStr> = rel
            .components()
            .filter_map(|c| match c {
                std::path::Component::Normal(s) => Some(s),
                _ => None,
            })
            .collect();
        if components.is_empty() {
            return Err(NorythError::InvalidPath("empty relative path".to_string()));
        }

        let root_c = CString::new(root.as_os_str().as_bytes())
            .map_err(|_| NorythError::InvalidPath("invalid root path".to_string()))?;
        let mut dir_fd = unsafe {
            libc::open(
                root_c.as_ptr(),
                libc::O_RDONLY | libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC,
            )
        };
        if dir_fd < 0 {
            return Err(std::io::Error::last_os_error().into());
        }

        for dir_comp in &components[..components.len() - 1] {
            let c_comp = CString::new(dir_comp.as_bytes())
                .map_err(|_| NorythError::InvalidPath("invalid path component".to_string()))?;
            let next_fd = unsafe {
                libc::openat(
                    dir_fd,
                    c_comp.as_ptr(),
                    libc::O_RDONLY | libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC,
                )
            };
            unsafe { libc::close(dir_fd) };
            if next_fd < 0 {
                return Err(std::io::Error::last_os_error().into());
            }
            dir_fd = next_fd;
        }

        let leaf_c = CString::new(components[components.len() - 1].as_bytes())
            .map_err(|_| NorythError::InvalidPath("invalid filename".to_string()))?;
        let flags = match mode {
            OpenMode::ReadOnly => libc::O_RDONLY | libc::O_NOFOLLOW | libc::O_CLOEXEC,
            OpenMode::WriteTruncate => {
                libc::O_WRONLY | libc::O_CREAT | libc::O_TRUNC | libc::O_NOFOLLOW | libc::O_CLOEXEC
            }
            OpenMode::CreateNew => {
                libc::O_WRONLY | libc::O_CREAT | libc::O_EXCL | libc::O_NOFOLLOW | libc::O_CLOEXEC
            }
        };
        let file_fd = unsafe { libc::openat(dir_fd, leaf_c.as_ptr(), flags, 0o666) };
        unsafe { libc::close(dir_fd) };
        if file_fd < 0 {
            return Err(std::io::Error::last_os_error().into());
        }
        Ok(unsafe { File::from_raw_fd(file_fd) })
    }

    #[cfg(not(unix))]
    {
        let abs = root.join(rel);
        let mut opts = OpenOptions::new();
        match mode {
            OpenMode::ReadOnly => {
                opts.read(true);
            }
            OpenMode::WriteTruncate => {
                opts.write(true).create(true).truncate(true);
            }
            OpenMode::CreateNew => {
                opts.write(true).create_new(true);
            }
        }
        apply_no_follow_flags(&mut opts);
        Ok(opts.open(abs)?)
    }
}

fn apply_no_follow_flags(opts: &mut OpenOptions) {
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        // FILE_FLAG_OPEN_REPARSE_POINT prevents silently following a swapped reparse point.
        opts.custom_flags(0x0020_0000);
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.custom_flags(libc::O_NOFOLLOW);
    }
}

fn validate_relative_path(relative: &str) -> NorythResult<PathBuf> {
    if relative.is_empty() || relative.chars().any(|c| c == '\0' || c.is_control()) {
        return Err(NorythError::InvalidPath(
            "empty or control-character path".to_string(),
        ));
    }

    let path = Path::new(relative);
    if path.is_absolute() {
        return Err(NorythError::PathTraversal(relative.to_string()));
    }

    let mut clean = PathBuf::new();
    for comp in path.components() {
        match comp {
            Component::Normal(part) => {
                let name = part.to_string_lossy();
                if is_reserved_windows_name(&name) {
                    return Err(NorythError::InvalidPath(format!(
                        "reserved OS filename: {name}"
                    )));
                }
                clean.push(part);
            }
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(NorythError::PathTraversal(relative.to_string()));
            }
        }
    }

    if clean.as_os_str().is_empty() {
        return Err(NorythError::InvalidPath(relative.to_string()));
    }

    Ok(clean)
}

fn is_reserved_windows_name(name: &str) -> bool {
    let stem = name.split('.').next().unwrap_or(name).to_ascii_uppercase();
    matches!(
        stem.as_str(),
        "CON"
            | "PRN"
            | "AUX"
            | "NUL"
            | "COM1"
            | "COM2"
            | "COM3"
            | "COM4"
            | "COM5"
            | "COM6"
            | "COM7"
            | "COM8"
            | "COM9"
            | "LPT1"
            | "LPT2"
            | "LPT3"
            | "LPT4"
            | "LPT5"
            | "LPT6"
            | "LPT7"
            | "LPT8"
            | "LPT9"
    )
}

fn normalize_rel(path: &Path) -> String {
    path.components()
        .filter_map(|c| match c {
            Component::Normal(s) => Some(s.to_string_lossy().to_string()),
            _ => None,
        })
        .collect::<Vec<_>>()
        .join("/")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_workspace(suffix: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("noryth_fs_{suffix}_{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn rejects_path_traversal_and_absolute_paths() {
        let root = make_temp_workspace("traversal");
        let ws = WorkspaceFs::open(&root).unwrap();

        assert!(matches!(
            ws.resolve_new("../escape.txt"),
            Err(NorythError::PathTraversal(_))
        ));
        assert!(matches!(
            ws.resolve_new("sub/../../escape.txt"),
            Err(NorythError::PathTraversal(_))
        ));
        assert!(matches!(
            ws.resolve_new("/etc/passwd"),
            Err(NorythError::PathTraversal(_))
        ));
        assert!(matches!(
            ws.resolve_new("CON.txt"),
            Err(NorythError::InvalidPath(_))
        ));
        assert!(matches!(
            ws.rename("nonexistent", "../escape.txt"),
            Err(NorythError::NotFound(_)) | Err(NorythError::PathTraversal(_))
        ));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn crud_operations_and_tree_listing() {
        let root = make_temp_workspace("crud");
        let ws = WorkspaceFs::open(&root).unwrap();

        ws.create_dir("src").unwrap();
        ws.create_file("src/main.rs").unwrap();
        ws.write_file("src/main.rs", "fn main() {}").unwrap();

        let doc = ws.read_file("src/main.rs").unwrap();
        assert_eq!(doc.content, "fn main() {}");
        assert_eq!(doc.language, LanguageId::Rust);

        let tree = ws.list_tree(4).unwrap();
        assert_eq!(tree.len(), 1);
        assert_eq!(tree[0].name, "src");
        assert!(tree[0].is_dir);
        assert_eq!(tree[0].children.as_ref().unwrap()[0].path, "src/main.rs");

        let renamed = ws.rename("src/main.rs", "src/lib.rs").unwrap();
        assert_eq!(renamed, "src/lib.rs");
        assert!(ws.read_file("src/main.rs").is_err());
        assert_eq!(ws.read_file("src/lib.rs").unwrap().content, "fn main() {}");

        ws.delete("src/lib.rs").unwrap();
        assert!(ws.read_file("src/lib.rs").is_err());

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn bounded_read_rejects_oversized_file() {
        let root = make_temp_workspace("oversized");
        let ws = WorkspaceFs::open(&root).unwrap();

        let big_path = root.join("huge.txt");
        let mut f = File::create(&big_path).unwrap();
        let chunk = vec![b'a'; 1024 * 1024];
        for _ in 0..11 {
            f.write_all(&chunk).unwrap();
        }
        drop(f);

        assert!(matches!(
            ws.read_file("huge.txt"),
            Err(NorythError::FileTooLarge { .. })
        ));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn search_text_finds_matches_and_respects_case() {
        let root = make_temp_workspace("search");
        let ws = WorkspaceFs::open(&root).unwrap();

        ws.create_dir("src").unwrap();
        ws.create_file("src/lib.rs").unwrap();
        ws.write_file("src/lib.rs", "fn NorythCore() {}\nlet noryth = 1;\n")
            .unwrap();

        let insensitive = ws.search_text("noryth", false, 50).unwrap();
        assert_eq!(insensitive.matches.len(), 2);
        assert_eq!(insensitive.matches[0].path, "src/lib.rs");
        assert_eq!(insensitive.matches[0].line, 1);

        let sensitive = ws.search_text("NorythCore", true, 50).unwrap();
        assert_eq!(sensitive.matches.len(), 1);
        assert_eq!(sensitive.matches[0].line, 1);

        assert!(ws.search_text("   ", false, 50).is_err());

        let _ = fs::remove_dir_all(&root);
    }
}
