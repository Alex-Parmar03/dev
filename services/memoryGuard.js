/**
 * MEMORY GUARD SERVICE
 * Inspects system RAM before and during heavy tasks to prevent system freezes
 * on machines with 8GB RAM and integrated graphics.
 */

const os = require('os');
const config = require('../config/app-config.json');

class MemoryGuard {
  static getStats() {
    const totalBytes = os.totalmem();
    const freeBytes = os.freemem();
    const usedBytes = totalBytes - freeBytes;

    const totalMB = Math.round(totalBytes / 1024 / 1024);
    const freeMB = Math.round(freeBytes / 1024 / 1024);
    const usedMB = Math.round(usedBytes / 1024 / 1024);

    const totalGB = (totalBytes / 1024 / 1024 / 1024).toFixed(2);
    const freeGB = (freeBytes / 1024 / 1024 / 1024).toFixed(2);
    const usedPercent = Math.round((usedBytes / totalBytes) * 100);

    return {
      totalBytes,
      freeBytes,
      totalMB,
      freeMB,
      usedMB,
      totalGB,
      freeGB,
      usedPercent,
      isLow: freeMB < (config.hardware.minFreeMemoryMB || 150)
    };
  }

  static assertSafeHeadroom(taskName = 'Job') {
    const stats = this.getStats();
    console.log(`[MemoryGuard] Checking RAM before ${taskName}: Free ${stats.freeMB} MB (${stats.freeGB} GB) / Total ${stats.totalGB} GB (${stats.usedPercent}% used)`);

    if (global.gc) {
      try {
        global.gc();
      } catch (e) {}
    }

    if (stats.freeMB < (config.hardware.minFreeMemoryMB || 100)) {
      console.warn(`[MemoryGuard] Warning: Low free RAM (${stats.freeMB}MB). Running in strict lean mode.`);
    }

    return stats;
  }
}

module.exports = MemoryGuard;
