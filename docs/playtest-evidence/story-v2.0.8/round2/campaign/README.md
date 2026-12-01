# Second campaign and endings

On the packaged 2.0.8 build, a new seed-253 run reached the Crucible from the title screen on Hard. The tablet viewport was 820 × 1180 with touch. Generations I, II and IV, No Item Run, nine Help decisions and ten Listen decisions were all verified against saved progression. Eight chapter secrets appeared, and the first catch opened its Pokédex entry. The run included 575 recorded interactions and 49 Showdown battle entries. It sampled 29 native turns, took one native opening rival loss and supplied 48 wins through the test control. This verifies the route under these rules. The fight outcomes cannot establish the difficulty curve. [Campaign receipt](route.json) · [Action log](actions.txt)

| Finding | What the player sees | Acceptance check |
| --- | --- | --- |
| High priority when device storage writes fail | Accept the Mystery Figure loss while the primary Story save rejects writes. The defeat controls disappear and the spare scene starts. Live state records the climax as resolved, while the stored checkpoint still records it as unresolved. The player can close the game believing the choice was saved. | Briefly reject the primary save write at the acceptance button. Keep the action available, restore the pre-choice state, then clear the error and test a single successful acceptance through reload. [State before and after](mystery-denied-save.json) |
| No Item Run onboarding and battle controls | Setup says “Play without the battle bag.” The first tip says “Save Potions for the fight itself.” An enabled Bag command offers to use an item, then the game opens a dialog saying items are disabled. | On a new restricted save, teach healing between fights, and let the player identify Bag as unavailable before tapping it. Check the unrestricted tip and command separately. [Opening, command and tap](no-items.json) |
| Victory Road scene placement and pacing | At row 58, five story beats consume 17 consecutive narrative actions before the next activity. Three introductions show “VICTORY ROAD · NOON” while placing the player at a casino table, in an archive and at the harbor wall with Archie. Two scenes ask for decisions in this sequence. | Anchor the scenes to their locations or mark the transition in the presentation. Play this seed again from the eighth badge and verify a player can tell where the encounters happen. Time and rate the sequence in a human playtest. [Text in play order](route-excerpts.json) |

## Checks that passed

- In the full run, Houndour returned for the opening rival retry. In a separate explicit one-partner fixture, a native Showdown loss took the player through the rival’s loss-only scene. “Continue the story” preserved all 1,470G and the same partner and recorded the rival as winner. [Rival-loss receipt](rival-loss.json)
- A separate Hall checkpoint exercised the cipher, Mystery Figure victory, Forget choice, reward flow and Crucible. The save recorded the choice. During the ending choice, a background reward dialog also existed. All seven Tab presses kept focus on ending choices and the covered reward button received no pointer hit. A screen reader and the audible mix were outside this probe. [Ending](forget-ending.json) · [Focus and pointer samples](ending-focus.json)
- Each Help road displayed a receipt. The restricted run awarded Poké Balls on roads 1 and 3 and Great Balls on roads 6 and 9, with a use the player could carry out under the selected rules. [Road receipts](route-excerpts.json)

## Reproduction

Serve the packaged build and point `BATTLE_TEST_URL` to its `dist/battle.html`. With Chromium set up for the repository driver, run the following in the repository root.

```sh
BATTLE_EXPECT_STORY_ENGINE=showdown node scripts/debug/story-playthrough.mjs \
  --seed=253 --gens=1,2,4 --difficulty=hard --no-items=true \
  --road-choice=help --chapters=true --chapter-choice=listen \
  --real-battles=2 --real-turns=5 --milestone-turns=1 --fight-style=matchup \
  --viewport=820x1180 --screenshots=none --out-dir=/tmp/story-253
```

The ending checkpoint uses the `hall-ending-forget` phase of `scripts/debug/player-postgame-playtest.mjs`. For the denied-write case, take the defeat result at Mystery Figure, then inject a `QuotaExceededError` only for writes to `pbs_story_save` immediately before tapping “Accept the loss.” Inspect the active UI, live story state and stored checkpoint before and after the tap. The existing save remains readable during this test.
