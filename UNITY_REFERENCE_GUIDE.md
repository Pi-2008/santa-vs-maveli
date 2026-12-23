# SANTA vs MAVELI — Definitive Unity 6 Reference Guide (Phase 2)

This document captures the approved browser implementation so it can be recreated accurately in **Unity 6 (C#)** during Phase 3.

## 1. Architecture Mapping (Browser TS → Unity 6 C#)
| Browser File | Responsibility | Unity 6 Equivalent |
| :--- | :--- | :--- |
| `src/config/gameConfig.json` | Tunable gameplay, arena, AI & team data | `TextAsset` JSON or `ScriptableObject` |
| `src/game/types.ts` | Shared state & `PlayerInput` contract | C# `struct`/`class` data models |
| `src/game/core/arenaLayout.ts` | Bounds, obstacle collisions & LOS math | Pure C# helper / Physics colliders |
| `src/game/core/simulation.ts` | Authoritative match rules & fixed-step tick | Server/Host `MatchSimulation.cs` (`FixedUpdate`) |
| `src/game/ai/botController.ts` | Rule-based scripted AI emitting `PlayerInput` | `BotController.cs` |
| `src/game/input/inputController.ts` | Keyboard & touch camera-relative input | Unity Input System (`PlayerInputReader.cs`) |
| `src/game/audio/soundEngine.ts` | Event-driven sound triggers | `AudioManager.cs` + `AudioClip` assets |
| `src/game/rendering/characterRig.ts` | Shared humanoid skeleton + 6 animations | Animator Controller + shared Avatar |
| `src/game/rendering/arenaBuilder.ts` | Modular HQ, lockers, trees & props | Prefabs placed at exact coordinates |

## 2. Exportable Reusable 3D Assets (GLB)
Use the built-in **Unity Prep Kit** button on the Main Menu to preview all models and animations and download binary `.glb` files directly:
- `santa_character.glb` — Shared humanoid rig with Santa outfit
- `maveli_character.glb` — Identical humanoid rig adapted for King Maveli
- `christmas_gift_item.glb` — Collectible gift box with ribbon/bow
- `stuffed_banana_item.glb` — Collectible stuffed banana with ribbon tie
- `santa_hq.glb` / `maveli_hq.glb` — Team headquarters buildings
- `locker_santa.glb` / `locker_maveli.glb` — Team treasure lockers with shelves
- `christmas_pine_tree.glb` / `kerala_banana_tree.glb` — Reusable foliage prefabs
- `santa_vs_maveli_arena.glb` — Full low-poly reference arena

## 3. Importing GLB Files into Unity 6
1. Open Unity 6 → **Window → Package Manager**.
2. Click **+** → **Add package by name…** → enter `com.unity.cloud.gltfast` (free official Unity package).
3. Drag exported `.glb` files into `Assets/Models/`.
4. All coordinates, colors, roughness, and metallic PBR values import cleanly.

## 4. Phase 3 Online Multiplayer Design Readiness
Because `PlayerInput` is completely separated from rendering, UI, and input devices:
- Exactly one Santa and one Maveli share the same deterministic `stepMatch()` loop.
- Every frame sends a compact `PlayerInput` packet (move X/Z, aim X/Z, 3 boolean action presses).
- Host/server runs authoritative collision, hit detection, instant item return to locker, scoring, and respawn.
- All clients render the synchronized `MatchState` snapshot.

## 5. Free / Open-Source Resources for Phase 3
- **Blender** (blender.org) — Verify & customize the downloaded CGTrader `Santa Claus Rigged – P3POLYGON` model into both Santa and Maveli.
- **Unity glTFast** — Official free GLB/GLTF importer for Unity 6.
- **Unity Netcode for GameObjects** + **Unity Relay & Lobby** — Free-tier private room codes and online synchronization.
- **Audacity** / **sfxr** — Polish or replace procedural sound effects with custom `.wav` clips.
