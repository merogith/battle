# Engineering guide

Use the [game reference](game-reference/README.md) to find a player feature and its entry points. Use the table below to find who owns its behavior. Keep a fix close to that owner so a later change reaches every screen that uses it.

| Area | Source of truth | First useful check |
| --- | --- | --- |
| Story towns, encounters and facilities | `battle.html` coordinates entry, rules and state. `data/story/` and `data/dialogue/` hold authored content. | Reconcile the scope, then run the matching journey in the game reference. |
| Story randomness | `data/story/random.js` owns the 32-bit algorithm and seed bounds. Story launch and transactions supply the appropriate stream. | `npm run debug:replay -- 77` and [RNG regression](../tests/integration/rng-determinism.test.js). |
| Active run, preferences and backup | `data/game-storage.js` is the shared contract. `battle.html` owns Story transactions. `game-upgrades.js` owns backup preview and restore. | [Save and recovery](../tests/visual/save-recovery-integrity.mjs) and [exact-turn recovery](../tests/visual/story-exact-resume.mjs). |
| Install, update and offline storage | `game-update.js` handles activation. `data/app/offline-worker.js` handles worker requests and deadlines. `sw.js` owns integrity, caches, and pack state. The settings panel renders worker results. | [Worker verification](../tests/suites/release-integrity.test.js), [packaged update](../tests/visual/offline-pack-update.mjs), and [installed upgrade](../scripts/debug/installed-upgrade-playtest.mjs). |
| Local and competitive battles | Edit source under `scripts/competitive/`, then rebuild its browser bundles. Classic and Story attach to the simulator through `battle.html`. | [Simulator integration](../tests/integration/classic-simulation.test.js), then the normal battle controls. |
| Data delivery | The offline-manifest and release-graph builders define what ships. `dist/` is generated. | `npm run offline:manifest`, `npm run build:release`, and `npm run build:release -- --verify`. |

## Working in a large checkout

1. Resolve the feature with `npm run audit:game -- --scope <id>`. Read its guide and find the control that calls the runtime. Stable IDs and function names survive line movement.
2. Locate code with `rg -n` or `node scripts/debug/symbol-index.mjs --lookup <symbol>`. Lookup reads the current checkout and includes the app, worker, save and simulator sources. `npm run debug:anchors` generates the broader index on demand.
3. Reproduce the failure before editing. Record the seed, run rules, entry point, expected outcome and the first point where state diverges. For an install issue record both release digests, the app scope, worker state and which files actually transferred. Use disposable saves for deletion or fault injection.
4. Keep the public contract small. Give a new module one owner and pass its state or dependencies in. Extract one coherent operation at a time. Keep existing entry points and durable formats through the migration. Move callers and add the regression in the same change.
5. Run the nearest regression and a normal player path. For a shipped script or asset, regenerate the manifest and test the verified package too. Record which paths used ordinary controls, fixtures or controlled outcomes. Run the full suite when shared runtime behavior changes.

## Randomness and save guarantees

- World choices that consume a roll use the saved `runSeed` and world cursor. An entered encounter can derive a private seed from its stable event identity. Timeline combat saves its own cursor with the native simulator snapshot. Existing cursor math and storage keys carry forward.
- Pass the random function explicitly into a build or encounter. Seed zero is valid. UI, particles, third-party libraries and Quick Battle use native randomness. Deterministic flavor text can derive a display seed. CSV loading selects a stable representative and leaves option rolls to team creation.
- A failed write restores relevant game state, including the cursor when a choice consumed it. Exact Continue restores a committed turn. An incompatible snapshot restores the locked encounter. Delete Run compares the current save with the reviewed copy before removing the active slot.

## Install and storage controls

| Player action | What happens |
| --- | --- |
| View or compare offline packs | Reads the size manifest. Download starts when the player chooses Download all. |
| Install the app | The browser or device owns the install prompt and shortcut. The worker verifies the core game before taking control. |
| Download, pause, resume, repair or switch packs | The worker verifies bytes and retains completed files. A new pack applies after verification. Compact uses still sprites and short audio. Full includes the animated sprites and longer audio. |
| Check for updates | Stages a complete core, then uses a safe boundary to activate. Media is updated separately by content hash. When rolling back a release, leave the connection available until the matching pack is ready. |
| Clear temporary files | Removes the game's on-demand runtime cache. The verified shell, offline download, preferences and saves stay available. Cached media is capped at 24 MiB with a 2 MiB per-file limit. Large media has an explicit pack. |
| Remove offline files | Removes the current installation's optional pack and runtime media and retains the core and progress. Older shared caches are cleaned by owned entries. Other app scopes remain usable. |
| Delete Run or uninstall | Delete Run removes the confirmed active slot. The browser or OS removes the installed icon. Export a backup before clearing website data or moving to a different device or browser profile. |

Cache Storage is shared within an origin. Versioned shell and runtime names identify their service-worker scope. The stable media store owns records by absolute request URL. Keep a staging game on a separate origin or browser profile when it needs its own saves. Browser quotas, eviction, and Home Screen behavior still belong to the platform. [Cache Storage](https://developer.mozilla.org/en-US/docs/Web/API/CacheStorage) · [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)

## Performance and release checks

| Check | Measure on the same artifact and profile |
| --- | --- |
| Cold and warm entry | Title usable under the 1 MiB transfer target. First native action under 5 MiB with standard compression. Measure initial title, first game action, optional download and updates independently. |
| Sustained play | Use the [facility probe](playtest-evidence/story-v2.0.8/round2/devices.md#reproduction) for post-collection heap, detached nodes, listeners and input timings with effects on. Use the [battle session](../tests/visual/battle-long-session.mjs) for turn rendering, log limits and checkpoint growth. Test resize and short landscape during the same session. |
| Offline lifecycle | Exercise old install → update → offline resume → known-good rollback, pack switch, quota error, pause with the initiating tab closed, cache eviction, and distinct cleanup controls. |
| Platforms | Browser automation verifies viewport, keyboard, state, and request behavior. Native install prompts, OS removal, background suspension, eviction pressure and prolonged play need device runs. |

Use `node --expose-gc scripts/debug/perf-bench.mjs` for a quick engine and parser comparison. It reports failed parser calls separately and samples heap before and after the turn block. Use the packaged browser checks for player-facing timing and retained objects.

Profile the biggest measured cost before moving more code. The next boundaries to extract are Story save transactions and the offline settings view. Keep the named backend owners above and move the UI action, restore behavior and regression together. Reuse the worklist and put the results beside the tested digest. [Release runbook](north-road/RELEASE.md) · [Coverage register](PLAYTEST_COVERAGE_REGISTER.csv) · [Implementation evidence](playtest-evidence/story-v2.0.8/round2/implementation.md)
