import { expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LOCALISATION_DU_COMBAT } from './armesDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { resolveCritique } from './critical';
import { deMax, deMin, desEnSuite } from './dice.testkit';
import type { RNG } from './dice';
import type { Trauma } from './types';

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

function critique(rng: RNG, traumas: Trauma[] = [], bodyShape: 'humanoide' | 'serpent' = 'humanoide') {
  return resolveCritique('ldb', combattantDeTest({ traumas, bodyShape }), 'corps', rng, { forcedRoll: 1 }, cat);
}

/** CRB 038 l.160 */
it('le membre des effets se tire séparément de la localisation du critique', () => {
  expect(critique(deMin)).toMatchObject({ critique: { localisation: 'corps' }, localisationEffets: 'brasD' });
  expect(critique(deMax).localisationEffets).toBe('brasG');
  const perdu = { uid: 'a', label: 'Bras perdu', location: 'brasD', partieDuBras: 'bras' } as const;
  expect(critique(desEnSuite([]), [perdu]).localisationEffets).toBe('brasG');
  expect(critique(deMin, [{ ...perdu, partieDuBras: 'main' }]).localisationEffets).toBe('brasD');
  const sansBras = critique(desEnSuite([]), [], 'serpent');
  expect(sansBras.localisationEffets).toBeUndefined();
  expect(sansBras.ops.map((o) => o.op)).toEqual(['wounds']);
});
