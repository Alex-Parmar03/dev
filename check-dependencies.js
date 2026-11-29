/**
 * ZERO-BUDGET AI YOUTUBE STUDIO - DEPENDENCY CHECKER (PHASE 1)
 */

const { execSync } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');
const fs = require('fs');

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

function checkCommand(command) {
  try {
    const stdout = execSync(command, { stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 })
      .toString()
      .trim();
    return { ok: true, output: stdout.split('\n')[0] };
  } catch (e) {
    return { ok: false, error: 'Not in system PATH' };
  }
}

function checkHttp(url, timeoutMs = 2000) {
  return new Promise((resolve) => {
    try {
      const u = new URL(url);
      const req = http.get(
        { hostname: u.hostname, port: u.port, path: u.pathname, timeout: timeoutMs },
        (res) => {
          let data = '';
          res.on('data', (c) => (data += c));
          res.on('end', () => resolve({ ok: res.statusCode === 200, data }));
        }
      );
      req.on('timeout', () => { req.destroy(); resolve({ ok: false }); });
      req.on('error', () => resolve({ ok: false }));
    } catch (e) {
      resolve({ ok: false });
    }
  });
}

async function run() {
  console.log('\n' + '='.repeat(68));
  console.log(`${COLORS.bold}${COLORS.cyan}  ZERO-BUDGET AI YOUTUBE STUDIO - PHASE 1 DEPENDENCY CHECKER${COLORS.reset}`);
  console.log('='.repeat(68) + '\n');

  // 1. Hardware
  const totalRamGB = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
  const freeRamGB = (os.freemem() / 1024 / 1024 / 1024).toFixed(2);
  const cpus = os.cpus();
  console.log(`${COLORS.bold}[1] Hardware & Memory Guard${COLORS.reset}`);
  console.log(`  - OS:           ${os.type()} ${os.release()} (${os.arch()})`);
  console.log(`  - CPU:          ${cpus[0]?.model || 'AMD Ryzen'} (${cpus.length} logical cores)`);
  console.log(`  - Total RAM:    ${totalRamGB} GB`);
  console.log(`  - Free RAM:     ${freeRamGB} GB`);
  console.log(`  - Guard Mode:   Sequential Pipeline Active (Zero-Crash Mode Enabled)`);
  console.log('');

  // 2. Core Runtimes
  console.log(`${COLORS.bold}[2] Base Runtimes${COLORS.reset}`);
  const nodeCheck = checkCommand('node -v');
  const npmCheck = checkCommand('npm -v');
  const gitCheck = checkCommand('git --version');
  printStatus('Node.js', nodeCheck.ok, nodeCheck.output);
  printStatus('npm', npmCheck.ok, npmCheck.output);
  printStatus('Git', gitCheck.ok, gitCheck.output);
  console.log('');

  // 3. Media Processing (FFmpeg)
  console.log(`${COLORS.bold}[3] Media Processing Engine (FFmpeg)${COLORS.reset}`);
  let ffmpegOk = false;
  let ffmpegDetail = '';
  try {
    const f = require('@ffmpeg-installer/ffmpeg');
    if (f.path && fs.existsSync(f.path)) {
      ffmpegOk = true;
      ffmpegDetail = `Local Bundled @ ${path.basename(f.path)}`;
    }
  } catch (e) {}

  if (!ffmpegOk) {
    const sysFfmpeg = checkCommand('ffmpeg -version');
    if (sysFfmpeg.ok) {
      ffmpegOk = true;
      ffmpegDetail = `System PATH (${sysFfmpeg.output})`;
    }
  }
  printStatus('FFmpeg (9:16 Video)', ffmpegOk, ffmpegDetail || 'Missing');
  console.log('');

  // 4. Voice Engine (Piper TTS)
  console.log(`${COLORS.bold}[4] Local Voice Engine (Piper TTS)${COLORS.reset}`);
  const localPiper = path.join(__dirname, 'tools', 'piper', 'piper', 'piper.exe');
  const piperOk = fs.existsSync(localPiper);
  const enVoice = fs.existsSync(path.join(__dirname, 'tools', 'piper', 'en_US-lessac-medium.onnx'));
  const hiVoice = fs.existsSync(path.join(__dirname, 'tools', 'piper', 'hi_IN-pratham-medium.onnx'));
  const guVoice = fs.readdirSync(path.join(__dirname, 'tools', 'piper')).some((name) => /^gu[_-].+\.onnx$/i.test(name));
  let voiceDetails = [];
  if (enVoice) voiceDetails.push('English (Lessac)');
  if (hiVoice) voiceDetails.push('Hindi (Pratham)');
  if (guVoice) voiceDetails.push('Gujarati');
  else voiceDetails.push('Gujarati unavailable (no Gujarati-specific model)');
  printStatus('Piper TTS Engine', piperOk, piperOk ? `Local Binary Ready (${voiceDetails.join(', ')})` : 'Missing');
  console.log('');

  // 5. Visual Art Providers
  console.log(`${COLORS.bold}[5] Scene Illustration Providers${COLORS.reset}`);
  let resvgOk = false;
  try {
    require('@resvg/resvg-js');
    resvgOk = true;
  } catch (e) {}
  printStatus('Legacy vector renderer', resvgOk, resvgOk ? 'Available only by explicit selection; not AI artwork' : 'Missing');
  const imageConfig = require('./config/app-config.json').images.comfyUi;
  const comfyStatus = await checkHttp('http://127.0.0.1:8188/system_stats');
  const comfyModels = await checkHttp('http://127.0.0.1:8188/models/checkpoints');
  let comfyReady = false;
  let comfyDetail = 'Unavailable; local inference is disabled';
  if (comfyStatus.ok && comfyModels.ok) {
    try {
      const checkpoints = JSON.parse(comfyModels.data);
      comfyReady = imageConfig.enabled && imageConfig.hardwareTestPassed && checkpoints.includes(imageConfig.checkpoint);
      comfyDetail = comfyReady
        ? `Ready (${imageConfig.checkpoint})`
        : 'Service detected but opt-in hardware-test/model settings are not complete';
    } catch (e) {
      comfyDetail = 'Service response invalid';
    }
  }
  printStatus('ComfyUI scene artwork', comfyReady, comfyDetail);
  console.log('');

  // 6. Story & Script AI (Ollama)
  console.log(`${COLORS.bold}[6] Story AI (Ollama)${COLORS.reset}`);
  const ollamaHttp = await checkHttp('http://127.0.0.1:11434/api/tags');
  let ollamaDetail = '';
  if (ollamaHttp.ok) {
    try {
      const data = JSON.parse(ollamaHttp.data);
      const names = (data.models || []).map((m) => m.name).join(', ') || 'No models pulled yet';
      ollamaDetail = `Online (Models: ${names})`;
    } catch (e) {
      ollamaDetail = 'Online';
    }
  } else {
    ollamaDetail = 'Offline (built-in story synthesizer active; no image fallback)';
  }
  printStatus('Ollama (llama3.2:1b)', ollamaHttp.ok, ollamaDetail);
  console.log('');

  // Final Assessment
  console.log('='.repeat(68));
  if (nodeCheck.ok && npmCheck.ok && ffmpegOk && piperOk && resvgOk && comfyReady) {
    console.log(`${COLORS.green}${COLORS.bold}  STATUS: Local ComfyUI image pipeline is configured.${COLORS.reset}`);
  } else if (nodeCheck.ok && npmCheck.ok && ffmpegOk && piperOk && resvgOk) {
    console.log(`${COLORS.yellow}${COLORS.bold}  STATUS: Core studio is ready; cinematic image generation is not configured. Choose legacy vectors explicitly or configure/test ComfyUI.${COLORS.reset}`);
  } else {
    console.log(`${COLORS.yellow}${COLORS.bold}  STATUS: SOME DEPENDENCIES ARE STILL REQUIRED.${COLORS.reset}`);
  }
  console.log('='.repeat(68) + '\n');
}

function printStatus(label, isOk, detail) {
  const icon = isOk ? `${COLORS.green}[✓ PASS]${COLORS.reset}` : `${COLORS.yellow}[⚡ INFO]${COLORS.reset}`;
  console.log(`  ${icon} ${COLORS.bold}${label.padEnd(25)}${COLORS.reset} ${detail}`);
}

run();
