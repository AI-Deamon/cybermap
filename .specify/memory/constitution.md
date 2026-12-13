<!-- Sync Impact Report: Version 1.0.0 → 2.0.0 (MAJOR: redefined core principles for HexBrain-inspired open-source contribution map) - Modified principles: Security-First API → Learning-Centric Mapping; Learning-Centric Design → Resource Curation; retained Open Contribution, Transparency & Auditability, Simplicity & YAGNI. TODO: confirm project name "CyberMap"; TODO: verify MIT License compliance; TODO: schedule quarterly governance review -->
# CyberMap Constitution
<!-- Open-source contribution map for cybersecurity learners, inspired by HexBrain -->

## Core Principles

### Open Contribution
Every feature starts as a standalone open-source module; modules must be self-contained, independently testable, documented; clear purpose required, no orphaned modules.

### Learning-Centric Mapping
The core is a map that visualizes relationships between cybersecurity topics, resources, and contribution opportunities; each node is a resource or project, each line a connection.

### Resource Curation
All resources must be high-quality, up-to-date, and freely accessible; no paywalls or proprietary content without open alternative.

### Transparency & Auditability
All contributions are logged, code is reviewed, security audits are mandatory, and documentation is version-controlled.

### Simplicity & YAGNI
Start simple, avoid over-engineering; implement only what is needed for the learning goal; follow YAGNI.

## Open Source Compliance

All code must adhere to the MIT License; contributions must include proper attribution; external dependencies must be compatible with the license; all contributions undergo security review before acceptance.

## Development Workflow

Feature branches are created from `main` using short-lived feature prefixes; PRs are opened against `main`; all PRs must pass automated tests and receive at least two approvals. Reviews focus on security, correctness, and adherence to principles; reviewers must verify documentation and test coverage; trivial changes may bypass full review with maintainer sign-off. Unit tests cover all public APIs; integration tests validate key workflows; test failures block merges; coverage must remain above 85%.

## Governance

The constitution supersedes all other practices; amendments require documented rationale, community discussion, maintainer approval, and migration plan. Versioning follows semantic rules: MAJOR for breaking changes to principles, MINOR for new sections or substantial expansions, PATCH for clarifications or typographical fixes. All amendments are recorded in the changelog with dates in ISO format. Compliance reviews are conducted quarterly by the steering committee.

**Version**: 2.0.0 | **Ratified**: 2026-11-20 | **Last Amended**: 2026-11-20