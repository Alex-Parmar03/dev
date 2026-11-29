const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const MemoryGuard = require('./memoryGuard');
const FfmpegUtils = require('./ffmpegUtils');

const MIN_FREE_MEMORY_MB = 1024;
const EMERGENCY_FREE_MEMORY_MB = 512;
const RENDER_FPS = 8;
const RENDER_WIDTH = 360;
const RENDER_HEIGHT = 640;
const BLENDER_THREADS = 2;
const BLENDER_TIMEOUT_MS = 20 * 60 * 1000;

function findBlenderExecutable() {
  const candidates = [
    process.env.BLENDER_PATH,
    'C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe',
    'C:\\Program Files\\Blender Foundation\\Blender 4.5\\blender.exe',
    'C:\\Program Files\\Blender Foundation\\Blender 4.4\\blender.exe',
    'C:\\Program Files\\Blender Foundation\\Blender 4.3\\blender.exe',
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

function runBoundedProcess(command, args, label, timeoutMs, onStdoutLine) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true });
    let stderr = '';
    let stdout = '';
    let stdoutRemainder = '';
    let failure = null;
    let settled = false;
    const timer = setInterval(() => {
      const memory = MemoryGuard.getStats();
      if (memory.freeMB < EMERGENCY_FREE_MEMORY_MB && !failure) {
        failure = new Error(`${label} stopped to protect the PC: only ${memory.freeMB} MB free RAM remains.`);
        child.kill();
      }
    }, 1000);
    const deadline = setTimeout(() => {
      if (!failure) failure = new Error(`${label} timed out after ${Math.round(timeoutMs / 60000)} minutes.`);
      child.kill();
    }, timeoutMs);

    function finish(error, result) {
      if (settled) return;
      settled = true;
      clearInterval(timer);
      clearTimeout(deadline);
      if (error) reject(error);
      else resolve(result);
    }

    child.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      stdout = (stdout + text).slice(-20000);
      if (onStdoutLine) {
        const lines = (stdoutRemainder + text).split(/\r?\n/);
        stdoutRemainder = lines.pop() || '';
        lines.forEach(onStdoutLine);
      }
    });
    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk.toString()).slice(-20000);
    });
    child.on('error', (error) => finish(new Error(`${label} could not start: ${error.message}`)));
    child.on('close', (code, signal) => {
      if (failure) {
        finish(failure);
      } else if (code !== 0) {
        finish(new Error(`${label} failed (exit ${code}${signal ? `, ${signal}` : ''}). ${stderr.trim().slice(-3000)}`));
      } else {
        finish(null, { stdout, stderr });
      }
    });
  });
}

class BlenderMovieEngine {
  static getStatus() {
    const executable = findBlenderExecutable();
    const memory = MemoryGuard.getStats();
    return {
      installed: Boolean(executable),
      executable,
      freeMemoryMB: memory.freeMB,
      minimumFreeMemoryMB: MIN_FREE_MEMORY_MB,
      memoryEligible: memory.freeMB >= MIN_FREE_MEMORY_MB,
      ready: Boolean(executable) && memory.freeMB >= MIN_FREE_MEMORY_MB,
      renderer: 'Blender Eevee Next procedural meshes (render compatibility not benchmarked)',
      qualityProfile: 'Low-memory 3D',
      renderResolution: `${RENDER_WIDTH}x${RENDER_HEIGHT}`,
      renderFps: RENDER_FPS,
      blenderThreads: BLENDER_THREADS,
    };
  }

  static assertSafeToRender() {
    const status = this.getStatus();
    if (!status.installed) {
      throw new Error('Blender is not installed. Install Blender 4.3 or newer before starting a 3D movie render.');
    }
    if (!status.memoryEligible) {
      throw new Error(`3D rendering is paused to protect this PC: ${status.freeMemoryMB} MB RAM is free; at least ${MIN_FREE_MEMORY_MB} MB is required. Close other applications and retry.`);
    }
    return status;
  }

  static async renderSceneClip({ scene, story, audioPath, duration, outputClipPath, tempDir, onProgress }) {
    const status = this.assertSafeToRender();
    if (!fs.existsSync(audioPath)) throw new Error(`Scene narration audio is missing: ${audioPath}`);
    const scriptPath = path.resolve(__dirname, '..', 'tools', 'blender_render_scene.py');
    if (!fs.existsSync(scriptPath)) throw new Error(`Blender scene script is missing: ${scriptPath}`);

    const sceneNumber = scene.sceneNumber;
    const frameCount = Math.max(24, Math.ceil(duration * RENDER_FPS));
    const frameDir = path.join(tempDir, `blender_scene_${sceneNumber}_frames`);
    const payloadPath = path.join(tempDir, `blender_scene_${sceneNumber}_input.json`);
    const manifestPath = path.join(tempDir, `scene_${sceneNumber}_blender_manifest.json`);
    fs.mkdirSync(frameDir, { recursive: true });

    const payload = {
      scene,
      characters: (story.characters || []).map((character) => ({
        id: character.id,
        type: String(character.type || '').toLowerCase(),
        name: character.name || character.type,
        description: character.description || '',
      })),
      frameCount,
      fps: RENDER_FPS,
      threads: BLENDER_THREADS,
      width: RENDER_WIDTH,
      height: RENDER_HEIGHT,
      frameDir,
      manifestPath,
    };
    fs.writeFileSync(payloadPath, JSON.stringify(payload, null, 2), 'utf8');

    await runBoundedProcess(status.executable, [
      '--background',
      '--factory-startup',
      '--threads',
      String(BLENDER_THREADS),
      '--python',
      scriptPath,
      '--',
      payloadPath,
    ], `Blender scene ${sceneNumber}`, BLENDER_TIMEOUT_MS, (line) => {
      const match = line.match(/^BLENDER_FRAME_PROGRESS\s+(\d+)\/(\d+)$/);
      if (match && onProgress) {
        onProgress(Math.min(1, Number(match[1]) / Number(match[2])));
      }
    });

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.renderedFrames !== frameCount || !Array.isArray(manifest.characters) ||
        manifest.characters.length === 0 || !Array.isArray(manifest.animationActions)) {
      throw new Error(`Blender scene ${sceneNumber} did not produce the required animation manifest.`);
    }
    for (let frame = 1; frame <= frameCount; frame++) {
      const framePath = path.join(frameDir, `frame_${String(frame).padStart(4, '0')}.png`);
      if (!fs.existsSync(framePath) || fs.statSync(framePath).size < 1000) {
        throw new Error(`Blender scene ${sceneNumber} is incomplete: frame ${frame} is missing or invalid.`);
      }
    }

    const ffmpegArgs = [
      '-y',
      '-framerate', String(RENDER_FPS),
      '-start_number', '1',
      '-i', path.join(frameDir, 'frame_%04d.png'),
      '-i', audioPath,
      '-vf', `scale=720:1280:flags=bicubic,setsar=1,format=yuv420p`,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-r', '30',
      '-t', Number(duration).toFixed(2),
      '-shortest',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '25',
      '-c:a', 'aac',
      '-b:a', '128k',
      outputClipPath,
    ];
    await runBoundedProcess(FfmpegUtils.getFfmpegPath(), ffmpegArgs, `Scene ${sceneNumber} H.264 encode`, BLENDER_TIMEOUT_MS);
    if (!fs.existsSync(outputClipPath) || fs.statSync(outputClipPath).size < 10000) {
      throw new Error(`Scene ${sceneNumber} did not produce a valid MP4 clip.`);
    }

    fs.rmSync(frameDir, { recursive: true, force: true });
    fs.rmSync(payloadPath, { force: true });
    scene.blenderManifest = path.basename(manifestPath);
    scene.renderEngine = 'blender-procedural-3d';
    scene.renderedFrames = frameCount;
    return outputClipPath;
  }
}

module.exports = BlenderMovieEngine;
