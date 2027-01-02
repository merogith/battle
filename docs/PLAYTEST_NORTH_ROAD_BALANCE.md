# The anchor and the clock

Run `node scripts/debug/north-road-balance.mjs` from the repository root. This is a deterministic check of two named encounters in the chapter using ClassicSimulation. The 1,536 simulated battles measure what two simple strategies can do. They provide no estimate of human win rates.

Each cell shows wins on the **rope bridge / spillway** routes, out of 48 attempts **per route**. Both strategies use the same seeds, teams and difficulty. Each seed gets one try. Seeds are `(1 + 59 × i) mod 256` for i from 0 to 47.

| Mode | Drifloon, attack | Drifloon, prepared | Asa, attack | Asa, prepared |
| --- | --- | --- | --- | --- |
| Story | 48 / 48 | 48 / 48 | 48 / 48 | 48 / 48 |
| Normal | 48 / 46 | 48 / 48 | 46 / 48 | 48 / 48 |
| Hard | 40 / 24 | 48 / 48 | 13 / 4 | 40 / 43 |
| Kaizo | 4 / 3 | 48 / 46 | 2 / 2 | 33 / 39 |

## What the simulator tries

- Both strategies use the Water starter and Flying catch at the raid. The bakery test uses the Fire starter on the bridge or Water starter at the spillway, with the Fighting catch. Test these as independent matches. They do not represent the same continuous run.
- **Attack** leads with Drilbur or Electrike. It keeps default Speed training and items. It picks the highest move power × attack stat × type effectiveness × same-type bonus, ignoring status moves when damage is available. It replaces a fainted partner with the first legal reserve.
- **Prepared** uses HP training. At the raid the crossing partner holds Eviolite. Drilbur uses Swords Dance during the guard turn. Electrike uses Snarl twice to soften the incoming Shadow Ball. The Flying catch carries Focus Sash.
- Against Asa the prepared team gives the starter Eviolite, the crossing partner Expert Belt and the third partner Focus Sash. The bridge leads with Fire. The spillway leads with Electrike, uses Snarl against Bronzor and switches to the Water starter against Cubone when possible.

The raid is forgiving on Normal for teams carrying a hard counter. The Kaizo results show a large payoff for preparation. The two sides of the Hard raid still differ by 16 wins with the attack strategy. Next, watch whether players discover the category guard, understand Trick Room and adjust their team after a loss. Repeat with teams missing the recommended partners. The automated comparison leaves that question open.
