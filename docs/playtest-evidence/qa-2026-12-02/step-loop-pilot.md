# Step-by-step QA pilot

The pilots use verified release `battle-v5-b8d10ae04893`, digest `3684edc5dacb9e8d`. The package verifier checked 9,225 files and 7,318 reachable paths. These runs use Chromium and disposable profiles. The new playbooks define 43 goals, with separate results recorded for the sub-actions of each checkpoint. [Playbooks](../../qa/README.md)

## QA-I01 Party Details

The targeted Party and battle tools suite passed at **320×568, 390×844 and 568×260**. From a disposable Story town checkpoint, it activated the town Party control, opened and reopened the same Pokémon’s Details by touch, closed Details, and closed Party. It repeated the Details round trip with Enter and Escape. Assertions covered the active dialog, its paint order relative to Party, the visible control’s hit area, focus returning to the launcher, and preservation of the live roster, encounter RNG and save bytes. The same suite also exercised viewing a fainted member’s Summary from a mandatory battle replacement. [Executable checks](../../../tests/visual/field-tools-integrity.mjs)

## QA-I04 Help and Practice

Chromium passed **14 separately asserted steps at each of two sizes**, 320×568 and 568×260. Each run started at the public title with no active Story slot. It opened Settings, selected Help, entered the guide, verified its top layer and open focus, used Tab and End/Home, and closed the guide with Escape. It then opened Practice, submitted a wrong answer, submitted the correct answer, followed Next, and dismissed the lesson. The two answers each revealed focused, visible feedback with the correct content. The active Story slot and lifetime collection data matched their starting state.

At 568×260, End changed the help topic scroll position from 0 to 120 CSS pixels. At 320×568 the topics fit in the region and the scroll position stayed at 0. These are distinct passing outcomes for showing the last topic. The per-attempt JSON Lines and Playwright trace are available when run with `BATTLE_QA_OUT`. The same app-shell test also passed its existing Gauntlet scores and fullscreen fallback checks. [Executable checks](../../../tests/visual/app-shell-controls.mjs)

The pilots establish evidence for the exercised browser paths. The other full-rotation goals, physical devices, hosted multiplayer and assistive speech need their scheduled runs.
