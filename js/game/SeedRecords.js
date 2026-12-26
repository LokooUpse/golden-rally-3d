/**
 * GOLDEN HARVEST RALLY 3D — SeedRecords.js
 * Persists best stage/lap times and sector split times per (seed, mode)
 * in localStorage (`golden_rally_records_v1`) with a 60-seed LRU cap.
 */

const STORAGE_KEY = 'golden_rally_records_v1';
const MAX_ENTRIES = 60;

export class SeedRecords {
  /**
   * @param {object} [opts]
   * @param {string} [opts.storageKey='golden_rally_records_v1']
   * @param {number} [opts.maxEntries=60]
   */
  constructor(opts = {}) {
    this.storageKey = opts.storageKey || STORAGE_KEY;
    this.maxEntries = Math.max(1, Number(opts.maxEntries) || MAX_ENTRIES);
    /** @type {Record<string, { seed: string, mode: string, bestTime: number, sectorTimes: number[], attempts: number, updatedAt: number, lastAccessed: number }>} */
    this._store = {};
    this._load();
  }

  _makeKey(seed, mode, carClass = null) {
    const normSeed = String(seed || 'HARVEST-84').trim().toUpperCase();
    const normMode = mode === 'stage' ? 'stage' : 'circuit';
    const normClass = (carClass === 'rwd' || carClass === '4wd') ? carClass : (carClass === 'stratos' ? '4wd' : '');
    const legacyKey = `${normSeed}::${normMode}`;
    const key = normClass ? `${legacyKey}::${normClass}` : legacyKey;
    return { key, legacyKey, normSeed, normMode, normClass };
  }

  _load() {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        this._store = parsed;
      }
    } catch (_) {
      this._store = {};
    }
  }

  _save() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(this.storageKey, JSON.stringify(this._store));
    } catch (_) {
      // Ignore quota / privacy-mode storage errors
    }
  }

  _evictLRU() {
    const keys = Object.keys(this._store);
    if (keys.length <= this.maxEntries) return;
    keys.sort((a, b) => (this._store[a]?.lastAccessed || 0) - (this._store[b]?.lastAccessed || 0));
    const removeCount = keys.length - this.maxEntries;
    for (let i = 0; i < removeCount; i++) {
      delete this._store[keys[i]];
    }
  }

  /**
   * Returns a copy of the saved record for `(seed, mode)`, or `null` if none exists.
   * @param {string} seed
   * @param {'circuit'|'stage'} mode
   */
  getRecord(seed, mode, carClass = '4wd') {
    const { key, legacyKey, normClass } = this._makeKey(seed, mode, carClass);
    const rec = this._store[key] || (normClass === '4wd' ? this._store[legacyKey] : null);
    if (!rec || !Number.isFinite(rec.bestTime) || rec.bestTime <= 0) return null;
    rec.lastAccessed = Date.now();
    return {
      seed: rec.seed,
      mode: rec.mode,
      carClass: rec.carClass || normClass || '4wd',
      bestTime: rec.bestTime,
      sectorTimes: Array.isArray(rec.sectorTimes) ? rec.sectorTimes.slice() : [],
      attempts: rec.attempts || 1,
      updatedAt: rec.updatedAt || rec.lastAccessed,
    };
  }

  /**
   * Compare a live sector split time against the saved best for `(seed, mode)`.
   * @param {string} seed
   * @param {'circuit'|'stage'} mode
   * @param {number} sectorIdx Zero-based sector index.
   * @param {number} elapsedSec Elapsed time in seconds at this sector.
   * @returns {{ deltaSec: number|null, hasBest: boolean }}
   */
  recordSector(seed, mode, sectorIdx, elapsedSec, carClass = '4wd') {
    const { key, legacyKey, normClass } = this._makeKey(seed, mode, carClass);
    const rec = this._store[key] || (normClass === '4wd' ? this._store[legacyKey] : null);
    const t = Number(elapsedSec);
    if (!rec || !Array.isArray(rec.sectorTimes) || !Number.isFinite(t)) {
      return { deltaSec: null, hasBest: false };
    }
    const idx = Math.max(0, Math.floor(Number(sectorIdx) || 0));
    const prev = rec.sectorTimes[idx];
    if (!Number.isFinite(prev) || prev <= 0) {
      return { deltaSec: null, hasBest: false };
    }
    rec.lastAccessed = Date.now();
    return {
      deltaSec: t - prev,
      hasBest: true,
    };
  }

  /**
   * Submit a completed stage/lap time and update the stored personal best if faster.
   * @param {string} seed
   * @param {'circuit'|'stage'} mode
   * @param {number} totalSec Total stage/lap time in seconds.
   * @param {number[]} [sectorTimes=[]] Optional array of cumulative sector split times.
   * @returns {{ isNewRecord: boolean, prevBest: number|null, bestTime: number, deltaSec: number|null }}
   */
  submitFinish(seed, mode, totalSec, sectorTimes = [], carClass = '4wd') {
    const t = Number(totalSec);
    if (!Number.isFinite(t) || t <= 0) {
      return { isNewRecord: false, prevBest: null, bestTime: 0, deltaSec: null };
    }

    const { key, legacyKey, normSeed, normMode, normClass } = this._makeKey(seed, mode, carClass);
    const now = Date.now();
    const existing = this._store[key] || (normClass === '4wd' ? this._store[legacyKey] : null);
    const prevBest = existing && Number.isFinite(existing.bestTime) && existing.bestTime > 0 ? existing.bestTime : null;
    const isNewRecord = prevBest === null || t < prevBest;
    const deltaSec = prevBest === null ? null : (t - prevBest);

    const cleanSectors = Array.isArray(sectorTimes)
      ? sectorTimes.map((v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0))
      : [];

    if (isNewRecord) {
      this._store[key] = {
        seed: normSeed,
        mode: normMode,
        carClass: normClass || '4wd',
        bestTime: t,
        sectorTimes: cleanSectors,
        attempts: (existing?.attempts || 0) + 1,
        updatedAt: now,
        lastAccessed: now,
      };
    } else {
      if (!this._store[key] && existing) {
        this._store[key] = { ...existing, carClass: normClass || '4wd' };
      }
      this._store[key].attempts = (this._store[key].attempts || 0) + 1;
      this._store[key].lastAccessed = now;
    }
    if (normClass === '4wd' && key !== legacyKey && this._store[legacyKey]) {
      delete this._store[legacyKey];
    }

    this._evictLRU();
    this._save();

    return {
      isNewRecord,
      prevBest,
      bestTime: isNewRecord ? t : prevBest,
      deltaSec,
    };
  }

  /**
   * Format a delta in seconds as a signed string (e.g. `"-0.42s"`, `"+1.15s"`).
   * @param {number|null|undefined} deltaSec
   * @returns {string}
   */
  formatDelta(deltaSec) {
    if (deltaSec === null || deltaSec === undefined || !Number.isFinite(Number(deltaSec))) {
      return '';
    }
    const raw = Number(deltaSec);
    const v = Math.abs(raw) < 0.005 ? 0 : raw;
    const sign = v >= 0 ? '+' : '';
    return `${sign}${v.toFixed(2)}с`;
  }
}
