# Story facility performance, input and sound

## A particle layer survives each facility transition

**Priority: high.** Visit the Mart, Pokémon Center, Move Tutor and EV Trainer in an unlocked city. Return to the city after each visit and repeat. Each transition created a detached canvas and a retained operating-system theme-change listener. This happens with normal visual settings during ordinary navigation. It gives the team a reproducible cause of accumulated memory. Reproducing the reported long-session freeze on a physical phone is still outstanding.

On Chromium 156.0.8078.79, 390 × 844 CSS px with touch emulation, a City 7 save fixture made all four facilities available. After one touch and one keyboard warm-up lap, 16 laps delivered 128 trusted taps in 113.5 seconds. Music, sound, animations and particles were enabled and battle speed was normal. All 64 facility entries and all 64 city returns reached the intended screen. The document had 2,312 connected elements at every sample and emitted zero uncaught page errors. Counting only connected elements concealed the accumulation. [Raw measurements](device-result.json)

| Completed laps | JS heap after forced GC | JS listeners |
| ---: | ---: | ---: |
| 0 | 21.11 MiB | 583 |
| 4 | 22.84 MiB | 615 |
| 8 | 24.37 MiB | 647 |
| 12 | 25.75 MiB | 679 |
| 16 | 27.17 MiB | 711 |

An independent reproduction used Chrome's detached-node inventory and one additional forced GC after 15 seconds idle. Two controls isolated the failing subscription. The dark-theme listener probe records weak references, so recording a query does not keep it alive.

| Isolated run | Detached canvases, warm → last lap → after idle | Dark-theme change listeners | Result |
| --- | --- | --- | --- |
| Normal effects, 8 laps | 16 → 80 → 80 | Uninstrumented | One retained canvas per transition. [Run](device-retention.json) |
| Only ambient particles switched off, 8 laps | 1 → 1 → 1 | Uninstrumented | Aggregate listeners also held at 566 across the laps. [Run](device-control.json) |
| Normal effects, dark-theme listeners traced, 4 laps | 16 → 48 → 48 | 17 → 49 → 49 | Matches the new canvas count one for one. [Run](device-themelistener.json) |
| Normal effects, same theme query object used for registration and removal, 4 laps | 1 → 1 → 1 | 1 → 1 → 1 | The game continued switching visual presets. The isolated browser diagnostic stopped this retention. [Run](device-themecontrol.json) |

The game mounts a tsParticles container as the screen changes and invokes its destroy routine on exit. The bundled library's theme listener manager calls `matchMedia('(prefers-color-scheme: dark)')` again on removal. A new MediaQueryList has its own listener list. The old listener still refers to the disposed particle container. Correct the pairing inside the library or upgrade to a version verified to pair it correctly. Gate this change with normal-effects facility and battle transitions, idle/GC, and a theme-change check on the active container. A product-wide `matchMedia` override would affect unrelated callers. [Game mount and clear](../../../../battle.html#L38910) · [Vendored tsParticles slim build](../../../../vendor/tsparticles.slim.min.js)

**Observed responsiveness.** On the 16-lap run, median tap-to-second-animation-frame time across successive four-lap windows was 272, 234, 268 and 185 ms. The corresponding p95 was 541, 698, 1,018 and 554 ms. An independent eight-lap pass of the same flow had medians of 46 and 45 ms. These are browser timing samples on a shared host. The figures show occasional stalls and substantial run-to-run variability. They do not establish monotonic input slowdown, native INP, dropped frames on a phone, or the cause of every freeze. Timing excludes setup and the idle collection interval. No synthetic sleep was added to the active laps.

**Working-tree fix verification.** The vendor now removes each theme listener from the same query that received it. A 16-lap repeat at 390 × 844 with normal effects kept one dark-theme listener throughout 128 taps. Detached canvases went from two after warm-up to three at lap eight and stayed there through lap 16 and 15 seconds idle. Total JS listeners changed from 569 to 565, post-collection heap from 20.54 MiB to 21.25 MiB, and no page errors occurred. The four timing medians ranged from 44 to 46 ms. Chromium and WPE WebKit removed and restored the city canvas when the player toggled the setting. Both browsers also made four city-to-battle round trips with rain, sand, sun and snow. Each destination showed one active canvas and the departed screen released its layer. An active container responded to light → dark → light browser theme changes. The regression runs the real bundle through refresh and destroy with modern and legacy media-query APIs. [Fix rerun](device-particle-fix.json) · [Lifecycle regression](../../../../tests/suites/ambient-particles-toggle.test.js)

**Sustained check.** The revised package completed 512 facility transitions in 466 seconds with threefold CPU throttling, the 390 × 844 touch viewport, music, sound and normal effects. All samples held one theme listener and zero detached canvases. After collection the JavaScript heap went from 20.75 to 21.89 MiB and listener count went from 569 to 567. The final four-lap window had a 445 ms tap-to-frame p95, compared with 607 ms in the first window. The largest observed sample was 775 ms. These measurements describe the throttled browser run on the shared host. [Raw sustained measurements](device-sustained.json)

## Facility return loses the player's keyboard position

All four visible Back controls put focus on the city region. At 320 × 568, returning to the building just visited took another 21 Tab presses for the Mart, 11 for the Center, 14 for the Tutor and 17 for the EV Trainer. The existing screen-reader announcement can coexist with putting focus back on the invoking city action. Give the return action the stable building key, restore it after the city redraw, and fall back to the city region if the building has disappeared. The regular keyboard suite already checks modal entry, focus traps, Escape and battle-history guards, which this case extends. [Facility focus data at 320 × 568](device-keys320.json) · [Keyboard suite](../../../../tests/visual/keyboard-navigation.mjs)

## Input, audio and remaining device work

- The existing keyboard suite passed on this artifact at 1280 × 800 and 390 × 844. It exercised keyboard entry through the opening, rival-intro focus management, reading/motion preferences and browser Back during a Quick Battle. Keyboard input on an emulated phone represents an attached keyboard.
- The Story audio suite passed at 390 × 844 and 1440 × 900. It exercised independent controls, volume persistence after reload, trainer-creation audio and a Showdown impact. It validates browser playback and state. Perceived mix, dialogue clarity over effects, stereo balance, loop seams and emotional effect still need a listening pass. [Audio suite](../../../../tests/visual/story-audio.mjs)
- At actual **200% browser zoom**, the city, Mart, Pokémon Center, Move Tutor and EV Trainer all fit without horizontal document or panel overflow. Each facility could be entered and exited using its visible controls. Reproduce in a fresh desktop Chromium profile with a 1280 × 800 window, set Settings → Appearance → Page zoom to 200%, then visit the local URL with `?testmega=1`. Chromium reported a 640 × 356 CSS-pixel layout viewport and pixel ratio 2. This check covered the facility landing screens. [Zoom measurements](device-zoom.json)
- All 19 recorded dialogue clips decoded. The separate voice suite passed live mute, scene interruption and re-entry, music-source changes and delayed/missing voice fallback. [Dialogue suite](../../../../tests/visual/story-dialogue.mjs)
- Collection browsing passed at 320 × 568, 390 × 844, 568 × 260, 844 × 390 and 1024 × 768. The Pokédex kept its first entry visible, tabs wrapped to two rows at the two narrow widths, and the panel fit horizontally. Battle field details, focus, summary masking and guest HP cues passed at 320 × 568, 820 × 1180 and 1440 × 900. [Collection suite](../../../../tests/visual/story-collection-layout.mjs) · [Battle detail suite](../../../../tests/visual/combat-detail-regression.mjs)
- Retest normal settings on a lower-memory phone over 60–90 minutes through roads, several multi-trainer Gyms, switches, KOs, catch sequences, town returns, background/foreground and offline resume. Sample memory and input delay at comparable rooms after warm-up. Repeat on Safari/WebKit and Firefox. This pass directly isolates city-facility churn in Chromium and supplies no physical-device measurements.

## Reproduction

Serve the built checkout and point the scripts at its released HTML. The facility probe is local-only, uses a disposable browser profile and blocks external requests. The City 7 fixture supplies progression only. Facility navigation uses actual visible controls. The first pass was recorded before detached-node and idle sampling were added to the same probe. Some baselines differ by one or two nodes between sessions.

```sh
export BATTLE_TEST_URL=http://127.0.0.1:5254/dist/battle.html
export BATTLE_TEST_CHROMIUM=/usr/bin/chromium
node docs/playtest-evidence/story-v2.0.8/round2/device-probe.mjs
STORY_PROBE_LAPS=64 STORY_PROBE_CPU_RATE=3 STORY_PROBE_TRACE_THEME=1 node docs/playtest-evidence/story-v2.0.8/round2/device-probe.mjs
STORY_PROBE_LAPS=8 STORY_PROBE_PARTICLES=off node docs/playtest-evidence/story-v2.0.8/round2/device-probe.mjs
STORY_PROBE_LAPS=4 STORY_PROBE_TRACE_THEME=1 node docs/playtest-evidence/story-v2.0.8/round2/device-probe.mjs
STORY_PROBE_LAPS=4 STORY_PROBE_REUSE_THEME=1 node docs/playtest-evidence/story-v2.0.8/round2/device-probe.mjs
STORY_PROBE_LAPS=2 STORY_PROBE_FOCUS=1 STORY_PROBE_VIEWPORT=320x568 node docs/playtest-evidence/story-v2.0.8/round2/device-probe.mjs
node tests/visual/keyboard-navigation.mjs
node tests/visual/story-audio.mjs
node tests/visual/story-dialogue.mjs
node tests/visual/story-collection-layout.mjs
node tests/visual/combat-detail-regression.mjs
```
