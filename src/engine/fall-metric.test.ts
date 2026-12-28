import { describe, it, expect } from 'vitest';
import { applyOps } from './ops';
import { cleDeDe, demandesDeDes } from './faitsDOp';
import type { OpsCtx } from './ops/contexte';
import { hasCondition } from './conditions';
import type { Combatant } from './types';
import { CHUTE_DE_TEST } from './chute.testkit';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import type { Coeur } from './modeleDeProgression';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const catalogue = (coeur: Coeur) => catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': [CHUTE_DE_TEST],
  'etats.json': [{ id: 'a-terre', type: 'etats', label: 'À Terre', marqueCouleur: '#b08a5a', source: { book: 'livre-de-base', page: 169 } }],
  coeur,
});
const tombant = (endurance: number): Combatant => combattantDeTest({ id: 'c', characteristics: { endurance }, armour: { tete: 0, brasG: 0, brasD: 0, corps: 5, jambeG: 0, jambeD: 0 }, wounds: blessuresDeBase(40) });
const ctx = (coeur: Coeur): OpsCtx => ({ auteurId: null, idNeuf: idsDeTest, catalogue: catalogue(coeur) });

/** Joue une chute de `metres` ; rend la perte, l'État posé et les Tests que la règle impose. `de` : le dé de Dégâts posé. */
function tomber(coeur: Coeur, endurance: number, metres: number, de?: number) {
  const c = tombant(endurance);
  const imposes: string[] = [];
  applyOps(c, [{ op: 'fall', hauteur: { metres } }], {
    ...ctx(coeur), ...(de === undefined ? {} : { des: new Map([[cleDeDe(0, 'degats'), de]]) }),
    onTestImpose: (cible, { test }) => { imposes.push(`${cible.id} ${test.skill?.id} ${test.difficulty}`); },
  });
  return { perte: 40 - c.wounds.current, aTerre: hasCondition(c, 'a-terre', catalogue(coeur)), imposes };
}
const des = (coeur: Coeur) => demandesDeDes([{ op: 'fall', hauteur: { metres: 4 } }], tombant(30), ctx(coeur)).map((d) => d.spec);

describe('chute au cœur 4e (LDB 15 l.80, l.84) : 3 par mètre + 1d10 − Bonus d’Endurance, sans les PA', () => {
  it('demande son 1d10', () => expect(des('4e')).toEqual([{ n: 1, sides: 10 }]));
  it.each([
    { endurance: 30, metres: 4, de: 5, perte: 14, aTerre: true },
    { endurance: 50, metres: 4, de: 5, perte: 12, aTerre: true },
    { endurance: 30, metres: 2, de: 4, perte: 7, aTerre: true },
    { endurance: 40, metres: 1, de: 3, perte: 2, aTerre: false },
    { endurance: 40, metres: 1, de: 5, perte: 4, aTerre: false },
    { endurance: 100, metres: -5, de: 1, perte: 0, aTerre: false },
  ])('E $endurance, $metres m, dé $de : $perte Blessures, À Terre $aTerre, aucun Test', ({ endurance, metres, de, perte, aTerre }) => {
    expect(tomber('4e', endurance, metres, de)).toEqual({ perte, aTerre, imposes: [] });
  });
});

describe('chute au cœur 5e (CRB 037 l.45) : 3 par yard − Bonus d’Endurance, sans dé ni PA', () => {
  it('ne demande aucun dé', () => expect(des('5e')).toEqual([]));
  it.each([
    { endurance: 30, metres: 3, perte: 6, imposes: ['c resistance intermediaire'] },
    { endurance: 30, metres: 2, perte: 3, imposes: [] },
    { endurance: 50, metres: 1, perte: 0, imposes: [] },
  ])('E $endurance, $metres m : $perte Blessures, Tests imposés $imposes', ({ endurance, metres, perte, imposes }) => {
    expect(tomber('5e', endurance, metres)).toEqual({ perte, aTerre: false, imposes });
  });
});
