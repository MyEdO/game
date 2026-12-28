/**
 * #5219 : un groupe posé par `fixerLeGroupe` (`poserLeLancement`) entre avec les ids du monde qu'il porte, nés ailleurs ;
 * le compteur de la partie les dépasse (`marquerLesIdsPortes`, `idsDuMonde.ts`), si bien qu'un id forgé ensuite n'en
 * reprend aucun.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeLancement } from '../hote/partie';
import { nouvelEntete, scenarioDeTest } from '../hote/partieDeTest';
import { catalogueDeLaPartie } from '../hote/contenu';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { fabriqueLocale } from '../engine/fabriqueDId';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';

const CATALOGUE = catalogueDeLaPartie([]);

describe('un groupe posé d’ailleurs avance le compteur au-delà de ses ids (#5219)', () => {
  it('un héros qui porte `it-7` : la partie forge ensuite un id de rang supérieur à 7', () => {
    const { partie } = ouvrirLeLancement(nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), contenuDuCommun, (_, cat) => {
      const l = lancementDuScenario(scenarioDeTest(CATALOGUE, 'dome'), fabriqueLocale('ailleurs'), cat);
      const [meneur, ...autres] = l.party;
      const neAilleurs = { ...itemFromTrappingById('dague', fabriqueLocale('ailleurs'))!, uid: 'it-7' };
      return { ...l, party: [{ ...meneur, items: [...(meneur.items ?? []), neAilleurs] }, ...autres] };
    }, () => {});
    try {
      const forge = partie.etat().forgerUnId('it');
      expect(Number(/^it-(\d+)$/.exec(forge)![1])).toBeGreaterThan(7);
    } finally {
      partie.fermer();
    }
  });
});
