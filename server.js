/**
 * ZERO-BUDGET AI YOUTUBE STUDIO - MAIN SERVER (PROFESSIONAL UPGRADE)
 * Express.js backend with local AI orchestration, multi-character scene generation,
 * interactive story editor, and live commercial dashboard.
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const os = require('os');

const config = require('./config/app-config.json');
const MemoryGuard = require('./services/memoryGuard');
const OllamaService = require('./services/ollamaService');
const PiperService = require('./services/piperService');
const VideoService = require('./services/videoService');
const ImageService = require('./services/imageService');
const ImageSettingsService = require('./services/imageSettingsService');
const BlenderMovieEngine = require('./services/blenderMovieEngine');
const ScreenplayEngine = require('./services/screenplayEngine');
const orchestrator = require('./services/orchestrator');

const app = express();
const PORT = process.env.PORT || config.server.port || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

function requireLocalImageSettings(req, res, next) {
  const address = req.socket && req.socket.remoteAddress;
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)) {
    return res.status(403).json({ error: 'Image generation settings can only be changed from this PC.' });
  }
  next();
}

// Serve frontend static assets
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'movie.html'));
});
app.use(express.static(path.join(__dirname, 'public')));

// Serve generated video, audio, and thumbnails output
app.use('/output', express.static(path.join(__dirname, 'output')));

// 1. Health & System Diagnostic Endpoint
app.get('/api/status', async (req, res) => {
  const mem = MemoryGuard.getStats();
  const cpus = os.cpus();
  const cpuName = cpus.length > 0 ? cpus[0].model : 'Unknown';

  const ollamaStatus = await OllamaService.checkStatus();
  const imageStatus = await ImageService.getStatus();
  const piperExe = PiperService.getBinaryPath();
  const hasPiper = fs.existsSync(piperExe);
  const ffmpegPath = VideoService.getFfmpegPath();
  const hasFfmpeg = fs.existsSync(ffmpegPath) || ffmpegPath === 'ffmpeg';

  res.json({
    system: {
      os: `${os.type()} ${os.release()}`,
      cpu: cpuName,
      totalRamGB: mem.totalGB,
      freeRamGB: mem.freeGB,
      usedPercent: mem.usedPercent,
      isMemoryLow: mem.isLow,
    },
    tools: {
      ollama: ollamaStatus,
      images: imageStatus,
      piper: {
        installed: hasPiper,
        path: piperExe,
        voices: PiperService.getAvailableLanguages(),
      },
      ffmpeg: {
        installed: hasFfmpeg,
        path: ffmpegPath,
      },
    },
  });
});

app.get('/api/images/status', async (req, res) => {
  res.json(await ImageService.getStatus());
});

app.get('/api/video3d/status', (req, res) => {
  res.json(BlenderMovieEngine.getStatus());
});

app.get('/api/images/settings', requireLocalImageSettings, async (req, res) => {
  res.json(await ImageSettingsService.getStatus());
});

app.post('/api/images/test-connection', requireLocalImageSettings, async (req, res) => {
  try {
    const status = await ImageSettingsService.testConnection({ url: req.body.url });
    res.status(status.provider.online ? 200 : 503).json({
      success: status.provider.online,
      settings: status.settings,
      provider: status.provider,
      testResult: status.testResult,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/images/test-model', requireLocalImageSettings, async (req, res) => {
  try {
    const testResult = await ImageSettingsService.testModel({
      url: req.body.url,
      checkpoint: req.body.checkpoint,
    });
    res.status(testResult.passed ? 200 : 422).json({
      success: testResult.passed,
      testResult,
      ...(await ImageSettingsService.getStatus()),
    });
  } catch (error) {
    let settings = null;
    try {
      settings = await ImageSettingsService.getStatus();
    } catch (statusError) {
      console.error(`[ImageSettings] Could not load status after test failure: ${statusError.message}`);
    }
    res.status(error.testResult ? 422 : 400).json({
      success: false,
      error: error.message,
      testResult: error.testResult || null,
      ...(settings || {}),
    });
  }
});

app.post('/api/images/enable', requireLocalImageSettings, async (req, res) => {
  try {
    res.json({ success: true, ...(await ImageSettingsService.enable()) });
  } catch (error) {
    res.status(409).json({ success: false, error: error.message });
  }
});

app.post('/api/images/disable', requireLocalImageSettings, async (req, res) => {
  try {
    res.json({ success: true, ...(await ImageSettingsService.disable()) });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 2. Create New Short Generation Job
app.post('/api/create-short', async (req, res) => {
  const {
    topic,
    language: requestedLanguage,
    category = 'fable',
    artStyle = 'cinematic_storybook',
    imageProvider: requestedImageProvider,
    videoEngine: requestedVideoEngine,
    characterChoice = 'auto',
    durationSec = 30,
    enableSubtitles = true,
    subtitleFontSize = 20,
  } = req.body;
  const videoEngine = requestedVideoEngine || (requestedImageProvider ? 'storybook_2d' : 'blender3d');
  const imageProvider = videoEngine === 'blender3d' ? 'blender3d' : requestedImageProvider || 'legacy_vector';

  if (!topic || topic.trim().length === 0) {
    return res.status(400).json({ error: 'Topic is required to generate a Short' });
  }
  const language = requestedLanguage || ScreenplayEngine.detectLanguage(topic);

  const requestedDuration = parseInt(durationSec, 10) || 30;
  const requestedSubtitleSize = parseInt(subtitleFontSize, 10);
  if (![30, 45, 60, 90].includes(requestedDuration)) {
    return res.status(400).json({ error: 'Duration must be 30, 45, 60, or 90 seconds.' });
  }
  if (![18, 20, 22].includes(requestedSubtitleSize)) {
    return res.status(400).json({ error: 'Caption size must be 18, 20, or 22.' });
  }
  if (!PiperService.getAvailableLanguages().includes(language)) {
    return res.status(400).json({ error: `No compatible local Piper voice is installed for "${language}".` });
  }
  if (!['blender3d', 'comfyui', 'legacy_vector'].includes(imageProvider)) {
    return res.status(400).json({ error: 'The requested video rendering provider is unsupported.' });
  }
  if (videoEngine === 'blender3d') {
    try {
      BlenderMovieEngine.assertSafeToRender();
    } catch (error) {
      return res.status(503).json({ error: error.message, rendererStatus: BlenderMovieEngine.getStatus() });
    }
  } else if (videoEngine !== 'storybook_2d') {
    return res.status(400).json({ error: `Unsupported video engine "${videoEngine}".` });
  }
  if (videoEngine === 'storybook_2d' && imageProvider === 'comfyui') {
    const imageStatus = await ImageService.getStatus();
    if (!imageStatus.localImageGenerationEnabled) {
      return res.status(503).json({
        error: `Local cinematic illustration generation is not ready: ${imageStatus.comfyui.reason || 'ComfyUI is unavailable'}. Configure and performance-test a compatible local model, or explicitly select Legacy vector (not AI artwork).`,
        imageStatus,
      });
    }
  }

  const job = orchestrator.createJob({
    topic: topic.trim(),
    language,
    category,
    artStyle,
    characterChoice,
    imageProvider,
    videoEngine,
    durationSec: requestedDuration,
    subtitleFontSize: requestedSubtitleSize,
    enableSubtitles: enableSubtitles !== false,
  });

  res.json({
    success: true,
    message: 'Job submitted to memory-safe sequential queue',
    job,
  });
});

// 3. Poll Specific Job Status
app.get('/api/jobs/:id', (req, res) => {
  const job = orchestrator.getJob(req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }
  res.json(job);
});

// 4. List All Jobs
app.get('/api/jobs', (req, res) => {
  res.json(orchestrator.getAllJobs());
});

// 5. Regenerate Story Script for an Existing Job
app.post('/api/jobs/:id/regenerate-story', async (req, res) => {
  try {
    const newStory = await orchestrator.regenerateStory(req.params.id);
    res.json({ success: true, story: newStory });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/jobs/:id/scenes/:sceneNumber/regenerate-image', async (req, res) => {
  try {
    const sceneNumber = Number.parseInt(req.params.sceneNumber, 10);
    if (!Number.isInteger(sceneNumber) || sceneNumber < 1) {
      return res.status(400).json({ error: 'Scene number must be a positive integer.' });
    }
    const job = await orchestrator.regenerateSceneImage(req.params.id, sceneNumber);
    res.json({ success: true, job });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log('\n' + '='.repeat(60));
  console.log(`  TOONSHORTS STUDIO - STORYBOOK VIDEO ENGINE ACTIVE`);
  console.log(`  Access Dashboard: http://localhost:${PORT}`);
  console.log('='.repeat(60) + '\n');
});
