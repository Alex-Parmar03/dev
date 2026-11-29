const assert = require('assert');
const fs = require('fs');
const path = require('path');
const BlenderMovieEngine = require('../services/blenderMovieEngine');
const ScreenplayEngine = require('../services/screenplayEngine');
const VideoService = require('../services/videoService');

function main() {
  const sourceStory = 'A little monkey finds a hungry rabbit in a beautiful jungle. The monkey decides to help him. Together they search for food, face a funny adventure and finally share delicious fruits.';
  const screenplay = ScreenplayEngine.buildScreenplay(sourceStory, 30);
  assert.strictEqual(screenplay.sourceText, sourceStory);
  assert.deepStrictEqual(screenplay.scenes.map((scene) => scene.narration), [
    'A little monkey finds a hungry rabbit in a beautiful jungle.',
    'The monkey decides to help him.',
    'Together they search for food, face a funny adventure and finally share delicious fruits.',
  ]);
  assert.deepStrictEqual(screenplay.characters.map((character) => character.type), ['monkey', 'rabbit']);
  assert(screenplay.scenes.every((scene) => scene.characterActions.length > 0));
  const longStory = Array.from({ length: 20 }, (_, index) =>
    `The monkey and rabbit discover a new jungle path ${index + 1}.`
  ).join(' ');
  const longScreenplay = ScreenplayEngine.buildScreenplay(longStory, 30);
  assert.strictEqual(longScreenplay.scenes.length, 5);
  assert.strictEqual(longScreenplay.scenes.map((scene) => scene.narration).join(' '), longStory);
  const changingSettings = ScreenplayEngine.buildScreenplay(
    'A monkey walks through the jungle. The monkey reaches the beach. The monkey visits a village. The monkey sees a city. The monkey enters a magical forest.',
    30
  );
  assert.deepStrictEqual(changingSettings.scenes.map((scene) => scene.setting), [
    'jungle',
    'beach',
    'village',
    'city',
    'fantasy forest',
  ]);
  assert.strictEqual(ScreenplayEngine.detectLanguage('આ એક વાર્તા છે.'), 'gu');
  assert.strictEqual(ScreenplayEngine.detectLanguage('यह एक कहानी है।'), 'hi');

  const renderer = BlenderMovieEngine.getStatus();
  assert(renderer.installed, 'Expected Blender to be installed for 3D rendering.');
  assert(fs.existsSync(path.resolve(__dirname, 'blender_render_scene.py')));
  if (renderer.memoryEligible) {
    assert.doesNotThrow(() => BlenderMovieEngine.assertSafeToRender());
  } else {
    assert.throws(() => BlenderMovieEngine.assertSafeToRender(), /protect this PC/);
  }

  const hasXfade = VideoService.supportsFilter('xfade');
  if (!hasXfade) {
    assert(VideoService.supportsFilter('concat'));
    assert(VideoService.supportsFilter('fade'));
    assert(VideoService.supportsFilter('afade'));
  }
  console.log(`Screenplay, Blender availability, RAM gate, and FFmpeg transition checks passed. Blender render skipped; free RAM ${renderer.freeMemoryMB}/${renderer.minimumFreeMemoryMB} MB.`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
