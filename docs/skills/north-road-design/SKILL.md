---
name: north-road-design
description: Design and implement a North Road Pokémon RPG episode, town, optional activity, rival, raid or competitive encounter in the Battle repository. Use for route pacing, partner bonding, narrative consequences, team preparation, difficulty tuning and phone-first presentation.
---

# Design a North Road episode

Work from the Battle repository root. Read `AGENTS.md`, `docs/game-reference/README.md`, the affected guides and `docs/ENGINEERING.md`. Run `npm run audit:game -- --check` and the relevant scope, for example `npm run audit:game -- --scope story-opening`. Trace the current build through its ordinary controls. Establish what players can actually obtain before designing a counter or a reward.

## Find the decision

Write one sentence a player might say after the episode. Include a person, a choice and a cost. Then sketch the shortest path and one worthwhile detour. Fill in these five lines before writing scenes.

| Question | Existing example to learn from |
| --- | --- |
| What catches my eye? | A dead worker signed tonight’s register. |
| What can I do about it? | Investigate the tunnel, or get the pump running first. |
| What does my team learn? | The crossing partner can absorb or ignore the rival’s Electric opener. |
| What changes if I linger? | Clearing Drifloon earns a token. Finding the service phone reveals another way onto the train. |
| What survives the cut to the next town? | The traveler I helped remembers my answer at the café. |

Use the next episode to **change** one learned rule. For example, after a fight about moving first, give the player a reason to protect a slow partner. Place a clue in the scenery, a low-risk way to try the idea and a battle that rewards applying it. If an activity only fills a meter, give it a consequence or cut it.

## Build the route

1. Give each location a recognizable silhouette, a person with a specific need, a visible next destination and a way out. Write the locked reply before the success scene. Make leaving a one-way area clear before the choice.
2. Connect an optional action to a person or partner. At Day Care, both warming the pads and sharing a blanket establish a signal. A later scene lets the player trust that partner. Keep assistance equally meaningful. Avoid mandatory repeats, timed taps or invisible friendship quotas.
3. Give dark events a human consequence. Show the cost on a receipt, an unused seat or a changed routine. Let someone be funny or kind. Write the return visit for players who helped, declined and missed the scene. Decide which fact the journal preserves.
4. Vary something worth reconsidering on replay, such as a guest’s dilemma or a rival’s coverage. Use a distinct, stable encounter identity with `StoryRandom.encounterSeed`. Keep movement, animation and reopening a menu from changing the roll. Check an old save with the new flags absent.
5. On a narrow phone, inspect the scene with sound off and motion reduced. Make the active goal legible without color. Keep signs distinct from scenery, offer labeled buttons for canvas destinations and let keyboard focus reach every choice. Show consequences adjacent to the action.

## Make competitive choices legible

For each mandatory encounter, write down the **tell**, **threat**, **available replies**, **cost of each reply** and **lesson after defeat**. Use real move categories, immunities, entry effects, priority, held items and current field conditions. Prove replies using the simulator. Recheck a preview whenever the underlying mechanic changes.

- Story should reveal the danger early and forgive a mistake. Normal should reward applying the route lesson. Hard can punish an obvious answer with coverage. Kaizo can demand a lead, item and switch plan. Keep the chapter’s level 50 format and free team changes between attempts.
- Check both crossings and the starters offered for each seed. Start with resources available on the direct route. A strategy relying on an optional item needs an alternative. Check that the advice still works when an ability, priority move or item changes the apparent matchup.
- Example exercise for Asa’s bakery. Predict what Bronzor will do, then compare a Speed build with an HP build. Check the visible Trick Room duration each turn. Try a priority move while the room is active. Record what the participant thought would happen.
- Keep the opponent’s decision based on the board before the player’s command. Test forced replacement, the last legal move, defeat, team edits, retry and exact-turn reload. Pair seeded results with visible play using `north-road-playtest`.

## Put changes in the right place

Work under `data/story/first-badge/`. Confirm these owners against the checkout.

| Change | Entry points |
| --- | --- |
| Goal, map gate, reward and save | `journey.js` owns `goal`, `landmarks`, `enter`, `step`, `complete` and `loadState`. Check first visit, return, blocked actions and repeat claims. |
| Main or optional scene | Follow `app.js` commands through `story.js`, `side.js` and `night.js`. Keep displayed choices and action guards in agreement. Escape player text. |
| Location and presentation | Check the walkable graph in `../overworld.js`, then `map.js`, `map.css`, `ui.js` and `game.css`. Check mirrored layouts and both input modes. |
| Teams and battles | Trace `combat.js` from `lineUp` and `createBattle` through `plan` and `resolve`. Inspect `arena.js` for the preview and coaching cues. Keep damage, order and snapshots in ClassicSimulation. |

When adding an encounter, check its trainer entry, seed identity, attempt counter, lead and party rules, win and loss destinations, repeat rewards and bundled assets. Retain the chapter’s separate save slot. Verify the served and packaged versions according to the engineering guide. Update the game reference, scope mapping and coverage register for changed behavior.

Hand off the shortest successful route, one skipped detour, one consequence visible after reload, the seeds and team setups tried, and the most uncertain player decision. Call out any assumptions still awaiting a participant.

## Design references

- [GameDev Craft](https://github.com/ndragun92/gamedev-craft) informed the route sketch, safe rehearsal, encounter cues and visual checks. This workflow ties those techniques to party availability and later story consequences.
- [Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) informed the balance comparison. The chapter uses matched seeds and legal team changes in its own simulator.
- [Basic game accessibility guidelines](https://gameaccessibilityguidelines.com/basic/) informed the untimed alternative, redundant cues and input checks.
