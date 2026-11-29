/**
 * PROFESSIONAL CHARACTER DESIGN ENGINE
 * Modular vector character system with consistent colors, anatomy,
 * multi-angle poses, facial expressions, and multi-character interaction.
 */

class CharacterEngine {
  /**
   * Character registry with consistent color palettes and anatomical features
   */
  static getCharacterDef(type = 'monkey', customName = null) {
    const registry = {
      monkey: {
        type: 'monkey',
        name: customName || 'Monty',
        bodyColor: '#795548',       // Warm chocolate brown
        muzzleColor: '#D7CCC8',     // Soft cream beige
        earInnerColor: '#BCAAA4',
        bellyColor: '#8D6E63',
        clothingColor: '#E53935',   // Red vest
        hasTail: true,
        earShape: 'round',
        eyeSize: 22,
      },
      rabbit: {
        type: 'rabbit',
        name: customName || 'Benny',
        bodyColor: '#F5F5F5',       // Pure soft white/cream
        muzzleColor: '#FFFFFF',
        earInnerColor: '#F8BBD0',   // Pastel pink
        bellyColor: '#FFFFFF',
        clothingColor: '#1E88E5',   // Blue scarf / suspenders
        hasTail: 'fluffy',
        earShape: 'long',
        eyeSize: 20,
      },
      fox: {
        type: 'fox',
        name: customName || 'Rusty',
        bodyColor: '#E64A19',       // Vibrant fox orange
        muzzleColor: '#FFFFFF',
        earInnerColor: '#263238',
        bellyColor: '#FFFFFF',
        clothingColor: '#43A047',   // Forest green scarf
        hasTail: 'bushy',
        earShape: 'pointed',
        eyeSize: 20,
      },
      bear: {
        type: 'bear',
        name: customName || 'Barnaby',
        bodyColor: '#4E342E',       // Deep rich brown
        muzzleColor: '#A1887F',
        earInnerColor: '#8D6E63',
        bellyColor: '#5D4037',
        clothingColor: '#FDD835',   // Yellow neckerchief
        hasTail: 'short',
        earShape: 'small_round',
        eyeSize: 18,
      },
      boy: {
        type: 'boy',
        name: customName || 'Chintu',
        bodyColor: '#FFCC80',       // Warm skin tone
        muzzleColor: '#FFCC80',
        earInnerColor: '#FFAB91',
        bellyColor: '#1E88E5',
        clothingColor: '#0288D1',   // Blue shirt
        hasTail: false,
        earShape: 'human',
        eyeSize: 20,
      },
      girl: {
        type: 'girl',
        name: customName || 'Maya',
        bodyColor: '#FFCC80',
        muzzleColor: '#FFCC80',
        earInnerColor: '#FFAB91',
        bellyColor: '#E91E63',
        clothingColor: '#D81B60',   // Pink dress
        hasTail: false,
        earShape: 'human',
        eyeSize: 22,
      }
    };

    return registry[type] || registry.monkey;
  }

  /**
   * Render Ears based on character species and emotional state
   */
  static renderEars(char, mood = 'happy') {
    if (char.earShape === 'long') {
      // Rabbit Ears (responsive to emotion)
      let earAngleL = -15;
      let earAngleR = 15;
      if (mood === 'sad' || mood === 'hungry') {
        earAngleL = -45; // Drooping sad ears
        earAngleR = 45;
      } else if (mood === 'shocked' || mood === 'curious') {
        earAngleL = -5;  // Perked upright ears
        earAngleR = 5;
      }
      return `
        <!-- Rabbit Ears -->
        <g transform="rotate(${earAngleL}, -35, -75)">
          <path d="M -45,-70 C -65,-180 -15,-200 -20,-70 Z" fill="${char.bodyColor}" stroke="#263238" stroke-width="5" />
          <path d="M -40,-75 C -55,-160 -25,-175 -25,-75 Z" fill="${char.earInnerColor}" />
        </g>
        <g transform="rotate(${earAngleR}, 35, -75)">
          <path d="M 20,-70 C 15,-200 65,-180 45,-70 Z" fill="${char.bodyColor}" stroke="#263238" stroke-width="5" />
          <path d="M 25,-75 C 25,-175 55,-160 40,-75 Z" fill="${char.earInnerColor}" />
        </g>
      `;
    }

    if (char.earShape === 'pointed') {
      // Fox / Cat Ears
      return `
        <polygon points="-40,-65 -65,-130 -15,-80" fill="${char.bodyColor}" stroke="#263238" stroke-width="5" />
        <polygon points="-38,-70 -55,-115 -22,-82" fill="${char.earInnerColor}" />
        <polygon points="40,-65 65,-130 15,-80" fill="${char.bodyColor}" stroke="#263238" stroke-width="5" />
        <polygon points="38,-70 55,-115 22,-82" fill="${char.earInnerColor}" />
      `;
    }

    // Default: Round Ears (Monkey / Bear / Human)
    return `
      <!-- Left Ear -->
      <circle cx="-75" cy="-20" r="28" fill="${char.bodyColor}" stroke="#263238" stroke-width="5" />
      <circle cx="-75" cy="-20" r="18" fill="${char.earInnerColor}" />
      <!-- Right Ear -->
      <circle cx="75" cy="-20" r="28" fill="${char.bodyColor}" stroke="#263238" stroke-width="5" />
      <circle cx="75" cy="-20" r="18" fill="${char.earInnerColor}" />
    `;
  }

  /**
   * Render Eyes with blinking animation frame support
   */
  static renderEyes(char, mood = 'happy', isBlink = false) {
    if (isBlink) {
      // Blinking Eyes (Clean closed eyelids)
      return `
        <path d="M -40,-15 Q -25,-5 -10,-15" fill="none" stroke="#263238" stroke-width="6" stroke-linecap="round" />
        <path d="M 10,-15 Q 25,-5 40,-15" fill="none" stroke="#263238" stroke-width="6" stroke-linecap="round" />
      `;
    }

    if (mood === 'shocked' || mood === 'surprised') {
      // Wide shocked cartoon eyes
      return `
        <circle cx="-25" cy="-15" r="24" fill="#FFFFFF" stroke="#263238" stroke-width="4" />
        <circle cx="25" cy="-15" r="24" fill="#FFFFFF" stroke="#263238" stroke-width="4" />
        <circle cx="-23" cy="-15" r="10" fill="#263238" />
        <circle cx="23" cy="-15" r="10" fill="#263238" />
        <circle cx="-19" cy="-19" r="4" fill="#FFFFFF" />
        <circle cx="27" cy="-19" r="4" fill="#FFFFFF" />
      `;
    }

    if (mood === 'sad' || mood === 'hungry') {
      // Droopy sympathetic sad eyes
      return `
        <ellipse cx="-25" cy="-10" rx="18" ry="20" fill="#FFFFFF" stroke="#263238" stroke-width="4" />
        <ellipse cx="25" cy="-10" rx="18" ry="20" fill="#FFFFFF" stroke="#263238" stroke-width="4" />
        <ellipse cx="-23" cy="-6" rx="9" ry="11" fill="#263238" />
        <ellipse cx="23" cy="-6" rx="9" ry="11" fill="#263238" />
        <circle cx="-20" cy="-10" r="3" fill="#FFFFFF" />
        <circle cx="26" cy="-10" r="3" fill="#FFFFFF" />
        <!-- Sad brows -->
        <path d="M -38,-30 Q -25,-22 -12,-32" fill="none" stroke="#263238" stroke-width="4" stroke-linecap="round" />
        <path d="M 12,-32 Q 25,-22 38,-30" fill="none" stroke="#263238" stroke-width="4" stroke-linecap="round" />
      `;
    }

    if (mood === 'celebrating' || mood === 'laughing') {
      // Happy curved squint eyes
      return `
        <path d="M -38,-15 Q -25,-32 -12,-15" fill="none" stroke="#263238" stroke-width="6" stroke-linecap="round" />
        <path d="M 12,-15 Q 25,-32 38,-15" fill="none" stroke="#263238" stroke-width="6" stroke-linecap="round" />
      `;
    }

    // Default cheerful friendly eyes
    return `
      <circle cx="-25" cy="-15" r="${char.eyeSize}" fill="#FFFFFF" stroke="#263238" stroke-width="4" />
      <circle cx="25" cy="-15" r="${char.eyeSize}" fill="#FFFFFF" stroke="#263238" stroke-width="4" />
      <circle cx="-21" cy="-15" r="10" fill="#263238" />
      <circle cx="21" cy="-15" r="10" fill="#263238" />
      <circle cx="-17" cy="-19" r="4" fill="#FFFFFF" />
      <circle cx="25" cy="-19" r="4" fill="#FFFFFF" />
      <path d="M -36,-32 Q -25,-38 -14,-34" fill="none" stroke="#263238" stroke-width="4" stroke-linecap="round" />
      <path d="M 14,-34 Q 25,-38 36,-32" fill="none" stroke="#263238" stroke-width="4" stroke-linecap="round" />
    `;
  }

  /**
   * Render Mouth with talking/phoneme frame support
   */
  static renderMouth(char, mood = 'happy', isTalking = false) {
    if (isTalking) {
      // Dynamic talking mouth shape
      return `
        <ellipse cx="0" cy="30" rx="18" ry="14" fill="#D32F2F" stroke="#263238" stroke-width="4" />
        <path d="M -12,34 Q 0,42 12,34" fill="#FF8A80" />
      `;
    }

    if (mood === 'sad' || mood === 'hungry') {
      return `
        <path d="M -18,36 Q 0,22 18,36" fill="none" stroke="#263238" stroke-width="5" stroke-linecap="round" />
      `;
    }

    if (mood === 'shocked') {
      return `
        <ellipse cx="0" cy="32" rx="14" ry="22" fill="#D32F2F" stroke="#263238" stroke-width="4" />
      `;
    }

    if (mood === 'celebrating' || mood === 'laughing') {
      return `
        <path d="M -22,24 Q 0,55 22,24 Z" fill="#D32F2F" stroke="#263238" stroke-width="4" />
        <path d="M -12,38 Q 0,46 12,38" fill="#FF8A80" />
      `;
    }

    // Default friendly smile
    return `
      <path d="M -18,25 Q 0,42 18,25" fill="none" stroke="#263238" stroke-width="5" stroke-linecap="round" />
    `;
  }

  /**
   * Render Character Tail
   */
  static renderTail(char, pose = 'standing', animCycle = 0) {
    if (!char.hasTail) return '';

    if (char.hasTail === 'fluffy') {
      // Rabbit fluffy puff tail
      return `<circle cx="55" cy="110" r="18" fill="#FFFFFF" stroke="#263238" stroke-width="4" />`;
    }

    if (char.hasTail === true) {
      // Monkey curly prehensile tail with animated waggle
      const tailWag = Math.sin(animCycle * Math.PI) * 12;
      return `
        <path d="M 45,95 Q ${95 + tailWag},70 ${110 + tailWag},20 Q ${120 + tailWag},-15 95,-10 Q 75,-5 85,15"
              fill="none" stroke="${char.bodyColor}" stroke-width="16" stroke-linecap="round" />
      `;
    }

    return '';
  }

  /**
   * Render Complete Character at (x, y) with scale, pose, mood, and animation cycle
   */
  static renderCharacter({
    type = 'monkey',
    name = null,
    x = 360,
    y = 750,
    scale = 1.0,
    facing = 'right',        // 'left' or 'right'
    pose = 'standing',       // 'standing', 'walking', 'running', 'jumping', 'sitting_sad', 'searching', 'sharing_food', 'celebrating'
    mood = 'happy',
    isBlink = false,
    isTalking = false,
    animCycle = 0,           // 0.0 to 1.0 animation phase
    heldProp = null          // 'basket', 'apple', 'berries', null
  }) {
    const char = this.getCharacterDef(type, name);
    const flipX = facing === 'left' ? -1 : 1;

    // Animation bobbing
    let bounceY = 0;
    let legL = 0;
    let legR = 0;
    let armL = 0;
    let armR = 0;

    if (pose === 'walking') {
      bounceY = Math.abs(Math.sin(animCycle * 2 * Math.PI)) * 14;
      legL = Math.sin(animCycle * 2 * Math.PI) * 26;
      legR = -legL;
      armL = -legL * 0.9;
      armR = legL * 0.9;
    } else if (pose === 'running') {
      bounceY = Math.abs(Math.sin(animCycle * 3 * Math.PI)) * 22;
      legL = Math.sin(animCycle * 3 * Math.PI) * 45;
      legR = -legL;
      armL = -legL;
      armR = legL;
    } else if (pose === 'jumping' || pose === 'celebrating') {
      bounceY = -Math.sin(animCycle * Math.PI) * 35;
      armL = -55;
      armR = -55;
    }

    // Held prop rendering
    let propSvg = '';
    if (heldProp === 'basket') {
      propSvg = `
        <g transform="translate(60, 40)">
          <path d="M -25,0 L 25,0 L 20,35 L -20,35 Z" fill="#8D6E63" stroke="#263238" stroke-width="4" />
          <path d="M -20,0 C -20,-25 20,-25 20,0" fill="none" stroke="#5D4037" stroke-width="5" />
          <!-- Fruit berries inside basket -->
          <circle cx="-8" cy="5" r="7" fill="#E53935" />
          <circle cx="6" cy="3" r="8" fill="#D81B60" />
          <circle cx="0" cy="10" r="7" fill="#8E24AA" />
        </g>
      `;
    } else if (heldProp === 'berries') {
      propSvg = `
        <g transform="translate(55, 30)">
          <circle cx="-6" cy="0" r="10" fill="#E53935" stroke="#263238" stroke-width="3" />
          <circle cx="8" cy="-4" r="11" fill="#D81B60" stroke="#263238" stroke-width="3" />
          <circle cx="2" cy="8" r="9" fill="#8E24AA" stroke="#263238" stroke-width="3" />
          <path d="M 0,-8 L 4,-18" stroke="#388E3C" stroke-width="4" />
        </g>
      `;
    }

    return `
      <g transform="translate(${x}, ${y - bounceY}) scale(${scale * flipX}, ${scale})">
        <!-- Shadow -->
        <ellipse cx="0" cy="140" rx="65" ry="16" fill="#1B5E20" opacity="0.35" />

        <!-- Tail -->
        ${this.renderTail(char, pose, animCycle)}

        <!-- Left Leg -->
        <g transform="rotate(${legL}, -20, 80)">
          <path d="M -20,70 L -25,125" stroke="${char.bodyColor}" stroke-width="22" stroke-linecap="round" />
          <ellipse cx="-28" cy="132" rx="20" ry="12" fill="#D32F2F" stroke="#263238" stroke-width="4" />
        </g>

        <!-- Right Leg -->
        <g transform="rotate(${legR}, 20, 80)">
          <path d="M 20,70 L 25,125" stroke="${char.bodyColor}" stroke-width="22" stroke-linecap="round" />
          <ellipse cx="28" cy="132" rx="20" ry="12" fill="#D32F2F" stroke="#263238" stroke-width="4" />
        </g>

        <!-- Torso / Body -->
        <ellipse cx="0" cy="65" rx="48" ry="58" fill="${char.bodyColor}" stroke="#263238" stroke-width="5" />
        <ellipse cx="0" cy="72" rx="32" ry="40" fill="${char.bellyColor}" />
        <!-- Clothing item (Vest / Scarf) -->
        <path d="M -35,35 Q 0,55 35,35 L 30,85 Q 0,95 -30,85 Z" fill="${char.clothingColor}" stroke="#263238" stroke-width="4" />

        <!-- Head Group -->
        <g transform="translate(0, 0)">
          <!-- Ears -->
          ${this.renderEars(char, mood)}

          <!-- Head Base -->
          <ellipse cx="0" cy="0" rx="65" ry="58" fill="${char.bodyColor}" stroke="#263238" stroke-width="5" />

          <!-- Muzzle / Face Plate -->
          <ellipse cx="0" cy="18" rx="48" ry="34" fill="${char.muzzleColor}" />
          <!-- Nose -->
          <polygon points="0,5 -7,-2 7,-2" fill="#263238" />

          <!-- Cheeks -->
          <circle cx="-38" cy="16" r="10" fill="#FF8A80" opacity="0.6" />
          <circle cx="38" cy="16" r="10" fill="#FF8A80" opacity="0.6" />

          <!-- Whiskers for Rabbit / Fox -->
          ${char.type === 'rabbit' || char.type === 'fox' ? `
            <path d="M -25,15 L -60,10 M -25,20 L -62,25 M 25,15 L 60,10 M 25,20 L 62,25" stroke="#263238" stroke-width="3" />
          ` : ''}

          <!-- Eyes & Mouth -->
          ${this.renderEyes(char, mood, isBlink)}
          ${this.renderMouth(char, mood, isTalking)}
        </g>

        <!-- Left Arm -->
        <g transform="rotate(${armL}, -40, 40)">
          <path d="M -40,40 Q -65,70 -50,90" fill="none" stroke="${char.bodyColor}" stroke-width="18" stroke-linecap="round" />
          <circle cx="-50" cy="90" r="12" fill="${char.muzzleColor}" stroke="#263238" stroke-width="3" />
        </g>

        <!-- Right Arm & Held Prop -->
        <g transform="rotate(${armR}, 40, 40)">
          <path d="M 40,40 Q 65,70 50,90" fill="none" stroke="${char.bodyColor}" stroke-width="18" stroke-linecap="round" />
          <circle cx="50" cy="90" r="12" fill="${char.muzzleColor}" stroke="#263238" stroke-width="3" />
          ${propSvg}
        </g>
      </g>
    `;
  }
}

module.exports = CharacterEngine;
