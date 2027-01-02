use serde::{Deserialize, Serialize};
use std::path::Path;

/// Canonical language identifiers understood by NORYTH's editor layer.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LanguageId {
    Rust,
    TypeScript,
    Tsx,
    JavaScript,
    Jsx,
    Python,
    Go,
    Cpp,
    Java,
    Csharp,
    Kotlin,
    Scala,
    Dart,
    Objectivec,
    Swift,
    Ruby,
    Lua,
    Perl,
    R,
    Haskell,
    Clojure,
    Erlang,
    Julia,
    Groovy,
    Php,
    Sql,
    Json,
    Markdown,
    Html,
    Css,
    Xml,
    Toml,
    Yaml,
    Shell,
    Powershell,
    Dockerfile,
    Cmake,
    Protobuf,
    Properties,
    Diff,
    Nginx,
    Latex,
    Plaintext,
}

impl LanguageId {
    /// Human-readable display name for the status bar.
    pub fn display_name(self) -> &'static str {
        match self {
            Self::Rust => "Rust",
            Self::TypeScript => "TypeScript",
            Self::Tsx => "TypeScript React",
            Self::JavaScript => "JavaScript",
            Self::Jsx => "JavaScript React",
            Self::Python => "Python",
            Self::Go => "Go",
            Self::Cpp => "C / C++",
            Self::Java => "Java",
            Self::Csharp => "C#",
            Self::Kotlin => "Kotlin",
            Self::Scala => "Scala",
            Self::Dart => "Dart",
            Self::Objectivec => "Objective-C",
            Self::Swift => "Swift",
            Self::Ruby => "Ruby",
            Self::Lua => "Lua",
            Self::Perl => "Perl",
            Self::R => "R",
            Self::Haskell => "Haskell",
            Self::Clojure => "Clojure",
            Self::Erlang => "Erlang",
            Self::Julia => "Julia",
            Self::Groovy => "Groovy",
            Self::Php => "PHP",
            Self::Sql => "SQL",
            Self::Json => "JSON",
            Self::Markdown => "Markdown",
            Self::Html => "HTML",
            Self::Css => "CSS",
            Self::Xml => "XML",
            Self::Toml => "TOML",
            Self::Yaml => "YAML",
            Self::Shell => "Shell",
            Self::Powershell => "PowerShell",
            Self::Dockerfile => "Dockerfile",
            Self::Cmake => "CMake",
            Self::Protobuf => "Protobuf",
            Self::Properties => "INI / Properties",
            Self::Diff => "Diff / Patch",
            Self::Nginx => "Nginx",
            Self::Latex => "LaTeX",
            Self::Plaintext => "Plain Text",
        }
    }
}

/// Detects the programming language from a file path using extension and well-known filenames.
pub fn detect_language(path: &Path) -> LanguageId {
    if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
        let lower = name.to_ascii_lowercase();
        if lower == "dockerfile" || lower.starts_with("dockerfile.") {
            return LanguageId::Dockerfile;
        }
        if lower.starts_with(".env") {
            return LanguageId::Properties;
        }
        match lower.as_str() {
            "cargo.lock" | "cargo.toml" | "pyproject.toml" => return LanguageId::Toml,
            "package.json" | "tsconfig.json" | ".prettierrc" | ".eslintrc" => {
                return LanguageId::Json
            }
            ".bashrc" | ".zshrc" | ".profile" | "makefile" => return LanguageId::Shell,
            "go.mod" | "go.sum" => return LanguageId::Go,
            "cmakelists.txt" => return LanguageId::Cmake,
            "gemfile" | "rakefile" | "podfile" => return LanguageId::Ruby,
            "jenkinsfile" => return LanguageId::Groovy,
            "nginx.conf" => return LanguageId::Nginx,
            ".gitignore" | ".gitattributes" | ".editorconfig" | ".npmrc" => {
                return LanguageId::Properties
            }
            _ => {}
        }
    }

    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase());

    match ext.as_deref() {
        Some("rs") => LanguageId::Rust,
        Some("ts") | Some("mts") | Some("cts") => LanguageId::TypeScript,
        Some("tsx") => LanguageId::Tsx,
        Some("js") | Some("mjs") | Some("cjs") => LanguageId::JavaScript,
        Some("jsx") => LanguageId::Jsx,
        Some("py") | Some("pyi") => LanguageId::Python,
        Some("go") => LanguageId::Go,
        Some("c") | Some("h") | Some("cpp") | Some("cc") | Some("cxx") | Some("hpp")
        | Some("hh") => LanguageId::Cpp,
        Some("java") => LanguageId::Java,
        Some("cs") => LanguageId::Csharp,
        Some("kt") | Some("kts") => LanguageId::Kotlin,
        Some("scala") | Some("sc") => LanguageId::Scala,
        Some("dart") => LanguageId::Dart,
        Some("m") | Some("mm") => LanguageId::Objectivec,
        Some("swift") => LanguageId::Swift,
        Some("rb") | Some("rake") => LanguageId::Ruby,
        Some("lua") => LanguageId::Lua,
        Some("pl") | Some("pm") => LanguageId::Perl,
        Some("r") | Some("rmd") => LanguageId::R,
        Some("hs") => LanguageId::Haskell,
        Some("clj") | Some("cljs") | Some("cljc") | Some("edn") => LanguageId::Clojure,
        Some("erl") | Some("hrl") => LanguageId::Erlang,
        Some("jl") => LanguageId::Julia,
        Some("groovy") | Some("gradle") => LanguageId::Groovy,
        Some("php") => LanguageId::Php,
        Some("sql") => LanguageId::Sql,
        Some("json") | Some("jsonc") => LanguageId::Json,
        Some("md") | Some("markdown") | Some("mdx") => LanguageId::Markdown,
        Some("html") | Some("htm") => LanguageId::Html,
        Some("css") | Some("scss") | Some("less") => LanguageId::Css,
        Some("xml") | Some("svg") => LanguageId::Xml,
        Some("toml") => LanguageId::Toml,
        Some("yml") | Some("yaml") => LanguageId::Yaml,
        Some("sh") | Some("bash") | Some("zsh") => LanguageId::Shell,
        Some("ps1") | Some("psm1") | Some("psd1") => LanguageId::Powershell,
        Some("dockerfile") => LanguageId::Dockerfile,
        Some("cmake") => LanguageId::Cmake,
        Some("proto") => LanguageId::Protobuf,
        Some("properties") | Some("ini") | Some("cfg") | Some("conf") => LanguageId::Properties,
        Some("diff") | Some("patch") => LanguageId::Diff,
        Some("nginx") => LanguageId::Nginx,
        Some("tex") | Some("sty") | Some("cls") => LanguageId::Latex,
        _ => LanguageId::Plaintext,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_common_languages() {
        assert_eq!(detect_language(Path::new("src/main.rs")), LanguageId::Rust);
        assert_eq!(detect_language(Path::new("App.tsx")), LanguageId::Tsx);
        assert_eq!(detect_language(Path::new("main.go")), LanguageId::Go);
        assert_eq!(detect_language(Path::new("engine.cpp")), LanguageId::Cpp);
        assert_eq!(detect_language(Path::new("query.sql")), LanguageId::Sql);
        assert_eq!(
            detect_language(Path::new("Dockerfile")),
            LanguageId::Dockerfile
        );
        assert_eq!(detect_language(Path::new("Cargo.toml")), LanguageId::Toml);
        assert_eq!(
            detect_language(Path::new("README.md")),
            LanguageId::Markdown
        );
        assert_eq!(detect_language(Path::new("Program.cs")), LanguageId::Csharp);
        assert_eq!(detect_language(Path::new("Main.kt")), LanguageId::Kotlin);
        assert_eq!(
            detect_language(Path::new("deploy.ps1")),
            LanguageId::Powershell
        );
        assert_eq!(
            detect_language(Path::new("schema.proto")),
            LanguageId::Protobuf
        );
        assert_eq!(
            detect_language(Path::new("CMakeLists.txt")),
            LanguageId::Cmake
        );
        assert_eq!(
            detect_language(Path::new("unknown.xyz")),
            LanguageId::Plaintext
        );
    }
}
