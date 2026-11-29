/**
 * OLLAMA SERVICE (Story & Scene Prompt Generator)
 * Connects to local Ollama instance running llama3.2:1b.
 * Includes native multi-language story templates (EN, HI, GU) as fallback.
 */

const http = require('http');
const config = require('../config/app-config.json');
const MemoryGuard = require('./memoryGuard');

class OllamaService {
  /**
   * Check if Ollama service is reachable
   */
  static async checkStatus() {
    return new Promise((resolve) => {
      try {
        const u = new URL(config.ollama.host + '/api/tags');
        const req = http.get(
          {
            hostname: u.hostname,
            port: u.port,
            path: u.pathname,
            timeout: 2500,
          },
          (res) => {
            let data = '';
            res.on('data', (c) => (data += c));
            res.on('end', () => {
              if (res.statusCode === 200) {
                try {
                  const json = JSON.parse(data);
                  const hasModel = json.models && json.models.some((m) => m.name.includes('llama3.2:1b') || m.name.includes('llama3.2'));
                  resolve({
                    online: true,
                    hasModel: !!hasModel,
                    models: (json.models || []).map((m) => m.name),
                  });
                } catch (e) {
                  resolve({ online: true, hasModel: false, models: [] });
                }
              } else {
                resolve({ online: false, error: `HTTP ${res.statusCode}` });
              }
            });
          }
        );
        req.on('timeout', () => {
          req.destroy();
          resolve({ online: false, error: 'Connection timed out' });
        });
        req.on('error', (err) => resolve({ online: false, error: err.message }));
      } catch (err) {
        resolve({ online: false, error: err.message });
      }
    });
  }

  /**
   * Generate a 4-to-6 scene cartoon story from topic in EN, HI, or GU
   */
  static async generateStory({ topic, language = 'en', mood = 'funny', durationSec = 30 }) {
    MemoryGuard.assertSafeHeadroom('Ollama Story Generation');

    const status = await this.checkStatus();
    console.log(`[OllamaService] Ollama status: online=${status.online}, hasModel=${status.hasModel}`);

    if (status.online) {
      try {
        console.log(`[OllamaService] Prompting Ollama (${config.ollama.model}) for topic: "${topic}" in ${language}...`);
        const result = await this.callOllamaApi({ topic, language, mood, durationSec });
        if (result && result.scenes && result.scenes.length >= 3) {
          return result;
        }
      } catch (err) {
        console.warn(`[OllamaService] Ollama generation failed or timed out (${err.message}). Using local story engine.`);
      }
    } else {
      console.log(`[OllamaService] Ollama is not active on ${config.ollama.host}. Using local story engine.`);
    }

    // Fallback: Creative local procedural cartoon story builder
    return this.generateFallbackStory({ topic, language, mood });
  }

  /**
   * Direct HTTP call to Ollama generate endpoint with JSON schema
   */
  static callOllamaApi({ topic, language, mood, durationSec }) {
    return new Promise((resolve, reject) => {
      const langNames = { en: 'English', hi: 'Hindi (हिंदी)', gu: 'Gujarati (ગુજરાતી)' };
      const selectedLang = langNames[language] || 'English';

      const prompt = `You are a professional children's cartoon YouTube Shorts creator.
Create a funny, exciting cartoon short story about: "${topic}".
Language of narration: ${selectedLang}.
Tone: ${mood}.
The story must have 4 to 5 distinct scenes.
Return ONLY valid JSON matching this schema:
{
  "title": "Short Catchy Cartoon Title",
  "language": "${language}",
  "scenes": [
    {
      "sceneNumber": 1,
      "characterMood": "excited",
      "visualDescription": "Bright cartoon scene description for illustration, cute characters, vibrant colorful 2d animation style",
      "narration": "The exact spoken narration in ${selectedLang} (1-2 sentences)"
    }
  ]
}`;

      const postData = JSON.stringify({
        model: config.ollama.model,
        prompt: prompt,
        stream: false,
        format: 'json',
        options: {
          temperature: 0.7,
          num_predict: 500,
        },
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
          timeout: config.ollama.timeoutMs || 45000,
        },
        (res) => {
          let body = '';
          res.on('data', (c) => (body += c));
          res.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              const storyJson = JSON.parse(parsed.response);
              resolve(storyJson);
            } catch (err) {
              reject(new Error(`Failed to parse Ollama JSON response: ${err.message}`));
            }
          });
        }
      );

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Ollama request timed out'));
      });
      req.on('error', reject);
      req.write(postData);
      req.end();
    });
  }

  /**
   * High quality local procedural story generator for EN, HI, and GU
   */
  static generateFallbackStory({ topic, language = 'en', mood = 'funny' }) {
    const cleanTopic = topic || 'The Magical Cartoon Adventure';

    if (language === 'gu') {
      return {
        title: `${cleanTopic} - રમુજી કાર્ટૂન વાર્તા`,
        language: 'gu',
        scenes: [
          {
            sceneNumber: 1,
            characterMood: 'curious',
            visualDescription: `Sunny cartoon village morning. Little Chintu the energetic cartoon hero discovers something unusual about ${cleanTopic}.`,
            narration: `એક સુંદર સવારે ચિન્ટુ પોતાના મનપસંદ બગીચામાં રમી રહ્યો હતો, ત્યારે તેને અચાનક એક ચમત્કારી ચીજ દેખાઈ!`
          },
          {
            sceneNumber: 2,
            characterMood: 'shocked',
            visualDescription: `Vibrant meadow with whimsical trees. The magical banana starts glowing and bouncing in the air.`,
            narration: `જેવો ચિન્ટુએ તેને હાથ લગાડ્યો, તે હવામાં કૂદવા લાગી અને ચારે બાજુ ચમકારો થવા લાગ્યો!`
          },
          {
            sceneNumber: 3,
            characterMood: 'running',
            visualDescription: `Cartoon forest trail. Chintu running enthusiastically with hilarious cartoon speed lines chasing the bouncing object.`,
            narration: `ચિન્ટુ પણ તેની પાછળ દોડ્યો! પણ અરે, તે તો ઝાડ પર ચડીને હસવા લાગી!`
          },
          {
            sceneNumber: 4,
            characterMood: 'celebrating',
            visualDescription: `Joyful sunny hilltop. Chintu and his animal friends laughing and celebrating together.`,
            narration: `છેવટે બધા મિત્રો ભેગા થઈને ખૂબ હસ્યા. સાચે જ, દોસ્તીમાં જ ખરી ખુશી છે!`
          }
        ]
      };
    }

    if (language === 'hi') {
      return {
        title: `${cleanTopic} - मजेदार कार्टून कहानी`,
        language: 'hi',
        scenes: [
          {
            sceneNumber: 1,
            characterMood: 'curious',
            visualDescription: `Sunny animated cartoon park. Little Motu notices a sparkling magical item relating to ${cleanTopic}.`,
            narration: `एक सुंदर सुबह मोटू अपने प्यारे बगीचे में टहल रहा था, तभी उसकी नजर एक जादुई चीज पर पड़ी!`
          },
          {
            sceneNumber: 2,
            characterMood: 'surprised',
            visualDescription: `Colorful cartoon meadow. The item begins to dance and glow with magical stars.`,
            narration: `जैसे ही मोटू ने उसे छुआ, वह खुशी से नाचने लगी और आसमान में सितारे चमकने लगे!`
          },
          {
            sceneNumber: 3,
            characterMood: 'running',
            visualDescription: `Funny animated chase through the cartoon forest with motion dust clouds.`,
            narration: `मोटू भी उसके पीछे दौड़ा, पर वह तो हवा में छलांग लगाकर आगे निकल गई!`
          },
          {
            sceneNumber: 4,
            characterMood: 'celebrating',
            visualDescription: `Bright happy ending. Cartoon friends enjoying together with confetti and big smiles.`,
            narration: `आखिरकार सब मिलकर खूब हंसे। सच्ची खुशी तो दोस्तों के साथ बांटने में ही है!`
          }
        ]
      };
    }

    // Default: English
    return {
      title: `${cleanTopic} - Cartoon Fun!`,
      language: 'en',
      scenes: [
        {
          sceneNumber: 1,
          characterMood: 'curious',
          visualDescription: `Bright sunny cartoon meadow. Little Monty the cheeky monkey is wandering around looking for ${cleanTopic}.`,
          narration: `One bright and sunny morning, Monty the curious monkey spotted something extraordinary right under the golden tree!`
        },
        {
          sceneNumber: 2,
          characterMood: 'shocked',
          visualDescription: `Whimsical animated cartoon jungle. The magical object sparkles with rainbow glitter and begins to levitate.`,
          narration: `When he touched it, the object burst into a rainbow of glowing sparkles and began to float in mid-air!`
        },
        {
          sceneNumber: 3,
          characterMood: 'running',
          visualDescription: `Hilarious cartoon chase through the jungle with comedy speed dust and wide eyes.`,
          narration: `Monty zoomed after it as fast as his little feet could carry him, dodging bouncy mushrooms and giggling parrots!`
        },
        {
          sceneNumber: 4,
          characterMood: 'celebrating',
          visualDescription: `Joyful party at sunset on a cartoon hilltop. Monty and all his friendly cartoon pals sharing fruit and dancing.`,
          narration: `In the end, everyone shared the magical treat together. Because the best adventures are always with friends!`
        }
      ]
    };
  }
}

module.exports = OllamaService;
