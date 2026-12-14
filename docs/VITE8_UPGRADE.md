# Vite 8 upgrade — 2026-10-12

## Execution contract

- Objective: upgrade Canvas from Vite 5 to Vite 8 with working React Fast Refresh, production bundling, and the existing prerender/validation pipeline.
- Current milestone: local implementation and verification completed. Production has not changed; no commit, push or deployment was performed. Vue migration remains the next milestone.
- Acceptance: policy checks, isolated full build, browser rendering, controlled HMR with React state preservation, reviewed dependency/config diff.
- Baseline HEAD: `4d0fba3c09da2f364e0c929cb188e5ad7b4837ff` on `main`.
- Preserve existing edits: `src/App.jsx`, `cases.mjs`, `cases2.mjs`, `rw7.mjs`, `rw8.mjs`, `rw9.mjs`.
- Backup: `/tmp/canvas-vite8.OsE9zy/{package.json,package-lock.json,vite.config.ts}`. Build artifacts and benchmark harness also live in this session directory.
- Rollback: restore only the three upgraded files from the backup, then run `npm ci --ignore-scripts`. Do not revert unrelated edits.

## Baseline

- Node 22.15.0; Vite 5.4.21; React plugin 4.7.0; React 18.
- Production bundling: Vite reports 2.93 s; complete CLI wall time 3.86 s (one run).
- Controlled HMR probe using project config and Chromium: server startup 126 ms; five module-trigger-to-DOM samples 24, 24, 25, 23, 23 ms; median 24 ms. React state preserved, no browser errors.
- HMR probe uses a virtual React component and explicit `reloadModule`; it excludes filesystem watcher latency and is not a measurement of every real page.
- The historical 553-route / 227-second prerender figures in HANDOFF are no longer a current baseline. That section records subsequent improvements and many routes have since moved to other projects.

## Completed implementation

- `vite`: 5.4.21 → 8.3.4; `@vitejs/plugin-react`: 4.7.0 → 6.1.2; lockfile regenerated with `npm install --ignore-scripts --no-audit --no-fund`.
- All direct runtime dependency versions, including React 18.3.1 and the shared UI package, remain unchanged.
- Explicit build target preserves the resolved Vite 5 baseline: es2020, Edge 88, Firefox 78, Chrome 87, Safari 14. CSS inherits the same baseline.
- Retained the compatibility layer for `rollupOptions.manualChunks`; `react-vendor` chunk still exists. No need to mix a chunking redesign into this upgrade.
- Start-work discipline led to an isolated output directory, backups, preserved user edits, and a local-only completion boundary.

## Verification and measured limits

- `npm run build -- --dist /tmp/canvas-vite8.OsE9zy/full-dist` passed policy validation, production build, public asset pruning, Chromium prerender, content validation, and sitemap generation.
- 25/25 routes prerendered, no readiness timeout warnings. Full build script reported 7 seconds, excluding policy validation; Vite's bundling phase reported 1.07 seconds.
- First Vite 8 CLI build wall time: 2.25 s versus baseline 3.86 s, approximately 42% lower. Single-run figures, not a controlled statistical benchmark; browser probes and builds overlapped during preliminary runs.
- Controlled HMR probe: startup 154 ms; samples 32, 23, 23, 23, 22 ms; median 23 ms. No meaningful HMR speedup established versus the 24 ms baseline. React state was retained in all five updates; no browser errors.
- The temporary virtual-module probe needed an absolute-ID resolver and Vite's own `transformIndexHtml` preamble for plugin-react 6. This was a harness-only adjustment; application code did not need a corresponding fix.
- Focused MDX dev transform and production build (write disabled) both passed.
- Chromium smoke: `/`, `/all`, `/governmentdebt`, `/ecfaresearch`, `/brief`, `/internationaltaxops` passed in dev and production. Nonempty rendered content and no uncaught page errors in all 12 checks.
- Existing large-chunk warnings and React Router v7 future-flag warnings remain; this upgrade does not resolve them.
- `npm ls --depth=0` and `git diff --check` passed. The six pre-existing edited/untracked files retain their original SHA-256 hashes.

## Exact state and next action

- Changed by this task: `package.json`, `package-lock.json`, `vite.config.ts`, and `docs/VITE8_UPGRADE.md`. HEAD remains `4d0fba3c09da2f364e0c929cb188e5ad7b4837ff`; changes are local and uncommitted.
- Usable now: Vite 8 dev server (`npm run dev`) and verified isolated production artifact under `/tmp/canvas-vite8.OsE9zy/full-dist`.
- Production: no deployment, DNS or provider change. No claim of externally delivered upgrade.
- Next migration task: inspect current `phenom-home` instructions and dirty state, preserve its React version, then build and verify an isolated Vue preview with the same pages, links, styles and prerender behavior. Do not start by porting the shared `phenom-ui` library.
- If reviewing this upgrade for a commit, stage only the four task-owned files; preserve `src/App.jsx` and the five existing scripts.
