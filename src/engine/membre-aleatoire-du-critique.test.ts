import { expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LOCALISATION_DU_COMBAT } from './armesDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { resolveCritique } from './critical';
import { RNG_FERME } from './dice';
import { brasVise, demandesDeDes } from './faitsDOp';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps, type OpsCtx } from './ops';
import type { Combatant } from './types';

const source = { book: 'livre-des-temoins' };
const cat = catalogueDeTest({
  'localisation.json': { ...LOCALISATION_DU_COMBAT, personnage: { shapes: {
    humanoide: [{ min: 1, max: 10, loc: 'brasG' }, { min: 11, max: 20, loc: 'brasD' }, { min: 21, max: 100, loc: 'corps' }],
    serpent: [{ min: 1, max: 100, loc: 'corps' }],
  } } },
  'stakes.json': [{ id: 'critique-ligne-test', type: 'stakes', cascade: 'combat', label: 'Test de blessure',
    template: 'Résoudre le Critique.', form: 'descripteur', entryFromSource: true, source }],
  'criticals.json': [{
    id: 'criticals-ldb-corps', type: 'criticals', jeu: 'ldb', localisation: 'corps', label: 'Table témoin', source, die: { n: 1, sides: 100 },
    entries: [{ id: 'atteinte-test', label: 'Atteinte', min: 1, max: 100, desc: 'Atteinte du bras.', source,
      membreAleatoire: 'bras', ops: [{ op: 'disarm' }, { op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true }] }],
  }],
});

const situation = (over: Partial<Combatant> = {}) => {
  const cible = combattantDeTest(over);
  const crit = resolveCritique('ldb', cible, 'corps', RNG_FERME, { forcedRoll: 1 }, cat);
  const ctx = (des?: OpsCtx['des']): OpsCtx => ({ rng: RNG_FERME, idNeuf: idsDeTest, auteurId: null, catalogue: cat, location: 'corps', membreAleatoire: crit.membreAleatoire, des });
  return { cible, crit, ctx, demandes: () => demandesDeDes(crit.ops, cible, ctx()) };
};
const perdu = { uid: 'a', label: 'Bras perdu', location: 'brasD', partieDuBras: 'bras' } as const;

/** CRB 038 l.160 */
it('le bras visé se demande à la porte, distinct de la localisation du critique', () => {
  const { cible, crit, ctx, demandes } = situation();
  expect(crit).toMatchObject({ critique: { localisation: 'corps' }, membreAleatoire: 'bras' });
  expect(demandes()).toMatchObject([{ cle: 'membre', spec: { n: 1, sides: 2 } }]);
  expect([1, 2].map((de) => brasVise(cible, new Map([['membre', de]]), cat))).toEqual(['brasD', 'brasG']);
  const joue = ctx(new Map([['membre', 2]]));
  applyOps(cible, crit.ops, joue);
  expect(joue.location, 'les ops visent le bras tombé').toBe('brasG');
});

it('un seul bras présent : aucun dé, il est visé', () => {
  const { cible, demandes } = situation({ traumas: [perdu] });
  expect(demandes()).toEqual([]);
  expect(brasVise(cible, undefined, cat)).toBe('brasG');
  expect(situation({ traumas: [{ ...perdu, partieDuBras: 'main' }] }).demandes(), 'une main perdue laisse son bras').toHaveLength(1);
});

it('aucun bras : la perte de Blessures seule reste due', () => {
  const { crit } = situation({ bodyShape: 'serpent' });
  expect(crit.membreAleatoire).toBeUndefined();
  expect(crit.ops.map((o) => o.op)).toEqual(['wounds']);
});
