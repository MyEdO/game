/**
 * Le pont remet à la session d'édition le catalogue de l'hôte à chaque écriture confirmée du Compendium (#5081,
 * `confirmerLaTransaction`) : une suppression confirmée entre deux `editer` fait juger le geste suivant sous le catalogue
 * neuf ; une issue refusée ne change rien. Fixture : un véhicule déclaré dans un bassin, posé au seam (`setDataset`)
 * avant l'ouverture, supprimé au Compendium entre deux gestes.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { table, type Reponse } from './pont.testkit';
import { remettreLaDonnee } from '../../../src/hote/catalogue.testkit';
import type { Bouton, Choix, Formulaire, Ligne, Plan } from '../../../src/hote/elements';
import type { ZonesDeLEditeur } from '../../../src/hote/editeur/zones';
import { buildScene } from '../../../src/noyau/mapSpec';
import paquetDeTest from '../../../src/scenes/fixtures/paquet-de-test.json';
import { datasetArray, setDataset } from '../../../src/data/overrides';
import { vehiculeDuLivreDeTest } from '../../../src/noyau/navireDuLivreDeTest.testkit';

afterEach(remettreLaDonnee);

/** Les textes des lignes de validation (`validation/<rang>`) des zones de l'éditeur que rend `r`. */
const textesDe = (r: Reponse): string[] =>
  Object.values((r as unknown as { vue: { zones: ZonesDeLEditeur } }).vue.zones).flat().flatMap((el: Ligne | Choix | Bouton | Formulaire | Plan) => (el.type === 'ligne' && /^validation\/\d+$/.test(el.id) ? [el.texte] : []));

/** Le véhicule déclaré par la suite, aux avirons : la table de coque se lit selon la propulsion. */
const DECLARE: ReturnType<typeof vehiculeDuLivreDeTest> = { ...vehiculeDuLivreDeTest('vehicule-du-pont-de-test'), propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 2 }] };
const VEHICULE = DECLARE.id;
/** Le véhicule déclaré et son livre, posés au seam. */
function poserLeVehicule(): void {
  setDataset('books', [...datasetArray('books'), { id: DECLARE.source!.book, label: 'Livre du navire de test', type: 'books', abbr: 'LNT', language: null, folder: null }]);
  setDataset('vehicles', [...datasetArray('vehicles'), DECLARE]);
}
/** Le véhicule supprimé au Compendium, l'issue de l'écriture au dépôt `reussi`. */
function supprimerAuCompendium(appel: ReturnType<typeof table>['appel'], reussi: boolean): void {
  expect(appel('compendium', { ouvrir: true, categorie: 'vehicles', id: VEHICULE }).ok).toBe(true);
  expect(appel('compendium', { compendium: { geste: 'modifier' } }).ok).toBe(true);
  const r = appel('compendium', { compendium: { geste: 'supprimer' } });
  expect(r, JSON.stringify(r).slice(0, 400)).toMatchObject({ ok: true, donnees: { fichier: 'vehicles.json' } });
  expect(appel('compendium', { compendium: { geste: 'enregistrement', reussi, ...(reussi ? {} : { refus: 'disque changé' }) } }).ok).toBe(true);
}
/** Les lignes de validation de l'éditeur qui disent le véhicule absent, au geste suivant. */
const absences = (appel: ReturnType<typeof table>['appel']) =>
  textesDe(appel('editer', { edition: { geste: 'outil', outil: { mode: 'selection' } } })).filter((t) => t.includes(`« ${VEHICULE} » est absent`));
/** Un bassin où mouille le véhicule déclaré. */
const bassinAuVehicule = () => ({
  ...buildScene({ id: 'bassin', label: 'Bassin', size: [24, 24], terrain: 'eau', metresPerTile: 2 }),
  entities: [{ id: 'n', kind: 'personnage' as const, pos: { x: 12, y: 12 }, vehicule: { id: VEHICULE }, facing: 'N' as const }],
});

describe('le pont remet à l’éditeur le catalogue d’une écriture confirmée du Compendium', () => {
  it('le véhicule supprimé au Compendium entre deux gestes, sa validation se juge sous le catalogue neuf ; une issue refusée ne change rien', () => {
    poserLeVehicule();
    const { appel } = table();
    const ouverte = appel('editer', { ouvrir: paquetDeTest.id, projet: JSON.stringify({ ...paquetDeTest, scenes: [bassinAuVehicule(), ...paquetDeTest.scenes] }) });
    expect(ouverte.ok, JSON.stringify(ouverte).slice(0, 600)).toBe(true);
    expect(textesDe(ouverte).filter((t) => t.includes(VEHICULE)), 'le véhicule est au catalogue de l’ouverture').toEqual([]);

    supprimerAuCompendium(appel, false);
    expect(absences(appel), 'une issue refusée ne change rien').toEqual([]);
    supprimerAuCompendium(appel, true);
    expect(absences(appel), 'la validation juge sous le catalogue neuf').toEqual([
      expect.stringContaining(`« ${VEHICULE} » est absent du catalogue des véhicules (vehicles.json).`),
    ]);
  }, 120_000);

  it('une partie d’essai ouverte, le geste suivant de l’éditeur se juge encore sous le catalogue neuf', () => {
    poserLeVehicule();
    const { appel } = table();
    appel('editer', { ouvrir: paquetDeTest.id, projet: JSON.stringify({ ...paquetDeTest, scenes: [bassinAuVehicule(), ...paquetDeTest.scenes] }) });
    const testee = appel('editer', { edition: { geste: 'tester' } });
    expect(testee.ok, JSON.stringify(testee).slice(0, 400)).toBe(true);
    expect(appel('demarrer', { essai: true }).ok).toBe(true);
    supprimerAuCompendium(appel, true);
    expect(absences(appel), 'la validation juge sous le catalogue neuf').toHaveLength(1);
  });
});
