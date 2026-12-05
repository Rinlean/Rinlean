# Credits & Third-Party Asset Licenses

The interactive 3D Grimoire Meadow diorama in `diorama/` uses four low-poly 3D mesh files (`.glb`) from [Polyfork](https://polyfork.dev/) under the **Creative Commons Attribution 4.0 International (CC BY 4.0)** license ([https://creativecommons.org/licenses/by/4.0/](https://creativecommons.org/licenses/by/4.0/)).

Per [Polyfork's licensing terms](https://polyfork.dev/licensing), the mesh files (`.glb`) of free low-poly models are dual-licensed under CC BY 4.0, permitting commercial use, modification, and local bundling/redistribution with attribution and a notice of changes.

## Bundled 3D Assets (`diorama/public/models/`)

1. **Ruined Stone Arch (`diorama/public/models/ruin.glb`)**
   - **Credit:** Ruined Nave Wall by Polyfork ([https://polyfork.dev/asset/ruined-nave-wall-43d9a0](https://polyfork.dev/asset/ruined-nave-wall-43d9a0)), CC BY 4.0
   - **SHA-256:** `f599e57d742646869965124a79ea68d767d9b1530a26810509fbbe6495c7ad39`
   - **Changes:** Stored unmodified on disk; at runtime uniformly scaled (`0.40×`), shaded with a 4-step stroked-toon `MeshToonMaterial` + `OutlineEffect`, and vertex-colour retinted to a moonlit limestone palette.

2. **Meadow Oak Tree & Sapling (`diorama/public/models/tree.glb`)**
   - **Credit:** Oak Tree by Polyfork ([https://polyfork.dev/asset/oak-tree-50ee7c](https://polyfork.dev/asset/oak-tree-50ee7c)), CC BY 4.0
   - **SHA-256:** `5e432f955eae387a5e7a10fa1168de9136318d3e588d34f544af2f6a1cc7a340`
   - **Changes:** Stored unmodified on disk; at runtime uniformly scaled (`0.40×` main tree, `0.26×` sapling), shaded with a 4-step stroked-toon `MeshToonMaterial` + `OutlineEffect`, and vertex-colour retinted to moonlit teal-moss foliage and muted umber bark.

3. **Meadow Rim Shrub (`diorama/public/models/bush.glb`)**
   - **Credit:** Bush by Polyfork ([https://polyfork.dev/asset/bush-8bb596](https://polyfork.dev/asset/bush-8bb596)), CC BY 4.0
   - **SHA-256:** `49c5cf79f9b810632a2f17b6382764baa19f5f587208e55420f47777025c49eb`
   - **Changes:** Stored unmodified on disk; at runtime uniformly scaled (`0.40×` with per-placement rim growth factor), shaded with a 4-step stroked-toon `MeshToonMaterial` + `OutlineEffect`, and vertex-colour retinted to moonlit teal-moss foliage.

4. **Trail Lantern (`diorama/public/models/lantern.glb`)**
   - **Credit:** Lamp Post by Polyfork ([https://polyfork.dev/asset/lamp-post-c9e409](https://polyfork.dev/asset/lamp-post-c9e409)), CC BY 4.0
   - **SHA-256:** `955849b4c9785241b8705d69d41a06e03e04668d696e6c04397972787719ff57`
   - **Changes:** Stored unmodified on disk; at runtime uniformly scaled (`0.40×`), post and wrought-iron cage shaded with a 4-step stroked-toon `MeshToonMaterial` + `OutlineEffect` and retinted to dark slate iron/timber, while the `glass` and `flames` nodes use warm golden unoutlined emissive materials.

## Authored Geometry

All remaining scene geometry — including the bevelled meadow slab and slate plinth, cubic Bezier trails and stepping stones, per-repository leather-bound grimoire stacks, instanced blue moon-flowers, grass tufts, golden butterflies, and fireflies — is original authored geometry created specifically for `Rinlean/Rinlean`.
