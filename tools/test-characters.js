const CharacterEngine = require('../services/characterEngine');
const { Resvg } = require('@resvg/resvg-js');
const fs = require('fs');
const path = require('path');

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280">
  <rect width="720" height="1280" fill="#E1F5FE" />
  ${CharacterEngine.renderCharacter({
    type: 'monkey',
    x: 240,
    y: 720,
    scale: 1.0,
    pose: 'walking',
    mood: 'curious',
    animCycle: 0.25
  })}
  ${CharacterEngine.renderCharacter({
    type: 'rabbit',
    x: 490,
    y: 740,
    scale: 0.85,
    facing: 'left',
    pose: 'sitting_sad',
    mood: 'hungry',
    heldProp: 'basket'
  })}
</svg>
`;

const r = new Resvg(svg);
const png = r.render().asPng();
const out = path.join(__dirname, '..', 'output', 'test_characters.png');
fs.writeFileSync(out, png);
console.log('Multi-character PNG rendered successfully! Size:', fs.statSync(out).size, 'bytes');
