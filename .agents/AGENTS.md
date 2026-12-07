# Agent configuration maintenance

These rules apply when editing files under `.agents/`.

- Keep skills portable: use repository-relative paths and tool names instead of
  personal home-directory paths, credentials, or platform-specific tool IDs.
- Keep reusable workflows in `skills/<name>/SKILL.md`, including their `name`
  and `description` frontmatter. Update the root `AGENTS.md` catalog when the
  available skills change.
- Keep project-wide rules in root `AGENTS.md`; avoid duplicating them inside
  skills or platform entry files.
- Document required tools and missing platform capabilities. Do not imply that
  copying a skill installs integrations or grants account access.
- For configuration-only changes, verify skill frontmatter, local links, and
  the Git diff. Application tests are needed only if application behavior changes.
