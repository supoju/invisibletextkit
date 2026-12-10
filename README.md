# Invisible Text Kit

Private source of https://invisibletextkit.com. This repository starts from the accepted, indexable formal-domain release, not an older preview candidate.

## Authoritative release
- Worker: `invisible-character-dev-preview` (historical identifier; do not rename/migrate).
- Entry: `worker-domain.mjs`; config: `wrangler-domain.jsonc`.
- Apex and www are retained in this config. Formal public pages are indexable; the workers.dev host and errors remain noindex.
- Source build deliberately emits the accepted noindex base; the host adapter applies formal-origin and indexing policies at response time.
- `build-power.py preview` builds the complete current product. Do not use an older `wrangler*.jsonc` as the publishing entrypoint.

## Fresh setup and release gates
Node 22, Python 3.12:

```
npm ci
python3 -m pip install -r requirements-ci.txt
npm run ci
```

The current R7 v2.1 text-engine contract is exercised by `fancy-r7-regression/engine-v21.test.mjs` (5000-unit/100-line accepted limits), alongside current copy/session/negative tests. `batch-tests/engine.test.mjs` and its original 100000-unit v1 fixtures remain immutable historical inputs, not the current release gate; do not restore the old capacity or edit fixtures merely to satisfy that obsolete contract. The first generic test discovery exposed this historical-contract mismatch; no product source was changed to resolve it.

`ci` checks source/config, builds all pages, runs product unit/regression tests and formal-domain/indexing tests, then validates the current Power contract and immutable provenance. Tests fail closed. GitHub Actions provides a second visible, non-deploying CI check; Workers Builds independently runs these same gates before deployment, rather than racing a GitHub check that might fail later.

## Cloudflare native Git deployment
The existing Worker is connected to `supoju/invisibletextkit` through the Workers Builds API, production trigger `invisibletextkit-production-main`, branch `main`, root `/`. Only main matches the trigger; no non-main preview trigger is configured.
Build command: `python3 -m pip install -r requirements-ci.txt && npm run ci`.
Deploy command: `npm run deploy`.
Disable non-production-branch builds. Provider-managed build authorization remains within Cloudflare; no Cloudflare token is stored in Git or GitHub Actions.

Each release must be verified from a real post-connection push, successful native build, explicit Version ID matched to active traffic, and live index/route/tool smoke. A configured connection or green GitHub badge alone is not proof of a deployment. If installation, building or tests fail, Cloudflare must not execute deployment and the previous active release remains live. Do not manually deploy to imitate proof of a Git-triggered build. Rollback must target a previously verified Worker version and then reconcile Git source before the next main push.

## Editing and provenance
Existing layered product sources/contracts are immutable acceptance baselines and include exact hash locks. Intentional product changes need an explicit reviewed overlay/contract update; never re-freeze locks merely to suppress a failure. Historical `handoff.md`, `report.md`, manifests and preview configs remain only because inherited locks reference them: they are not current deployment instructions. The authoritative instructions are this README plus the formal wrapper/config.

`dist`, secrets, local runtime state and new QA outputs are ignored. `evidence/input-snapshot.json` and contract browser images are non-secret, required frozen build/provenance fixtures, not production user data. Existing main pushes will update the public domain once native Git connection is completed. PR branches do not publish.
