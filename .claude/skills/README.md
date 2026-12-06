# Project skills

Third-party skills installed into this repo so every Claude Code session loads them.

| Skill folder | Source | Commit |
|---|---|---|
| design-taste-frontend | github.com/Leonxlnx/taste-skill (skills/taste-skill) | 952435f |
| image-to-code | github.com/Leonxlnx/imagegen-skills (skills/image-to-code) | beb16b0 |
| web-design-guidelines | github.com/vercel-labs/agent-skills (skills/web-design-guidelines) | 5a37a63 |
| playwright-cli | github.com/microsoft/playwright-cli (skills/playwright-cli) | bca79d3 |

Notes:
- playwright-cli: if the global `playwright-cli` command is missing, use `npx playwright cli` (Playwright 1.59+).
- design-taste-frontend adds a Stop hook that runs its gate script only when a `.taste-skill/build.json` exists.
- awesome-design-md (VoltAgent) is a library of DESIGN.md files, not a skill; not installed.
