/**
 * FFMPEG UTILITIES (Shared helper to prevent circular dependencies)
 */

const fs = require('fs');
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');

class FfmpegUtils {
  static getFfmpegPath() {
    if (ffmpegInstaller && ffmpegInstaller.path && fs.existsSync(ffmpegInstaller.path)) {
      return ffmpegInstaller.path;
    }
    return 'ffmpeg';
  }
}

module.exports = FfmpegUtils;
