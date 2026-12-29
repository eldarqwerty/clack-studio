# Switch recordings

| File                      | Switch                           | Recorded by           | Source                                                                                                                                                                                | License                                                   |
| ------------------------- | -------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `topre-purple-hybrid.wav` | Topre Purple Hybrid, PBT keycaps | Hai Nguyen, Mechvibes | [`soundpacks/keyboard/topre-purple-hybrid-pbt`](https://github.com/hainguyents13/mechvibes/tree/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/keyboard/topre-purple-hybrid-pbt) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `eg-oreo.wav`             | EG Oreo                          | Hai Nguyen, Mechvibes | [`soundpacks/keyboard/eg-oreo`](https://github.com/hainguyents13/mechvibes/tree/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/keyboard/eg-oreo)                                 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Credit: Keyboard sounds from Mechvibes (https://mechvibes.com).

The license covers the recordings themselves and is stated in [`soundpacks/LICENSE`](https://github.com/hainguyents13/mechvibes/blob/a39e0b8a224cdcd7b66979fcd3fe12c76222bfe2/soundpacks/LICENSE), which says the maintainer recorded them. Checked on 28 December 2026.

Changes: mixed to mono at 48 kHz, cut into separate press and release takes, silence trimmed, rumble below 45 Hz removed, single takes and overall loudness evened out.

Each file holds ten regular keys, four large keys and one spacebar take. All other CLACK switches are synthesized and are not recordings.

## Individual samples in manifest.json

These five sets are separate from the two combined WAV files above. Each link below points to the recording with its own license on Freesound.

| Folder | Keyboard and switch details | Recorded by | Recordings | License |
| --- | --- | --- | --- | --- |
| `keychron-k10-linear/` | Keychron K10, linear switches, model unspecified | Sadiquecat | [Individual keys](https://freesound.org/people/Sadiquecat/sounds/789628/), [spacebar](https://freesound.org/people/Sadiquecat/sounds/789630/), [Enter](https://freesound.org/people/Sadiquecat/sounds/789629/) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `rainy-75/` | Rainy 75, switches unspecified | Techrul | [Typing on a rainy 75](https://freesound.org/people/Techrul/sounds/815614/) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `gateron-yellow-modified/` | Technics, Gateron Yellow with black bottoms, MX tops, wax and Krytox 205g0 | zrrion | [Unidentified Technics keyboard](https://freesound.org/people/zrrion/sounds/665075/) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `ws-brown/` | ikki68 Aurora, hand-lubed WS Brown tactile switches | Reina0613 | [Mechanical keyboard typing sounds](https://freesound.org/people/Reina0613/sounds/709460/) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `gateron-brown/` | NuPhy Air 75, Gateron Brown | Romaner66 | [Keyboard typing](https://freesound.org/people/Romaner66/sounds/676578/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

The source audio came from the high-quality MP3 previews on Freesound. Edits include extracting short takes, converting to 48 kHz mono PCM16 WAV, filtering rumble below 45 Hz, trimming silence, fading the edges and matching levels by sound type. The original pitch and speed are unchanged.

In [manifest.json](manifest.json), file paths are relative to this directory. Each take number pairs one press with its release. The K10 and WS Brown recordings contain isolated keystrokes. For the other three sets, press and release boundaries were inferred by ear from typing. The K10 spacebar and Enter clips each contain a complete keystroke. The other sources do not identify those keys. A null switch model means the author did not specify it. Source offsets refer to the decoded previews.
