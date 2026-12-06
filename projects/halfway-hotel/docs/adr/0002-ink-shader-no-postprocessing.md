# ADR 0002 — One ink shader, merged geometry, no post-processing

**Status:** accepted · 2026-12-06

**Context.**
- The brief asks for striking art from a code-only pipeline at 60 fps on a mid-range phone.
- A cut-away hotel has nine furnished rooms, seven characters, and props per case.
- Post-processing passes (outline, bloom, grain) cost full-screen fills at DPR 2–3.

**Decision.** Everything lit uses one `ShaderMaterial` (`src/render/ink.js`):
- vertex colours
- moonlight plus nine point-ish room lamps, from uniforms
- screen-space cross-hatching that grows with darkness
- paper grain
- output clamped to [0, 1]

Outlines are inverted hulls. Static geometry is merged per material by a small `Builder`. Dark rooms, the night/day blend and lamp colour are all uniforms, so a power cut costs nothing.

**Consequences.**
- About 135 draw calls at worst, and an HDR scan shows no pixel over 1.0.
- The Low tier keeps the same look and only lowers DPR and antialiasing.
- The adaptive governor steps DPR between 1 and 2.5.
- Downside: no real shadows or bloom. Warm "glow" comes from emissive window and fire meshes and lamp falloff.
- Downside: lamp lighting is per-fragment over nine lights, which is cheap at this triangle count (about 45k).
