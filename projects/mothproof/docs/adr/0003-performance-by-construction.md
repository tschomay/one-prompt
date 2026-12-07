# ADR 0003 — Performance by construction

First build peaked at ~400 draw calls (every defender/enemy was 15–25 meshes, 48 tile meshes, blob decals per object).
**Decision.** (1) `mergeStatic()` merges every static mesh inside a model by material (animated parts stay separate);
(2) the 48 patches are 5 `InstancedMesh`es (one per fabric pattern, tinted per instance, road tint swapped live);
(3) all blob shadows are one `InstancedMesh`; the road stitches are one; the tape-measure is a texture; (4) one
directional light with a real shadow map on **High only**; Medium/Low keep blob decals so every tier looks designed;
(5) no post-processing and no float render targets (no HDR artifacts on phones); (6) an adaptive governor steps
High → Medium → Low when average frame time exceeds 28 ms after a 4 s grace period.
**Result.** Worst board (Night 11 mid-wave): **116 draw calls on Medium, 204 on High**; the JS bundle is ~0.65 MB
(~170 KB gzip); everything else is generated in code.
