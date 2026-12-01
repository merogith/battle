# Opening battles with ordinary outcomes

Four fresh Normal Story runs played 13 native Showdown battles and made 94 move selections. They began at the title with all nine generations and the default mechanics. Each pair chose the same first offered starter, caught the professor’s tutorial Pokémon, used the normal party replacement after a faint, and stopped at the first defeat or first badge. The players used the city objective and did not buy training, use battle items, deliberately swap the lead or withdraw a reserve. No battle received a controlled outcome.

| Run seed | Visible-move policy | Team | Rival | First road trainer | Gym trainer | First Gym Leader | Gold on stop |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | First available move | Nickit, Inkay | Won in 5 | Lost in 9 | Unreached | Unreached | 7,489G |
| 1 | Displayed matchup, power and accuracy | Nickit, Inkay | Won in 5 | Won in 9 | Lost in 3 | Unreached | 9,200G |
| 2 | First available move | Ralts, Galarian Darumaka | Won in 2 | Won in 4 | Won in 7 | Won in 11 | 15,934G |
| 2 | Displayed matchup, power and accuracy | Ralts, Galarian Darumaka | Won in 2 | Won in 5 | Won in 7 | Won in 25 | 15,934G |

The 25-selection leader fight included Happiny repeatedly surviving Powder Snow, followed by Endure and Cleffa's Protect. A fast choice based on the type and power shown on the tile can take much longer in this encounter. These seeds illustrate variation and do not establish that the Gym needs tuning. Each policy was played once per seed. Real battle-roll differences can also affect the comparison.

## A defeat tip that the player had already followed

On seed 1, Crabrawler faced Nickit at the first Gym trainer. Nickit used Quick Attack on the first turn and dealt damage before Crabrawler knocked it out with super-effective Power-Up Punch. Inkay came in, took a second Power-Up Punch and connected with super-effective Peck. Crabrawler's Sitrus Berry then activated. The team fell after three move selections. The game advised “Try dealing damage earlier on the retry to give the opposing team fewer turns to set up.”

**The proposed correction cannot be applied to the opening turn.** The player had already attacked first, and the opponent boosted by dealing damage. Replacing that sentence for this case would help teach preparation without changing difficulty. For example, “Power-Up Punch knocked out Nickit and raised Crabrawler's Attack. Check your lead before the rematch.” Only suggest a particular reserve if that partner is available and is a credible answer to the observed move. Keep the existing retry, free town heal and planning controls.

For regression coverage, play a turn-one priority attack into a damaging setup move, then lose. Check the coach against the battle log. Include an actual free setup turn as a control where early offensive pressure would be reasonable. [Current advice](../../../../battle.html#L58339)

## What the gold bought time for

All four runs started with 4,500G and held 7,489G after the Rival. Winning the first road fight took that to 9,200G. On seed 2 the first Gym trainer left 11,950G and the leader left 15,934G. On seed 1 the player who reached Flintreach had two Pokémon in the PC. Their town visit opened the Center and both reserves stayed in storage. The three-turn loss therefore illustrates a missed preparation opportunity even with sufficient gold to consider paid options. No purchase or free swap was exercised in this sample. A focused follow-up would replay that checkpoint with a player using the defeat panel to choose one affordable intervention, then observe whether they can explain their choice and whether it helps in the rematch.

## Reproduction and interpretation

Use `scripts/debug/story-playthrough.mjs` with `--seed=1` and `--seed=2`, separately with `--fight-style=first` and `--fight-style=matchup`, `--real-battles=100 --real-turns=100 --screenshots=none`, and `BATTLE_EXPECT_STORY_ENGINE=showdown`. For this review a temporary copy stopped on a game-over screen or badge 1 and rejected any attempt to use its controlled-win branch. The turn counts above are actual move submissions. Sampled controls used Chromium at 430×880. The experiment did not measure player enjoyment, learning, human win rates, or the effect of a purchased upgrade.
