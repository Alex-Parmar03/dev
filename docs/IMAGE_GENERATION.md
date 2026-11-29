# Local rendering providers

The home page defaults to procedural Blender 3D. This produces locally rendered low-poly meshes and keyframed motion; it is **not AI-generated imagery** and does not use a remote API. ComfyUI remains an optional provider for the existing 2D storybook workflow. Neither provider silently falls back to SVG; legacy vector output must be explicitly selected and is labelled as non-AI artwork.

## Default local Blender renderer

The low-memory preset uses Blender 4.3 or newer, renders at 360x640 and 8 fps with two threads, then upscales and encodes 720x1280 H.264/AAC at 30 fps. It builds original primitive characters and environments locally; the characters are not detailed studio rigs or AI-generated illustrations. Supported procedural character types are monkey, rabbit, fox, bear, lion, elephant, bird, boy, and girl. Complete stories need at least three sentences and a supported character type.

Rendering is blocked unless at least 1024 MB of free RAM is available, and a running Blender/FFmpeg process is stopped if free RAM falls below 512 MB. Check the live guard at `/api/video3d/status`; the movie page also displays its result. The lower limit is a conservative preflight, not a guarantee of render success.

The renderer was not run to completion during this implementation because available free memory fluctuated below the 1024 MB minimum. Run `npm run test:3d` for lightweight checks of screenplay construction, Blender discovery, RAM gating, and installed FFmpeg transition support; these checks do not prove Blender compatibility or validate a completed MP4. A real sample export still needs to be tested after the RAM guard reports ready.

## Optional ComfyUI scene illustration provider

## Current hardware status

This workstation reports about 7.21 GiB of physical RAM. No ComfyUI server was listening on `127.0.0.1:8188` during inspection, and no model checkpoint or image-generation performance test was available. Therefore local image generation is **disabled by default**, and no professional image-generation quality or speed is claimed.

The renderer requests 576x1024 images with 20 sampling steps and emits 720x1280, 30 fps H.264 video to keep subsequent composition CPU-friendly. A separate 2 GiB free-memory guard also blocks image generation below the configured headroom. These output settings do not make diffusion inference inexpensive. An integrated GPU may not be supported by a given ComfyUI/PyTorch build; CPU inference may be very slow, and model inference competes with Piper and video encoding for the 8 GB memory budget.

## Enabling after a local test

1. Install the free ComfyUI desktop/portable application and a compatible Stable Diffusion 1.5 checkpoint. Keep the model on the local machine and start ComfyUI on `http://127.0.0.1:8188`.
2. Before enabling production, render one 576x1024, 20-step image manually. Observe peak RAM, whether the process completes without exhausting memory, and elapsed time. Test one full short only if the single-image test is stable.
3. Use the actual installed checkpoint filename and set `images.comfyUi.enabled` and `images.comfyUi.hardwareTestPassed` to `true` in `config/app-config.json` only after deciding the measured result is acceptable. The app does not set either flag for you.
4. Restart the studio and confirm the Illustrations status says `ComfyUI Ready`. Generation errors stop the job; they do not silently switch to vectors.

ComfyUI and Stable Diffusion checkpoints are free software/model options, not a guarantee of speed or professional quality. Check each checkpoint's license and local hardware compatibility. Cloud image APIs are not used.

## Consistency and quality limits

Every prompt includes the same per-character appearance description and a scene-specific action, setting, composition and camera cue. The built-in ComfyUI workflow is text-to-image only: it does **not** provide IP-Adapter, ControlNet, or reference-image conditioning, so textual character continuity is not a guarantee that a diffusion model will reproduce an identical character. No reference conditioning is advertised as active.

Generated files are stored per scene. Before export the pipeline checks PNG validity, repeated image hashes, distinct composition prompts, scene order, output dimensions/frame rate, duration, H.264/AAC streams and subtitle styles. These mechanical checks cannot determine whether a generated picture semantically depicts the narration; review the scene preview before publishing.
