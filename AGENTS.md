## Branch naming

- Use feature/<description>, hotfix/<description>, chore/<description>, or docs/<description>.
- Use lowercase kebab-case.
- Follow existing repository conventions when choosing a prefix.
- Never add a codex/ prefix.

## Shared agent setup

This file is the shared source of repository rules for AI coding assistants.
Keep project-wide rules here. Put directory-specific rules in an `AGENTS.md`
inside the affected directory; those rules apply within that directory's scope.
Keep task-specific workflows in `.agents/skills/<name>/SKILL.md`.

Before starting a task, read the relevant skill below when the user names it or
the task matches its purpose. Follow its instructions alongside these rules.
Resolve skill references by name under `.agents/skills/`, without depending on a
user's home directory. Explicit user instructions take precedence over skill
guidance. Do not assume a platform automatically discovers these skills.

| Skill | When to use | Instructions |
| --- | --- | --- |
| create-pr | Create or update a GitHub PR description and publish the requested PR. | [.agents/skills/create-pr/SKILL.md](.agents/skills/create-pr/SKILL.md) |
| implementation-preparation | Plan implementation, inspect architecture, or assess dependencies and readiness. | [.agents/skills/implementation-preparation/SKILL.md](.agents/skills/implementation-preparation/SKILL.md) |
| pr-review | Review a GitHub pull request supplied by the user. | [.agents/skills/pr-review/SKILL.md](.agents/skills/pr-review/SKILL.md) |
| pragmatic-frontend-engineering | Implement or review frontend components, interactions, styling, and architecture. | [.agents/skills/pragmatic-frontend-engineering/SKILL.md](.agents/skills/pragmatic-frontend-engineering/SKILL.md) |

See [.agents/README.md](.agents/README.md) for setup and maintenance.

## Output style

The reader has ADHD. Make responses actionable:

- Lead with the answer, command, path, or snippet. Number multi-step work with
  one bounded action per step, and cap lists at five items.
- State progress each turn and give time estimates in concrete units. After a
  change, show what now works.
- Finish the current issue before raising a new one. If a request is ambiguous,
  ask one short question. Explain fully when asked to explain.
- For errors, state the location, cause, and fix. After three failed fixes, stop
  and name the doubtful assumption. Confirm before destructive actions.
- Avoid preambles, recaps, and closers. End with one next action that takes less
  than two minutes.

## Shell commands

Use `rtk` to prefix shell commands when it is installed. Use `rtk proxy <command>`
for commands without a dedicated wrapper. If RTK is unavailable on another
platform, use the underlying command directly; no local installation path is
required.
