/**
 * REAL 2D ANIMATION ENGINE (OPTIMIZED)
 * Generates true multi-frame procedural vector animations:
 * - Character walking / running cycles
 * - Eye blinking and mouth phoneme movement
 * - Moving clouds, fluttering butterflies, swaying foliage
 * - Dynamic camera pan and zoom choreography
 * 
 * Compiles lightweight frame sequences into smooth H.264 MP4 scene clips.
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { Resvg } = require('@resvg/resvg-js');
const CharacterEngine = require('./characterEngine');
const SceneEngine = require('./sceneEngine');
const FfmpegUtils = require('./ffmpegUtils');
const MemoryGuard = require('./memoryGuard');
const BlenderMovieEngine = require('./blenderMovieEngine');

class AnimationEngine {
  /**
   * Render an individual animated SVG frame for a scene
   */
  static renderFrameSvg({
    scene,
    story,
    frameIndex,
    totalFrames,
    fps = 8
  }) {
    const timeSec = frameIndex / fps;
    const animPhase = (frameIndex % fps) / fps;

    // 1. Natural Blinking logic (blink every 2s for 1-2 frames)
    const blinkCycleFrames = Math.floor(fps * 2.0);
    const frameInBlink = frameIndex % blinkCycleFrames;
    const isBlink = frameInBlink === 0;

    // 2. Talking mouth movement (toggles open/closed every 2 frames while speech is active)
    const isTalking = (Math.floor(frameIndex / 2) % 2) === 0;

    // 3. Camera choreograph: Smooth pan and subtle push-in zoom
    const progress = totalFrames > 1 ? frameIndex / (totalFrames - 1) : 0;
    const camDir = scene.cameraDirection || 'pan_right';

    let zoom = 1.0 + (progress * 0.08); // Subtle 8% push-in
    let camPanX = 0;
    if (camDir === 'pan_right') {
      camPanX = -progress * 35;
    } else if (camDir === 'pan_left') {
      camPanX = progress * 35;
    }

    // 4. Background Environment
    const bgSvg = SceneEngine.renderBackground(scene.setting || 'forest_clearing', progress);

    // 5. Render Characters defined in scene
    let charactersSvg = '';
    const charActions = scene.characterActions || [
      { characterType: 'monkey', pose: 'walking', mood: 'curious', x: 260, y: 740, scale: 1.0, facing: 'right' }
    ];

    for (const act of charActions) {
      charactersSvg += CharacterEngine.renderCharacter({
        type: act.characterType || 'monkey',
        name: act.characterName || null,
        x: act.x || 360,
        y: act.y || 740,
        scale: act.scale || 1.0,
        facing: act.facing || 'right',
        pose: act.pose || 'standing',
        mood: act.mood || 'happy',
        isBlink: isBlink,
        isTalking: isTalking,
        animCycle: animPhase,
        heldProp: act.heldProp || null
      });
    }

    // 6. Standalone Props in scene
    let propsSvg = '';
    if (scene.props && Array.isArray(scene.props)) {
      for (const prop of scene.props) {
        propsSvg += SceneEngine.renderProp(prop.name, prop.x || 480, prop.y || 820, prop.scale || 1.0);
      }
    }

    // 7. Compose Full Frame SVG
    return `
      <svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280">
        <!-- Camera Viewport Group with dynamic Pan & Zoom -->
        <g transform="translate(360, 640) scale(${zoom}) translate(-360, -640) translate(${camPanX}, 0)">
          <!-- Background Environment -->
          ${bgSvg}

          <!-- Scene Props -->
          ${propsSvg}

          <!-- Animated Characters -->
          ${charactersSvg}
        </g>
      </svg>
    `;
  }

  /**
   * Render an animated scene clip (frame-by-frame) and compile with FFmpeg
   */
  static async renderAnimatedSceneClip({
    scene,
    story,
    audioPath,
    duration,
    outputClipPath,
    tempDir,
    onProgress,
  }) {
    MemoryGuard.assertSafeHeadroom(`Animated Scene ${scene.sceneNumber}`);

    if (scene.imageProvider === 'blender3d') {
      return BlenderMovieEngine.renderSceneClip({
        scene,
        story,
        audioPath,
        duration,
        outputClipPath,
        tempDir: tempDir || path.dirname(outputClipPath),
        onProgress,
      });
    }

    if (scene.imagePath && fs.existsSync(scene.imagePath)) {
      return this.renderIllustratedSceneClip({ scene, audioPath, duration, outputClipPath, onProgress });
    }

    const fps = 8; // 8 FPS gives classic cartoon timing while rendering 3x faster on CPU
    const totalFrames = Math.max(fps, Math.ceil(duration * fps));
    const sceneFramesDir = path.join(tempDir, `scene_${scene.sceneNumber}_frames`);
    
    if (!fs.existsSync(sceneFramesDir)) {
      fs.mkdirSync(sceneFramesDir, { recursive: true });
    }

    console.log(`[AnimationEngine] Rendering ${totalFrames} frames for Scene ${scene.sceneNumber} (${duration.toFixed(2)}s @ ${fps} fps)...`);

    // Render each frame to PNG
    for (let f = 0; f < totalFrames; f++) {
      const svg = this.renderFrameSvg({
        scene,
        story,
        frameIndex: f,
        totalFrames,
        fps
      });

      const resvg = new Resvg(svg, {
        fitTo: { mode: 'width', value: 720 },
      });
      const pngBuffer = resvg.render().asPng();
      const framePath = path.join(sceneFramesDir, `frame_${String(f + 1).padStart(4, '0')}.png`);
      fs.writeFileSync(framePath, pngBuffer);
      if (onProgress) onProgress((f + 1) / totalFrames);
    }

    // Compile frames into H.264 MP4 clip with audio
    const ffmpegPath = FfmpegUtils.getFfmpegPath();
    const framePattern = path.join(sceneFramesDir, 'frame_%04d.png').replace(/\\/g, '/');

    const args = [
      '-y',
      '-framerate', String(fps),
      '-i', framePattern,
      '-i', audioPath,
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-r', '30',
      '-t', duration.toFixed(2),
      '-shortest',
      outputClipPath
    ];

    await new Promise((resolve, reject) => {
      const proc = spawn(ffmpegPath, args);
      let errStr = '';
      proc.stderr.on('data', (d) => errStr += d.toString());
      proc.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputClipPath)) {
          resolve();
        } else {
          reject(new Error(`FFmpeg scene animation compile failed (code ${code}): ${errStr.slice(-250)}`));
        }
      });
      proc.on('error', reject);
    });

    // Cleanup individual frames after successful compilation to preserve disk & memory
    try {
      fs.rmSync(sceneFramesDir, { recursive: true, force: true });
    } catch (e) {}

    console.log(`[AnimationEngine] Compiled animated Scene ${scene.sceneNumber} clip: ${path.basename(outputClipPath)}`);
    return outputClipPath;
  }

  static async renderIllustratedSceneClip({ scene, audioPath, duration, outputClipPath, onProgress }) {
    if (!fs.existsSync(scene.imagePath)) {
      throw new Error(`Scene ${scene.sceneNumber} illustration is missing: ${scene.imagePath}`);
    }
    const pan = scene.cameraDirection === 'pan_left' ? 0.45
      : scene.cameraDirection === 'pan_right' ? -0.45 : 0;
    const seconds = Math.max(duration, 1);
    const filter = [
      'scale=720:1280:force_original_aspect_ratio=increase',
      'crop=720:1280',
      `zoompan=z='min(1+on*${(0.08 / (seconds * 30)).toFixed(8)},1.08)':x='iw/2-(iw/zoom/2)+(${pan}*(iw-iw/zoom)*on/${(seconds * 30).toFixed(2)})':y='ih/2-(ih/zoom/2)':d=1:s=720x1280:fps=30`,
      'eq=contrast=1.04:brightness=0.01:saturation=1.10',
      'format=yuv420p',
    ].join(',');
    const args = [
      '-y',
      '-loop', '1',
      '-framerate', '30',
      '-i', scene.imagePath,
      '-i', audioPath,
      '-vf', filter,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-t', duration.toFixed(2),
      '-shortest',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '22',
      '-pix_fmt', 'yuv420p',
      '-r', '30',
      '-c:a', 'aac',
      '-b:a', '128k',
      outputClipPath,
    ];
    await new Promise((resolve, reject) => {
      const proc = spawn(FfmpegUtils.getFfmpegPath(), args);
      let stderr = '';
      proc.stderr.on('data', (data) => { stderr += data.toString(); });
      proc.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputClipPath)) resolve();
        else reject(new Error(`FFmpeg illustrated scene render failed (code ${code}): ${stderr.slice(-500)}`));
      });
      proc.on('error', reject);
    });
    if (onProgress) onProgress(1);
    return outputClipPath;
  }
}

module.exports = AnimationEngine;
