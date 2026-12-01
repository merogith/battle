# App, save recovery and installed Story

The local packaged candidate was 2.0.8, commit `e06b020`, digest `d18f9da34dae85f8`. Tests used real Chromium contexts with disposable profiles and controlled network/storage conditions. The upgrade started from the v2.0.7 Git tree and served successive releases on the same local origin.

| Test | Observed result |
| --- | --- |
| Cold launch and loading | The fresh compressed public title transferred 188,585 encoded bytes, below the 1 MiB budget. The deferred-startup suite also passed direct entry, recovery from failed data loading, the first native battle action budget and a narrow draft recovery. This is the initial page load. Explicitly checking for updates installs the larger app shell. [Startup driver](../../../../tests/visual/deferred-startup.mjs) |
| Update and offline Continue | Installed the older Compact pack, created and saved a Story adventure, activated the candidate and continued that same adventure offline. Candidate activation measured seven requests totaling 6,771,673 server-file bytes. The subsequent pack-delta stage and offline Continue both measured zero requests. The initial Compact download stage measured 1,966 requests totaling 48,481,983 server-file bytes after the baseline shell was present. A clean offline update attempt showed actionable feedback. The deliberate online update check prepared the shell without opting into an optional media pack. [Upgrade driver](../../../../scripts/debug/installed-upgrade-playtest.mjs) |
| Recovery and settings | The packaged save-recovery suite passed newer-format protection, stale two-tab restore, scoped import and keyboard focus, denied preference writes, cross-tab settings and live Arena motion. Final-battle transaction failures were reproduced separately in Story. [Recovery driver](../../../../tests/visual/save-recovery-integrity.mjs) · [Battle outcomes](combat.md) |
| App shell | Keyboard focus in scores, browser Back, offline feedback and fullscreen capability fallbacks passed. [Shell driver](../../../../tests/visual/app-shell-controls.mjs) |
| Guidance and state | Five Node suite files passed covering attitude/persona and retry state, one-time catch and intro tutorial behavior, tutorial voice/text, and story text tone. This establishes the tested rules and rendering contracts. Human understanding of the tutorial and discovery of the two eligible rival cameos are still open. [Attitude suite](../../../../tests/suites/banter-v27.test.js) · [Tutorial suite](../../../../tests/suites/story-catch-tutorial-fire-once.test.js) |

The new run did not exercise a physical device's install/uninstall prompts, a long background suspension on iOS, or a Full-to-Compact conversion. The upgrade transfer counts depend on the particular pair of releases and the local server. Inspect fresh browser resource timing for title performance and separate that from explicit update and download actions.

To reproduce, serve the packaged release with compression, point `BATTLE_TEST_URL` at its `battle.html` and set `BATTLE_TEST_CHROMIUM` to the local browser. Each of the three browser suite files above runs using `node`. The upgrade command creates its own server.

```sh
node scripts/debug/installed-upgrade-playtest.mjs --baseline v2.0.7 --dist dist --out /tmp/battle-compact-upgrade
```
