---
name: pr-review
description: Review a GitHub pull request when a user provides a PR link. Use this skill to inspect changed files, identify breaking functional defects and non-breaking action items with file-line references, publish structured PR comments grouped by severity, and provide a final approval recommendation summary.
---

# PR Review

## Workflow

1. Parse the PR URL.
Extract `owner`, `repo`, and PR number from links like `https://github.com/<owner>/<repo>/pull/<number>`.

2. Prepare local repository context.
- If already in the same repository, continue there.
- Otherwise, clone to a temporary directory or ask for the local repo path.

3. Collect review context with `gh`.
- `gh pr view <number> --json title,body,baseRefName,headRefName,files,commits`
- `gh pr diff <number>`
- `gh pr checkout <number>` when deeper local inspection or test execution is needed.

4. Review for correctness and risk.
Prioritize findings about:
- Functional defects and access-control problems
- Behavioral regressions
- Missing validation and error handling
- State/data consistency issues
- Migration and configuration risks

For frontend PRs, also read and apply the `pragmatic-frontend-engineering`
skill. Review the change for repository consistency, reuse of existing code and
installed primitives, restrained styling, focused scope, removal of superseded
code, accessibility, and proportionate responsive verification. Report only
issues with a tangible correctness, maintainability, accessibility, or product
impact; do not turn subjective styling preferences into findings.

5. Classify findings into two severity groups.
- `🚨 Critical Issues`: only issues that break functionality, cause incorrect behavior, or create blocking production risk.
- `⚠️ Recommendations`: non-breaking improvements that should be actioned (maintainability, resilience, clarity, test coverage, or risk reduction).
- `✅ Approval Notes`: use this instead of issue sections when the PR is good for approval and there are no critical issues or recommendations to report.

Do not use any other severity scheme (`P1/P2`, high/medium/low) and do not use a `Suggestion` label.

6. Write the review body in grouped format.
Use this structure:
- `🚨 Critical Issues`
- bullet list of critical items with file/line references and concrete impact/fix direction
- `⚠️ Recommendations`
- bullet list of recommendation items with file/line references and actionable guidance
- `✅ Approval Notes`
- short bullets confirming the PR is ready when there are no critical issues or recommendations

Omit any empty section entirely.
If the PR is good for approval and there are no critical issues or recommendations, use only the `✅ Approval Notes` section before the summary.

7. Publish to GitHub when requested.
Post one consolidated review body:
- `gh pr review <number> --comment --body "..."`
- `gh pr review <number> --request-changes --body "..."`
- `gh pr review <number> --approve --body "..."`

8. Add mandatory review summary at the end.
Always append:
- `Review Summary:` 2-4 lines.
- `Approval Recommendation:` either `Recommended for approval` or `Not recommended for approval`.
- Brief explanation tied to unresolved critical issues and overall risk.

Decision rule:
- If any unresolved `🚨 Critical Issues` exist: `Not recommended for approval`.
- If no unresolved `🚨 Critical Issues` exist: `Recommended for approval`, even when `⚠️ Recommendations` are present.

9. Verify publication.
Run `gh pr view <number> --json reviews --jq '.reviews[-1]'` and confirm the latest review/comment matches what was submitted.

## Quality Rules

- Keep comments actionable and specific.
- Include exact file and line references whenever possible.
- Only use grouped sections `🚨 Critical Issues`, `⚠️ Recommendations`, and `✅ Approval Notes`.
- Keep `🚨 Critical Issues` for breaking functionality only.
- Keep `⚠️ Recommendations` for non-breaking but important action items.
- Use `✅ Approval Notes` only when there are no critical issues or recommendations to report and the PR is ready for approval.
- Focus on correctness and risk; avoid style-only feedback unless it has tangible impact.
- Do not include placeholder `- None` bullets; omit empty sections instead.
- If no findings, include `✅ Approval Notes` and a `Review Summary` with `Recommended for approval`.

## Safety Rules

- Never claim a GitHub comment was posted without verification.
- If network/auth fails, provide the exact `gh` error and required next step.
- Do not revert unrelated local changes while reviewing.
