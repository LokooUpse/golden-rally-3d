/**
 * FarmWindmillHero.js — Delegates to Model #3: HeroWindmillUltra.js
 */
import { createHeroWindmillUltra } from '../ultra/HeroWindmillUltra.js';

export function buildFarmWindmillHero(THREE, helpers = {}, scale = 1.0) {
  const mill = createHeroWindmillUltra(THREE, { scale });
  const g = mill.root;
  g.name = 'FarmWindmillHeroUltra';
  g.userData.rotor = mill.rotorPivot;
  g.userData.animated = true;
  if (helpers && typeof helpers.registerWindmillRotor === 'function' && mill.rotorPivot) {
    helpers.registerWindmillRotor(mill.rotorPivot);
  }
  return g;
}
