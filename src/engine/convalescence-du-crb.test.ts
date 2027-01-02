/** CRB 038 l.218-246. Des fiches de test portant des effets étrangers permettent de détecter les fuites du LDB. */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { difficulteDuSoin } from './healing';
import { applyFractureEnd, tickTraumaRecovery } from './evolutionDesTraumas';
import { avecSequelles, hasTreatableTrauma, treatTrauma } from './trauma';
import { traumaAuxDes } from './trauma.testkit';
import { faitsDe } from './faits';
import type { HitLocation } from './types';
import { TAILLES_DU_BANC } from './tailles.testkit';

const source = { book: 'livre-de-base', page: 1 };
type Fiche = NonNullable<LivreDeTest['traumas.json']>[number];
const lesion = (id: string, kind: Fiche['kind'], severity: Fiche['gravite']): Fiche => ({
  id, kind, gravite: severity, type: 'traumas', label: id, desc: 'Ancien régime', source,
  ops: [{ op: 'charMod', characteristic: 'agilite', mod: -17 }],
  ...(kind === 'fracture' ? { difficulteDeGuerison: severity === 'majeur' ? 'intermediaire' : 'accessible' } : {}),
});
const livre: LivreDeTest = {
  'sizes.json': TAILLES_DU_BANC,
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'calendarWeekdays.json': Array.from({ length: 8 }, (_, j) => ({ id: 'jour-' + j, type: 'calendarWeekdays', label: String(j), source })),
  'traumas.json': [lesion('os', 'fracture', 'mineur'), lesion('os-grave', 'fracture', 'majeur'), lesion('muscle', 'dechirure', 'mineur'),
    { id: 'fracture-mal-ressoudee-membre', type: 'traumas', label: 'Os tordu', desc: 'Ancien régime', source }],
};
const cat = composer(livre, { coeur: '5e', regles: {} });
const patient = (id: string, loc: HitLocation, catalogue = cat) => combattantDeTest({
  characteristics: { agilite: 43 },
  traumas: avecSequelles([], [traumaAuxDes(id, { be: 4, d10: 7 }, loc, catalogue)]),
});
const sansTest = () => { throw new Error('Résistance inattendue'); };

describe('Convalescence du CRB', () => {
  it('un traitement qui achève la convalescence dit les jours ôtés, puis la guérison', () => {
    const c = patient('muscle', 'brasD');
    tickTraumaRecovery(c, 24, sansTest, cat);
    const muscle = { genre: 'sequelle', fiches: [{ fiche: 'muscle', unites: 1 }], localisation: 'brasD' };
    expect(faitsDe(treatTrauma(c, 5, true, cat))).toMatchObject([
      { ...muscle, valeur: 0, convalescence: { etape: 'raccourcie', jours: 2, reste: 0 } }, { ...muscle, valeur: -1 }]);
    expect(c.traumas).toEqual([]);
  });

  it('une fracture mineure bandée le dernier jour de la semaine se ressoude sans Résistance', () => {
    const c = patient('os', 'corps');
    expect(c.traumas?.[0].ops).toEqual([{ op: 'moveScale', num: 1, den: 2 }]);
    tickTraumaRecovery(c, 7, sansTest, cat);
    expect(difficulteDuSoin('guerison', 'traumatisme', cat, c)).toBe('accessible');
    treatTrauma(c, 2, true, cat);
    tickTraumaRecovery(c, 30, sansTest, cat);
    expect(c.traumas).toEqual([]);
  });

  it('une fracture majeure sans bandage demande la Résistance à 40 + 1d10 jours, sans Chirurgie', () => {
    const c = patient('os-grave', 'jambeG');
    expect(c.traumas?.[0].needsSurgery).toBeUndefined();
    expect(difficulteDuSoin('guerison', 'traumatisme', cat, c)).toBe('intermediaire');
    tickTraumaRecovery(c, 8, sansTest, cat);
    expect(hasTreatableTrauma(c, cat)).toBe(false);
    tickTraumaRecovery(c, 38, sansTest, cat);
    const tests: unknown[] = [];
    tickTraumaRecovery(c, 1, (test) => { tests.push(test); }, cat);
    expect(tests).toHaveLength(1);
    expect(faitsDe(applyFractureEnd(c, false, 'majeur', 'jambeG', cat)))
      .toMatchObject([{ genre: 'sequelle', fiches: [{ fiche: 'fracture-mal-ressoudee-membre', unites: 1 }], localisation: 'jambeG', valeur: 1 }]);
    expect(c.traumas?.[0].ops).toEqual([{ op: 'moveMod', mod: -2 }]);
    expect(c.characteristics.agilite).toBe(23);
    expect(patient('os-grave', 'jambeG', composer(livre, { coeur: '4e', regles: {} })).traumas?.[0].needsSurgery).toBe(true);
  });

  it.each([[0, 25], [1, 25], [4, 22]])('un seul bénéfice de Guérison à %i DR après un échec', (dr, jours) => {
    const c = patient('muscle', 'brasD');
    treatTrauma(c, -2, false, cat);
    expect(hasTreatableTrauma(c, cat)).toBe(true);
    treatTrauma(c, dr, true, cat);
    expect(hasTreatableTrauma(c, cat)).toBe(false);
    expect(c.traumas?.[0].recoveryDays).toBe(jours);
  });
});
