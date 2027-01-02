# Security Policy

NORYTH treats security as a first-class engineering requirement.

For full architectural details, threat boundaries, and hardening controls, see [docs/SECURITY.md](docs/SECURITY.md).

## Supported Versions

NORYTH is currently in `0.1.0-alpha`. Security fixes are applied directly to the `main` branch.

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, report vulnerabilities privately via:
- **GitHub Private Vulnerability Reporting** (`Security` tab -> `Report a vulnerability` on `CoderArpan/NORYTH`)
- Or email the maintainer directly at `khananamika245@gmail.com`

Please include:
1. A clear description of the vulnerability and affected crate/component.
2. Reproduction steps or a minimal proof-of-concept.
3. Potential impact (e.g., workspace boundary escape, secret disclosure, arbitrary command execution).

We will acknowledge receipt within 72 hours and coordinate a fix before public disclosure.
