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

## Additional individual recordings

The folders below contain the individual samples. The site plays one combined file per folder, such as `epomaker-sk71.wav`, built by the same script. The manifest pairs each press and release by take number. A null switch model means the author did not identify the exact switch.

| Folder                | On the site     | Keyboard and switches                                    | Recorded by    | Source recording                                                                                                                                                | License                                                       |
| --------------------- | --------------- | -------------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `epomaker-sk71/`      | Epomaker SK71   | Epomaker SK71 (modified) · switches unspecified          | s.witch.keebs  | [After](https://freesound.org/people/s.witch.keebs/sounds/553973/)                                                                                              | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)     |
| `miya-brown/`         | Varmilo Miya    | Ducky × Varmilo Miya · brown switches, model unspecified | eclectic-kitty | [Mechanical Keyboard Typing](https://freesound.org/people/eclectic-kitty/sounds/757638/)                                                                        | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `gmmk-gateron-red/`   | Gateron Red     | GMMK TKL · Gateron Red                                   | IRF1010N       | [Typing on a mechanical keyboard](https://freesound.org/people/IRF1010N/sounds/583085/)                                                                         | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `cherrymx-black-abs/` | Cherry MX Black | Keyboard with ABS keycaps · Cherry MX Black              | Hai Nguyen     | [CherryMX Black - ABS keycaps](https://github.com/hainguyents13/mechvibes/tree/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/keyboard/cherrymx-black-abs) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)     |
| `cherrymx-red-abs/`   | Cherry MX Red   | Keyboard with ABS keycaps · Cherry MX Red                | Hai Nguyen     | [CherryMX Red - ABS keycaps](https://github.com/hainguyents13/mechvibes/tree/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/keyboard/cherrymx-red-abs)     | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)     |
| `gateron-brown/`      | Gateron Brown   | NuPhy Air 75 · Gateron Brown                             | Romaner66      | [Keyboard typing](https://freesound.org/people/Romaner66/sounds/676578/)                                                                                        | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)     |
| `ws-brown/`           | WS Brown        | ikki68 Aurora · WS Brown                                 | Reina0613      | [Mechanical keyboard typing sounds](https://freesound.org/people/Reina0613/sounds/709460/)                                                                      | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `cherrymx-blue-pbt/`  | Cherry MX Blue  | Keyboard with PBT keycaps · Cherry MX Blue               | Hai Nguyen     | [CherryMX Blue - PBT keycaps](https://github.com/hainguyents13/mechvibes/tree/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/keyboard/cherrymx-blue-pbt)   | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)     |
| `kailh-box-jade/`     | Kailh Box Jade  | Mechanical keyboard · Kailh Box Jade                     | el_boss        | [Kailh Box Jade Switches Sound](https://freesound.org/people/el_boss/sounds/643558/)                                                                            | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `custom-at2035/`      | Custom Keyboard | Custom mechanical keyboard · switches unspecified        | tofu_delivery  | [Custom Mechanical Keyboard](https://freesound.org/people/tofu_delivery/sounds/588650/)                                                                         | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

Keyboard sounds from Mechvibes (https://mechvibes.com). Hai Nguyen's [audio license](https://github.com/hainguyents13/mechvibes/blob/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/LICENSE) covers the original recordings in all three linked Mechvibes packs. The author identifies the switches and keycaps in each pack's `config.json`.

All ten sets were cut from the source recordings, converted to mono 48 kHz PCM16 WAV and trimmed with short fades at the edges. The Epomaker SK71 takes also have a 55 Hz high-pass filter to reduce desk rumble. Speed, pitch and relative levels are unchanged. The two Brown sets use fresh cuts from the Freesound recordings.

- Freesound offsets in `startMs` refer to the decoded high-quality MP3 previews identified by `freesoundId`. The WS Brown takes and the first four Kailh Box Jade takes are isolated strokes. Other pairs were identified by ear and waveform from typing. The authors did not label individual Space or Enter strokes.
- Mechvibes offsets refer to the original `sound.ogg`. The `sourceKey` field follows the author's key map. Cuts follow the actual attacks and decays. Space and Enter are whole strokes on MX Black and MX Red. The MX Blue recordings for these keys exceeded full scale on decoding and were omitted.

The combined files keep the samples as they are, except for these cuts: quiet travel of up to about 40 ms before the first contact is removed, and the complete Space and Enter strokes of MX Black and MX Red are split into a press and a release. The cuts have short fades.

The player levels the loudness of the keyboards and evens out the takes of each one. Larger keys without a recording of their own are regular presses played slower, which lowers the pitch: 0.93 of the speed for large keys and 0.86 for the spacebar.

All CLACK switches that are not listed in this file are synthesized and are not recordings.
