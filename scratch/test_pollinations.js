const https = require('https');
const fs = require('fs');
const path = require('path');

const prompt = encodeURIComponent('cinematic storybook illustration, a cute clever monkey in red vest walking through a lush jungle, sunbeams filtering through trees, highly detailed, hand painted, masterpiece');
const url = `https://image.pollinations.ai/prompt/${prompt}?width=576&height=1024&nologo=true&seed=100`;

console.log('Requesting free AI image from Pollinations...');
const outPath = path.join(__dirname, 'test_ai_scene.jpg');

const req = https.get(url, { timeout: 30000 }, (res) => {
  console.log('Response status:', res.statusCode);
  if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
    console.log('Redirect to:', res.headers.location);
    return;
  }
  const fileStream = fs.createWriteStream(outPath);
  res.pipe(fileStream);
  fileStream.on('finish', () => {
    fileStream.close();
    console.log('Saved image to', outPath, 'size:', fs.statSync(outPath).size, 'bytes');
  });
});

req.on('error', (err) => {
  console.error('Request error:', err.message);
});
req.on('timeout', () => {
  req.destroy();
  console.error('Request timed out');
});
