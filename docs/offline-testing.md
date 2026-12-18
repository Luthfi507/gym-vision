# Offline & Service Worker Manual Testing Checklist

GymVision's service worker (`public/sw.js`) is intentionally **disabled** during `next dev` and inside Capacitor native WebViews. All offline tests must be performed against a production static export (`out/`).

## 1. Cache Architecture & Known Boundaries

- **Precached on install (`SHELL_CACHE`)**: `./`, `./history/`, `./manifest.json`, and app icons (~80 KB total).
  - *Why not precache all 47 routes?* Preaching all 18 `/exercises/*`, 18 `/monitor/*`, and 6 `/muscles/*` pages along with their JS chunks would significantly increase install size and bandwidth for pages a user may never open. Unvisited dynamic routes are cached on first visit.
- **Next.js client-side navigation (`RSC_CACHE`)**: Requests with `RSC: 1`, `?_rsc=`, or Next.js router `index.txt` headers use **network-first with cache fallback** (matching by exact URL first, then `ignoreSearch: true` fallback) so `<Link>` transitions work offline on visited routes without stale content when online.
- **Static chunks (`STATIC_CACHE`)**: `/_next/static/**` uses **cache-first** inside a versioned cache (`gymvision-static-<CACHE_VERSION>`). `scripts/stamp-sw-version.mjs` stamps `out/sw.js` automatically on `postbuild` using `package.json` version, git SHA, and Next.js `BUILD_ID`, so old `_next/static` chunks are deleted on `activate`.
- **MediaPipe (`MEDIAPIPE_CACHE`)**: `/mediapipe/**` uses **cache-first** so the WASM runtime and pose landmarker model are downloaded once and reused offline.
- **3D assets (`MODELS_CACHE`)**: `/models/*.vrm|vrma|glb|gltf` uses **cache-first** with a bounded cap (`MAX_MODEL_CACHE_ENTRIES = 6`) to prevent unbounded cache growth.

---

## 2. Manual Verification Checklist

### Step A — Build and Serve Production Output
1. Run a production build:
   ```bash
   npm run build
   ```
2. Confirm the build log prints `[stamp-sw-version] Stamped out/sw.js CACHE_VERSION = ...`.
3. Serve `out/` locally over HTTP (localhost is a secure context for Service Workers):
   ```bash
   npx serve out
   ```
4. Open the served URL in Chrome/Chromium and open **DevTools → Application → Service Workers**.
   - [ ] Verify `sw.js` is **activated and running**.
   - [ ] Open **Cache Storage** and verify `gymvision-shell-...` contains `/`, `/history/`, `manifest.json`, and icons.

### Step B — Warm Up Runtime Caches While Online
1. On the Home page, click into an exercise (e.g., **Squat** `/exercises/squat/`) and verify the 3D/procedural guide loads.
   - [ ] Verify `gymvision-rsc-...` now contains the RSC payload for `/exercises/squat/`.
   - [ ] If VRM assets exist in `public/models/`, verify `gymvision-models-v1` caches `character.vrm` and `squat.vrma` (and never exceeds 6 entries).
2. Click **History** (`/history/`) via in-app `<Link>`.
3. Open **Monitor** for Squat (`/monitor/squat/`) and wait until the MediaPipe status badge shows **Ready**.
   - [ ] Verify `gymvision-mediapipe-v1` contains the MediaPipe WASM & `.task` model files.

### Step C — Offline Navigation & Reload Tests
1. In **DevTools → Network**, switch throttling to **Offline**.
2. **Reload current page (`Ctrl+R`)** on `/monitor/squat/`.
   - [ ] Page renders from cache (no browser dinosaur / offline error).
   - [ ] MediaPipe initializes from `gymvision-mediapipe-v1` and reaches **Ready**.
3. **Client-side `<Link>` navigation**:
   - [ ] Navigate from Home → `/history/` using in-app navigation (verifies precached HTML + RSC fallback).
   - [ ] Navigate from Home → `/exercises/squat/` using in-app `<Link>` (verifies `RSC_CACHE` fallback with `?_rsc=`).
4. **Unvisited dynamic route**:
   - [ ] Navigate to a workout you did **not** visit while online (e.g., `/monitor/face-pull/`).
   - [ ] Verify the app either falls back cleanly to the cached shell or shows the explicit offline MediaPipe message (`offline and model not yet cached`) rather than hanging silently.

### Step D — Cache Cleanup on Rebuild
1. Make a trivial rebuild (`npm run build`) so `out/sw.js` gets a new `CACHE_VERSION`.
2. Reload the app online and check **DevTools → Application → Cache Storage**.
   - [ ] Verify old `gymvision-shell-*`, `gymvision-static-*`, and `gymvision-rsc-*` caches from the previous version were deleted during `activate`.
   - [ ] Verify `gymvision-mediapipe-v1` and `gymvision-models-v1` were preserved so heavy WASM/model files do not re-download unnecessarily.
