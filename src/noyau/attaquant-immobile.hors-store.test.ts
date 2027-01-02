/** Qui vit en place et guette : il ne bouge pas, et qui entre à sa portée sans l'avoir vu est Surpris, une fois. Lustria 69 l.42-62 */
import { expect, it } from 'vitest';
import { hasCondition, projeterLesEtats } from '../engine/conditions';
import { effectiveMovement } from '../engine/encumbrance';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { franchirLesAuras } from './combat/entreeDansLAura';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';

it.each([[100, true], [1, false]])('un d100 de %i à la Perception : Surpris %s, et le guetteur connu ne surprend plus', (de, surpris) => {
  const banc = ouvrirLeBanc();
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const cat = banc.getState().catalogue;
  const trait = garanti(collectionDuCatalogue('traits', cat).find((x) => x.passive?.some((p) => p.op === 'aura') && x.passive.some((p) => p.op === 'moveScale' && p.num === 0)), 'aura', 'Trait');
  E.traits = [{ id: trait.id }];
  E.liveTraits = E.traits;
  expect(effectiveMovement(E, cat)).toBe(0);
  for (const c of banc.getState().battle!.combatants) if (c !== E && c !== H) c.dead = true;
  E.pos = { x: 10, y: 10 };
  projeterLesEtats(H, []);
  const entrer = () => {
    H.pos = { x: 11, y: 10 };
    franchirLesAuras(banc.getState, banc.setState, H, { x: 15, y: 10 }, [{ x: 14, y: 10 }, { x: 13, y: 10 }, { x: 12, y: 10 }, { x: 11, y: 10 }]);
    draineCascade(banc.getState);
  };
  imposerLesD100(de);
  entrer();
  expect(hasCondition(H, 'surpris')).toBe(surpris);
  projeterLesEtats(H, []);
  imposerLesD100(100);
  entrer();
  expect(hasCondition(H, 'surpris')).toBe(false);
});
