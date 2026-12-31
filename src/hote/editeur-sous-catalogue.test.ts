/**
 * Le poste remet à la session d'édition le catalogue de l'hôte à chaque écriture confirmée du Compendium (#5081, #5004,
 * `confirmerLaTransaction`) : une suppression confirmée entre deux `editer` fait juger le geste suivant sous le catalogue
 * neuf ; une issue refusée ne change rien. Fixture : un véhicule déclaré dans un bassin, posé au seam (`setDataset`)
 * avant l'ouverture, supprimé au Compendium entre deux gestes.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { afterEach, describe, expect, it } from 'vitest';
import { auPoste, type Edition } from './auPoste.testkit';
import { remettreLaDonnee } from './catalogue.testkit';
import type { Bouton, Choix, Formulaire, Ligne, Plan } from './elements';
import { buildScene } from '../noyau/mapSpec';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import { setDataset } from '../data/overrides';
import { vehiculeDuLivreDeTest } from '../noyau/navireDuLivreDeTest.testkit';

afterEach(remettreLaDonnee);

/** Les textes des lignes de validation (`validation/<rang>`) des zones de l'éditeur que rend `r`. */
const textesDe = (r: Edition): string[] =>
  Object.values(r.vue.zones).flat().flatMap((el: Ligne | Choix | Bouton | Formulaire | Plan) => (el.type === 'ligne' && /^validation\/\d+$/.test(el.id) ? [el.texte] : []));

/** Le véhicule déclaré par la suite, aux avirons : la table de coque se lit selon la propulsion. */
const DECLARE: ReturnType<typeof vehiculeDuLivreDeTest> = { ...vehiculeDuLivreDeTest('vehicule-du-poste-de-test'), propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 2 }] };
const VEHICULE = DECLARE.id;
/** Le véhicule déclaré et son livre, posés au seam. */
function poserLeVehicule(): void {
  setDataset('books', [...collectionDuCatalogue('books', catalogueDuProcessus()), { id: DECLARE.source!.book, label: 'Livre du navire de test', type: 'books', abbr: 'LNT', langue: null, folder: null }]);
  setDataset('vehicles', [...collectionDuCatalogue('vehicles', catalogueDuProcessus()), DECLARE]);
}
/** Le véhicule supprimé au Compendium, l'issue de l'écriture au dépôt `reussi`. */
function supprimerAuCompendium(compendium: ReturnType<typeof auPoste>['compendium'], reussi: boolean): void {
  compendium({ ouvrir: true, categorie: 'vehicles', id: VEHICULE });
  compendium({ compendium: { geste: 'modifier' } });
  expect(compendium({ compendium: { geste: 'supprimer' } }).donnees?.fichier).toBe('vehicles.json');
  compendium({ compendium: { geste: 'enregistrement', reussi, ...(reussi ? {} : { refus: 'disque changé' }) } });
}
/** Les lignes de validation de l'éditeur qui disent le véhicule absent, au geste suivant. */
const absences = (editer: ReturnType<typeof auPoste>['editer']) =>
  textesDe(editer({ edition: { geste: 'outil', outil: { mode: 'selection' } } })).filter((t) => t.includes(`« ${VEHICULE} » est absent`));
/** Un bassin où mouille le véhicule déclaré. */
const bassinAuVehicule = () => ({
  ...buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'eau', metresPerTile: 2 }),
  entities: [{ id: 'n', kind: 'personnage' as const, pos: { x: 12, y: 12 }, vehicule: { id: VEHICULE }, facing: 'N' as const }],
});

describe('le poste remet à l’éditeur le catalogue d’une écriture confirmée du Compendium', () => {
  it('le véhicule supprimé au Compendium entre deux gestes, sa validation se juge sous le catalogue neuf ; une issue refusée ne change rien', () => {
    poserLeVehicule();
    const { editer, compendium } = auPoste();
    const ouverte = editer({ ouvrir: paquetDeTest.id, projet: { ...paquetDeTest, scenes: [bassinAuVehicule(), ...paquetDeTest.scenes] } });
    expect(textesDe(ouverte).filter((t) => t.includes(VEHICULE)), 'le véhicule est au catalogue de l’ouverture').toEqual([]);

    supprimerAuCompendium(compendium, false);
    expect(absences(editer), 'une issue refusée ne change rien').toEqual([]);
    supprimerAuCompendium(compendium, true);
    expect(absences(editer), 'la validation juge sous le catalogue neuf').toEqual([
      expect.stringContaining(`« ${VEHICULE} » est absent du catalogue des véhicules (vehicles.json).`),
    ]);
  }, 120_000);
});
