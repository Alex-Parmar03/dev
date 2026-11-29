const { execSync } = require('child_process');
const path = require('path');
const ffmpeg = require('../services/ffmpegUtils').getFfmpegPath();

const vid = path.join(__dirname, '..', 'output', 'storybook_e2e_test', 'final_short.mp4');
execSync(`"${ffmpeg}" -y -ss 00:00:04 -i "${vid}" -vframes 1 "${path.join(__dirname, 'final_short_frame.jpg')}"`, { stdio: 'ignore' });
execSync(`"${ffmpeg}" -y -ss 00:00:14 -i "${vid}" -vframes 1 "${path.join(__dirname, 'final_short_frame2.jpg')}"`, { stdio: 'ignore' });
console.log('Frames extracted!');
