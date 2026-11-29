const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const ComfyUiProvider = require('../services/imageProviders/comfyUiProvider');
const IllustrationPrompts = require('../services/illustrationPrompts');
const StoryEngine = require('../services/storyEngine');
const SubtitleEngine = require('../services/subtitleEngine');

async function main() {
  let queueBusy = false;
  let queueAvailable = true;
  for (const [durationSec, expectedScenes] of [[30, 5], [45, 6], [60, 8], [90, 12]]) {
    const durationStory = StoryEngine.synthesizeTopicStory({
      topic: 'A monkey helps a rabbit find food',
      language: 'en',
      durationSec,
    });
    StoryEngine.expandScenes(durationStory, { durationSec, language: 'en' });
    assert.strictEqual(durationStory.scenes.length, expectedScenes);
  }

  const story = StoryEngine.synthesizeTopicStory({
    topic: 'A monkey helps a rabbit find food',
    language: 'en',
    durationSec: 30,
  });
  StoryEngine.expandScenes(story, { durationSec: 90, language: 'en' });
  assert.strictEqual(story.scenes.length, 12);
  assert.strictEqual(new Set(story.scenes.map((scene) => scene.sceneNumber)).size, 12);
  assert.strictEqual(new Set(story.scenes.map((scene) => scene.narration)).size, 12);
  assert.strictEqual(new Set(story.scenes.map((scene) => IllustrationPrompts.buildScenePrompt({
    scene,
    story,
    artStyle: 'cinematic_storybook',
  }).compositionKey)).size, 12);

  const firstPrompt = IllustrationPrompts.buildScenePrompt({
    scene: story.scenes[0],
    story,
    artStyle: 'cinematic_storybook',
  });
  const secondPrompt = IllustrationPrompts.buildScenePrompt({
    scene: story.scenes[1],
    story,
    artStyle: 'cinematic_storybook',
  });
  assert.notStrictEqual(firstPrompt.prompt, secondPrompt.prompt);
  assert(firstPrompt.prompt.includes('same face, body proportions'));

  const fakePng = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(fakePng);
  fakePng.writeUInt32BE(576, 16);
  fakePng.writeUInt32BE(1024, 20);
  const server = http.createServer((req, res) => {
    if (req.url === '/system_stats') {
      res.end('{}');
    } else if (req.url === '/models/checkpoints') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(['test-model.safetensors']));
    } else if (req.url === '/queue') {
      if (!queueAvailable) {
        res.statusCode = 503;
        res.end('queue unavailable');
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        queue_running: queueBusy ? [['other-job']] : [],
        queue_pending: [],
      }));
    } else if (req.url === '/prompt') {
      req.resume();
      req.on('end', () => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ prompt_id: 'test-job' }));
      });
    } else if (req.url === '/history/test-job') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        'test-job': {
          status: { completed: true },
          outputs: { '7': { images: [{ filename: 'scene.png', subfolder: '', type: 'output' }] } },
        },
      }));
    } else if (req.url.startsWith('/view?')) {
      res.end(fakePng);
    } else {
      res.statusCode = 404;
      res.end('not found');
    }
  });

  const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'toonshorts-image-provider-'));
  try {
    const subtitlePath = path.join(testDir, 'captions.ass');
    SubtitleEngine.generateAssSubtitles({
      scenes: [{ narration: 'One quick line, then a short second thought.', duration: 5 }],
      outputPath: subtitlePath,
      title: 'Forest Friends',
      fontSize: 18,
    });
    const subtitleText = fs.readFileSync(subtitlePath, 'utf8');
    assert(subtitleText.includes('Style: ShortsDefault,Arial,18'));
    assert(subtitleText.includes('Style: StoryLabel,Arial,20'));
    assert(!subtitleText.includes('&H00D7FF&'));
    assert(SubtitleEngine.splitIntoShortsLines('one two three four five six seven eight nine').every((line) => line.split('\\N').length <= 2));

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const provider = new ComfyUiProvider({
      url: `http://127.0.0.1:${port}`,
      enabled: true,
      hardwareTestPassed: true,
      checkpoint: 'test-model.safetensors',
      width: 576,
      height: 1024,
      steps: 20,
      minimumFreeMemoryMB: 0,
    });
    const status = await provider.getStatus();
    assert(status.online && status.modelAvailable);
    assert.strictEqual(status.queueBusy, false);
    const outputPath = path.join(testDir, 'scene.png');
    await assert.rejects(() => provider.generateImage({
      prompt: firstPrompt.prompt,
      negativePrompt: firstPrompt.negativePrompt,
      outputPath,
    }), /test image/);
    const generated = await provider.generateImageCore({
      prompt: firstPrompt.prompt,
      negativePrompt: firstPrompt.negativePrompt,
      outputPath,
    });
    assert.strictEqual(generated.provider, 'comfyui');
    assert(fs.readFileSync(outputPath).subarray(0, 8).equals(fakePng.subarray(0, 8)));

    queueBusy = true;
    const busyStatus = await provider.getStatus();
    assert.strictEqual(busyStatus.generationAllowed, false);
    await assert.rejects(() => provider.generateImageCore({
      prompt: 'test',
      negativePrompt: '',
      outputPath,
    }), /queued or running/);
    queueBusy = false;
    queueAvailable = false;
    const unknownQueueStatus = await provider.getStatus();
    assert.strictEqual(unknownQueueStatus.queueBusy, true);
    assert(unknownQueueStatus.queueCheckError);
    await assert.rejects(() => provider.generateImageCore({
      prompt: 'test',
      negativePrompt: '',
      outputPath,
    }), /queue cannot be checked/);
    queueAvailable = true;

    const disabled = new ComfyUiProvider({ url: 'http://127.0.0.1:8188', enabled: false });
    assert.strictEqual((await disabled.getStatus()).enabled, false);
    await assert.rejects(() => disabled.generateImage({
      prompt: 'test',
      negativePrompt: '',
      outputPath,
    }), /disabled/);
    console.log('Image provider, scene prompt, and 12-scene duration tests passed.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(testDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
