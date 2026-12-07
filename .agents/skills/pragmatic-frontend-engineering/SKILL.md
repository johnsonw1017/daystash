---
name: pragmatic-frontend-engineering
description: Implement or review frontend changes with disciplined reuse, repository consistency, restrained styling, and explicit build-versus-buy evaluation. Use for React, Next.js, TypeScript, Tailwind, shadcn, component-library, responsive UI, frontend architecture, refactoring, and interaction work where Codex should stay DRY, follow existing patterns, minimise bloat, reuse installed capabilities, and recommend suitable third-party packages before building complex functionality from scratch.
---

# Pragmatic Frontend Engineering

Make frontend changes that belong in the existing codebase, remain easy to maintain, and use custom code only where it is the best tradeoff.

## Start with the repository

1. Read the relevant pages, layouts, components, hooks, tests, and nearby primitives before proposing or implementing changes.
2. Inspect the manifest, installed packages, component library, utilities, and configuration.
3. Preserve established naming, imports, file organisation, server/client boundaries, state patterns, accessibility conventions, and test style.
4. Separate observed behaviour from proposed behaviour. Do not invent routes, capabilities, or abstractions without a requirement.

## Run a build-versus-reuse check

Before creating a non-trivial component, interaction, state system, or utility, evaluate these options in order:

1. Reuse existing project code or compose existing primitives.
2. Use an already-installed dependency or component-library primitive.
3. Adopt a mature third-party package.
4. Write focused custom code.

Think beyond the first obvious implementation. Search the relevant ecosystem when current package information or recommendations may have changed. Recommend a third-party package when it materially reduces complexity, improves accessibility or correctness, or handles difficult cross-browser behaviour.

For each meaningful package recommendation, briefly explain:

- the problem it solves;
- why existing code or primitives are insufficient;
- maintenance health and ecosystem fit;
- bundle/runtime cost and compatibility;
- accessibility, security, licensing, or lock-in concerns when relevant;
- whether the dependency is justified over a small custom implementation.

Do not add a new dependency or install a new component without user approval. Give the best approach using current dependencies when practical.

## Reuse without over-abstracting

- Keep code DRY when duplication represents the same concept or behaviour.
- Extract a shared component, hook, helper, or variant only when it creates a real reusable boundary.
- Do not abstract one-off markup merely to appear DRY.
- Keep feature-specific state close to the feature; lift it only for genuine shared ownership.
- Extend an existing API when it remains coherent instead of creating parallel state or competing abstractions.
- Prefer small composable units over large configurable components with many conditional props.

## Prefer the existing component system

- Inventory installed shadcn or equivalent primitives before building UI controls.
- Compose primitives rather than recreating their focus, keyboard, overlay, portal, and accessibility behaviour.
- If an uninstalled library primitive is the best fit, name it and explain why before asking the user to install it.
- Use semantic HTML and native controls through established primitives.
- Preserve focus visibility, keyboard access, accessible names, disabled states, and reduced-motion behaviour.

## Keep styling lean

- Use named Tailwind utilities, theme tokens, and existing variants first.
- Avoid arbitrary bracket values when a standard utility, theme token, CSS variable, or reusable class expresses the design adequately.
- Reuse the project's class-merging helper and variant system.
- Keep `className` strings readable. Move repeated or state-heavy styles into an appropriate variant or narrowly scoped shared component.
- Do not introduce a token layer or abstraction for a single screen.
- Preserve the project's palette, typography, spacing, radii, and theme behaviour unless the task changes them.
- Prefer responsive CSS and capability queries over device detection.

## Keep the change focused

1. Identify the smallest set of files that owns the behaviour.
2. Reuse existing data flow and actions instead of creating parallel APIs.
3. Preserve unaffected viewport and platform behaviour.
4. Avoid speculative functionality, premature generalisation, unrelated cleanup, and dependency churn.
5. Keep destructive actions separate from frequent actions and account for loading, empty, error, saving, and unsaved states.
6. Before finishing, review the current change and remove code made unused or redundant by it, including superseded components, imports, props, state, helpers, styles, generated primitives, and dependencies. Confirm callers before removal, and do not broaden this into cleanup of unrelated pre-existing code.

## Verify proportionately

- Add or update focused tests using the repository's established framework and patterns.
- Run relevant tests first, then lint, type checks, builds, and broader tests when warranted.
- For responsive work, check representative phone, tablet, and desktop sizes.
- Verify keyboard behaviour, focus, touch targets, safe areas, overlays, and persistent-control content clearance where applicable.
- Report what was verified, what was not, and any device-specific checks that remain.
