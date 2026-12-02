# Battle step-by-step QA

Use these player goals to turn each part of a playthrough into a check with an expected result. Run them against a verified package. The [full-scale plan](../FULL_SCALE_PLAYTEST_PLAN.md) owns the research charters and release decision. The [coverage register](../PLAYTEST_COVERAGE_REGISTER.csv) owns the inventory of individual features, controls and branches. A goal below groups actions into a journey. Link its results to the relevant register rows and record the variants actually exercised.

## Test one action at a time

1. **Freeze the build and starting state.** Record the release ID and digest, previous digest where relevant, browser and OS, viewport and zoom, input, settings, network profile, and fixture or route to the starting point. Give every run a fresh profile by default. Use the same profile only when history, repeated use, upgrade, or recovery is part of the case. Use disposable data for storage and network fault tests.
2. **Set the expectation before acting.** For every actionable step name the visible starting state, one player input, the immediate response, and the allowed next action. If the step changes progress, add the exact expected state delta and the records that must be preserved. For an async action, specify the pending, settled and timeout observations and how you will recognize each.
3. **Check the initial frame before any input.** Look for the right screen, selected item, visible focus, enabled or disabled reason, and meaningful control labels. Check layer order and overlays. For an action expected to be immediately available, capture its first settled frame and check that the label fits and the center and edges hit the intended control. Playwright clicks can scroll an off-screen button into view. An intentionally lower control gets a separate scroll step and a visibility check before activation.
4. **Make one input and verify the result.** Separate opening from selection, preview from confirmation, and dismissal from returning to the prior activity. For repeated actions such as turns or training purchases, verify each iteration. Inspect immediate feedback, changed and preserved UI, the updated focused/active element, legal next actions, and the visible or persisted state affected by the input. For timing, use observable milestones and capture any delay measured against the agreed deadline.
5. **Verify consequences at the transaction boundary.** On a write or commit, compare the state before and after, including exact costs, quantities, rewards, ownership, unlocks, or match score. After cancellation, denial or failure, compare the protected values and prove that a legal retry works. Where replay or duplicate submission matters, prove the operation applies only once. Reload at a planned checkpoint and compare the restored UI and persisted records. Keep this data local or redact it in shared evidence.
6. **Verify the exit and one repeat.** Close the top layer and check its parent, focus, placement and selected state. Take the planned route back, check the next available action, and reopen the surface where state resets or carries forward. Treat visible Back, Escape and browser Back as separate variants where supported. A screenshot by itself cannot verify pointer delivery or focus.
7. **Record the first divergence.** Capture the actual result and a trace frame, screenshot or log reference against the exact step. Mark dependent steps blocked if their prerequisites failed. Continue independent cases on fresh profiles. Retries receive separate attempts and the original failure stays in the record. A flaky case stays open until its triggering conditions and the candidate result are understood.

For the scripted lane, explicit assertions must run immediately after the player action they verify. Keep timeouts tied to a visible or recorded condition. Add screenshots for layout, motion samples for timing and effects, and saved-state comparisons for persistence. For blind runs, provide only a player goal and starting context. Review the observed steps against the same criteria after the session. Preserve each lane’s label, and keep fixture entry, forced battle results, test transport, physical device, hosted service and participant evidence distinguishable. [Evidence lanes](../FULL_SCALE_PLAYTEST_PLAN.md#scope-and-evidence)

A numbered playbook item can contain several sub-actions or variants. Give each its own evidence row, using stable substep IDs such as `I04.02a` for Tab and `I04.02b` for Page Down. The same applies to choosing a move, seeing the turn resolve and opening the next decision. A test that checks only the last screen leaves the intermediate substeps unverified.

For style consistency, compare equivalent states side by side on the same build and settings. Compare two dialogs, two disabled actions, or two result panels for typography, spacing, action order, focus, contrast and loading or error treatment. Record the specific difference and the player consequence. For a visual regression, keep the before and after frames in the same viewport. Pair them with a hit test, keyboard focus check or text measurement when the defect affects interaction.

### Step record

Record one row or JSON line per action. Use the same goal and step number on reruns. Record more than one observation for a step when its pending and settled states both matter.

| Field | Example |
| --- | --- |
| Candidate, goal, variant, step | `<release digest>` · `QA-I01` · short landscape / touch · open Details |
| State before | Party visible, Pikachu selected, no child dialog, save recorded |
| Input | Tap Pikachu’s Details control after checking its visible hit area |
| Expected | Pikachu’s dialog is topmost, its heading and Close fit, Party receives no input, save bytes stay identical |
| Observed and next action | Record the heading, focused element, hit-test result, state comparison, and usable Close action |
| Result and evidence | `pass`, `fail`, `blocked` or `unobserved`, with trace frame and attempt timestamp |

Use `observed` for a research outcome and `unsupported` only when eligibility has been checked. Never mark a whole scenario passed when one applicable step is unverified. [Full evidence rules](../FULL_SCALE_PLAYTEST_PLAN.md#10-evidence-metrics-and-release-gates)

## Player goals

| Workstream | Coverage in its playbook |
| --- | --- |
| [Story, field tools and recovery](story-loops.md) | Opening and retry, towns and gyms, Party and PC, Bag, exact resume and backups |
| [World systems](world-systems-loops.md) | Optional and longer routes, including capture, training, activities and progression |
| [Battles](battle-loops.md) | Classic setup, active turns and results, Gauntlet and Arena |
| [Online rooms](online-loops.md) | Invite, join, authoritative turns, interrupted sessions and series |
| [Interface and accessibility](interface-loops.md) | Party Details, nested panels, navigation, reading and training, Collection, battle presentation and loading |
| [Delivery](delivery-loops.md) | Install, offline use, verified updates and portable progress |

Use the [Story Mode content and experience review](story-editorial.md) for element-by-element and line-by-line testing, including generated and inherited content.

Read the public route before staging a fixture. Use realistic saves to reach rare or lengthy branches and run some complete routes with player inputs. Assertions on a staged result cover what happens after the result. Completing the same fight through ordinary moves covers combat. For deeper checks of published moves, forms, legal teams and random outcomes, run the existing mechanics, differential and seeded sweeps against agreed expectations. [Game scopes](../game-reference/README.md) · [Engine tests](../../tests/README.md)

## Which runs to do and how many

Start with **12 high-impact scenario executions for each release candidate**. Reuse existing automation where it exercises the same steps. This is the first batch of a release run and the full release gate also covers affected features and the supported targets. For a small change, add the exact modified path and its nearest shared control or next milestone.

| Start here | Verify in the first execution |
| --- | --- |
| QA-S01 | Fresh Story start through choosing a starter |
| QA-S02 | First resolved Rival match and a deliberate recovery route |
| QA-I01 | Open and close Party Details on short-landscape touch |
| QA-S06 | Cancel a PC drag, then deliberately complete a transfer |
| QA-S07 | Cancel a Bag selection and deliberately complete a separate legal use |
| QA-S08 | Continue an exact saved turn, then settle the result once |
| QA-S09 | Review a backup and protect a newer save against replacement |
| QA-B01 | Finish an ordinary Classic battle and start a new one |
| QA-O01 → QA-O04 | Join with two clients and resolve the first online turn |
| QA-I03 | Navigate Back through Story setup and reach the public title |
| QA-D03 | Cold-launch and Continue from an installed offline pack |
| QA-D04 | Update a running installation, then rehearse package rollback |

Plan **60–90 goal × variant executions for the first full rotation**. This is a starting budget, with one default run per goal, then a second execution for high-risk paths under a different input, starting state, failure or return route. A five-step journey run twice counts as two executions and ten step results. Report goals, executions, and step results independently. For each execution, name the expected variant before testing.

| Pass | Assignment | What to vary |
| --- | --- | --- |
| Baseline | One normal public route per core behavior and at least one long uninterrupted journey | First visit, deliberate input, clean profile, representative team and seed |
| Boundaries | Prioritize P0/P1 and modified systems | Disabled or empty states, full storage or roster, rapid repeated input, dismiss, failure followed by retry, reload between commit and next action |
| Interface | Cover each shared control family at least once in every relevant input and viewport class | Desktop mouse and keyboard, narrow touch portrait, short touch landscape, tablet, large text or zoom, reduced motion and muted audio |
| Integration | Add targeted combinations where failures can compound | Two tabs updating a save, transport interruption during replacement, rotation while a result is visible, offline update with paused media download |
| Confirmation | A fresh tester reruns each fixed significant issue and one adjacent path | Original build state and input, then one meaningful variation on the rebuilt candidate |

Pair parameters deliberately when they can affect each other. Use additional browser engines for engine-dependent behavior and actual devices for platform and assistive input. Add a blind session for a change in discoverability or flow. Rotate goals with sparse evidence into the next run. The meaningful threshold is coverage of failure modes and player-visible outcomes on the target release. [Experiment and model-based play](../FULL_SCALE_PLAYTEST_PLAN.md#9-test-voluntary-play-learning-strategy-and-access)

## From a failure to verified

Have a second tester reproduce from the same public start or checkpoint before reading the diagnosis. Add the narrowest failing regression with the observed symptom and an invariant where appropriate. Rebuild, rerun the individual scenario and one adjacent path, then run the relevant packaged regression checks. Keep both results with the actual digests. Label hardware, hosted or human checks blocked when the prerequisite is unavailable. Apply the existing release gate for unresolved P0/P1 findings. A clean sampled set records evidence for those paths. [Release gate](../FULL_SCALE_PLAYTEST_PLAN.md#10-evidence-metrics-and-release-gates)

## Executable examples

The [Party and PC browser check](../../tests/visual/field-tools-integrity.mjs) uses a disposable Story checkpoint and asserts the Party Details round trip. The [Help and Practice browser check](../../tests/visual/app-shell-controls.mjs) runs through the public title in two fresh compact layouts. It verifies control placement, focus, scrolling in both directions, incorrect and correct lesson feedback, the next lesson, dismissal, and Story storage preservation.

The [packaged release runner](../../scripts/debug/release-candidate-playtest.sh) includes both checks. Set `BATTLE_QA_OUT` when running the Help check individually to collect an exact build header, action-by-action JSON Lines and a Playwright trace. Each attempt gets its own directory so reruns preserve earlier evidence. Scripts accept `BATTLE_TEST_CHROMIUM` for an installed binary. Run the commands from the repository root and leave the server running during the checks.

```sh
npm run build:release -- --verify
PORT=5186 npm start
```

```sh
BATTLE_QA_OUT=agent-state/playthrough/qa-steps \
  BATTLE_TEST_URL=http://127.0.0.1:5186/dist/battle.html \
  node tests/visual/app-shell-controls.mjs
BATTLE_TEST_URL=http://127.0.0.1:5186/dist/battle.html node tests/visual/field-tools-integrity.mjs
```

Follow the remaining playbook goals in the declared evidence lane. Their existing automated links cover the stated portions of the journeys. [Initial pilot evidence](../playtest-evidence/qa-2026-12-02/step-loop-pilot.md)
