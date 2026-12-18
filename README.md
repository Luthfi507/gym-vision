# GymVision — AI Gym Form Monitoring & Muscle Education

**GymVision** is a cross-platform **Web (PWA)** and **Mobile (Android/iOS via Capacitor)** application built with **Next.js** and **MediaPipe Pose Landmarker** (`@mediapipe/tasks-vision`). All pose inference runs **100% on-device** (WebGL/WASM) to monitor workout form in real time or from uploaded videos, paired with muscle-specific anatomy education and 2D procedural ideal-form animations.

## Key Features

- **Interactive 3D & 2D Muscle Anatomy Map**: Rotate and zoom a 360° primitive-geometry Three.js humanoid mannequin (with a 2D SVG toggle) covering **6 primary muscle groups** (Chest, Back, Shoulders, Arms, Legs, Core) with detailed anatomy breakdowns, biomechanical functions, sub-muscle roles, and injury prevention tips.
- **18 Guided Gym Exercises**: 3 exercises per muscle group with step-by-step execution cues, breathing guidance, target joint angles, and common mistakes with fixes.
- **3D & 2D Exercise Demo Player**:
  - **Squat (Phase 1 VRM Prototype)**: Supports a real **VRM humanoid model + `.vrma` motion clip** (`@pixiv/three-vrm` & `@pixiv/three-vrm-animation`, lazy-loaded only when opened) when `public/models/character.vrm` and `public/models/squat.vrma` are provided, with automatic fallback to the procedural 3D mannequin if assets are not yet present. See [`public/models/README.md`](./public/models/README.md) and [`docs/3d-assets.md`](./docs/3d-assets.md).
  - **All other 17 exercises**: Rendered with a lightweight procedural 3D primitive mannequin (capsules/spheres/boxes + basic gym props) with 360° camera orbit & presets (`3D`, `Side`, `Front`), Play/Pause, timeline scrubber, speed control (`0.5x`, `1.0x`, `1.5x`), active-muscle highlight, and a 2D angle-arc view toggle.
- **AI Form Monitoring (Live Camera & Video Upload)**:
  - 33-landmark MediaPipe pose detection with Exponential Moving Average (EMA) smoothing.
  - Automated rep counting (state machine with hysteresis) and isometric hold timer (Forearm Plank).
  - Real-time Form Score (0–100), color-coded skeleton overlay (Green/Yellow/Red per joint), optional Ghost Overlay of ideal form, and debounced Web Speech API audio coaching.
- **Local Workout History (with JSON Export & Import)**: Save up to 100 completed sessions locally (`localStorage`) with strict schema validation, quota error reporting, and JSON export/import backup.
- **PWA & Caching**: Includes a versioned Service Worker (`public/sw.js`) that precaches the app shell/manifest/icons, caches `/mediapipe/**` assets (~16.5 MB WASM + pose model) on first request (cache-first), and uses network-first with cache fallback for pages. First-time web users need an internet connection to download the MediaPipe model before offline monitoring works; Capacitor native builds bundle all assets directly inside the app.

## Tech Stack

- **Framework**: Next.js 15 (App Router, Static Export `output: 'export'`) + React 19 + TypeScript
- **3D Graphics**: Three.js + React Three Fiber (`@react-three/fiber`) + `@react-three/drei` + `@pixiv/three-vrm` / `@pixiv/three-vrm-animation` (lazy-loaded on demand)
- **Styling**: Tailwind CSS v4 + Lucide Icons
- **Vision**: `@mediapipe/tasks-vision` (Pose Landmarker, served from local static assets under `public/mediapipe/` — ~16.5 MB total, cached on-demand by the Service Worker on web and bundled directly in Capacitor builds)
- **Mobile Packaging**: Capacitor 7 (`@capacitor/core`, `@capacitor/camera`)
- **Testing**: Vitest

## Getting Started

### Prerequisites

- Node.js 20+ (LTS) and `npm`

### Run Locally (Web)

```bash
# Install dependencies
npm install

# Start development server (localhost)
npm run dev

# Start HTTPS development server (required for camera access over LAN IP, e.g. from a phone)
npm run dev:https
```

Open `http://localhost:3000` in your browser, or `https://<your-lan-ip>:3000` when testing from another device on the same network (browsers require HTTPS to access the camera on non-localhost addresses).

### Verification & Build

```bash
# Type-check with TypeScript
npm run typecheck

# Run unit tests (geometry, biomechanical evaluator, procedural animator)
npm run test

# Build static production bundle (outputs to ./out)
npm run build
```

### Build for Mobile (Android / iOS via Capacitor)

Native platform folders (`android/` and `ios/`) are excluded in `.gitignore` so each developer can generate and customize them locally.

**Android (Android Studio, Android SDK, & JDK 17+ required):**

```bash
# Install the matching Capacitor Android package (v7)
npm install @capacitor/android@^7.0.0

# Build web assets & generate the native Android project
npm run build
npx cap add android
npx cap sync android

# Run directly on a connected device/emulator, or open in Android Studio
npx cap run android
# or:
npx cap open android
```

To build a debug APK directly from the CLI after `npx cap sync android`:

```bash
cd android && ./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

> **Note:** Ensure `android/app/src/main/AndroidManifest.xml` includes `<uses-permission android:name="android.permission.CAMERA" />` so live camera monitoring works inside the Android WebView.

**iOS (macOS, Xcode, & CocoaPods required):**

```bash
# Install the matching Capacitor iOS package (v7)
npm install @capacitor/ios@^7.0.0

# Build web assets & generate the native iOS project
npm run build
npx cap add ios
npx cap sync ios
npx cap open ios
```

> **Note:** Add `NSCameraUsageDescription` in `ios/App/App/Info.plist` to enable camera access on iOS.

## CI/CD (GitHub Actions & GitHub Pages)

This repository includes two GitHub Actions workflows under `.github/workflows/`:

- **CI (`.github/workflows/ci.yml`)**: Runs `npm run typecheck`, `npm run test`, and `npm run build` automatically on pull requests and non-`main` branches.
- **Deploy Web (`.github/workflows/deploy-pages.yml`)**: Runs full verification, builds the static Next.js export with `NEXT_PUBLIC_BASE_PATH="/<repo-name>"` (so all routes and bundled MediaPipe assets resolve cleanly under GitHub Pages), adds `.nojekyll`, and deploys `./out` to **GitHub Pages** on every push to `main` (or manual trigger via *Actions → Deploy Web to GitHub Pages → Run workflow*).

### One-Time GitHub Pages Setup

1. Push this repository to GitHub (`main` branch).
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Once the workflow completes, the live web app will be available at `https://<your-username>.github.io/gym-vision/`.

## Project Structure

```text
src/
├── app/
│   ├── page.tsx                       # Dashboard & interactive muscle anatomy map
│   ├── muscles/[muscleId]/page.tsx    # Muscle-specific education & exercises
│   ├── exercises/[exerciseId]/page.tsx# Exercise details & 2D procedural demo player
│   ├── monitor/[exerciseId]/page.tsx  # Live Camera & Upload Video AI monitor
│   └── history/page.tsx               # Local session history & form score stats
├── components/
│   ├── anatomy/MuscleBodyMap.tsx      # Interactive SVG anatomy body map
│   ├── demo/ProceduralDemoPlayer.tsx  # Video-like 2D procedural animation player
│   ├── monitor/WorkoutMonitor.tsx     # MediaPipe camera & video upload analyzer
│   └── layout/Navbar.tsx              # Desktop header & mobile bottom navigation
├── data/
│   ├── muscles.ts                     # 6 muscle groups anatomical knowledge base
│   └── exercises.ts                   # 18 exercises with education & keyframes
├── lib/
│   ├── vision/                        # MediaPipe loader, geometry, formEvaluator, audioCoach
│   ├── animation/                     # 2D procedural kinematic interpolator & canvas renderer
│   └── storage/                       # Local workout session persistence
└── types/                             # Shared TypeScript definitions
```
