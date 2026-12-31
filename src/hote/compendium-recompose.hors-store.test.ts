/**
 * Une écriture du Compendium recomposée dans la partie ouverte (#5081, case 2 de la DoD, moitié `hote`) : deux
 * transactions enchaînées, un Groupe puis un dieu qui le désigne, la seconde jugée sous le catalogue candidat composé de
 * la première (`enregistrerEntree`, `composer`) ; la partie ne voit les deux qu'à `recomposer`, sans que la base vivante
 * les reçoive.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { describe, expect, it } from 'vitest';
import { ouvrirAuGroupe, nouvellesEntrees } from './partie';
import { ENTREES_DU_BANC, JEU_DE_TEST } from '../noyau/banc.testkit';
import { enregistrerEntree } from '../data/atelierDuCodex';
import { composer, entreeDe } from '../data/schemas/catalogue/catalogue';


const GROUPE = 'groupe-recompose-de-test';
const DIEU = 'dieu-recompose-de-test';
const groupe = { id: GROUPE, type: 'groups', label: 'Groupe recomposé' };
const dieu = { id: DIEU, type: 'gods', label: 'Dieu recomposé', maison: 'Dieu de fixture.', grantGroups: [GROUPE], blessings: [], miracles: [], associatedSkills: ['priere'], source: { book: 'livre-de-base', page: 216 } };

describe('une écriture du Compendium recomposée dans la partie ouverte', () => {
  it('le dieu se juge sous le catalogue candidat du Groupe ; la partie voit les deux à `recomposer`, la base vivante aucun', () => {
    const { partie } = ouvrirAuGroupe(nouvellesEntrees({ graine: 1 }), JEU_DE_TEST, ENTREES_DU_BANC.persisterLeHeros);
    try {
      const ouvert = partie.etat().catalogue;
      const premiere = enregistrerEntree('groups', groupe, -1, [], ouvert);
      if (!premiere.ok) throw new Error(premiere.erreurs.join('\n'));
      const sousLOuvert = enregistrerEntree('gods', dieu, -1, [], ouvert);
      expect(sousLOuvert.ok ? '' : sousLOuvert.erreurs.join('\n'), 'sous le catalogue ouvert, le Groupe est inconnu').toContain(`« ${GROUPE} » est absent`);
      const seconde = enregistrerEntree('gods', dieu, -1, [], composer(premiere.bibliotheque, ouvert.composition));
      if (!seconde.ok) throw new Error(seconde.erreurs.join('\n'));
      expect(partie.etat().catalogue, 'la partie ne bouge pas avant `recomposer`').toBe(ouvert);

      partie.recomposer(composer(seconde.bibliotheque, ouvert.composition));
      const cat = partie.etat().catalogue;
      expect([entreeDe('groups', GROUPE, cat)?.label, entreeDe('gods', DIEU, cat)?.grantGroups]).toEqual([groupe.label, [GROUPE]]);
      expect(collectionDuCatalogue('groups', catalogueDuProcessus()).map(({ id }) => id), 'la base vivante n’a rien reçu').not.toContain(GROUPE);
    } finally {
      partie.fermer();
    }
  });
});
