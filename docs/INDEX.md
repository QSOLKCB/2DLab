# What the QSOL-IMC software index contributes

The [Software Observatory](https://qsol-imc.com/research/software/) tracks selected software records. The [project directory](https://qsol-imc.com/#constellation-index) and its [backing list](https://github.com/QSOLKCB/QSOL-IMC/blob/993d6421e9eb15526e10f291c42b97e54225a803/app.js) also point to the game collections. The [13 December 2026 software census](https://github.com/QSOLKCB/QSOL-IMC/blob/993d6421e9eb15526e10f291c42b97e54225a803/research/evidence/SOFTWARE-002/census.json) contains 159 repositories. That snapshot helped locate the other candidates. The links below pin the revisions inspected for this lab on 26 December 2026.

## Runtime reuse

[VANILLAJS](https://github.com/QSOLKCB/VANILLAJS/tree/b0aac97725e16e6797a2ff85a87ab716f3684cbd) supplies three modules. Their bytes are unchanged under the new filenames. See [NOTICE](../NOTICE) and [LICENSE](../LICENSE).

| Local path | Upstream path | SHA-256 |
| --- | --- | --- |
| [vendor/time.mjs](../vendor/time.mjs) | [modules/time/index.js](https://github.com/QSOLKCB/VANILLAJS/blob/b0aac97725e16e6797a2ff85a87ab716f3684cbd/modules/time/index.js) | `de94c0bc04e6a269504c5742455ce114f824c2c0d9d59a2fd94555df5d9bb4a2` |
| [vendor/motion2d.mjs](../vendor/motion2d.mjs) | [modules/motion2d/index.js](https://github.com/QSOLKCB/VANILLAJS/blob/b0aac97725e16e6797a2ff85a87ab716f3684cbd/modules/motion2d/index.js) | `fb50d25a6c502e294a10c5daf9b227988d4465363c38cb428415383653e7e789` |
| [vendor/sprite2d.mjs](../vendor/sprite2d.mjs) | [modules/sprite2d/index.js](https://github.com/QSOLKCB/VANILLAJS/blob/b0aac97725e16e6797a2ff85a87ab716f3684cbd/modules/sprite2d/index.js) | `c9876733224f9bcda13e086d20e5cdcc8e2616df109f07587c37eabb2f4c12e9` |

The clock runs at 60 Hz with a maximum of six ticks per frame. Pause discards accumulated time. The shooter feeds integer axes and speed into the shmup profile. One game unit is 256 subunits and spans two pixels here. Screen Y is inverted at the boundary. The platformer owns its one-way roof crossings, coyote time and buffered jump rules.

The [Sprite Workshop](WORKSHOP.md) uses sprite2d for seeded generation, project validation, frame and palette operations, serialisation and atlas construction. The [browser exchange test](../tests/exchange.py) runs both editors against the seven Sprite Foundry examples. It also checks that the indexed copy of a 16-direction [Turntable](TURNTABLE.md) bake survives a Sprite Foundry round trip.

The [Terrain Workshop](TERRAIN.md) uses [Level-Edit](https://github.com/QSOLKCB/Level-Edit/tree/846be8f420d2a3b78f202224595b42fc796b49ee). These SHA-256 values refer to the original source files at that revision.

| Local path | Original source and changes | Upstream SHA-256 |
| --- | --- | --- |
| [vendor/level.mjs](../vendor/level.mjs) | [src/engine.js](https://github.com/QSOLKCB/Level-Edit/blob/846be8f420d2a3b78f202224595b42fc796b49ee/src/engine.js) with an ES module export and optional edge check for terrain movement | `8dff8ec051a0ea4a677ea78a8d7e0aca235a53d0be923f4433da391c4e21b153` |
| [vendor/cinder.mjs](../vendor/cinder.mjs) | [examples/cinder.plan.json](https://github.com/QSOLKCB/Level-Edit/blob/846be8f420d2a3b78f202224595b42fc796b49ee/examples/cinder.plan.json) wrapped in an ES module for offline use | `05fc2e389716e23102aef492b10a39e4b4c85d376e9e405874dbc583baf48856` |

## Genre references

These are design references and possible consumers. Their game source, maps, audio and art are outside the runtime.

| Source inspected | Useful precedent | Try in 2D Lab |
| --- | --- | --- |
| [GAMES](https://github.com/QSOLKCB/GAMES/tree/9641c3b98f2d105f84f3ebb122ea8e978e780e74) · Pixel Warfront and Sovereign Lattice | Deterministic command and turn-based play | Issue a group order, then play the same projection one move at a time. |
| [CorpoWars](https://github.com/QSOLKCB/CorpoWars/tree/9dcf4c3aa72cf6ce10115b9f3a356fd703a6f015) | Procedural isometric squad presentation | Check tile picking under a scout and compare foot positions with draw order. |
| [4XGAMES](https://github.com/QSOLKCB/4XGAMES/tree/214827c22daa06b223386990ddd6885d9c22c342) | Turn-based strategic choices | Start with a small, readable turn preview before expanding the rules. |
| [Games2](https://github.com/QSOLKCB/Games2/tree/687148de96d08c7544012787eae339afc663059d) · Spiral Spring and Relic Road | Platform routes and brawler encounters | Tune forgiveness at a ledge and strike depth in a crowd. |
| [LOWBLOWLEGENDS](https://github.com/QSOLKCB/LOWBLOWLEGENDS/tree/19e58c10097f133df24884a382af97042bd84f8b) | Fixed-tick combat and visible hitboxes | Inspect an active window and compare blocked and unblocked contact. |
| [ARCADE](https://github.com/QSOLKCB/ARCADE/tree/f29b780734a50171d55ae2f770930db8a487b31c) · Kestrel Strike | Integer shooter movement and compact arcade challenges | Shrink the cockpit hit area and watch the effect on dodging. |

## Four recent labs

| Lab | What carries over | What stays separate |
| --- | --- | --- |
| [GameTricks](https://github.com/QSOLKCB/GameTricks/tree/7b27b5e6ea06338124058f085acff00722792cf2) | Change one variable, share settings, inspect visual effects. | Measurements concern each scene’s own state. No GPU speed claim. |
| [Level-Edit](https://github.com/QSOLKCB/Level-Edit/tree/846be8f420d2a3b78f202224595b42fc796b49ee) | Compile plans, preserve room labels and check routes through relays and gates. | The workshop handles individual maps. Campaigns, inventories and combat remain in Level-Edit. |
| [PhaseOne](https://github.com/QSOLKCB/PhaseOne/tree/086cd79fdd8edb4e53c0e4ebda68ce5695a30b4d) | A game model that can run without a display and a browser that draws it. | 2D Lab runs JavaScript directly. No native build or WASM dependency. |
| [WEAPON-MODEL-FOUNDRY](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/tree/4b53549ec576ed1c095efe66a33c7982f807aa0e) | Inspect silhouettes, keep portable assets and export selected views. | The sprite sheet uses original poses. There is no GLB importer or model conversion here. |

## Workshop integration

[Ember Harbour](GRAPHICS.md) reads a snapshot of the sprite loop and a coastal profile of the current terrain. The sampler preserves sprite frame durations and keeps both original projects untouched. The harbour renderer, pixel scenery, tile atlas and vector buoy are local to 2D Lab.
