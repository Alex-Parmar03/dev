/**
 * SCENE-BY-SCENE VISUAL ENGINE
 * Renders distinct, multi-layered background environments and props
 * with environmental animation support.
 */

class SceneEngine {
  /**
   * Render layered background based on setting name and animation frame
   */
  static renderBackground(setting = 'forest_clearing', animPhase = 0) {
    const cloudShift = (animPhase * 80) % 720;
    const leafSway = Math.sin(animPhase * 2 * Math.PI) * 12;

    switch (setting) {
      case 'jungle_wide':
        return `
          <!-- JUNGLE WIDE ESTABLISHING SHOT -->
          <defs>
            <linearGradient id="jungleSky" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#29B6F6" />
              <stop offset="60%" stop-color="#81D4FA" />
              <stop offset="100%" stop-color="#E1F5FE" />
            </linearGradient>
            <linearGradient id="canopyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#1B5E20" />
              <stop offset="100%" stop-color="#2E7D32" />
            </linearGradient>
          </defs>
          <rect width="720" height="1280" fill="url(#jungleSky)" />

          <!-- Distant Purple Mountains -->
          <polygon points="-50,750 180,480 390,720 540,510 770,750 770,1280 -50,1280" fill="#7E57C2" opacity="0.35" />
          <polygon points="100,750 320,540 500,740 770,610 770,1280 100,1280" fill="#5C6BC0" opacity="0.45" />

          <!-- Drifting Clouds -->
          <g fill="#FFFFFF" opacity="0.85" transform="translate(${cloudShift}, 0)">
            <ellipse cx="120" cy="180" rx="60" ry="25" />
            <ellipse cx="160" cy="170" rx="45" ry="30" />
            <ellipse cx="200" cy="180" rx="50" ry="22" />
            <ellipse cx="480" cy="240" rx="70" ry="28" />
            <ellipse cx="530" cy="230" rx="50" ry="32" />
          </g>

          <!-- Midground Jungle Trees -->
          <path d="M -40,820 Q 150,680 360,780 T 760,740 L 760,1280 L -40,1280 Z" fill="#388E3C" opacity="0.85" />

          <!-- Canopy Leaves from Top -->
          <path d="M -20,-30 Q 180,120 420,-20 Q 560,90 750,-30 L 750,-50 L -20,-50 Z" fill="url(#canopyGrad)" />
          <path d="M 60,0 Q 80,180 70,260" stroke="#4E342E" stroke-width="8" fill="none" />
          <!-- Hanging Vines -->
          <path d="M 620,0 Q ${640 + leafSway},160 ${630 + leafSway},240" stroke="#4E342E" stroke-width="8" fill="none" />

          <!-- Ground Jungle Floor -->
          <path d="M -50,960 Q 240,880 770,950 L 770,1280 L -50,1280 Z" fill="#2E7D32" />
          <!-- Tropical Bush Foliage -->
          <circle cx="100" cy="980" r="85" fill="#1B5E20" />
          <circle cx="640" cy="970" r="95" fill="#1B5E20" />
        `;

      case 'river_bank':
        return `
          <!-- RIVER BANK SHOT -->
          <defs>
            <linearGradient id="riverGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#0288D1" />
              <stop offset="50%" stop-color="#29B6F6" />
              <stop offset="100%" stop-color="#01579B" />
            </linearGradient>
          </defs>
          <rect width="720" height="1280" fill="#81D4FA" />

          <!-- Distant Hills -->
          <path d="M -40,650 Q 300,500 760,620 L 760,1280 L -40,1280 Z" fill="#A5D6A7" />

          <!-- Winding Sparkling River -->
          <path d="M 180,680 C 260,820 120,950 200,1280 L 520,1280 C 420,980 540,820 420,680 Z" fill="url(#riverGrad)" />
          <!-- River animated ripples -->
          <g stroke="#E1F5FE" stroke-width="4" stroke-linecap="round" opacity="0.8">
            <line x1="${240 + leafSway}" y1="820" x2="${290 + leafSway}" y2="820" />
            <line x1="${270 - leafSway}" y1="920" x2="${340 - leafSway}" y2="920" />
            <line x1="${220 + leafSway}" y1="1050" x2="${310 + leafSway}" y2="1050" />
          </g>

          <!-- River Bank Stones -->
          <ellipse cx="170" cy="880" rx="35" ry="18" fill="#78909C" stroke="#263238" stroke-width="4" />
          <ellipse cx="460" cy="940" rx="42" ry="22" fill="#90A4AE" stroke="#263238" stroke-width="4" />
          <ellipse cx="490" cy="1020" rx="30" ry="16" fill="#78909C" stroke="#263238" stroke-width="4" />

          <!-- Riverbank Grass -->
          <path d="M -50,860 Q 140,840 170,1280 L -50,1280 Z" fill="#4CAF50" />
          <path d="M 770,870 Q 520,860 480,1280 L 770,1280 Z" fill="#388E3C" />
        `;

      case 'berry_grove':
        return `
          <!-- BERRY GROVE DISCOVERY SHOT -->
          <rect width="720" height="1280" fill="#E8F5E9" />
          <!-- Sunny sky background -->
          <circle cx="580" cy="220" r="70" fill="#FFD54F" stroke="#FF9800" stroke-width="5" />

          <!-- Distant Orchard -->
          <ellipse cx="360" cy="680" rx="420" ry="200" fill="#A5D6A7" opacity="0.6" />

          <!-- Ground -->
          <rect y="840" width="720" height="440" fill="#43A047" />

          <!-- Massive Berry Bushes with Ripe Fruits -->
          <g id="berryBushes">
            <circle cx="160" cy="850" r="110" fill="#2E7D32" stroke="#1B5E20" stroke-width="6" />
            <circle cx="280" cy="870" r="90" fill="#388E3C" stroke="#1B5E20" stroke-width="6" />
            <circle cx="560" cy="860" r="115" fill="#2E7D32" stroke="#1B5E20" stroke-width="6" />
            
            <!-- Bright Red & Purple Berries on the bushes -->
            <circle cx="120" cy="820" r="14" fill="#E53935" stroke="#263238" stroke-width="3" />
            <circle cx="150" cy="845" r="16" fill="#D81B60" stroke="#263238" stroke-width="3" />
            <circle cx="190" cy="815" r="15" fill="#E53935" stroke="#263238" stroke-width="3" />
            <circle cx="170" cy="880" r="14" fill="#8E24AA" stroke="#263238" stroke-width="3" />
            
            <circle cx="520" cy="820" r="15" fill="#E53935" stroke="#263238" stroke-width="3" />
            <circle cx="565" cy="840" r="16" fill="#D81B60" stroke="#263238" stroke-width="3" />
            <circle cx="600" cy="820" r="14" fill="#8E24AA" stroke="#263238" stroke-width="3" />
            <circle cx="550" cy="880" r="15" fill="#E53935" stroke="#263238" stroke-width="3" />
          </g>

          <!-- Floating Butterly in the air -->
          <g transform="translate(${380 + leafSway * 2}, ${450 + Math.cos(animPhase * Math.PI) * 20})">
            <path d="M 0,0 C -25,-30 -40,-10 -5,5 Z" fill="#FF4081" stroke="#263238" stroke-width="3" />
            <path d="M 0,0 C 25,-30 40,-10 5,5 Z" fill="#FF4081" stroke="#263238" stroke-width="3" />
            <line x1="0" y1="-10" x2="0" y2="8" stroke="#263238" stroke-width="3" />
          </g>
        `;

      case 'sunset_hilltop':
        return `
          <!-- CELEBRATION SUNSET HILLTOP -->
          <defs>
            <linearGradient id="sunGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FF5722" />
              <stop offset="50%" stop-color="#FF9800" />
              <stop offset="100%" stop-color="#FFE082" />
            </linearGradient>
          </defs>
          <rect width="720" height="1280" fill="url(#sunGrad)" />

          <!-- Giant Setting Sun on Horizon -->
          <circle cx="360" cy="680" r="160" fill="#FFEB3B" opacity="0.9" />

          <!-- Silhouette Hill -->
          <ellipse cx="360" cy="1150" rx="460" ry="260" fill="#2E7D32" stroke="#1B5E20" stroke-width="6" />

          <!-- Confetti / Celebration Sparkles -->
          <g opacity="0.85">
            <circle cx="160" cy="${350 + leafSway}" r="8" fill="#E91E63" />
            <circle cx="280" cy="${280 - leafSway}" r="9" fill="#00E676" />
            <circle cx="450" cy="${320 + leafSway}" r="10" fill="#FFD600" />
            <circle cx="580" cy="${370 - leafSway}" r="8" fill="#00B0FF" />
          </g>
        `;

      case 'forest_clearing':
      default:
        return `
          <!-- FOREST CLEARING (Oak tree, burrow, flowers) -->
          <rect width="720" height="1280" fill="#B3E5FC" />
          <!-- Fluffy clouds -->
          <g fill="#FFFFFF" opacity="0.9" transform="translate(${cloudShift}, 0)">
            <ellipse cx="220" cy="180" rx="65" ry="28" />
            <ellipse cx="270" cy="170" rx="50" ry="32" />
          </g>

          <!-- Grand Ancient Oak Tree on Left -->
          <path d="M 70,300 C 60,600 20,850 -20,1050 L 160,1050 C 120,850 110,600 130,300 Z" fill="#6D4C41" stroke="#3E2723" stroke-width="6" />
          <!-- Tree Foliage Canopy -->
          <circle cx="90" cy="280" r="160" fill="#2E7D32" stroke="#1B5E20" stroke-width="6" />
          <circle cx="180" cy="240" r="130" fill="#388E3C" opacity="0.9" />

          <!-- Hollow in tree trunk -->
          <ellipse cx="70" cy="740" rx="24" ry="40" fill="#3E2723" />

          <!-- Ground Lawn -->
          <path d="M -50,920 Q 280,850 770,930 L 770,1280 L -50,1280 Z" fill="#4CAF50" stroke="#2E7D32" stroke-width="6" />

          <!-- Small Wildflowers -->
          <g>
            <circle cx="240" cy="980" r="7" fill="#E91E63" />
            <circle cx="380" cy="990" r="7" fill="#FFEB3B" />
            <circle cx="440" cy="960" r="7" fill="#9C27B0" />
            <circle cx="620" cy="980" r="8" fill="#FF5722" />
          </g>
        `;
    }
  }

  /**
   * Render standalone scene props (e.g. empty basket, fruit pile)
   */
  static renderProp(propName, x = 360, y = 850, scale = 1.0) {
    if (propName === 'empty_basket') {
      return `
        <g transform="translate(${x}, ${y}) scale(${scale})">
          <ellipse cx="0" cy="40" rx="42" ry="12" fill="#1B5E20" opacity="0.3" />
          <path d="M -40,0 L 40,0 L 32,45 L -32,45 Z" fill="#A1887F" stroke="#263238" stroke-width="5" />
          <path d="M -30,0 C -30,-35 30,-35 30,0" fill="none" stroke="#6D4C41" stroke-width="6" />
          <!-- Empty hollow shadow inside -->
          <ellipse cx="0" cy="5" rx="35" ry="8" fill="#4E342E" opacity="0.6" />
        </g>
      `;
    }

    if (propName === 'fruit_basket') {
      return `
        <g transform="translate(${x}, ${y}) scale(${scale})">
          <ellipse cx="0" cy="40" rx="42" ry="12" fill="#1B5E20" opacity="0.3" />
          <path d="M -40,0 L 40,0 L 32,45 L -32,45 Z" fill="#A1887F" stroke="#263238" stroke-width="5" />
          <path d="M -30,0 C -30,-35 30,-35 30,0" fill="none" stroke="#6D4C41" stroke-width="6" />
          <!-- Plentiful Ripe Fruits -->
          <circle cx="-16" cy="-2" r="14" fill="#E53935" stroke="#263238" stroke-width="3" />
          <circle cx="14" cy="-4" r="15" fill="#FDD835" stroke="#263238" stroke-width="3" />
          <circle cx="0" cy="-8" r="14" fill="#E53935" stroke="#263238" stroke-width="3" />
          <circle cx="-8" cy="8" r="13" fill="#8E24AA" stroke="#263238" stroke-width="3" />
          <circle cx="10" cy="8" r="13" fill="#43A047" stroke="#263238" stroke-width="3" />
        </g>
      `;
    }

    return '';
  }
}

module.exports = SceneEngine;
