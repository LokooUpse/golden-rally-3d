/**
 * StartFinishArchHero.js — Delegates to Model #6: HeroRallyArchUltra.js
 * Includes both the Group B Steel Truss Start/Finish Gantry Arch and the Trackside Service Paddock Tent!
 */
import { createHeroRallyArchUltra, createHeroServiceTentUltra } from '../ultra/HeroRallyArchUltra.js';

export function buildStartFinishArchHero(THREE, helpers = {}, span = 11.8) {
  const g = new THREE.Group();
  g.name = 'StartFinishArchHeroUltra';

  const arch = createHeroRallyArchUltra(THREE, { span, height: 5.6 });
  g.add(arch.root);

  // Place Motorsport Service Paddock Tent right beside the right truss tower
  const tent = createHeroServiceTentUltra(THREE, {});
  const tentRoot = tent.root || tent;
  tentRoot.position.set(span * 0.5 + 3.0, 0, -0.35);
  tentRoot.rotation.y = -0.22;
  g.add(tentRoot);

  g.userData.lightPods = arch.lightPods || [];
  g.userData.animated = true;
  return g;
}
