const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const ffmpeg = require('../services/ffmpegUtils').getFfmpegPath();

const refVideos = ['sometimes-the-person-you-high.mp4', 'you-walked-into-my-high.mp4', 'if-i-had-to.mp4'];
const outDir = path.join(__dirname, 'ref_analysis');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

for (const vid of refVideos) {
  const p = path.join('d:', 'Dil ni vato', vid);
  if (!fs.existsSync(p)) {
    console.log('Not found:', p);
    continue;
  }
  console.log('=== Probing:', vid, '===');
  try {
    execSync(`"${ffmpeg}" -i "${p}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (err) {
    const out = (err.stderr || err.stdout || '').toString();
    const durationMatch = out.match(/Duration: ([^,]+)/);
    const videoStreamMatch = out.match(/Stream #0:.*Video: ([^\n]+)/);
    const audioStreamMatch = out.match(/Stream #0:.*Audio: ([^\n]+)/);
    console.log('Duration:', durationMatch ? durationMatch[1] : 'unknown');
    console.log('Video:', videoStreamMatch ? videoStreamMatch[1] : 'unknown');
    console.log('Audio:', audioStreamMatch ? audioStreamMatch[1] : 'unknown');
  }

  const base = vid.replace('.mp4', '');
  try {
    execSync(`"${ffmpeg}" -y -ss 00:00:02 -i "${p}" -vframes 1 "${path.join(outDir, base + '_f1.jpg')}"`, { stdio: 'ignore' });
    execSync(`"${ffmpeg}" -y -ss 00:00:06 -i "${p}" -vframes 1 "${path.join(outDir, base + '_f2.jpg')}"`, { stdio: 'ignore' });
    console.log('Saved frames for', vid);
  } catch(e) {
    console.error('Error extracting frame:', e.message);
  }
}

// Also check our previous output
const testMp4 = path.join(__dirname, '..', 'output', 'upgrade_test_run', 'final_short.mp4');
if (fs.existsSync(testMp4)) {
  console.log('=== Probing our previous output: ===');
  try {
    execSync(`"${ffmpeg}" -i "${testMp4}"`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (err) {
    const out = (err.stderr || err.stdout || '').toString();
    const durationMatch = out.match(/Duration: ([^,]+)/);
    const videoStreamMatch = out.match(/Stream #0:.*Video: ([^\n]+)/);
    console.log('Duration:', durationMatch ? durationMatch[1] : 'unknown');
    console.log('Video:', videoStreamMatch ? videoStreamMatch[1] : 'unknown');
  }
  execSync(`"${ffmpeg}" -y -ss 00:00:02 -i "${testMp4}" -vframes 1 "${path.join(outDir, 'prev_output_f1.jpg')}"`, { stdio: 'ignore' });
}
console.log('Analysis finished.');
