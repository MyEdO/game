/**
 * Les lectures de l'édition de scène (#3508) : les fiches qu'un personnage posé nomme, les profils standard
 * (`LDB 77 l.7`) en tête ; les caps qu'une entité peut prendre, ceux que son type admet (`capDecorAdmis`).
 */
import { describe, expect, it } from 'vitest';
import { capsOfferts, DOCUMENTS, fichesDePersonnage, formulaireDe } from './sceneEditLecture';
import { champDeLElement, champsDuRecord } from './codex/editFields';
import { sourceServie } from './edition/adresseDeProse';
import { emptyNarratif } from './monde/campaignNarratif';
import { emptyScene } from './monde/scene';
import { documentDeProjet } from './worldMap';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));

describe('les lectures de l’édition', () => {
  it('les fiches d’un personnage : les créatures qui ont des Blessures, chacune une fois, les profils standard en tête', () => {
    const fiches = fichesDePersonnage(CAT).map((c) => c.id);
    const standard = new Set(profilsStandardDe(collectionDuCatalogue('species', CAT)));
    expect(new Set(fiches)).toEqual(new Set(collectionDuCatalogue('creatures', CAT).filter((c) => typeof c.char.B === 'number').map((c) => c.id)));
    expect(fiches).toHaveLength(new Set(fiches).size);
    const premiere = fiches.findIndex((id) => !standard.has(id));
    expect(fiches.slice(0, premiere).every((id) => standard.has(id)) && fiches.slice(premiere).every((id) => !standard.has(id))).toBe(true);
    expect(premiere).toBeGreaterThan(0);
  });

  it('les caps : les quatre cardinaux d’un décor du catalogue, les huit sinon', () => {
    const pos = { x: 0, y: 0 };
    expect(capsOfferts({ id: 'a', kind: 'prop', decor: { id: collectionDuCatalogue('props', CAT)[0].id }, pos }, CAT)).toEqual(['N', 'E', 'S', 'O']);
    expect(capsOfferts({ id: 'b', kind: 'prop', decor: { id: 'decor-hors-catalogue' }, pos }, CAT)).toHaveLength(8);
    expect(capsOfferts({ id: 'c', kind: 'personnage', creature: { id: 'humain' }, pos }, CAT)).toHaveLength(8);
  });

  it('projette les régions dans les réglages avec les noms du tuple et les choix du projet', () => {
    const scene = { ...emptyScene('bourg', 4, 4, CAT), label: 'Le Bourg' };
    const relais = { ...emptyScene('relais', 4, 4, CAT), label: 'Le Relais' };
    const projet = documentDeProjet(
      { type: 'projet', id: 'essai', label: 'Essai', versionContenu: 1, maison: 'fixture de test' },
      [scene, relais],
      { narratif: emptyNarratif(), activeAxes: ['melee'], regions: { ouest: ['Ouest', ['bourg']] } },
    );
    const reglages = DOCUMENTS.projet.lire(projet, scene.id)!;
    expect(reglages).toStrictEqual({ id: 'essai', activeAxes: ['melee'], regions: { ouest: ['Ouest', ['bourg']] } });
    const champ = formulaireDe('projet', reglages, { scene, projet, source: sourceServie(null), catalogue: CAT }).find(({ key }) => key === 'regions')!;
    const [region] = champsDuRecord(champ, reglages.regions!, [champ.key], CAT);
    expect(champDeLElement(region, 0).label).toBe('Nom');
    const scenes = champDeLElement(region, 1);
    expect(scenes.label).toBe('Scènes');
    expect(champDeLElement(scenes, 0).label).toBe('Scènes 1');
    expect(scenes.contexte?.choix(['regions', 'ouest', 1, 0])).toEqual([
      { valeur: 'bourg', libelle: 'Le Bourg', refus: null },
      { valeur: 'relais', libelle: 'Le Relais', refus: null },
    ]);
    const vierge = DOCUMENTS.projet.ecrire(projet, scene.id, { id: projet.id });
    expect(DOCUMENTS.projet.lire(vierge, scene.id)).toStrictEqual({ id: 'essai' });
    expect('activeAxes' in vierge || 'regions' in vierge).toBe(false);
    expect(DOCUMENTS.projet.ecrire(vierge, scene.id, reglages)).toStrictEqual(projet);
  });
});
