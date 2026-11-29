/**
 * QUALITY CONTROL VALIDATOR (Pre-Export Quality Gate)
 * Ensures every generated YouTube Short meets strict production standards
 * before completing the job.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const FfmpegUtils = require('./ffmpegUtils');

class QcValidator {
  /**
   * Run full pre-export verification checklist
   */
  static validateProject({ projectDir, story, targetDuration, finalVideoPath, enableSubtitles = true }) {
    console.log(`[QcValidator] Running 9-Point Quality Control Gate for: ${path.basename(projectDir)}...`);
    const report = {
      passed: true,
      checks: [],
      errors: []
    };

    function addCheck(name, pass, detail) {
      report.checks.push({ name, pass, detail });
      if (!pass) {
        report.passed = false;
        report.errors.push(`[${name}] ${detail}`);
        console.error(`[QcValidator] FAILED: ${name} - ${detail}`);
      } else {
        console.log(`[QcValidator] PASSED: ${name} - ${detail}`);
      }
    }

    // Check 1: Final MP4 file exists and size is valid (> 500 KB)
    const videoExists = fs.existsSync(finalVideoPath);
    let videoSize = 0;
    if (videoExists) {
      videoSize = fs.statSync(finalVideoPath).size;
    }
    addCheck('MP4 File Integrity', videoExists && videoSize > 500000, `File exists (${(videoSize / 1024 / 1024).toFixed(2)} MB)`);

    // Check 2: Audio & Video stream verification via FFprobe / FFmpeg
    let hasVideo = false;
    let hasAudio = false;
    let actualDuration = 0;
    let hasVerticalVideo = false;
    let hasThirtyFps = false;
    if (videoExists) {
      const ffmpegPath = FfmpegUtils.getFfmpegPath();
      let probeOut = '';
      try {
        probeOut = execSync(`"${ffmpegPath}" -i "${finalVideoPath}"`, { stdio: 'pipe' }).toString();
      } catch (err) {
        // FFmpeg exits with code 1 when only -i is provided
        probeOut = (err.stderr ? err.stderr.toString() : '') + (err.stdout ? err.stdout.toString() : '');
      }

      hasVideo = probeOut.includes('Video: h264');
      hasAudio = probeOut.includes('Audio: aac');
      hasVerticalVideo = /720x1280/.test(probeOut);
      hasThirtyFps = /30 fps/.test(probeOut);

      const durMatch = probeOut.match(/Duration: (\d+):(\d+):(\d+\.\d+)/);
      if (durMatch) {
        actualDuration = parseInt(durMatch[1]) * 3600 + parseInt(durMatch[2]) * 60 + parseFloat(durMatch[3]);
      }
    }
    addCheck('Video Stream (H.264)', hasVideo, 'H.264 vertical stream detected');
    addCheck('Audio Stream (AAC)', hasAudio, 'AAC synchronized audio stream detected');

    addCheck('Vertical 9:16 Video', hasVerticalVideo, '720x1280 vertical video detected');
    addCheck('30 FPS Video', hasThirtyFps, '30 fps output detected');

    // Check 3: Duration matches the selected length closely enough for a Short.
    const tolerance = Math.max(1.75, targetDuration * 0.06);
    const isDurationAcceptable = Math.abs(actualDuration - targetDuration) <= tolerance;
    addCheck('Target Duration Pacing', isDurationAcceptable, `Actual: ${actualDuration.toFixed(2)}s / Target: ${targetDuration}s (tolerance: ±${tolerance.toFixed(2)}s)`);

    // Check 4: All scenes have valid clips
    let allScenesValid = true;
    for (let i = 0; i < story.scenes.length; i++) {
      const clipPath = path.join(projectDir, `clip_${i + 1}.mp4`);
      if (!fs.existsSync(clipPath) || fs.statSync(clipPath).size < 10000) {
        allScenesValid = false;
      }
    }
    addCheck('All Scene Clips Present', allScenesValid, `${story.scenes.length}/${story.scenes.length} scene clips generated`);

    // Check 5: Character presence verified in story
    const hasCharacters = story.characters && story.characters.length >= 1;
    addCheck('Character Consistency', hasCharacters, `${story.characters.length} characters tracked throughout story`);

    if (story.renderEngine === 'blender3d') {
      let allBlenderScenesValid = true;
      const sceneIdentities = new Set();
      const expectedIdentities = new Set(story.characters.slice(0, 3).map((character) =>
        `${String(character.type).toLowerCase()}:${character.name || character.type}`
      ));
      for (const scene of story.scenes) {
        const manifestPath = scene.blenderManifest
          ? path.join(projectDir, path.basename(scene.blenderManifest))
          : null;
        if (scene.imageProvider !== 'blender3d' || !manifestPath || !fs.existsSync(manifestPath)) {
          allBlenderScenesValid = false;
          continue;
        }
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
          const stableIds = new Set((manifest.characters || []).map((character) => character.stableId));
          const valid = manifest.engine === 'blender-procedural-3d' &&
            manifest.sceneNumber === scene.sceneNumber &&
            manifest.renderedFrames === scene.renderedFrames &&
            manifest.renderedFrames > 1 &&
            manifest.cameraKeyframes >= 2 &&
            manifest.characters.length > 0 &&
            manifest.characters.every((character) => expectedIdentities.has(character.stableId)) &&
            manifest.animationActions.length > 0 &&
            manifest.animationActions.every((action) => action.keyframes >= 3 && stableIds.has(action.character));
          if (!valid) allBlenderScenesValid = false;
          for (const stableId of stableIds) sceneIdentities.add(stableId);
        } catch (error) {
          allBlenderScenesValid = false;
        }
      }
      const allStoryCharactersRendered = Array.from(expectedIdentities).every((identity) => sceneIdentities.has(identity));
      addCheck(
        'Rendered Blender 3D Scenes',
        allBlenderScenesValid && allStoryCharactersRendered,
        `${story.scenes.length} scenes have Blender animation manifests and stable character identities`
      );
    }

    const generatedScenes = story.scenes.filter((scene) => scene.imagePath && fs.existsSync(scene.imagePath));
    if (generatedScenes.length > 0) {
      const uniqueHashes = new Set(generatedScenes.map((scene) => scene.imageSha256));
      const uniqueCompositions = new Set(generatedScenes.map((scene) => scene.compositionKey));
      const validImages = generatedScenes.every((scene) => {
        if (!scene.imagePath || !fs.existsSync(scene.imagePath)) return false;
        const image = fs.readFileSync(scene.imagePath);
        if (image.length < 24) return false;
        if (!image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return false;
        const width = image.readUInt32BE(16);
        const height = image.readUInt32BE(20);
        return width > 0 && height > width && Math.abs(width / height - 9 / 16) < 0.02;
      });
      addCheck('Scene Images Valid', validImages, `${generatedScenes.length} generated scene PNGs are readable`);
      addCheck('Scene Artwork Is Distinct', uniqueHashes.size === generatedScenes.length, `${uniqueHashes.size}/${generatedScenes.length} unique image hashes`);
      addCheck('Scene Composition Prompts Differ', uniqueCompositions.size === generatedScenes.length, `${uniqueCompositions.size}/${generatedScenes.length} distinct composition prompts`);
    }

    // Check 6: Subtitles file validity (if enabled)
    if (enableSubtitles) {
      const assPath = path.join(projectDir, 'subtitles.ass');
      const srtPath = path.join(projectDir, 'subtitles.srt');
      const hasSubs = fs.existsSync(assPath) || fs.existsSync(srtPath);
      let subtitleStyleValid = false;
      if (fs.existsSync(assPath)) {
        const ass = fs.readFileSync(assPath, 'utf8');
        subtitleStyleValid = /Style: ShortsDefault,Arial,(18|20|22),/.test(ass) &&
          /Style: StoryLabel,Arial,(18|20)/.test(ass);
      }
      addCheck('Subtitles Readable', hasSubs && subtitleStyleValid, 'Two-line white captions and restrained story labels are present');
    }

    if (!report.passed) {
      throw new Error(`Quality Control Gate Failed: ${report.errors.join('; ')}`);
    }

    console.log(`[QcValidator] ALL QUALITY CONTROL CHECKS PASSED SUCCESSFULLY!`);
    return report;
  }
}

module.exports = QcValidator;
