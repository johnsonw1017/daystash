---
name: create-pr
description: Create or update GitHub pull requests with a concise change summary and explicit testing instructions. Include screenshots only for UI changes.
---

# Create PR

When this skill is used, generate the PR body and, if the user is asking to create or update a PR, perform that action with `gh` using a non-interactive command.

Generate a PR description with these required sections, in this order:

1. `## Description`
2. `## Testing`

For changes that affect the visible UI, append `## Screenshots` after `## Testing`.
Omit the entire screenshots section for changes without a visible UI impact,
such as documentation, agent configuration, or backend-only changes.

Use concise language and repository-relevant terminology. Prefer 3-7 bullets in `Description`.

## Required Output Template

```md
## Description
- <feature/hotfix bullet 1>
- <feature/hotfix bullet 2>
- <feature/hotfix bullet 3>

## Testing
- <test step 1>
- <test step 2>
- <test step 3>

```

Append this section only for UI changes:

```md
## Screenshots
- [ ] Add before/after screenshots here
```

## Writing Rules

- Infer whether changes are a feature or hotfix and reflect that in `Description` bullets.
- Mention scope, user impact, and any risk or migration note when relevant.
- Write actionable testing steps, not generic text.
- Include manual and automated validation steps when available.
- For UI changes, keep `Screenshots` as a placeholder unless the user provides image links. Do not invent image links.
- Do not add extra sections unless the user explicitly requests them.

## Execution Rules

- If the user asks to create a PR, do not stop after drafting the body. Create the PR with `gh pr create`.
- If the user asks to update an existing PR description, do not stop after drafting the body. Update it with `gh pr edit`.
- Always use non-interactive `gh` usage. Do not open an editor or rely on prompts.
- Prefer this flow:
  1. Determine the current branch and the default base branch.
  2. Push the current branch first if needed.
  3. Write the generated PR body to a temporary file.
  4. Run `gh pr create --base <base> --head <branch> --title "<title>" --body-file <file>`.
- For PR updates, prefer this flow:
  1. Identify the target PR from the user-provided PR number/URL, or from the current branch when appropriate.
  2. Write the generated PR body to a temporary file.
  3. Run `gh pr edit <number-or-url> --body-file <file>`.
- If the user does not supply a PR title, infer a concise title from the branch name and the actual changes.
- If the branch has not been pushed yet, push it before running `gh pr create`.
- If `gh pr create` returns that a PR already exists for the branch, report that clearly and provide the existing PR URL when available.
- If the user asks to update a PR and no PR number or URL is provided, prefer resolving the PR from the current branch with `gh pr view --json url,number,title`.
- In the final response, include:
  - the PR body in Markdown
  - the created or updated PR URL if the `gh` command succeeded
