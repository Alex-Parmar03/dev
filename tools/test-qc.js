const QcValidator = require('../services/qcValidator');
const path = require('path');

const projectDir = path.join(__dirname, '..', 'output', 'upgrade_test_run');
const finalVideoPath = path.join(projectDir, 'final_short.mp4');
const story = {
  title: 'Monty & Benny',
  characters: [{ name: 'Monty', type: 'monkey' }, { name: 'Benny', type: 'rabbit' }],
  scenes: [ { sceneNumber: 1 }, { sceneNumber: 2 }, { sceneNumber: 3 }, { sceneNumber: 4 }, { sceneNumber: 5 } ]
};

const rep = QcValidator.validateProject({
  projectDir,
  story,
  targetDuration: 25,
  finalVideoPath,
  enableSubtitles: true
});
console.log('QC Test Passed:', rep.passed);
