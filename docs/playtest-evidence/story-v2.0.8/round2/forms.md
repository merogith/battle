# Regional forms and shiny artwork

**Confirmed palette defect.** A regular and a shiny Honedge displayed side by side in the Story Party. Both image requests succeeded, both decoded at 96×96, and both returned the identical SHA-256 digest `e3535ded064d1009a947191b08ff70dfcdce5d3d110a16a2b11fe1d1818ce09a`. The shiny card added a gold drop shadow. The blade itself had the ordinary palette. Across the packaged GIFs, nine front and seventeen back pairs are byte-identical between normal and shiny. Examples include Honedge, Inkay, Malamar and Pangoro from the front, and Alolan Diglett, Alolan Dugtrio and Popplio from behind. Verify each pair against reference art before changing it. Some forms can legitimately look the same. Add an approved-exceptions list to a palette comparison alongside the existing path audit.

**Pokédex discovery.** After recording only one regional form of each species, searching for the exact form showed the base-species art in the results. Opening the matching row showed the correct recorded form. This happened in all six cases below, in both color modes. This is understandable in an unfiltered National Dex organized by number. On an exact regional-form search, use the matching observed form’s image and name so players can recognize their catch before opening the entry. The grid calls `getSprite(s.name,…)` at `battle.html:54252–54274`. The entry selects the recorded form at `:54374`.

**Confirmed color-mode inconsistency.** With both ordinary and shiny Gyarados recorded and the Regular control selected (aria-pressed true), the grid showed the red shiny image from `gen5ani-shiny/gyarados.gif`. Opening that exact row showed the blue regular image from `gen5ani/gyarados.gif`. In Regular mode apply the same palette choice on both surfaces. Keep the shiny-caught badge if the grid needs to convey that the player owns both. See `battle.html:54268`.

| Seeded caught form | File displayed in Party, Summary and individual Pokédex entry | Decoded size |
|---|---|---|
| Alolan Rattata | gen5ani/rattata-alola.gif | 53×52 |
| Shiny Galarian Meowth | gen5ani-shiny/meowth-galar.gif | 96×96 |
| Hisuian Zorua | gen5ani/zorua-hisui.gif | 96×96 |
| Shiny Paldean Tauros, Aqua Breed | gen5ani-shiny/tauros-paldea-aqua.gif | 96×96 |
| Paldean Wooper | gen5ani/wooper-paldea.gif | 44×35 |
| Shiny Galarian Articuno | gen5ani-shiny/articuno-galar.gif | 86×71 |

The runs used release 2.0.8 on the packaged page at 390×844 with external requests blocked. Each card was selected and its Summary inspected. Each form was located through the corresponding Pokédex color mode and search. Intentionally aborting the shiny Galarian Meowth front request made the rendered Party image recover to its local regular **Galarian** art, while retaining its shiny status and indicator.

**Roster and assets.** The existing sprite verification ran across 1,469 roster/cosmetic names, including 61 regional entries, in all four front/back and regular/shiny combinations. Each resolved to the requested local directory. Its separate 134-form transformation check retains the documented CAP Crucibelle-Mega exception. The three sprite test files passed. Independently compared the packaged manifests against all four physical directories and decoded the first frame of **5,860 GIFs**. Every manifest entry existed and had nontransparent pixels. In the regular front directory 256 of 1,472 files are single-frame sprites, including Galarian Meowth, Hisuian Zorua and Aqua Breed Tauros. Static art is a production choice that currently varies by species. The checks establish path, first-frame and sample on-screen coverage. They do not establish every frame’s visual accuracy or every variant’s canonical colors.

## Follow-up verification

Four targeted Node test files and the Collection test in Chromium passed from the corrected working tree. The browser test covered five layouts, compared the same Gyarados in both color modes, opened a search result for Galarian Meowth, and deliberately blocked the shiny Galarian Articuno art. The entry used regular Galarian artwork and showed its fallback note. The same note appeared for shiny Honedge in both Pokédex and Summary. [Node sprite checks](../../../../tests/sprites/sprite-resolution.test.js) · [Browser scenarios](../../../../tests/visual/story-collection-layout.mjs)

The observed same-facing art choices below remain identical. Where a pair should have distinct coloring, obtaining a matching sprite would remove the fallback. The local regression test reports any additions to this list.

| Facing | Asset names |
| --- | --- |
| Front | `honedge`, `inkay`, `malamar`, `minior-meteor`, `ogerpon-cornerstone`, `ogerpon-hearthflame`, `ogerpon-wellspring`, `oinkologne-f`, `pangoro`, `pumpkaboo-large`, `pumpkaboo-small`, `pumpkaboo-super` |
| Back | `armarouge`, `diglett-alola`, `dugtrio-alola`, `magearna`, `marshadow`, `minior-meteor`, `ogerpon-cornerstone`, `ogerpon-hearthflame`, `ogerpon-wellspring`, `oinkologne-f`, `passimian`, `popplio`, `pumpkaboo-large`, `pumpkaboo-small`, `pumpkaboo-super`, `sandygast`, `trumbeak` |

The full-frame follow-up comparison found three Pumpkaboo front files with identical visible artwork despite different encodings. The build fingerprints those exact pairs so distinct replacement art clears the note.

## Shiny artwork follow-up

Thirteen of those orientations now use distinct upstream shiny artwork. Honedge, Inkay, Malamar and Pangoro use the community stills from the Showdown front archive. The rear views of Alolan Diglett, Alolan Dugtrio, Magearna, Popplio, Sandygast and Trumbeak retain animation from Showdown’s shiny rear collection. Armarouge, Marshadow and Passimian use verified rear stills. Those stills keep the published colors and transparency and are encoded as GIFs for the existing sprite pipeline. The Compact pack was rebuilt with the same frames. [Front art](https://play.pokemonshowdown.com/sprites/gen5-shiny/) · [Shiny rear art](https://play.pokemonshowdown.com/sprites/gen5-back-shiny/) · [Animated rear art](https://play.pokemonshowdown.com/sprites/gen5ani-back-shiny/)

The first upstream check left the three Ogerpon masks, female Oinkologne and the three nonstandard Pumpkaboo sizes using their existing colors. Honedge’s Pokédex entry and Summary already showed its new shiny art at this stage.

## Final palette verification

All 14 remaining front and rear views that needed distinct shiny color now have it. Female Oinkologne and Small, Large and Super Pumpkaboo use matching animated regular and shiny sprites from Showdown. The Wellspring, Hearthflame and Cornerstone masks use the corresponding PokéRogue atlas frames, including the true rear view for each mask. The front and rear stills preserve the published pixels and placement. The Compact atlas was rebuilt from these assets. [Showdown sprites](https://play.pokemonshowdown.com/sprites/ani-shiny/) · [Pinned PokéRogue atlas](https://github.com/pagefaultgames/pokerogue-assets/tree/7df23d074034605974aed50b3b4c6e631d9d6a6c/images/pokemon) · [Attribution](../../../../ATTRIBUTION.md)

Minior’s Meteor shell conceals its color in both palettes. It is the sole approved identical-facing pair in each direction, and the manifest omits the fallback note for that shell. The palette regression checks the rest of the bundled assets and still exercises a failed shiny image request. Collection passed at five viewport sizes on the revised package. [Minior reference](https://bulbapedia.bulbagarden.net/wiki/Shiny_Pok%C3%A9mon) · [Palette regression](../../../../tests/sprites/sprite-resolution.test.js) · [Collection browser scenario](../../../../tests/visual/story-collection-layout.mjs)
