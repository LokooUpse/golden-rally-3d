/**
 * GOLDEN HARVEST RALLY 3D — js/ui/MenuLoaderUpgrade.js
 * Zero-dependency ES module for Start Menu & Loading Screen UX/Layout upgrades:
 * - Authentic Group B Russian loading tips (deterministic by seed or rotating)
 * - Shareable seed clipboard copy with crisp visual feedback
 * - URL query reader (`?seed=...&mode=...`) for shared stage links
 * - Start Menu PB badge formatter with proper Russian pluralization
 * - Responsive landscape mobile CSS injection (2-column #start-menu & #rally-loader)
 */

export const RALLY_LOADING_TIPS = [
  'Трейл-брейкинг: плавно отпускай тормоз на входе в поворот — загрузишь переднюю ось и заведёшь нос на апекс.',
  'Launch Control на 3-2-1: зажми ГАЗ + ТОРМОЗ (или ручник) во время отсчёта и отпусти тормоз на зелёный. Газ без тормоза — фальстарт +5.0с!',
  'Лужи и аквапланирование: не крути руль резко в воде — проходи глубокие участки прямо или на сбросе газа.',
  'Буст ALS (anti-lag): на выходе из шпильки держи турбину в зоне наддува, чтобы не терять тягу на гравии.',
  'Ручник в шпильках: короткий импульс перед апексом забрасывает корму — тут же выпрямляй руль и дави в пол.',
  'Стенограмма штурмана: «2» и «1» — жёсткие повороты под сброс и тормоз, «5»–«6» проходятся полным газом.',
  'Береги кузов: тяжёлые удары о камни и деревья снижают скорость и точность управления до самого финиша.',
  'Аналоговый слайд-руль: веди палец плавно от центра для тонкой коррекции угла заноса на скоростных дугах.',
  'Трамплины и сбросы: перед отрывом выровняй машину по курсу — приземление под углом уводит в занос.',
  'Смена веса на гравии: лёгкий сброс газа перед связкой «право-лево» помогает быстро переложить корму.',
];

let _tipRotationCursor = 0;

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Selects a loading tip deterministically by seed string, or rotates sequentially
 * when no seed is provided.
 * @param {string|number|null|undefined} seed
 * @returns {string}
 */
export function pickLoadingTip(seed) {
  const len = RALLY_LOADING_TIPS.length;
  if (len === 0) return '';
  if (seed !== undefined && seed !== null && String(seed).trim() !== '') {
    const idx = hashSeed(String(seed).trim().toUpperCase()) % len;
    return RALLY_LOADING_TIPS[idx];
  }
  const idx = _tipRotationCursor % len;
  _tipRotationCursor = (_tipRotationCursor + 1) % len;
  return RALLY_LOADING_TIPS[idx];
}

/**
 * Copies the seed code (or full shareable `?seed=...&mode=...` URL) to the clipboard
 * and flashes crisp visual feedback on the trigger button.
 * @param {string} seed
 * @param {HTMLElement|null} [btnEl]
 * @param {{ includeUrl?: boolean, mode?: 'circuit'|'stage', resetDelayMs?: number }} [opts]
 * @returns {Promise<{ ok: boolean, text: string }>}
 */
export async function copySeedToClipboard(seed, btnEl = null, opts = {}) {
  const cleanSeed = String(seed || '').trim().toUpperCase();
  if (!cleanSeed) return { ok: false, text: '' };

  let textToCopy = cleanSeed;
  const shouldIncludeUrl = Boolean(opts && opts.includeUrl);
  if (shouldIncludeUrl && typeof window !== 'undefined' && window.location) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('seed', cleanSeed);
      if (opts.mode === 'stage' || opts.mode === 'circuit') {
        url.searchParams.set('mode', opts.mode);
      }
      textToCopy = url.toString();
    } catch (_) {
      textToCopy = cleanSeed;
    }
  }

  let copied = false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(textToCopy);
      copied = true;
    }
  } catch (_) {
    copied = false;
  }

  if (!copied && typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      try {
        ta.focus();
        ta.select();
        copied = Boolean(document.execCommand && document.execCommand('copy'));
      } finally {
        if (ta.parentNode) ta.parentNode.removeChild(ta);
      }
    } catch (_) {
      copied = false;
    }
  }

  if (btnEl && typeof btnEl.textContent === 'string' && btnEl.dataset && btnEl.classList) {
    if (btnEl.dataset.origLabel === undefined) {
      btnEl.dataset.origLabel = btnEl.textContent;
    }
    if (!btnEl.dataset.origTitle && btnEl.title) {
      btnEl.dataset.origTitle = btnEl.title;
    }
    if (btnEl._ghrCopyTimer) {
      clearTimeout(btnEl._ghrCopyTimer);
    }

    if (copied) {
      btnEl.textContent = '✓ СКОПИРОВАНО';
      btnEl.classList.add('copied');
    } else {
      btnEl.textContent = '✕ ОШИБКА';
      btnEl.classList.remove('copied');
    }

    const delay = Number(opts?.resetDelayMs) > 0 ? Number(opts.resetDelayMs) : 1800;
    btnEl._ghrCopyTimer = setTimeout(() => {
      btnEl.textContent = btnEl.dataset.origLabel || '⧉';
      btnEl.classList.remove('copied');
      btnEl._ghrCopyTimer = null;
    }, delay);
  }

  return { ok: copied, text: textToCopy };
}

/**
 * Reads `?seed=...&mode=...` from `window.location.search` (or an explicit search string).
 * @param {string} [search]
 * @returns {{ seed: string|null, mode: 'circuit'|'stage'|null }}
 */
export function readSeedFromUrl(search) {
  let rawSearch = search;
  if (rawSearch === undefined) {
    if (typeof window === 'undefined' || !window.location) {
      return { seed: null, mode: null };
    }
    rawSearch = window.location.search || '';
  }

  try {
    const params = new URLSearchParams(rawSearch);
    const rawSeed = params.get('seed');
    const rawMode = (params.get('mode') || '').trim().toLowerCase();

    const seed = rawSeed && rawSeed.trim()
      ? rawSeed.trim().toUpperCase().replace(/[^A-Z0-9\-_]/g, '').slice(0, 20) || null
      : null;

    const mode = (rawMode === 'stage' || rawMode === 'circuit') ? rawMode : null;
    return { seed, mode };
  } catch (_) {
    return { seed: null, mode: null };
  }
}

function pluralizeRunsRu(count) {
  const n = Math.abs(Math.floor(Number(count) || 0));
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'заездов';
  if (mod10 === 1) return 'заезд';
  if (mod10 >= 2 && mod10 <= 4) return 'заезда';
  return 'заездов';
}

function defaultFormatTime(sec) {
  const sTotal = Math.max(0, Number(sec) || 0);
  const totalCs = Math.round(sTotal * 100);
  const m = Math.floor(totalCs / 6000);
  const s = Math.floor((totalCs % 6000) / 100);
  const cs = totalCs % 100;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

/**
 * Formats the saved PB record + attempts count for the Start Menu track card.
 * Example: `🏆 PB: 01:18.42 · 4 заезда` or `Новый сид — поставь рекорд!`
 * @param {{ bestTime?: number, attempts?: number }|null|undefined} record
 * @param {(sec: number) => string} [formatTimeFn]
 * @returns {string}
 */
export function formatMenuPbBadge(record, formatTimeFn = defaultFormatTime) {
  if (!record || !Number.isFinite(Number(record.bestTime)) || Number(record.bestTime) <= 0) {
    return 'Новый сид — поставь рекорд!';
  }
  const fmt = typeof formatTimeFn === 'function' ? formatTimeFn : defaultFormatTime;
  const timeStr = fmt(Number(record.bestTime));
  const attempts = Math.max(1, Math.floor(Number(record.attempts) || 1));
  return `🏆 PB: ${timeStr} · ${attempts} ${pluralizeRunsRu(attempts)}`;
}

const STYLE_ELEMENT_ID = 'ghr-menu-loader-upgrade-css';

const UPGRADE_CSS = `
/* === MenuLoaderUpgrade.js — Start Menu PB, Seed Copy & Loader Tip === */
.seed-copy-btn {
  appearance: none;
  cursor: pointer;
  border: 1px solid rgba(255, 224, 138, 0.48);
  background: rgba(255, 255, 255, 0.08);
  color: #fde68a;
  font-size: 11px;
  font-weight: 900;
  padding: 5px 8px;
  border-radius: 8px;
  white-space: nowrap;
  transition: transform 0.12s ease, background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.seed-copy-btn:active { transform: scale(0.93); }
.seed-copy-btn.copied {
  background: rgba(34, 197, 94, 0.28);
  border-color: #4ade80;
  color: #bbf7d0;
}

.menu-pb-badge {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.02em;
  color: #fde047;
  background: rgba(250, 204, 21, 0.1);
  border: 1px solid rgba(250, 204, 21, 0.28);
  border-radius: 8px;
  padding: 4px 8px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.menu-pb-badge.empty {
  color: #d6d3d1;
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(255, 255, 255, 0.14);
}

.loader-tip-box {
  font-size: 11px;
  line-height: 1.32;
  font-weight: 700;
  color: #fde68a;
  background: rgba(250, 204, 21, 0.08);
  border: 1px solid rgba(250, 204, 21, 0.28);
  border-radius: 10px;
  padding: 7px 10px;
}

/* === Responsive Landscape Mobile Layout (Zero Vertical Clipping) === */
@media (orientation: landscape) and (max-height: 540px) {
  #start-menu {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) minmax(300px, 46vw);
    grid-template-rows: 1fr;
    align-items: center;
    justify-items: stretch;
    gap: 12px !important;
    padding: calc(env(safe-area-inset-top, 0px) + 8px)
             calc(env(safe-area-inset-right, 0px) + 12px)
             calc(env(safe-area-inset-bottom, 0px) + 8px)
             calc(env(safe-area-inset-left, 0px) + 14px) !important;
    overflow: hidden !important;
    background: linear-gradient(90deg, rgba(18, 12, 10, 0.42) 0%, rgba(18, 12, 10, 0.06) 44%, rgba(18, 12, 10, 0.72) 100%) !important;
  }

  #start-menu .menu-hero {
    align-self: start;
    justify-self: start;
    text-align: left !important;
    align-items: flex-start !important;
    gap: 4px !important;
    padding-top: 2px;
    pointer-events: none;
  }
  #start-menu .menu-badge {
    font-size: 9.5px !important;
    padding: 2px 9px !important;
    letter-spacing: 1px !important;
  }
  #start-menu .menu-logo {
    font-size: clamp(22px, 4.1vw, 34px) !important;
    line-height: 0.98 !important;
  }

  #start-menu .menu-bottom {
    width: 100% !important;
    max-width: 400px;
    justify-self: end;
    align-self: center;
    max-height: calc(100vh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px);
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    gap: 6px !important;
    padding-right: 2px;
  }
  #start-menu .track-card {
    padding: 7px 9px !important;
    gap: 5px !important;
    border-radius: 12px !important;
  }
  #start-menu .track-top-row { gap: 7px !important; }
  #start-menu .track-mini-preview { width: 88px !important; height: 64px !important; }
  #start-menu .track-mini-preview svg { width: 82px !important; height: 54px !important; }
  #start-menu .mode-btn { padding: 4px 5px !important; font-size: 10px !important; }
  #start-menu #seed-input { padding: 4px 7px !important; font-size: 11px !important; }
  #start-menu .seed-rand-btn { padding: 4px 7px !important; font-size: 13px !important; }
  #start-menu .seed-copy-btn { padding: 4px 6px !important; font-size: 10px !important; }
  #start-menu .seed-chip { font-size: 9px !important; padding: 2px 5px !important; }
  #start-menu .track-mini-stats { font-size: 9.5px !important; padding-top: 3px !important; }
  #start-menu .menu-pb-badge { font-size: 9.5px !important; padding: 3px 6px !important; }
  #start-menu .menu-picks { gap: 6px !important; }
  #start-menu .pick-card { padding: 5px 7px !important; gap: 3px !important; border-radius: 11px !important; }
  #start-menu .pick-lbl { font-size: 9.5px !important; }
  #start-menu .pick-btn { padding: 4px 5px !important; font-size: 10.5px !important; }
  #start-menu .menu-cta-primary {
    padding: 9px 14px !important;
    font-size: 15px !important;
    border-radius: 12px !important;
  }
  #start-menu .menu-cta-secondary {
    padding: 7px 12px !important;
    font-size: 12px !important;
    border-radius: 11px !important;
  }

  /* Compact Horizontal 2-Column Loading Screen in Landscape */
  #rally-loader {
    padding: 8px 12px !important;
  }
  #rally-loader .loader-card {
    width: min(680px, 96vw) !important;
    max-height: calc(100vh - 16px) !important;
    padding: 12px 14px !important;
    border-radius: 16px !important;
    display: grid !important;
    grid-template-columns: minmax(195px, 1.05fr) minmax(215px, 1fr);
    grid-template-areas:
      "map head"
      "map stats"
      "map tip"
      "bar bar"
      "status status";
    gap: 8px 12px !important;
    align-items: center;
    overflow: hidden;
  }
  #rally-loader .loader-head { grid-area: head; gap: 6px !important; }
  #rally-loader .loader-wheel { width: 28px !important; height: 28px !important; border-width: 2.5px !important; }
  #rally-loader .loader-title { font-size: 13.5px !important; }
  #rally-loader .loader-seed-pill { font-size: 10.5px !important; padding: 3px 8px !important; }
  #rally-loader .loader-map-box {
    grid-area: map;
    padding: 6px 8px !important;
    gap: 4px !important;
    align-self: stretch;
    justify-content: center;
  }
  #rally-loader #loader-track-svg { height: 118px !important; max-width: 240px !important; }
  #rally-loader #loader-elev-svg { height: 28px !important; max-width: 240px !important; }
  #rally-loader .loader-stats-grid { grid-area: stats; gap: 4px !important; }
  #rally-loader .loader-stat { padding: 4px 3px !important; border-radius: 8px !important; }
  #rally-loader .loader-stat-lbl { font-size: 8px !important; }
  #rally-loader .loader-stat-val { font-size: 11.5px !important; margin-top: 1px !important; }
  #rally-loader .loader-tip-box {
    grid-area: tip;
    font-size: 10px !important;
    padding: 5px 8px !important;
    line-height: 1.25 !important;
  }
  #rally-loader .loader-bar-track { grid-area: bar; height: 8px !important; }
  #rally-loader .loader-status-row { grid-area: status; font-size: 10.5px !important; }
}
`;

/**
 * Injects the responsive landscape & UX upgrade styles once into `document.head`.
 * Safe to call multiple times or in non-DOM environments.
 * @returns {HTMLStyleElement|null}
 */
export function injectMenuLoaderStyles() {
  return null; // Superseded by v6.3 native Menu & Loader UI
  if (typeof document === 'undefined' || !document.head) return null;
  const existing = document.getElementById(STYLE_ELEMENT_ID);
  if (existing) return existing;

  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = UPGRADE_CSS;
  document.head.appendChild(style);
  return style;
}
