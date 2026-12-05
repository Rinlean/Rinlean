# Grimoire Meadow — Diorama Design Sheet

> Single source of truth for the interactive 3D Grimoire Meadow diorama inside `Rinlean/Rinlean` (`diorama/`).
> Keeps exact spatial, visual, and data parity with `scripts/profile_stats.py` and `assets/stats.json`.

---

## 1. Profile, Decision Receipt & Hard Acceptance

- **Decision receipt:** `Stroked Toon / Illustrated Miniature (stroked-toon) · hybrid sourcing · narrative · requested-inspection (orbit + repo grimoire inspection + minimal reset/HUD) · GitHub Actions Pages deploy inside Rinlean/Rinlean`
- **`sceneProfile`:** `narrative` (ambient Frieren-inspired moonlit meadow tableau whose density grows directly from Rinlean's public GitHub statistics).
- **`uiMode`:** `requested-inspection` — free user orbit + clickable per-repository grimoire inspection popover/card + minimal Reset View / HUD toggle. No educational dashboard, no quiz/lesson tabs, no autoplay camera spin.
- **`representationMode`:** `real-subject` (illustrated miniature diorama translating Rinlean's existing 2D isometric `stats-landscape.svg` into real-time 3D).
- **`assetStrategy`:** `hybrid` — verified, CC BY 4.0 low-poly GLB meshes bundled locally in `diorama/public/models/` for all 4 major static landscape roles (`ruin`, `tree`, `bush`, `lantern`), paired with authored stroked-toon geometry for stat-driven, instanced, and interactive elements (bevelled meadow slab, trails, stepping stones, per-repo clickable grimoires, blue moon-flowers, grass tufts, golden butterflies, fireflies).
- **Offline / self-contained packaging:** Zero runtime third-party CDN calls. All 4 GLBs are verified and committed locally under `diorama/public/models/*.glb` (340 KB combined) so both GitHub Pages and headless CI snapshot rendering run 100% offline.

---

## 2. Premise

**One sentence:** A moonlit European limestone ruin and ancient meadow oak watch over Rinlean's terraced field archive of leather-bound repository grimoires, where blue moon-flowers carpet the grass with every commit, warm iron trail lanterns and stepping stones trace pull requests toward the arch, and golden butterflies and fireflies drift over the blooms in response to stars.

- **Archetype:** Living stat-driven miniature landscape diorama with interactive repository inspection and deterministic headless SVG-card snapshot export.
- **Scale:** `MODEL_UNIT_SCALE = 0.40` (`1` diorama world unit = `2.5` real-world metres; the `10.0 × 6.4` world-unit slab depicts a `25 m × 16 m` moonlit meadow clearing).
- **Ambient loop:** Continuous gentle life (soft butterfly wing flutter & flower-to-flower drift, lantern flame flicker + subtle hook sway, firefly glow pulse, subtle moonlit cloud/mist shimmer) with deterministic freeze at `t = 0` in snapshot mode (`?snapshot=1&t=0`).

---

## 3. Render Preset & Style Contract (`stroked-toon`)

- **Preset:** `stroked-toon` via `createStrokedToon`.
- **Renderer configuration:**
  - `THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })`
  - `renderer.toneMapping = THREE.NoToneMapping`
  - `renderer.outputColorSpace = THREE.SRGBColorSpace`
  - `renderer.shadowMap.enabled = true`, `renderer.shadowMap.type = THREE.PCFSoftShadowMap`
  - DPR capped at `Math.min(window.devicePixelRatio, 2)` in interactive mode; exact `1×` (or `2×` supersampled downscale) at `760 × 296` CSS canvas in `?snapshot=1` mode.
  - No `image-rendering: pixelated` CSS; crisp antialiased toon edges only.
- **Toon shading & contour hierarchy:**
  - 4-step nearest-filtered `DataTexture` gradient map: `[68, 122, 184, 246]` (`THREE.NearestFilter`, `generateMipmaps = false`).
  - `OutlineEffect` with warm charcoal ink `0x27231e` (`defaultAlpha: 1`, `defaultKeepAlive: true`).
  - Never double-edge (no post-process Sobel pass on top of `OutlineEffect`).
  - **Stroke hierarchy:**
    - Major landmarks (ruin, tree, grimoires, slab plinth): `outlineParameters: { thickness: 0.0032, color: [0.153, 0.137, 0.118] }`.
    - Medium props (bushes, lantern ironwork, stepping stones): `thickness: 0.0024`.
    - Micro / emissive / translucent elements (**no-outline** via `outlineParameters: { visible: false }`): lantern glass panes, candle flames, ground glow pools, fireflies, flower mist halos, delicate butterfly wing highlights, grass blades.
- **Lighting (moonlit twilight night mix):**
  - Cool silver-indigo moonlight directional key light from back-right (matching crescent moon at upper-right `(676, 58)` in `stats-landscape.svg`), casting soft `PCFSoftShadowMap` shadows across the meadow (`#cfdcf4`, intensity ~`1.35`).
  - Deep twilight hemisphere fill (`#42517a` sky / `#1d2830` ground, intensity ~`0.75`) so shadow planes stay luminous indigo-slate rather than pure black.
  - Warm localized `PointLight` (or pooled warm lights) at active trail lanterns (`#ffcf78`, short decay radius `~2.4` world units) casting warm pools on adjacent stepping stones and grass.

---

## 4. Locked Coordinate System & Slab Contract

### 4.1 Slab Dimensions
- **Top surface:** `y = 0.0` (flat meadow deck with gentle visual trim lip; all ground props sit flush at `y = 0.0`).
- **Footprint:** `width = 10.0` world units (`x ∈ [-5.0, +5.0]`), `depth = 6.4` world units (`z ∈ [-3.2, +3.2]`).
- **Plinth thickness:** `height = 0.55` world units (bevelled stone-trimmed plinth descending from `y = 0.0` to `y = -0.55`, with a subtle mossy turf overhang lip at `y ∈ [-0.06, 0.0]` matching `stats-landscape.svg`'s `#4f6c61` rim over `#3f4f63` / `#2a3547` slate plinth walls).
- **All four slab edges finished** (no cutaway open faces; clean 360° orbit inspection).

### 4.2 Normalized `(u, v)` to World `(x, z)` Mapping
Matches `scripts/profile_stats.py` `iso(u, v)` orientation verbatim:

```ts
export const SLAB_WIDTH = 10.0;
export const SLAB_DEPTH = 6.4;
export const SLAB_HEIGHT = 0.55;

export function uvToWorld(u: number, v: number): [number, number] {
  return [(u - 0.5) * SLAB_WIDTH, (0.5 - v) * SLAB_DEPTH];
}
```

Corner check:
- `(u = 0, v = 0)` → `(-5.0, +3.2)` — **front-left**
- `(u = 1, v = 0)` → `(+5.0, +3.2)` — **front-right**
- `(u = 0, v = 1)` → `(-5.0, -3.2)` — **back-left**
- `(u = 1, v = 1)` → `(+5.0, -3.2)` — **back-right**

### 4.3 Locked Landmark & Feature Coordinates

| Feature | Normalized `(u, v)` | World `(x, z)` | Unlock / Scaling Rule | Source |
| --- | --- | --- | --- | --- |
| **Ruined Stone Arch** (`RUIN_SITE`) | `(0.10, 0.63)` | `(-4.00, -0.832)` | Always present | Bundled `ruin.glb` (`s = 0.40`) |
| **Ancient Meadow Oak** (`TREE_SITE`) | `(0.85, 0.86)` | `(+3.50, -2.304)` | Always present | Bundled `tree.glb` (`s = 0.40`) |
| **Back-Left Sapling** (`SAPLING_SITE`) | `(0.15, 0.91)` | `(-3.50, -2.624)` | Unlocks at `commits >= 4500` | Bundled `tree.glb` (`0.65 × 0.40 = 0.26`) |
| **Rim Shrubs** (6 sites) | `(.05,.74)`, `(.93,.76)`, `(.36,.94)`, `(.68,.94)`, `(.04,.30)`, `(.95,.60)` | `(-4.5,-1.54)` to `(+4.5,-0.64)` | Commit thresholds: `200, 700, 1600, 3000, 5500, 8500`; per-site growth multipliers `0.82, 0.95, 0.88, 0.92, 0.76, 0.82` | Bundled `bush.glb` (`s = 0.40 × growth`) |
| **Trail Lanterns** (`LANTERN_SITES`, 6 sites) | `(.57,.32)`, `(.34,.17)`, `(.19,.08)`, `(.21,.56)`, `(.46,.26)`, `(.74,.75)` | `(+0.70,+1.15)`, `(-1.60,+2.11)`, `(-3.10,+2.69)`, `(-2.90,-0.38)`, `(-0.40,+1.54)`, `(+2.40,-1.60)` | PR thresholds: `20, 50, 95, 145, 210, 290` | Bundled `lantern.glb` (`s = 0.40`) |
| **Grimoire Stacks** (`GRIMOIRE_SITES`, 6 stacks, max 76 books) | `(.60,.42, .60, 14, 0)`, `(.75,.61, .47, 14, 3)`, `(.78,.24, .39, 12, 1)`, `(.28,.73, .40, 12, 4)`, `(.50,.75, .41, 12, 2)`, `(.43,.44, .38, 12, 5)` | Primary stack at `(+1.00, +0.512)` | 1 clickable book per repo in `stats.json.repos` (filled stack-by-stack up to capacity) | Authored stroked-toon geometry |
| **Main Trail** (`TRAIL`) | Cubic Bezier `(.28,0) → (.06,.42) → (.50,.03) → (.63,.37)` | Front-left entry winding to primary grimoire stack | Always visible dirt ribbon; `MAIN_SLOTS = 16` stepping stones | Authored ribbon + bevelled stone discs |
| **Ruin Branch Trail** (`RUIN_TRAIL`) | Cubic Bezier `(.25,.21) → (.22,.33) → (.19,.45) → (.16,.57)` | Branches from main trail toward ruined arch | Unlocks when `stone_count(pulls) > 16`; `BRANCH_SLOTS = 9` | Authored ribbon + bevelled stone discs |
| **Moon-Flower Drifts** (`FLOWER_DRIFTS`) | 10 Gaussian drifts + uniform edge fill (seed `72`) | Clears stacks, ruin, tree, sapling, lanterns, trails | `min(commits, round(14.5 * commits^0.41))` blooms | Authored `InstancedMesh` (3 colour variants + cluster) |
| **Grass Tufts** | Uniform scatter (seed `314`) | Clears occupied footprints | `min(160, 18 + round(11 * ln(1 + commits/25)))` | Authored `InstancedMesh` |
| **Golden Butterflies** | 12 curated sites (`BUTTERFLY_SITES`) + flower-anchored flock (seed `613`, max 60) | Clear of active grimoire stacks | `min(stars, flock.length, ceil(5.5 * ln(1 + stars/2)))` | Authored animated 3D in interactive mode; hidden in `?snapshot=1` (projected coords exported for SVG CSS animation) |
| **Fireflies** | Uniform meadow air (`u,v ∈ [.04,.96]`, seed `907`, max 48) | Hovering `0.35–1.45` units above meadow | `min(48, stars < 4 ? stars : ceil(8.5 * ln(1 + stars/3)))` | Authored emissive sprites in interactive mode; hidden in `?snapshot=1` (projected coords exported for SVG CSS animation) |

---

## 5. Palette & Authored Colour Family

All imported Polyfork GLBs carry `COLOR_0` vertex colours on single/minimal materials. Task 4 swaps their materials to the shared 4-step `MeshToonMaterial` and applies deterministic vertex-colour retinting so imported and authored parts share one unified moonlit palette:

| Zone | Hex Values | Usage / Retint Target |
| --- | --- | --- |
| **Twilight Indigo Sky** | `#161824` → `#2b334e` | Interactive backdrop gradient (transparent in `?snapshot=1`) & ambient hemisphere sky |
| **Deep Mossy Meadow** | `#5e7969`, `#4a685c`, `#385153`, `#4f6c61` | Meadow deck top, subtle mossy turf bevel lip, grass tufts |
| **Slate Plinth** | `#3f4f63` (lit face), `#2a3547` (shaded face) | Bevelled stone-trimmed plinth sides descending to `y = -0.55` |
| **Limestone Ruins & Stepping Stones** | `#b3bacd` (moonlit face), `#7c849d` (shadow), `#dfd5ba` (warm stepping stones), `#c9b88c` (packed dirt trail) | Retint `ruin.glb` pale stone (`#dddddd` → `#b3bacd` cool moonlit limestone; crevices `#7c849d`), authored stepping stones & trail |
| **Moonlit Woodland Foliage & Bark** | Canopy `#2d484b`, `#355453`, `#3f615b`, `#4f7268`, `#688d7c`; Bark `#634b46` | Retint `tree.glb` & `bush.glb` daylight greens (`#4a6a4f`/`#7d8a5a`/`#687b55`) into cool moonlit teal-moss greens so they match `profile_stats.py` |
| **Wrought-Iron Lantern & Flame** | Iron `#2f3547` / `#484f69`, Post `#634b46`, Glass `#ffe7a6`, Flame `#fff9e2`, Glow pool `#f0a84c` | `lantern.glb`: retint `post-bracket` & cage to dark iron/slate + dark weathered wood; `glass` & `flames` emissive warm gold, `noOutline` |
| **Antique Leather Grimoires (6 bindings)** | `#81679b` (plum), `#4f7879` (teal), `#925e78` (rosewood), `#546d96` (slate blue), `#9a7b58` (ochre), `#865f56` (chestnut) | Authored per-repo clickable books (`index % 6`), cream pages `#eadab7`, gold spine/cover filigree `#eccb8f` / `#f7e2ad` |
| **Blue Moon-Flowers** | `#8cb6ff` (core), `#c8ddff` (pale), `#6387e3` (deep), stems `#89a684`, warm yellow stamens `#fff0b8` | Authored instanced wildflower petals & centres |
| **Golden Butterflies & Fireflies** | `#f8c55a` (gold), `#f0a84c` (pale amber), `#ffe7a6` / `#fff7d6` (glow cores) | Authored animated wings & glowing motes |
| **Contour Ink** | `#27231e` (`0x27231e`) | `OutlineEffect` warm charcoal ink across all stroked-toon meshes |

---

## 6. Hybrid Asset Manifest (Machine-Readable Contract for Task 4)

Every static landscape role was swept across Polyfork and secondary CC0/CC-BY libraries (full log in `diorama/SOURCES.md`). All 4 major static landscape roles matched verified, dual-licensed **CC BY 4.0** low-poly GLB meshes from Polyfork (3 of 4 from the same coherent `medieval-village-kit-ca0b43` kit, plus 1 pale gothic limestone ruin from `the-ultimate-rpg-character-a066e1`).

```json
{
  "uniformWorldScale": 0.40,
  "unitsNote": "1 diorama world unit = 2.5 real-world metres; all bundled GLBs are Y-up with ground origin y=0",
  "bundledModels": [
    {
      "role": "ruin",
      "path": "/models/ruin.glb",
      "repoPath": "diorama/public/models/ruin.glb",
      "source": "polyfork",
      "assetId": "ruined-nave-wall-43d9a0",
      "kit": "the-ultimate-rpg-character-a066e1",
      "license": "CC BY 4.0",
      "credit": "Ruined Nave Wall by Polyfork (https://polyfork.dev/asset/ruined-nave-wall-43d9a0), CC BY 4.0",
      "bytes": 179860,
      "triangles": 1566,
      "sha256": "f599e57d742646869965124a79ea68d767d9b1530a26810509fbbe6495c7ad39",
      "nativeSizeMeters": { "x": 3.10, "y": 4.801, "z": 2.158 },
      "scaledSizeWorld": { "x": 1.24, "y": 1.92, "z": 0.86 },
      "originY": 0,
      "nodes": ["ruined-nave-wall", "wall"],
      "materialStrategy": "swap-to-stroked-toon-vertex-colors",
      "retint": "cool-moonlit-limestone (#b3bacd lit, #7c849d shade, #4c695e moss tufts)",
      "placements": [
        { "id": "ruin-main", "u": 0.10, "v": 0.63, "scaleMultiplier": 1.0, "yawDeg": 22 }
      ]
    },
    {
      "role": "tree",
      "path": "/models/tree.glb",
      "repoPath": "diorama/public/models/tree.glb",
      "source": "polyfork",
      "assetId": "oak-tree-50ee7c",
      "kit": "medieval-village-kit-ca0b43",
      "license": "CC BY 4.0",
      "credit": "Oak Tree by Polyfork (https://polyfork.dev/asset/oak-tree-50ee7c), CC BY 4.0",
      "bytes": 79932,
      "triangles": 686,
      "sha256": "5e432f955eae387a5e7a10fa1168de9136318d3e588d34f544af2f6a1cc7a340",
      "nativeSizeMeters": { "x": 5.14, "y": 6.175, "z": 4.222 },
      "scaledSizeWorld": { "x": 2.06, "y": 2.47, "z": 1.69 },
      "originY": 0,
      "nodes": ["oak-tree", "oak-tree-mesh"],
      "materialStrategy": "swap-to-stroked-toon-vertex-colors",
      "retint": "moonlit-teal-moss canopy (#2d484b..#688d7c) and muted umber bark (#634b46)",
      "placements": [
        { "id": "tree-main", "u": 0.85, "v": 0.86, "scaleMultiplier": 1.0, "yawDeg": -18 },
        { "id": "tree-sapling", "u": 0.15, "v": 0.91, "scaleMultiplier": 0.65, "yawDeg": 42, "unlockCommits": 4500 }
      ]
    },
    {
      "role": "bush",
      "path": "/models/bush.glb",
      "repoPath": "diorama/public/models/bush.glb",
      "source": "polyfork",
      "assetId": "bush-8bb596",
      "kit": "medieval-village-kit-ca0b43",
      "license": "CC BY 4.0",
      "credit": "Bush by Polyfork (https://polyfork.dev/asset/bush-8bb596), CC BY 4.0",
      "bytes": 31348,
      "triangles": 260,
      "sha256": "49c5cf79f9b810632a2f17b6382764baa19f5f587208e55420f47777025c49eb",
      "nativeSizeMeters": { "x": 0.95, "y": 0.62, "z": 0.82 },
      "scaledSizeWorld": { "x": 0.38, "y": 0.25, "z": 0.33 },
      "originY": 0,
      "nodes": ["bush-shrub", "foliage"],
      "materialStrategy": "swap-to-stroked-toon-vertex-colors",
      "retint": "moonlit-teal-moss shrub (#2e494b..#618575)",
      "placements": [
        { "id": "shrub-0", "u": 0.05, "v": 0.74, "scaleMultiplier": 0.82, "unlockCommits": 200 },
        { "id": "shrub-1", "u": 0.93, "v": 0.76, "scaleMultiplier": 0.95, "unlockCommits": 700 },
        { "id": "shrub-2", "u": 0.36, "v": 0.94, "scaleMultiplier": 0.88, "unlockCommits": 1600 },
        { "id": "shrub-3", "u": 0.68, "v": 0.94, "scaleMultiplier": 0.92, "unlockCommits": 3000 },
        { "id": "shrub-4", "u": 0.04, "v": 0.30, "scaleMultiplier": 0.76, "unlockCommits": 5500 },
        { "id": "shrub-5", "u": 0.95, "v": 0.60, "scaleMultiplier": 0.82, "unlockCommits": 8500 }
      ]
    },
    {
      "role": "lantern",
      "path": "/models/lantern.glb",
      "repoPath": "diorama/public/models/lantern.glb",
      "source": "polyfork",
      "assetId": "lamp-post-c9e409",
      "kit": "medieval-village-kit-ca0b43",
      "license": "CC BY 4.0",
      "credit": "Lamp Post by Polyfork (https://polyfork.dev/asset/lamp-post-c9e409), CC BY 4.0",
      "bytes": 57008,
      "triangles": 478,
      "sha256": "955849b4c9785241b8705d69d41a06e03e04668d696e6c04397972787719ff57",
      "nativeSizeMeters": { "x": 0.256, "y": 2.20, "z": 0.588 },
      "scaledSizeWorld": { "x": 0.10, "y": 0.88, "z": 0.24 },
      "originY": 0,
      "nodes": ["lamp-post", "post-bracket", "lantern", "glass", "flames"],
      "pivotNode": { "name": "lantern", "localOffsetMeters": [0, 1.93, 0.163] },
      "materialStrategy": "hybrid-toon-plus-emissive-nodes",
      "retint": "post-bracket & iron cage -> stroked-toon (#2f3547 iron, #5d4942 timber); glass -> MeshBasicMaterial warm translucent #ffe7a6 (noOutline); flames -> MeshBasicMaterial #fff9e2 (noOutline)",
      "placements": [
        { "id": "lantern-0", "u": 0.57, "v": 0.32, "unlockPulls": 20 },
        { "id": "lantern-1", "u": 0.34, "v": 0.17, "unlockPulls": 50 },
        { "id": "lantern-2", "u": 0.19, "v": 0.08, "unlockPulls": 95 },
        { "id": "lantern-3", "u": 0.21, "v": 0.56, "unlockPulls": 145 },
        { "id": "lantern-4", "u": 0.46, "v": 0.26, "unlockPulls": 210 },
        { "id": "lantern-5", "u": 0.74, "v": 0.75, "unlockPulls": 290 }
      ]
    }
  ],
  "authoredRoles": [
    {
      "role": "meadow-slab",
      "reason": "Exact 10.0 x 6.4 x 0.55 bevelled stone-trimmed plinth matching profile_stats.py coordinate contract"
    },
    {
      "role": "trails-and-stepping-stones",
      "reason": "Parametric cubic Bezier trails and dynamic pull-request-scaled stepping stone count (up to 16 main + 9 branch)"
    },
    {
      "role": "repo-grimoires",
      "reason": "Per-repository clickable raycast targets with individual leather binding palette, gold filigree, page edges, and hover/selection elevation"
    },
    {
      "role": "moon-flowers-and-grass",
      "reason": "Commit-scaled InstancedMesh drifts (up to hundreds of blossoms) with deterministic occupancy clearance"
    },
    {
      "role": "butterflies-and-fireflies",
      "reason": "Star-scaled animated ambient life in interactive mode; cleanly toggled off in ?snapshot=1 while exporting 2D projected coordinates for SVG animation"
    }
  ]
}
```

---

## 7. Camera, Orbit & Requested Inspection Contract

- **Hero camera pose (starting view & Reset target):**
  - `PerspectiveCamera` with `fov = 26°`, `near = 0.2`, `far = 120`.
  - Spherical offset from target `(0, 0.35, 0)`: **azimuth `38°`** (front-right 3/4 view matching `stats-landscape.svg`'s isometric angle where `u` runs front-left → front-right and `v` runs front-left → back-left), **elevation `27.5°`**, distance fitted so the entire slab + tallest tree crown fills ~84–92% of the viewport with clean sky/margin breathing room (approx `distance = 17.5` on `1280×800` desktop; dynamically widened on narrow/phone aspect ratios and fitted for `760×296` banner aspect in `?snapshot=1`).
- **Orbit controls (`OrbitControls`):**
  - `enableDamping = true`, `dampingFactor = 0.08`
  - `enablePan = false`
  - `minPolarAngle = 0.28`, `maxPolarAngle = 1.32`
  - `minDistance = 8`, `maxDistance = 26`
  - `autoRotate = false` (never auto-spins)
- **Interactive grimoire inspection (requested-inspection UI):**
  - Each book mesh in `GRIMOIRE_SITES` carries `userData.repo` bound to the corresponding entry in `assets/stats.json#repos`.
  - Hovering a grimoire subtly highlights its gold filigree / rim without breaking shared material identity; clicking focuses or opens a compact glass-free twilight-styled repo inspection card displaying repo name, description, primary language, commits, stars, and clickable GitHub / homepage links.
  - Clicking empty space or pressing `Escape` closes the card; a minimal `Reset view` button (and `R` shortcut) smoothly tweens back to the hero pose and cancels immediately on any user pointer/wheel/touch input.

---

## 8. Snapshot Mode Contract (`?snapshot=1&t=0`)

Used by the automated GitHub Actions pipeline (Task 5 / Task 6) to capture the 3D render as a transparent PNG and layer crisp, CSS-animated SVG butterflies, fireflies, lantern glows, and stats onto `assets/stats.svg`:

- **URL parameters:** `?snapshot=1&t=0` (optional `&stats=<path>` override).
- **Canvas size:** Exact `760 × 296` CSS pixels (`alpha: true`, `preserveDrawingBuffer: true`, transparent WebGL background so `stats-landscape.svg`'s indigo twilight sky, stars, and crescent moon shine cleanly behind the 3D island).
- **Hidden in snapshot mode:**
  - All interactive HTML HUD / Reset button / repo inspection popover.
  - 3D butterflies and 3D fireflies (so there is zero double-rendering with the SVG CSS-animated butterflies/fireflies).
- **Deterministic freeze:** Simulation clock frozen at `t` (default `0`), one clean render pass after all 4 local GLBs finish loading and `stats.json` populates the meadow.
- **Exported projection contract (`window.__DIORAMA_SNAPSHOT__`):**
  - `ready: boolean` (true once GLBs loaded, scene populated, and first snapshot frame rendered)
  - `width: 760`, `height: 296`
  - `lanterns: Array<{ id, u, v, x, y, depth }>` — projected 2D pixel position of each active lantern's glowing glass centre
  - `butterflies: Array<{ x, y, scale, angle, pale }>` — projected 2D anchor points above flower beds and clear of book bounding boxes
  - `fireflies: Array<{ x, y, scale, opacity }>` — projected 2D air motes
  - `bookBoxes: Array<{ name, left, top, right, bottom }>` — projected 2D bounding boxes of each grimoire stack so SVG overlays avoid occluding books

---

## 9. Whole-Object Completeness & Clearances

- **Static parcel clearances (verified at `MODEL_UNIT_SCALE = 0.40`):**
  - `ruin.glb` at `(-4.00, -0.832)`: footprint `1.24 × 0.86`, min clearance to left slab edge `0.38` units, flush at `y = 0`.
  - `tree.glb` at `(+3.50, -2.304)`: trunk radius `0.18`, canopy `2.06 × 1.69`, min clearance to back slab edge `0.05` units and right edge `0.47` units, flush at `y = 0`.
  - `bush.glb` along 6 outer rim sites: footprint `~0.35 × 0.30`, sitting along meadow edge without overlapping trails or grimoires.
  - `lantern.glb` along 6 trail-adjacent sites: post base `0.08 × 0.08`, clear of stepping stones (`>= 0.25` units) and flush at `y = 0`.
- **Non-penetration invariants:**
  - All grimoires in a stack increment cleanly by `bookHeight` (`0.115` units) with zero inter-book Z-fighting or overlap; bottom book sits flush at `y = 0`.
  - Moon-flowers and grass tufts run the same normalized occupancy exclusion check as `profile_stats.py` (`occupied()`) against stacks, ruin, tree, sapling, lanterns, and active trails.
- **Triangle & draw-call budget:**
  - Bundled static GLBs total only `1,566 + 686 + (6 × 260) + (6 × 478) = 6,680` triangles even at maximum unlock!
  - Combined with authored slab, grimoires (<= 76 books), and instanced flowers/grass, total scene stays comfortably under `35,000` triangles and `~40` draw calls — guaranteeing 60 FPS on desktop/mobile and fast headless SwiftShader snapshots in CI.
