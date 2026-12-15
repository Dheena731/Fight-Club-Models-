# Journey field rendering

Run `npm run dev` from the project root and select Begin Journey or Continue. The field uses the same Journey save as the other adventure screens. The browser stores saves per origin, including the port.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk | Arrow keys or WASD | Hold a direction |
| Run | Hold Shift | Toggle Run |
| Talk, inspect, enter a door | E | Interact |
| Jump, climb or drop | Face the crossing and press Space | Face the crossing and use its action button |
| Turn and tilt the camera | Drag the field | Drag the field |
| Reset the angle | Double-click the field | Use a double tap where supported |
| Zoom | Wheel or zoom buttons | Zoom buttons |
| Map and journal | M and J | Map and Journal |

## Changing the world

The shared adventure reducer owns tile coordinates, collision, progression, encounter eligibility and save data. Edit the authored region records in `shared/rpg` to add or move an interaction. The renderer reads the same records that determine what the player can reach.

- `client/src/rpg/AdventureScene.jsx` mounts the field, pauses it during menus and falls back to the classic field if the WebGL 2 renderer fails.
- `client/src/rpg/lab/camera.js` supplies the Three.js orthographic view and inverse projection. `scene.js` converts trainer and companion transforms to sprite stacks and manages the atlas, shadows and animation loop inputs.
- `ground.js` samples the environment grid. `layout.js` places authored scenery on region entry and refreshes interactions when story flags or quest tracking change. Add model definitions in `landscape.js`, `props.js`, `landmarks.js` or `actors.js`.
- `travel.js` follows the reducer's route in tile coordinates. A crossing ends after both actors settle. Reduced motion uses the same landing and completion event.
- `client/vendor/sprite-stack-engine` contains the MIT-licensed Lab Wars renderer and art sampler. The local adaptation exposes ES modules, accepts Three.js camera matrices and releases the previous height texture on a region change. Keep the upstream license and version with the source.

Run `node --test client/src/rpg/lab/field.test.js` for the focused regressions and `npm run check` for the full tests, lint and production build.
