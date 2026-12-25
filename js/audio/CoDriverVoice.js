/**
 * GOLDEN HARVEST RALLY 3D — CoDriverVoice.js
 * Zero-dependency Web Speech API Russian rally co-driver pacenote announcer.
 *
 * Consumes pacenote objects from TrackBuilder.getUpcomingPacenote() / raceScene.getPacenote():
 *   { grade: 1..6, isHairpin: bool, isCrest: bool, isFinish?: bool, dir: -1|0|1, distM: number }
 *
 * Features:
 *   - Selects a Russian (ru-RU / ru*) voice automatically (handles async voiceschanged)
 *   - Brisk rally cadence (rate: 1.18, pitch: 0.96)
 *   - Smart anti-spam & anti-lag: deduplicates by corner signature + distance bucket,
 *     cancels stale queued speech when a closer or urgent call arrives
 *   - Gracefully no-ops in headless/unsupported environments or when disabled/paused
 */

const GRADE_WORDS = {
  1: 'Один',
  2: 'Два',
  3: 'Три',
  4: 'Четыре',
  5: 'Пять',
  6: 'Шесть',
};

const MIN_SPEECH_INTERVAL_MS = 1150;
const URGENT_DIST_M = 50;

export class CoDriverVoice {
  constructor(options = {}) {
    this.enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
    this.paused = false;
    this.rate = options.rate ?? 1.18;
    this.pitch = options.pitch ?? 0.96;
    this.volume = options.volume ?? 0.95;

    this._synth = (typeof window !== 'undefined' && 'speechSynthesis' in window)
      ? window.speechSynthesis
      : null;
    this._voice = null;
    this._voicesBound = false;

    this._lastSig = '';
    this._lastBucket = -1;
    this._lastDistM = Infinity;
    this._lastSpokenAt = 0;
    this._lastUrgency = 0;
    this._finishAnnounced = false;

    this._bindVoices();
  }

  _bindVoices() {
    if (!this._synth) return;
    this._pickRussianVoice();
    if (!this._voicesBound && typeof this._synth.addEventListener === 'function') {
      this._voicesBound = true;
      this._synth.addEventListener('voiceschanged', () => this._pickRussianVoice());
    } else if (!this._voicesBound && 'onvoiceschanged' in this._synth) {
      this._voicesBound = true;
      this._synth.onvoiceschanged = () => this._pickRussianVoice();
    }
  }

  _pickRussianVoice() {
    if (!this._synth || typeof this._synth.getVoices !== 'function') return;
    const voices = this._synth.getVoices() || [];
    if (!voices.length) return;
    // Prefer exact ru-RU, then any ru-* locale
    this._voice =
      voices.find((v) => v.lang && v.lang.toLowerCase() === 'ru-ru') ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ru')) ||
      null;
  }

  _cancelSpeech() {
    if (!this._synth) return;
    try {
      if (typeof this._synth.cancel === 'function') {
        this._synth.cancel();
      }
    } catch (_) {
      // Ignore browser speech synthesis quirks
    }
  }

  setEnabled(bool) {
    this.enabled = Boolean(bool);
    if (!this.enabled) {
      this._cancelSpeech();
    }
    return this.enabled;
  }

  setPaused(bool) {
    this.paused = Boolean(bool);
    if (this.paused) {
      this._cancelSpeech();
    }
    return this.paused;
  }

  reset() {
    this._lastSig = '';
    this._lastBucket = -1;
    this._lastDistM = Infinity;
    this._lastSpokenAt = 0;
    this._lastUrgency = 0;
    this._finishAnnounced = false;
    this._cancelSpeech();
  }

  _distanceBucket(distM) {
    if (distM <= 45) return 0;   // Immediate / urgent entry call
    if (distM <= 95) return 1;   // Short approach
    if (distM <= 155) return 2;  // Standard early call
    return 3;                    // Far warning
  }

  _cornerSignature(pacenote) {
    if (pacenote.isFinish) return 'FINISH';
    if (pacenote.isHairpin) {
      return `HP:${pacenote.dir < 0 ? 'L' : 'R'}:${pacenote.isCrest ? 'C' : ''}`;
    }
    if (pacenote.dir !== 0) {
      return `G${pacenote.grade}:${pacenote.dir < 0 ? 'L' : 'R'}:${pacenote.isCrest ? 'C' : ''}`;
    }
    if (pacenote.isCrest) return 'CREST:S';
    return '';
  }

  _urgencyScore(pacenote) {
    if (pacenote.isFinish) return 4;
    if (pacenote.isHairpin) return 3;
    if (pacenote.grade <= 2) return 2.5;
    if (pacenote.grade <= 4) return 1.5;
    if (pacenote.isCrest) return 1.2;
    return 1.0;
  }

  _formatPhrase(pacenote) {
    if (pacenote.isFinish) {
      return 'Финиш!';
    }
    const dirWord = pacenote.dir < 0 ? 'лево' : 'право';
    if (pacenote.isHairpin && pacenote.dir !== 0) {
      return pacenote.isCrest
        ? `Шпилька ${dirWord}, трамплин!`
        : `Шпилька ${dirWord}!`;
    }
    if (pacenote.dir !== 0) {
      const gradeWord = GRADE_WORDS[pacenote.grade] || GRADE_WORDS[6];
      return pacenote.isCrest
        ? `${gradeWord} ${dirWord}, трамплин!`
        : `${gradeWord} ${dirWord}!`;
    }
    if (pacenote.isCrest) {
      return 'Трамплин, прямо!';
    }
    return '';
  }

  _speak(text, interrupt = false) {
    if (!this._synth || typeof SpeechSynthesisUtterance === 'undefined') return;
    if (!this._voice) this._pickRussianVoice();

    try {
      if (interrupt) {
        this._cancelSpeech();
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = this._voice ? this._voice.lang : 'ru-RU';
      if (this._voice) utter.voice = this._voice;
      utter.rate = this.rate;
      utter.pitch = this.pitch;
      utter.volume = this.volume;
      this._synth.speak(utter);
    } catch (_) {
      // Ignore if browser blocks synthesis before user gesture
    }
  }

  /**
   * Call once per animation frame with the latest pacenote and vehicle speed.
   * @param {object|null} pacenote - { grade, isHairpin, isCrest, isFinish, dir, distM }
   * @param {number} speedKmh - Current speed in km/h
   */
  update(pacenote, speedKmh = 0) {
    if (!this.enabled || this.paused || !this._synth || !pacenote) return;

    const sig = this._cornerSignature(pacenote);
    if (!sig) return;

    const isFinish = Boolean(pacenote.isFinish);
    if (isFinish && this._finishAnnounced) return;

    // Avoid chattering when parked on the start line or crawling slowly
    if (!isFinish && speedKmh < 12) return;

    const distM = Math.max(0, Number(pacenote.distM) || 0);
    const bucket = this._distanceBucket(distM);
    const now = (typeof performance !== 'undefined' && performance.now)
      ? performance.now()
      : Date.now();
    const urgency = this._urgencyScore(pacenote);

    const sameCorner = sig === this._lastSig;
    const isCloserEntry = sameCorner && bucket < this._lastBucket && bucket === 0 && distM <= URGENT_DIST_M;
    const isNewCorner = !sameCorner;

    // Deduplicate same corner + same distance bucket (and skip routine repeats unless urgent close entry)
    if (!isFinish && sameCorner && !isCloserEntry) return;

    // Anti-spam throttle unless a more urgent or closer imminent call overrides
    const elapsedMs = now - this._lastSpokenAt;
    const isUrgentOverride = isFinish || (distM <= URGENT_DIST_M && urgency >= 2.0) || (urgency > this._lastUrgency + 0.8 && distM <= 110);
    if (!isUrgentOverride && elapsedMs < MIN_SPEECH_INTERVAL_MS) return;

    const phrase = this._formatPhrase(pacenote);
    if (!phrase) return;

    const shouldInterrupt = Boolean(
      this._synth.speaking || this._synth.pending
    ) && (isFinish || isCloserEntry || (isNewCorner && (urgency >= this._lastUrgency || distM < this._lastDistM - 20)));

    // Keep queue clean: if still speaking an older call and not urgent, wait instead of lagging behind
    if ((this._synth.speaking || this._synth.pending) && !shouldInterrupt) return;

    this._lastSig = sig;
    this._lastBucket = bucket;
    this._lastDistM = distM;
    this._lastSpokenAt = now;
    this._lastUrgency = urgency;
    if (isFinish) this._finishAnnounced = true;

    this._speak(phrase, shouldInterrupt);
  }
}
