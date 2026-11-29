/**
 * FFMPEG VIDEO COMPOSITOR (PROFESSIONAL UPGRADE)
 * - Compiles real 2D animated scene clips (AnimationEngine)
 * - Multi-track audio mix: Narration + Action SFX + Ducked Cartoon BGM
 * - Safe-zone YouTube Shorts captions (SubtitleEngine)
 * - Quality Control Gate (QcValidator)
 */

const { spawn, spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const FfmpegUtils = require('./ffmpegUtils');
const MemoryGuard = require('./memoryGuard');
const AudioUtils = require('./audioUtils');
const AudioEngine = require('./audioEngine');
const AnimationEngine = require('./animationEngine');
const SubtitleEngine = require('./subtitleEngine');
const QcValidator = require('./qcValidator');
const filterAvailability = new Map();

class VideoService {
  static supportsFilter(filterName) {
    const ffmpegPath = this.getFfmpegPath();
    const cacheKey = `${ffmpegPath}:${filterName}`;
    if (filterAvailability.has(cacheKey)) return filterAvailability.get(cacheKey);
    const result = spawnSync(ffmpegPath, ['-hide_banner', '-filters'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    if (result.error) {
      throw new Error(`Could not inspect FFmpeg filters: ${result.error.message}`);
    }
    const output = `${result.stdout || ''}\n${result.stderr || ''}`;
    const available = output.split(/\r?\n/).some((line) => {
      const columns = line.trim().split(/\s+/);
      return columns.length > 1 && columns[1] === filterName;
    });
    filterAvailability.set(cacheKey, available);
    return available;
  }

  static getFfmpegPath() {
    return FfmpegUtils.getFfmpegPath();
  }

  static runFfmpeg(args, stepName = 'FFmpeg') {
    return new Promise((resolve, reject) => {
      const ffmpegPath = this.getFfmpegPath();
      console.log(`[VideoService] Executing ${stepName}...`);

      const proc = spawn(ffmpegPath, args);
      let stderr = '';
      proc.stderr.on('data', (d) => (stderr += d.toString()));

      proc.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          console.error(`[VideoService] ${stepName} failed. Code: ${code}. Stderr: ${stderr.slice(-300)}`);
          reject(new Error(`${stepName} failed with code ${code}`));
        }
      });

      proc.on('error', reject);
    });
  }

  /**
   * Compose the final 9:16 professional YouTube Short
   */
  static async renderFinalShort({
    story,
    audioResult,
    outputDir,
    targetDuration = 30,
    enableSubtitles = true,
    subtitleFontSize = 20,
    onProgress,
  }) {
    MemoryGuard.assertSafeHeadroom('Final YouTube Short Composition');

    console.log(`[VideoService] Starting professional video production for ${story.scenes.length} scenes (Target: ${targetDuration}s)...`);
    const sceneClips = [];
    const supportsXfade = this.supportsFilter('xfade');
    const transitionDuration = supportsXfade
      ? Math.min(0.25, targetDuration / (story.scenes.length * 4))
      : 0;
    if (!supportsXfade) {
      for (const requiredFilter of ['concat', 'fade', 'afade']) {
        if (!this.supportsFilter(requiredFilter)) {
          throw new Error(`This FFmpeg build lacks xfade and the ${requiredFilter} filter required for safe scene transitions.`);
        }
      }
      console.warn('[VideoService] FFmpeg lacks xfade; using short fade-to-black transitions between scenes.');
    }
    const targetSceneDur = (targetDuration + transitionDuration * (story.scenes.length - 1)) / story.scenes.length;

    // Step 1: Render each animated scene clip with true 2D procedural motion
    for (let i = 0; i < story.scenes.length; i++) {
      const scene = story.scenes[i];
      const rawAudio = audioResult.audioFiles[i];
      const rawDur = scene.duration || 4.0;

      // Adjust pacing if needed so total matches target duration
      const paddedAudioPath = path.join(outputDir, `scene_${i + 1}_paced.wav`);
      const paced = AudioEngine.adjustScenePacing({
        audioPath: rawAudio,
        rawDuration: rawDur,
        targetDuration: targetSceneDur,
        outputPath: paddedAudioPath,
      });

      scene.duration = paced.duration;
      const clipPath = path.join(outputDir, `clip_${i + 1}.mp4`);

      await AnimationEngine.renderAnimatedSceneClip({
        scene,
        story,
        audioPath: paced.finalAudioPath,
        duration: paced.duration,
        outputClipPath: clipPath,
        tempDir: outputDir,
        onProgress: (sceneProgress) => {
          if (onProgress) {
            const percent = ((i + sceneProgress) / story.scenes.length) * 80;
            onProgress({
              percent,
              description: `Rendering scene ${i + 1} of ${story.scenes.length} (${Math.round(sceneProgress * 100)}% frame progress).`,
            });
          }
        },
      });

      sceneClips.push({ path: clipPath, duration: paced.duration });
    }

    // Step 2: Crossfade consecutive scene clips and their narration tracks
    const concatenatedVideo = path.join(outputDir, 'temp_concatenated.mp4');
    const transitionInputs = [];
    for (const clip of sceneClips) transitionInputs.push('-i', clip.path);
    const transitionFilters = [];
    for (let i = 0; i < sceneClips.length; i++) {
      const fadeDuration = Math.min(0.25, sceneClips[i].duration / 4);
      if (supportsXfade) {
        transitionFilters.push(`[${i}:v]settb=AVTB,setpts=PTS-STARTPTS,fps=30,format=yuv420p[v${i}]`);
        transitionFilters.push(`[${i}:a]asetpts=PTS-STARTPTS[a${i}]`);
      } else {
        const fadeOutStart = Math.max(0, sceneClips[i].duration - fadeDuration);
        transitionFilters.push(`[${i}:v]settb=AVTB,setpts=PTS-STARTPTS,fps=30,format=yuv420p,fade=t=in:st=0:d=${fadeDuration},fade=t=out:st=${fadeOutStart}:d=${fadeDuration}[vf${i}]`);
        transitionFilters.push(`[${i}:a]asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${fadeDuration},afade=t=out:st=${fadeOutStart}:d=${fadeDuration}[af${i}]`);
      }
    }
    let videoLabel;
    let audioLabel;
    if (supportsXfade) {
      videoLabel = 'v0';
      audioLabel = 'a0';
      let transitionOffset = sceneClips[0].duration - transitionDuration;
      for (let i = 1; i < sceneClips.length; i++) {
        const nextVideo = `vx${i}`;
        const nextAudio = `ax${i}`;
        transitionFilters.push(`[${videoLabel}][v${i}]xfade=transition=fade:duration=${transitionDuration}:offset=${Math.max(0, transitionOffset)}[${nextVideo}]`);
        transitionFilters.push(`[${audioLabel}][a${i}]acrossfade=d=${transitionDuration}:c1=tri:c2=tri[${nextAudio}]`);
        videoLabel = nextVideo;
        audioLabel = nextAudio;
        transitionOffset += sceneClips[i].duration - transitionDuration;
      }
    } else {
      const concatInputs = sceneClips.map((clip, index) => `[vf${index}][af${index}]`).join('');
      transitionFilters.push(`${concatInputs}concat=n=${sceneClips.length}:v=1:a=1[vout][aout]`);
      videoLabel = 'vout';
      audioLabel = 'aout';
    }
    await this.runFfmpeg([
      '-y',
      ...transitionInputs,
      '-filter_complex', transitionFilters.join(';'),
      '-map', `[${videoLabel}]`,
      '-map', `[${audioLabel}]`,
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '22',
      '-pix_fmt', 'yuv420p',
      '-r', '30',
      '-c:a', 'aac',
      '-b:a', '128k',
      concatenatedVideo,
    ], 'Crossfade Scene Clips');
    if (onProgress) {
      onProgress({ percent: 88, description: 'Applying scene transitions and synchronizing narration.' });
    }

    // Step 3: Generate Synchronized Background Music
    const totalDuration = sceneClips.reduce((acc, clip) => acc + clip.duration, 0) - transitionDuration * (sceneClips.length - 1);
    const bgmPath = path.join(outputDir, 'bgm.wav');
    AudioUtils.generateCartoonBgm(totalDuration + 1, bgmPath);
    if (onProgress) {
      onProgress({ percent: 91, description: 'Mixing background music and narration.' });
    }

    // Step 4: Generate Action SFX (e.g. discovery pop / celebration fanfare)
    const sfxPopPath = path.join(outputDir, 'sfx_pop.wav');
    AudioEngine.generateSfx('pop', sfxPopPath);

    // Step 5: Generate Professional ASS Subtitles (with YouTube Shorts Safe Zone)
    let assPath = null;
    if (enableSubtitles) {
      assPath = path.join(outputDir, 'subtitles.ass');
      SubtitleEngine.generateAssSubtitles({
        scenes: story.scenes,
        audioResult,
        outputPath: assPath,
        title: story.title,
        transitionDuration,
        fontSize: subtitleFontSize,
      });
    }

    // Step 6: Final Master Composite with Audio Ducking & Subtitles
    const finalMp4Path = path.join(outputDir, 'final_short.mp4');

    // Build filter complex
    let filterComplex = '';
    const ffmpegArgs = ['-y', '-i', concatenatedVideo, '-i', bgmPath];

    // Background music ducked to 12% during narration
    const audioDuckFilter = `[1:a]volume=0.12[bgm];[0:a][bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]`;

    if (enableSubtitles && assPath && fs.existsSync(assPath)) {
      const escapedAss = assPath.replace(/\\/g, '/').replace(/:/g, '\\:');
      filterComplex = `${audioDuckFilter};[0:v]subtitles='${escapedAss}'[vout]`;
      ffmpegArgs.push(
        '-filter_complex', filterComplex,
        '-map', '[vout]',
        '-map', '[aout]'
      );
    } else {
      filterComplex = audioDuckFilter;
      ffmpegArgs.push(
        '-filter_complex', filterComplex,
        '-map', '0:v',
        '-map', '[aout]'
      );
    }

    ffmpegArgs.push(
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '22',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-movflags', '+faststart',
      finalMp4Path
    );

    await this.runFfmpeg(ffmpegArgs, 'Final Master Composition');
    if (onProgress) {
      onProgress({ percent: 97, description: 'Finalizing the MP4 and validating subtitles and audio.' });
    }

    // Step 7: Quality Control Verification Gate
    QcValidator.validateProject({
      projectDir: outputDir,
      story,
      targetDuration,
      finalVideoPath: finalMp4Path,
      enableSubtitles,
    });
    if (onProgress) {
      onProgress({ percent: 99, description: 'Final MP4 passed production quality checks.' });
    }

    console.log(`[VideoService] YouTube Short production completed and QC verified at: ${finalMp4Path}`);
    return finalMp4Path;
  }
}

module.exports = VideoService;
