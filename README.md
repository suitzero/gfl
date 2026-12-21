# suitzero/gfl

GFL (Geometric Function Language) is a budget-aware SDF scene language designed with anytime refinement. This repository contains the GFL web app, a working visual research demo engineered to make specific relationships in computational representation visible.

## The Core Idea

The demo does not aim for architectural completeness. Instead, it optimizes for illustrating three key relationships:

1. **budget -> representation complexity:** How computational constraints dictate the structural detail of a scene.
2. **budget -> error:** The trade-off between available resources and the reconstruction accuracy of the render.
3. **program complexity -> reconstruction quality:** How programmatic abstractions (like loops and macros) can dramatically reduce cost while maintaining high quality (compression as explanation).

## Project Layout

The application interface is divided into a four-region layout:
- **Target:** Displays the reference image or goal.
- **Render:** Shows the current GFL scene output.
- **Controls:** Provides interactive budget sweeping and parameter tuning.
- **Metrics:** Visualizes real-time performance and error graphs.

The repository is divided into dedicated workstreams:
- `src/app/`: Foundation workstream. Handles the app shell and four-region layout.
- `src/gfl/`: WS-A. The core GFL compiler, AST types, and SDF mapping.
- `src/render/`: WS-B. Renderer handling the raymarcher, budget system, and structural LOD.
- `src/ui/`: WS-B. UI components for metrics graphs and budget controls.
- `src/inverse/`: WS-C. Inverse-programming loop, error metrics, and the compression demo.
- `src/photon/`: WS-D. Photon and shot-noise simulation modules.

## Running Locally

To run the project locally, install dependencies and start the dev server:

```bash
npm install
npm run dev
```

## Building

To create a static production build:

```bash
npm run build
```

## Testing

To run headless tests (via Vitest):

```bash
npm run test
```

`npm run test:gl` draws the generated shaders in headless Chrome and compares them with the reference interpreter. It uses the installed Chrome, or the binary in `CHROME_PATH`.

## Command Line

```bash
npm run build:cli
node dist-cli/gfl.js render examples/carousel.gfl --size 64 --out out/a.png
```

This needs only Node. It writes the image and three control maps (skip them with `--no-maps`):

| File | Format |
| --- | --- |
| `a.png` | 8-bit RGBA |
| `a.depth.png` | 16-bit gray, distance along the view direction = value / 65535 × 100; background 65535 |
| `a.normal.png` | 8-bit RGB, camera-space normal × 0.5 + 0.5; background black |
| `a.material.png` | indexed, palette color + 1; background 0 |

`--frames 32 --fps 30` renders an animation to `a_0000.png`, `a_0001.png`, ... and adds `a_0001.motion.png`: 16-bit RGB in the KITTI flow encoding, dx = (R − 32768) / 64, dy = (G − 32768) / 64, valid where B = 1. Adding (dx, dy) to a pixel gives the position of the same surface point in the previous frame. The first frame has no previous frame, so its map is all invalid. `--time` sets the start time in seconds.

## Phase-1 Milestone Summary

Phase 1 of the GFL MVP is now complete. The following capabilities have been successfully integrated:
- **Scaffold:** Initial project structure and static build pipeline.
- **First Render:** Baseline GFL to GLSL compilation and WebGL rendering.
- **Anytime Core:** Budget-aware structural LOD and real-time budget sweeping.
- **Inverse Loop:** Error metrics and an iterative optimization loop for target matching.
- **Compression as Explanation:** A demo proving that structural compression (e.g., using macros for repeats) reduces programmatic complexity without increasing reconstruction error.
- **Phase-1 Complete:** All foundational pipelines are now wired into the four-region app shell layout.