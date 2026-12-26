/**
 * HayPropsHero.js — Delegates to Model #5: HeroBarnUltra.js (createHeroHayBaleUltra)
 */
import { createHeroHayBaleUltra } from '../ultra/HeroBarnUltra.js';

let _hayCounter = 0;

export function buildHayBaleHero(THREE, helpers = {}, scale = 1.0) {
  const variant = (_hayCounter++ % 3 === 0) ? 'rect' : 'round';
  const res = createHeroHayBaleUltra(THREE, { variant, scale });
  const root = res.root || res;
  root.name = 'HayBaleHeroUltra';
  return root;
}

export function buildHaystackHero(THREE, helpers = {}, scale = 1.0) {
  const g = new THREE.Group();
  g.name = 'HaystackHeroUltra';

  // Classic 3-bale countryside hay stack (2 base round bales + 1 perched on top)
  const b1 = createHeroHayBaleUltra(THREE, { variant: 'round', scale: 1.0 });
  const r1 = b1.root || b1;
  r1.position.set(-0.76, 0, 0);
  r1.rotation.y = 0.08;
  g.add(r1);

  const b2 = createHeroHayBaleUltra(THREE, { variant: 'round', scale: 1.0 });
  const r2 = b2.root || b2;
  r2.position.set(0.76, 0, 0.06);
  r2.rotation.y = -0.10;
  g.add(r2);

  const b3 = createHeroHayBaleUltra(THREE, { variant: 'round', scale: 0.96 });
  const r3 = b3.root || b3;
  r3.position.set(0.0, 1.18, 0.03);
  r3.rotation.y = 0.04;
  g.add(r3);

  g.scale.setScalar(scale);
  return g;
}
