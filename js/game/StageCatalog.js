/**
 * GOLDEN HARVEST RALLY 3D — StageCatalog.js (v30 — Golden Harvest Countryside Stage)
 * One large-scale (~3.2 km, 5 sectors) sunlit countryside rally stage using the
 * Golden Harvest 3D cartoon art style (cerulean sky, fluffy clouds, rolling green fields,
 * spinning windmills, red barns, sunflowers & wheat) with authentic DiRT simcade gravel physics.
 */

export const STAGE_CATALOG = [
  {
    id: 'canyon',
    code: 'SS-01',
    name: 'GOLDEN HARVEST',
    nameRu: 'Золотые Поля',
    surface: 'Грунт / Поля',
    difficulty: 'Ралли 3.2 км',
    laps: 2,
    trackWidth: 13.0,
    gripMultiplier: 0.94,
    driftMultiplier: 1.18,
    goldTimeSec: 135,
    silverTimeSec: 158,
    bronzeTimeSec: 185,
    accentHex: '#4ade80',
    skyTop: 0x1d86ec,
    skyMid: 0x63c5ff,
    skyHorizon: 0xfff2c9,
    fogColor: 0xdfefd8,
    fogDensity: 0.00105,
    sunColor: 0xfff5d6,
  },
];

export function getStageById(id) {
  return STAGE_CATALOG.find((s) => s.id === id) || STAGE_CATALOG[0];
}
