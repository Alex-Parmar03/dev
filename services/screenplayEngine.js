const CHARACTER_TYPES = [
  { type: 'monkey', name: 'Monty', terms: ['monkey', 'monkeys', 'ape', 'apes'] },
  { type: 'rabbit', name: 'Benny', terms: ['rabbit', 'rabbits', 'hare', 'hares'] },
  { type: 'fox', name: 'Rusty', terms: ['fox', 'foxes'] },
  { type: 'bear', name: 'Barnaby', terms: ['bear', 'bears'] },
  { type: 'lion', name: 'Leo', terms: ['lion', 'lions'] },
  { type: 'elephant', name: 'Ellie', terms: ['elephant', 'elephants'] },
  { type: 'bird', name: 'Pip', terms: ['bird', 'birds'] },
  { type: 'boy', name: 'Chintu', terms: ['boy', 'boys', 'child', 'children', 'man', 'woman', 'person', 'people'] },
  { type: 'girl', name: 'Maya', terms: ['girl', 'girls'] },
];

function sentencesFrom(text) {
  return (String(text).match(/[^.!?।！？]+[.!?।！？]?/g) || [])
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function detectLanguage(text) {
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  return 'en';
}

function detectCharacters(text) {
  const lower = text.toLowerCase();
  const found = CHARACTER_TYPES.filter((entry) =>
    entry.terms.some((term) => new RegExp(`\\b${term}\\b`, 'i').test(lower))
  );
  const unique = [];
  const seen = new Set();
  for (const character of found) {
    if (!seen.has(character.type)) {
      seen.add(character.type);
      unique.push({
        id: `char_${unique.length + 1}`,
        type: character.type,
        name: character.name,
      });
    }
  }
  return unique.slice(0, 3);
}

function inferPose(sentence) {
  const lower = sentence.toLowerCase();
  if (/\b(ran|running|rushed|chased)\b/.test(lower)) return 'running';
  if (/\b(walked|walking|went|searched|searching|travelled|traveled)\b/.test(lower)) return 'walking';
  if (/\b(sat|sitting|rested|resting)\b/.test(lower)) return 'sitting';
  if (/\b(waved|waving|greeted|welcomed)\b/.test(lower)) return 'waving';
  if (/\b(jumped|jumping|hopped|hopping)\b/.test(lower)) return 'jumping';
  if (/\b(shared|celebrated|laughed|smiled)\b/.test(lower)) return 'celebrating';
  if (/\b(helped|helping|picked|carried|gave)\b/.test(lower)) return 'helping';
  return 'standing';
}

function inferMood(sentence) {
  const lower = sentence.toLowerCase();
  if (/\b(sad|hungry|cried|crying|afraid|worried)\b/.test(lower)) return 'sad';
  if (/\b(surprised|shocked|suddenly|amazed)\b/.test(lower)) return 'surprised';
  if (/\b(happy|joy|laughed|smiled|celebrated)\b/.test(lower)) return 'happy';
  if (/\b(curious|wondered|noticed|discovered)\b/.test(lower)) return 'curious';
  return 'warm';
}

function inferSetting(text) {
  const lower = text.toLowerCase();
  if (/\b(village|farm|field|hut)\b/.test(lower)) return 'village';
  if (/\b(beach|ocean|sea|shore)\b/.test(lower)) return 'beach';
  if (/\b(city|street|town|building)\b/.test(lower)) return 'city';
  if (/\b(castle|magic|magical|fairy|fantasy)\b/.test(lower)) return 'fantasy forest';
  if (/\b(jungle|forest|tree|river)\b/.test(lower)) return 'jungle';
  return 'storybook landscape';
}

function buildScreenplay(text, durationSec = 30) {
  const originalText = String(text || '').trim();
  const sentences = sentencesFrom(originalText);
  if (!originalText || sentences.length < 3) {
    throw new Error('Enter a complete story with at least three sentences so scenes can preserve its original plot.');
  }

  const characters = detectCharacters(originalText);
  if (!characters.length) {
    throw new Error('The story does not name a supported character type. Current procedural 3D models support monkey, rabbit, fox, bear, lion, elephant, bird, boy, and girl.');
  }
  const maxScenes = Math.max(3, Math.min(15, Math.ceil(durationSec / 6)));
  const sceneCount = Math.min(sentences.length, maxScenes);
  const sentencesPerScene = Math.ceil(sentences.length / sceneCount);
  const sceneNarrations = [];
  for (let index = 0; index < sentences.length; index += sentencesPerScene) {
    sceneNarrations.push(sentences.slice(index, index + sentencesPerScene).join(' '));
  }
  const overallSetting = inferSetting(originalText);
  const scenes = sceneNarrations.map((narration, index) => {
    const participants = characters.filter((character) =>
      new RegExp(`\\b${character.type}\\b`, 'i').test(narration) ||
      characters.length <= 2 ||
      index === 0 ||
      index === sentences.length - 1
    );
    const sceneCharacters = participants.length ? participants : [characters[index % characters.length]];
    const pose = inferPose(narration);
    return {
      sceneNumber: index + 1,
      setting: inferSetting(narration) === 'storybook landscape'
        ? overallSetting
        : inferSetting(narration),
      visualDescription: narration,
      cameraDirection: ['pan_right', 'zoom_in', 'pan_left', 'zoom_out'][index % 4],
      characterActions: sceneCharacters.map((character, characterIndex) => ({
        characterType: character.type,
        characterName: character.name,
        pose,
        mood: inferMood(narration),
        x: characterIndex === 0 ? 260 : 460,
        y: 740,
        scale: 1,
        facing: characterIndex === 0 ? 'right' : 'left',
      })),
      props: [],
      narration,
      durationTarget: Number((durationSec / sceneNarrations.length).toFixed(2)),
    };
  });

  return {
    title: sentences[0].replace(/[.!?।！？]+$/, '').slice(0, 72),
    language: detectLanguage(originalText),
    targetDuration: durationSec,
    sourceText: originalText,
    characters,
    scenes,
  };
}

function looksLikeCompleteStory(text) {
  const sentences = sentencesFrom(text);
  return sentences.length >= 3 && String(text).trim().length >= 80;
}

module.exports = {
  buildScreenplay,
  detectLanguage,
  looksLikeCompleteStory,
};
