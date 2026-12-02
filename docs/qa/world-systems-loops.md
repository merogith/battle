# World systems and optional Story QA

Use a verified package and record its digest, journey seed, rule settings, route, device and input. Record actual Party, PC, Gold and item totals before a transaction, at its result and after reopening the save. Stage scarce or destructive branches in isolated checkpoints. Record staged battle outcomes and induced save failures alongside ordinary inputs. [Story core and saves](story-loops.md) · [Activity reference](../game-reference/ACTIVITIES.md) · [Coverage register](../PLAYTEST_COVERAGE_REGISTER.csv)

### QA-W01 Capture with a full Party and verify ownership

**Priority** P0. **Start** A disposable route, Camp or roaming encounter with a full Party and at least one PC space. Carry an appropriate Ball and record the full roster and ball stock. Use a fixed encounter with known success for the repeatable placement check.

1. Open the wild encounter through its normal entrance. The species, form, available balls and room hint agree with the starting state.
2. Choose the agreed Ball once. While the throw is settling, try browser Back. The encounter stays on the throw until it can show a result, and that Ball is charged once.
3. After a success, inspect the full-Party placement screen. It names the caught Pokémon and offers **Send [Pokémon] to PC** and **Swap a party member**. The party list describes disabled slots when present.
4. Reload at unresolved placement in the scripted interruption variant. Continue resumes the same caught encounter and Ball count.
5. Choose **Send [Pokémon] to PC**. The receipt names the PC destination. Party order and identities are preserved, and PC now contains exactly one new slot with the captured species and form.
6. Open **View in Pokédex**. The exact caught entry is marked owned. Use **Back to Catch** and verify focus returns to the launcher on the same receipt.
7. Continue from the receipt. The original route, camp or town returns. Visit Storage and reload the game. The captured slot remains in PC, with Ball stock and the Pokédex entry consistent with the receipt.
8. On a separate starting copy, choose an eligible **Swap a party member** option. The named partner goes to PC and the new capture takes its Party slot.
9. Test another copy with both Party and PC full. The throw shows the capacity restriction and stock and rosters remain intact.

**Existing evidence** [Roaming capture, interruption and PC placement](../../tests/visual/story-legendary-capture.mjs) · [Catch system transactions](../../tests/integration/catch-system.test.js) · [Capture and storage player journey](../../scripts/debug/player-postgame-playtest.mjs)

### QA-W02 Buy a lesson and evolve the same trained partner

**Priority** P0. **Start** A disposable late town with a permitted Vulpix evolution, a compatible move lesson, an eligible Heart Scale, Gold to pay the quoted charges and access to Stones and Beyond. Record the target's identity, nickname, investment and current moves. Use Vulpix in a town that admits Ninetales, such as Beaconrest.

1. Open **Move Tutor**, select the target and preview a legal replacement. Compare the current move, offered move and cost before any write. The current moves, Gold and voucher count remain in the original state.
2. Open the lesson confirmation and choose **Cancel**. The target and move selection remain usable and the roster and wallet match the starting values.
3. Reopen the quote with the **Heart Scale** payment and confirm. Exactly one Heart Scale covers the quoted lesson. The final move summary and saved build show the selected move.
4. Visit **Stones and Beyond** and select Fire Stone. Compare the displayed cost and held count to Bag. Confirm one purchase and verify the quoted Gold charge and one added Fire Stone.
5. From the Fire Stone in **Bag → Key items**, visit the **Evolution Tutor**. The eligible same Vulpix can preview Ninetales, with the required item and fee visible.
6. Choose the evolution and cancel its confirmation. Reopen the card and compare the target's identity, Gold, stone count and Pokédex ownership with the pre-evolution snapshot.
7. In the denied-write fixture, confirm the evolution while the Story save is unavailable. The pre-evolution partner, stone, Gold and ownership are retained. Recover writes and reopen the same quote.
8. Confirm a successful evolution. One stone and the quoted Gold charge are applied. The species becomes Ninetales with the same slot identity, nickname, applicable learned moves, training and favorite flag. The Pokédex marks the evolved species owned.
9. Use **Back to Bag** and inspect the pocket with the new stone count. Reopen the game and check the evolved build and confirmed costs in Party, Bag and Pokédex.

**Existing evidence** [Facilities player journey](../../scripts/debug/player-facilities-playtest.mjs) · [Denied-evolution transactions](../../tests/integration/story-service-transactions.test.js) · [Bond investment on evolution](../../tests/suites/bond-evolution-persistence.test.js) · [Training and economy reference](../game-reference/FACILITIES.md)

### QA-W03 Finish, miss or leave a Camp activity

**Priority** P1. **Start** A route break with Camp available and one non-mastered bond path. Pick a partner with a known nature. Use short-landscape touch and keyboard in separate runs.

1. From Camp, select **Spend time with your team** and open one partner. The displayed Pokémon, activity groups and **Bond progress** belong to that partner.
2. Pick a timed activity such as **Drill → Brace** in a prepared fixture. Read the input cue and select **Begin activity**. The countdown transitions into one playable attempt.
3. In one attempt, deliberately miss the cue. The game displays the miss result and returning to the partner leaves that bond unchanged.
4. On the next timed attempt, select **Leave activity** before an input settles. The partner activity screen returns with the same progress.
5. Complete a timed attempt using its shown input. Acknowledge the success and record the one-mark gain or the supported two-mark nature gain, up to the five-mark cap. Reload and verify the saved gain for that partner.
6. In another eligible activity, select **Play without a timer**, then begin. Cancel this attempt and check the progress stays the same.
7. Re-enter the untimed activity and select **Finish activity**. The saved reward matches the normal gain for that partner and path.
8. Go back to the Camp menu and choose **Head back to the previous town**. The prior town offers a return to this route. Follow it to the same Camp with its retained partner progress.
9. On a separate visit, open **Search the tall grass**. Close its encounter through the normal action and verify the return to Camp.
10. Select **Break camp**. The original route resumes at its next action.

**Existing evidence** [Camp player driver](../../scripts/debug/player-camp-playtest.mjs) · [Bond persistence](../../tests/suites/camp-bonding-persist-v25.test.js) · [Town return trip](../../tests/suites/story-camp-return-trip-v25.test.js) · [Camp grass](../../tests/suites/story-camp-grass.test.js)

### QA-W04 Leave a paid Safari visit without losing its state on cancel

**Priority** P0. **Start** Glasswater with Safari unlocked. Use separate disposable checkpoints for an unused free visit and a repeat visit with at least 10,000G. Record ordinary Ball stock and admission Gold.

1. Enter on the fresh checkpoint. The first admission leaves Gold unchanged and the separate Safari stock starts at 10 Balls.
2. Open the repeat-entry checkpoint and select Safari. The 10,000G confirmation explains the session rules. Cancel and verify the same Gold and town.
3. Reopen and confirm the ticket. Gold decreases once by 10,000G. The initial encounter shows Safari Balls separately from ordinary stock.
4. Use **Bait** or **Rock** on a checkpoint where the encounter stays. Reload and verify the same encounter, modifiers, ball count and used-encounter total.
5. Select **Skip encounter**. The next encounter advances the count and clears modifier counters.
6. Use browser Back from a settled encounter. Read the warning about unused Safari Balls and choose **Cancel** or use browser Back again at the prompt. The visit stays active with the same encounter and focused opener.
7. In a disposable denied-write variant, confirm leaving while saving is unavailable. The visit stays playable with the prior ball and encounter counts. Restore writes to try the same exit again.
8. Confirm leaving with writes available. The receipt identifies unused Safari Balls and the original hub returns. The saved visit is ended and ordinary Ball stock matches the pre-visit total.
9. Repeat the paid exit from the Crucible using the visible **Leave Safari** button. Cancel the warning and verify the same visit, focus and save. Confirm on the next attempt, observe the receipt, reopen the game and verify the ended session and original hub.

**Existing evidence** [Safari browser transaction and Back checks](../../tests/visual/story-side-activities.mjs) · [Safari rules](../../tests/integration/safari-zone.test.js) · [Capture provenance and postgame entry](../../scripts/debug/player-postgame-playtest.mjs)

### QA-W05 Carry the League result through Hall of Fame to the Crucible

**Priority** P0. **Start** League registration after Victory Road. Use a second disposable checkpoint at the Hall of Fame to isolate save failure. Track match order and outcomes, team identity and the career record. Label any seeded or controlled battle outcome in the trace.

1. Use the League registration action. It leads to the first Elite Four chamber with the correct prepared roster and opponent.
2. Complete the four Elite Four matches. Check the actual opponent, return or Continue action and one committed result at each chamber before starting the next.
3. Clear the Champion and final Rival through the available Story actions. The Hall of Fame shows the achieved result and actual team names. Compare one recorded completion for the candidate run.
4. At the Hall ceremony, deny the Story save and select **Save & Quit** on the disposable short-landscape fixture. The Hall stays open and **Back up now** and **Retry** remain reachable alongside the normal actions. The prior save stays intact.
5. Restore writes and use **Retry**. Focus returns to **Save & Quit**. Select it and confirm that **Continue Run** in the Story menu points back to this Hall checkpoint.
6. Reopen the game and Continue. The same Hall roster and record return. Select **Continue (Post-Game)** and verify the next Mystery Figure scene.
7. Complete the Mystery Figure ending branch and follow its aftermath. The game arrives at the Crucible with the recorded outcome and the actual party. Reopen the game and check the same hub and record.
8. Open one unlocked Crucible activity, such as **Battle Frontier**, and use its visible Back control. The Crucible reopens. Hall, badge and campaign records retain their earlier values.

**Existing evidence** [Connected Story driver](../../scripts/debug/player-playtest.mjs) · [Hall and postgame transitions](../../scripts/debug/player-postgame-playtest.mjs) · [Endgame state checks](../../tests/suites/postgame-endgame-flow.test.js) · [Frontier browser cases](../../tests/visual/story-frontier-challenges.mjs)

### QA-W06 Commit and replay a Chapter branch

**Priority** P1. **Start** A Flintreach checkpoint with the first Open Circle invitation available. Keep an earlier copy of the same run and prepare a separate fresh run for the alternate answer.

1. Open the local invitation for **The Empty Circle**. The chapter identifies Mara Venn and the relay. Advance a page and reload before answering.
2. Continue and reopen the invitation. The chapter is still pending. Advance to the choices and choose **Copy the repair mark**. The saved reply describes the rubbing and the lift keeper.
3. View the linked **Under the Dent** discovery when it becomes available. Verify that the Journal or archive describes the earned discovery and that the town action becomes a completed receipt.
4. Reload and reopen the chapter. The previously chosen reply remains. Open **What changed** and replay the chapter text. Returning restores focus to the replay launcher and preserves the recorded answer.
5. Open the **Field Archive** and inspect **Survey Rubbing**. The image and text agree with the recorded discovery. Open the chapter replay from the archive and leave it. Confirm the same archive selection and focus return.
6. Restore the earlier backup of the same run in the disposable profile. The accepted choice and discovery remain recorded as chapter and archive data are reconciled.
7. On the independent run, choose **Relight the signal**. The recorded reply describes the walker and Growlithe. The archive keeps each run’s answer and its own discoveries.
8. Revisit on a fixture with one unrelated chapter data shard unavailable. An available chapter remains readable, and reopening or retrying the unavailable chapter keeps choices and focus consistent with its actual state.

**Existing evidence** [Two-run chapter and archive journey](../../scripts/debug/player-chapters-playtest.mjs) · [Partial chapter availability](../../tests/visual/chapter-availability.mjs) · [Chapter inventory](../game-reference/WORLD.md#story-chapters)

## Remaining variants

- Add repeat captures from every eligible origin, ordinary miss and flee, the last standard Ball, disabled generation pools, shiny and regional forms, and interrupted placement at the capacity boundary. Keep the identity and payment record for each branch. [Capture variants](../game-reference/ACTIVITIES.md#wild-and-legendary-captures)
- Rotate facility testing across EV redistribution, full EV training, IV caps, named trade evolutions, protected Cable Link partners and feature gates. Add the Daycare and Fight Club branch when testing persistent ownership. [Facility cases](../game-reference/FACILITIES.md) · [Daycare and Fight Club browser checks](../../tests/visual/story-side-activities.mjs)
- Sweep all 30 Camp games, Game Corner payouts, Frontier offers and all chapter and track combinations from the full register. Reserve real-device timing, audio and accessibility runs for physical hardware. Record ordinary late-game wins and authored alternatives as distinct outcomes. [Full playtest plan](../FULL_SCALE_PLAYTEST_PLAN.md)
