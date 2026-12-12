---
'@cursor.js/core': patch
---

Moves now take time instead of steps. A move lasts about 0.3 to 0.8 seconds at `speed: 1` depending on the distance, so crossing a wide screen no longer takes several seconds; `speed` still multiplies the pace.

- New `moveDuration` option: an exact time in milliseconds, or a function of the distance.
- New `reducedMotion` option (`'auto'` by default): when the system asks for reduced motion the cursor makes a short, straight glide instead of a curve.
- Sequences no longer stall in background tabs, where animation frames stop.
- `next()` during a move now lands on the target, and moving to where the cursor already is takes no time.
- New `createHumanPath()` export: a human path you can sample by progress. `generateHumanPath()` is unchanged.
