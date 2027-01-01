# Contributing to NORYTH

Thank you for your interest in contributing to NORYTH!

## Contribution Principles

1. **Every PR must have a clear purpose.** Keep changes focused and well-scoped.
2. **Tests are required for important functionality.** Add Rust unit tests or Vitest tests for new behavior.
3. **Formatting and linting must pass.** Run `cargo fmt --check`, `cargo clippy`, `pnpm lint`, `pnpm typecheck`, and `pnpm test`.
4. **Architectural changes require discussion.** Open an issue before introducing new crates, packages, or major abstractions.
5. **No unnecessary dependencies.** Justify any new crate or npm package in your PR description.
6. **No unreviewed code goes into `main`.**

## Commit Convention

Use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat: add command palette fuzzy search`
- `fix: prevent path traversal on symlinked directories`
- `docs: update development setup instructions`
- `refactor: extract editor theme compartment`
- `test: add workspace rename unit tests`
- `chore: update CI matrix`

## Finding a First Issue & Onboarding

1. Read [docs/ARCHITECTURE.md](ARCHITECTURE.md) and [docs/DEVELOPMENT.md](DEVELOPMENT.md) to understand the Rust ↔ TypeScript IPC boundary and local setup.
2. Look for issues labeled **`good first issue`** or **`help wanted`** in the issue tracker—these are scoped for new contributors with clear acceptance criteria.
3. Every PR (including AI-assisted PRs) must have a clear human owner/reviewer responsible for correctness, security, and tests.

## Pull Request Process

1. Fork the repository and create a topic branch from `main`.
2. Make your changes and add/update tests.
3. Verify all checks pass locally.
4. Open a Pull Request using the repository template.
