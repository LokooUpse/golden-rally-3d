/**
 * FarmBarnHero.js — Delegates to Model #5: HeroBarnUltra.js
 */
import { createHeroBarnUltra } from '../ultra/HeroBarnUltra.js';

export function buildFarmBarnHero(THREE, helpers = {}, scale = 1.0) {
  const barn = createHeroBarnUltra(THREE, { scale });
  const root = barn.root || barn;
  root.name = 'FarmBarnHeroUltra';
  return root;
}
