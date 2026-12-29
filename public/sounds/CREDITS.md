# Switch recordings

| File                      | Switch                           | Recorded by           | Source                                                                                                                                                                                | License                                                   |
| ------------------------- | -------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `topre-purple-hybrid.wav` | Topre Purple Hybrid, PBT keycaps | Hai Nguyen, Mechvibes | [`soundpacks/keyboard/topre-purple-hybrid-pbt`](https://github.com/hainguyents13/mechvibes/tree/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/keyboard/topre-purple-hybrid-pbt) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `eg-oreo.wav`             | EG Oreo                          | Hai Nguyen, Mechvibes | [`soundpacks/keyboard/eg-oreo`](https://github.com/hainguyents13/mechvibes/tree/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/keyboard/eg-oreo)                                 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Credit: Keyboard sounds from Mechvibes (https://mechvibes.com).

The license covers the recordings themselves and is stated in [`soundpacks/LICENSE`](https://github.com/hainguyents13/mechvibes/blob/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/LICENSE), which says the maintainer recorded them. Checked on 28 December 2026.

Changes: mixed to mono at 48 kHz, cut into separate press and release takes, silence trimmed, rumble below 45 Hz removed, single takes and overall loudness evened out.

Each file holds ten regular keys, four large keys and one spacebar take.

## Freesound recordings

| File                          | On the site             | Keyboard and switches                                                      | Recorded by | Recordings                                                                                                                                                                                                     | License                                                       |
| ----------------------------- | ----------------------- | -------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `keychron-k10-linear.wav`     | Keychron K10 Linear     | Keychron K10, linear switches, model not stated                            | Sadiquecat  | [Individual keys](https://freesound.org/people/Sadiquecat/sounds/789628/), [spacebar](https://freesound.org/people/Sadiquecat/sounds/789630/), [Enter](https://freesound.org/people/Sadiquecat/sounds/789629/) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `gateron-yellow-modified.wav` | Gateron Yellow (modded) | Technics, Gateron Yellow with black bottoms, MX tops, wax and Krytox 205g0 | zrrion      | [Unidentified Technics keyboard](https://freesound.org/people/zrrion/sounds/665075/)                                                                                                                           | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `rainy-75.wav`                | Rainy 75                | Rainy 75, switches not stated                                              | Techrul     | [Typing on a rainy 75](https://freesound.org/people/Techrul/sounds/815614/)                                                                                                                                    | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

These are recordings of particular keyboards, not of stock switches.

The site plays the combined files above. `npx tsx scripts/sounds.ts` builds them from the separate takes in the folders of the same name, which are listed in [manifest.json](manifest.json).

The source audio came from the high-quality MP3 previews on Freesound. Edits to the separate takes: short takes extracted, converted to 48 kHz mono PCM16 WAV, rumble below 45 Hz filtered, silence trimmed, edges faded and levels matched by sound type. Their pitch and speed are unchanged. Source offsets in the manifest refer to the decoded previews.

The K10 takes are isolated keystrokes. For the other two keyboards, press and release boundaries were inferred by ear from typing.

Each combined file holds five regular keys, set to the loudness of the two files at the top, and these other keys:

- Keychron K10 Linear: the spacebar and Enter are real, complete keystrokes, so they have no separate release. Shift, Tab, Caps Lock and Backspace are processed copies.
- Gateron Yellow (modded) and Rainy 75: the authors do not identify the spacebar or Enter, so all large keys are processed copies.

Processed copies are the regular presses and releases played slower, which lowers the pitch: 0.93 of the speed for large keys and 0.86 for the spacebar.

All other CLACK switches are synthesized and are not recordings.
