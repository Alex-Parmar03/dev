const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const MemoryGuard = require('../memoryGuard');
const ImageConfigStore = require('../imageConfigStore');

const POLL_INTERVAL_MS = 750;
const GENERATION_TIMEOUT_MS = 10 * 60 * 1000;

class ComfyUiProvider {
  constructor(options = {}) {
    this.options = Object.assign({}, ImageConfigStore.getImageSettings().comfyUi, options);
    this.baseUrl = this.validateLocalUrl(this.options.url || 'http://127.0.0.1:8188');
  }

  validateLocalUrl(value) {
    const url = new URL(value);
    if (url.protocol !== 'http:') {
      throw new Error('ComfyUI must use HTTP on the local machine.');
    }
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('Enter only the ComfyUI server origin, such as http://127.0.0.1:8188.');
    }
    if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
      throw new Error('ComfyUI must use a local-only URL (localhost or loopback address).');
    }
    return url;
  }

  request(method, route, body, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const target = new URL(route, this.baseUrl);
      const data = body ? Buffer.from(JSON.stringify(body)) : null;
      const req = http.request({
        hostname: target.hostname,
        port: target.port || 80,
        path: target.pathname + target.search,
        method,
        timeout: timeoutMs,
        headers: data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {},
      }, (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const response = Buffer.concat(chunks);
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`ComfyUI request failed (${res.statusCode}): ${response.toString().slice(0, 300)}`));
            return;
          }
          resolve({ body: response, headers: res.headers });
        });
      });
      req.on('timeout', () => req.destroy(new Error(`ComfyUI request timed out after ${timeoutMs}ms`)));
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  getMemoryStatus() {
    const memory = MemoryGuard.getStats();
    const hardware = ImageConfigStore.getHardwareSettings();
    const minimumFreeMemoryMB = Number.isFinite(this.options.minimumFreeMemoryMB)
      ? this.options.minimumFreeMemoryMB
      : hardware.minImageGenerationFreeMemoryMB || 2048;
    return {
      totalMB: memory.totalMB,
      freeMB: memory.freeMB,
      minimumFreeMB: minimumFreeMemoryMB,
      eligible: memory.freeMB >= minimumFreeMemoryMB,
    };
  }

  getVerifiedTestApproval() {
    let result;
    try {
      result = ImageConfigStore.readTestResult();
    } catch (error) {
      return { valid: false, reason: error.message };
    }
    if (!result || result.status !== 'passed' || !result.passed) {
      return { valid: false, reason: 'Generate and verify a real test image before enabling image generation.' };
    }
    if (result.provider !== 'comfyui' ||
        result.serverUrl !== this.baseUrl.toString().replace(/\/$/, '') ||
        result.model !== this.options.checkpoint) {
      return { valid: false, reason: 'The saved test image does not match the selected ComfyUI URL and checkpoint. Run the test again.' };
    }
    if (!result.imagePath) {
      return { valid: false, reason: 'The verified ComfyUI test image is missing. Run the model test again.' };
    }

    const imagePath = path.resolve(result.imagePath);
    const allowedDir = path.resolve(__dirname, '..', '..', 'output', 'image-settings');
    const relativePath = path.relative(allowedDir, imagePath);
    if (!relativePath || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) {
      return { valid: false, reason: 'The verified ComfyUI test image is outside the image settings output folder.' };
    }
    try {
      const image = fs.readFileSync(imagePath);
      const validImage = image.length > 24 &&
        image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
        image.readUInt32BE(16) === this.options.width &&
        image.readUInt32BE(20) === this.options.height &&
        result.width === this.options.width &&
        result.height === this.options.height &&
        result.imageBytes === image.length &&
        result.sha256 === crypto.createHash('sha256').update(image).digest('hex');
      if (!validImage) {
        return { valid: false, reason: 'The saved test image is invalid or has changed. Run the model test again.' };
      }
    } catch (error) {
      return { valid: false, reason: `The verified ComfyUI test image is unavailable: ${error.message}` };
    }
    return { valid: true, reason: null };
  }

  async getStatus() {
    const memory = this.getMemoryStatus();
    const testApproval = this.getVerifiedTestApproval();
    try {
      const [stats, modelResponse] = await Promise.all([
        this.request('GET', '/system_stats', null, 2500),
        this.request('GET', '/models/checkpoints', null, 2500),
      ]);
      const checkpoints = JSON.parse(modelResponse.body.toString());
      if (!Array.isArray(checkpoints)) throw new Error('ComfyUI returned an invalid checkpoint list.');
      const selectedCheckpoint = this.options.checkpoint || '';
      const modelAvailable = Boolean(selectedCheckpoint && checkpoints.includes(selectedCheckpoint));
      let queueBusy = false;
      let queueCheckError = null;
      try {
        const queueResponse = await this.request('GET', '/queue', null, 1500);
        const queue = JSON.parse(queueResponse.body.toString());
        if (!Array.isArray(queue.queue_running) || !Array.isArray(queue.queue_pending)) {
          throw new Error('ComfyUI returned an invalid queue status.');
        }
        queueBusy = Boolean((queue.queue_running || []).length || (queue.queue_pending || []).length);
      } catch (error) {
        queueBusy = true;
        queueCheckError = error.message;
      }
      const status = {
        enabled: Boolean(this.options.enabled),
        hardwareTestPassed: Boolean(this.options.hardwareTestPassed && testApproval.valid),
        testImageValid: testApproval.valid,
        testImageReason: testApproval.reason,
        online: true,
        serverUrl: this.baseUrl.toString().replace(/\/$/, ''),
        checkpoints,
        checkpoint: selectedCheckpoint,
        modelAvailable,
        modelLoadStatus: modelAvailable
          ? testApproval.valid ? 'test-passed' : 'not-tested'
          : 'not-installed',
        memory,
        queueBusy,
        queueCheckError,
        localGenerationBusy: ComfyUiProvider.isGenerating,
        systemStats: JSON.parse(stats.body.toString()),
      };
      status.generationAllowed = status.enabled &&
        status.hardwareTestPassed &&
        testApproval.valid &&
        status.modelAvailable &&
        memory.eligible &&
        !queueBusy &&
        !ComfyUiProvider.isGenerating;
      status.reason = !status.modelAvailable
        ? selectedCheckpoint
          ? `Configured checkpoint "${selectedCheckpoint}" is not installed in ComfyUI.`
          : 'Choose an installed checkpoint and test it before enabling image generation.'
        : !memory.eligible
          ? `Only ${memory.freeMB} MB RAM is free; at least ${memory.minimumFreeMB} MB is required.`
          : !testApproval.valid
            ? testApproval.reason
          : queueCheckError
            ? `Could not verify the ComfyUI queue: ${queueCheckError}`
            : queueBusy || ComfyUiProvider.isGenerating
              ? 'ComfyUI has generation work queued or running; wait for it to finish.'
          : !status.hardwareTestPassed
            ? 'Generate and verify a real test image before enabling cinematic generation.'
            : !status.enabled
              ? 'The model test passed, but cinematic generation is disabled.'
              : null;
      return status;
    } catch (error) {
      return {
        enabled: Boolean(this.options.enabled),
        hardwareTestPassed: Boolean(this.options.hardwareTestPassed),
        testImageValid: false,
        testImageReason: testApproval.reason,
        online: false,
        serverUrl: this.baseUrl.toString().replace(/\/$/, ''),
        checkpoints: [],
        checkpoint: this.options.checkpoint || '',
        modelAvailable: false,
        modelLoadStatus: 'unavailable',
        memory,
        queueBusy: false,
        queueCheckError: null,
        localGenerationBusy: ComfyUiProvider.isGenerating,
        generationAllowed: false,
        reason: error.message,
      };
    }
  }

  assertEnoughMemory() {
    const memory = this.getMemoryStatus();
    if (!memory.eligible) {
      throw new Error(`Image generation blocked: only ${memory.freeMB} MB RAM is free; at least ${memory.minimumFreeMB} MB is required.`);
    }
    return memory;
  }

  async getTestReadyStatus() {
    this.assertEnoughMemory();
    const status = await this.getStatus();
    if (!status.online) throw new Error(`ComfyUI is unavailable at ${status.serverUrl}: ${status.reason}`);
    if (!status.modelAvailable) throw new Error(status.reason);
    if (status.queueBusy) {
      throw new Error(status.queueCheckError
        ? `Cannot safely start image generation because ComfyUI's queue cannot be checked: ${status.queueCheckError}`
        : 'ComfyUI already has work queued or running. Wait for it to finish before generating an image.');
    }
    return status;
  }

  makeWorkflow(prompt, negativePrompt, seed) {
    const { width, height, checkpoint, steps } = this.options;
    return {
      '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: checkpoint } },
      '2': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['1', 1] } },
      '3': { class_type: 'CLIPTextEncode', inputs: { text: negativePrompt, clip: ['1', 1] } },
      '4': { class_type: 'EmptyLatentImage', inputs: { width, height, batch_size: 1 } },
      '5': {
        class_type: 'KSampler',
        inputs: {
          seed,
          steps,
          cfg: 6.5,
          sampler_name: 'euler',
          scheduler: 'normal',
          denoise: 1,
          model: ['1', 0],
          positive: ['2', 0],
          negative: ['3', 0],
          latent_image: ['4', 0],
        },
      },
      '6': { class_type: 'VAEDecode', inputs: { samples: ['5', 0], vae: ['1', 2] } },
      '7': { class_type: 'SaveImage', inputs: { filename_prefix: 'toonshorts/scene', images: ['6', 0] } },
    };
  }

  async waitForImage(promptId) {
    const started = Date.now();
    let minimumFreeMB = this.getMemoryStatus().freeMB;
    while (Date.now() - started < GENERATION_TIMEOUT_MS) {
      const response = await this.request('GET', `/history/${encodeURIComponent(promptId)}`);
      const history = JSON.parse(response.body.toString());
      const item = history[promptId];
      const messages = item && item.status && item.status.messages || [];
      const failure = messages.find((message) => message[0] === 'execution_error');
      if (failure) {
        const detail = failure[1] && (failure[1].exception_message || failure[1].node_id);
        throw new Error(`ComfyUI model load or generation failed${detail ? `: ${detail}` : '.'}`);
      }
      const outputs = item && item.outputs ? Object.values(item.outputs) : [];
      const image = outputs.flatMap((output) => output.images || [])[0];
      minimumFreeMB = Math.min(minimumFreeMB, this.getMemoryStatus().freeMB);
      if (image) return { image, minimumFreeMB };
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
    throw new Error('ComfyUI image generation timed out after 10 minutes.');
  }

  async generateImageCore({ prompt, negativePrompt, outputPath }) {
    if (ComfyUiProvider.isGenerating) {
      throw new Error('Another local image generation is already running. Wait for it to finish.');
    }
    ComfyUiProvider.isGenerating = true;
    try {
      return await this.generateImageLocked({ prompt, negativePrompt, outputPath });
    } finally {
      ComfyUiProvider.isGenerating = false;
    }
  }

  async generateImageLocked({ prompt, negativePrompt, outputPath }) {
    const readiness = await this.getTestReadyStatus();
    const memoryBefore = this.getMemoryStatus();
    const rssBefore = process.memoryUsage().rss;
    const started = Date.now();
    const seed = Math.floor(Math.random() * 0x7fffffff);
    const queued = await this.request('POST', '/prompt', {
      prompt: this.makeWorkflow(prompt, negativePrompt, seed),
      client_id: `toonshorts-${process.pid}`,
    });
    const queueResult = JSON.parse(queued.body.toString());
    if (queueResult.error) throw new Error(`ComfyUI rejected the workflow: ${JSON.stringify(queueResult.error)}`);
    const promptId = queueResult.prompt_id;
    if (!promptId) throw new Error('ComfyUI did not return a prompt ID.');

    const { image, minimumFreeMB } = await this.waitForImage(promptId);
    const query = new URLSearchParams({
      filename: image.filename,
      subfolder: image.subfolder || '',
      type: image.type || 'output',
    });
    const rendered = await this.request('GET', `/view?${query.toString()}`);
    if (rendered.body.length < 24 ||
        !rendered.body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
      throw new Error('ComfyUI returned an invalid PNG image.');
    }
    const width = rendered.body.readUInt32BE(16);
    const height = rendered.body.readUInt32BE(20);
    if (width !== this.options.width || height !== this.options.height) {
      throw new Error(`ComfyUI returned ${width}x${height}; expected ${this.options.width}x${this.options.height}.`);
    }
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, rendered.body);
    const memoryAfter = this.getMemoryStatus();
    return {
      outputPath,
      seed,
      provider: 'comfyui',
      model: this.options.checkpoint,
      width,
      height,
      generationMs: Date.now() - started,
      ram: {
        totalMB: memoryBefore.totalMB,
        freeBeforeMB: memoryBefore.freeMB,
        freeAfterMB: memoryAfter.freeMB,
        minimumFreeDuringGenerationMB: minimumFreeMB,
        peakSystemMemoryIncreaseMB: Math.max(0, memoryBefore.freeMB - minimumFreeMB),
      },
      comfyUiSystemStats: readiness.systemStats,
      nodeRssBeforeBytes: rssBefore,
      nodeRssAfterBytes: process.memoryUsage().rss,
    };
  }

  async generateTestImage({ prompt, outputPath }) {
    return this.generateImageCore({
      prompt,
      negativePrompt: 'text, subtitles, logo, watermark, duplicate character, extra limbs, malformed hands, inconsistent clothing, cropped face, flat vector art, low detail, photorealism',
      outputPath,
    });
  }

  async generateImage({ prompt, negativePrompt, outputPath }) {
    if (!this.options.enabled || !this.options.hardwareTestPassed) {
      throw new Error('ComfyUI image generation is disabled. Run a successful real model test and enable cinematic generation in Image Settings.');
    }
    const status = await this.getStatus();
    if (!status.generationAllowed) {
      throw new Error(`ComfyUI image generation is not enabled: ${status.reason || 'provider prerequisites are not satisfied.'}`);
    }
    return this.generateImageCore({ prompt, negativePrompt, outputPath });
  }
}

ComfyUiProvider.isGenerating = false;

module.exports = ComfyUiProvider;
