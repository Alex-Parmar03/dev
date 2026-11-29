/**
 * CINEMATIC STORYBOOK PROVIDER
 * High-fidelity, zero-RAM-risk, offline hand-painted storybook illustration engine.
 * Generates distinct, richly composed 9:16 vertical illustrations (720x1280)
 * with atmospheric lighting, consistent characters, and scene-specific staging.
 */

const fs = require('fs');
const crypto = require('crypto');
const StorybookArtEngine = require('../storybookArtEngine');
const IllustrationPrompts = require('../illustrationPrompts');

class StorybookProvider {
  constructor(options = {}) {
    this.name = 'cinematic_storybook';
    this.label = 'Cinematic Storybook Studio Engine (Offline Hand-Painted Art)';
    this.options = options;
  }

  async getStatus() {
    return {
      enabled: true,
      online: true,
      provider: 'cinematic_storybook',
      label: this.label,
      isLocal: true,
      isAiDiffusion: false,
      memorySafe: true,
      description: 'Zero-budget, zero-RAM-risk offline painterly illustration engine. Generates rich hand-painted scenes with consistent characters, warm cinematic lighting, and atmospheric depth.',
    };
  }

  async generateImage({ scene, story, artStyle = 'cinematic_storybook', outputPath }) {
    const promptInfo = IllustrationPrompts.buildScenePrompt({ scene, story, artStyle });
    const seed = (scene.sceneNumber || 1) * 7919 + (artStyle.length * 31);

    await StorybookArtEngine.renderSceneIllustrationPng({
      scene,
      story,
      artStyle,
      outputPath,
      width: 720,
    });

    const fileBuf = fs.readFileSync(outputPath);
    const sha256 = crypto.createHash('sha256').update(fileBuf).digest('hex');

    return {
      provider: 'cinematic_storybook',
      model: 'Cinematic Storybook Studio Engine (Hand-Painted)',
      isAiDiffusion: false,
      seed,
      sha256,
      prompt: promptInfo.prompt,
      characters: promptInfo.characters,
      compositionKey: promptInfo.compositionKey,
      outputPath,
    };
  }
}

module.exports = StorybookProvider;
