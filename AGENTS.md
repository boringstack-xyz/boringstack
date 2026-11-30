# BoringStack monorepo

Single repository: `apps/api`, `apps/ui`, `apps/docs`, `apps/site`, `apps/admin` (opt-in, `WITH_ADMIN`), `infra/compose`, `infra/bootstrap`, `infra/agent-host` (off by default).

BoringStack is an AI-agent-first, production-grade template with its own software
factory (`tools/factory`): isolated stacks per agent, a verify gate agents cannot skip,
verification records, a production robot, dependency updates, agent lanes, and remote
agents you steer from a phone (`docs/operations/remote-agents.md`, `bun run factory remote`).

<!-- template-onboarding:start -->
## Starting a new project from this template

This repo is a GitHub template, so there is a programmatic path. Do not look for
the "Use this template" button; it is a browser action.

```bash
curl -fsSL https://boringstack.xyz/install.sh | sh -s -- --project acme
```

That does preflight, scaffold, rename, boot and a health check, and never
prompts. The equivalent by hand:

```bash
gh repo create acme --template boringstack-xyz/boringstack --private --clone
cd acme && ./scripts/rename-project.sh acme acme-corp acme.com && ./setup.sh --up
```

The one-page version for an agent, including the invariants that keep generated
code passing CI, is served at <https://boringstack.xyz/agents.md>.

<!-- template-onboarding:end -->

## Maintainer commands (repo root)

```bash
bun run regen           # cross-app generators (ACL, OpenAPI, lint-meta, docs JSON)
bun run check           # drift checks before push
bun run rename:project  # one-shot rebrand after Use this template (boringstack → your project)
./setup.sh --up         # boot local dev stack
./scripts/audit-repo-settings.sh # diff GitHub repo settings vs .github/desired-repo-settings.json
```

## Pre-push

The root `pre-push` hook is fast by default: the secret scan, each changed
app's `bun run check`, the UI tests for changed files, shared packages and the
static Compose checks. Full suites, builds, budgets, semgrep, osv-scanner and
the smoke/Playwright runs are the pull request's required checks.
`FULL_PREPUSH=1 git push` runs the whole gate locally.

## Structured verification

Start account-owned feature work with `bun run agent:inspect -- account-resource --json`.
Use `sandbox:up`, then `agent:verify -- --profile=feature --sandbox=<id> --json`,
and `sandbox:down -- --id=<id>`. `release-local` adds security, coverage and builds.
Exit 0 is passed, 1 failed, 2 blocked; never present skipped/unavailable checks as
complete. See [tools/agent/README.md](tools/agent/README.md) for scope and cleanup.
Run `agent:check` and the deterministic `agent:eval --deterministic` for tooling changes.
Tooling and templates obey the same strict script policy as the API; `agent:quality`
checks types, lint and formatting and is also included in root `check`.

## The software factory

Building an issue end to end follows `tools/factory/README.md` (skill:
`build-issue`): `bun run factory workspace new <issue>` gives you your own
worktree and stack, `factory verify` proves what you changed, `factory
verification new|check` writes the record, `factory handover` and `factory pr`
hand it to a person. Agents merge by risk: low and medium once the independent
review approves and merge-gate passes; a person merges high.

Hooks in `.claude/settings.json` (Codex: `.codex/hooks.json`) enforce it: the
guard refuses force pushes, pushes to `main`, printing secret files and
commands that reach real infrastructure; the Stop gate keeps a session working
until everything it changed has passed `factory verify` and a pushed branch
has a complete record. Start `bun run factory gate` in the background when it
asks. Only a person can unblock? Write the reason to
`.agent-state/factory/BLOCKED`.

Dependency updates merge themselves: Dependabot runs daily, every dependency
PR auto-merges when merge-gate passes, and a failing one goes to the
dependency agent ([docs/operations/dependency-updates.md](docs/operations/dependency-updates.md)).
Do not batch or hand-merge Dependabot PRs.

Every new route and API operation also needs a production robot journey
(`docs/operations/production-verification.md`); `validate` fails until it has
one or a written reason.

Remote agents (cloud sessions, the GitHub Actions lanes, a self-hosted host) are in
`docs/operations/remote-agents.md`. `bun run factory remote` shows which of them this
checkout is set up for. Cloud sessions read this repository's `.claude/settings.json`, so the hooks
come with the checkout. Whether the gate passes inside a cloud VM is not verified yet.

## Security principles

These principles sit behind the lint rules, CI scans and security specification.
A rule tells you what failed; these tell you what to do where no rule exists
yet.

| Principle | What it means here |
| --- | --- |
| Defensive programming | Assume the call fails and the value is absent. No `any`, `as` or `!`; throw `ApiErrors.*`; multi-step writes go in one transaction; config is validated at boot and the process refuses to start on a bad value. |
| Defense in depth | No control is the only one. Keep the check in the service even when the route, the proxy or the UI already checks. Rate limits exist at the edge and in the app; the firewall exists at the provider and on the host. |
| Validate, then sanitize | Every route has a TypeBox schema with bounds (`maxLength`, `format`, enums). Reject bad input rather than repair it. For what you must accept, clean what you store: `sanitizeText` for text a person typed, `canonicalizeIdentifier` for anything compared for identity (`apps/api/src/lib/text`). |
| Least privilege | Grant the smallest scope that works: workflow `permissions` start at `contents: read`, containers run as a non-root user with `no-new-privileges`, database roles get column-level grants, each host gets a token for one vault. Widen with a written reason. |
| No input is trusted | Request bodies, headers, query strings, webhooks, OAuth profiles, files, queue payloads and model output are all hostile until checked. The right shape is not the right value: a string can carry look-alike characters, invisible characters, control bytes or another encoding. Verify signatures before parsing. Input never becomes trusted; it becomes validated for one use, and the next use needs its own check. |
| Deny by default | Authorization runs on every request, on the server, against the database. A route that reads `membership` must authorize explicitly, by checking `membership.role` or calling `requireAbility(...)` or `enforceLimit(...)` (lint: `elysia/route-must-check-ability`); every query on an account-scoped table filters by `accountId`. What the client sent, and what the UI hides, decide nothing. |
| Encode on output | Cleaning input does not stop injection; encoding at the point of use does. SQL goes through Drizzle parameters, HTML through React escaping, and no shell command, URL or query is built by joining strings. |
| Fail closed | When a check errors or cannot run, the answer is no. The one exception is deliberate and documented: JWT revocation fails open when the cache is down (`JWT_REVOCATION_FAIL_CLOSED=true` reverses it). A new exception needs the same written reason. |
| Dependencies are input too | Packages, GitHub Actions and container images are someone else's code. Versions are exact-pinned, new releases wait out a 7-day quarantine, actions are pinned by SHA. Fix a vulnerable dependency; do not suppress the alert. |
| Leave a trail, leak nothing | Every mutating service method records an audit event. Logs and audit metadata never carry PII, tokens or secrets. |
| Use the stack's crypto and auth | Passwords, tokens, JWTs and sessions go through `src/lib/password`, `src/lib/tokens`, `src/lib/jwt`. Do not hand-roll hashing, comparison or session logic. Credentials are short-lived and rotatable. |
| Secrets stay out of files | Production secrets come from a secret manager at process start (`op run` with `op://` references), never from a plaintext `.env` on the host and never from git. Raw `.env` is for solo local development only. See `apps/docs/src/content/docs/infra/secrets.mdx`. |

Enforcement and the production checklist: [apps/api/SECURITY.md](apps/api/SECURITY.md).

## Layout

| Path              | Role                   |
| ----------------- | ---------------------- |
| `apps/api`        | Bun + Elysia API       |
| `apps/ui`         | Vite + React UI        |
| `apps/docs`       | Astro docs site        |
| `apps/site`       | Astro public marketing site (static, nginx) |
| `apps/admin`      | Vite + React operator dashboard, LAN-only, no login (`WITH_ADMIN=1`) |
| `infra/compose`   | Docker Compose runtime |
| `infra/bootstrap` | OpenTofu bootstrap     |
| `packages/*`      | Shared code used by more than one app ([guide](apps/ui/docs/agents/shared-packages.md)) |
| `.tsforge`        | tsforge scaffold manifest (see below) |
| `tools/agent`     | Structured verification and sandboxes |
| `tools/factory`   | The software factory CLI and hooks ([contract](tools/factory/README.md)) |

CI: `.github/workflows/` at repo root with path filters. The only required
check for merging into `main` is `merge-gate` (`.github/workflows/merge-gate.yml`).
It runs on every PR and waits for each workflow the PR's diff triggers, so add a
new required workflow by path filter, not by editing branch protection.

Self-hosted runners: set the repository variable `CI_RUNNER` to a runner label
and every job moves off GitHub-hosted minutes. Pull requests from forks always
stay on `ubuntu-24.04`, so outside code never runs on your machines, and
`production-release.yml` always runs GitHub-hosted. The lint-meta rule
`github-actions-runner-pinned` rejects a `vars.CI_RUNNER` without that guard.

Remote: https://github.com/boringstack-xyz/boringstack

## Scaffold manifest: keep it in sync

`.tsforge/scaffold-manifest.json` is the single source of truth for this stack's
config surface: every field with its kind and per-`STACK` defaults, the services
each toggle spawns, the secrets each one requires, and the cross-rules between
them.

It is the public agent contract. When present, `apps/docs` publishes it verbatim
as `/scaffold-manifest.json` (via
`bun run generate:scaffold-manifest`, drift-checked in `build:ci`) so any agent
asked to set this stack up can read the real options instead of guessing at env
vars. The tsforge setup wizard is one consumer: it clones BoringStack and reads
this file to drive the questions it asks, the container-topology preview (5 vs 20
services), the required-secrets checklist, and the `.env` it writes. tsforge holds
no stack knowledge of its own; it all lives here.

**When you change the config surface, update this file in the same change.** That
means whenever you:

- add / rename / remove an env **toggle** (`WITH_*`, `*_ENABLED`) or feature flag,
- add a **provider choice** (e.g. a new `EMAIL_PROVIDER`) or its required secret(s),
- change which **services** a toggle spawns, or a cross-dependency between settings,

…edit the matching `fields` / `crossRules` / `alwaysOnServices` entry. Each field
records `key`, `kind` (`toggle`/`one-of`/`multi`/`secret`/`text`), per-`STACK`
defaults, `addsServices`, `requiresSecrets` (and `requiresSecretsWhen` to gate a
secret on an enabling toggle), and `requiresSecretsProdOnly`.

This is enforced: tsforge's scaffold test suite runs a **completeness alarm** that
cross-checks this manifest against the real `.env.example` files and FAILS if a
watched toggle is neither modelled here nor waived via `watchIgnore`. A drifted
manifest is a red build, not a silent gap. The `_about` field at the top of the
JSON restates this for anyone who opens the file directly.

## Commits and pull requests

Every commit subject and PR title is a Conventional Commit:
`<type>(<scope>)!?: <summary>`, at most 100 characters, for example
`fix(api): keep the session after refresh`. This is a gate, not a guideline.
The `commit-msg` hook (installed by `bun install`) and the `pr-title` workflow
both run `scripts/ci/check-commit-title.sh`. Main is squash-merged, so the PR
title is the commit that lands.

These instructions are harness-neutral. Codex, Claude Code and other agents all
start here, and `CLAUDE.md` only points at this file. Put a convention a
product depends on into a hook, a lint rule or CI, and keep this file in sync
with it. Prose that only one harness reads stops being followed when the
harness changes.

## Generated content and data

Large generated artifacts, such as content libraries, catalogue imports and
rendered diagrams, do not belong in the same commit or PR as hand-written
code. Commit the generator and its source data, then regenerate in a separate
`chore(content): ...` change, or build the artifacts in CI. A 500k-line diff
cannot be reviewed, and it hides the code change that travels with it.
