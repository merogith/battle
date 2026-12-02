# Delivery, installation and portable saves

Run these goals against a frozen package. Use **A** for the last verified package and **B** for the candidate. A release identity includes the source revision and patch, `dist/release.json`, and the hashes of the files actually served. A test of the development server can diagnose a defect. Package signoff needs evidence from the assembled artifact. [Game reference](../game-reference/APP.md) · [Release runbook](../north-road/RELEASE.md) · [Coverage register](../PLAYTEST_COVERAGE_REGISTER.csv)

For each attempt, record package digest, URL and app scope, fixture and mode, browser or device, input, network condition, expected outcome, actual outcome, and the screenshot, trace or report path. Record compressed network bytes separately from installed storage. Compare only the save fields a step owns, and keep room credentials and personal saves out of the evidence. Label browser fixtures, real-device observations and hosted checks so that a passing test establishes its actual coverage. [Evidence plan](../FULL_SCALE_PLAYTEST_PLAN.md)

### QA-D01 Build, serve and promote the verified artifact

**Priority** P0

**Preconditions** Retain package A and its manifest away from `dist/`. Pin B's source, dependencies and generated inputs. Record the intended deployment URL and artifact root. Use the toolchain specified by CI and record its version.

1. Record the commit and worktree state. For a patched checkout, record the patch along with the commit so the source can be reconstructed.
2. Regenerate changed generated inputs before freezing B. Use `npm run build:pwa` when bundled inputs, icons or sprite metadata need regeneration. Use `npm run offline:manifest` when packaged files changed and generated bundles already match. The manifest and worker identify the same release.
3. Run `npm run audit:game -- --check`, the Quality checks and `npm run build:release`. The build names the exact candidate and rejects missing files and stale hashes.
4. Run `npm run build:release -- --verify`. Save `dist/release.json` and the package hashes. A corrupted or missing file should fail verification. Exercise that negative case on a disposable copy and retain the failure evidence.
5. Serve B at the intended base path. Fetch the title, battle shell, Arena shell, worker, web manifest and one optional media file. The responses agree with the verified package. Game navigation and installed scope work under that path.
6. Run the packaged player gate. When sharding, keep fixture and runner options identical, use one output directory and port per shard, and require every shard to pass for the same package. Record engine tests and browser results alongside the artifact they covered.
7. Confirm the promotion artifact identity against the player-gate report. After an authorized deployment, load the deployment URL with a fresh profile. The displayed version and served release digest agree with B. An existing profile can still Continue and can obtain the update through the documented path.

**Variants and evidence** Run at the actual Pages base path and at loopback for comparison. Check the allowlisted output and release graph as well as the version string. An automated localhost result does not establish that the hosted origin serves those same bytes.

**Automation and remaining proof** The builder verifies contents and reachability. The player gate checks the actual packaged game and records source and package hashes. Capture independent checks against the staged and published URLs when available. [Release builder](../../scripts/build-release.mjs) · [Release integrity tests](../../tests/suites/release-integrity.test.js) · [Packaged player gate](../../scripts/debug/release-candidate-playtest.sh) · [Pages workflow](../../.github/workflows/static.yml)

### QA-D02 Launch routes and cold-start readiness

**Priority** P0

**Preconditions** Use one fresh browser profile with no cache, worker or game save and one profile for each save fixture. Retain parseable current, compatible older, inactive, malformed and newer-version saves. Capture request records from cold launch. Fault fixtures can withhold or corrupt one named boot resource at a time.

1. Open the public title at the package root in a fresh profile. The launch controls are usable and the version is visible. No battle data, optional media or pack installation starts simply from viewing the title.
2. Open the Battles disclosure and browse Battle options. The correct choices, preset and eligibility cues are available while the battle-only datasets remain deferred. Save the exact requests for this step.
3. Open Settings, Offline play or the recovery entry directly. Each lands at the matching surface with an actionable first control. Reopening the page after the one-shot entry resolves leaves a normal launch route. Test old query and fragment links and a staging room invite separately.
4. Start Quick Battle or Arena through its visible launcher. The loading feedback follows required game files. A playable turn exposes the expected choice, and the first legal move resolves through the native engine.
5. Withhold a required resource in a cold context. The game gives a finite load failure and a way to retry. Restore the resource and retry without duplicate launch effects. Withhold optional art, dialogue or another optional domain in separate attempts. Its fallback leaves the required action usable.
6. Load the title with a current or compatible older active save. Continue shows the expected trainer and place, badge count or committed turn, then opens the matching journey. An inactive save keeps Story Mode available. Malformed, inaccessible and newer data expose the expected recovery route and remain unchanged.
7. Enter the Classic shell and Arena from the title separately. Return using their visible menu controls and browser Back. The result follows each surface's navigation contract, and independent modes leave the Story save intact.
8. Repeat warm with the installed core and the same required network fault. Record whether the worker served the verified resource and whether the visible state changed. Compare the cold and warm time to the actionable title and first playable turn under matching conditions.

**Variants and evidence** Run narrow portrait, short landscape, desktop keyboard and touch. Include a packaged prefix path and an installed launch. Capture request path counts, encoded bytes, browser cache state and the outcome after retry. Root URL routing, hosted headers and measured performance need evidence from the intended host and devices. [Delivery budgets and measurement](../north-road/RELEASE.md#4-save-offline-performance-and-rollback-fixtures)

**Automation and remaining proof** Deferred startup tests the lightweight title, delayed loading and eligible routes. Navigation and save checks cover guarded entry and return. Real-device timing and assistive reading of startup or failure announcements are separate observations. [Deferred startup](../../tests/visual/deferred-startup.mjs) · [Navigation regression](../../tests/visual/navigation-unification.mjs) · [Arena browser cases](../../tests/visual/competitive-playwright.mjs) · [Save recovery](../../tests/visual/save-recovery-integrity.mjs)

### QA-D03 Install, download and maintain an offline pack

**Priority** P0

**Preconditions** Use a secure isolated origin and separate browser profiles for Compact and Full. Prepare a disposable Story save, settings and a local backup slot as canaries. Keep a separate isolated profile for quota, eviction and deliberate file corruption. Capture the worker registration and pack state before starting.

1. Open Offline play and **Compare packs** from the title or Settings. The descriptions and size estimate distinguish Compact still sprites and short audio from Full animated sprites and longer audio. Previewing sizes reads the manifest without starting a pack transfer.
2. Open the installation control where offered. Cancel one native prompt and try again. A successful install launches the correct title and scope. On a platform that uses browser or OS menus, follow the guidance from the app and record the actual install flow.
3. Select the required pack and choose **Download all**. The app reports preparation and then progress while files are verified. A player can still reach the status, size estimate and pause control during work.
4. Pause after completed files can be observed, close the initiating page or app, then reopen. **Resume download** continues the same profile and reuses verified files. Confirm the final ready state only once the selected pack completes.
5. Disconnect the device or block connections at the test server. Cold-open the installed title, Continue the canary and resolve a legal Story turn. Confirm that sprites, relevant art and audio load or use the correct pack fallback. Reopen another supported local mode and record any denied network requests separately from transferred bytes.
6. Reconnect and switch packs through the visible selector and corresponding **Switch to** action. The new plan reports the needed delta and reuses unchanged media. Disconnect once the new profile is ready and verify the expected sprite and audio behavior.
7. Simulate an evicted or corrupt core file and one optional media file in separate copies. Readiness reflects the missing content. **Repair offline app** and **Repair download** restore the affected content without unnecessarily refetching verified files. Inject one quota or stalled transfer case and verify a visible Retry or Resume path with the saved canary intact.
8. Open **Storage and uninstall** and cancel **Clear temporary files** once. Confirm it on the next attempt. Temporary runtime files clear while the verified shell, selected pack, run, preferences and slots survive. A request started before cleanup cannot silently refill the cleared runtime entries.
9. Cancel **Remove offline files** once, then confirm. The optional pack is gone, the title and core remain playable within their coverage, and a second open tab reports that the pack is available to download again. The run, preferences and slots still match their canaries. Uninstall the shortcut on a disposable device and record the actual OS result separately from removing cached files or clearing website data.

**Variants and evidence** Cover Compact, Full, Full-to-Compact, first offline launch before and after installation, pause while open and after the initiating tab closes, a partial transfer with network loss, and two app scopes on one origin. On hardware, try background suspension, process kill, rotation, low free space and Safari-tab versus Home Screen storage. A browser download report does not prove the OS retains a pack under storage pressure.

**Automation and remaining proof** The pack browser suite covers pause, resume, delta, repair and removal. Run `BATTLE_TEST_SWITCH_PACK=1 node tests/visual/offline-pack-update.mjs /path/to/A dist` to include an installed Full-to-Compact switch. Exercise separate campaign runs with `--offline-pack --offline-profile=compact` and `--offline-pack --offline-profile=full`, with offline-turn resume enabled where the fixture supports it. Native prompts, cache eviction pressure and OS uninstall need actual devices. [Offline pack suite](../../tests/visual/offline-pack-update.mjs) · [Campaign driver](../../scripts/debug/player-playtest.mjs) · [Browser and worker integrity](../../tests/suites/release-integrity.test.js)

### QA-D04 Stage updates, preserve the session and rehearse rollback

**Priority** P0

**Preconditions** Freeze distinct A and B on a controlled origin with a compatible Story fixture, a complete A pack and a separate partial-pack fixture. Know one changed core file and either one changed media file or a verified zero-media delta. Make a rollback plan before starting and retain artifacts outside the deployment directory.

1. Install A and open a saved run. Record active worker, shell and pack identities, the save boundary and the files cached by profile.
2. Stage B at the same origin. From the title or Settings choose **Check for updates**. The visible status follows staging and verification. A verified B candidate waits while another tab is busy with a draft, pending turn or other blocked action.
3. Withhold or corrupt one B core response in a disposable run. A remains usable, the failed verification is visible or diagnosable, and the session cannot switch to mixed or incomplete core files. Restore the response, retry and observe the clean candidate become ready.
4. Reach a supported activation boundary and complete the handoff. If the player sees **Save & apply update**, use a supported Story turn fixture and confirm its saved turn before activation. After reload, the reported version matches B, active tabs are usable and the expected in-game entry returns.
5. Open Offline play under B. Its delta estimate matches the verified changed files. Complete the optional update when requested. Compare content hashes and transfers for known changed and unchanged media. Disconnect, reopen B and continue the saved journey from the expected place or turn.
6. Repeat with the handoff canceled or a blocking tab kept open. No tab reloads while it still owns an unsafe action. Close the blocker or finish the action and retry. Record active and waiting workers and any UI focus that changes.
7. Serve retained A on the same controlled origin in the compatible rollback fixture. Wait for the verified A shell to activate, prepare the matching pack while connected, then reopen disconnected. Compare the save, version, file hashes and route with the expected A checkpoint. Repeat while the B optional pack is incomplete.
8. Stage B-only save data separately and assess the proposed recovery path against A. If A reports a newer save, leave those bytes intact and require a verified compatible forward repair. Never certify a rollback for data the old game cannot read.

**Variants and evidence** Check title and Settings triggers, returning from busy tabs, unchanged and changed media, failed shell verification, A → B → A, and a newer save that requires forward repair. Record installed and waiting state, requested paths and byte deltas, pre/post save comparison, offline reconnect and what the player saw during the transition.

**Automation and remaining proof** Run `scripts/debug/installed-upgrade-playtest.mjs` with `--baseline-dist`, `--dist`, `--rollback` and a separate `--out` per browser engine. Use the pack browser and worker suites to isolate update deferral and transfer behavior. Browser tests cannot establish how OS suspension, eviction or Home Screen lifecycle affects a backgrounded update. [Installed upgrade and rollback](../../scripts/debug/installed-upgrade-playtest.mjs) · [Pack update](../../tests/visual/offline-pack-update.mjs) · [Release worker checks](../../tests/suites/release-integrity.test.js) · [Exact-turn Story cases](../../tests/visual/story-exact-resume.mjs)

### QA-D05 Move a save and preferences between launch modes and devices

**Priority** P0

**Preconditions** Use synthetic saves with known team, party and PC identity, inventory, gold, badges, recorded choices, career records, settings, accessibility preferences and local slots. Pin a legally playable older fixture and an exact-turn fixture where compatible. Use a clean receiving profile and another with an existing run and its own downloaded pack.

1. Open **Save & recovery** and choose **Download complete backup**. The resulting file is valid V1 backup JSON and carries the documented portable records. Check that device download state, cached files, room tokens and diagnostics are absent from the portable entries.
2. Import the file in a fresh receiving profile. Review the source name, trainer, badges, party and affected records before restoring. Cancel once. The receiving profile remains unchanged, and focus returns to the import or backup control that opened the review.
3. Import again and confirm. The receiver reloads and shows matching Continue information. Open the journey and compare documented durable fields, including preserved identity, inventory and eligible checkpoints. Verify supported native resume where the exact-turn fixture matches.
4. Repeat in a receiving profile that already has a different active run, career history, preferences and an installed pack. Review and confirm the intended replacement. Existing archive data merges under the archive rules, and the receiver's device pack is unchanged. Keep the original backup available for a recovery comparison.
5. Import a supported older backup. The game migrates the data without losing valid move, form, item or progress information. Capture expected migration changes independently from gameplay changes. Separately import settings-only data and confirm the active run bytes remain intact while supported settings take effect.
6. Try malformed, oversized, invalid-party and newer-version files, one at a time. The file is rejected or referred to the appropriate update path. The previous run and backups remain readable. Test the file picker cancel and selecting the same file again after fixing an error.
7. Interrupt a restore after a write on a disposable profile or deny a subsequent write. The saved journal can restore earlier data on reopening. While rollback is blocked, a download contains the earlier records covered by the journal. Compare file content, persisted data and settings after recovery. A simulated denial records the rejected write and the successful retry.
8. Repeat export and import between a real Safari tab and an installed Home Screen launch, then reverse the direction. Transfer the file through the platform's normal Downloads or Files picker. Repeat between Android and another device or profile. Verify a cold reopen after the transfer and record whether each container actually shares or separates browser storage.

**Variants and evidence** Cover complete, settings-only, raw supported older run and valid local-slot backups. Include an explicit null prior entry during a partially applied import and two tabs holding different live runs. Use only disposable profiles for write-denial and partial-import tests. A local file transfer does not establish platform Files behavior or cross-device portability without the physical attempt.

**Automation and remaining proof** Migration and backup suites validate supported records and journal scope. Save/recovery and keyboard suites drive browser import, export and conflict states. Physical share sheets, download persistence, file chooser and cross-container transfers need device evidence. [Migration suite](../../tests/integration/save-migration.test.js) · [Backup tests](../../tests/suites/game-upgrades.test.js) · [Save and recovery browser suite](../../tests/visual/save-recovery-integrity.mjs) · [Keyboard navigation](../../tests/visual/keyboard-navigation.mjs)

### QA-D06 Verify hosted service dependencies and migration compatibility

**Priority** P1

**Preconditions** Use an approved isolated staging project, its public publishable or anon key and the exact staged static package. Use two independent browser profiles on different networks when available and synthetic room names. Record the deployment configuration, migration state and Realtime publication. Keep room bearers out of URLs, screenshots and shared logs.

1. Open the staged title and try a local mode before making any online request. Local play launches with optional online configuration absent or the SDK unavailable. Invoking online entry under those conditions produces a finite, actionable message and leaves the local route usable.
2. Follow the setup runbook on the staging project and verify the intended migrations and `pvp_rooms` publication. For an existing migration 006 project, apply 007 on staging before promoting the client that uses the new join RPC. Confirm the RPC is visible through PostgREST after its schema cache refresh.
3. Run the read-only backend checker with an explicit staging target. It probes table reads, host token visibility and legacy RPCs. Separately verify guest token visibility, direct-write policy and the new join endpoint against the staged schema. With authorization, run the mutating smoke only against the disposable project and require a Realtime UPDATE result.
4. From the public title, create a disposable room with one profile and open the staged invite in the other. The room and rules agree in both views. Resolve one draft or battle action and verify exactly one current revision appears in both clients. Record the staged package and backend versions together.
5. Interrupt the reply after a staged guest join has committed, then retry the same code in the same tab. The migration 007 room preserves its one guest reservation and the same tab reattaches. A different profile cannot claim the same reserved seat. Record the visible recovery and the sanitized revision without recording the bearer.
6. Check a supported mixed client/backend rollout fixture. An older client follows the legacy route. The new client only uses the legacy fallback when the new RPC is definitively unavailable. A timeout, arbitrary server error or known possibly committed retry leaves a bounded recovery action. The legacy fallback alone does not prove recovery from a lost join response.
7. Open Gauntlet scores through the title with normal, empty and deliberately unavailable staging data. Loading, empty and error states remain distinct. Closing and reopening keeps focus usable. Check one explicit staging submission only where authorized and label the leaderboard as honor-system in evidence.
8. Reload and return to the local Story canary. The service failure and room lifecycle have not altered its save, backup slots or settings. Carry the hosted findings into the separate two-device playtest for battle behavior.

**Variants and evidence** Check configured and unconfigured builds, SDK or backend unavailable, missing Realtime publication in a disposable project, compatible previous client, staggered migration and same-tab reconnect. Full refresh or OS kill loses an in-memory bearer and is a separate recovery case. Record sanitized request/result status and both visible player outcomes. Hosted checkout needs the right project and authorization, and can be marked blocked before any mutation if staging is unavailable.

**Automation and remaining proof** The local room suite uses a mock. A disposable local database fixture can establish RPC and policy behavior under its declared roles. The configured Supabase endpoint, publication, network behavior and migration cutover need staged verification. [Online setup and operations](../ONLINE_PVP_SETUP.md) · [Backend checker](../../scripts/online/pvp-backend-check.mjs) · [Mock room suite](../../tests/visual/online-native-room.mjs) · [Hosted-room staging script](../north-road/RELEASE.md#5-real-hosted-room-staging-script)
