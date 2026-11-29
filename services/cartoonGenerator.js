/**
 * CARTOON SCENE GENERATOR
 * Generates ultra-crisp, high-definition 720x1280 (9:16 portrait) cartoon graphics
 * for YouTube Shorts without requiring a heavy GPU or overloading RAM.
 */

const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const MemoryGuard = require('./memoryGuard');

class CartoonGenerator {
  /**
   * Get themed background SVG based on scene index or mood
   */
  static getBackgroundSvg(sceneNumber, mood) {
    const themes = [
      // Theme 1: Sunny Meadow
      {
        skyTop: '#4FC3F7',
        skyBottom: '#E1F5FE',
        hill1: '#81C784',
        hill2: '#4CAF50',
        sunColor: '#FFD54F',
        sunGlow: '#FFF9C4',
      },
      // Theme 2: Magical Sunset
      {
        skyTop: '#FF7043',
        skyBottom: '#FFE082',
        hill1: '#66BB6A',
        hill2: '#388E3C',
        sunColor: '#FF5722',
        sunGlow: '#FFAB91',
      },
      // Theme 3: Whimsical Forest / Twilight
      {
        skyTop: '#5C6BC0',
        skyBottom: '#B39DDB',
        hill1: '#26A69A',
        hill2: '#00796B',
        sunColor: '#FFF176',
        sunGlow: '#FFFDE7',
      },
      // Theme 4: Celebratory Golden Sky
      {
        skyTop: '#FFB300',
        skyBottom: '#FFF8E1',
        hill1: '#AED581',
        hill2: '#689F38',
        sunColor: '#FF8F00',
        sunGlow: '#FFE082',
      },
    ];

    const t = themes[(sceneNumber - 1) % themes.length];

    return `
      <defs>
        <linearGradient id="skyGrad_${sceneNumber}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${t.skyTop}" />
          <stop offset="65%" stop-color="${t.skyBottom}" />
          <stop offset="100%" stop-color="#FFFFFF" />
        </linearGradient>
        <radialGradient id="sunGrad_${sceneNumber}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${t.sunGlow}" stop-opacity="0.9" />
          <stop offset="100%" stop-color="${t.sunColor}" stop-opacity="0.2" />
        </radialGradient>
      </defs>

      <!-- Sky -->
      <rect width="720" height="1280" fill="url(#skyGrad_${sceneNumber})" />

      <!-- Sun / Glow -->
      <circle cx="580" cy="220" r="140" fill="url(#sunGrad_${sceneNumber})" />
      <circle cx="580" cy="220" r="55" fill="${t.sunColor}" stroke="#FF9800" stroke-width="4" />

      <!-- Cartoon Clouds -->
      <g fill="#FFFFFF" opacity="0.92">
        <path d="M 80,180 a 35,35 0 0,1 60,-10 a 45,45 0 0,1 70,0 a 35,35 0 0,1 40,30 a 25,25 0 0,1 -20,25 l -130,0 a 25,25 0 0,1 -20,-45 z" />
        <path d="M 380,290 a 30,30 0 0,1 50,-10 a 40,40 0 0,1 60,0 a 30,30 0 0,1 35,25 a 20,20 0 0,1 -15,20 l -115,0 a 20,20 0 0,1 -15,-35 z" opacity="0.75" />
      </g>

      <!-- Rolling Cartoon Hills -->
      <path d="M -50,920 Q 200,750 480,880 T 800,850 L 800,1280 L -50,1280 Z" fill="${t.hill1}" opacity="0.8" />
      <path d="M -50,990 Q 280,840 780,970 L 780,1280 L -50,1280 Z" fill="${t.hill2}" />
      <ellipse cx="180" cy="1160" rx="380" ry="140" fill="#2E7D32" opacity="0.4" />
    `;
  }

  /**
   * Get character illustration SVG based on mood
   */
  static getCharacterSvg(mood = 'happy') {
    const cleanMood = (mood || 'happy').toLowerCase();

    // Default character: Energetic cartoon hero (Chintu / Monty)
    let eyesSvg = '';
    let mouthSvg = '';
    let armsSvg = '';
    let badgeText = 'LOOK!';

    if (cleanMood.includes('shock') || cleanMood.includes('surpris')) {
      badgeText = 'WOW!!';
      // Wide shocked eyes
      eyesSvg = `
        <circle cx="310" cy="550" r="28" fill="#FFFFFF" stroke="#263238" stroke-width="5" />
        <circle cx="410" cy="550" r="28" fill="#FFFFFF" stroke="#263238" stroke-width="5" />
        <circle cx="312" cy="552" r="12" fill="#263238" />
        <circle cx="408" cy="552" r="12" fill="#263238" />
        <circle cx="318" cy="546" r="4" fill="#FFFFFF" />
        <circle cx="414" cy="546" r="4" fill="#FFFFFF" />
      `;
      // Open O mouth
      mouthSvg = `
        <ellipse cx="360" cy="625" rx="22" ry="30" fill="#D32F2F" stroke="#263238" stroke-width="5" />
        <ellipse cx="360" cy="635" rx="14" ry="12" fill="#FF8A80" />
      `;
      // Arms up in shock
      armsSvg = `
        <path d="M 270,680 Q 200,610 210,540" fill="none" stroke="#FFA726" stroke-width="22" stroke-linecap="round" />
        <circle cx="210" cy="540" r="16" fill="#FFB74D" stroke="#263238" stroke-width="4" />
        <path d="M 450,680 Q 520,610 510,540" fill="none" stroke="#FFA726" stroke-width="22" stroke-linecap="round" />
        <circle cx="510" cy="540" r="16" fill="#FFB74D" stroke="#263238" stroke-width="4" />
      `;
    } else if (cleanMood.includes('run') || cleanMood.includes('chase')) {
      badgeText = 'ZOOM!';
      // Focused running eyes
      eyesSvg = `
        <circle cx="315" cy="550" r="24" fill="#FFFFFF" stroke="#263238" stroke-width="5" />
        <circle cx="405" cy="550" r="24" fill="#FFFFFF" stroke="#263238" stroke-width="5" />
        <circle cx="323" cy="550" r="10" fill="#263238" />
        <circle cx="413" cy="550" r="10" fill="#263238" />
      `;
      // Gritted running smile
      mouthSvg = `
        <path d="M 330,620 Q 360,645 390,620 Z" fill="#D32F2F" stroke="#263238" stroke-width="5" />
      `;
      // Running arms & dust
      armsSvg = `
        <path d="M 270,680 Q 210,670 190,720" fill="none" stroke="#FFA726" stroke-width="22" stroke-linecap="round" />
        <path d="M 450,680 Q 520,660 540,610" fill="none" stroke="#FFA726" stroke-width="22" stroke-linecap="round" />
        <!-- Speed lines -->
        <g stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity="0.8">
          <line x1="100" y1="740" x2="220" y2="740" />
          <line x1="60" y1="780" x2="190" y2="780" />
          <line x1="90" y1="820" x2="240" y2="820" />
        </g>
      `;
    } else if (cleanMood.includes('celebrat') || cleanMood.includes('laugh')) {
      badgeText = 'YAY!!';
      // Happy squinting smiling eyes
      eyesSvg = `
        <path d="M 295,555 Q 315,535 335,555" fill="none" stroke="#263238" stroke-width="7" stroke-linecap="round" />
        <path d="M 385,555 Q 405,535 425,555" fill="none" stroke="#263238" stroke-width="7" stroke-linecap="round" />
      `;
      // Big open happy smile with tongue
      mouthSvg = `
        <path d="M 320,605 Q 360,670 400,605 Z" fill="#D32F2F" stroke="#263238" stroke-width="5" />
        <path d="M 340,635 Q 360,655 380,635" fill="#FF8A80" />
      `;
      // Celebrating arms in the air
      armsSvg = `
        <path d="M 270,680 Q 210,590 190,520" fill="none" stroke="#FFA726" stroke-width="22" stroke-linecap="round" />
        <circle cx="190" cy="520" r="16" fill="#FFB74D" stroke="#263238" stroke-width="4" />
        <path d="M 450,680 Q 510,590 530,520" fill="none" stroke="#FFA726" stroke-width="22" stroke-linecap="round" />
        <circle cx="530" cy="520" r="16" fill="#FFB74D" stroke="#263238" stroke-width="4" />
        <!-- Confetti -->
        <circle cx="210" cy="420" r="10" fill="#E91E63" />
        <circle cx="510" cy="430" r="12" fill="#00E676" />
        <circle cx="280" cy="380" r="8" fill="#FFD600" />
        <circle cx="440" cy="390" r="9" fill="#00B0FF" />
      `;
    } else {
      // Default: Curious / Cheerful
      badgeText = 'AHA!';
      eyesSvg = `
        <circle cx="315" cy="550" r="24" fill="#FFFFFF" stroke="#263238" stroke-width="5" />
        <circle cx="405" cy="550" r="24" fill="#FFFFFF" stroke="#263238" stroke-width="5" />
        <circle cx="320" cy="548" r="11" fill="#263238" />
        <circle cx="410" cy="548" r="11" fill="#263238" />
        <circle cx="324" cy="544" r="4" fill="#FFFFFF" />
        <circle cx="414" cy="544" r="4" fill="#FFFFFF" />
      `;
      mouthSvg = `
        <path d="M 330,610 Q 360,650 390,610" fill="none" stroke="#263238" stroke-width="6" stroke-linecap="round" />
      `;
      armsSvg = `
        <path d="M 270,680 Q 220,680 200,640" fill="none" stroke="#FFA726" stroke-width="22" stroke-linecap="round" />
        <circle cx="200" cy="640" r="16" fill="#FFB74D" stroke="#263238" stroke-width="4" />
        <path d="M 450,680 Q 500,660 520,610" fill="none" stroke="#FFA726" stroke-width="22" stroke-linecap="round" />
        <circle cx="520" cy="610" r="16" fill="#FFB74D" stroke="#263238" stroke-width="4" />
      `;
    }

    return `
      <!-- Character Body & Shadow -->
      <ellipse cx="360" cy="980" rx="140" ry="35" fill="#1B5E20" opacity="0.3" />

      <!-- Legs -->
      <path d="M 310,810 L 300,940" stroke="#FF7043" stroke-width="26" stroke-linecap="round" />
      <path d="M 410,810 L 420,940" stroke="#FF7043" stroke-width="26" stroke-linecap="round" />
      <!-- Cartoon Shoes -->
      <ellipse cx="290" cy="955" rx="35" ry="20" fill="#D32F2F" stroke="#263238" stroke-width="5" />
      <ellipse cx="430" cy="955" rx="35" ry="20" fill="#D32F2F" stroke="#263238" stroke-width="5" />

      <!-- Arms -->
      ${armsSvg}

      <!-- Torso / Shirt -->
      <path d="M 270,660 C 270,660 260,820 300,830 L 420,830 C 460,820 450,660 450,660 Z" fill="#0288D1" stroke="#263238" stroke-width="6" />
      <polygon points="360,670 340,730 380,730" fill="#FFD54F" stroke="#263238" stroke-width="3" />

      <!-- Head / Face -->
      <ellipse cx="360" cy="565" rx="105" ry="115" fill="#FFB74D" stroke="#263238" stroke-width="7" />
      <!-- Cheeks -->
      <ellipse cx="280" cy="590" rx="16" ry="10" fill="#FF8A80" opacity="0.7" />
      <ellipse cx="440" cy="590" rx="16" ry="10" fill="#FF8A80" opacity="0.7" />

      <!-- Cute Cartoon Hair / Tuft -->
      <path d="M 320,465 Q 360,390 390,455 Q 420,410 430,470 Z" fill="#5D4037" stroke="#263238" stroke-width="5" />

      <!-- Eyes and Mouth -->
      ${eyesSvg}
      ${mouthSvg}

      <!-- Action Callout Badge -->
      <g transform="translate(480, 360)">
        <polygon points="0,0 70,-30 140,-20 180,30 150,90 90,100 20,80" fill="#FFEB3B" stroke="#D50000" stroke-width="5" />
        <text x="85" y="45" font-family="'Impact', Arial, sans-serif" font-size="34" fill="#D50000" text-anchor="middle" font-weight="bold">${badgeText}</text>
      </g>
    `;
  }

  /**
   * Render complete cartoon scene to PNG file
   */
  static renderSceneImage({ sceneNumber, totalScenes, title, mood, visualDescription, outputPath }) {
    MemoryGuard.assertSafeHeadroom(`Cartoon Scene ${sceneNumber}`);

    const safeTitle = (title || 'Cartoon Adventure').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const bgSvg = this.getBackgroundSvg(sceneNumber, mood);
    const characterSvg = this.getCharacterSvg(mood);

    const fullSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280">
        <!-- Background -->
        ${bgSvg}

        <!-- Top Title Ribbon -->
        <g transform="translate(360, 90)">
          <rect x="-280" y="-35" width="560" height="70" rx="35" fill="#263238" opacity="0.9" stroke="#FFD54F" stroke-width="4" />
          <text x="0" y="8" font-family="Arial, sans-serif" font-size="28" fill="#FFFFFF" text-anchor="middle" font-weight="bold">
            ${safeTitle} • SCENE ${sceneNumber}/${totalScenes}
          </text>
        </g>

        <!-- Main Cartoon Character -->
        ${characterSvg}

        <!-- Sparkles / Stars -->
        <g fill="#FFF" stroke="#FFD700" stroke-width="2">
          <polygon points="120,480 125,495 140,500 125,505 120,520 115,505 100,500 115,495" />
          <polygon points="620,680 623,690 635,693 623,697 620,708 617,697 605,693 617,690" />
        </g>
      </svg>
    `;

    try {
      const resvg = new Resvg(fullSvg, {
        fitTo: { mode: 'width', value: 720 },
      });
      const pngBuffer = resvg.render().asPng();
      fs.writeFileSync(outputPath, pngBuffer);
      console.log(`[CartoonGenerator] Generated scene ${sceneNumber} PNG: ${path.basename(outputPath)} (${pngBuffer.length} bytes)`);
      return outputPath;
    } catch (err) {
      console.error(`[CartoonGenerator] Failed to render scene ${sceneNumber}: ${err.message}`);
      throw err;
    }
  }

  /**
   * Render all scenes for a project
   */
  static async renderAllScenes({ scenes, title, outputDir }) {
    const images = [];
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const imgPath = path.join(outputDir, `scene_${i + 1}.png`);
      this.renderSceneImage({
        sceneNumber: i + 1,
        totalScenes: scenes.length,
        title: title,
        mood: scene.characterMood,
        visualDescription: scene.visualDescription,
        outputPath: imgPath,
      });
      scene.imagePath = imgPath;
      images.push(imgPath);
    }
    return images;
  }
}

module.exports = CartoonGenerator;
