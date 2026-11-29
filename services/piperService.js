/**
 * PIPER TTS SERVICE (Local Offline Speech Synthesizer)
 * Fast, lightweight, zero-cloud TTS engine.
 * Supports English, Hindi, and Gujarati (via Indic phoneme mapping).
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const config = require('../config/app-config.json');
const MemoryGuard = require('./memoryGuard');

class PiperService {
  /**
   * Resolve piper binary path
   */
  static getBinaryPath() {
    const local = path.resolve(__dirname, '..', config.piper.binPath);
    if (fs.existsSync(local)) return local;

    // Check system piper
    return 'piper';
  }

  /**
   * Resolve voice model and config for given language
   */
  static getVoicePaths(language = 'en') {
    const baseDir = path.resolve(__dirname, '..', 'tools', 'piper');
    if (language === 'hi') {
      const hiModel = path.join(baseDir, 'hi_IN-pratham-medium.onnx');
      const hiConfig = path.join(baseDir, 'hi_IN-pratham-medium.onnx.json');
      if (fs.existsSync(hiModel)) {
        return { model: hiModel, config: hiConfig };
      }
    }
    if (language === 'gu') {
      const gujaratiModel = fs.readdirSync(baseDir).find((name) => /^gu[_-].+\.onnx$/i.test(name));
      if (gujaratiModel) {
        const model = path.join(baseDir, gujaratiModel);
        const configPath = `${model}.json`;
        return { model, config: configPath };
      }
      throw new Error('No Gujarati-specific Piper voice is installed. A Hindi voice will not be substituted for Gujarati.');
    }

    if (language !== 'en') throw new Error(`Unsupported Piper language "${language}".`);
    const enModel = path.join(baseDir, 'en_US-lessac-medium.onnx');
    const enConfig = path.join(baseDir, 'en_US-lessac-medium.onnx.json');
    return { model: enModel, config: enConfig };
  }

  static getAvailableLanguages() {
    const baseDir = path.resolve(__dirname, '..', 'tools', 'piper');
    const models = {
      en: path.join(baseDir, 'en_US-lessac-medium.onnx'),
      hi: path.join(baseDir, 'hi_IN-pratham-medium.onnx'),
    };
    const gujarati = fs.readdirSync(baseDir).find((name) => /^gu[_-].+\.onnx$/i.test(name));
    if (gujarati) models.gu = path.join(baseDir, gujarati);
    return Object.keys(models).filter((language) => fs.existsSync(models[language]));
  }

  /**
   * Read exact duration of a WAV file in seconds from its header
   */
  static getWavDuration(filePath) {
    try {
      const buffer = Buffer.alloc(44);
      const fd = fs.openSync(filePath, 'r');
      fs.readSync(fd, buffer, 0, 44, 0);
      fs.closeSync(fd);

      const byteRate = buffer.readUInt32LE(28);
      const stats = fs.statSync(filePath);
      const dataSize = stats.size - 44;

      if (byteRate > 0) {
        return dataSize / byteRate;
      }
    } catch (e) {
      console.warn(`[PiperService] Could not read WAV duration directly: ${e.message}`);
    }
    return 3.0; // safe fallback
  }

  /**
   * Synthesize audio for an individual scene
   */
  static synthesizeSceneAudio({ text, language = 'en', outputFile }) {
    return new Promise((resolve, reject) => {
      MemoryGuard.assertSafeHeadroom('Piper Speech Synthesis');

      const piperExe = this.getBinaryPath();
      const voice = this.getVoicePaths(language);

      if (!fs.existsSync(piperExe)) {
        return reject(new Error(`Piper binary not found at ${piperExe}`));
      }
      if (!fs.existsSync(voice.model)) {
        return reject(new Error(`Piper model not found at ${voice.model}`));
      }

      const spokenText = text.trim();

      console.log(`[PiperService] Generating audio for (${language}): "${text.substring(0, 40)}..."`);

      const args = ['--model', voice.model, '--output_file', outputFile];
      if (fs.existsSync(voice.config)) {
        args.push('--config', voice.config);
      }

      const proc = spawn(piperExe, args);

      proc.stdin.write(spokenText + '\n');
      proc.stdin.end();

      let stderr = '';
      proc.stderr.on('data', (d) => (stderr += d.toString()));

      proc.on('close', (code) => {
        if (code === 0 && fs.existsSync(outputFile)) {
          const duration = this.getWavDuration(outputFile);
          console.log(`[PiperService] Audio synthesized: ${path.basename(outputFile)} (${duration.toFixed(2)}s)`);
          resolve({ outputFile, duration });
        } else {
          reject(new Error(`Piper failed with code ${code}: ${stderr}`));
        }
      });

      proc.on('error', reject);
    });
  }

  /**
   * Synthesize all scenes in a story sequentially and build an SRT subtitle file
   */
  static async synthesizeStoryAudio({ scenes, language = 'en', outputDir }) {
    const audioFiles = [];
    let currentTime = 0;
    const srtEntries = [];

    const formatSrtTime = (seconds) => {
      const pad = (num, size) => ('000' + num).slice(-size);
      const hrs = Math.floor(seconds / 3600);
      const mins = Math.floor((seconds % 3600) / 60);
      const secs = Math.floor(seconds % 60);
      const ms = Math.floor((seconds % 1) * 1000);
      return `${pad(hrs, 2)}:${pad(mins, 2)}:${pad(secs, 2)},${pad(ms, 3)}`;
    };

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const sceneAudioPath = path.join(outputDir, `scene_${i + 1}.wav`);

      const result = await this.synthesizeSceneAudio({
        text: scene.narration,
        language: language,
        outputFile: sceneAudioPath,
      });

      scene.duration = result.duration;
      audioFiles.push(sceneAudioPath);

      // Add to SRT entries
      const startTime = currentTime;
      const endTime = currentTime + result.duration;
      srtEntries.push(`${i + 1}\n${formatSrtTime(startTime)} --> ${formatSrtTime(endTime)}\n${scene.narration}\n`);
      currentTime = endTime;
    }

    // Write SRT file
    const srtPath = path.join(outputDir, 'subtitles.srt');
    fs.writeFileSync(srtPath, srtEntries.join('\n'), 'utf8');

    return {
      audioFiles,
      srtPath,
      totalDuration: currentTime,
    };
  }
}

module.exports = PiperService;
