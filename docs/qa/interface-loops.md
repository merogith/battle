# Interface QA loops

Run each loop against a recorded packaged build. Record the digest, browser and OS, viewport in CSS pixels, zoom, input type, preferences, and whether the test began with a fresh profile or an imported checkpoint. Use the visible entry and return controls. Capture the first incorrect frame, the relevant input, and the saved or live state when a failure changes progress. Repeat the same steps in a clean context on the failing build and again after the fix. [Full-scale playtesting plan](../FULL_SCALE_PLAYTEST_PLAN.md) · [Test coverage register](../PLAYTEST_COVERAGE_REGISTER.csv)

Use 320×568 portrait, 568×260 short landscape, and 1440×900 desktop for the core checks. Add 820×1180 tablet for grid and column changes. Repeat keyboard cases at actual 200% desktop browser zoom, and repeat motion cases with the OS preference and the in-game setting. Record physical touch, browser chrome, and screen-reader speech separately when exercised. Check essential touch controls against their 44×44 CSS pixel design target. Check ordinary text against 4.5:1 and large text and essential UI graphics against 3:1 on the actual painted background. [Device and access checks](../FULL_SCALE_PLAYTEST_PLAN.md#7-test-devices-audio-accessibility-and-immersion)

### QA-I01 Party Details above parent

**Priority** P1

**Start** A Story town with two or more partners. Use a long nickname or regional form in one slot. Use a separate checkpoint for an active battle with a legal switch and a fainted party member.

1. Open **Field tools → Party** from the town. The Party visibly covers the town, the roster and lead match the save, and a member's Summary action can receive a tap or keyboard focus.
2. Open the lower member's Summary. Capture the first presented frame. The Pokémon header and Overview tab paint above the entire Party scrim and cards, with the selected Pokémon's name and sprite. Tap the center of **Moves** and confirm it selects exactly once. For scripted evidence, retain both the screenshot and a hit test because an inert parent can still paint over a child.
3. Press Tab and Shift+Tab from the Summary boundaries. Focus stays within the Summary with each focused item visible. The underlying Party accepts neither a click nor a focus change while the Summary is open.
4. Switch to **Moves**, then **Matchups**. All move stats fit their own columns, matchup labels are clear of type badges, and long names and text wrap within the panel. Scroll through each page in short landscape. The tab strip and the applicable Close control remain reachable.
5. Dismiss with visible **Close** or **Close summary**, then repeat with Escape and browser Back. Each dismissal reveals the same Party, retains its scroll position, and focuses the same member. Close Party and verify the **Party** launcher regains focus. Compare roster order, HP, held items, and training against the starting state after read-only inspection.
6. Repeat from **The Crucible → Field tools → Party**. In the battle checkpoint, open **Pokémon → Summary** on a fainted member. Inspecting works while Switch for that member stays disabled. Close Summary and verify focus returns to that member's Summary control, with the switch request, turn, and HP unchanged.

**Existing checks** [Field tools integrity](../../tests/visual/field-tools-integrity.mjs) · [Summary and interface polish](../../tests/visual/interface-polish.mjs) · [Native replacement](../../tests/visual/classic-native-pivot.mjs) · [Crucible field tools](../../tests/visual/crucible-field-tools.mjs)

**Still to sample** The first visible frame on physical iOS and Android, a rotation with Summary already open, a full roster with large text, and all three pages with a screen reader.

### QA-I02 Nested dialogs, cancel, and notices

**Priority** P1

**Start** A disposable Story town or Crucible checkpoint with an EV Reset Charm, a trained partner, and another partner with zero EVs. Open **Field tools → Bag → Training**.

1. Scroll the Bag to the Charm's **Use** action in short landscape. The whole target fits above the visible Close control and remains tappable while a save notification is present.
2. Activate **Use**. The Bag shows the target picker, the trained partner is available, and the zero-EV partner is disabled with a readable reason. The displayed EVs and item quantity match the starting save.
3. Select the trained partner. A confirmation paints above the Bag picker in the first visible frame. Its message and both actions fit or can be reached by scrolling. Tab stays within the confirmation and the target underneath remains inert.
4. Cancel the confirmation. The picker is still open, focus returns to the exact target, and both saved and live inventory and EVs are unchanged.
5. Leave with **Back to Bag**. The Training pocket and Charm Use action return with the same count and focus. Reopen the picker and repeat dismissal with Escape and browser Back.
6. Repeat confirmation with a controlled blocked write on the disposable profile. Attempt to apply once. The save error is readable, the next valid action receives the pointer and keyboard input, and the Charm and EVs remain unchanged. Restore storage and verify a successful retry commits exactly once.

**Existing checks** [Crucible field tools](../../tests/visual/crucible-field-tools.mjs) · [Town Bag and errands](../../tests/visual/story-city-errands-and-bag.mjs) · [Dialog contract](../../tests/integration/game-confirm-modal-contract.test.js) · [Save recovery](../../tests/visual/save-recovery-integrity.mjs)

**Still to sample** Confirmation with browser chrome visible on physical short landscape, screen-reader announcement order, and save notice timing while rotating the device.

### QA-I03 Public title, Story setup, and browser Back

**Priority** P1

**Start** The public title in a fresh profile. Repeat with an active Story save whose trainer and location are known.

1. On the title, identify the primary Story action before opening **Battles**. Fresh profiles offer **Story Mode**. A compatible save offers **Continue** with matching trainer and progress. At 320 CSS pixels and 200% zoom, the primary action remains in the viewport without horizontal scrolling.
2. Expand **Battles** and open **Battle options → Custom…**. The preset buttons, Teams and Bot selects, and **Random (instant)** fit within the Home panel. Change Teams to **Draft my own** and confirm the displayed rules update. Toggle **Battle options** closed and open to verify the chosen value is retained.
3. Return to the public title and open **Story Mode → New Adventure**. Enter a disposable name and open **Advanced**. The form reflows, the exposed controls can be scrolled to, and the on-screen **Back to story menu** action remains reachable when the name field has focus.
4. Press browser Back before pressing **Begin Adventure**. Story menu is visible, the form and intro cue end, and the saved run is unchanged. Reenter and repeat with the on-screen Back action. Alternate both returns twice before checking the outer history.
5. From Story menu, use browser Back to reach the in-game Main menu, then again to reach the public title. Each press takes one meaningful step and earlier setup visits do not reopen. Repeat in short landscape after reloading the unsubmitted form and entering a new setup from Main menu.
6. In the active-save profile, open **Continue** from the title. The expected saved location or turn resumes. Repeat opening and dismissing Settings from that location and confirm focus and progress return to the same context.

**Existing checks** [Deferred startup](../../tests/visual/deferred-startup.mjs) · [Navigation unification](../../tests/visual/navigation-unification.mjs) · [Story onboarding](../../tests/visual/story-onboarding.mjs) · [Exact Story resume](../../tests/visual/story-exact-resume.mjs)

**Still to sample** Actual phone history gestures, input visibility with the physical keyboard open, and external browser launch and return with a long-name save label.

### QA-I04 Settings, Help, and Practice feedback

**Priority** P1

**Start** Open **Settings** from the public title. Repeat from a Story town and during a battle with the current turn recorded.

1. Change between **Display**, **Audio**, **Play**, **Help**, and **Data**. Each selection exposes its own content and heading focus. The section buttons and Close stay reachable with large text, short landscape, and 200% zoom. Scroll a long setting into view and check that its label and control remain readable beside one another.
2. In **Help → Help & controls**, press Tab from **Close guide** and then press Page Down. Focus moves to the Help topics and their scroll position advances. Read the last topic rather than stopping at the first page. Close with Escape and verify focus returns to **Help & controls**, with the Help section still selected.
3. Open **Practice lessons** and select **It is resisted** for the first question. The explanation begins with **Try another approach.** and receives focus. It is immediately readable below the sticky header, which fully covers scrolled content above it.
4. Select **It is four times effective** for that question. Now the explanation begins with **Correct.** and receives focus. Press Tab to reach **Next lesson**. Activate Next and verify the new prompt starts at the top. Close Practice and verify focus returns to its launcher.
5. Open **Reading & accessibility**. Set the readable font, larger story and field tool text, and reduced interface motion one at a time. Close the child after each change and verify that Settings regains focus correctly and the relevant labels or motion change on a surface that uses the preference.
6. Reload, reopen Settings, and verify the choices persist. On a separate context with OS reduced motion enabled, verify the preference affects presentation and the stored game animation choice remains available. In battle, close Settings and confirm the same decision and turn are still available.

**Existing checks** [App shell controls](../../tests/visual/app-shell-controls.mjs) · [Keyboard navigation](../../tests/visual/keyboard-navigation.mjs) · [Interface polish](../../tests/visual/interface-polish.mjs) · [Accessibility preferences](../game-reference/APP.md#app-help)

**Still to sample** Actual screen-reader speech for an incorrect practice answer, the nested guide at browser zoom, and physical touch on the sliders and preference toggles.

### QA-I05 Collection tabs, Pokédex filters, and detail return

**Priority** P1

**Start** A fresh Story menu and a second profile with a caught species and an observed regional form. Open **Story Mode → Collection** in each profile.

1. Use Tab to reach the selected **Pokédex** tab. Press Right and Left, then Home and End. The selected tab and focus move together, the correct pane is visible, and the tab labels remain visible when they wrap on a narrow phone. Verify that browser Back shortcuts still work.
2. Expand **Filters** at 320×568 and 568×260. The drawer spans the toolbar. Regular, Shiny, and Caught only are legible within their targets. The Generation control shows **All generations** without clipping beside the native arrow. Switch to Gen 1 and check **Filters on** still leaves all controls visible and tappable.
3. On the fresh profile, search by a known but unobserved name, such as Pikachu. The empty state suggests a Pokédex number. Enter `#025` with a compatible generation and Caught only off. The undiscovered number appears with unknown identity and art. Clear the query and verify the browsing list and totals recover.
4. On the populated profile, search for the observed regional form by name and open its card. The art and status match the chosen form and Regular or Shiny filter. Close the detail and verify the search, generation, selected palette, and exact card focus are restored.
5. Open a detail by using **View in Pokédex** from a catch checkpoint. Confirm the catch-origin presentation has a **Back to Catch** action. Repeat the return with Escape and browser Back. Each returns to the catch action, and a later standalone Collection visit still has its independent filters.
6. Return to Story menu using the Collection Back button and repeat using Escape. The Collection launcher remains visible and receives focus. The read-only visit leaves seen and caught records unchanged.

**Existing checks** [Collection layout and filters](../../tests/visual/story-collection-layout.mjs) · [Collection and catch history](../../tests/visual/navigation-unification.mjs) · [Legendary capture](../../tests/visual/story-legendary-capture.mjs) · [Collection reference](../game-reference/FIELD_TOOLS.md#collection--pokédex-and-the-six-collection-views)

**Still to sample** Native select rendering on physical iOS, a long form label at 200% zoom, and announcements when results change in a real screen reader.

### QA-I06 Battle commands, move labels, and motion

**Priority** P1

**Start** Public title → **Battles → Quick Battle**. Use a recorded four-move checkpoint for deterministic comparisons, including a move with a long name and a multi-hit or transformation sequence.

1. At the first playable prompt, read both active names, HP, status, and the turn or battle log. **Fight** and **Pokémon** are visibly distinct and their centers accept touch without hitting the neighboring action. Status and disabled commands have recognizable text or symbols alongside color.
2. Open **Fight**. All four choices show name, type, category, and PP inside their own tiles. Read the lowest row after collapsing or expanding the log. Inspect a move's detail control and check that opening its description leaves the turn and PP unchanged.
3. Close the move detail and activate **Back**. The intended return to the command panel is visible and focus reaches Fight. Reopen Fight with the keyboard and confirm the move buttons can be reached without an overlay obscuring focus.
4. Select one legal move. Verify that the applied motion, HP changes, and log describe the same order of events. Capture a bright and a dark effect frame and measure caption and status contrast. Follow the turn to the next legal decision and confirm older effects and captions are gone.
5. Repeat the same input from the checkpoint with reduced motion and then with Instant speed. The player still receives the information needed to choose the next action. Compare resulting HP, move PP, statuses, and the turn with the normal-speed execution.
6. Rotate during one pending decision, reopen Fight, and use the intended move. The layout reflows without spending a choice or replacing the pending actor. The next turn resolves once.

**Existing checks** [Battle responsive](../../tests/visual/battle-responsive.mjs) · [Motion suites](../../tests/visual/battle-motion.mjs) · [Battle session continuity](../../tests/visual/battle-long-session.mjs) · [Battle rule and presentation guide](../game-reference/BATTLES.md)

**Still to sample** Physical rotation at a forced replacement, contrast during the strongest flashes, announcement order with a screen reader, and a native phone's reduced-motion setting.

### QA-I07 Loading first paint, retry, and control recovery

**Priority** P0

**Start** The packaged public title in a clean profile. Use a local test server for intentionally delayed or failed resources. Keep a second profile with a saved Story checkpoint to verify Continue.

1. Load the public title with cold cache and modest network throttling. The title and its primary action become meaningful before bulk game data loads. Open **Settings** once and close it. The menu remains usable and can still start a mode.
2. Select **Story Mode** with a delayed game data request. The first loading frame presents **Preparing battle data…** as a readable status. Try a second tap at the launcher position while the status is visible. Exactly one Story menu opens when data arrives and focus reaches the new view.
3. In a fresh context, fail one required species-data request. Trigger Story from the in-game Main menu. The alert explains that game data could not load and **OK** remains reachable. Close it. The loading layer clears, the launcher becomes usable again, and no new run is saved.
4. Restore the request and activate **Story Mode** again. The real Story menu appears without a full browser reload and an ordinary action is accepted. In a separate run, fail an optional city-guide resource and check that the Story path still opens with its supported fallback.
5. Start the active-save profile through public **Continue**. After loading, the saved location or turn matches the checkpoint and no loading backdrop intercepts the first command. Exercise Back or the regular exit after the first usable frame and reenter once.
6. Run the same cold launch in landscape with enlarged text or 200% zoom. Check that full error copy and acknowledgement are reachable, the busy indicator clears after both success and failure, and the next screen receives visible focus.

**Existing checks** [Deferred startup](../../tests/visual/deferred-startup.mjs) · [Packaged playtest runner](../../scripts/debug/release-candidate-playtest.sh) · [Exact Story resume](../../tests/visual/story-exact-resume.mjs) · [App delivery reference](../game-reference/APP.md#app-delivery)

**Still to sample** Physical-browser loading under background/resume, assistive speech for a slow launch and error, and fresh cold timings on a low-powered device. Installed and disconnected play are recorded by the separate offline release checks.
