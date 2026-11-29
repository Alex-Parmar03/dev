/**
 * FREE POLLINATIONS AI PROVIDER (ZERO-BUDGET CLOUD AI)
 * Free, open AI image generation (Flux / SDXL) with NO API keys and NO subscriptions.
 * Available when connected to the internet.
 */

const https = require('https');
const fs = require('fs');
const crypto = require('crypto');
const IllustrationPrompts = require('../illustrationPrompts');

class PollinationsProvider {
  constructor(options = {}) {
    this.name = 'free_pollinations';
    this.label = 'Free Online AI Image Generator (Pollinations Flux/SD, Zero-Budget)';
    this.options = options;
  }

  async getStatus() {
    return {
      enabled: true,
      online: true,
      provider: 'free_pollinations',
      label: this.label,
      isLocal: false,
      isAiDiffusion: true,
      memorySafe: true,
      description: 'Free open AI image generation powered by Pollinations.ai (Flux/SD). Completely zero budget, requires internet connection, consumes zero local PC RAM.',
    };
  }

  downloadImage(url, outputPath, timeoutMs = 35000) {
    return new Promise((resolve, reject) => {
      const req = https.get(url, { timeout: timeoutMs }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return this.downloadImage(res.headers.location, outputPath, timeoutMs).then(resolve).catch(reject);
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`Pollinations HTTP ${res.statusCode}: Failed to generate image`));
        }
        const fileStream = fs.createWriteStream(outputPath);
        res.pipe(fileStream);
        fileStream.on('finish', () => {
          fileStream.close();
          resolve();
        });
      });
      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`Pollinations request timed out after ${timeoutMs}ms`));
      });
      req.on('error', reject);
    });
  }

  async generateImage({ scene, story, artStyle = 'cinematic_storybook', outputPath }) {
    const promptInfo = IllustrationPrompts.buildScenePrompt({ scene, story, artStyle });
    const seed = Math.floor(Math.random() * 999999);
    const cleanPrompt = encodeURIComponent(promptInfo.prompt.slice(0, 500));
    const url = `https://image.pollinations.ai/prompt/${cleanPrompt}?width=576&height=1024&nologo=true&seed=${seed}&model=flux`;

    await this.downloadImage(url, outputPath);

    const fileBuf = fs.readFileSync(outputPath);
    const sha256 = crypto.createHash('sha256').update(fileBuf).digest('hex');

    return {
      provider: 'free_pollinations',
      model: 'Pollinations Flux (Cloud AI)',
      isAiDiffusion: true,
      seed,
      sha256,
      prompt: promptInfo.prompt,
      characters: promptInfo.characters,
      compositionKey: promptInfo.compositionKey,
      outputPath,
    };
  }
}

module.exports = PollinationsProvider;
