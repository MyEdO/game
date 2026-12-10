/**
 * Les lectures de l'édition de scène (#3508) : les fiches qu'un personnage posé nomme, les profils standard
 * (`LDB 77 l.7`) en tête ; les caps qu'une entité peut prendre, ceux que son type admet (`capDecorAdmis`).
 */
import { describe, expect, it } from 'vitest';
import { capsOfferts, DOCUMENTS, fichesDePersonnage, formulaireDe } from './sceneEditLecture';
import { sourceServie } from './edition/adresseDeProse';
import { emptyNarratif } from './monde/campaignNarratif';
import { emptyScene } from './monde/scene';
import { documentDeProjet } from './worldMap';
import { decorBoiteDeTest, LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';

const VIDE = catalogueDeTest({});
const DECOR = decorBoiteDeTest(idDeFixtureSousCatalogue('prop', 'decor-de-lecture', undefined, VIDE));
const AXE = idDeFixtureSousCatalogue('axe', 'axe-de-projet-du-banc', undefined, VIDE);
const [STANDARD] = LIVRE_DU_PERSONNAGE['creatures.json'];
const { M, B: _blessures, ...caracteristiques } = STANDARD.char;
const CAT = catalogueDeTest({
  'semences-de-scene.json': LIVRE_DE_SCENE['semences-de-scene.json'],
  'props.json': [DECOR],
  'creatures.json': [
    { ...STANDARD, id: 'second-personnage-de-lecture', label: 'Autre personnage de test' },
    { ...STANDARD, id: 'creature-sans-blessures-de-lecture', label: 'Créature sans Blessures', char: { M, ...caracteristiques } },
    STANDARD,
  ],
  'species.json': [{
    id: 'espece-de-lecture', type: 'species', label: 'Espèce de test', source: { book: 'livre-de-base', page: 1 },
    refChar: 'humain', refCareer: 'humain', movement: M, fate: { fate: 0, resilience: 0, extra: 0 },
    baseChar: caracteristiques, skills: [], talents: [], grantGroups: [],
    profilStandard: { id: idDeFixtureSousCatalogue('creature', STANDARD.id, undefined, VIDE) },
  }],
  'axes.json': [{ id: AXE, type: 'axes', label: 'Axe du projet de test', maison: 'Axe du formulaire de test.' }],
});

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
    expect(capsOfferts({ id: 'a', kind: 'prop', decor: { id: DECOR.id }, pos }, CAT)).toEqual(['N', 'E', 'S', 'O']);
    expect(capsOfferts({ id: 'b', kind: 'prop', decor: { id: 'decor-hors-catalogue' }, pos }, CAT)).toHaveLength(8);
    expect(capsOfferts({ id: 'c', kind: 'personnage', creature: { id: STANDARD.id }, pos }, CAT)).toHaveLength(8);
  });

  it('projette dans les réglages du projet ses seuls axes actifs, et les y réécrit', () => {
    const scene = { ...emptyScene('bourg', 4, 4, CAT), label: 'Le Bourg' };
    const projet = documentDeProjet(
      { type: 'projet', id: 'essai', label: 'Essai', versionContenu: 1, maison: 'fixture de test' },
      [scene],
      { narratif: emptyNarratif(), activeAxes: [AXE] },
    );
    const reglages = DOCUMENTS.projet.lire(projet, scene.id)!;
    expect(reglages).toStrictEqual({ id: 'essai', activeAxes: [AXE] });
    expect(formulaireDe('projet', reglages, { scene, projet, source: sourceServie(null), catalogue: CAT }).map(({ key }) => key)).toEqual(['activeAxes']);
    const vierge = DOCUMENTS.projet.ecrire(projet, scene.id, { id: projet.id });
    expect(DOCUMENTS.projet.lire(vierge, scene.id)).toStrictEqual({ id: 'essai' });
    expect(DOCUMENTS.projet.ecrire(vierge, scene.id, reglages)).toStrictEqual(projet);
  });
});
