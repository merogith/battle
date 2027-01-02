---
name: north-road-playtest
description: Playtest the North Road Pokémon RPG in the Battle repository. Use for phone usability, blind exploration, human session planning, deterministic battle comparisons, save recovery, episode regressions and release checks. Distinguish participants from agents and automation.
---

# Playtest North Road

Start at the repository root. Read `AGENTS.md`, `docs/game-reference/README.md`, `docs/FULL_SCALE_PLAYTEST_PLAN.md` and the affected feature guides. Review the current UI and supported launch paths. Use a disposable browser profile. Preserve existing player saves.

## Separate discovery from verification

Write one question before running a test. For example, “After a loss, can the player explain one change they want to make and find where to make it?” Define success in observable terms. A victory alone cannot tell you what the player learned.

Record the commit, package digest or URL, browser and OS, physical device or emulated viewport, input method, motion and sound settings, save history, difficulty and seed. Separate the following observations in the report.

| Method | Claim it can support |
| --- | --- |
| Consenting adult participant | What this player tried, understood, enjoyed or avoided on this build |
| Blind agent | What a fresh agent could discover on screen with ordinary controls |
| Scripted browser | Which specified actions and rendered states passed in that browser |
| Simulator | Outcomes for defined legal policies, seeds and rosters |
| Package check | Which bytes and assets reached a client, and which save survived |

### Blind session

Give a fresh player or agent the URL, relevant game experience, device and **one** prompt. Keep the route script, code, spoilers and acceptance checklist with the observer. An agent who has seen the solution can still do a guided review. Label it accordingly.

- Newcomer — “Set out with a partner and see how far you’d like to go.”
- Returning player — “You just got home after a break. Pick up where you left off.”
- Competitive player — “Try to beat the next trainer. If you lose, decide what you want to do.”

For a human session, obtain consent before recording. Invite the player to think aloud. When they pause, ask “What are you looking for?” or “What do you expect that to do?” Keep quiet while they decide. Log each hint and mark any subsequent assisted step. Let them stop. At the end ask what they would do on a second run and why. Distinguish stated intent from voluntarily starting another run.

Write down the first mistaken prediction, time and screen, the next input, what actually happened and whether the player recovered. Observe if they notice optional content on their own. Avoid inferring dissatisfaction from a skipped activity. Keep quotes separate from interpretation. For a blind agent, prohibit source inspection, hidden state, DOM shortcuts and injected victories. Use the designated accessibility surface when testing assistive input.

## Check the same build with a known route

Use the repo’s installed dependencies. Inspect `tests/visual/first-badge.mjs` for current options. From the repo root, start the source server in one terminal with `npm start`. In another run the following checks.

```sh
node --test tests/suites/first-badge.test.js tests/suites/north-road-*.test.js tests/suites/overworld.test.js
node tests/visual/first-badge.mjs
PHONE=1 SHOTS=/tmp/north-road-phone node tests/visual/first-badge.mjs
node scripts/debug/north-road-balance.mjs
```

Set `CHROMIUM_PATH` to an installed executable if needed. For a hosted standalone build, set `BASE_URL` to the exact playtest link and `STANDALONE=1`. Omit that flag when launching from the original title. Compare the same seed across builds. The phone option resizes Chromium. Verify touch, browser chrome, scroll and back gestures separately on real devices when available.

Use the following checklist to plan additional coverage. Mark each row independently. Inspect what the script actually asserts before crediting a pass.

| Moment | What to verify |
| --- | --- |
| Pallet | Try the gate early, visit Day Care before and after the lab, undo a pad, ask for help and try the blanket on another run. Confirm the bond once. |
| Road | Compare the two crossings. Skip the stranger once. On another visit, follow a bonded partner and look for the reply later. |
| Fight | Change lead, trade a held item between partners, lose, rebuild and retry. Reload on a forced replacement and while a raid cue is active. Compare HP, effects, legal commands and the next result. |
| After the badge | Resume an old chapter ending. Try the scales manually and with assistance. Reach the train with neither clue, with one and with both. Check what stays in the journal. |
| Return | Revisit a completed activity, then start a new run in the test profile. Check intended memories carry over and one-time rewards stay scoped to the run. Check the original game save stayed intact. |

Check 320 px portrait, a short landscape, a larger phone and desktop. Inspect a mirrored map, the longest move names, occupied dialogs and forced switches. Tap both signs and doors. Check keyboard movement, focus and closing a dialog. With sound muted and reduced motion on, make sure warnings, turn order and puzzle states remain clear. Record clipped labels, accidental taps and hidden controls with screen dimensions. For a delivered build, try a fresh browser and an existing site session with its service worker active.

## Diagnose balance without guessing player skill

Read `docs/PLAYTEST_NORTH_ROAD_BALANCE.md` alongside `scripts/debug/north-road-balance.mjs`. For each comparison, keep the same seeds, route, opponent and difficulty. Name every change to the player policy, team, held items, training and lead. A multi-change comparison tells you about the full plan. Isolate a single change before crediting an item.

Report wins **and attempts** by crossing and difficulty. Flag timeouts and illegal choices separately. Replay surprising seeds in the UI with the actual team available at that point. For a required challenge, try a legal win on each route without optional rewards. A failed search is a reason to investigate. The existing raid and bakery samples use independent teams and do not establish a continuous run or human success rate.

## Close the loop

For every regression, save the smallest sequence that reproduces it, expected and actual state, first divergence, recovery steps and evidence location. Add the repeatable check at its owner. Retest the original failure, a nearby variant and the normal journey. Update `docs/PLAYTEST_COVERAGE_REGISTER.csv` with the build and evidence method. State what remains untested and what a real participant should try next.

## Methods adapted here

- [GameDev Craft](https://github.com/ndragun92/gamedev-craft) and [Nielsen Norman Group](https://www.nngroup.com/articles/thinking-aloud-the-1-usability-tool/) informed the neutral prompts and observation log.
- [Anthropic on agent harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents), [evaluations](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) and [OpenAI on harness engineering](https://openai.com/index/harness-engineering/) informed the independent goals, inspectable evidence and regression checks.
- [Playwright best practices](https://playwright.dev/docs/best-practices) informed the isolated profiles and checks of visible results. [Game accessibility guidelines](https://gameaccessibilityguidelines.com/basic/) informed the controls and presentation matrix.
