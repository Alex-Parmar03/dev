const { Resvg } = require('@resvg/resvg-js');
const fs = require('fs');

const svg = `<svg width="720" height="1280" viewBox="0 0 720 1280" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#1A237E" />
      <stop offset="40%" stop-color="#3949AB" />
      <stop offset="70%" stop-color="#FF7043" />
      <stop offset="100%" stop-color="#FFA726" />
    </linearGradient>
    <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF9C4" stop-opacity="1.0" />
      <stop offset="35%" stop-color="#FFE082" stop-opacity="0.8" />
      <stop offset="70%" stop-color="#FFB74D" stop-opacity="0.3" />
      <stop offset="100%" stop-color="#FF9800" stop-opacity="0.0" />
    </radialGradient>
    <linearGradient id="volumetric" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF8E1" stop-opacity="0.45" />
      <stop offset="60%" stop-color="#FFE082" stop-opacity="0.15" />
      <stop offset="100%" stop-color="#FFA726" stop-opacity="0.0" />
    </linearGradient>
    <radialGradient id="vignette" cx="50%" cy="50%" r="55%">
      <stop offset="60%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#050811" stop-opacity="0.65" />
    </radialGradient>
  </defs>

  <!-- Sky -->
  <rect width="720" height="1280" fill="url(#skyGrad)" />

  <!-- Sun Glow -->
  <circle cx="360" cy="500" r="380" fill="url(#sunGlow)" />

  <!-- Mountain Silhouette -->
  <path d="M -50,850 Q 180,680 380,820 T 780,720 L 780,1280 L -50,1280 Z" fill="#2E1C44" opacity="0.85" />
  
  <!-- God Rays -->
  <polygon points="360,500 100,1280 240,1280" fill="url(#volumetric)" />
  <polygon points="360,500 480,1280 620,1280" fill="url(#volumetric)" />

  <!-- Floating golden dust / fireflies -->
  <g fill="#FFF59D" opacity="0.85">
    <circle cx="200" cy="650" r="4" />
    <circle cx="320" cy="720" r="3" />
    <circle cx="450" cy="680" r="5" />
    <circle cx="580" cy="760" r="3" />
  </g>

  <!-- Vignette -->
  <rect width="720" height="1280" fill="url(#vignette)" />
</svg>`;

const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 720 } });
const png = resvg.render().asPng();
fs.writeFileSync('scratch/test_storybook_frame.png', png);
console.log('Successfully rendered test storybook frame, size:', png.length, 'bytes');
