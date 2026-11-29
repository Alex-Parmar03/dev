/**
 * LEGACY VECTOR PROVIDER
 * Explicitly labelled legacy vector cartoon artwork (not AI-generated).
 */

const fs = require('fs');
const crypto = require('crypto');
const AnimationEngine = require('../animationEngine');
const { Resvg } = require('@resvg/resvg-js');

class LegacyVectorProvider {
  constructor(options = {}) {
    this.name = 'legacy_vector';
    this.label = 'Legacy Vector Clipart (Basic Cartoon, Not AI Artwork)';
    this.options = options;
  }

  async getStatus() {
    return {
      enabled: true,
      online: true,
      provider: 'legacy_vector',
      label: this.label,
      isLocal: true,
      isAiDiffusion: false,
      memorySafe: true,
      description: 'Legacy basic vector illustration renderer. Uses simple geometric clipart shapes (not cinematic storybook art and not AI-generated).',
    };
  }

  async generateImage({ scene, story, outputPath }) {
    const previewSvg = AnimationEngine.renderFrameSvg({
      scene,
      story,
      frameIndex: 6,
      totalFrames: 36,
      fps: 12,
    });
    const resvg = new Resvg(previewSvg, { fitTo: { mode: 'width', value: 720 } });
    const png = resvg.render().asPng();
    fs.writeFileSync(outputPath, png);

    const sha256 = crypto.createHash('sha256').update(png).digest('hex');

    return {
      provider: 'legacy_vector',
      model: 'Legacy Vector Engine (Non-AI Clipart)',
      isAiDiffusion: false,
      seed: scene.sceneNumber || 1,
      sha256,
      prompt: 'Legacy vector clipart scene',
      characters: (story.characters || []).map(c => ({ id: c.id, name: c.name, type: c.type })),
      compositionKey: `${scene.setting || 'scene'}:${scene.cameraDirection || 'medium'}`,
      outputPath,
    };
  }
}

module.exports = LegacyVectorProvider;
