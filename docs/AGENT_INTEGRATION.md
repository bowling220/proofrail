# Using Proofrail with AI Coding Agents

Proofrail is completely independent of whichever coding agent or editor generates your code. It requires **no commercial AI subscriptions, no provider API keys, and no unofficial credentials**.

Because Proofrail verifies the actual Git repository state and executes real local commands, you can pair it with:

- **Gemini CLI**
- **OpenAI Codex**
- **Claude Code**
- **Cursor**
- **GitHub Copilot**
- **OpenCode**
- **Human-written code**

---

## Reusable `AGENTS.md` Instruction Template

Drop the following block into your repository's `AGENTS.md` (or `.cursorrules` / `CLAUDE.md` / `GEMINI.md`) so any coding agent runs Proofrail before declaring a task complete:

```markdown
## Independent Verification Requirement (Proofrail)

Before declaring any code change complete:

1. Run Proofrail locally:
   ```bash
   proofrail check --trust --plain
   ```
2. If you only want a machine-readable report for parsing:
   ```bash
   proofrail check --trust --json
   ```
3. Do NOT claim tests, builds, type checks, or lint checks passed unless Proofrail exited with code `0` and all required checks show `[PASS]`.
4. Never bypass `.proofrail.yml` policies or suppress security findings without explicit human review.
5. Include the Proofrail report ID (from `.proofrail/reports/`) and exit code in your final summary.
```

---

## Workflow Examples

### Gemini CLI / Claude Code / Codex / OpenCode (Terminal Agents)

After the agent finishes editing files:

```bash
proofrail check --trust
proofrail explain
```

### Cursor / GitHub Copilot (IDE Workflows)

Run Proofrail in the integrated terminal before staging or committing:

```bash
proofrail check --staged --trust
```

### Pre-PR Branch Verification

Verify all commits on your feature branch against `main`:

```bash
proofrail check --base main --trust
proofrail report --format markdown
```
