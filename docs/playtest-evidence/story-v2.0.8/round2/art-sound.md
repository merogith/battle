# Packaged sound and artwork

## Music level changes with the draw

The default short field rotation has a measured **7.8 LU** spread. A town or routine trainer can sound considerably louder or quieter at the same music setting depending on which file starts. Trainer creation can be a larger jump. The compact profile selects Theme2, which is 11.6 LU louder than short3. Theme4 in the full selection reaches +1.7 dBTP. These values describe source mastering. Actual speaker output also depends on game volume, browser and device.

| Delivered asset | Duration | Integrated loudness | True peak |
| --- | ---: | ---: | ---: |
| background/short1 | 120.0 s | −19.1 LUFS | −6.0 dBTP |
| background/short2 | 120.0 s | −13.5 LUFS | −0.8 dBTP |
| background/short3 | 120.0 s | −21.3 LUFS | −4.7 dBTP |
| themes/Theme2, compact trainer creation | 61.3 s | −9.7 LUFS | +0.9 dBTP |
| themes/Theme4, trainer creation | 134.4 s | −9.1 LUFS | +1.7 dBTP |
| themes/gym-bout, Gym leader | 26.0 s | −17.1 LUFS | −6.2 dBTP |
| themes/boss_climax, Champion and Mystery Figure | 114.2 s | −19.7 LUFS | −6.5 dBTP |
| story/hall-of-fame, ceremony | 5.4 s | −19.3 LUFS | −7.0 dBTP |

Give tracks in the same rotation comparable loudness and retain headroom at their loudest peaks. Then play short3 → trainer creation → field → first partner on the same device without touching the slider. Match loudness before judging whether the boss or Hall cue has enough impact. The current file player fades tracks up to the shared music setting. [File player](../../../../battle.html#L15524) · [Intro selection](../../../../battle.html#L16003)

All 47 packaged MP3s in background, themes, story and world decoded. The Gym, rival, raid and League loops had no complete leading or trailing 10 ms blocks below −50 dBFS. The six ambient beds each measured 16 seconds. These checks establish basic file integrity and endpoint levels. Audible loop transitions, dialogue intelligibility over music and small-speaker impact still need listening.

## The League's artwork stays at reception

The title's dark arena and Pallet's warm harbor give the opening two distinct settings. Victory Road even shows the illuminated League above the climb. Inside, the League artwork depicts a counter under a small lamp behind queue rails. That reads clearly as a reception area. The battle router uses the same image for the four League chambers, Champion, League rival and final Mystery court even as their captions change. The finale adds foreground objects, but the same reception plate also backs seven main story keys, including the reveal and ending. This flattens the geographic payoff the road art establishes.

Keep the counter at arrival. Give the Champion a stage centre that matches the announced room, and the Mystery Figure a darker threshold or a changed version of the same stage. Recheck both orientations with sprites and controls overlaid. Compare the reception and finale side by side on a first visit. [Battle venue selection](../../../../battle.html#L48145) · [Main scene plates](../../../../battle.html#L63129) · [Venue descriptions](../../../../battle-encounter-profiles.js#L101)

## A legendary's first sign could alter its surroundings

All 52 species in the roaming pool share one 1280 × 853 painted dusk lake for both the signs and reveal stages. Species already have different sprites, cries and clues. For example, Chien-Pao leaves a cut snowdrift and Landorus leaves a green line through a failed crop. The common lake depicts still water between stone ruins, without either feature. Use the existing highland, verge, water or ruins art for a small selection of habitats, and stage a single change visible in the clue. A frost or leaf detail can carry into the reveal as static art for reduced-motion players. The current cinematic resolves and its reveal sting decodes. [Roaming scene selection](../../../../battle.html#L63766) · [Species clues](../../../../battle.html#L63669)

## Method

Read decoded assets from the packaged `dist` tree. Quiet endpoints used a stereo 22,050 Hz float decode and nonoverlapping 220-sample windows. For the table, FFmpeg's EBU R128 meter ran at file rate with true-peak estimation. Reproduce an entry with `ffmpeg -nostats -i dist/music/background/short3.mp3 -filter_complex ebur128=peak=true -f null -`. Inspected the actual title, Pallet, ordinary battlefield, raid, Victory Road, League, Crucible and legendary plates side by side. Device listening and subjective emotional impact remain unverified.
