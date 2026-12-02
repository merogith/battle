# Story Mode content and experience review

Review all content a Story player can encounter, including generated or inherited copy, contextual hints, optional threads, stock trainer lines, recovery messages and old saves. Use the effective text the current build presents. An inline scene, its revision, selected speaker, runtime substitution and branch can all contribute to one delivered line. Keep source-only, rendered checkpoint, continuous route, ordinary battle and human play evidence distinct. [Story reference](../game-reference/WORLD.md) · [Story playbooks](story-loops.md) · [World systems](world-systems-loops.md)

## Build the worklist from shipped content

Run the following from the repository root. The resulting feature rows contain story entry keys, static controls, dynamic catalogs, open case IDs and the corresponding checks.

```sh
npm run --silent audit:game -- --check
npm run --silent audit:game -- --scope story --json > /tmp/battle-story-worklist.json
```

| Review group | Expand under each feature |
| --- | --- |
| Main journey | Public title and Continue, setup, Pallet and first partner, all towns and roads, intermissions, badge rewards, League, Hall, Mystery outcomes, Crucible and second run. |
| Story and lore | Formal main, faction and anomaly scenes, each speaking and narrative act, each choice and conditional reply, local road outcomes, all Open Circle chapters and Archive variants, inactive and eligible restricted-generation content. |
| Small copy | Attributions, Pokémon forms, NPC names, guest substitutions, optional guide lines, facility intros, defeat tips, quest and item labels, alerts, empty states, payment prompts and save receipts. |
| Interface and accessibility | Town hub, route and battle HUD, Party, Bag, PC, Notebook, Atlas, Journal, Archive, Collection, settings and child panels. Check controls, typography, hierarchy, audio cues, focus, scroll, keyboard and touch. |
| Economy and preparation | Every shop and service, displayed gate and price, purchase or training preview, cancellation, denied commit, debit, reward, eligible target, Bag receipt and next legal use. |
| Optional world | Camp games and untimed paths, Safari, wandering and legendary encounters, Daycare, Fight Club, Game Corner, Frontier, postgame rematches, secrets, hints and misses. |
| Persistence and recovery | Exact turn, interrupted results, retry, retreat, quota failure, copy and restore, interrupted choices, return shortcuts, and offline recovery. |

In the catalog, expand a scene key into rows for each displayed act and variant. Use its order within the scene when a phase occurs twice. Keep an authored but inactive line or game visible in the inventory with its current reachability evidence. Give substitutions, outcome receipts and return controls their own checks. Link each row to the parent feature and package digest.

## Review every delivered story beat

| Step | Check |
| --- | --- |
| 1. Establish the context | Record the scene key, starting place, prior choices, narrator or speaker, what that speaker can know, and why the player is here. Check the initial title, visual cue, dialogue order and skip or exit controls. |
| 2. Read the exact text players see | Read the rendered line in order. Compare names, spellings, credits, dates, numbers and locations with earlier and later records. Look for internal identifiers, contradictions, repeated instructions and promises of actions or items that never appear. Compare brief captions with spoken playback where applicable. |
| 3. Check the choice as a transaction | Read each available option from the same starting state. Decide what the player can reasonably predict. Choose once, see the immediate reply, and verify any saved flag, receipt, amount, ownership or unlocking. On cancellation and denied saves, verify what remains available. |
| 4. Follow the consequence | Continue to the next town, fight, chapter, or Journal entry and check what it remembers. Fork the starting save for the opposite answer. For a shared callback, test every compatible set of earlier choices. Check that a private choice stays private. |
| 5. Return and replay | Leave with each supported return action, check focus and reading position, reload a checkpoint, and read the entry from the Archive. An archival read should represent the original journey and have no gameplay side effects. |
| 6. Check presentation | Use the first visible frame before an automated click can scroll. Read in narrow portrait and short landscape, with larger text and reduced motion where relevant. Observe the previous and next frame for continuity, overlap and missing art or audio. Pair screenshot evidence with input or state assertions. |

Record the exact line or element, its intended purpose, and the first mismatch. Keep functional defects separate from judgments about pacing, character voice, tone or enjoyment. A reader who received only the in-game context should be able to explain the objective and choice in their own words. Record prompts, wrong turns and where the reader stopped. Keep scenes and lines that already work when making a local edit.

## Run the review in passes

1. Play one continuous public route from title to postgame and follow the text through the destination, receipt and return. Record each encounter’s ordinary or controlled outcome. Run a contrasting rule set, road choices and chapter answers for conditional material.
2. Assign separate reviewers to authored story, critical paths and combat, interface, facilities and economy, and optional world systems. For rare states, stage a saved checkpoint first and drive the real UI from there. For discoverability and story comprehension, give a fresh player a goal without revealing the route or the expected interpretation.
3. Use existing engine and data checks to enumerate conditions that are expensive to play one by one. Use representative live matches for timing, balance and turn usability. Always exercise a changed story line or UI control in its normal player route, including the affected branch and an adjacent branch.
4. Repeat the fix on a verified package in a fresh context. Record open coverage by scene, element, variant and evidence type. A full campaign trace, a source-layer census, and a branch pair with a staged save each close different obligations.

The current Story scope returns 36 feature families and 1,533 unique register IDs, including the shared app surfaces a Story player uses. Use those IDs as denominators for the worklist, with build-specific outcomes and substep evidence stored per round. [Coverage register](../PLAYTEST_COVERAGE_REGISTER.csv) · [Story experience audit](../STORY_EXPERIENCE_AUDIT.md)
