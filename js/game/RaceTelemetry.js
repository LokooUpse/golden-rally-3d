/**
 * GOLDEN HARVEST RALLY 3D — RaceTelemetry.js
 * Zero-dependency ES module providing:
 *   1. RaceTelemetry — live run stats, medal grading, and compact post-race HTML scorecard
 *   2. CameraShake   — trauma-based (0..1) smooth camera shake with 0.38x cockpit dampening
 */

const SECTOR_COUNT = 5;

const MEDAL_META = {
  GOLD: { label: '🥇 ЗОЛОТО', color: '#fde047', bg: 'rgba(250, 204, 21, 0.16)', border: 'rgba(253, 224, 71, 0.72)' },
  SILVER: { label: '🥈 СЕРЕБРО', color: '#e5e7eb', bg: 'rgba(229, 231, 235, 0.14)', border: 'rgba(229, 231, 235, 0.62)' },
  BRONZE: { label: '🥉 БРОНЗА', color: '#fdba74', bg: 'rgba(251, 146, 60, 0.16)', border: 'rgba(253, 186, 116, 0.65)' },
};

function defaultFormatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--:--.--';
  const totalCs = Math.round(sec * 100);
  const m = Math.floor(totalCs / 6000);
  const s = Math.floor((totalCs % 6000) / 100);
  const cs = totalCs % 100;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function defaultFormatDelta(deltaSec) {
  if (!Number.isFinite(deltaSec)) return '';
  const v = Math.abs(deltaSec) < 0.005 ? 0 : deltaSec;
  const sign = v <= 0 ? '' : '+';
  return `${sign}${v.toFixed(2)}с`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class RaceTelemetry {
  constructor() {
    this.maxSpeedKmh = 0;
    this.speedSum = 0;
    this.speedSamples = 0;
    this.totalDriftScore = 0;
    this.airtimeSec = 0;
    this.impactCount = 0;
    this.falseStartPenaltySec = 0;
    this.sectorTimes = new Array(SECTOR_COUNT).fill(null);
    this.sectorDeltas = new Array(SECTOR_COUNT).fill(null);
    this.integrityPct = 100;

    // Internal edge-tracking state (zero allocations during update)
    this._lastDriftScore = 0;
    this._impactCooldown = 0;
  }

  reset() {
    this.maxSpeedKmh = 0;
    this.speedSum = 0;
    this.speedSamples = 0;
    this.totalDriftScore = 0;
    this.airtimeSec = 0;
    this.impactCount = 0;
    this.falseStartPenaltySec = 0;
    for (let i = 0; i < SECTOR_COUNT; i++) {
      this.sectorTimes[i] = null;
      this.sectorDeltas[i] = null;
    }
    this.integrityPct = 100;
    this._lastDriftScore = 0;
    this._impactCooldown = 0;
  }

  update(dt, physics, integrityPct) {
    if (!physics || !(dt > 0)) return;
    const clampedDt = dt > 0.1 ? 0.1 : dt;

    const speedKmh = Math.max(0, Number(physics.speedKmh) || 0);
    if (speedKmh > this.maxSpeedKmh) this.maxSpeedKmh = speedKmh;
    this.speedSum += speedKmh;
    this.speedSamples += 1;

    if (physics.isAirborne) {
      this.airtimeSec += clampedDt;
    }

    // Track positive drift-score increments across separate drift chains
    const curDrift = Math.max(0, Number(physics.driftScoreCurrent) || 0);
    if (physics.isDrifting && curDrift > 0) {
      if (curDrift >= this._lastDriftScore) {
        this.totalDriftScore += curDrift - this._lastDriftScore;
      } else {
        this.totalDriftScore += curDrift;
      }
      this._lastDriftScore = curDrift;
    } else if (this._lastDriftScore !== 0) {
      this._lastDriftScore = 0;
    }

    // Debounced impact counter
    if (this._impactCooldown > 0) {
      this._impactCooldown = Math.max(0, this._impactCooldown - clampedDt);
    }
    if ((Number(physics.impactEvent) || 0) > 0.14 && this._impactCooldown <= 0) {
      this.impactCount += 1;
      this._impactCooldown = 0.35;
    }

    if (Number.isFinite(integrityPct)) {
      this.integrityPct = Math.max(0, Math.min(100, integrityPct));
    }
  }

  recordSector(idx, elapsedSec, deltaSec) {
    if (idx < 0 || idx >= SECTOR_COUNT) return;
    if (Number.isFinite(elapsedSec) && elapsedSec >= 0) {
      this.sectorTimes[idx] = elapsedSec;
    }
    this.sectorDeltas[idx] = Number.isFinite(deltaSec) ? deltaSec : null;
  }

  setFalseStartPenalty(sec) {
    const v = Number(sec);
    this.falseStartPenaltySec = Number.isFinite(v) && v > 0 ? v : 0;
  }

  getSummary(totalTimeSec, trackLenMeters) {
    const rawTime = Math.max(0, Number(totalTimeSec) || 0);
    const penaltySec = Math.max(0, Number(this.falseStartPenaltySec) || 0);
    const effectiveTime = Math.max(0.01, rawTime + penaltySec);
    const avgSpeedKmh = this.speedSamples > 0 ? this.speedSum / this.speedSamples : 0;
    const lenM = Math.max(0, Number(trackLenMeters) || 0);
    const stageAvgKmh = lenM > 0 ? (lenM / effectiveTime) * 3.6 : avgSpeedKmh;

    let medal = 'BRONZE';
    if (stageAvgKmh >= 95 && this.integrityPct >= 50) {
      medal = 'GOLD';
    } else if (stageAvgKmh >= 68) {
      medal = 'SILVER';
    }

    const sectorRows = [];
    for (let i = 0; i < SECTOR_COUNT; i++) {
      sectorRows.push({
        idx: i,
        label: `С${i + 1}`,
        timeSec: this.sectorTimes[i],
        deltaSec: this.sectorDeltas[i],
      });
    }

    return {
      totalTimeSec: rawTime,
      penaltySec,
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      avgSpeedKmh: Math.round(avgSpeedKmh),
      totalDriftScore: Math.round(this.totalDriftScore),
      airtimeSec: Number(this.airtimeSec.toFixed(1)),
      impactCount: this.impactCount,
      integrityPct: Math.round(this.integrityPct),
      medal,
      medalLabel: MEDAL_META[medal].label,
      sectorRows,
    };
  }

  renderScorecardHtml(summary, formatTimeFn, formatDeltaFn) {
    if (!summary) return '';
    const fmtTime = typeof formatTimeFn === 'function' ? formatTimeFn : defaultFormatTime;
    const fmtDelta = typeof formatDeltaFn === 'function' ? formatDeltaFn : defaultFormatDelta;
    const meta = MEDAL_META[summary.medal] || MEDAL_META.BRONZE;

    const integrityCol = summary.integrityPct > 65
      ? '#4ade80'
      : (summary.integrityPct > 32 ? '#facc15' : '#f87171');

    const penaltyHtml = summary.penaltySec > 0
      ? `<div style="display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:999px;background:rgba(220,38,38,0.22);border:1px solid rgba(248,113,113,0.75);color:#fca5a5;font-size:11px;font-weight:900;letter-spacing:0.03em;">⚠ ФАЛЬСТАРТ +${Number(summary.penaltySec).toFixed(1)}с</div>`
      : '';

    const sectors = Array.isArray(summary.sectorRows) ? summary.sectorRows : [];
    const sectorHtml = sectors.map((row) => {
      const hasTime = Number.isFinite(row.timeSec);
      const timeStr = hasTime ? escapeHtml(fmtTime(row.timeSec)) : '—';
      const hasDelta = Number.isFinite(row.deltaSec);
      const deltaCol = hasDelta ? (row.deltaSec <= 0 ? '#4ade80' : '#f87171') : '#a8a29e';
      const deltaStr = hasDelta ? escapeHtml(fmtDelta(row.deltaSec)) : '&nbsp;';
      return `
        <div style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:8px;padding:5px 2px;text-align:center;min-width:0;">
          <div style="font-size:9.5px;font-weight:900;color:#fde047;letter-spacing:0.04em;">${escapeHtml(row.label)}</div>
          <div style="font-size:10px;font-weight:800;color:#f5efe6;font-variant-numeric:tabular-nums;margin-top:1px;white-space:nowrap;">${timeStr}</div>
          <div style="font-size:9px;font-weight:900;color:${deltaCol};font-variant-numeric:tabular-nums;margin-top:1px;white-space:nowrap;">${deltaStr}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="race-scorecard" style="display:flex;flex-direction:column;gap:9px;width:100%;text-align:center;">
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
          <span style="display:inline-flex;align-items:center;padding:4px 12px;border-radius:999px;background:${meta.bg};border:1.5px solid ${meta.border};color:${meta.color};font-size:12.5px;font-weight:900;letter-spacing:0.05em;">${escapeHtml(summary.medalLabel || meta.label)}</span>
          ${penaltyHtml}
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <div style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:7px 8px;">
            <div style="font-size:9.5px;font-weight:800;color:#a8a29e;text-transform:uppercase;letter-spacing:0.04em;">Макс. скорость</div>
            <div style="font-size:16px;font-weight:900;color:#ffffff;font-variant-numeric:tabular-nums;margin-top:1px;">${Math.round(summary.maxSpeedKmh)} <span style="font-size:10.5px;color:#d6d3d1;">км/ч</span></div>
          </div>
          <div style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:7px 8px;">
            <div style="font-size:9.5px;font-weight:800;color:#a8a29e;text-transform:uppercase;letter-spacing:0.04em;">Средняя</div>
            <div style="font-size:16px;font-weight:900;color:#ffffff;font-variant-numeric:tabular-nums;margin-top:1px;">${Math.round(summary.avgSpeedKmh)} <span style="font-size:10.5px;color:#d6d3d1;">км/ч</span></div>
          </div>
          <div style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:7px 8px;">
            <div style="font-size:9.5px;font-weight:800;color:#a8a29e;text-transform:uppercase;letter-spacing:0.04em;">Дрифт</div>
            <div style="font-size:16px;font-weight:900;color:#facc15;font-variant-numeric:tabular-nums;margin-top:1px;">${Math.round(summary.totalDriftScore)}</div>
          </div>
          <div style="background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:7px 8px;">
            <div style="font-size:9.5px;font-weight:800;color:#a8a29e;text-transform:uppercase;letter-spacing:0.04em;">Целостность</div>
            <div style="font-size:16px;font-weight:900;color:${integrityCol};font-variant-numeric:tabular-nums;margin-top:1px;">${Math.round(summary.integrityPct)}%</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;">
          ${sectorHtml}
        </div>
      </div>
    `;
  }
}

export class CameraShake {
  constructor(options = {}) {
    this.trauma = 0;
    this.time = 0;
    this.decayPerSec = Number.isFinite(options.decayPerSec) ? options.decayPerSec : 2.2;
    this.maxPosOffset = Number.isFinite(options.maxPosOffset) ? options.maxPosOffset : 0.22;
    this.maxRollRad = Number.isFinite(options.maxRollRad) ? options.maxRollRad : 0.032;
    this.cockpitPosScale = 0.14;
    this.cockpitRollScale = 0.28;

    // Reused output object to guarantee zero per-frame allocations
    this._out = { ox: 0, oy: 0, oz: 0, rollRad: 0 };
  }

  reset() {
    this.trauma = 0;
    this._out.ox = 0;
    this._out.oy = 0;
    this._out.oz = 0;
    this._out.rollRad = 0;
  }

  addTrauma(amount) {
    const a = Number(amount) || 0;
    if (a <= 0) return;
    const next = this.trauma + a;
    this.trauma = next > 1 ? 1 : next;
  }

  update(dt, isCockpit = false) {
    const out = this._out;
    if (!(dt > 0)) return out;

    const clampedDt = dt > 0.05 ? 0.05 : dt;
    this.time += clampedDt;

    if (this.trauma <= 0.0001) {
      this.trauma = 0;
      out.ox = 0;
      out.oy = 0;
      out.oz = 0;
      out.rollRad = 0;
      return out;
    }

    const shake = this.trauma * this.trauma;
    const posAmp = this.maxPosOffset * shake * (isCockpit ? this.cockpitPosScale : 1.0);
    const rollAmp = this.maxRollRad * shake * (isCockpit ? this.cockpitRollScale : 1.0);
    const t = this.time;

    // Nyquist-safe 2.5 - 5.2 Hz frequencies (zero 30-60 FPS aliasing buzz)
    out.ox = (Math.sin(t * 17.3) * 0.68 + Math.sin(t * 29.1 + 1.3) * 0.32) * posAmp;
    out.oy = (Math.cos(t * 21.7 + 0.7) * 0.70 + Math.sin(t * 33.4 + 2.1) * 0.30) * posAmp;
    out.oz = (Math.sin(t * 14.9 + 2.4) * 0.65 + Math.cos(t * 25.3 + 0.4) * 0.35) * posAmp * 0.45;
    out.rollRad = (Math.sin(t * 15.8 + 0.9) * 0.72 + Math.cos(t * 27.5 + 1.8) * 0.28) * rollAmp;

    const nextTrauma = this.trauma - this.decayPerSec * clampedDt;
    this.trauma = nextTrauma > 0 ? nextTrauma : 0;
    return out;
  }
}
