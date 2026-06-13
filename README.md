# capa-exploration-20260613

This repo is a learning experiment by Steven Li based on [infragate/capa](https://github.com/infragate/capa).

It is not affiliated with the original project. It records one day's experiment with the codebase.

## What's different from upstream

Three files, roughly 100 lines added total.

- Added `collectInlineSkillQualityWarnings` to `src/cli/commands/install-tasks/helpers/tool-warnings.ts` (function: ~35 lines). It parses the frontmatter of each inline skill, checks for a `description` field, flags descriptions under 50 characters, and warns when content exceeds 200 lines.
- Updated `src/cli/commands/install-tasks/validate-plugin-config.ts` (one new import, one new call) to run the new validation during `capa install` and push any warnings into the install output.
- Added a new `describe('inline skill quality validation')` block to the existing test file `src/cli/commands/__tests__/plugin-skill-validation.test.ts` (four test cases: missing frontmatter, short description, adequate description, oversized content).

## Status

This repo is not maintained. Issues filed here will not be addressed. If you want the maintained version of the project, use [the upstream repo](https://github.com/infragate/capa).

If something here is useful, port it upstream yourself or open an issue on the upstream repo with a link to this work.

The original project workflow files are stored in `UPSTREAM_WORKFLOWS_DISABLED/` for reference. They are not active in this snapshot.

## License

No upstream license file was detected.

## Upstream attribution

Original project: infragate/capa
Upstream commit at fork time: f5f8ab10e4ce01f6b88c11e75da4a1cba8d63f9b
