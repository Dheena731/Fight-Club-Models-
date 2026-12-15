# Cogimon

Choose a creature companion, follow a fading lantern signal across the valley, and challenge a friend to a turn-based duel. Cogimon is a browser RPG with **three story chapters, seven outdoor regions, and ten interiors**. You can play the adventure and duel friends without an AI provider key.

![A trainer and Emberquill exploring the stalls and fountain on Market Street in Frontier Crossing](docs/screenshots/market.png)

[Run locally](#run-locally) · [First quest](#your-first-quest) · [Controls](#controls) · [Trainer duels](#trainer-duels) · [Save data](#save-data) · [Development](#development)

## Run locally

Use **Node.js 24 or newer**, npm, and a browser with WebGL 2 for the full field renderer.

```sh
git clone https://github.com/Dheena731/Fight-Club-Models-.git
cd Fight-Club-Models-
npm ci
npm --prefix client ci
npm run dev
```

Open the **Local** URL printed by Vite, usually [localhost:5173](http://localhost:5173). The same command starts the Express server on [localhost:8787](http://localhost:8787/api/health). No `.env` file is required for Journey, Practice, Rival Circuit, or Trainer duels.

If the client port is busy, Vite may choose another one. If the API port is busy, set `API_PORT` in the shell before starting both processes so the Vite proxy and Express agree. For example, in PowerShell run `$env:API_PORT = '8788'` followed by `npm run dev`.

## Your first quest

1. Select **Begin Journey** and choose a trainer name. Pick **Emberquill** for defense, **Kitewhisk** for speed, or **Duplet** for recall.
2. From Market Street, head west to the old lantern in Frontier Crossing. Face **Mara the Keeper** and interact to begin **The Lantern Signal**.
3. Open **Journal → Story** and select **Track next step**. The objective follows the quest as you finish each step. Open **Map** to see the route and any locked crossings.
4. Explore at your own pace. Repairing the mill reopens the ferry, and returning Sela’s lens unlocks the Beacon Lift.

| Field menu | Valley routes |
| --- | --- |
| ![Field menu with the pack, team, journal, Locker, save, and battle options](docs/screenshots/menu.png) | ![Field map showing the seven regions and connections between them](docs/screenshots/map.png) |

After the lantern quest, continue with **The River Remembers** and **The Night of Returning Stars**. The Journal also holds personal quests under **Neighbors** and five regional projects under **Valley Almanac**. Collect six stamps to light the festival lantern. Equip earned cosmetics, titles, and badges in the **Locker**.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk | Arrow keys or **WASD** | Hold a direction or slide across the D-pad |
| Run | Hold **Shift** | Toggle **Run** |
| Talk, inspect, collect, or enter | **E** | Tap the action beside Run |
| Jump, climb, or drop | Face a marked crossing and press **Space** | Tap the crossing action when it appears |
| Turn or tilt the camera | Drag the field | Drag the field |
| Reset the view angle | Double-click | Double-tap |
| Zoom | Mouse wheel or **Menu → Zoom** | **Menu → Zoom** |
| Map, Journal, Team, Pack, Locker | **M**, **J**, **T**, **I**, **L** | Use the shortcuts or open **Menu** |
| Open or close the field menu | **Esc** | **Menu** or **Back** |

On a browser-standard gamepad, move or navigate with the left stick or D-pad. Use **A** to confirm or interact, **B** to go back, **X** to run, **Y** to traverse, and **Start** to open the field menu. Button labels follow the Xbox layout.

The field menu also controls sound, which starts muted. The game respects the browser’s reduced-motion preference.

## Battles

**Journey** encounters use your traveling team. **Practice** offers repeatable fights, and **Rival Circuit** challenges you to beat three local rivals. Both keep your Journey progress separate. The Circuit keeps its own best record.

### Trainer duels

1. Open **Trainer duels** from the title screen or field menu. Choose a trainer name and companion, then open an invite room.
2. Share the invite code or link with one friend. Your friend can enter the code and choose **Join friend**.
3. Both players secretly lock a move. The server resolves the two moves together. Both players must agree to a rematch.

Every duel companion starts with **40 HP and 3 energy**. Journey levels and equipment give no advantage. Strike builds energy, Ward blocks damage, and Overcharge spends energy for a stronger hit.

**Both players must reach the same server.** For a local test, open a second browser profile on the host computer. A localhost invite only works on that computer. For remote play, use a reachable deployment with the client origin allowed by the server. Rooms live in one server process and disappear when it restarts. See [duel rules, reconnection, and hosting](docs/ai-frontier/PVP.md).

### Optional live model arena

Open **Menu → Visit Live Arena** to run Roast, Prompt-Injection, or Impersonation matches between AI models. This mode uses your own provider credentials and can incur charges. Creature stats are fictional and do not measure model performance.

Keys stay in browser memory while connected and pass through the Express proxy to the selected providers. Use a server you trust. Never commit a key or share it in screenshots. Disconnecting stops subsequent calls, but providers may still charge for requests already in flight. See [credential handling and cost limits](docs/ai-frontier/AI_AND_SECURITY.md) and [model compatibility](docs/ai-frontier/MODEL_COMPATIBILITY.md).

### Lab Wars 1v1

Open [Lab Wars](http://localhost:5173/world.html) at `/world.html` on the same Vite server. Create a room and share its code with a friend. Each player picks a model and secretly chooses a tactic each round. Savage beats Clever, Clever beats Counter, and Counter beats Savage.

This mode can incur provider charges. The server keeps each player's model credentials in memory for the room. The server operator can set `JUDGE_API_KEY` or `ANTHROPIC_API_KEY` for the referee. If the referee is unavailable, the models get equal scores and tactics can still decide the round. Restarting the server clears all rooms.

## Save data

Journey autosaves in the current browser profile. **The hostname and port are part of the save location.** If Continue disappears after a restart, check that you opened the same address and profile before starting over.

- **Back up** through **Menu → Save Data** or **Field Guide → Save Data** on the title screen. Keep the downloaded `cogimon-journey.json` before moving devices, changing ports, or clearing browser data.
- **Restore** from **Field Guide → Save Data**. Close other Cogimon tabs, preview the file, and confirm replacement. A better existing Circuit record is preserved.
- Backups include Journey progress, the pinned quest, Locker loadout, and Circuit record. They exclude provider keys, conversations, and browser settings. A manual map destination replaces a quest pin and lasts for the current session.

See [quest tracking](docs/ai-frontier/QUEST_TRACKING.md) and [save compatibility and recovery](docs/ai-frontier/SAVE_DATA_PLAN.md).

## Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the game client and API together |
| `npm test` | Run the Node test suite |
| `npm run lint` | Check client code with ESLint |
| `npm run build` | Build the Vite client into `client/dist` |
| `npm run check` | Run tests, lint, and production build |
| `npm run audit` | Audit the root and client dependencies |

### Project layout

- [`client/src/rpg/`](client/src/rpg/) contains the React game screens, controls, dialogue, maps, and battle presentation.
- [`client/src/rpg/lab/`](client/src/rpg/lab/) combines a Three.js orthographic camera and actor transforms with the Lab Wars sprite-stack renderer. PixiJS provides the classic field fallback. See [field rendering](docs/ai-frontier/LAB_WORLD.md) and the [sprite-stack engine’s MIT license](client/vendor/sprite-stack-engine/LICENSE).
- [`shared/rpg/`](shared/rpg/) owns authored regions, movement rules, quests, combat, and save validation.
- [`server/`](server/) hosts the Express API, invite rooms, provider adapters, and streamed model matches.

<details>
<summary>Local API reference</summary>

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Server liveness |
| `GET /api/battle/meta` | Model roster, modes, and providers |
| `POST /api/model/health-check` | Check the selected provider and model |
| `POST /api/battle` | Return a completed model match |
| `POST /api/battle/stream` | Stream match events over server-sent events |
| `/api/pvp` | [Invite room and turn endpoints](docs/ai-frontier/PVP.md#integration-contract) |
| `/api/room` | Lab Wars match codes, model selection, tactics, and live updates |

The model routes can make billable calls. Use the health endpoint to check that the server is running without contacting a model provider.

</details>

### Further reading

[Story and choices](docs/ai-frontier/STORY_ARC.md) · [Valley Almanac](docs/ai-frontier/VALLEY_ALMANAC.md) · [Design notes](DESIGN.md) · [Roadmap](docs/ai-frontier/ROADMAP.md) · [Development log](docs/ai-frontier/WORK_LOG.md)
