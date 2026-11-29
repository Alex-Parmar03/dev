const fs = require('fs');
const path = require('path');
const ImageConfigStore = require('./imageConfigStore');
const ComfyUiProvider = require('./imageProviders/comfyUiProvider');

const TEST_PROMPT = 'A beautifully detailed cinematic storybook illustration of a little monkey helping a hungry rabbit in a magical green jungle, expressive characters, rich environmental details, beautiful lighting, professional children\'s illustrated storybook artwork.';
let testInProgress = false;

function validateCheckpoint(checkpoint) {
  if (typeof checkpoint !== 'string' || checkpoint.length > 255) {
    throw new Error('Choose a valid checkpoint name from the installed model list.');
  }
  return checkpoint.trim();
}

function validateLocalUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    throw new Error('Enter the local ComfyUI server URL.');
  }
  return new ComfyUiProvider({ url: url.trim() }).baseUrl.toString().replace(/\/$/, '');
}

function saveSettings({ url, checkpoint }) {
  const current = ImageConfigStore.getImageSettings().comfyUi;
  const nextUrl = url === undefined ? current.url : validateLocalUrl(url);
  const nextCheckpoint = checkpoint === undefined ? current.checkpoint : validateCheckpoint(checkpoint);
  const changed = nextUrl !== current.url || nextCheckpoint !== current.checkpoint;
  if (changed && ComfyUiProvider.isGenerating) {
    throw new Error('Image settings cannot be changed while ComfyUI is generating an image.');
  }
  const settings = ImageConfigStore.updateImageSettings({
    url: nextUrl,
    checkpoint: nextCheckpoint,
    enabled: changed ? false : current.enabled,
    hardwareTestPassed: changed ? false : current.hardwareTestPassed,
  });
  if (changed) {
    ImageConfigStore.writeTestResult({
      status: 'stale',
      passed: false,
      reason: 'Connection URL or checkpoint changed. Run a new real image test before enabling generation.',
      testedAt: new Date().toISOString(),
    });
  }
  return settings;
}

async function getStatus() {
  const settings = ImageConfigStore.getImageSettings().comfyUi;
  let providerStatus;
  try {
    providerStatus = await new ComfyUiProvider().getStatus();
  } catch (error) {
    providerStatus = {
      enabled: Boolean(settings.enabled),
      online: false,
      generationAllowed: false,
      reason: error.message,
      checkpoints: [],
    };
  }
  let testResult;
  try {
    testResult = ImageConfigStore.readTestResult();
  } catch (error) {
    testResult = { status: 'error', passed: false, reason: error.message };
  }
  return {
    settings: {
      url: settings.url,
      checkpoint: settings.checkpoint,
      enabled: Boolean(settings.enabled),
      hardwareTestPassed: Boolean(settings.hardwareTestPassed),
      width: settings.width,
      height: settings.height,
      steps: settings.steps,
    },
    provider: providerStatus,
    testResult,
    testInProgress,
  };
}

async function testConnection({ url }) {
  saveSettings({ url });
  return getStatus();
}

async function testModel({ url, checkpoint }) {
  if (testInProgress || ComfyUiProvider.isGenerating) {
    throw new Error('An image generation is already running. Wait for it to finish before testing the model.');
  }
  const settings = saveSettings({ url, checkpoint });
  if (!settings.checkpoint) throw new Error('Select an installed checkpoint before testing the model.');

  const startedAt = new Date().toISOString();
  const startedMs = Date.now();
  testInProgress = true;
  let generated = null;
  try {
    ImageConfigStore.writeTestResult({
      status: 'testing',
      passed: false,
      modelLoadStatus: 'loading',
      model: settings.checkpoint,
      serverUrl: settings.url,
      startedAt,
    });
    const outputDir = path.resolve(__dirname, '..', 'output', 'image-settings');
    const fileName = `test-image-${Date.now()}.png`;
    const outputPath = path.join(outputDir, fileName);
    const provider = new ComfyUiProvider({
      enabled: false,
      hardwareTestPassed: false,
    });
    generated = await provider.generateTestImage({
      prompt: TEST_PROMPT,
      outputPath,
    });

    const imageBuffer = fs.readFileSync(outputPath);
    const testResult = {
      status: generated.ram.minimumFreeDuringGenerationMB >= provider.getMemoryStatus().minimumFreeMB
        ? 'passed'
        : 'failed',
      passed: generated.ram.minimumFreeDuringGenerationMB >= provider.getMemoryStatus().minimumFreeMB,
      modelLoadStatus: 'loaded-and-generated',
      provider: generated.provider,
      model: generated.model,
      serverUrl: settings.url,
      width: generated.width,
      height: generated.height,
      generationMs: generated.generationMs,
      ram: generated.ram,
      nodeRssBeforeBytes: generated.nodeRssBeforeBytes,
      nodeRssAfterBytes: generated.nodeRssAfterBytes,
      imagePath: outputPath,
      imageUrl: `/output/image-settings/${fileName}`,
      imageBytes: imageBuffer.length,
      sha256: require('crypto').createHash('sha256').update(imageBuffer).digest('hex'),
      testedAt: new Date().toISOString(),
      elapsedMs: Date.now() - startedMs,
    };
    if (!testResult.passed) {
      testResult.reason = `The test image rendered, but free system RAM fell below the ${provider.getMemoryStatus().minimumFreeMB} MB safety threshold. Generation remains disabled.`;
    }
    ImageConfigStore.writeTestResult(testResult);
    ImageConfigStore.updateImageSettings({
      enabled: false,
      hardwareTestPassed: testResult.passed,
    });
    return testResult;
  } catch (error) {
    const current = ImageConfigStore.getImageSettings().comfyUi;
    const testResult = {
      status: 'failed',
      passed: false,
      modelLoadStatus: 'failed',
      provider: 'comfyui',
      model: settings.checkpoint,
      serverUrl: settings.url,
      reason: error.message,
      testedAt: new Date().toISOString(),
      elapsedMs: Date.now() - startedMs,
      ram: new ComfyUiProvider().getMemoryStatus(),
    };
    if (generated && generated.outputPath && fs.existsSync(generated.outputPath)) {
      testResult.imagePath = generated.outputPath;
      testResult.imageUrl = `/output/image-settings/${path.basename(generated.outputPath)}`;
    }
    ImageConfigStore.writeTestResult(testResult);
    ImageConfigStore.updateImageSettings({
      enabled: false,
      hardwareTestPassed: false,
      url: current.url,
      checkpoint: current.checkpoint,
    });
    throw Object.assign(new Error(error.message), { testResult });
  } finally {
    testInProgress = false;
  }
}

async function enable() {
  const settings = ImageConfigStore.getImageSettings().comfyUi;
  const result = ImageConfigStore.readTestResult();
  if (!settings.hardwareTestPassed || !result || result.status !== 'passed' || !result.passed) {
    throw new Error('Enable blocked: a successful real test image and performance test are required first.');
  }
  if (result.serverUrl !== settings.url || result.model !== settings.checkpoint) {
    throw new Error('Enable blocked: the test image was generated with a different URL or checkpoint. Test the current settings again.');
  }
  if (!result.imagePath || !fs.existsSync(result.imagePath)) {
    throw new Error('Enable blocked: the verified test image is missing. Run the model test again.');
  }
  const imagePath = path.resolve(result.imagePath);
  const allowedDir = path.resolve(__dirname, '..', 'output', 'image-settings') + path.sep;
  if (!imagePath.startsWith(allowedDir)) {
    throw new Error('Enable blocked: test image path is outside the image settings output folder.');
  }
  const status = await new ComfyUiProvider().getStatus();
  if (!status.online || !status.modelAvailable || !status.hardwareTestPassed ||
      !status.memory.eligible || status.queueBusy) {
    throw new Error(`Enable blocked: ${status.reason || 'ComfyUI or the model is no longer ready.'}`);
  }
  ImageConfigStore.updateImageSettings({ enabled: true, hardwareTestPassed: true });
  return getStatus();
}

async function disable() {
  ImageConfigStore.updateImageSettings({ enabled: false });
  return getStatus();
}

module.exports = {
  getStatus,
  testConnection,
  testModel,
  enable,
  disable,
};
