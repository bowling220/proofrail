# Proofrail — Official Website Delivery Report

**Headline:** AI writes the code. We verify it.  
**Tagline:** Trust the evidence, not the agent.  
**Hosting & Budget:** \$0 (Static React + TypeScript + Vite site configured for GitHub Pages)

---

## 1. Implemented Features

- **Design System & Brand Identity (`website/src/styles/global.css`, `website/src/components/ProofrailLogo.tsx`)**:
  - Near-black developer-tool palette (`#09090b`), crisp 1px borders (`#1e1e24` / `#27272f`), restrained emerald accents (`#10b981` / `#34d399`), off-white primary text (`#f4f4f5`), muted gray secondary text (`#a1a1aa`), `Inter` + `JetBrains Mono` typography, and subtle grid background.
  - Original SVG Proofrail logo (`ProofrailLogo.tsx` + `public/favicon.svg`) representing parallel verification rails with an inline verified gate check mark.
  - Accessibility built in: skip-to-content link, visible `:focus-visible` outlines, semantic landmarks, `aria-live="polite"` terminal log, `prefers-reduced-motion` support, responsive breakpoints, and zero horizontal overflow rules.
- **Responsive Navigation (`website/src/components/Navbar.tsx`)**:
  - Links to Proofrail logo, Product, How It Works, Documentation, Pricing, Roadmap, Community, GitHub, and Get Started, plus an accessible mobile menu drawer.
- **Interactive Browser Terminal Simulation (`website/src/components/InteractiveTerminal.tsx`, `website/src/terminal/`)**:
  - Clearly labeled **Interactive Simulation** (executes no real shell commands and accesses no visitor files).
  - 5 selectable repository scenarios: **Policy Violation**, **Clean Pass**, **Broken Build**, **Security Finding** (with `[REDACTED]` secret output), and **Missing Tests**.
  - Supports manual command typing, clickable suggested command chips, Up/Down arrow key command history, animated line-by-line verification output (respecting reduced motion), and Reset.
  - Supports `help`, `clear`, `proofrail`, `proofrail init`, `proofrail check`, `proofrail check --all`, `proofrail check --staged`, `proofrail check --dry-run`, `proofrail check --json`, `proofrail status`, `proofrail history`, `proofrail report`, `proofrail explain`, `proofrail doctor`, and `proofrail --version`.
- **Homepage (`website/src/pages/HomePage.tsx`)**:
  - Hero section with development status pill (`Open-source project · Currently in development`), CTAs (`Try Interactive Demo`, `View on GitHub`), and live interactive terminal.
  - Agent-independent compatibility strip (Gemini CLI, OpenAI Codex, Claude Code, Cursor, GitHub Copilot, OpenCode, Human-written code) with explicit non-endorsement disclaimer.
  - Three-step "How It Works" section with custom animated SVG workflow diagram (`Coding Agent → Git Changes → Proofrail → Verification Evidence`).
  - 8 core capability cards grounded in the actual Phase 1 CLI source code.
  - Local development quick-start preview alongside planned Phase 2 global npm workflow, plus Technical Co-Founder CTA.
- **Searchable Documentation Portal (`website/src/pages/DocsPage.tsx`, `website/src/data/docs.ts`)**:
  - Sidebar navigation, instant local keyword search, and copy-to-clipboard code blocks across all 11 sections: Introduction, Installation, Quick Start, CLI Commands, Configuration, Verification Engine, Project Policies, Security, Evidence Reports, Troubleshooting, and Contributing.
  - Explicitly marks `npm install -g proofrail` as planned for Phase 2 while providing verified local development installation commands.
- **Additional Pages**:
  - **Product** (`/product`), **Interactive Demo** (`/demo`), **Pricing** (`/pricing` — Community Free, Pro Proposed \$19/month [Planned], Team Proposed \$39/user/month [Planned], no checkout), **Roadmap** (`/roadmap` — 3 phases derived from actual repo progress), **Community** (`/community` — open-source contributor roles + dedicated Technical Co-Founder recruitment section), **About** (`/about`), **FAQ** (`/faq`), **Privacy** (`/privacy`), and **Custom 404** (`*` + `public/404.html`).
- **GitHub Pages Routing & Deployment**:
  - Uses `HashRouter` + `public/404.html` so direct visits and page refreshes work reliably on GitHub Pages under any repository subpath.
  - Automated deployment workflow in `.github/workflows/deploy-pages.yml` that dynamically sets `VITE_BASE_PATH="/${{ github.event.repository.name }}/"`.

---

## 2. Website Structure

```text
website/
  index.html
  package.json
  tsconfig.json
  vite.config.ts
  public/
    favicon.svg
    404.html
  src/
    main.tsx
    App.tsx
    config/site.ts
    hooks/usePageTitle.ts
    styles/global.css
    components/
      ProofrailLogo.tsx
      Navbar.tsx
      Footer.tsx
      Layout.tsx
      CopyButton.tsx
      CodeBlock.tsx
      WorkflowDiagram.tsx
      InteractiveTerminal.tsx
    terminal/
      scenarios.ts
      engine.ts
    data/
      docs.ts
    pages/
      HomePage.tsx
      ProductPage.tsx
      DemoPage.tsx
      DocsPage.tsx
      PricingPage.tsx
      RoadmapPage.tsx
      CommunityPage.tsx
      AboutPage.tsx
      FaqPage.tsx
      PrivacyPage.tsx
      NotFoundPage.tsx
  tests/
    terminal-and-docs.test.ts
```

---

## 3. Local Preview Instructions

The local Vite development server is currently running at:

- **Preview URL:** `http://127.0.0.1:5174/`

To start it manually anytime from the repository root:

```powershell
cd website
npm install
npm run dev
```

To build and preview the production bundle locally:

```powershell
cd website
npm run build
npm run preview
```

---

## 4. GitHub Pages Deployment Instructions

Workflow file: `.github/workflows/deploy-pages.yml` (does not modify `.github/workflows/ci.yml` or CLI source files).

Required GitHub repository settings once pushed to GitHub:

1. Open your GitHub repository **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Update `website/src/config/site.ts` (`githubRepoUrl`, `githubIssuesUrl`, `githubDiscussionsUrl`) to match your actual GitHub organization/username and repository name.
4. Push to `main` (or trigger **Deploy Website to GitHub Pages** manually from the **Actions** tab).
5. The workflow automatically sets `VITE_BASE_PATH="/<repo-name>/"`, runs `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, uploads `website/dist`, and deploys to GitHub Pages.

---

## 5. Actual Test Results

Executed inside `website/` on Windows with Node.js `v24.11.1`:

- **TypeScript Compilation (`npm run typecheck` / `tsc -b --noEmit`)**: Passed (exit code `0`).
- **Website Unit Tests (`npm test` / `vitest run`)**: **1/1 test file passed, 5/5 tests passed** (`469ms`), verifying all 5 interactive terminal scenarios, all 13 supported commands, secret redaction in the `security-issue` scenario, unsafe command rejection, all 11 documentation sections, and local documentation keyword search.
- **Production Build with GitHub Pages Base Path (`VITE_BASE_PATH="/proofrail/" npm run build`)**: Passed (exit code `0`, built in `1.33s`):
  - `dist/index.html`: `1.55 kB` (gzip `0.72 kB`) — verified `/proofrail/assets/...` asset URLs
  - `dist/assets/index-*.css`: `12.82 kB` (gzip `3.22 kB`)
  - `dist/assets/index-*.js`: `346.86 kB` (gzip `106.03 kB`)
- **CLI Non-Interference Check (repo root)**: `npm run lint` and `npm run typecheck` both exited with code `0`.
- **Automated Chrome Browser QA**: Timed out waiting for Chrome's "Allow remote debugging?" dialog approval, so live visual/DOM inspection in Chrome was not completed automatically. Please inspect the running dev server directly at `http://127.0.0.1:5174/`.

---

## 6. Known Limitations

1. **Automated Chrome visual check pending**: Live browser automation could not connect without user approval of Chrome's remote debugging prompt; manual visual review at `http://127.0.0.1:5174/` is recommended across desktop and mobile widths.
2. **GitHub links use provisional repository URL**: `website/src/config/site.ts` defaults to `https://github.com/proofrail/proofrail` until the founder creates and pushes the public repository.
3. **Google Fonts stylesheet**: `index.html` links to Google Fonts (`Inter` and `JetBrains Mono`) with clean system sans/monospace fallbacks so the site remains readable offline or in restricted networks.

---

## 7. Unreleased Product Features (Explicitly Labeled on the Website)

- Public npm package distribution (`npm install -g proofrail`) — marked as **Planned (Phase 2)**.
- Dedicated Python, Rust, and Go language adapters — marked as **Planned (Phase 2)**.
- Pro (\$19/month proposed) and Team (\$39/user/month proposed) editions, dashboards, and centralized history — marked as **Planned (Phase 3)** with no checkout or billing code.

---

## 8. Decisions Requiring Founder Approval

1. **GitHub repository URL**: Confirm or update `githubRepoUrl`, `githubIssuesUrl`, and `githubDiscussionsUrl` in `website/src/config/site.ts` before deploying.
2. **Repository push & GitHub Pages enablement**: Approve pushing the repository to GitHub and enabling **Settings → Pages → GitHub Actions**.
3. **Final licensing & npm package name**: Confirm MIT license and `proofrail` package name prior to Phase 2 public launch.
