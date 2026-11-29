const fs = require('fs');
const path = require('path');

const configPath = path.resolve(__dirname, '..', 'config', 'app-config.json');

function readConfig() {
  return JSON.parse(fs.readFileSync(configPath, 'utf8'));
}

function getImageSettings() {
  const config = readConfig();
  const defaults = {
    defaultProvider: 'cinematic_storybook',
    comfyUi: {
      url: 'http://127.0.0.1:8188',
      enabled: false,
      hardwareTestPassed: false,
      checkpoint: '',
      width: 576,
      height: 1024,
      steps: 20,
    },
  };
  return {
    defaultProvider: config.images && config.images.defaultProvider || defaults.defaultProvider,
    comfyUi: Object.assign({}, defaults.comfyUi, config.images && config.images.comfyUi),
  };
}

function getHardwareSettings() {
  const config = readConfig();
  return config.hardware || {};
}

function updateImageSettings(updates) {
  const config = readConfig();
  const current = Object.assign({
    url: 'http://127.0.0.1:8188',
    enabled: false,
    hardwareTestPassed: false,
    checkpoint: '',
    width: 576,
    height: 1024,
    steps: 20,
  }, config.images && config.images.comfyUi);
  const next = Object.assign({}, current, updates);
  config.images = Object.assign({}, config.images, {
    defaultProvider: 'comfyui',
    comfyUi: next,
  });

  const tempPath = `${configPath}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(config, null, 2), 'utf8');
    fs.renameSync(tempPath, configPath);
  } catch (error) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    throw error;
  }
  return next;
}

function getTestResultPath() {
  return path.resolve(__dirname, '..', 'output', 'image-settings', 'performance-test.json');
}

function readTestResult() {
  const resultPath = getTestResultPath();
  if (!fs.existsSync(resultPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(resultPath, 'utf8'));
  } catch (error) {
    throw new Error(`Could not read the last image generation test result: ${error.message}`);
  }
}

function writeTestResult(result) {
  const resultPath = getTestResultPath();
  fs.mkdirSync(path.dirname(resultPath), { recursive: true });
  const tempPath = `${resultPath}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(result, null, 2), 'utf8');
    fs.renameSync(tempPath, resultPath);
  } catch (error) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    throw error;
  }
  return result;
}

module.exports = {
  getImageSettings,
  getHardwareSettings,
  updateImageSettings,
  getTestResultPath,
  readTestResult,
  writeTestResult,
};
