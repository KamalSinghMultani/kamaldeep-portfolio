# Game movement source study — 9 November 2026

This bounded study examines source-level control and camera techniques used by
Luanti and VoxelSrv's noa-engine fork. The source files were read without running
either game. Findings below inform the phoenix controller and its tests.

## Pinned sources

- Luanti commit `18cbd54dbbc0449b8329dd6fe32bdb387e63bb79`. Four files were
  downloaded into the existing task tooling cache. The movement code separates
  yaw-relative horizontal input and vertical input, with pitch-relative movement
  enabled through a separate setting. Ascend/descend commands explicitly supply
  vertical target speed. Acceleration increments account for elapsed time.
  [LocalPlayer source](https://github.com/luanti-org/luanti/blob/18cbd54dbbc0449b8329dd6fe32bdb387e63bb79/src/client/localplayer.cpp#L498-L683)
- Luanti subdivides accepted frame time into small intervals, bounded by player
  speed and a 0.01-second upper interval. Each interval applies controls and moves
  the player through collision resolution.
  [Client environment source](https://github.com/luanti-org/luanti/blob/18cbd54dbbc0449b8329dd6fe32bdb387e63bb79/src/client/clientenvironment.cpp#L95-L180)
- Luanti keeps the camera independently attached to the scene root. Grounded
  step smoothing has an explicit trigger. Third-person obstruction limits camera
  reach behind the player.
  [Camera construction](https://github.com/luanti-org/luanti/blob/18cbd54dbbc0449b8329dd6fe32bdb387e63bb79/src/client/camera.cpp#L43-L49),
  [step smoothing and obstruction](https://github.com/luanti-org/luanti/blob/18cbd54dbbc0449b8329dd6fe32bdb387e63bb79/src/client/camera.cpp#L289-L418)
- The archived VoxelSrv game at commit
  `6e1c07b9c66ee07f4317e8c2867fd1d8f1653484` depends on its own noa-engine
  fork. Its input handlers check game and UI state before accepting actions.
  [Game dependency](https://github.com/VoxelSrv/voxelsrv/blob/6e1c07b9c66ee07f4317e8c2867fd1d8f1653484/package.json),
  [game controls](https://github.com/VoxelSrv/voxelsrv/blob/6e1c07b9c66ee07f4317e8c2867fd1d8f1653484/src/lib/player/controls.ts)
- The examined engine fork is commit
  `06790c311dcf22205167b3a18c18373d455fc563`. Inputs update movement state at
  component order 20, followed by movement processing at order 30. Opposing
  direction keys cancel. The camera has separate desired and current zoom,
  follows a target entity, and sweeps a small collision volume behind it to limit
  actual zoom at obstructions.
  [Input processing](https://github.com/VoxelSrv/noa-engine/blob/06790c311dcf22205167b3a18c18373d455fc563/src/components/receivesInputs.js),
  [movement processing](https://github.com/VoxelSrv/noa-engine/blob/06790c311dcf22205167b3a18c18373d455fc563/src/components/movement.js),
  [camera](https://github.com/VoxelSrv/noa-engine/blob/06790c311dcf22205167b3a18c18373d455fc563/src/lib/camera.js)

## Actual REA run

The existing task-local `rea-agents@6.8.0` and portable Node 26.12.1 were reused.
Cache root is `C:/Users/kamal/.cache/codex-tools/phoenix-rea/`.

The following command completed with exit code 0, using the portable Node and
REA's `scripts/rea.mjs` entry point.

```text
analyze-javascript-application <cache>/game-movement-noa
  --source-path src/components/movement.js
  --source-path src/components/receivesInputs.js
  --source-path src/lib/camera.js
  --source-path src/components/smoothCamera.js
  --detail summary
  --evidence_output <cache>/game-movement-noa-evidence.json
  --format json
```

Standard output is retained as `game-movement-noa-summary.json`. The complete
evidence bundle is 2,320,783 bytes. REA parsed four selected JavaScript files,
read 14,664 text bytes, visited 1,647 AST nodes, and reported zero parse failures.
Its parent evidence ID is
`ev_6cb2097210b521bfa4767aa7eaaec2371b338d05fa7db65d18d7c5e6f2cdf017`.
The summary evidence ID is
`ev_804e7a478608bebc61ac3a36a3c22705b869fe91e139e5299b5d165bd22c75cd`.

Thirty inventoried files were outside the selected scope. Application and
semantic coverage remain partial, with 30 application unknowns and 723 semantic
unknowns. This static analysis establishes source observations and candidate
relationships. It does not demonstrate live game performance.

A separate `import-reference-source` attempt on the downloaded Luanti C++ files
returned `capability_unavailable` because safe no-follow source imports are
unsupported on this Windows host. Its error is retained at
`game-movement-luanti/rea-source-summary.json`. Luanti findings above come from
reading the pinned original source. No unsupported C++ semantic-analysis claim
is made.

## Findings for the current phoenix implementation

1. Preserve separate local forward/strafe and world-up translation. Visual body
   pitch and bank should continue to affect appearance independently. The user's
   exact neutral hover and immediate release rules remain explicit project
   requirements.
2. Add low-refresh-rate distance checks. Both renderer and controller currently
   clamp each frame to 0.05 seconds. At 15 frames per second, only 75% of real
   elapsed time is simulated. This can feel like slow input even when collision
   resolution is correct. A bounded accepted elapsed interval subdivided into
   existing collision steps can address that case. Pause/hidden-tab clocks still
   need to reset before resuming.
3. Separate body collision and camera-arm obstruction. The existing clipped
   chase arm follows the same structural technique seen in the game sources.
   Keep the independent camera and body anchor when adding landing transitions.
4. Test tangential motion at oblique walls. The current `applyMotion` rejects an
   entire slide when collision introduces a component on an inactive local axis.
   That strict rule preserves vertical-only intent, but can also freeze a
   forward command against an angled wall. Any change needs both a pure vertical
   invariant test and an explicit wall-tangent regression.
5. Enter resume reading through an explicit interaction state, clear held input,
   and gate gameplay commands while the section is open. Restore neutral hover
   before accepting new input when the visitor chooses Fly away.

These are adaptation decisions for this project. Game source was studied for
architecture and control behavior. Code, game assets, or complete controllers
were not imported into the application.
