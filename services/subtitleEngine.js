/**
 * PROFESSIONAL SUBTITLE ENGINE FOR YOUTUBE SHORTS
 * Generates ASS (Advanced SubStation Alpha) subtitles with:
 * - Max 2 lines per subtitle chunk
 * - 9:16 Shorts-safe bottom positioning (MarginV=185: above Shorts UI and below character action)
 * - Crisp white text with dark translucent backing pill and subtle shadow
 * - Golden yellow keyword highlights on key emotional and action terms
 * - Restrained story label and optional opening title card
 */

const fs = require('fs');
const path = require('path');

class SubtitleEngine {
  /**
   * Split long text into clean 1-2 line chunks suitable for vertical video
   */
  static splitIntoShortsLines(text, maxCharsPerLine = 30) {
    const cleanText = String(text || '').replace(/[\\{}]/g, '');
    const words = cleanText.trim().split(/\s+/);
    const lines = [];
    let currentLine = '';

    for (const w of words) {
      if ((currentLine + ' ' + w).trim().length <= maxCharsPerLine) {
        currentLine = (currentLine + ' ' + w).trim();
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = w;
      }
    }
    if (currentLine) lines.push(currentLine);

    // Group lines into maximum 2 lines per subtitle screen
    const screens = [];
    for (let i = 0; i < lines.length; i += 2) {
      screens.push(lines.slice(i, i + 2).join('\\N'));
    }

    return screens.length > 0 ? screens : [cleanText];
  }

  /**
   * Format seconds to ASS timestamp: h:mm:ss.cs (centiseconds)
   */
  static formatAssTime(seconds) {
    const pad = (n, width = 2) => ('00' + n).slice(-width);
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const cs = Math.floor((seconds % 1) * 100);
    return `${hrs}:${pad(mins)}:${pad(secs)}.${pad(cs)}`;
  }

  /**
   * Highlight key emotional and action words in golden yellow (&H00D7FF&)
   */
  static highlightKeywords(text) {
    const highlightWords = [
      'monkey', 'rabbit', 'clever', 'hungry', 'food', 'together', 'discovered',
      'happy', 'smile', 'smiled', 'friends', 'friendship', 'basket', 'fruit',
      'golden', 'berries', 'jungle', 'forest', 'share', 'shared', 'help', 'helped',
      'મંદ', 'દોસ્ત', 'ફળ', 'ભૂખ્યો', 'સસલો', 'વાંદરો', 'દોસ્તી',
      'दोस्त', 'दोस्ती', 'बंदर', 'खरगोश', 'फल', 'भूखा', 'मदद'
    ];

    let highlighted = text;
    for (const hw of highlightWords) {
      const reg = new RegExp(`\\b(${hw})\\b`, 'gi');
      highlighted = highlighted.replace(reg, '{\\c&H00E5FF&}$1{\\c&H00FFFFFF&}');
    }
    return highlighted;
  }

  /**
   * Generate an ASS subtitle file for the entire story
   */
  static generateAssSubtitles({
    scenes,
    audioResult,
    outputPath,
    title = '',
    transitionDuration = 0,
    fontSize = 20,
    enableKeywords = true
  }) {
    let currentTime = 0;
    const dialogueEvents = [];
    const escapeAss = (text) => String(text || '').replace(/\\/g, '\\\\').replace(/[{}]/g, '');

    // Opening Title Card (0s to 2.5s)
    if (title) {
      dialogueEvents.push(
        `Dialogue: 2,0:00:00.00,0:00:02.50,TitleCard,,0,0,0,,${escapeAss(title)}`
      );
    }

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const duration = scene.duration || 5.0;
      const chunks = this.splitIntoShortsLines(scene.narration);
      const chunkDuration = duration / chunks.length;
      const labelEnd = Math.min(duration, 2.5);
      const label = `${escapeAss(title || 'Story')}  ·  Scene ${i + 1}`;

      // Scene Badge at Top-Center
      dialogueEvents.push(
        `Dialogue: 1,${this.formatAssTime(currentTime)},${this.formatAssTime(currentTime + labelEnd)},StoryLabel,,0,0,0,,${label}`
      );

      for (let c = 0; c < chunks.length; c++) {
        const startSec = currentTime + (c * chunkDuration);
        const endSec = startSec + chunkDuration;

        const startStr = this.formatAssTime(startSec);
        const endStr = this.formatAssTime(endSec);
        let styledText = chunks[c];
        if (enableKeywords) {
          styledText = this.highlightKeywords(styledText);
        }

        dialogueEvents.push(
          `Dialogue: 0,${startStr},${endStr},ShortsDefault,,0,0,0,,${styledText}`
        );
      }

      currentTime += duration - (i < scenes.length - 1 ? transitionDuration : 0);
    }

    // Complete ASS File with YouTube Shorts Safe Zone styling
    // MarginV=185 ensures text is placed above YouTube Shorts bottom overlay (title/music bar)
    // and below the character interaction zone (center frame).
    const assContent = `[Script Info]
Title: ToonShorts Studio Professional Captions
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
PlayResX: 720
PlayResY: 1280

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: ShortsDefault,Arial,${fontSize},&H00FFFFFF,&H00FFFFFF,&H90000000,&H80000000,-1,0,0,0,100,100,0,0,3,6,0,2,64,64,185,1
Style: StoryLabel,Arial,18,&H00FFFFFF,&H00FFFFFF,&H80000000,&H80000000,-1,0,0,0,100,100,0,0,3,7,0,8,48,48,50,1
Style: TitleCard,Arial,24,&H00FFFFFF,&H00FFFFFF,&H80000000,&H80000000,-1,0,0,0,100,100,0,0,3,8,0,8,48,48,85,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${dialogueEvents.join('\n')}
`;

    fs.writeFileSync(outputPath, assContent, 'utf8');
    console.log(`[SubtitleEngine] Generated professional ASS subtitles: ${path.basename(outputPath)} (${dialogueEvents.length} cues)`);
    return outputPath;
  }
}

module.exports = SubtitleEngine;
