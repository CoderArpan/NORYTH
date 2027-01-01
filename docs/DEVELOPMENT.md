# Development Guide

## Prerequisites

- **Rust**: `1.85+` (with `rustfmt` and `clippy`)
- **Node.js**: `22+`
- **pnpm**: `10+` (`corepack enable` or `corepack pnpm`)
- **Tauri 2 System Dependencies**:
  - **Windows**: WebView2 + MSVC Build Tools
  - **macOS**: Xcode Command Line Tools
  - **Linux (Debian/Ubuntu)**: `libwebkit2gtk-4.1-dev`, `libssl-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`

## Setup

```bash
pnpm install
```

## Running in Development Mode

```bash
# Desktop app (Vite + Tauri 2)
pnpm dev:desktop
```

## Running Checks & Tests

```bash
# Rust
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace

# Frontend / TypeScript
pnpm typecheck
pnpm lint
pnpm test
```

## Production Build

```bash
pnpm build:desktop
```
