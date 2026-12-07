# Shared agent skills and rules

This directory contains the repository's portable copies of four personal
skills. They are plain Markdown instructions that an AI coding assistant can
read from this checkout.

## Where rules belong

| Content | Location |
| --- | --- |
| Shared project rules, branch naming, and response preferences | Root `AGENTS.md` |
| Rules scoped to a source directory | `AGENTS.md` in that directory |
| A reusable task workflow | `.agents/skills/<name>/SKILL.md` |
| Instructions for maintaining this directory | `.agents/AGENTS.md` |
| Platform entry points | Root `CLAUDE.md` and `GEMINI.md` |

## Use from another platform

1. Open this repository in the assistant and have it read root `AGENTS.md`.
2. Ask it to read the relevant `.agents/skills/<name>/SKILL.md` before the task.
3. If it supports a custom instruction-file setting, point that setting at root
   `AGENTS.md`. The Claude and Gemini entry files also point to that file.

For example:

```text
Read AGENTS.md and .agents/skills/create-pr/SKILL.md, then create a PR for this change.
```

Automatic skill discovery and instruction loading depend on the platform and its
configuration. Explicitly asking the assistant to read the files also works when
it does not discover `.agents/skills/` itself.

## What's included

The skill catalog lives in root `AGENTS.md`. These skills were initially copied
from the personal Codex skills with matching names. The repository copies are
now the shared versions for this project; changes to personal Codex skills do
not automatically update them, or vice versa.

Plugin-managed skills, built-in Codex system skills, account credentials, and
connected tools are not bundled. Copying instructions does not install a plugin
or provide access to an account. Workflows that use GitHub require the `gh` CLI
and authentication on the machine running the assistant. Workflows that inspect
connected systems need the equivalent tools configured on that platform; report
missing capabilities instead of claiming those checks ran.

## Maintain the setup

Edit shared rules in root `AGENTS.md`, and edit a workflow in its repository
`SKILL.md`. Keep platform entry files as pointers so rules cannot drift between
copies. When adding or removing a skill, update the catalog in root `AGENTS.md`
and check any references from other skills.
