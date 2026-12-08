# ADR 0002: The claymation look, built in code, with no post-processing

**Status:** accepted (2026-12-08), amended during the build (see Amendments).

## Context

Claymation is a stop-motion medium: matte plasticine, visible thumbprints, seams where two lumps were joined,
and motion that steps rather than glides. We must generate all of it in code, with no textures or models
downloaded. Earlier games ruled out float render targets, MSAA on floats and post chains after game #1's
black-box flicker on High (game #1 lesson § Rendering), and game #2 showed that a clamped material pipeline
avoids the problem class.

## Decision

1. **Material.** `MeshStandardMaterial` with `onBeforeCompile`, so shadows and lights stay standard.
   The fragment stage adds:
   - a procedural **fingerprint bump**, from a 3D value noise of object-space position, perturbing the normal
     (strength 0.18 on Medium/High, 0 on Low);
   - a **mottling** colour variation of ±5%;
   - a **warm rim** term from `pow(max(1 - NdotV, 0), 3)`, clamped, which reads as clay's soft edges.
   Every output is clamped to `[0, 1]`, every `pow` takes `max(x, 0)`, and every `normalize` is guarded.
2. **Geometry.** Every organic form is a sphere, lathe or capsule, displaced at build time along its normals
   by low-frequency noise (amplitude 0.02–0.05 of its radius). Nothing is a perfect primitive.
3. **Seams.** Where parts join, a thin darker torus sits in the joint. It is cheaper than CSG and it reads as
   "two lumps pressed together".
4. **Animation on twos.** Pose values (squash, stretch, bob, limb angles) are quantised to 12 steps per second.
   Root positions still move smoothly, so the characters step while the world stays fluid. With reduced motion
   on, pose quantisation is off.
5. **No post-processing.** The vignette and paper grain are CSS overlays. This keeps the 8-bit default
   framebuffer and avoids float targets entirely.
6. **Tiers.** Low: no shadow map; baked contact blobs under every figure; flat-lit clay. Medium: a 1024 shadow
   map with PCF. High: a 2048 shadow map, pixel ratio up to 2, and the per-pixel fingerprint detail.

## Consequences

- The HDR sanity rule of game #1 is met by construction. Nothing is float, and every output is clamped.
  The e2e suite still reads back the canvas and fails on any NaN-like black box (see testing.md).
- Draw calls stay low because floors and walls are instanced meshes (`InstancedMesh`).

## Amendments (made during the build)

The decision above was the plan. These are what shipped, and why the plan changed where it did.

- **Item 1, as shipped.** The clay is a procedural whorl field that bumps the normal in screen space
  (`src/render/clay.js`, default strength 0.1). It needs no textures or UVs, and every output is clamped. The
  mottling and rim terms did not ship.
- **Item 3, as shipped.** The seams are thin tori at the joins: the bisque lip, the dish rim and the Warden band.
- **Item 4, as shipped.** Reduced motion stops the idle sway and the pulses (`setCalm` in the room view). It does
  not turn pose quantisation off, as the text above said. The telegraph signals keep their shapes, so no warning is
  lost.
- **Item 6, replaced.** There are no shadow-map tiers. Every figure has a soft blob shadow on every device, and the
  clay looks the same at every setting. The Graphics setting (Auto, Soft, Sharp) changes only the pixel ratio. In
  Auto, a governor steps the ratio down while frames run slow (`src/render/governor.js`, unit-tested). This is a
  deviation from the factory brief, which asks that every graphics tier be a designed look (`game-factory/brief.md`);
  the build log records it.
