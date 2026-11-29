/**
 * AUDIO UTILS
 * Procedural royalty-free cartoon background music generator and audio helpers.
 */

const fs = require('fs');
const path = require('path');

class AudioUtils {
  /**
   * Generate a cheerful, gentle cartoon background music track in WAV format
   */
  static generateCartoonBgm(durationSeconds = 30, outputPath) {
    const sampleRate = 22050; // Lean sample rate for fast generation and low memory
    const numSamples = Math.floor(sampleRate * durationSeconds);
    const bytesPerSample = 2; // 16-bit PCM
    const dataSize = numSamples * bytesPerSample;
    const buffer = Buffer.alloc(44 + dataSize);

    // 1. Write WAV Header
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + dataSize, 4);
    buffer.write('WAVE', 8);
    buffer.write('fmt ', 12);
    buffer.writeUInt32LE(16, 16); // Subchunk1Size
    buffer.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
    buffer.writeUInt16LE(1, 22); // NumChannels (1 = Mono)
    buffer.writeUInt32LE(sampleRate, 24); // SampleRate
    buffer.writeUInt32LE(sampleRate * bytesPerSample, 28); // ByteRate
    buffer.writeUInt16LE(bytesPerSample, 32); // BlockAlign
    buffer.writeUInt16LE(16, 34); // BitsPerSample
    buffer.write('data', 36);
    buffer.writeUInt32LE(dataSize, 40);

    // 2. Synthesize Cheerful Pentatonic Music Box Notes
    // Notes: C4(261.6), D4(293.7), E4(329.6), G4(392.0), A4(440.0), C5(523.3)
    const melody = [
      261.63, 329.63, 392.00, 523.25, 440.00, 392.00, 329.63, 293.66,
      261.63, 392.00, 440.00, 523.25, 392.00, 329.63, 293.66, 261.63,
    ];
    const beatLength = sampleRate * 0.45; // ~133 BPM

    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const beatIndex = Math.floor(i / beatLength) % melody.length;
      const freq = melody[beatIndex];
      const posInBeat = (i % beatLength) / beatLength;

      // Percussive bell/chime envelope (fast attack, exponential decay)
      const envelope = Math.exp(-posInBeat * 5.0);

      // Fundamental + 2nd harmonic for rich music-box chime tone
      const wave = Math.sin(2 * Math.PI * freq * (i / sampleRate)) * 0.7 +
                   Math.sin(4 * Math.PI * freq * (i / sampleRate)) * 0.3;

      // Soft volume (0.15) so it doesn't overpower the voiceover
      const sample = Math.floor(wave * envelope * 0.15 * 32767);
      buffer.writeInt16LE(Math.max(-32768, Math.min(32767, sample)), offset);
      offset += 2;
    }

    fs.writeFileSync(outputPath, buffer);
    console.log(`[AudioUtils] Generated cheerful background music: ${path.basename(outputPath)} (${(durationSeconds).toFixed(1)}s)`);
    return outputPath;
  }
}

module.exports = AudioUtils;
