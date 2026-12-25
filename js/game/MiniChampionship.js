const PROFILE_KEY = 'ghr_pilot_profile_v1';

const CHAMPIONSHIP_STAGES = Object.freeze([
  { id: 1, seed: 'FINLAND-84', name: 'СУ-1: ЗОЛОТОЙ УРОЖАЙ', mode: 'stage', sunset: false },
  { id: 2, seed: 'VALLEY-77', name: 'СУ-2: ЗАКАТНАЯ ДОЛИНА', mode: 'stage', sunset: true },
  { id: 3, seed: 'ALPINE-99', name: 'СУ-3: ГОРНЫЙ ПЕРЕВАЛ', mode: 'stage', sunset: true },
]);

const MEDAL_XP = { gold: 220, silver: 150, bronze: 95 };
const MEDAL_SCORE = { gold: 1000, silver: 650, bronze: 400 };
const MEDAL_META = {
  gold: { label: 'ЗОЛОТО', icon: '🥇', color: '#ffd166' },
  silver: { label: 'СЕРЕБРО', icon: '🥈', color: '#d8dee9' },
  bronze: { label: 'БРОНЗА', icon: '🥉', color: '#e09f6d' },
};

function defaultProfile() {
  return {
    level: 1,
    xp: 0,
    totalScore: 0,
    stagesCompleted: 0,
    golds: 0,
    championshipsWon: 0,
  };
}

function readStorage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStorage(data) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PROFILE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors in private mode or Node.js
  }
}

function formatTime(sec = 0) {
  const totalCs = Math.round(Math.max(0, Number(sec) || 0) * 100);
  const mins = Math.floor(totalCs / 6000);
  const remCs = totalCs % 6000;
  return `${String(mins).padStart(2, '0')}:${(remCs / 100).toFixed(2).padStart(5, '0')}`;
}

export class PilotProfile {
  constructor() {
    this.data = this._load();
  }

  _load() {
    const base = defaultProfile();
    const saved = readStorage();
    if (!saved || typeof saved !== 'object') return base;
    const safeInt = (val, min, fallback) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(min, Math.min(1e9, Math.floor(n))) : fallback;
    };
    return {
      level: safeInt(saved.level, 1, 1),
      xp: safeInt(saved.xp, 0, 0),
      totalScore: safeInt(saved.totalScore, 0, 0),
      stagesCompleted: safeInt(saved.stagesCompleted, 0, 0),
      golds: safeInt(saved.golds, 0, 0),
      championshipsWon: safeInt(saved.championshipsWon, 0, 0),
    };
  }

  xpForNextLevel(lvl = this.data.level) {
    const safeLvl = Math.max(1, Math.floor(Number(lvl) || 1));
    return 300 + (safeLvl - 1) * 180;
  }

  awardRace({ medal = 'bronze', maxKmh = 0, driftMeters = 0, isChampionshipWin = false } = {}) {
    const m = MEDAL_XP[medal] ? medal : 'bronze';
    const baseXp = MEDAL_XP[m];
    const styleBonus = Math.min(
      80,
      Math.max(0, Math.round((Number(maxKmh) || 0) * 0.25 + (Number(driftMeters) || 0) * 0.12))
    );
    const champBonus = isChampionshipWin ? 350 : 0;
    const gainedXp = baseXp + styleBonus + champBonus;
    const gainedScore =
      MEDAL_SCORE[m] +
      Math.round((Number(maxKmh) || 0) * 3 + (Number(driftMeters) || 0) * 1.5) +
      (isChampionshipWin ? 1500 : 0);

    this.data.xp += gainedXp;
    this.data.totalScore += gainedScore;
    this.data.stagesCompleted += 1;
    if (m === 'gold') this.data.golds += 1;
    if (isChampionshipWin) this.data.championshipsWon += 1;

    let leveledUp = false;
    let levelGuard = 0;
    while (Number.isFinite(this.data.xp) && this.data.xp >= this.xpForNextLevel(this.data.level) && levelGuard < 100) {
      this.data.xp -= this.xpForNextLevel(this.data.level);
      this.data.level += 1;
      leveledUp = true;
      levelGuard++;
    }

    writeStorage(this.data);

    const nextXp = this.xpForNextLevel(this.data.level);
    const xpRatio = Math.min(1, Math.max(0, this.data.xp / nextXp));

    return {
      gainedXp,
      gainedScore,
      leveledUp,
      level: this.data.level,
      xp: this.data.xp,
      nextXp,
      xpRatio,
      totalScore: this.data.totalScore,
      stagesCompleted: this.data.stagesCompleted,
      golds: this.data.golds,
    };
  }

  getSummary() {
    const nextXp = this.xpForNextLevel(this.data.level);
    const xpRatio = Math.min(1, Math.max(0, this.data.xp / nextXp));
    return {
      ...this.data,
      nextXp,
      xpRatio,
    };
  }
}

export class MiniChampionship {
  constructor() {
    this.stages = CHAMPIONSHIP_STAGES;
    this.active = false;
    this.stageIndex = 0;
    this.results = [];
    this.repairPenaltySec = 0;
    this.carriedIntegrity = 1.0;
    this.carriedDamage = null;
    this.preStageIntegrity = 1.0;
    this.preStageDamage = null;
  }

  start() {
    this.active = true;
    this.stageIndex = 0;
    this.results = [];
    this.repairPenaltySec = 0;
    this.carriedIntegrity = 1.0;
    this.carriedDamage = null;
    this.preStageIntegrity = 1.0;
    this.preStageDamage = null;
    return this.getCurrentStage();
  }

  stop() {
    this.active = false;
  }

  getCurrentStage() {
    if (!this.active) return null;
    return this.stages[this.stageIndex] || null;
  }

  recordStageResult({ timeSec, rank = 1, integrity = 1.0, medal = 'bronze', damageSnapshot = null } = {}) {
    const stage = this.getCurrentStage() || this.stages[this.stageIndex];
    const integNum = (integrity === null || integrity === undefined) ? 1.0 : Number(integrity);
    const clampedIntegrity = Number.isFinite(integNum) ? Math.min(1, Math.max(0, integNum)) : 1.0;
    this.carriedIntegrity = clampedIntegrity;
    this.carriedDamage = damageSnapshot ? { ...damageSnapshot } : null;

    const entry = {
      id: stage ? stage.id : this.stageIndex + 1,
      name: stage ? stage.name : `СУ-${this.stageIndex + 1}`,
      timeSec: Math.max(0, Number(timeSec) || 0),
      rank: Math.max(1, Math.floor(Number(rank) || 1)),
      integrity: clampedIntegrity,
      medal: MEDAL_META[medal] ? medal : 'bronze',
    };
    this.results[this.stageIndex] = entry;

    const isFinal = this.stageIndex >= this.stages.length - 1;
    const nextStage = isFinal ? null : this.stages[this.stageIndex + 1] || null;

    return {
      isFinal,
      stageNum: this.stageIndex + 1,
      totalStages: this.stages.length,
      totalTimeSec: this.getTotalTimeSec(),
      carriedIntegrity: this.carriedIntegrity,
      carriedDamage: this.carriedDamage,
      nextStage,
    };
  }

  applyServiceRepair(doFullRepair) {
    if (doFullRepair === true && this.carriedIntegrity < 0.99) {
      this.carriedIntegrity = 1.0;
      this.carriedDamage = null;
      this.repairPenaltySec += 5.0;
    }
    return {
      carriedIntegrity: this.carriedIntegrity,
      carriedDamage: this.carriedDamage,
      repairPenaltySec: this.repairPenaltySec,
    };
  }

  advanceStage() {
    this.stageIndex += 1;
    this.preStageIntegrity = this.carriedIntegrity;
    this.preStageDamage = this.carriedDamage ? { ...this.carriedDamage } : null;
    return this.getCurrentStage();
  }

  getTotalTimeSec() {
    const stagesSum = this.results.reduce((acc, r) => acc + (r ? r.timeSec : 0), 0);
    return stagesSum + this.repairPenaltySec;
  }

  getChampionshipMedal() {
    const completed = this.results.filter(Boolean);
    if (completed.length < this.stages.length) return 'bronze';
    const avgRank = completed.reduce((acc, r) => acc + r.rank, 0) / completed.length;
    const totalTimeSec = this.getTotalTimeSec();
    const medalScore = completed.reduce((acc, r) => acc + (r.medal === 'gold' ? 3 : (r.medal === 'silver' ? 2 : 1)), 0) / completed.length;
    const timePenaltyRank = this.repairPenaltySec / 15.0;
    const effectiveRank = avgRank + timePenaltyRank;
    if (totalTimeSec > 0 && effectiveRank <= 1.35 && medalScore >= 2.3) return 'gold';
    if (totalTimeSec > 0 && effectiveRank <= 1.85 && medalScore >= 1.6) return 'silver';
    return 'bronze';
  }

  renderFinishHtml(summary = {}) {
    const isFinal = Boolean(summary.isFinal ?? this.stageIndex >= this.stages.length - 1);
    const totalTimeSec = summary.totalTimeSec ?? this.getTotalTimeSec();
    const integrityPct = Math.round((summary.carriedIntegrity ?? this.carriedIntegrity) * 100);
    const rowsHtml = this.stages
      .map((st, idx) => {
        const res = this.results[idx];
        if (!res) {
          return `<tr style="opacity:0.45"><td>${st.name}</td><td>—</td><td>—</td><td>—</td></tr>`;
        }
        const m = MEDAL_META[res.medal] || MEDAL_META.bronze;
        return `<tr><td>${st.name}</td><td>${formatTime(res.timeSec)}</td><td>#${res.rank}</td><td style="color:${m.color}">${m.icon} ${Math.round(res.integrity * 100)}%</td></tr>`;
      })
      .join('');

    const footerHtml = isFinal
      ? (() => {
          const medalKey = this.getChampionshipMedal();
          const meta = MEDAL_META[medalKey];
          return `<div class="champ-trophy" style="margin-top:8px;padding:8px;border:1px solid ${meta.color};border-radius:8px;text-align:center;">
            <div style="font-size:1.15em;font-weight:700;color:${meta.color}">🏆 КУБОК ЧЕМПИОНАТА — ${meta.icon} ${meta.label}</div>
            <div style="font-size:0.9em;opacity:0.9;margin-top:2px;">Итоговое время: <b>${formatTime(totalTimeSec)}</b> (штраф сервиса: +${this.repairPenaltySec.toFixed(1)}с)</div>
          </div>`;
        })()
      : `<div class="champ-service-actions" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button type="button" class="menu-cta-primary champ-btn-repair" data-champ-action="repair"${integrityPct >= 99 ? ' disabled' : ''}>🔧 Полный ремонт (+5.0с) и далее</button>
          <button type="button" class="menu-cta-secondary champ-btn-next" data-champ-action="next">▶ На следующий СУ без ремонта</button>
        </div>`;

    return `<div class="champ-scorecard" style="font-size:0.86em;line-height:1.35;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.16);">
      <table style="width:100%;border-collapse:collapse;text-align:left;">
        <thead><tr style="opacity:0.75;border-bottom:1px solid rgba(255,255,255,0.18);"><th>Спецучасток</th><th>Время</th><th>Место</th><th>Сост.</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="display:flex;justify-content:space-between;margin-top:6px;opacity:0.9;">
        <span>Сервис-парк: <b>+${this.repairPenaltySec.toFixed(1)}с</b> · Прочность: <b>${integrityPct}%</b></span>
        <span>Итого: <b>${formatTime(totalTimeSec)}</b></span>
      </div>
      ${footerHtml}
    </div>`;
  }
}
