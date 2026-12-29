# 2DL-010 · Base Command

[Play Frostline](https://qsolkcb.github.io/2DLab/#base) · [2D Lab](../README.md) · [SDK v1](SDK.md)

Aurora starts on the west bank in cyan. Ember starts in red on the east. Each has a 200 HP headquarters, 260 ore, two harvesters and a scout. Destroy the other headquarters in five minutes. If both survive, the match ends in a ceasefire. If both fall in the same tick, the result is mutual destruction.

## First sortie

1. Choose **Factory** and place it on green snow below the central road. The first valid build, training job or unit order starts the clock.
2. Place a **Reactor** on the other side of the HQ. Once it comes online, place a **Refinery** near your northern gold crystals. Leave the harvesters room to turn. An occupied site costs nothing.
3. Open **Train**. Queue a **Breaker** as soon as you have 80 ore, then a second. Use **Attack HQ** to send both tanks and the starting scout. A **Relay** raises the supply ceiling for reinforcements.
4. Try the same opening against **Rush**. Use **Fall back** to defend the HQ. A turret within range of the bridge can cover the route while you rebuild.

Use **Watch AI duel** to hand Aurora to the other doctrine at any point. **Take command** pauses the same match. Resume with Play. Changing **Enemy AI** or choosing **New match** starts over. Switching labs pauses and retains the match in the open tab. Reloading discards it.

## Orders

| Action | Result |
| --- | --- |
| Tap a unit, Shift-tap more or drag a box | Select friendly units. Tap a structure to inspect it. |
| Tap ground with combat units selected | Move to that tile or form up nearby. Movement orders can withdraw under fire. |
| Tap an enemy with combat units selected | Advance, engage enemies en route and prioritise that target in range. |
| Select a harvester and tap gold | Change its assigned seam. Loaded workers deliver first. |
| Army or A | Select all combat units. Attack HQ and Fall back always order the whole army. |
| Arrows and Enter | Position the map cursor and act on the highlighted tile. |
| Escape | Clear the selection or cancel the placement preview. |
| P and period | Pause or resume, and advance a single quarter-second tick. Orders work while paused. |

## Manage the base

Power and supply show commitments against capacity. Buying a job spends ore immediately. Construction sites reserve power. Queued units already count towards supply. A red number means the base has lost capacity. Power loss suspends consumers that no longer fit, giving priority in construction order. Existing unit commitments survive a supply loss. Add another relay to cover the deficit before training more units.

| Building | Ore | Seconds | Power | Function |
| --- | ---: | ---: | ---: | --- |
| HQ | Starting | — | +4 | Trains harvesters, takes ore, adds 8 supply and defends itself |
| Reactor | 60 | 4 | +8 | Powers more buildings |
| Factory | 100 | 6 | −3 | Trains scouts, Breakers and Mantis walkers |
| Refinery | 80 | 5 | −2 | Takes deliveries and adds 8 ore per load |
| Relay | 55 | 4 | −1 | Adds 6 supply and expands construction range |
| Tech lab | 100 | 6 | −2 | Researches upgrades, requires a powered factory to build |
| Turret | 85 | 5 | −2 | Defends a 4½-tile radius, requires a powered factory to build |

Build on empty snow within range of the HQ or a powered relay. Leave a tile between structures, including diagonally. Foundations cannot split the navigable area. Each producer runs a queue of up to four jobs. The shortest available queue takes the next job. Move units away from blocked doors to release a finished unit.

Use the work queue to cancel a site or job for a full refund. Select a finished building with an empty queue to sell it for half its cost, rounded down. Losing a building in combat also loses its pending jobs and releases their reservations. There is no combat refund.

## Research paths

Harvesters spend three seconds extracting a load of 18 ore from a replenishing seam. They seek a reachable HQ or powered refinery and only credit the load on delivery.

- **Industry** · Build a refinery. Research **Deep drills** for 75 ore in 7 seconds. New loads carry 26 ore, worth 34 at a refinery. **Assembly** costs 100 ore and takes 9 seconds. It doubles factory progress, including work already underway.
- **Weapons** · Research **Targeting** for 80 ore in 7 seconds. Combat units gain one damage per volley. **Siege rigs** costs 110 ore and takes 10 seconds. It unlocks Mantis production. Its five-tile range lets it fire from outside turret range.

Each branch needs a powered tech lab. You can complete both. A queued prerequisite only unlocks the next project once finished. Completed research stays with the team even if the lab falls.

## Economy forecast

**Compare 30 s** pauses the match. Each column simulates from the same ore, buildings, queues, units and enemy orders for up to 120 ticks. A match can finish sooner. Manual places no new orders. Industry and Rush each control Aurora against the selected Ember commander. “First ore @ tick” gives the ore spent at the first purchase tick and that absolute tick. Power and supply show demand over capacity. Army counts fighting units. HQ lists remaining health.

Try comparing at tick zero against Industry. Manual leaves 404 ore, Industry 36 and Rush 69. Spending can buy production capacity or more troops. Check the other rows before choosing. **Run Industry** and **Run Rush** resume from the live position and stay in control beyond the forecast horizon. **Take command** pauses for manual orders. Changing orders or advancing invalidates the comparison.

## Inside the simulation

The whole battlefield is visible to both commanders. Select an enemy building to inspect its current job. Compare the opponent’s ore, structures, forces and research with the event feed. For a fog-of-war experiment, open [Field Command](FIELD.md).

Both doctrines evaluate the battlefield once a second. They replace lost workers and infrastructure, defend against nearby threats and send attack waves. Rush favours scouts. Industry invests in faster returns, research and heavier units. The AI searches for legal empty sites near preferred locations and places orders through the same purchase, movement and production rules as the player. It receives no periodic ore or free reinforcements.

- [Rules](../src/base-rules.mjs) use the [public SDK](../sdk/v1/index.mjs) to validate Frostline. The [Field Command graph](../src/field-paths.mjs) uses SDK terrain connections and accounts for new and destroyed structures.
- [Simulation](../src/base-sim.mjs) handles construction, queues, simultaneous damage, movement and deliveries. The [controller](../src/base-command.mjs) uses the SDK fixed clock at four ticks per second.
- [Artwork](../src/base-art.mjs) uses SDK projection and picking, bakes eight directions per vehicle with the Turntable and draws the faction colours at the atlas pivot. Buildings, ice and machinery use local pixel primitives.

## Repeat the checks

```sh
bun test tests/base.test.mjs
bun tests/base_soak.mjs
uv run --offline --no-project python tools/standalone.py
```

The tests include legal wins against both opponents, simultaneous HQ loss, power cuts, stalled deployments, clock cadence and 1,000 foundation and refund cycles. The optional longer run starts from seed 1776, mixes purchases, cancellations and troop orders for 6–28 seconds, then enables the second AI. It checks ore, power, supply, occupancy and the time limit every tick for 1,000 matches. These varied openings exercise the simulation. Their outcomes do not measure the relative strength of the doctrines.

The [browser suite](../tests/browser.py) also exercises desktop, touch and portable play. For local use, open `build/2DLab.html` and choose **Base Command**.
