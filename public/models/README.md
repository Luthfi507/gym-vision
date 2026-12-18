# 3D VRM & VRMA Model Assets (`public/models/`)

This directory holds optional 3D humanoid models (`.vrm`) and VRM Animation clips (`.vrma`) loaded on demand by `VrmExercisePlayer.tsx`.

> **Fallback behavior:** If the files below are not present in `public/models/`, the app will **not** fail to build or crash at runtime—it automatically falls back to the procedural 3D mannequin (`ProceduralDemoPlayer3D.tsx`) with a small notice.

## Expected Files (Phase 1 — Squat Prototype)

| File | Purpose | Referenced By |
| :--- | :--- | :--- |
| `character.vrm` | Humanoid 3D character rig | `exercises.ts` (`squat.demo3d.model`) |
| `squat.vrma` | Looping squat motion clip | `exercises.ts` (`squat.demo3d.clip`) |

## Asset Specifications

- **Model Format**: VRM 1.0 (recommended) or VRM 0.x (automatically rotated to `+Z` via `VRMUtils.rotateVRM0`).
- **Animation Format**: `.vrma` (VRM Animation glTF extension, loaded by `@pixiv/three-vrm-animation`).
- **Humanoid Rig**: Standard VRM Humanoid bone mapping (`hips`, `spine`, `chest`, `leftUpperLeg`, `leftLowerLeg`, `leftFoot`, `rightUpperLeg`, `rightLowerLeg`, `rightFoot`, `leftUpperArm`, `leftLowerArm`, `rightUpperArm`, `rightLowerArm`, etc.).
- **Scale & Origin**:
  - `1 Three.js unit = 1 meter`.
  - Recommended standing height: **1.60 m – 1.75 m**.
  - Feet resting on the floor at **`y = 0`**, centered at **`x = 0, z = 0`**.
- **Orientation**: Character facing **`+Z`** in rest T-pose / A-pose.
- **Muscle Highlighting Limitation**:
  - If your `.vrm` has separate meshes named after muscle groups (e.g., matching `quad`, `glute`, `thigh`, `leg`), `VrmExercisePlayer` applies a subtle emissive highlight directly to those meshes.
  - Most standard VRM avatars use a single unified body mesh; in that case, `VrmExercisePlayer` automatically displays subtle highlight markers along the mapped humanoid bone segments defined in `src/lib/animation/vrmConfig.ts`.

## Licensing Requirement

Before committing any `.vrm` or `.vrma` file to this public repository, verify its redistribution license and record the source, author, and license in [`ATTRIBUTION.md`](../../ATTRIBUTION.md). See [`docs/3d-assets.md`](../../docs/3d-assets.md) for the full recording-to-VRMA pipeline and licensing warnings.
