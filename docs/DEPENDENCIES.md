# Significant Dependencies & Licenses

All Proofrail Phase 1 dependencies are open-source, permissively licensed, and require $0 additional budget.

## Runtime Dependencies

| Package | License | Purpose |
| --- | --- | --- |
| `commander` | MIT | CLI command, option, and help parsing |
| `chalk` | MIT | Accessible terminal text styling with `NO_COLOR` / non-TTY support |
| `ora` | MIT | Terminal progress spinner for interactive TTY sessions |
| `zod` | MIT | Runtime validation and clear error reporting for `.proofrail.yml` |
| `yaml` | ISC | YAML parsing and serialization for `.proofrail.yml` and `pnpm-workspace.yaml` |
| `picomatch` | MIT | Fast, zero-dependency glob matching for policy paths and ignore patterns |

## Development Dependencies

| Package | License | Purpose |
| --- | --- | --- |
| `typescript` | Apache-2.0 | Static type checking and compilation |
| `@types/node` | MIT | Node.js 22+ TypeScript definitions |
| `@types/picomatch` | MIT | TypeScript definitions for `picomatch` |
| `vitest` | MIT | Unit and integration test runner |
| `tsx` | MIT | TypeScript execution for `npm run dev` |
| `eslint` | MIT | Static code linting |
| `@eslint/js` | MIT | Core ESLint recommended ruleset |
| `typescript-eslint` | MIT | TypeScript ESLint parser and rules |
