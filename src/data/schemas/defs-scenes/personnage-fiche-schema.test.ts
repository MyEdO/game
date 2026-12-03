/**
 * Un personnage de scène NOMME sa fiche (#1882) : `sceneEntitySchema` (`./scene.ts`) l'exige au parse. Le corps
 * désigné par `ref(type)` : `./corps-d-entite.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { sceneEntitySchema } from './scene';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { FICHE_DE_HEROS_DE_TEST } from '../grammaire/ficheDeHeros.testkit';

const FICHE = { type: 'statblock', label: 'Ennemi', char: { B: 10 } };
const fautes = (ent: object) => parserSousCatalogue(sceneEntitySchema, ent, catalogueDuProcessus()).error?.issues.map((i) => [i.path.join('.'), i.message]) ?? [];

describe('sceneEntitySchema — un personnage NOMME sa fiche (#1882)', () => {
  it('au SCHÉMA : chaque porteur SEUL suffit, l’absence de tous est l’issue nommée au chemin du premier', () => {
    const base = { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 } };
    const porteurs = [{ creature: { id: 'moritz-valgeir' } }, { vehicule: { id: 'cogue' } }, { engin: { id: 'baliste' } }, { statblock: FICHE }, { presetId: 'baron' }, { heros: FICHE_DE_HEROS_DE_TEST }];
    for (const porteur of porteurs)
      expect(parserSousCatalogue(sceneEntitySchema, { ...base, ...porteur }, catalogueDuProcessus()).success, Object.keys(porteur)[0]).toBe(true);
    expect(fautes(base)).toEqual([
      ['creature', '« creature », « vehicule », « engin », « statblock », « presetId », « heros » absents — un personnage NOMME sa fiche (bestiaire, coque, engin de siège, statbloc, preset de PNJ ou fiche de héros)'],
    ]);
  });
});

describe('sceneEntitySchema — le PNJ créé façon PJ (`heros`, #5704)', () => {
  const heros = { id: 'p', kind: 'personnage', pos: { x: 0, y: 0 }, heros: FICHE_DE_HEROS_DE_TEST };

  it('sa fiche de héros est exclusive du corps, du statbloc et du preset', () => {
    expect(fautes({ ...heros, creature: { id: 'humain' }, statblock: FICHE })).toEqual([
      ['heros', 'fiche de héros EXCLUSIVE — « creature », « statblock » : un PNJ créé façon PJ n\'a ni corps, ni statbloc, ni preset'],
    ]);
  });

  it('le parcours de l’entité lui est refusé : le sien vit dans sa fiche', () => {
    expect(fautes({ ...heros, carrieres: { soldat: 1 } })).toEqual([
      ['carrieres', 'un PNJ créé façon PJ porte son parcours dans sa fiche (« heros.carrieres »)'],
    ]);
  });

  it('sa fiche est refusée là où `heroDeFiche` lèverait : parcours refusé à son espèce, Talent au-delà de son Maxi', () => {
    expect(fautes({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, carrieres: {} } }).map(([chemin]) => chemin)).toEqual(['heros']);
    const [[chemin, message]] = fautes({ ...heros, heros: { ...FICHE_DE_HEROS_DE_TEST, talents: [{ id: 'magie-mineure', times: 2 }] } });
    expect(chemin).toBe('heros');
    expect(message).toMatch(/« magie-mineure » au-delà de son Maxi/);
  });

  it('ses mutations choisies se désignent au catalogue des mutations, quel que soit son porteur', () => {
    expect(fautes({ ...heros, mutations: ['cornes-asymetriques'] })).toEqual([]);
    expect(fautes({ id: 'p', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, mutations: ['cornes-asymetriques'] })).toEqual([]);
    expect(fautes({ ...heros, mutations: ['inconnue'] }).map(([chemin]) => chemin)).toEqual(['mutations.0']);
  });
});
