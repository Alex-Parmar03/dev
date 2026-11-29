/**
 * PROFESSIONAL CARTOON STORY ENGINE
 * Generates coherent, emotionally engaging YouTube Shorts scripts with:
 * - 2-second high-energy hook
 * - Strict character & topic consistency
 * - Emotional progression (Hook -> Conflict -> Teamwork -> Climax -> Resolution)
 * - Structured multi-character actions & camera choreography
 */

const http = require('http');
const config = require('../config/app-config.json');
const MemoryGuard = require('./memoryGuard');
const ScreenplayEngine = require('./screenplayEngine');

class StoryEngine {
  /**
   * Main story generation entry point
   */
  static async generateStory({ topic, language = 'en', category = 'fable', durationSec = 30 }) {
    MemoryGuard.assertSafeHeadroom('Story Generation');

    const cleanTopic = (topic || 'Friendly forest adventure').trim();
    console.log(`[StoryEngine] Generating story for topic: "${cleanTopic}" (${language}, ${durationSec}s)...`);

    if (ScreenplayEngine.looksLikeCompleteStory(cleanTopic)) {
      const screenplay = ScreenplayEngine.buildScreenplay(cleanTopic, durationSec);
      this.validateStory(screenplay);
      console.log('[StoryEngine] Preserving submitted story as a scene-by-scene screenplay.');
      return screenplay;
    }

    // 1. Try local Ollama if online
    try {
      const ollamaRes = await this.queryOllama({ topic: cleanTopic, language, category, durationSec });
      if (ollamaRes && this.validateStory(ollamaRes)) {
        this.expandScenes(ollamaRes, { durationSec, language });
        console.log(`[StoryEngine] Generated valid story via Ollama.`);
        return ollamaRes;
      }
    } catch (err) {
      console.warn(`[StoryEngine] Ollama not available or invalid response: ${err.message}. Using topic-aware story synthesizer.`);
    }

    // 2. Fallback to Topic-Aware Procedural Synthesizer
    const story = this.synthesizeTopicStory({ topic: cleanTopic, language, category, durationSec });
    this.expandScenes(story, { durationSec, language });
    this.validateStory(story);
    return story;
  }

  static expandScenes(story, { durationSec, language }) {
    const targetCount = durationSec >= 75 ? 12 : durationSec >= 55 ? 8 : durationSec >= 40 ? 6 : 5;
    story.targetDuration = durationSec;
    if (story.scenes.length >= targetCount) return story;

    const expansions = {
      en: [
        'Monty listened for birdsong and followed the faint scent of ripe fruit.',
        'Benny checked his little basket again beneath the old tree.',
        'Monty paused, noticed his friend, and came closer with a gentle smile.',
        'Together they searched beneath leafy bushes and along the winding river.',
        'They looked up through the canopy for branches heavy with fruit.',
        'The friends carefully gathered the ripest fruit into their basket.',
        'At last they sat together in the warm evening light, grateful for one another.',
      ],
      hi: [
        'मोंटी ने पक्षियों की आवाज़ सुनी और पके फलों की खुशबू का पीछा किया।',
        'बेनी ने पुराने पेड़ के नीचे अपनी छोटी टोकरी फिर से देखी।',
        'मोंटी ने अपने दोस्त को देखा और मुस्कुराते हुए उसके पास आया।',
        'दोनों ने पत्तों के नीचे और नदी के किनारे ध्यान से खोजा।',
        'उन्होंने फलदार डालियों को देखने के लिए पेड़ों की ओर नज़र उठाई।',
        'दोनों दोस्तों ने मिलकर पके फल टोकरी में रखे।',
        'शाम की सुनहरी रोशनी में वे साथ बैठे और दोस्ती पर खुश हुए।',
      ],
      gu: [
        'મોંટીએ પક્ષીઓનો કલરવ સાંભળ્યો અને પાકાં ફળોની સુગંધ તરફ ગયો.',
        'બેનીએ જૂના વૃક્ષ નીચે પોતાની નાની ટોપલી ફરી જોઈ.',
        'મોંટીએ મિત્રને જોયો અને હસતાં હસતાં તેની પાસે આવ્યો.',
        'બંનેએ પાંદડાંની નીચે અને નદીના કિનારે ધ્યાનથી શોધ્યું.',
        'ફળોથી ભરેલી ડાળીઓ જોવા બંનેએ વૃક્ષોની ઉપર નજર કરી.',
        'બંને મિત્રોએ સાથે મળીને પાકાં ફળ ટોપલીમાં મૂક્યાં.',
        'સાંજના સોનેરી પ્રકાશમાં તેઓ સાથે બેઠા અને મિત્રતાથી ખુશ થયા.',
      ],
    };
    const additions = expansions[language] || expansions.en;
    const scenes = [];
    const usedBaseIndices = new Set();
    let extraIndex = 0;
    for (let i = 0; i < targetCount; i++) {
      const baseIndex = Math.min(story.scenes.length - 1, Math.floor(i * story.scenes.length / targetCount));
      const copy = JSON.parse(JSON.stringify(story.scenes[baseIndex]));
      copy.sceneNumber = i + 1;
      if (usedBaseIndices.has(baseIndex)) {
        const expansion = additions[extraIndex % additions.length];
        copy.narration = expansion;
        copy.visualDescription = expansion;
        extraIndex++;
        const action = (copy.characterActions || [])[0];
        if (action && Number.isFinite(action.x)) {
          action.x = Math.max(100, Math.min(620, action.x + (extraIndex % 2 ? 80 : -80)));
        }
      }
      usedBaseIndices.add(baseIndex);
      copy.durationTarget = parseFloat((durationSec / targetCount).toFixed(2));
      copy.cameraDirection = ['pan_right', 'zoom_in', 'pan_left', 'zoom_out'][i % 4];
      scenes.push(copy);
    }
    story.scenes = scenes;
    return story;
  }

  /**
   * Query Ollama with strict consistency prompt
   */
  static queryOllama({ topic, language, category, durationSec }) {
    return new Promise((resolve, reject) => {
      const prompt = `You are a Senior Cartoon Animation Director creating a viral YouTube Short.
Topic: "${topic}"
Language: ${language}
Target Duration: ${durationSec} seconds
Category: ${category}

CRITICAL RULES:
1. Strict Topic Consistency: The story MUST stay 100% focused on the topic: "${topic}". Do NOT introduce random magical items or unrelated characters.
2. Hook: Scene 1 must open with a strong hook in the first 2 seconds.
3. Climax & Resolution: Scene 5 must have a joyful, satisfying teamwork resolution.

Return ONLY valid JSON matching this schema:
{
  "title": "Catchy Story Title",
  "language": "${language}",
  "characters": [
    { "id": "char_1", "type": "monkey", "name": "Monty" },
    { "id": "char_2", "type": "rabbit", "name": "Benny" }
  ],
  "scenes": [
    {
      "sceneNumber": 1,
      "setting": "jungle_wide",
      "cameraDirection": "pan_right",
      "characterActions": [
        { "characterType": "monkey", "characterName": "Monty", "x": 240, "y": 740, "pose": "walking", "mood": "curious", "scale": 1.0, "facing": "right" }
      ],
      "props": [],
      "narration": "First 1-2 sentences with opening hook...",
      "durationTarget": 6.0
    }
  ]
}`;

      const postData = JSON.stringify({
        model: config.ollama.model || 'llama3.2:1b',
        prompt,
        stream: false,
        format: 'json',
        options: { temperature: 0.7, num_predict: 650 },
      });

      const u = new URL(config.ollama.host + '/api/generate');
      const req = http.request(
        {
          hostname: u.hostname,
          port: u.port,
          path: u.pathname,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData),
          },
          timeout: 40000,
        },
        (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              const story = JSON.parse(parsed.response);
              resolve(story);
            } catch (err) {
              reject(err);
            }
          });
        }
      );

      req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
      req.on('error', reject);
      req.write(postData);
      req.end();
    });
  }

  /**
   * Topic-Aware Procedural Story Synthesizer
   * Extracts characters and story goals directly from user input.
   */
  static synthesizeTopicStory({ topic, language = 'en', category = 'fable', durationSec = 30 }) {
    const lower = topic.toLowerCase();

    // Detect characters from topic
    let char1 = { id: 'char_1', type: 'monkey', name: 'Monty' };
    let char2 = { id: 'char_2', type: 'rabbit', name: 'Benny' };

    if (lower.includes('fox')) char1 = { id: 'char_1', type: 'fox', name: 'Rusty' };
    if (lower.includes('bear')) char2 = { id: 'char_2', type: 'bear', name: 'Barnaby' };
    if (lower.includes('boy') || lower.includes('chintu')) char1 = { id: 'char_1', type: 'boy', name: 'Chintu' };
    if (lower.includes('girl') || lower.includes('maya')) char2 = { id: 'char_2', type: 'girl', name: 'Maya' };

    // Target duration split evenly across 5 scenes
    const sceneDur = parseFloat((durationSec / 5).toFixed(1));

    // Multilingual narrations tailored to helping find food
    let narrations = [];

    if (language === 'hi') {
      narrations = [
        `क्या आपने कभी देखा है कि जब एक बंदर और खरगोश साथ मिलकर जंगल में निकलते हैं, तो क्या होता है?`,
        `प्यारा खरगोश अपनी खाली टोकरी के पास बैठा था, और उसे बहुत तेज भूख लगी थी!`,
        `तभी मोंटी बंदर वहां पहुंचा और बोला, "चिंता मत करो मेरे दोस्त, हम साथ मिलकर खाना ढूंढेंगे!"`,
        `दोनों ने पूरे जंगल में खोज शुरू की, नदी किनारे गए और मीठे फलों की झाड़ियों को ढूंढ निकाला!`,
        `दोनों दोस्तों ने स्वादिष्ट फल आपस में बांटे और खुशी से मुस्कुराए। सच्ची दोस्ती ही सबसे बड़ा खजाना है!`
      ];
    } else if (language === 'gu') {
      narrations = [
        `શું તમે ક્યારેય જોયું છે કે જ્યારે વાંદરો અને સસલું જંગલમાં સાચા મિત્ર બને, ત્યારે શું થાય છે?`,
        `નાનકડું સસલું પોતાની ખાલી ટોપલી પાસે ઉદાસ બેઠું હતું, કારણ કે તેને ખૂબ જ ભૂખ લાગી હતી!`,
        `ત્યાં જ મोंટી વાંદરો આવ્યો અને બોલ્યો, "ચિંતા ના કર દોસ્ત, આપણે બંને સાથે મળીને ખોરાક શોધીશું!"`,
        `બંને મિત્રોએ આખા વનમાં શોધ કરી અને છેવટે રસદાર મીઠા ફળોનો મોટો બગીચો શોધી કાઢ્યો!`,
        `બંનેએ સાથે મળીને મીઠા ફળો ખાધા અને ખૂબ હસ્યા. સાચી મિત્રતામાં જ ખરી ખુશી છે!`
      ];
    } else {
      // English
      narrations = [
        `What happens when a clever monkey and a hungry little rabbit team up in the wild forest?`,
        `Little Benny the rabbit was sitting all alone near his empty basket, tummy rumbling with hunger!`,
        `Spotting his sad friend, Monty the monkey swung down: "Cheer up Benny, we're going on a food hunt together!"`,
        `Through the tall jungle trees and over the sparkling river, the two friends searched high and low!`,
        `Jackpot! They discovered a secret grove of sweet, juicy berries and shared a feast together as best friends!`
      ];
    }

    return {
      title: `${char1.name} & ${char2.name}'s Adventure`,
      language: language,
      targetDuration: durationSec,
      characters: [char1, char2],
      scenes: [
        // Scene 1: Opening Hook
        {
          sceneNumber: 1,
          setting: 'jungle_wide',
          cameraDirection: 'pan_right',
          characterActions: [
            { characterType: char1.type, characterName: char1.name, x: 260, y: 740, pose: 'walking', mood: 'curious', scale: 1.0, facing: 'right' }
          ],
          props: [],
          narration: narrations[0],
          durationTarget: sceneDur
        },
        // Scene 2: Introducing Conflict (Hungry rabbit with empty basket)
        {
          sceneNumber: 2,
          setting: 'forest_clearing',
          cameraDirection: 'zoom_in',
          characterActions: [
            { characterType: char2.type, characterName: char2.name, x: 380, y: 760, pose: 'sitting_sad', mood: 'sad', scale: 0.88, facing: 'left', heldProp: 'basket' }
          ],
          props: [{ name: 'empty_basket', x: 480, y: 780, scale: 0.9 }],
          narration: narrations[1],
          durationTarget: sceneDur
        },
        // Scene 3: Meeting & Teamwork Commitment
        {
          sceneNumber: 3,
          setting: 'forest_clearing',
          cameraDirection: 'pan_right',
          characterActions: [
            { characterType: char1.type, characterName: char1.name, x: 230, y: 740, pose: 'standing', mood: 'happy', scale: 1.0, facing: 'right' },
            { characterType: char2.type, characterName: char2.name, x: 490, y: 760, pose: 'standing', mood: 'curious', scale: 0.88, facing: 'left' }
          ],
          props: [{ name: 'empty_basket', x: 580, y: 780, scale: 0.8 }],
          narration: narrations[2],
          durationTarget: sceneDur
        },
        // Scene 4: Searching Together (Action & River Bank)
        {
          sceneNumber: 4,
          setting: 'river_bank',
          cameraDirection: 'pan_left',
          characterActions: [
            { characterType: char1.type, characterName: char1.name, x: 260, y: 740, pose: 'running', mood: 'curious', scale: 1.0, facing: 'right' },
            { characterType: char2.type, characterName: char2.name, x: 470, y: 750, pose: 'walking', mood: 'happy', scale: 0.88, facing: 'right' }
          ],
          props: [],
          narration: narrations[3],
          durationTarget: sceneDur
        },
        // Scene 5: Discovery, Feast & Celebration
        {
          sceneNumber: 5,
          setting: 'berry_grove',
          cameraDirection: 'zoom_in',
          characterActions: [
            { characterType: char1.type, characterName: char1.name, x: 250, y: 740, pose: 'celebrating', mood: 'celebrating', scale: 1.0, facing: 'right', heldProp: 'berries' },
            { characterType: char2.type, characterName: char2.name, x: 480, y: 750, pose: 'celebrating', mood: 'celebrating', scale: 0.88, facing: 'left', heldProp: 'basket' }
          ],
          props: [{ name: 'fruit_basket', x: 360, y: 770, scale: 1.0 }],
          narration: narrations[4],
          durationTarget: sceneDur
        }
      ]
    };
  }

  /**
   * Validate story structure before passing to rendering pipeline
   */
  static validateStory(story) {
    if (!story || typeof story !== 'object') throw new Error('Invalid story object');
    if (!story.title || typeof story.title !== 'string') throw new Error('Story title missing');
    if (!Array.isArray(story.characters) || story.characters.length === 0) throw new Error('Story characters missing');
    if (!Array.isArray(story.scenes) || story.scenes.length < 3) throw new Error('Story must have at least 3 scenes');

    for (let i = 0; i < story.scenes.length; i++) {
      const s = story.scenes[i];
      if (!s.narration || s.narration.trim().length === 0) {
        throw new Error(`Scene ${i + 1} has empty narration`);
      }
      if (!Array.isArray(s.characterActions) || s.characterActions.length === 0) {
        // Auto-fix if missing
        s.characterActions = [
          { characterType: story.characters[0].type || 'monkey', pose: 'walking', mood: 'happy', x: 360, y: 740, scale: 1.0, facing: 'right' }
        ];
      }
    }
    return true;
  }
}

module.exports = StoryEngine;
