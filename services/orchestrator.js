/**
 * STUDIO ORCHESTRATOR (PROFESSIONAL UPGRADE)
 * Sequential execution coordinator with interactive editing support:
 * - Story regeneration
 * - Individual scene regeneration
 * - Persistent production history
 * - RAM safety checks
 */

const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const MemoryGuard = require('./memoryGuard');
const StoryEngine = require('./storyEngine');
const PiperService = require('./piperService');
const AnimationEngine = require('./animationEngine');
const VideoService = require('./videoService');
const ImageService = require('./imageService');
const IllustrationPrompts = require('./illustrationPrompts');
const BlenderMovieEngine = require('./blenderMovieEngine');
const { Resvg } = require('@resvg/resvg-js');

class Orchestrator extends EventEmitter {
  constructor() {
    super();
    this.jobs = new Map();
    this.queue = [];
    this.isProcessing = false;
    this.outputBaseDir = path.resolve(__dirname, '..', 'output');
    this.historyFile = path.join(this.outputBaseDir, 'history.json');

    if (!fs.existsSync(this.outputBaseDir)) {
      fs.mkdirSync(this.outputBaseDir, { recursive: true });
    }

    this.loadHistory();
  }

  loadHistory() {
    try {
      if (fs.existsSync(this.historyFile)) {
        const data = JSON.parse(fs.readFileSync(this.historyFile, 'utf8'));
        for (const item of data) {
          this.jobs.set(item.id, item);
        }
      }
    } catch (e) {
      console.warn('[Orchestrator] Could not load history:', e.message);
    }
  }

  saveHistory() {
    try {
      const list = Array.from(this.jobs.values())
        .filter((j) => j.status === 'COMPLETED')
        .slice(0, 30);
      fs.writeFileSync(this.historyFile, JSON.stringify(list, null, 2), 'utf8');
    } catch (e) {}
  }

  createJob({
    topic,
    language = 'en',
    category = 'fable',
    artStyle = 'cinematic_storybook',
    imageProvider = 'cinematic_storybook',
    videoEngine = '2d_illustrated',
    characterChoice = 'auto',
    durationSec = 30,
    enableSubtitles = true,
    subtitleFontSize = 20
  }) {
    const id = 'short_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    const job = {
      id,
      topic: topic.trim(),
      language,
      category,
      artStyle,
      imageProvider,
      videoEngine,
      characterChoice,
      durationSec: parseInt(durationSec, 10) || 30,
      enableSubtitles: enableSubtitles !== false,
      subtitleFontSize,
      status: 'QUEUED',
      currentStep: 0,
      totalSteps: 5,
      progressPercent: 0,
      stepDescription: 'Queued for sequential processing...',
      createdAt: new Date().toISOString(),
      story: null,
      videoUrl: null,
      thumbnailUrl: null,
      qcReport: null,
      error: null,
    };

    this.jobs.set(id, job);
    this.queue.push(id);
    console.log(`[Orchestrator] Created new production job: ${id} ("${topic}")`);

    this.processNext();
    return job;
  }

  getJob(id) {
    return this.jobs.get(id);
  }

  getAllJobs() {
    return Array.from(this.jobs.values()).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
  }

  updateJob(id, updates) {
    const job = this.jobs.get(id);
    if (!job) return;
    Object.assign(job, updates);
    this.emit('jobUpdated', job);
    if (job.status === 'COMPLETED') this.saveHistory();
  }

  /**
   * Regenerate story script for an existing job
   */
  async regenerateStory(id) {
    const job = this.jobs.get(id);
    if (!job) throw new Error('Job not found');

    console.log(`[Orchestrator] Regenerating story for job: ${id}...`);
    const newStory = await StoryEngine.generateStory({
      topic: job.topic,
      language: job.language,
      category: job.category,
      durationSec: job.durationSec
    });

    job.story = newStory;
    const projectDir = path.join(this.outputBaseDir, id);
    fs.writeFileSync(path.join(projectDir, 'story.json'), JSON.stringify(newStory, null, 2));
    this.updateJob(id, { story: newStory });
    return newStory;
  }

  async regenerateSceneImage(id, sceneNumber) {
    const job = this.jobs.get(id);
    if (!job) throw new Error('Job not found');
    if (job.status !== 'COMPLETED') throw new Error('Images can only be regenerated for completed productions.');
    if (!['cinematic_storybook', 'comfyui', 'free_pollinations'].includes(job.imageProvider)) {
      throw new Error('Image regeneration requires an illustrated scene provider; legacy vector output is not AI-generated.');
    }
    if (this.isProcessing) throw new Error('Another production is currently rendering. Try again when it finishes.');
    const scene = job.story.scenes.find((item) => item.sceneNumber === sceneNumber);
    if (!scene) throw new Error('Scene not found');

    if (job.imageProvider === 'comfyui') {
      const imageStatus = await ImageService.getStatus();
      if (!imageStatus.comfyui || !imageStatus.comfyui.online) {
        throw new Error(`Local ComfyUI is unavailable: ${(imageStatus.comfyui && imageStatus.comfyui.reason) || 'ComfyUI is not ready'}`);
      }
    }
    const projectDir = path.join(this.outputBaseDir, id);
    const imagePath = path.join(projectDir, `scene_${sceneNumber}_art.png`);
    const thumbPath = path.join(projectDir, `scene_${sceneNumber}.png`);
    const tempImage = path.join(projectDir, `scene_${sceneNumber}_replacement.png`);
    const backupImage = path.join(projectDir, `scene_${sceneNumber}_backup.png`);
    const backupThumb = path.join(projectDir, `scene_${sceneNumber}_thumb_backup.png`);
    const finalVideo = path.join(projectDir, 'final_short.mp4');
    const backupVideo = path.join(projectDir, 'final_short_backup.mp4');
    const previousScene = JSON.parse(JSON.stringify(scene));
    const hadVideo = fs.existsSync(finalVideo);

    this.isProcessing = true;
    this.updateJob(id, { status: 'PROCESSING', stepDescription: `Regenerating scene ${sceneNumber} and re-rendering the final video...` });
    try {
      const generated = await ImageService.generateSceneImage({
        scene,
        story: job.story,
        artStyle: job.artStyle,
        outputPath: tempImage,
      });
      if (job.story.scenes.some((other) => other !== scene && other.imageSha256 === generated.sha256)) {
        throw new Error('The regenerated illustration matches another scene; try again for a distinct composition.');
      }

      fs.copyFileSync(imagePath, backupImage);
      fs.copyFileSync(thumbPath, backupThumb);
      if (hadVideo) fs.copyFileSync(finalVideo, backupVideo);
      fs.copyFileSync(tempImage, imagePath);
      fs.copyFileSync(tempImage, thumbPath);
      Object.assign(scene, {
        imageSha256: generated.sha256,
        imageSeed: generated.seed,
        imagePrompt: generated.prompt,
        characterReferences: generated.characters,
        compositionKey: generated.compositionKey,
      });

      const audioFiles = job.story.scenes.map((item, index) => {
        const audioPath = path.join(projectDir, `scene_${index + 1}.wav`);
        item.duration = PiperService.getWavDuration(audioPath);
        return audioPath;
      });
      await VideoService.renderFinalShort({
        story: job.story,
        audioResult: { audioFiles },
        outputDir: projectDir,
        targetDuration: job.durationSec,
        enableSubtitles: job.enableSubtitles,
        subtitleFontSize: job.subtitleFontSize,
      });
      fs.rmSync(backupImage, { force: true });
      fs.rmSync(backupThumb, { force: true });
      fs.rmSync(backupVideo, { force: true });
      fs.rmSync(tempImage, { force: true });
      fs.writeFileSync(path.join(projectDir, 'story.json'), JSON.stringify(job.story, null, 2));
      this.updateJob(id, { status: 'COMPLETED', progressPercent: 100, stepDescription: 'Scene image regenerated and video re-rendered with QC.' });
      return job;
    } catch (error) {
      if (fs.existsSync(backupImage)) fs.copyFileSync(backupImage, imagePath);
      if (fs.existsSync(backupThumb)) fs.copyFileSync(backupThumb, thumbPath);
      if (hadVideo && fs.existsSync(backupVideo)) fs.copyFileSync(backupVideo, finalVideo);
      Object.assign(scene, previousScene);
      fs.writeFileSync(path.join(projectDir, 'story.json'), JSON.stringify(job.story, null, 2));
      for (const file of [backupImage, backupThumb, backupVideo, tempImage]) {
        if (fs.existsSync(file)) fs.rmSync(file, { force: true });
      }
      this.updateJob(id, { status: 'COMPLETED', stepDescription: 'Image regeneration failed; previous video and artwork were restored.' });
      throw error;
    } finally {
      this.isProcessing = false;
      setTimeout(() => this.processNext(), 1000);
    }
  }

  /**
   * Main sequential pipeline runner
   */
  async processNext() {
    if (this.isProcessing || this.queue.length === 0) return;

    this.isProcessing = true;
    const jobId = this.queue.shift();
    const job = this.jobs.get(jobId);

    console.log(`\n======================================================`);
    console.log(`[Orchestrator] Executing Production Pipeline: ${jobId}`);
    console.log(`======================================================`);

    const projectDir = path.join(this.outputBaseDir, jobId);
    fs.mkdirSync(projectDir, { recursive: true });

    try {
      // Stage 1: Memory Inspection
      this.updateJob(jobId, {
        status: 'PROCESSING',
        currentStep: 1,
        progressPercent: 12,
        stepDescription: 'Verifying system RAM & memory allocation...',
      });
      MemoryGuard.assertSafeHeadroom(`Job ${jobId}`);
      if (job.videoEngine === 'blender3d') BlenderMovieEngine.assertSafeToRender();

      // Stage 2: Professional Story Engine
      this.updateJob(jobId, {
        currentStep: 2,
        progressPercent: 32,
        stepDescription: `Drafting duration-matched story & character choreography (${job.durationSec}s)...`,
      });
      const story = await StoryEngine.generateStory({
        topic: job.topic,
        language: job.language,
        category: job.category,
        durationSec: job.durationSec,
      });
      job.story = story;
      story.renderEngine = job.videoEngine;
      story.characterBible = IllustrationPrompts.buildCharacterBible(story.characters);
      fs.writeFileSync(path.join(projectDir, 'story.json'), JSON.stringify(story, null, 2));

      // Stage 3: Multi-Language Piper TTS Voiceover & Subtitles
      if (job.imageProvider === 'comfyui') {
        const imageStatus = await ImageService.getStatus();
        if (!imageStatus.comfyui || !imageStatus.comfyui.online) {
          throw new Error(`Local ComfyUI is unavailable: ${(imageStatus.comfyui && imageStatus.comfyui.reason) || 'Not running'}. Select Cinematic Storybook Engine for reliable offline rendering.`);
        }
      } else if (!['cinematic_storybook', 'free_pollinations', 'legacy_vector'].includes(job.imageProvider)) {
        throw new Error(`Unsupported image provider "${job.imageProvider}".`);
      }
      this.updateJob(jobId, {
        currentStep: 3,
        progressPercent: 54,
        stepDescription: `Synthesizing narration with local Piper TTS (${job.language.toUpperCase()})...`,
      });
      const audioResult = await PiperService.synthesizeStoryAudio({
        scenes: story.scenes,
        language: job.language,
        outputDir: projectDir,
      });

      // Stage 4: Render Scene Thumbnails for Story Editor
      this.updateJob(jobId, {
        currentStep: 4,
        progressPercent: 72,
        stepDescription: job.imageProvider === 'cinematic_storybook'
          ? 'Rendering original cinematic storybook scene illustrations...'
          : job.imageProvider === 'free_pollinations'
            ? 'Generating free cloud AI diffusion illustrations...'
            : job.imageProvider === 'comfyui'
              ? 'Generating local ComfyUI diffusion illustrations...'
              : 'Rendering legacy vector clipart scenes...',
      });

      const generatedHashes = new Set();
      for (let i = 0; i < story.scenes.length; i++) {
        const scene = story.scenes[i];
        const thumbPath = path.join(projectDir, `scene_${i + 1}.png`);
        if (job.imageProvider !== 'legacy_vector') {
          const imagePath = path.join(projectDir, `scene_${i + 1}_art.png`);
          let generated = await ImageService.generateSceneImage({
            scene,
            story,
            artStyle: job.artStyle,
            outputPath: imagePath,
            provider: job.imageProvider,
          });
          if (generatedHashes.has(generated.sha256)) {
            generated = await ImageService.generateSceneImage({
              scene,
              story,
              artStyle: job.artStyle,
              outputPath: imagePath,
              provider: job.imageProvider,
            });
          }
          if (generatedHashes.has(generated.sha256)) {
            throw new Error(`Scene ${i + 1} image duplicates another scene after regeneration; refusing to export repeated artwork.`);
          }
          generatedHashes.add(generated.sha256);
          fs.copyFileSync(imagePath, thumbPath);
          Object.assign(scene, {
            imagePath,
            imageProvider: generated.provider,
            imageModel: generated.model,
            imageSeed: generated.seed,
            imageSha256: generated.sha256,
            imagePrompt: generated.prompt,
            characterReferences: generated.characters,
            compositionKey: generated.compositionKey,
          });
        } else {
          const previewSvg = AnimationEngine.renderFrameSvg({
            scene,
            story,
            frameIndex: 6,
            totalFrames: 36,
            fps: 12
          });
          const resvg = new Resvg(previewSvg, { fitTo: { mode: 'width', value: 720 } });
          fs.writeFileSync(thumbPath, resvg.render().asPng());
          scene.imageProvider = 'legacy_vector';
          scene.imageQualityLabel = 'Legacy vector illustration (not AI-generated)';
        }
        scene.thumbnail = `/output/${jobId}/scene_${i + 1}.png`;
      }
          scene.imageProvider = 'legacy_vector';
          scene.imageQualityLabel = 'Legacy vector illustration (not AI-generated)';
        }
        scene.thumbnail = `/output/${jobId}/scene_${i + 1}.png`;
      }
      fs.writeFileSync(path.join(projectDir, 'story.json'), JSON.stringify(story, null, 2));

      // Step 5: Real Multi-Frame 2D Animation & Master Compositing
      this.updateJob(jobId, {
        currentStep: 5,
        progressPercent: 88,
        stepDescription: 'Compositing cinematic camera movement, narration, music and captions...',
      });

      const finalVideoPath = await VideoService.renderFinalShort({
        story,
        audioResult,
        outputDir: projectDir,
        targetDuration: job.durationSec,
        enableSubtitles: job.enableSubtitles,
        artStyle: job.artStyle,
        subtitleFontSize: job.subtitleFontSize,
        onProgress: ({ percent, description }) => {
          this.updateJob(jobId, {
            progressPercent: Math.min(98, Math.round(88 + (percent / 100) * 10)),
            stepDescription: description,
          });
        },
      });
      fs.writeFileSync(path.join(projectDir, 'story.json'), JSON.stringify(story, null, 2));

      // Mark Job as Completed
      const relativeVideoUrl = `/output/${jobId}/final_short.mp4`;
      const relativeThumbUrl = job.videoEngine === 'blender3d'
        ? null
        : `/output/${jobId}/scene_1.png`;

      this.updateJob(jobId, {
        status: 'COMPLETED',
        currentStep: 5,
        progressPercent: 100,
        stepDescription: 'YouTube Short successfully generated and QC verified!',
        videoUrl: relativeVideoUrl,
        thumbnailUrl: relativeThumbUrl,
        finalPath: finalVideoPath,
        completedAt: new Date().toISOString(),
      });

      console.log(`[Orchestrator] Completed Job ${jobId} successfully!`);
    } catch (err) {
      console.error(`[Orchestrator] Job ${jobId} failed: ${err.message}`);
      this.updateJob(jobId, {
        status: 'FAILED',
        error: err.message,
        stepDescription: `Production Error: ${err.message}`,
      });
    } finally {
      this.isProcessing = false;
      setTimeout(() => this.processNext(), 1000);
    }
  }
}

module.exports = new Orchestrator();
