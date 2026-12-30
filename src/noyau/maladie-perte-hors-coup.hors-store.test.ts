/** CRB 038 l.9 ; #7310 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { contractDisease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre, subirLaSeverite } from './cascade.testkit';

type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
type SymptomeDuBanc = NonNullable<LivreDeTest['symptoms.json']>[number];
const source = { book: 'core-rulebook-5e', page: 185 };
const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
const symptome = idDeFixtureSousCatalogue('symptome', 'plaie-du-banc', undefined, catalogueDuBanc());
const plaie: SymptomeDuBanc = {
  type: 'symptoms', id: symptome, label: 'Plaie du banc', source, onTick: { test: {
    kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible' }, reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 10, ignoreTB: true, ignoreAP: true }] } },
  } },
};
const maladie: MaladieDuBanc = {
  type: 'maladies', id: 'mal-du-banc', label: 'Mal du banc', source, contractDifficulty: 'intermediaire',
  incubation: { dice: { n: 1, sides: 10 }, unite: 'days' }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, symptoms: [{ symptom: symptome }],
};
const catalogue = composer({
  ...base,
  'symptoms.json': [...(base['symptoms.json'] ?? []), plaie],
  'maladies.json': [...(base['maladies.json'] ?? []), maladie],
} satisfies LivreDeTest, { coeur: '5e', regles: {} });

describe('au cœur 5e, la perte de Blessures d’un Test quotidien de maladie raté passe par la perte hors coup', () => {
  it('le dépassement ouvre ses Blessures critiques', () => {
    const h = blesseDeTest(3, {
      id: 'h', camp: 'groupe', progression: '5e', fate: 0, characteristics: { endurance: 30 },
      skills: [{ id: 'resistance', advances: 0, characteristic: 'endurance' }],
    });
    h.diseases = [garanti(contractDisease(maladie.id, { incubation: 'instant', duration: enJours(10) }, catalogue), maladie.id, 'maladie du banc')];
    const banc = ouvrirLeBanc({ catalogue, desFixes: true, etat: { party: [h] } });
    const get = banc.getState;
    get().avancerLeTemps(MINUTES_PER_DAY);
    avanceJusquAuGenre(get, 'maladie-test-quotidien');
    expect(get().party[0].criticalWounds ?? 0).toBe(0);
    avanceEtapeCascade(get, () => 100);
    subirLaSeverite(get);
    const p = get().party[0];
    expect([p.wounds.current, p.criticalWounds]).toEqual([0, 1]);
  });
});
