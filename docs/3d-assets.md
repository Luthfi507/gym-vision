# 3D Exercise Asset Pipeline (Video → MediaPipe → Blender → VRMA)

This document outlines the recommended workflow for producing real 3D exercise animation clips (`.vrma`) for **GymVision** without infringing third-party asset licenses.

## 1. Record a Reference Coach Video

- Film a trainer/athlete performing **2–3 clean, controlled repetitions** of the target exercise (e.g., Bodyweight Squat).
- Use a **stable tripod**, good even lighting, and contrasting fitted clothing so joint silhouettes are unmistakable.
- Frame the full body from head to feet with ~15% margin on all sides:
  - Side-dominant exercises (Squat, Push-Up, RDL, Plank): record from a **45° three-quarter** or **pure side** angle.
  - Bilateral symmetry exercises (Lateral Raise, Chest Fly, Pull-Up): record from the **front**.
- Shoot at **30 fps or 60 fps** (1080p MP4/MOV).

## 2. Extract 3D Pose Landmarks with MediaPipe

- Use **MediaPipe Pose Landmarker** (`poseWorldLandmarks`, 33 3D metric coordinates in meters) to extract per-frame 3D joint positions from the recorded video.
- You can reuse the existing MediaPipe loader and geometry utilities in this repository as a starting point:
  - [`src/lib/vision/poseLandmarker.ts`](../src/lib/vision/poseLandmarker.ts)
  - [`src/lib/vision/geometry.ts`](../src/lib/vision/geometry.ts) (`PoseSmoother` time-based EMA filter)
- Export the smoothed 3D landmarks per frame as JSON or BVH (using a lightweight retargeting script) ready for Blender import.

## 3. Clean, Smooth & Retarget in Blender

1. Install the official **VRM Add-on for Blender** (`VRM_Addon_for_Blender`).
2. Import your target humanoid avatar (`character.vrm`) into Blender and verify:
   - Scale is **1 unit = 1 meter** (~1.65 m tall), feet touch `Z = 0` (Blender Z-up → exports as Three.js Y-up).
   - Character faces forward (`-Y` in Blender → `+Z` in glTF/VRM).
3. Import or retarget the extracted 3D motion onto the VRM Humanoid armature.
4. Clean up the clip in Blender's **Graph Editor**:
   - Trim to **one clean repetition cycle** whose start and end poses match smoothly for seamless looping.
   - Apply curve smoothing to eliminate high-frequency MediaPipe depth jitter.
   - Lock foot contact on the floor (`y = 0`) during stance phases (e.g., heels planted during Squat) to prevent foot sliding.
   - Remove unwanted root drift so the character stays centered at the origin.

## 4. Export to `.vrma` and Verify in GymVision

1. In Blender, export the action via **File → Export → VRM Animation (.vrma)**.
2. Place `character.vrm` and `<exercise>.vrma` (e.g., `squat.vrma`) into [`public/models/`](../public/models/README.md).
3. Register the clip in [`src/data/exercises.ts`](../src/data/exercises.ts) under the exercise's `demo3d` field:
   ```ts
   demo3d: {
     model: '/models/character.vrm',
     clip: '/models/squat.vrma',
     loop: true,
     cameraPreset: 'side',
   }
   ```
4. Run `npm run dev`, open `/exercises/squat`, and verify playback, scrubbing, speed (`0.5x`–`1.5x`), camera presets, bone-angle arcs, and muscle highlighting.

## 5. Licensing & Redistribution Warnings (Read Before Committing!)

Because this repository is **public**, every `.vrm` and `.vrma` asset **must** have a verified, redistribution-compatible license documented in [`ATTRIBUTION.md`](../ATTRIBUTION.md) before committing:

- **Adobe Mixamo — DO NOT redistribute raw files**: Mixamo's license prohibits distributing raw Mixamo character meshes or animation files in a public repository. Do not commit `.fbx`/`.glb`/`.vrma` files downloaded from Mixamo.
- **Z-Anatomy (CC-BY-SA)**: Z-Anatomy is licensed under **Creative Commons Attribution-ShareAlike (CC-BY-SA)**. If used in the future, it requires full attribution and must live in a dedicated asset directory with its own CC-BY-SA license file separated from this project's MIT source code.
- **Original / Self-Recorded Clips**: Motion clips recorded by yourself/your team and exported to `.vrma` avoid third-party motion-capture redistribution restrictions.
