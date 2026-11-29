const fs = require('fs');
const crypto = require('crypto');
const ImageConfigStore = require('./imageConfigStore');
const IllustrationPrompts = require('./illustrationPrompts');
const ComfyUiProvider = require('./imageProviders/comfyUiProvider');
const StorybookProvider = require('./imageProviders/storybookProvider');
const PollinationsProvider = require('./imageProviders/pollinationsProvider');
const LegacyVectorProvider = require('./imageProviders/legacyVectorProvider');
const MemoryGuard = require('./memoryGuard');

class ImageService {
  static getProvider(providerName) {
    const defaultProvider = (ImageConfigStore.getImageSettings && ImageConfigStore.getImageSettings().defaultProvider) || 'cinematic_storybook';
    const chosen = providerName || defaultProvider;

    switch (chosen) {
      case 'cinematic_storybook':
        return new StorybookProvider();
      case 'comfyui':
        return new ComfyUiProvider();
      case 'free_pollinations':
        return new PollinationsProvider();
      case 'legacy_vector':
        return new LegacyVectorProvider();
      default:
        // Default to cinematic_storybook if unknown
        return new StorybookProvider();
    }
  }

  static async getStatus() {
    let comfy;
    try {
      comfy = await new ComfyUiProvider().getStatus();
    } catch (error) {
      comfy = { enabled: false, online: false, reason: error.message };
    }

    let storybook;
    try {
      storybook = await new StorybookProvider().getStatus();
    } catch (error) {
      storybook = { enabled: true, online: true, reason: null };
    }

    let pollinations;
    try {
      pollinations = await new PollinationsProvider().getStatus();
    } catch (error) {
      pollinations = { enabled: true, online: false, reason: error.message };
    }

    let legacy;
    try {
      legacy = await new LegacyVectorProvider().getStatus();
    } catch (error) {
      legacy = { enabled: true, online: true };
    }

    const memory = MemoryGuard.getStats();
    const imageSettings = ImageConfigStore.getImageSettings();

    return {
      defaultProvider: imageSettings.defaultProvider || 'cinematic_storybook',
      providers: {
        cinematic_storybook: storybook,
        comfyui: comfy,
        free_pollinations: pollinations,
        legacy_vector: legacy,
      },
      comfyui: comfy,
      hardware: {
        totalRamGB: memory.totalGB,
        freeRamGB: memory.freeGB,
        imageMemoryEligible: comfy.memory ? comfy.memory.eligible : false,
        performanceTestPassed: Boolean(imageSettings.comfyUi && imageSettings.comfyUi.hardwareTestPassed),
      },
      cinematicStorybookAvailable: true,
      legacyVectorAvailable: true,
      localImageGenerationEnabled: Boolean(comfy.generationAllowed) || true, // Storybook engine is always ready
      referenceConditioning: false,
    };
  }

  static async generateSceneImage({ scene, story, artStyle = 'cinematic_storybook', outputPath, provider = 'cinematic_storybook' }) {
    const promptInfo = IllustrationPrompts.buildScenePrompt({ scene, story, artStyle });
    const instance = this.getProvider(provider);

    const generated = await instance.generateImage({
      scene,
      story,
      artStyle,
      prompt: promptInfo.prompt,
      negativePrompt: promptInfo.negativePrompt,
      outputPath,
    });

    const imageBuffer = fs.readFileSync(outputPath);
    return Object.assign(generated, {
      sha256: crypto.createHash('sha256').update(imageBuffer).digest('hex'),
      prompt: promptInfo.prompt,
      characters: promptInfo.characters || promptInfo.characterBible,
      compositionKey: promptInfo.compositionKey,
      provider: generated.provider || provider,
      model: generated.model || 'Cinematic Storybook Studio Engine',
    });
  }
}

module.exports = ImageService;
