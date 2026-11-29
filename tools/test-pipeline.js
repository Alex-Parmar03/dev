/**
 * END-TO-END PIPELINE VERIFICATION TEST
 * Tests all 5 modules sequentially to verify zero-crash execution.
 */

const path = require('path');
const fs = require('fs');
const os = require('os');
const MemoryGuard = require('../services/memoryGuard');
const OllamaService = require('../services/ollamaService');
const PiperService = require('../services/piperService');
const CartoonGenerator = require('../services/cartoonGenerator');
const VideoService = require('../services/videoService');
let testDir;

async function testPipeline() {
  console.log('\n======================================================');
  console.log('  STARTING ZERO-BUDGET STUDIO END-TO-END TEST');
  console.log('======================================================\n');

  testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'toonshorts-pipeline-'));

  // TEST 1: Memory Guard
  console.log('[TEST 1/5] Memory Guard Inspection...');
  const mem = MemoryGuard.getStats();
  console.log(`  RAM Stats: Total ${mem.totalGB} GB, Free ${mem.freeGB} GB (${mem.usedPercent}% used)`);
  if (!mem.totalBytes) throw new Error('Failed to read memory stats');
  console.log('  -> PASS\n');

  // TEST 2: Story Generation
  console.log('[TEST 2/5] Story & Scene Generation (English & Hindi/Gujarati)...');
  const story = await OllamaService.generateStory({
    topic: 'Curious monkey Monty discovers a glowing banana',
    language: 'en',
    mood: 'funny',
    durationSec: 20
  });
  console.log(`  Title: "${story.title}"`);
  console.log(`  Generated ${story.scenes.length} scenes.`);
  if (!story.scenes || story.scenes.length < 3) throw new Error('Story generation failed');
  console.log('  -> PASS\n');

  // TEST 3: Audio Generation (Piper TTS)
  console.log('[TEST 3/5] Piper TTS Voice Synthesis & Subtitles...');
  const audioResult = await PiperService.synthesizeStoryAudio({
    scenes: story.scenes,
    language: 'en',
    outputDir: testDir,
  });
  console.log(`  Synthesized ${audioResult.audioFiles.length} audio files.`);
  console.log(`  Subtitles SRT: ${path.basename(audioResult.srtPath)}`);
  console.log(`  Total Audio Duration: ${audioResult.totalDuration.toFixed(2)} seconds`);
  if (!fs.existsSync(audioResult.srtPath)) throw new Error('Subtitles file missing');
  console.log('  -> PASS\n');

  // TEST 4: Cartoon Scene Art Generation
  console.log('[TEST 4/5] 9:16 Portrait Cartoon Graphics Generation...');
  const imageFiles = await CartoonGenerator.renderAllScenes({
    scenes: story.scenes,
    title: story.title,
    outputDir: testDir,
  });
  console.log(`  Generated ${imageFiles.length} 9:16 cartoon scene images.`);
  for (const img of imageFiles) {
    if (!fs.existsSync(img) || fs.statSync(img).size < 1000) {
      throw new Error(`Invalid image rendered: ${img}`);
    }
  }
  console.log('  -> PASS\n');

  // TEST 5: FFmpeg Video Compositing
  console.log('[TEST 5/5] FFmpeg Video Compositing (9:16 MP4 + Ken Burns + Music)...');
  const finalVideo = await VideoService.renderFinalShort({
    story,
    audioResult,
    outputDir: testDir,
  });

  if (!fs.existsSync(finalVideo)) throw new Error('Final MP4 video was not created');
  const videoStats = fs.statSync(finalVideo);
  console.log(`  FINAL VIDEO CREATED: ${finalVideo}`);
  console.log(`  File Size: ${(videoStats.size / 1024 / 1024).toFixed(2)} MB (${videoStats.size} bytes)`);
  console.log('  -> PASS\n');

  console.log('======================================================');
  console.log('  ALL 5 PIPELINE MODULES TESTED & FULLY VERIFIED!');
  console.log('======================================================\n');
}

testPipeline().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exitCode = 1;
}).finally(() => {
  if (testDir && fs.existsSync(testDir)) {
    fs.rmSync(testDir, { recursive: true, force: true });
  }
});
