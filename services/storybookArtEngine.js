/**
 * CINEMATIC STORYBOOK ART ENGINE
 * Renders high-quality, painterly 2D storybook illustrations (720x1280, 9:16)
 * with rich atmospheric lighting, deep layered environments, volumetric god rays,
 * floating golden dust motes, and expressive consistent characters.
 */

const { Resvg } = require('@resvg/resvg-js');
const fs = require('fs');
const path = require('path');

class StorybookArtEngine {
  /**
   * Color palettes and atmosphere settings per visual style preset
   */
  static getStyleTheme(style = 'cinematic_storybook') {
    const themes = {
      cinematic_storybook: {
        skyTop: '#1B2A4A',
        skyMid: '#3E5C76',
        skyBottom: '#F0A500',
        sunGlow: '#FFF275',
        sunColor: '#FFB800',
        ambientLight: '#FFE8A3',
        fogColor: '#4A3B32',
        mountainsFar: '#2E3A4D',
        mountainsMid: '#1F4E3F',
        canopyDark: '#0D2B1D',
        canopyMid: '#1B4D36',
        canopyLight: '#3A7D44',
        groundDeep: '#183A1D',
        groundTop: '#2C5E2E',
        foliageHighlight: '#85D262',
        rayOpacity: 0.22,
        dustColor: '#FFEAA7',
        vignetteOpacity: 0.60,
      },
      indian_village: {
        skyTop: '#2C3E50',
        skyMid: '#D35400',
        skyBottom: '#F39C12',
        sunGlow: '#FEEAA1',
        sunColor: '#E67E22',
        ambientLight: '#FDEBD0',
        fogColor: '#6E2D08',
        mountainsFar: '#5D4037',
        mountainsMid: '#795548',
        canopyDark: '#3E2723',
        canopyMid: '#556B2F',
        canopyLight: '#8FBC8F',
        groundDeep: '#4E342E',
        groundTop: '#6D4C41',
        foliageHighlight: '#FFD54F',
        rayOpacity: 0.28,
        dustColor: '#FFE082',
        vignetteOpacity: 0.55,
      },
      fantasy_adventure: {
        skyTop: '#0F0C29',
        skyMid: '#302B63',
        skyBottom: '#24243E',
        sunGlow: '#70A1FF',
        sunColor: '#9AECDB',
        ambientLight: '#DFF9FB',
        fogColor: '#192A56',
        mountainsFar: '#2C2C54',
        mountainsMid: '#474787',
        canopyDark: '#130F40',
        canopyMid: '#1E3799',
        canopyLight: '#4A69BD',
        groundDeep: '#0C2461',
        groundTop: '#1E3799',
        foliageHighlight: '#7ED6DF',
        rayOpacity: 0.25,
        dustColor: '#74B9FF',
        vignetteOpacity: 0.65,
      },
      emotional_storybook: {
        skyTop: '#2C3A47',
        skyMid: '#4B6584',
        skyBottom: '#D1D8E0',
        sunGlow: '#FFF0DE',
        sunColor: '#FED330',
        ambientLight: '#F7D794',
        fogColor: '#303952',
        mountainsFar: '#3D3D3D',
        mountainsMid: '#57606F',
        canopyDark: '#2C3A47',
        canopyMid: '#4B6584',
        canopyLight: '#778CA3',
        groundDeep: '#1E272E',
        groundTop: '#485460',
        foliageHighlight: '#D2DAE2',
        rayOpacity: 0.18,
        dustColor: '#F5CD79',
        vignetteOpacity: 0.70,
      },
      cute_animal: {
        skyTop: '#487EB0',
        skyMid: '#70A1FF',
        skyBottom: '#F5CD79',
        sunGlow: '#FFF9C4',
        sunColor: '#FFC048',
        ambientLight: '#FFEAA7',
        fogColor: '#A4B0BE',
        mountainsFar: '#6A89CC',
        mountainsMid: '#4A69BD',
        canopyDark: '#20BF6B',
        canopyMid: '#26DE81',
        canopyLight: '#7BED9F',
        groundDeep: '#218C74',
        groundTop: '#33D9B2',
        foliageHighlight: '#F8EFBA',
        rayOpacity: 0.20,
        dustColor: '#FFF200',
        vignetteOpacity: 0.40,
      },
      magical_forest: {
        skyTop: '#0C1017',
        skyMid: '#192A56',
        skyBottom: '#006266',
        sunGlow: '#55E6C1',
        sunColor: '#1B9CFC',
        ambientLight: '#C7ECEE',
        fogColor: '#182C61',
        mountainsFar: '#130F40',
        mountainsMid: '#1E3799',
        canopyDark: '#0A3D24',
        canopyMid: '#0F5132',
        canopyLight: '#198754',
        groundDeep: '#062E18',
        groundTop: '#0E4429',
        foliageHighlight: '#58D68D',
        rayOpacity: 0.30,
        dustColor: '#55E6C1',
        vignetteOpacity: 0.68,
      },
    };
    return themes[style] || themes.cinematic_storybook;
  }

  /**
   * Render painterly Monty the Monkey
   */
  static renderMontyPainterly({ x = 360, y = 800, scale = 1.0, pose = 'walking', facing = 'right', mood = 'happy' }) {
    const flip = facing === 'left' ? -1 : 1;
    const isWaving = pose === 'waving';
    const isSitting = pose === 'sitting' || pose === 'eating';
    const isSearching = pose === 'searching';
    const isPointing = pose === 'pointing';

    // Limb angles based on pose
    const armR = isWaving ? 'rotate(-130, 25, -5)' : isPointing ? 'rotate(-60, 25, 5)' : isSitting ? 'rotate(25, 25, 10)' : 'rotate(15, 25, 10)';
    const armL = isSearching ? 'rotate(50, -25, 10)' : isSitting ? 'rotate(20, -25, 10)' : 'rotate(-10, -25, 10)';
    const legL = isSitting ? 'M -25,50 C -45,65 -30,85 -10,80' : 'M -18,50 C -25,90 -20,110 -15,115';
    const legR = isSitting ? 'M 25,50 C 45,65 30,85 10,80' : 'M 18,50 C 25,90 20,110 15,115';

    // Eyebrows / eyes based on mood
    const eyeL = mood === 'sad' ? 'M -14,-22 Q -8,-18 -4,-22' : 'ellipse rx="5" ry="7"';
    const eyeR = mood === 'sad' ? 'M 4,-22 Q 8,-18 14,-22' : 'ellipse rx="5" ry="7"';
    const smile = mood === 'sad'
      ? '<path d="M -8,5 Q 0,-2 8,5" stroke="#3E2723" stroke-width="3" fill="none" stroke-linecap="round"/>'
      : '<path d="M -10,-1 Q 0,8 10,-1" stroke="#3E2723" stroke-width="3" fill="#D32F2F" stroke-linecap="round"/>';

    return `
      <g transform="translate(${x}, ${y}) scale(${scale * flip}, ${scale})" id="painterly_monty">
        <defs>
          <!-- Monty Fur Gradient -->
          <linearGradient id="montyFurGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#A0674B"/>
            <stop offset="50%" stop-color="#7B4B35"/>
            <stop offset="100%" stop-color="#543020"/>
          </linearGradient>
          <!-- Monty Vest Gradient (Red with golden embroidery) -->
          <linearGradient id="montyVestGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#E53935"/>
            <stop offset="60%" stop-color="#C62828"/>
            <stop offset="100%" stop-color="#8E0000"/>
          </linearGradient>
          <!-- Monty Muzzle Gradient -->
          <radialGradient id="montyMuzzle" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stop-color="#FFE0B2"/>
            <stop offset="70%" stop-color="#F5C79E"/>
            <stop offset="100%" stop-color="#D7A882"/>
          </radialGradient>
        </defs>

        <!-- Tail (Articulated S-curve) -->
        <path d="M -25,40 C -70,20 -90,-20 -65,-45 C -45,-60 -30,-40 -45,-25 C -55,-15 -50,15 -18,35" 
              stroke="url(#montyFurGrad)" stroke-width="12" fill="none" stroke-linecap="round"/>

        <!-- Shadow on ground -->
        <ellipse cx="0" cy="${isSitting ? 75 : 115}" rx="${isSitting ? 50 : 38}" ry="12" fill="#0A180E" opacity="0.45"/>

        <!-- Legs -->
        <path d="${legL}" stroke="url(#montyFurGrad)" stroke-width="16" fill="none" stroke-linecap="round"/>
        <path d="${legR}" stroke="url(#montyFurGrad)" stroke-width="16" fill="none" stroke-linecap="round"/>
        <!-- Feet -->
        <ellipse cx="${isSitting ? -20 : -15}" cy="${isSitting ? 78 : 115}" rx="14" ry="7" fill="#6D3D28"/>
        <ellipse cx="${isSitting ? 20 : 15}" cy="${isSitting ? 78 : 115}" rx="14" ry="7" fill="#6D3D28"/>

        <!-- Torso & Red Vest -->
        <ellipse cx="0" cy="25" rx="30" ry="38" fill="url(#montyFurGrad)"/>
        <!-- Embroidered Vest -->
        <path d="M -26,0 C -32,25 -22,48 -14,54 L 14,54 C 22,48 32,25 26,0 C 18,12 8,18 0,18 C -8,18 -18,12 -26,0 Z" fill="url(#montyVestGrad)"/>
        <!-- Vest Golden Border -->
        <path d="M -26,0 Q 0,22 26,0 M -14,54 L 14,54" stroke="#FFD54F" stroke-width="3" fill="none"/>

        <!-- Left Arm -->
        <g transform="${armL}">
          <path d="M -25,5 C -45,20 -40,45 -35,55" stroke="url(#montyFurGrad)" stroke-width="12" fill="none" stroke-linecap="round"/>
          <circle cx="-35" cy="55" r="7" fill="#F5C79E"/>
        </g>

        <!-- Right Arm -->
        <g transform="${armR}">
          <path d="M 25,5 C 45,20 40,45 35,55" stroke="url(#montyFurGrad)" stroke-width="12" fill="none" stroke-linecap="round"/>
          <circle cx="35" cy="55" r="7" fill="#F5C79E"/>
          ${isPointing ? '<line x1="35" y1="55" x2="48" y2="45" stroke="#F5C79E" stroke-width="4" stroke-linecap="round"/>' : ''}
        </g>

        <!-- Head Base -->
        <circle cx="0" cy="-35" r="36" fill="url(#montyFurGrad)"/>
        
        <!-- Ears (Round with pinkish inner) -->
        <circle cx="-36" cy="-35" r="14" fill="url(#montyFurGrad)"/>
        <circle cx="-36" cy="-35" r="8" fill="#F5C79E"/>
        <circle cx="36" cy="-35" r="14" fill="url(#montyFurGrad)"/>
        <circle cx="36" cy="-35" r="8" fill="#F5C79E"/>

        <!-- Heart-shaped Face Mask (Storybook Fur Pattern) -->
        <path d="M 0,-48 C -22,-65 -36,-35 -20,-12 C -12,0 0,6 0,6 C 0,6 12,0 20,-12 C 36,-35 22,-65 0,-48 Z" fill="url(#montyMuzzle)"/>

        <!-- Expressive Storybook Eyes -->
        <g transform="translate(0, -32)">
          ${mood === 'sad'
            ? `<path d="-16,-2 Q -10,-8 -4,-2" stroke="#3E2723" stroke-width="3" fill="none"/>
               <path d="4,-2 Q 10,-8 16,-2" stroke="#3E2723" stroke-width="3" fill="none"/>`
            : `<!-- Eye Left -->
               <ellipse cx="-10" cy="-2" rx="6.5" ry="8.5" fill="#2E1C0C"/>
               <circle cx="-9" cy="-4" r="2.5" fill="#FFFFFF"/>
               <circle cx="-12" cy="0" r="1" fill="#FFFFFF"/>
               <!-- Eye Right -->
               <ellipse cx="10" cy="-2" rx="6.5" ry="8.5" fill="#2E1C0C"/>
               <circle cx="11" cy="-4" r="2.5" fill="#FFFFFF"/>
               <circle cx="8" cy="0" r="1" fill="#FFFFFF"/>`
          }
        </g>

        <!-- Nose -->
        <ellipse cx="0" cy="-20" rx="4" ry="2.5" fill="#4E342E"/>

        <!-- Mouth -->
        <g transform="translate(0, -18)">
          ${smile}
        </g>
      </g>
    `;
  }

  /**
   * Render painterly Benny the Rabbit
   */
  static renderBennyPainterly({ x = 450, y = 820, scale = 0.95, pose = 'sitting', facing = 'left', mood = 'sad' }) {
    const flip = facing === 'left' ? -1 : 1;
    const isSad = mood === 'sad';
    const isJoyful = mood === 'happy' || mood === 'celebrating';
    const isSitting = pose === 'sitting' || pose === 'sad_sitting';

    // Long storybook ears (droopy when sad, upright when happy)
    const earL = isSad
      ? 'd="M -12,-38 C -35,-45 -48,-15 -40,10 C -34,18 -26,10 -22,-5 C -18,-15 -14,-28 -8,-32"'
      : 'd="M -10,-40 C -22,-90 -14,-115 -2,-118 C 10,-115 6,-85 2,-40"';
    const earR = isSad
      ? 'd="M 12,-38 C 30,-48 42,-20 36,5 C 32,15 24,10 20,-5 C 16,-15 14,-28 8,-32"'
      : 'd="M 10,-40 C 22,-88 32,-110 40,-112 C 48,-110 38,-80 20,-40"';

    const eyeL = isSad
      ? '<path d="M -15,-22 Q -9,-16 -3,-22" stroke="#3D271D" stroke-width="3" fill="none" stroke-linecap="round"/>'
      : '<ellipse cx="-9" cy="-22" rx="6" ry="8" fill="#3D271D"/><circle cx="-8" cy="-24" r="2.2" fill="#FFFFFF"/><circle cx="-11" cy="-20" r="0.9" fill="#FFFFFF"/>';
    const eyeR = isSad
      ? '<path d="M 3,-22 Q 9,-16 15,-22" stroke="#3D271D" stroke-width="3" fill="none" stroke-linecap="round"/>'
      : '<ellipse cx="9" cy="-22" rx="6" ry="8" fill="#3D271D"/><circle cx="10" cy="-24" r="2.2" fill="#FFFFFF"/><circle cx="7" cy="-20" r="0.9" fill="#FFFFFF"/>';

    const mouth = isSad
      ? '<path d="M -6,-9 Q 0,-14 6,-9" stroke="#5D4037" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
      : '<path d="M -7,-12 Q 0,-5 7,-12" stroke="#5D4037" stroke-width="2.5" fill="#FFCDD2" stroke-linecap="round"/>';

    return `
      <g transform="translate(${x}, ${y}) scale(${scale * flip}, ${scale})" id="painterly_benny">
        <defs>
          <!-- Benny Cream Fur Gradient -->
          <radialGradient id="bennyFurGrad" cx="40%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="50%" stop-color="#FBF7F0"/>
            <stop offset="85%" stop-color="#EFE6D8"/>
            <stop offset="100%" stop-color="#D7C9B5"/>
          </radialGradient>
          <!-- Benny Inner Ear Pink -->
          <linearGradient id="bennyEarPink" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFCDD2"/>
            <stop offset="100%" stop-color="#F8BBD0"/>
          </linearGradient>
          <!-- Benny Cozy Blue Scarf -->
          <linearGradient id="bennyScarfGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#42A5F5"/>
            <stop offset="60%" stop-color="#1E88E5"/>
            <stop offset="100%" stop-color="#1565C0"/>
          </linearGradient>
        </defs>

        <!-- Shadow on ground -->
        <ellipse cx="0" cy="85" rx="42" ry="12" fill="#0A180E" opacity="0.45"/>

        <!-- Fluffy Cotton Tail -->
        <circle cx="${flip > 0 ? 35 : -35}" cy="50" r="16" fill="#FFFFFF" stroke="#E0D4C5" stroke-width="2"/>

        <!-- Ears -->
        <path ${earL} fill="url(#bennyFurGrad)" stroke="#D7C9B5" stroke-width="2"/>
        <path ${earR} fill="url(#bennyFurGrad)" stroke="#D7C9B5" stroke-width="2"/>

        <!-- Body (Round storybook silhouette) -->
        <ellipse cx="0" cy="40" rx="34" ry="42" fill="url(#bennyFurGrad)"/>

        <!-- Paws / Feet -->
        <ellipse cx="-20" cy="82" rx="16" ry="9" fill="url(#bennyFurGrad)" stroke="#D7C9B5" stroke-width="1.5"/>
        <ellipse cx="20" cy="82" rx="16" ry="9" fill="url(#bennyFurGrad)" stroke="#D7C9B5" stroke-width="1.5"/>

        <!-- Front Paws (Resting gently) -->
        <ellipse cx="-12" cy="35" rx="9" ry="15" fill="url(#bennyFurGrad)" transform="rotate(15, -12, 35)"/>
        <ellipse cx="12" cy="35" rx="9" ry="15" fill="url(#bennyFurGrad)" transform="rotate(-15, 12, 35)"/>

        <!-- Head -->
        <circle cx="0" cy="-20" r="32" fill="url(#bennyFurGrad)"/>
        <!-- Soft Cheek Fluff -->
        <path d="M -30,-15 Q -40,-10 -32,-2 Q -42,5 -28,8" fill="url(#bennyFurGrad)"/>
        <path d="M 30,-15 Q 40,-10 32,-2 Q 42,5 28,8" fill="url(#bennyFurGrad)"/>

        <!-- Cozy Blue Knitted Scarf -->
        <g id="benny_scarf">
          <!-- Scarf Wrap -->
          <ellipse cx="0" cy="5" rx="26" ry="11" fill="url(#bennyScarfGrad)"/>
          <!-- Scarf Tails -->
          <path d="M -6,12 C -8,30 -4,45 -2,52 L 8,50 C 6,40 4,25 6,12 Z" fill="url(#bennyScarfGrad)"/>
          <!-- Scarf fringe -->
          <line x1="-2" y1="52" x2="-2" y2="57" stroke="#90CAF9" stroke-width="2"/>
          <line x1="1" y1="51" x2="1" y2="56" stroke="#90CAF9" stroke-width="2"/>
          <line x1="4" y1="51" x2="4" y2="56" stroke="#90CAF9" stroke-width="2"/>
          <line x1="7" y1="50" x2="7" y2="55" stroke="#90CAF9" stroke-width="2"/>
        </g>

        <!-- Eyes -->
        <g>
          ${eyeL}
          ${eyeR}
        </g>

        <!-- Cute Pink Nose -->
        <polygon points="0,-13 -4,-17 4,-17" fill="#F48FB1"/>

        <!-- Whisker pads & Whiskers -->
        <ellipse cx="-6" cy="-10" rx="7" ry="5" fill="#FFFFFF" opacity="0.6"/>
        <ellipse cx="6" cy="-10" rx="7" ry="5" fill="#FFFFFF" opacity="0.6"/>
        <!-- Fine Whiskers -->
        <path d="M -10,-10 Q -24,-13 -36,-10 M -10,-8 Q -24,-7 -34,-2" stroke="#B0A090" stroke-width="1.2" fill="none"/>
        <path d="M 10,-10 Q 24,-13 36,-10 M 10,-8 Q 24,-7 34,-2" stroke="#B0A090" stroke-width="1.2" fill="none"/>

        <!-- Mouth -->
        <g>
          ${mouth}
        </g>
      </g>
    `;
  }

  /**
   * Render Chintu (Indian Boy) & Maya (Indian Girl)
   */
  static renderHumanCharacter({ type = 'boy', x = 360, y = 800, scale = 1.0, pose = 'walking', facing = 'right', mood = 'happy' }) {
    const flip = facing === 'left' ? -1 : 1;
    const isBoy = type === 'boy';
    const attireGrad = isBoy ? 'url(#chintuKurta)' : 'url(#mayaDress)';
    
    return `
      <g transform="translate(${x}, ${y}) scale(${scale * flip}, ${scale})" id="painterly_${type}">
        <defs>
          <linearGradient id="skinTone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#E5A672"/>
            <stop offset="100%" stop-color="#B87333"/>
          </linearGradient>
          <linearGradient id="chintuKurta" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFA000"/>
            <stop offset="100%" stop-color="#E65100"/>
          </linearGradient>
          <linearGradient id="mayaDress" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#00BCD4"/>
            <stop offset="100%" stop-color="#006064"/>
          </linearGradient>
        </defs>

        <!-- Shadow -->
        <ellipse cx="0" cy="115" rx="35" ry="10" fill="#0A180E" opacity="0.45"/>

        <!-- Legs & Shoes -->
        <rect x="-14" y="60" width="10" height="52" fill="#ECEFF1" rx="4"/>
        <rect x="4" y="60" width="10" height="52" fill="#ECEFF1" rx="4"/>
        <ellipse cx="-9" cy="112" rx="10" ry="6" fill="#3E2723"/>
        <ellipse cx="9" cy="112" rx="10" ry="6" fill="#3E2723"/>

        <!-- Attire (Kurta / Dress) -->
        <path d="M -24,0 C -30,25 -25,65 -20,72 L 20,72 C 25,65 30,25 24,0 Z" fill="${attireGrad}"/>
        <!-- Waist tie / detail -->
        <line x1="-22" y1="35" x2="22" y2="35" stroke="#FFD54F" stroke-width="2.5"/>

        <!-- Arms -->
        <path d="M -22,10 C -35,28 -30,48 -25,55" stroke="url(#skinTone)" stroke-width="9" fill="none" stroke-linecap="round"/>
        <path d="M 22,10 C 35,28 30,48 25,55" stroke="url(#skinTone)" stroke-width="9" fill="none" stroke-linecap="round"/>

        <!-- Head & Neck -->
        <rect x="-8" y="-12" width="16" height="15" fill="url(#skinTone)"/>
        <circle cx="0" cy="-35" r="28" fill="url(#skinTone)"/>

        <!-- Hair -->
        ${isBoy
          ? '<path d="M -30,-40 C -25,-68 25,-68 30,-40 C 26,-48 10,-55 0,-52 C -12,-55 -24,-48 -30,-40 Z" fill="#212121"/>'
          : '<!-- Maya Long Hair with Braid --><path d="M -32,-35 C -30,-68 30,-68 32,-35 C 32,-10 26,45 20,70 L 12,70 C 16,45 22,-10 20,-35 Z" fill="#212121"/>'
        }

        <!-- Face Details -->
        <ellipse cx="-8" cy="-34" rx="4" ry="5.5" fill="#212121"/>
        <circle cx="-7" cy="-35" r="1.5" fill="#FFFFFF"/>
        <ellipse cx="8" cy="-34" rx="4" ry="5.5" fill="#212121"/>
        <circle cx="9" cy="-35" r="1.5" fill="#FFFFFF"/>
        <ellipse cx="0" cy="-26" rx="2.5" ry="1.8" fill="#8D5B4C"/>
        <path d="M -6,-20 Q 0,-14 6,-20" stroke="#8D5B4C" stroke-width="2.5" fill="#D32F2F" stroke-linecap="round"/>
        <!-- Soft blush -->
        <circle cx="-16" cy="-26" r="5" fill="#FF8A80" opacity="0.35"/>
        <circle cx="16" cy="-26" r="5" fill="#FF8A80" opacity="0.35"/>
      </g>
    `;
  }

  /**
   * Render Storybook Props (Woven Basket, Fruit Tree, River Stones, Berries)
   */
  static renderStoryProps(propName, x, y, scale = 1.0) {
    if (propName.includes('basket')) {
      const isEmpty = propName.includes('empty');
      return `
        <g transform="translate(${x}, ${y}) scale(${scale})" id="woven_basket">
          <defs>
            <linearGradient id="basketGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#D7CCC8"/>
              <stop offset="50%" stop-color="#A1887F"/>
              <stop offset="100%" stop-color="#5D4037"/>
            </linearGradient>
          </defs>
          <!-- Shadow -->
          <ellipse cx="0" cy="22" rx="26" ry="8" fill="#0A180E" opacity="0.45"/>
          <!-- Basket Body -->
          <path d="M -22,0 C -24,15 -18,22 -14,24 L 14,24 C 18,22 24,15 22,0 Z" fill="url(#basketGrad)" stroke="#4E342E" stroke-width="2"/>
          <!-- Basket Rim -->
          <ellipse cx="0" cy="0" rx="22" ry="7" fill="#8D6E63" stroke="#3E2723" stroke-width="2"/>
          <!-- Handle -->
          <path d="M -18,0 C -18,-24 18,-24 18,0" stroke="#5D4037" stroke-width="3.5" fill="none"/>
          ${!isEmpty ? `
            <!-- Filled with ripe glowing berries & fruits -->
            <circle cx="-6" cy="-2" r="6" fill="#E53935"/>
            <circle cx="3" cy="-3" r="5.5" fill="#FDD835"/>
            <circle cx="9" cy="-1" r="5" fill="#FB8C00"/>
            <circle cx="-2" cy="-5" r="5" fill="#7CB342"/>
            <circle cx="-6" cy="-3" r="1.5" fill="#FFFFFF"/>
            <circle cx="3" cy="-4" r="1.5" fill="#FFFFFF"/>
          ` : `
            <!-- Empty Basket Interior -->
            <ellipse cx="0" cy="1" rx="17" ry="4.5" fill="#4E342E" opacity="0.65"/>
          `}
        </g>
      `;
    }

    if (propName.includes('fruit_tree') || propName.includes('berry_tree')) {
      return `
        <g transform="translate(${x}, ${y}) scale(${scale})" id="fruit_tree_prop">
          <!-- Trunk -->
          <path d="M -20,200 C -25,120 -15,40 -25,-40 L 25,-40 C 15,40 25,120 20,200 Z" fill="#4E342E"/>
          <!-- Lush Foliage Puffs -->
          <circle cx="0" cy="-80" r="110" fill="#2E7D32" opacity="0.95"/>
          <circle cx="-70" cy="-60" r="85" fill="#388E3C" opacity="0.95"/>
          <circle cx="70" cy="-60" r="85" fill="#1B5E20" opacity="0.95"/>
          <circle cx="0" cy="-130" r="95" fill="#43A047" opacity="0.95"/>
          <!-- Sparkling Fruits (Golden mangoes & Ruby berries) -->
          <g id="sparkling_fruits">
            <!-- Fruit 1 -->
            <circle cx="-50" cy="-70" r="12" fill="#FFB300"/>
            <circle cx="-53" cy="-73" r="3.5" fill="#FFFFFF"/>
            <!-- Fruit 2 -->
            <circle cx="45" cy="-85" r="14" fill="#E53935"/>
            <circle cx="42" cy="-88" r="4" fill="#FFFFFF"/>
            <!-- Fruit 3 -->
            <circle cx="-10" cy="-120" r="13" fill="#FFB300"/>
            <circle cx="-13" cy="-123" r="3.5" fill="#FFFFFF"/>
            <!-- Fruit 4 -->
            <circle cx="20" cy="-50" r="12" fill="#E53935"/>
            <circle cx="17" cy="-53" r="3.5" fill="#FFFFFF"/>
            <!-- Fruit 5 -->
            <circle cx="-70" cy="-110" r="11" fill="#FB8C00"/>
            <!-- Fruit 6 -->
            <circle cx="65" cy="-125" r="12" fill="#FDD835"/>
          </g>
        </g>
      `;
    }

    return '';
  }

  /**
   * Compose the Complete Master 9:16 Storybook Frame
   */
  static composeSceneIllustration({
    scene,
    story,
    artStyle = 'cinematic_storybook',
    width = 720,
    height = 1280
  }) {
    const theme = this.getStyleTheme(artStyle);
    const sceneNum = scene.sceneNumber || 1;
    const setting = scene.setting || 'jungle_wide';
    const camera = scene.cameraDirection || 'pan_right';

    // Scene-specific layout orchestration
    let bgEnvironment = '';
    let characterPlacements = '';
    let propsElements = '';
    let lightingRays = '';
    let dustParticles = '';

    // Deterministic random dust generator based on scene number
    const particlePoints = [];
    const seed = (sceneNum * 9301 + 49297) % 233280;
    for (let p = 0; p < 28; p++) {
      const px = ((seed * (p + 1) * 31) % 680) + 20;
      const py = ((seed * (p + 3) * 67) % 900) + 200;
      const pr = ((p % 4) + 2) * 0.9;
      particlePoints.push({ x: px, y: py, r: pr, op: 0.35 + (p % 5) * 0.12 });
    }

    dustParticles = `
      <g id="cinematic_floating_particles">
        ${particlePoints.map(pt => `
          <circle cx="${pt.x}" cy="${pt.y}" r="${pt.r}" fill="${theme.dustColor}" opacity="${pt.op}"/>
          <circle cx="${pt.x}" cy="${pt.y}" r="${pt.r * 2.2}" fill="${theme.sunGlow}" opacity="${pt.op * 0.25}"/>
        `).join('')}
      </g>
    `;

    // 1. Scene 1: Jungle Wide Establishing Shot (Monty enters jungle)
    if (sceneNum === 1 || setting === 'jungle_wide') {
      bgEnvironment = `
        <!-- Sky & Distant Atmosphere -->
        <rect width="720" height="1280" fill="url(#skyGrad)"/>
        <!-- Sun Orb & Radiance -->
        <circle cx="360" cy="340" r="280" fill="url(#sunRadiance)"/>

        <!-- Far Mountain Silhouettes with Haze -->
        <path d="M -40,680 Q 180,480 380,620 T 760,540 L 760,1280 L -40,1280 Z" fill="${theme.mountainsFar}" opacity="0.45"/>
        <path d="M 60,720 Q 280,560 520,680 T 780,600 L 780,1280 L 60,1280 Z" fill="${theme.mountainsMid}" opacity="0.65"/>

        <!-- Midground Jungle Trees -->
        <path d="M -50,820 Q 180,680 420,780 T 780,720 L 780,1280 L -50,1280 Z" fill="${theme.canopyMid}"/>
        
        <!-- Towering Ancient Jungle Canopy (Framing from top) -->
        <path d="M -30,-40 Q 200,140 450,-30 Q 600,110 760,-40 L 760,-80 L -30,-80 Z" fill="${theme.canopyDark}"/>
        <path d="M 80,-10 Q 110,260 90,380" stroke="#3E2723" stroke-width="12" fill="none"/>
        <path d="M 640,-10 Q 610,240 630,360" stroke="#3E2723" stroke-width="10" fill="none"/>
        <!-- Hanging Jungle Vines with Leaves -->
        <path d="M 120,40 Q 150,180 135,260" stroke="#2E7D32" stroke-width="5" fill="none"/>
        <circle cx="135" cy="260" r="7" fill="${theme.foliageHighlight}"/>
        <path d="M 600,60 Q 570,200 585,290" stroke="#2E7D32" stroke-width="5" fill="none"/>
        <circle cx="585" cy="290" r="7" fill="${theme.foliageHighlight}"/>

        <!-- Deep Jungle Ground & Rolling Ferns -->
        <path d="M -40,940 Q 260,860 760,930 L 760,1280 L -40,1280 Z" fill="${theme.groundDeep}"/>
        <path d="M -40,990 Q 380,940 760,980 L 760,1280 L -40,1280 Z" fill="${theme.groundTop}"/>
        <!-- Lush Bush Clusters in Foreground -->
        <circle cx="60" cy="1080" r="140" fill="${theme.canopyDark}"/>
        <circle cx="680" cy="1090" r="150" fill="${theme.canopyDark}"/>
        <circle cx="180" cy="1160" r="110" fill="${theme.canopyMid}"/>
        <circle cx="560" cy="1170" r="120" fill="${theme.canopyMid}"/>
      `;

      lightingRays = `
        <polygon points="360,340 40,1280 220,1280" fill="url(#godRayGrad)" opacity="${theme.rayOpacity}"/>
        <polygon points="360,340 500,1280 680,1280" fill="url(#godRayGrad)" opacity="${theme.rayOpacity}"/>
      `;

      // Monty exploring boldly
      characterPlacements = this.renderMontyPainterly({ x: 340, y: 880, scale: 1.15, pose: 'walking', facing: 'right', mood: 'happy' });
    }

    // 2. Scene 2: Forest Clearing / Old Tree (Benny sitting sad by empty basket)
    else if (sceneNum === 2 || setting === 'forest_clearing') {
      bgEnvironment = `
        <rect width="720" height="1280" fill="url(#skyGrad)"/>
        <circle cx="360" cy="380" r="300" fill="url(#sunRadiance)"/>

        <!-- Distant Soft Hills -->
        <path d="M -50,720 Q 220,580 480,690 T 780,640 L 780,1280 L -50,1280 Z" fill="${theme.mountainsMid}" opacity="0.55"/>

        <!-- Majestic Grand Ancient Tree (Right side anchor) -->
        <path d="M 440,1280 C 470,900 520,680 500,480 C 480,280 560,80 530,-40 L 680,-40 C 720,200 710,600 700,1280 Z" fill="#3E2723"/>
        <!-- Great Tree Canopy Leaves -->
        <circle cx="500" cy="280" r="180" fill="${theme.canopyMid}" opacity="0.95"/>
        <circle cx="380" cy="220" r="140" fill="${theme.canopyLight}" opacity="0.95"/>
        <circle cx="620" cy="200" r="160" fill="${theme.canopyDark}" opacity="0.95"/>

        <!-- Clearing Ground & Wildflowers -->
        <path d="M -40,920 Q 300,850 760,910 L 760,1280 L -40,1280 Z" fill="${theme.groundDeep}"/>
        <path d="M -40,980 Q 240,930 760,960 L 760,1280 L -40,1280 Z" fill="${theme.groundTop}"/>

        <!-- Soft Flower Accents -->
        <circle cx="140" cy="1020" r="4.5" fill="#FF80AB"/>
        <circle cx="180" cy="1040" r="4" fill="#FFD54F"/>
        <circle cx="260" cy="1010" r="5" fill="#80D8FF"/>
      `;

      lightingRays = `
        <!-- Emotional beam illuminating sad Benny -->
        <polygon points="360,280 320,1280 560,1280" fill="url(#godRayGrad)" opacity="${theme.rayOpacity * 1.2}"/>
      `;

      propsElements = this.renderStoryProps('empty_basket', 330, 920, 1.1);
      // Benny sitting sad and lonely
      characterPlacements = this.renderBennyPainterly({ x: 440, y: 880, scale: 1.15, pose: 'sitting', facing: 'left', mood: 'sad' });
    }

    // 3. Scene 3: Meeting & Approach (Monty meets Benny)
    else if (sceneNum === 3 || setting === 'river_bank') {
      bgEnvironment = `
        <rect width="720" height="1280" fill="url(#skyGrad)"/>
        <circle cx="360" cy="360" r="320" fill="url(#sunRadiance)"/>

        <!-- River Valley Horizon -->
        <path d="M -50,680 Q 240,540 540,660 T 780,620 L 780,1280 L -50,1280 Z" fill="${theme.mountainsFar}" opacity="0.55"/>

        <!-- Winding Sparkling River -->
        <path d="M 220,680 C 290,820 160,950 240,1280 L 520,1280 C 440,980 540,820 440,680 Z" fill="url(#riverWaterGrad)"/>
        <!-- River Bank Stones -->
        <ellipse cx="190" cy="890" rx="36" ry="16" fill="#78909C"/>
        <ellipse cx="460" cy="940" rx="42" ry="20" fill="#90A4AE"/>

        <!-- Grassy Banks -->
        <path d="M -50,860 Q 150,830 190,1280 L -50,1280 Z" fill="${theme.groundTop}"/>
        <path d="M 770,870 Q 520,850 470,1280 L 770,1280 Z" fill="${theme.groundDeep}"/>
      `;

      lightingRays = `
        <polygon points="360,360 180,1280 420,1280" fill="url(#godRayGrad)" opacity="${theme.rayOpacity}"/>
      `;

      propsElements = this.renderStoryProps('empty_basket', 530, 930, 1.0);
      // Two-character Interaction: Monty approaches warmly, Benny looks up with hope
      characterPlacements = `
        ${this.renderMontyPainterly({ x: 230, y: 880, scale: 1.1, pose: 'waving', facing: 'right', mood: 'happy' })}
        ${this.renderBennyPainterly({ x: 440, y: 880, scale: 1.05, pose: 'sitting', facing: 'left', mood: 'curious' })}
      `;
    }

    // 4. Scene 4: Searching Together (Teamwork & Exploration)
    else if (sceneNum === 4 || setting === 'berry_grove') {
      bgEnvironment = `
        <rect width="720" height="1280" fill="url(#skyGrad)"/>
        <circle cx="360" cy="400" r="300" fill="url(#sunRadiance)"/>

        <!-- Dense Forest Path -->
        <path d="M -50,750 Q 250,620 520,740 T 780,700 L 780,1280 L -50,1280 Z" fill="${theme.canopyMid}"/>

        <!-- Arching Tree Branches creating cozy canopy -->
        <path d="M -30,200 C 120,80 320,120 440,240" stroke="#3E2723" stroke-width="14" fill="none"/>
        <path d="M 750,220 C 580,90 380,130 280,260" stroke="#3E2723" stroke-width="12" fill="none"/>
        <circle cx="240" cy="140" r="90" fill="${theme.canopyLight}" opacity="0.95"/>
        <circle cx="480" cy="150" r="95" fill="${theme.canopyDark}" opacity="0.95"/>

        <!-- Forest Ground with Leaf-strewn Trail -->
        <path d="M -40,930 Q 320,860 760,920 L 760,1280 L -40,1280 Z" fill="${theme.groundDeep}"/>
        <path d="M -40,990 Q 280,940 760,970 L 760,1280 L -40,1280 Z" fill="${theme.groundTop}"/>
      `;

      lightingRays = `
        <polygon points="360,180 150,1280 350,1280" fill="url(#godRayGrad)" opacity="${theme.rayOpacity}"/>
        <polygon points="360,180 380,1280 580,1280" fill="url(#godRayGrad)" opacity="${theme.rayOpacity}"/>
      `;

      // Both searching together as a team
      characterPlacements = `
        ${this.renderMontyPainterly({ x: 260, y: 880, scale: 1.05, pose: 'searching', facing: 'right', mood: 'curious' })}
        ${this.renderBennyPainterly({ x: 450, y: 890, scale: 1.0, pose: 'walking', facing: 'right', mood: 'curious' })}
      `;
    }

    // 5. Scene 5: Fruit Discovery (Glorious fruit tree)
    else if (sceneNum === 5) {
      bgEnvironment = `
        <rect width="720" height="1280" fill="url(#skyGrad)"/>
        <circle cx="360" cy="380" r="320" fill="url(#sunRadiance)"/>

        <!-- Rolling Sunlit Hills -->
        <path d="M -50,760 Q 240,640 520,750 T 780,720 L 780,1280 L -50,1280 Z" fill="${theme.mountainsMid}" opacity="0.7"/>

        <!-- Grand Vibrant Fruit Tree (Centerpiece) -->
        ${this.renderStoryProps('fruit_tree', 360, 680, 1.45)}

        <!-- Ground Hilltop -->
        <path d="M -40,940 Q 360,860 760,940 L 760,1280 L -40,1280 Z" fill="${theme.groundTop}"/>
      `;

      lightingRays = `
        <!-- Dramatic Golden God Rays Illuminating the Discovery -->
        <polygon points="360,220 180,1280 540,1280" fill="url(#goldenDiscoveryRay)" opacity="${theme.rayOpacity * 1.5}"/>
      `;

      propsElements = this.renderStoryProps('empty_basket', 360, 940, 1.1);

      // Monty pointing up excitedly, Benny jumping with joy
      characterPlacements = `
        ${this.renderMontyPainterly({ x: 230, y: 900, scale: 1.1, pose: 'pointing', facing: 'right', mood: 'happy' })}
        ${this.renderBennyPainterly({ x: 490, y: 900, scale: 1.05, pose: 'celebrating', facing: 'left', mood: 'happy' })}
      `;
    }

    // 6. Scene 6 (or Climax/Resolution): Feast & Celebration
    else {
      bgEnvironment = `
        <rect width="720" height="1280" fill="url(#skyGrad)"/>
        <!-- Warm Golden Hour Setting Sun -->
        <circle cx="360" cy="520" r="340" fill="url(#sunRadiance)"/>

        <!-- Sunset Hilltop Silhouette -->
        <path d="M -50,820 Q 240,680 540,800 T 780,760 L 780,1280 L -50,1280 Z" fill="${theme.mountainsFar}" opacity="0.65"/>
        <path d="M -40,930 Q 360,850 760,930 L 760,1280 L -40,1280 Z" fill="${theme.groundTop}"/>
      `;

      lightingRays = `
        <polygon points="360,520 80,1280 640,1280" fill="url(#godRayGrad)" opacity="${theme.rayOpacity * 1.3}"/>
      `;

      // Basket brimming with colorful fruits between them
      propsElements = this.renderStoryProps('filled_basket', 360, 920, 1.25);

      // Both friends sitting close together, smiling warmly and sharing food
      characterPlacements = `
        ${this.renderMontyPainterly({ x: 230, y: 890, scale: 1.1, pose: 'sitting', facing: 'right', mood: 'happy' })}
        ${this.renderBennyPainterly({ x: 490, y: 890, scale: 1.1, pose: 'sitting', facing: 'left', mood: 'happy' })}
      `;
    }

    // Complete High-Fidelity SVG Composition
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 720 1280">
        <defs>
          <!-- Sky Gradient -->
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${theme.skyTop}"/>
            <stop offset="45%" stop-color="${theme.skyMid}"/>
            <stop offset="85%" stop-color="${theme.skyBottom}"/>
            <stop offset="100%" stop-color="${theme.ambientLight}"/>
          </linearGradient>

          <!-- Sun Radiance -->
          <radialGradient id="sunRadiance" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="${theme.sunGlow}" stop-opacity="1.0"/>
            <stop offset="30%" stop-color="${theme.sunColor}" stop-opacity="0.75"/>
            <stop offset="70%" stop-color="${theme.sunColor}" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="${theme.sunColor}" stop-opacity="0.0"/>
          </radialGradient>

          <!-- Volumetric God Rays -->
          <linearGradient id="godRayGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${theme.ambientLight}" stop-opacity="0.9"/>
            <stop offset="60%" stop-color="${theme.sunGlow}" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="${theme.sunColor}" stop-opacity="0.0"/>
          </linearGradient>

          <linearGradient id="goldenDiscoveryRay" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFF9C4" stop-opacity="0.95"/>
            <stop offset="50%" stop-color="#FFD54F" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#FFA000" stop-opacity="0.0"/>
          </linearGradient>

          <!-- River Water Gradient -->
          <linearGradient id="riverWaterGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#0277BD"/>
            <stop offset="50%" stop-color="#29B6F6"/>
            <stop offset="100%" stop-color="#01579B"/>
          </linearGradient>

          <!-- Cinematic Lens Vignette (Soft dark border) -->
          <radialGradient id="lensVignette" cx="50%" cy="50%" r="52%">
            <stop offset="60%" stop-color="#000000" stop-opacity="0.0"/>
            <stop offset="85%" stop-color="#040810" stop-opacity="${theme.vignetteOpacity * 0.5}"/>
            <stop offset="100%" stop-color="#020408" stop-opacity="${theme.vignetteOpacity}"/>
          </radialGradient>
        </defs>

        <!-- Layer 1: Background Landscape & Architecture -->
        ${bgEnvironment}

        <!-- Layer 2: Volumetric Lighting Rays -->
        ${lightingRays}

        <!-- Layer 3: Scene Props -->
        ${propsElements}

        <!-- Layer 4: Expressive Painterly Characters -->
        ${characterPlacements}

        <!-- Layer 5: Floating Golden Dust / Firefly Particles -->
        ${dustParticles}

        <!-- Layer 6: Cinematic Lens Vignette & Atmosphere -->
        <rect width="720" height="1280" fill="url(#lensVignette)"/>
      </svg>
    `;

    return svg;
  }

  /**
   * Render Master Storybook Scene to High-Res PNG
   */
  static async renderSceneIllustrationPng({ scene, story, artStyle = 'cinematic_storybook', outputPath, width = 720 }) {
    const svg = this.composeSceneIllustration({ scene, story, artStyle, width, height: 1280 });
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: width },
    });
    const pngBuffer = resvg.render().asPng();
    const outDir = path.dirname(outputPath);
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }
    fs.writeFileSync(outputPath, pngBuffer);
    console.log(`[StorybookArtEngine] Rendered cinematic storybook scene ${scene.sceneNumber}: ${path.basename(outputPath)} (${(pngBuffer.length / 1024).toFixed(1)} KB)`);
    return outputPath;
  }
}

module.exports = StorybookArtEngine;
