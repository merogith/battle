# Story, field tools and save recovery QA

Run these goals on a frozen package. Record its digest, journey seed, difficulty, generations, entry point, browser or device and input. Use a fresh profile or a named disposable checkpoint. For resource changes, record the starting values and compare them with the receipt and the reopened save. Capture controls before any automated click scrolls them into view. The coverage register contains the full case inventory. [Playtest plan](../FULL_SCALE_PLAYTEST_PLAN.md) · [Coverage register](../PLAYTEST_COVERAGE_REGISTER.csv)

## Story progression

### QA-S01 Create a trainer and choose a starter

**Priority** P0. **Start** Public title with fresh storage. Run once in narrow portrait and once in short landscape. Use seed 75 with all generations for the long starter-name check.

1. Open **Story Mode → New Adventure**. The setup starts at its heading and the trainer name input leaves the touch keyboard closed.
2. Use browser Back. The Story menu reopens. Repeat with **Back to story menu** and compare the destination.
3. Reopen setup and attempt to begin with a blank name. The form identifies the name field and shows a validation message. Enter a valid name and verify the error clears.
4. Change portrait, difficulty and generation preset. Their selections and rule summary reflect the controls. For a separate Kanto-only run, check every starter against the preset.
5. Begin, acknowledge the Pallet opening and follow the gold objective into the lab. **Take** becomes available upon selecting a starter.
6. Inspect each of two offers in Summary, including its moves, then return to the lab. Both inspections preserve the original selection state. Choose an offer and check that **Take** names the selected Pokémon.
7. Accept the offer and read the bond scene. Back returns to the lab. **Back to City** returns to the gold objective in Pallet. After reload, Continue identifies the trainer and the accepted Pokémon appears in Party.

**Existing evidence** [Onboarding](../../tests/visual/story-onboarding.mjs) · [Back paths](../../tests/visual/navigation-unification.mjs) · [Starter parity](../../tests/visual/story-starter-parity.mjs)

### QA-S02 Lose the opening Rival fight and resume or retry

**Priority** P0. **Start** A fresh journey at the Pallet Rival objective after picking a starter and visiting the required facility. Use ordinary Fight actions and record the opening opponent, first move, Gold and inventory.

1. Open the Rival encounter and play until defeat. Record the natural outcome and acknowledge the loss with **See my options**.
2. Inspect the defeat choices. The screen explains that the opening rematch is optional and that continuing preserves Gold. **Understand this battle** describes a move that actually happened.
3. Close the explanation. Browser Back opens the Story menu. **Continue Run** returns to the same defeat with the original Gold and inventory and one added loss.
4. Reload and Continue again. The acknowledged dialogue stays complete and the same defeat choices are available.
5. Choose **Retry** and repeat the first action. Opponent, opening battle state and first outcome agree with the original attempt.
6. From a fresh copy of the defeat checkpoint, choose **Return to last city**. Verify the Rival objective in Pallet and the same opponent after a reload and re-entry.
7. From another copy, choose **Continue the story**. The next Story objective advances and the saved Gold agrees with the defeat receipt.

**Existing evidence** [Ordinary-loss and retry browser check](../../tests/visual/story-retry-save.mjs) · [Opening Story reference](../game-reference/WORLD.md#story-opening)

### QA-S03 Carry a road choice and a local errand across a reload

**Priority** P1. **Start** A disposable save around Flintreach before the Mine Foreman's errand. Keep one copy before departing for the road, and one copy if testing a different choice.

1. Open the Mine Foreman errand, decline it and finish the dialogue. Focus returns to the offer and it remains available.
2. Reopen and accept the delivery. The Journal and local action agree that the Sealed Ledger goes to the Move Tutor in Kettlestone. Reload at Flintreach and confirm the accepted job is still present.
3. Follow the gold objective to Mineshaft Pass. At **The Last Ore Lift**, choose **Help**. Record the Stonewise Token award and follow the next road action. Test **Scout** or **Pass** on a separate copy and record the changed outcome and arrival text.
4. Reach Kettlestone and choose **Hand over Sealed Ledger**. The receipt states 1,200G. After acknowledging it, the balance increases by exactly 1,200G and the Journal records completion.
5. Reload and revisit the same service. The saved errand remains complete and the turn-in is removed. For Help, check that the token count agrees with the saved road receipt.
6. In the failure variant, deny the turn-in save in an isolated test profile. The balance and completion stay at their pre-turn-in values, and a successful retry awards the receipt once.

**Existing evidence** The errands script stages a visited hub. The campaign runner exercises route transitions and labels controlled outcomes. [Errands](../../tests/visual/story-city-errands-and-bag.mjs) · [Road branches](../../tests/visual/story-north-road-world.mjs) · [Campaign driver](../../scripts/debug/player-playtest.mjs)

### QA-S04 Finish a multi-round Gym through a saved intermission

**Priority** P0. **Start** Glasswater Gym 5 with four badges. Use the actual roster, opponent and badge in this seed. Label any fixture-staged victory as a controlled outcome.

1. Win the first trainer match. The receipt reads **Trainer cleared · 1 of 3**, shows the earned award and offers **Next trainer**. The save advances to the next trainer and still shows four badges.
2. Open **Review team**, compare lead and HP with the current roster, then press Escape. The same result card is active again.
3. Reload or close and reopen at the break. **Continue Run** reopens the receipt with the same award, roster and Gold.
4. Choose **Back to town**. Exactly one **Resume Gym · Round 2 of 3** objective points back to the correct break. Choosing **Next trainer** leads to the second trainer.
5. Clear the second trainer and select **Face the leader**. The actual leader loads. Badge count stays at four until the leader result settles.
6. Finish the leader and verify **Badge 5 of 8**, the correct badge and an actionable next step. The saved run has five badges and exactly one result per match.
7. On a disposable copy, deny the first result save. **Retry save** stays reachable. The earlier Gold and career count remain until a successful retry, then the result and credit appear once.

**Existing evidence** [Gym intermission](../../tests/visual/story-gym-intermission.mjs) · [Milestone actions](../../tests/visual/story-milestone-actions.mjs). Extend the connected run through League, Hall of Fame, Mystery Figure aftermath and the Crucible when certifying a campaign change. [Finale map](../game-reference/WORLD.md#story-finale) · [Postgame driver](../../scripts/debug/player-postgame-playtest.mjs)

## Field tools

### QA-S05 Inspect and rearrange the field Party

**Priority** P1. **Start** A two-partner town checkpoint with distinct slot identities. Use portrait touch and short-landscape keyboard.

1. Open **Field tools → Party** and select the second member. Overview appears above Party. The mouse or keyboard interacts with Summary while Party remains underneath.
2. Visit **Moves** and **Matchups**, then browse adjacent partners. Names, sprites and details follow the selected slot. Reading the cards preserves the saved roster and encounter seed.
3. Press Escape. Party remains open and focus returns to the inspected row. Repeat with the visible Summary close control, then close Party and check focus returns to its launcher.
4. Reopen Party, select **Arrange party**, then start dragging the first grip until the insertion marker indicates an order change. Trigger pointer cancellation using the browser fixture. The marker clears and both live and saved order remain the same.
5. Repeat and complete the drop. The lead and saved order reflect the new arrangement. Undo with **Move down** or **Move up** and verify the restored order on reload.
6. Deny a training or order write from Summary. The save alert is reachable with Tab, the failed edit preserves the roster and the retry path returns to the original control.

**Existing evidence** [Layering, focus, touch and save checks](../../tests/visual/field-tools-integrity.mjs)

### QA-S06 Store, inspect and protect a partner in the PC

**Priority** P1. **Start** Pokémon Center in a town with two fighters and two reserves. Use distinct types, and include a favorite or story-bound reserve in a disposable checkpoint.

1. Open **Pokémon Center → Storage**. Party and PC capacities agree with the visible rosters. Deposit an eligible fighter and verify the same identity in PC, with matching counts.
2. Search for the partner by name, inspect its Summary and return. The search and focus remain on the same partner. Change to a filter with zero matches and use **Clear filters**.
3. Apply a type filter matching a single reserve and withdraw that reserve. Storage clears the now-unavailable type and the visible party changes by exactly one slot.
4. Drag an eligible partner from Party toward the PC, cancel the pointer when the destination marker appears and compare both rosters with the save. Complete a second drag and verify the partner changes zones once.
5. Compare a protected PC card with an ordinary card. The protected card explains its restriction. **Release** on the ordinary card offers confirmation with the partner name. Cancel and confirm both cards remain present.
6. Exercise the irreversible branch only in the disposable profile. Release the ordinary partner, reopen Storage after reload and check the final list, counts and surviving protected partner.

**Existing evidence** [Field tools browser](../../tests/visual/field-tools-integrity.mjs) · [Protected release transaction](../../tests/integration/story-service-transactions.test.js) · [Storage reference](../game-reference/FIELD_TOOLS.md#center-storage--pokémon-center-pc-and-underground)

### QA-S07 Leave a Bag picker or voucher service and recover the same item

**Priority** P1. **Start** A town or Crucible checkpoint with a Heart Scale, a local Move Tutor and a usable vitamin or EV Reset Charm.

1. Open **Bag → Key items**, expand Heart Scale and visit the Move Tutor through its voucher action. The service opens with its own controls and the Heart Scale count remains unchanged until a purchase.
2. Select **Back to Bag**. The same pocket, expanded voucher and scroll position return, with focus on the service action. Repeat from the Crucible if the first path used a town.
3. Switch to **Training**, expand the vitamin or charm and choose **Use**. The picker lists eligible Party and PC Storage targets and gives an explanation on capped stats or empty training.
4. Exit via **Back to Bag**, reopen and use Escape, then reopen and use browser Back. Each method restores the original expanded item and **Use** focus.
5. Open the EV Reset Charm picker and choose a trained partner. Cancel its confirmation. The picker and target focus return, with identical training and item count.
6. Repeat and confirm in the disposable copy. The correct partner’s EVs become zero and exactly one charm is consumed. Reload and compare the same roster and inventory.

**Existing evidence** [Town Bag checks](../../tests/visual/story-city-errands-and-bag.mjs) · [Crucible field tools and denied-save retry](../../tests/visual/crucible-field-tools.mjs)

## Saves and recovery

### QA-S08 Resume an exact battle turn and settle a result once

**Priority** P0. **Start** A disposable native Story checkpoint with a supported replacement move and a legal bench choice. Keep a separate fixture for a finishing blow and for an older simulator snapshot.

1. Use **Fight** to choose the pivot move. Record the turn, active Pokémon, current HP, move PP, enemy roster and available replacement once the action is accepted and saved.
2. Reload during presentation or replacement and Continue from the title. The same forced replacement opens with the same HP, PP, Gold and legal choices.
3. Select the replacement. The action finishes once, PP agrees with the committed turn and the next legal command appears.
4. On a separate near-victory checkpoint, take the finishing action and interrupt presentation before the victory receipt. Continue to the saved receipt and record Gold and the awarded result.
5. Reload before acknowledging the receipt and Continue again. The same receipt and balance return once. Acknowledge and verify the next Story objective.
6. Resume the older-simulator fixture. The game explains that the original items were restored and restarts the same locked encounter with its starting inventory and Gold.

**Existing evidence** [Pivot, finishing move, fallback and Mystery Figure cases](../../tests/visual/story-exact-resume.mjs). The interruption and incompatible-snapshot cases use test fixtures. Background suspension through a physical-device interruption needs its own evidence.

### QA-S09 Review backups and protect newer progress from stale tabs

**Priority** P0. **Start** Two tabs in the same disposable browser profile with an active Story save. Prepare one settings-only file and one different, valid Story backup. Track the trainer, town, party, Gold and slot contents.

1. Open **Settings → Data → Save & recovery**. Confirm the active run summary and available backup actions. Download a complete backup and retain it outside the disposable profile.
2. Select the settings-only file. **Review restoration** lists the settings and leaves Story out of the proposed replacement. Cancel with Escape and verify focus returns to the file control.
3. Select the complete backup and compare the incoming and current summaries. In the second tab, commit a distinguishable change to the current Story save before confirming the first tab’s review.
4. Confirm the stale review. Recovery reports that local data changed, refreshes the current-run summary and preserves the newer save. Review the updated comparison and explicitly confirm to restore the test backup.
5. Reopen the title and Continue. Trainer, roster, town and Gold agree with the accepted backup. Verify the earlier recovery copy remains available.
6. Open the same empty local slot in both tabs. Save in the second tab, then press the first tab’s stale **Save here**. It refreshes to **Review and load** with focus on that action and preserves the new backup. Repeat with competing **Replace this slot** confirmations.
7. Repeat review with a malformed or newer-format file in the disposable profile. Recovery explains the error and the active run and local slots preserve their prior values.

**Existing evidence** [Two-tab, file, denial and rollback checks](../../tests/visual/save-recovery-integrity.mjs) · [Save migrations](../../tests/integration/save-migration.test.js)

## Remaining coverage for these goals

- Repeat the touch and save paths on physical iPhone and Android with browser or system Back, rotation, large text, assistive navigation and app backgrounding. Record the actual input and save outcome.
- Finish representative late Gym, League and Mystery Figure encounters using ordinary play across more than one difficulty and generation selection. A staged result is evidence for its receipt and navigation.
- Use matched starting checkpoints to cover every authored road option and recurring service return in the coverage register. Extend independent player sessions to discovery, optional task choice and unaided return after time away. [Story reference](../game-reference/WORLD.md) · [Field tools reference](../game-reference/FIELD_TOOLS.md) · [Save and recovery reference](../game-reference/APP.md#app-save)
