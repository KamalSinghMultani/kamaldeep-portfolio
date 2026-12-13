# Phoenix free flight

This is the first playable flight milestone on `experiment/portfolio-minigame`.
It uses the exact `island.glb` and `phoenix_bird.glb` supplied by the user, with
their original geometry, texture maps, and source animations preserved in the
asset files. Both creator credits are visible in the experience.

## Run

```powershell
python -m pip install -r requirements-dev.txt
python site/build.py
python -m http.server 8767 --bind 127.0.0.1 --directory dist/site
```

Open http://127.0.0.1:8767/flight.html and choose **Take flight** to play the animated world. **Reduced motion** keeps the pilot controls but holds the scenery and perch still and skips the camera transitions. The intro and tour follow your device setting until you choose to play.

For a guided preview, open [the island tour](http://127.0.0.1:8767/flight.html?tour). Use **← / →** to change stops and **Space** to pause or resume. With reduced motion enabled, the tour starts paused. **Free flight** takes you to the approach for the current stop. You can also start there directly with `flight.html?start=skills`, replacing `skills` with any section ID.

In free flight you start facing Moonrise Quay between the waterfalls by default. Hold **W** until you reach the circle, release to hover and press **Enter** to land. Select a gold diamond or use the left and right arrows to inspect the three objects at each landmark. Press **Escape** to see the whole scene again. The route button marks the way to the next unvisited stop. **Fly away** returns the bird to a stationary hover for free exploration. **Island chart** lets you choose any destination and shows a check mark beside places you have visited.

- **W / S**: forward/backward; **A / D**: sideways.
- **Left / Right arrows**: turn in place or while moving.
- **Space / C**, or **Up / Down arrows**: straight up/down.
- **Shift**: move faster; **X**: stop and cancel a trick.
- **Q / E**: roll left/right while continuing to steer.
- **L**: a vertical loop, available when its complete route has clearance.
  Start it while moving forward in a straight line. It follows its route for
  3.2 seconds; **C / Down** or **X** cancels it.
- **P / Escape**: pause; **R**: return to the starting position.
- **F**, or **Island view**: hold flight and inspect the island. Drag or use
  arrow keys to orbit; scroll to zoom. **Follow phoenix** returns to flight.
- Canvas dragging turns/climbs. The touch stick moves forward/back and turns;
  coarse-pointer devices also have
  climb/descent buttons, a held boost button, and roll/loop buttons.

The bird starts in a stationary hover. No key means no translation. Up/down
alone changes only world height, including immediately after forward movement.
Released axes stop immediately; held axes accelerate smoothly. Turning alone
changes facing without moving the bird. Pitch/bank never steer translation.
Only combined movement commands produce diagonal travel, with their combined
speed normalized. Rolls/loops are explicit optional maneuvers. The camera
tracks the pilot rather than the animated wing/body joints. The sky's distant
boundary limits outward movement; the visitor chooses the return direction.
Descending input immediately stops upward travel, even while visual pitch eases
through level. Obstacles can stop or slide the body, but never trigger an automatic
climb. A blocked descent stays blocked until the visitor turns or climbs clear.

## Model integration

- `phoenix-island.mjs` owns model loading, scene presentation, and inputs.
- `phoenix-flight-core.mjs` owns numerically tested, frame-rate-independent flight.
- `phoenix-input.mjs` maps independent keyboard/touch commands to movement axes.
- `phoenix-collision.mjs` spatially indexes the selected solid meshes and sweeps
  a body sphere continuously against real faces, edges, and vertices. Openings
  and undersides retain their actual geometry. Camera sweeps stop at the first
  obstruction and shorten the follow arm instead of lifting above a heightfield.
- `phoenix-camera.mjs` follows body translation immediately and damps its orbit
  and focus offsets. Tricks leave the horizon steady.
- `phoenix-model.mjs` shares the exact asset transforms with model/world checks.
  It removes the imported body's translational flap bob while retaining the
  supplied wing, tail, and joint animation.
- The authored island presentation/turntable animation is not played. The island
  remains stationary while the visitor controls the phoenix.
- The phoenix's supplied `Take 001` clip drives its real 89-joint skeleton.
  Flight position, yaw, pitch, and bank belong to an independent parent group.
- Resize, pause, hidden-tab, blur, and model-loading failures have explicit paths.
  The quick resume remains accessible without using the flight experience.

The exact bounds, axes, original texture properties, and animation findings are
in [ASSET-INSPECTION.md](ASSET-INSPECTION.md). Actual REA CLI commands, retained
evidence, and source-derived architecture findings are in
[REA-RESEARCH.md](REA-RESEARCH.md).

## Verification and limits

Run `python tools/check.py` after building. Flight checks compare frame rates and
cover input reversal, collisions, bounds, tricks, pause, and reset. Collision tests
cover arches, undersides, corners, narrow passages, and continuous face/edge/vertex
hits. Model tests advance the actual skeleton through descending/turning/rolling
poses and verify its body stays anchored. Whole-island checks use the actual GLB
triangles. Asset checks inspect the shipped rig/embedded resources; release checks
also serve the modules and assets via HTTP.

Collision uses a 1.2-unit sphere around the phoenix's body; wing tips and selected
decorative foliage remain approximate. It supports openings large enough for the
body, although the wings may visually overlap narrow openings. There is no deep
rock teleport recovery; normal movement uses continuous sweeps from a clear spawn.
This is an arcade flight controller to tune through hands-on feedback.

## Island trail

| Place | Résumé section | What to look for |
| --- | --- | --- |
| Moonrise Quay | About | Celestial compass, star atlas, phoenix plume |
| The Lantern Shipyard | Experience | Painted tiles, guild windows, tide winch |
| The Tide Forge | Projects | Twin beacons, hive core, register wheel |
| Sky Observatory | Education | Illuminated folio, celestial orrery, solar dial |
| The Windworks | Skills | Signal loom, wind engine, clockwork drive |
| Beacon Tower | Contact | Fresnel signal, linked rings, winged dispatch |

The authored trail follows the coast and climbs the ridge using a two-way circuit with a separate approach to each station. Flights skip intermediate landing pads. The course indicator gives the bearing and elevation to the next bend. The bird moves only on player input outside a requested landing, departure or trick. **X** or **Escape** cancels a landing approach. A scripted transition settles the supplied flight rig into a resting pose. The original model contains one flight animation.

`phoenix-journey.mjs` defines the pads and checks clearance. `phoenix-route.mjs` plots trail directions. `phoenix-waypoints.mjs` builds the physical stations and their collision surfaces. `phoenix-exhibits.mjs` connects objects to the résumé generated by `tools/build-quick.py`. The site, PDF, and exhibits share the portfolio’s existing résumé data.

The approaches, coast, yards and peaks modules build the animated landmarks using shared geometry helpers in `phoenix-craft.mjs`. The island loader clears local obstructions in memory, leaving the supplied files intact. The pilot collides with the stonework and simplified solid volumes around the buildings. The object picker uses the detailed meshes. At the forge, the beacons simulate replication, the hive shows a shared task update and the wheel shows registration. These animations run locally.

The original terrain survey is in [ISLAND-LANDINGS.md](ISLAND-LANDINGS.md). The source study for the flight controls is in [GAME-MOVEMENT-RESEARCH.md](GAME-MOVEMENT-RESEARCH.md).
