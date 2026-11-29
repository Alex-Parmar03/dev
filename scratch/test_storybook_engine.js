const StorybookArtEngine = require('../services/storybookArtEngine');
const path = require('path');
const fs = require('fs');

async function test() {
  const outDir = path.join(__dirname, 'storybook_samples');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const dummyStory = {
    title: 'The Clever Monkey and the Hungry Rabbit',
    characters: [
      { id: 'char_1', name: 'Monty', type: 'monkey' },
      { id: 'char_2', name: 'Benny', type: 'rabbit' }
    ]
  };

  const scenes = [
    { sceneNumber: 1, setting: 'jungle_wide', cameraDirection: 'pan_right' },
    { sceneNumber: 2, setting: 'forest_clearing', cameraDirection: 'zoom_in' },
    { sceneNumber: 3, setting: 'river_bank', cameraDirection: 'pan_left' },
    { sceneNumber: 5, setting: 'berry_grove', cameraDirection: 'zoom_in' },
    { sceneNumber: 6, setting: 'sunset_hilltop', cameraDirection: 'pan_right' }
  ];

  for (const s of scenes) {
    const outPng = path.join(outDir, `scene_${s.sceneNumber}.png`);
    await StorybookArtEngine.renderSceneIllustrationPng({
      scene: s,
      story: dummyStory,
      artStyle: 'cinematic_storybook',
      outputPath: outPng
    });
  }
  console.log('Successfully generated all sample storybook scenes!');
}

test().catch(console.error);
