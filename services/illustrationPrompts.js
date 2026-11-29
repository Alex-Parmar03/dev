const CharacterEngine = require('./characterEngine');

const STYLE_PRESETS = {
  cinematic_storybook: 'cinematic storybook illustration, richly detailed hand-painted 2D storybook art, layered painterly backgrounds, expressive natural characters, warm cinematic light, atmospheric depth, nuanced colors and soft shadows',
  indian_village: 'detailed hand-painted Indian village story illustration, warm natural light, lived-in rural architecture, expressive characters, painterly textures and cinematic composition',
  fantasy_adventure: 'detailed hand-painted fantasy adventure illustration, imaginative landscapes, atmospheric light, expressive characters and cinematic composition',
  emotional_storybook: 'emotional children’s storybook illustration, expressive faces and gestures, painterly textures, gentle cinematic lighting and carefully composed environments',
  cute_animal: 'detailed cute animal storybook illustration, expressive believable animal characters, painterly natural environments, warm cinematic light and soft shadows',
  magical_forest: 'magical forest storybook illustration, layered foliage, atmospheric rays of light, painterly details, rich colors and cinematic depth',
};

const SETTING_DESCRIPTIONS = {
  jungle_wide: 'a deep, lush jungle with dense tropical vegetation and towering trees',
  forest_clearing: 'a quiet forest clearing beneath a broad old tree',
  river_bank: 'a leafy riverbank beside a gently winding, clear stream',
  berry_grove: 'a sunlit grove with fruit-laden trees and colorful ripe berries',
  sunset_hilltop: 'a peaceful hilltop in warm late-afternoon light',
};

class IllustrationPrompts {
  static characterDescription(character) {
    const def = CharacterEngine.getCharacterDef(character.type, character.name);
    const species = {
      monkey: 'small, agile monkey with warm chocolate-brown fur and a curled tail',
      rabbit: 'small cream-white rabbit with long pink-lined ears and a fluffy tail',
      fox: 'slim rust-orange fox with pointed ears and a full bushy tail',
      bear: 'round, sturdy deep-brown bear with small round ears',
      boy: 'young boy with warm brown skin and short dark hair',
      girl: 'young girl with warm brown skin and dark hair',
    }[character.type] || character.type;
    const clothing = character.type === 'rabbit'
      ? 'wearing the same blue scarf'
      : character.type === 'monkey'
        ? 'wearing the same simple red vest'
        : `wearing the same ${def.clothingColor} clothing`;
    return `${character.name}, ${species}, ${clothing}; keep the same face, body proportions, fur/skin colors and outfit in every scene`;
  }

  static buildCharacterBible(characters = []) {
    return characters.map((character) => ({
      id: character.id,
      name: character.name,
      type: character.type,
      description: this.characterDescription(character),
    }));
  }

  static buildScenePrompt({ scene, story, artStyle = 'cinematic_storybook' }) {
    const style = STYLE_PRESETS[artStyle] || STYLE_PRESETS.cinematic_storybook;
    const cast = this.buildCharacterBible(story.characters);
    const actionPrompts = (scene.characterActions || []).map((action) => {
      const character = cast.find((item) => item.type === action.characterType || item.name === action.characterName);
      const name = character ? character.description : action.characterType || 'character';
      return `${name}, ${action.pose || 'standing'} pose, ${action.mood || 'calm'} expression, positioned ${action.facing || 'toward the viewer'}`;
    });
    const setting = SETTING_DESCRIPTIONS[scene.setting] || scene.setting || 'a richly detailed story setting';
    const camera = {
      pan_left: 'wide cinematic composition, visual emphasis on the left side',
      pan_right: 'wide cinematic composition, visual emphasis on the right side',
      zoom_in: 'intimate medium shot with expressive faces and environmental context',
      zoom_out: 'wide establishing shot with layered foreground, midground and distant background',
    }[scene.cameraDirection] || 'cinematic medium-wide composition';
    const action = scene.visualDescription || scene.description || scene.narration;
    const props = (scene.props || []).map((prop) => prop.name.replace(/_/g, ' ')).join(', ');
    const prompt = [
      style,
      `Original illustration for scene ${scene.sceneNumber || ''} of "${story.title}".`,
      `Story moment: ${action}`,
      `Environment: ${setting}.`,
      actionPrompts.join('. '),
      props ? `Include these story props: ${props}.` : '',
      camera,
      'Vertical 9:16 frame, cohesive hand-painted illustration, clear readable silhouettes, consistent character designs, no lettering, no captions, no watermark.',
    ].filter(Boolean).join(' ');
    return {
      prompt,
      negativePrompt: 'text, subtitles, logo, watermark, duplicate character, extra limbs, malformed hands, inconsistent clothing, cropped face, flat vector art, low detail, photorealism',
      characters: cast,
      compositionKey: `${scene.setting || 'scene'}:${scene.cameraDirection || 'medium'}:${(scene.characterActions || []).map((item) => `${item.characterType}-${item.pose}-${item.x || 'center'}`).join('|')}`,
    };
  }
}

IllustrationPrompts.STYLE_PRESETS = STYLE_PRESETS;

module.exports = IllustrationPrompts;
