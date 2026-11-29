# SFX Credits & Inventory (`assets/audio/sfx/`)

All sound effects in this directory are verified free/royalty-free assets with unique MD5 hashes (0 duplicates, 0 speech detections) organized for the Sutradhar v2 runtime.

## 1. Bundled HyperFrames / Pixabay SFX (17 MP3s)

Sourced from `node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx/` under the [Pixabay Content License](https://pixabay.com/service/license-summary/) (commercial & non-commercial use permitted without attribution required). MD5-duplicate pairs `click-soft.mp3` and `whoosh-short.mp3` have been removed.

### 1A. Storytelling & Transition MP3 Cues (11 MP3s)

| File | Duration (s) | Sample Rate | Channels | MD5 | Category | Notes |
| --- | ---: | ---: | ---: | --- | --- | --- |
| `chime.mp3` | 2.54 | 48000 | 1 | `e466b99ab7e28be6035a7755c45986c0` | `transition_reveal` | Gentle melodic beat / revelation chime |
| `glitch-1.mp3` | 2.64 | 44100 | 2 | `efc6377036b966277abe5969d718415f` | `transition_reveal` | Short paradox / time-warp glitch cut |
| `glitch-2.mp3` | 3.50 | 48000 | 2 | `c1fd5c1d66134ebf06265d80c8b2ccd2` | `transition_reveal` | Extended glitch burst |
| `glitch-3.mp3` | 3.10 | 48000 | 2 | `d8bb50944a0bb1e09b781a1876708f64` | `transition_reveal` | Subtle glitch texture |
| `impact-bass-1.mp3` | 2.12 | 44100 | 2 | `2ede2174d78ffd20cb4a2e526e5f1535` | `mythology_action` | Hero reveal / deep bass hit |
| `impact-bass-2.mp3` | 2.59 | 48000 | 2 | `db82ef8ce4c5f350ca9cd7dc50be1d08` | `mythology_action` | Short swell into bass hit |
| `pop.mp3` | 0.72 | 48000 | 2 | `f7573505e51e4db50ba516a03844ef55` | `transition_reveal` | Element appear pop |
| `riser.mp3` | 10.03 | 48000 | 2 | `70640c1caa0dc736ab2ea72fad017eda` | `transition_reveal` | Climax riser (peak-align at `climax - 10.03s`) |
| `sparkle.mp3` | 1.80 | 44100 | 2 | `2581ca6b0e0c006bb0b670f9a861503c` | `transition_reveal` | Magical / divine reveal shimmer |
| `whoosh-cinematic.mp3` | 5.54 | 48000 | 2 | `b88d7ac2c94867f9674961084298afbe` | `transition_reveal` | Sweeping transition swell (pre-roll before cut) |
| `whoosh.mp3` | 0.57 | 44100 | 2 | `e7e7597bde6612d2ac1a24d5b5590b18` | `transition_reveal` | Punchy swipe transition |

### 1B. Modern UI / Software SFX (`ui_modern_only` — 6 MP3s)

Segregated under `ui_modern_only` in `assets/manifest.yaml`; avoid selecting for historical or mythological scenes.

| File | Duration (s) | Sample Rate | Channels | MD5 | Notes |
| --- | ---: | ---: | ---: | --- | --- |
| `click.mp3` | 0.37 | 44100 | 2 | `7f90c47fcc5f15e0c0e94b3bfb6467f7` | Crisp UI tap |
| `error.mp3` | 1.62 | 44100 | 2 | `e77530478844f5163034f37ec0df559f` | Software/UI alert buzz |
| `key-press.mp3` | 0.43 | 48000 | 1 | `55e2b9bd93f20d3378dd5a78bb6782ec` | Single keystroke accent |
| `notification.mp3` | 2.46 | 44100 | 2 | `02dfd453e36c5478c1449413f0e97876` | Software notification chime |
| `ping.mp3` | 1.32 | 24000 | 2 | `7f9c4eebbd788db39983eb557cedd658` | Digital alert ping |
| `typing.mp3` | 1.54 | 44100 | 2 | `47534526463f9241ad1a9215465f345e` | Keyboard typing burst |

## 2. Repository Acoustic WAV Cues (17 WAVs)

Project-owned WAV assets (all 17 distinct MD5 hashes). `chain_rattle.wav`, `conch_blast.wav`, `foot_thud.wav`, and `metal_clang.wav` are peak-calibrated to `-1.5 dBFS`; `fire_crackle.wav` is calibrated to `-22.0 dBFS` mean RMS. `curtain_whoosh.wav` is marked deprecated/low-priority in `assets/manifest.yaml`.

| File | Duration (s) | Sample Rate | Channels | MD5 | Category / Status |
| --- | ---: | ---: | ---: | --- | --- |
| `chain_rattle.wav` | 1.90 | 48000 | 2 | `905121eddd314dc1ebd0bd5d0acac88b` | `mythology_action` (normalized `-1.5 dBFS` peak) |
| `conch_blast.wav` | 3.20 | 48000 | 2 | `4152f20c1b87c161ab4f22b3734877e1` | `mythology_action` (normalized `-1.5 dBFS` peak) |
| `cosmic_chime.wav` | 2.60 | 44100 | 2 | `d9a9ca8d03794fb72909df9a2bb59237` | `transition_reveal` |
| `crystal_shatter.wav` | 1.60 | 44100 | 2 | `68e3e4bff5e7b3f2d52eb70a765446a9` | `mythology_action` |
| `curtain_whoosh.wav` | 1.60 | 44100 | 2 | `17c13430fc86b65acd495eca4fa968fc` | `deprecated` (legacy theatre domain; low priority) |
| `energy_hum.wav` | 3.00 | 44100 | 2 | `f3d0c4fcbc8107e26ccfff53d63c9df3` | `atmosphere` |
| `fire_crackle.wav` | 2.50 | 48000 | 2 | `7fc918debfaefd16145433a971800eb9` | `atmosphere` (normalized `-22.0 dBFS` mean) |
| `foot_thud.wav` | 0.96 | 48000 | 2 | `abb0f29ad3e2d0cc7b06ff3d00e6704a` | `mythology_action` (normalized `-1.5 dBFS` peak) |
| `footstep_heavy.wav` | 1.10 | 44100 | 2 | `c64d2df944fde7deb6db85102b4f5cc3` | `mythology_action` |
| `laser_strike.wav` | 1.20 | 44100 | 2 | `e0919633dadae798d4825990b25504f9` | `mythology_action` |
| `magma_crack.wav` | 2.50 | 44100 | 2 | `fa9b8f0a04a42aee377b0e6d427df2f8` | `mythology_action` |
| `metal_clang.wav` | 1.58 | 48000 | 2 | `0db721bfde173ea0cea0de7cb2e522a7` | `mythology_action` (normalized `-1.5 dBFS` peak) |
| `sub_hit.wav` | 1.30 | 44100 | 2 | `f0bfd43cd044c339a6f227a2a3c328dd` | `mythology_action` |
| `sword_clash.wav` | 1.40 | 44100 | 2 | `7680dfca02e7192690a67ba927f7892f` | `mythology_action` |
| `tension_swell.wav` | 1.60 | 44100 | 2 | `db6f35aa17b5e25344d60e67c0be5130` | `transition_reveal` |
| `thunder_rumble.wav` | 3.50 | 44100 | 2 | `81ad9b0c19afcb4d65847354309505fc` | `atmosphere` |
| `whoosh_soft.wav` | 0.85 | 44100 | 2 | `2dcd643ebd0718da9394f4fa9914fb9a` | `transition_reveal` |
