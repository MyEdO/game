/**
 * Les Arts martiaux joués par le noyau : le premier niveau, l'Atout appris à l'achat, le style choisi au début du combat
 * et de chaque Tour. HEPG 29 l.9-11
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { combatReduit, reluDans } from './combatDeTest.testkit';
import { draineEtapes } from './cascade.testkit';
import { fireTurnStartTriggers } from './combat/turnHooks';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { buyTalent } from '../engine/advancement';
import { talentMaxReached } from '../engine/acquisitionTalents';
import { mainsNuesDe, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { resolveQualities } from '../engine/qualities/dispatch';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { poserLInventaire } from '../engine/items/pose';

const TALENT = 'arts-martiaux';

/** Un héros sans arme, Bonus de Capacité de Combat de 4, qui achète le Talent autant de fois que `specs` a d'entrées. */
function lutteur(...specs: (string | undefined)[]): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'hauts-elfes', careerId: 'soldat', label: 'L', seed: 1 });
  h.characteristics['capacite-de-combat'] = 45;
  poserLInventaire(h, []);
  h.xp = 10_000;
  recomputeLoadout(h);
  for (const spec of specs) expect(buyTalent(h, TALENT, spec).ok).toBe(true);
  return h;
}
const atouts = (c: Combatant) => resolveQualities(mainsNuesDe(c)).map((q) => q.id);
/** Les Atouts des mains nues que `c` tient au combat. */
const tenus = (c: Combatant) => c.weapons.flatMap((w) => resolveQualities(w).map((q) => q.id));

/** Le combat ouvert sur `h` : `debut(cle)` tranche ses questions d'ouverture par `cle`, `tour(cle)` ouvre son Tour et
 *  tranche les siennes ; le nombre de questions. */
function auCombat(h: Combatant): { debut: (cle?: string) => number; tour: (cle?: string) => number; lui: () => Combatant } {
  const banc = ouvrirLeBanc();
  const { H } = combatReduit(banc, testScene(), [h], 1);
  const lui = () => reluDans(banc.getState, H[0]);
  const debut = (cle?: string) => draineEtapes(banc.getState, 50, undefined, () => cle).filter((e) => e.kind === 'choixDeclenche').length;
  const tour = (cle?: string) => {
    fireTurnStartTriggers(banc.getState, banc.setState, lui());
    return debut(cle);
  };
  return { debut, tour, lui };
}

describe('Arts martiaux', () => {
  it('sans le Talent, les mains nues restent Inoffensives et aucun style ne se propose', () => {
    const { tour, lui } = auCombat(lutteur());
    expect([atouts(lui()), tenus(lui()), tour()]).toEqual([['inoffensive'], ['inoffensive'], 0]);
  });

  it('au premier niveau, les mains nues tenues perdent Inoffensive, dès l’achat et au combat', () => {
    const h = lutteur(undefined);
    expect(tenus(h)).toEqual([]);
    const { tour, lui } = auCombat(h);
    expect([tour(), tenus(lui())]).toEqual([0, []]);
  });

  it('un seul Atout connu s’applique au début du combat sans question', () => {
    const { lui } = auCombat(lutteur(undefined, 'rapide'));
    expect(tenus(lui())).toEqual(['rapide']);
  });

  it('deux Atouts connus : un seul à la fois, choisi au début du combat et à chaque Tour', () => {
    const { debut, tour, lui } = auCombat(lutteur(undefined, 'rapide', 'perturbante'));
    expect([debut('non'), tenus(lui())]).toEqual([1, ['rapide']]);
    expect([tour('oui'), tenus(lui())]).toEqual([1, ['perturbante']]);
  });

  it('chaque Atout s’apprend une fois, dans la limite du Bonus de Capacité de Combat', () => {
    const h = lutteur(undefined, 'rapide');
    expect([talentMaxReached(h, TALENT, 'rapide'), talentMaxReached(h, TALENT, 'precise')]).toEqual([true, false]);
    const plein = lutteur(undefined, 'rapide', 'precise', 'defensive');
    expect(talentMaxReached(plein, TALENT, 'perforante')).toBe(true);
  });
});
