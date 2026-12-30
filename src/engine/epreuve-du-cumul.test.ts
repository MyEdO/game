import { describe, expect, it } from 'vitest';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { makeRNG } from './dice';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDesCritiquesHauts } from './catalogueDesCritiquesHauts.testkit';
import { avecSequelles, type SequelleNeuve } from './trauma';
import { stampCriticalEscalation, prendreEpreuvesDuCumul, tickTraumaEscalation, receiveMedicalAid } from './evolutionDesTraumas';
import { opsAuxDes } from './opsAuxDes.testkit';

function porteur(pertes: number, cat: Catalogue) {
  const c = combattantDeTest();
  const rng = makeRNG(1);
  const poses: SequelleNeuve[] = [];
  stampCriticalEscalation(poses, { perRound: {
    versTraumaId: 'doigt-ampute', aPartirDuRoundSuivant: true,
    testAuCumul: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'complexe' },
      reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } },
  } }, 'brasG', c, [], undefined, cat);
  c.traumas = avecSequelles([], poses);
  opsAuxDes(c, [{ op: 'amputer', sequels: ['doigt-ampute'], unites: pertes, localisation: 'brasG' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest }, rng);
  return c;
}

describe.each([['4e', 4], ['5e', 5]] as const)('Épreuve au seuil en %s (CRB 038 l.144)', (coeur, seuil) => {
  const cat = catalogueDesCritiquesHauts(coeur);

  it('ne la rend qu’une fois quand le seuil est franchi dès la perte initiale', () => {
    const c = porteur(seuil, cat);
    expect(prendreEpreuvesDuCumul(c)).toMatchObject([{ flow: { test: { difficulty: 'complexe' } }, location: 'brasG' }]);
    tickTraumaEscalation(c, cat);
    expect(prendreEpreuvesDuCumul(c)).toHaveLength(0);
  });

  it('attend la fin du Round suivant et ne relance pas le Test pour chaque perte', () => {
    const c = porteur(seuil - 2, cat);
    for (const attendu of [0, 0, 1, 0]) {
      tickTraumaEscalation(c, cat);
      expect(prendreEpreuvesDuCumul(c)).toHaveLength(attendu);
    }
  });

  it('interrompt les pertes à l’aide médicale', () => {
    const c = porteur(seuil - 1, cat);
    receiveMedicalAid(c);
    tickTraumaEscalation(c, cat);
    tickTraumaEscalation(c, cat);
    expect(prendreEpreuvesDuCumul(c)).toHaveLength(0);
  });
});
