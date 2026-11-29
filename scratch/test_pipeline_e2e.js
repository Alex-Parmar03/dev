const path = require('path');
const fs = require('fs');
const StoryEngine = require('../services/storyEngine');
const PiperService = require('../services/piperService');
const ImageService = require('../services/imageService');
const VideoService = require('../services/videoService');
const QcValidator = require('../services/qcValidator');
const IllustrationPrompts = require('../services/illustrationPrompts');

async function runTest() {
  console.log('=== STARTING END-TO-END PIPELINE UPGRADE TEST ===');
  const testDir = path.join(__dirname, '..', 'output', 'storybook_e2e_test');
  if (fs.existsSync(testDir)) {
    fs.rmSync(testDir, { recursive: true, force: true });
  }
  fs.mkdirSync(testDir, { recursive: true });

  const topic = 'A clever monkey helps a hungry rabbit find food in the forest';
  const language = 'en';
  const targetDuration = 30;
  const artStyle = 'cinematic_storybook';

  console.log('\n--- Step 1: Story Generation ---');
  const story = await StoryEngine.generateStory({
    topic,
    language,
    category: 'fable',
    durationSec: targetDuration,
  });
  story.characterBible = IllustrationPrompts.buildCharacterBible(story.characters);
  fs.writeFileSync(path.join(testDir, 'story.json'), JSON.stringify(story, null, 2));
  console.log(`Story title: "${story.title}" (${story.scenes.length} scenes)`);

  console.log('\n--- Step 2: Piper TTS Voice Narration ---');
  const audioResult = await PiperService.synthesizeStoryAudio({
    scenes: story.scenes,
    language,
    outputDir: testDir,
  });
  console.log(`Synthesized ${audioResult.audioFiles.length} audio files.`);

  console.log('\n--- Step 3: Scene Illustration Generation (Storybook Engine) ---');
  for (let i = 0; i < story.scenes.length; i++) {
    const scene = story.scenes[i];
    const imagePath = path.join(testDir, `scene_${i + 1}_art.png`);
    const thumbPath = path.join(testDir, `scene_${i + 1}.png`);
    const generated = await ImageService.generateSceneImage({
      scene,
      story,
      artStyle,
      outputPath: imagePath,
      provider: 'cinematic_storybook',
    });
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
    console.log(`Scene ${i + 1} generated: ${generated.model} (${(fs.statSync(imagePath).size / 1024).toFixed(1)} KB)`);
  }
  fs.writeFileSync(path.join(testDir, 'story.json'), JSON.stringify(story, null, 2));

  console.log('\n--- Step 4: Final Video Composition & Subtitle Burn-In ---');
  const finalVideoPath = await VideoService.renderFinalShort({
    story,
    audioResult,
    outputDir: testDir,
    targetDuration,
    enableSubtitles: true,
    subtitleFontSize: 20,
  });
  console.log(`Video rendered: ${finalVideoPath}`);

  console.log('\n--- Step 5: Quality Control Gate ---');
  const qcReport = QcValidator.validateProject({
    projectDir: testDir,
    story,
    targetDuration,
    finalVideoPath,
    enableSubtitles: true,
  });

  console.log('\n=============================================');
  console.log('✅ ALL QC CHECKS PASSED SUCCESSFULLY!');
  console.log('Report:', JSON.stringify(qcReport, null, 2));
  console.log('=============================================');
}

runTest().catch((err) => {
  console.error('\n❌ PIPELINE TEST FAILED:', err);
  process.exit(1);
});
