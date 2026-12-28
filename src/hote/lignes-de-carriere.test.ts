/** L'éditeur et la galerie des pions devant une carrière à cinq niveaux et une carrière qui en prolonge une autre. EDO 11 l.19 ;
 *  #7492 */
import { describe, expect, it } from 'vitest';
import type { Bouton } from './elements';
import { inspecteurDeLaSession } from './editeur/scene';
import { jouerDansLEdition } from './editeur/gestes';
import { pionDeCarriere } from './galerieDesPions';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { lignesJouablesDeTest, niveauxDeTest } from '../data/carriereDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { editer, emptyNarratif, emptyScene, ouvrirLEdition, sceneEditee, type SceneEntity, type SessionDEdition } from '../noyau/index';
import type { ProjetDEdition } from '../noyau/sceneEditLecture';

const { etude, suite, autre, talentDe, livre } = lignesJouablesDeTest('humain');
const CAT = catalogueAvec({ ...livre, 'careers.json': livre['careers.json'].map((c) => (c.id === etude ? { ...c, label: 'Étude' } : c)) });

/** L'édition d'une scène dont le personnage au parcours `carrieres` est choisi. */
const ouverte = (carrieres: Record<string, number>): SessionDEdition => {
  const pnj: SceneEntity = { id: 'pnj', kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: 'humain' }, carrieres };
  const s = ouvrirLEdition({ scenes: [{ ...emptyScene('atelier', 4, 4, CAT), entities: [pnj] }], narratif: emptyNarratif() } as ProjetDEdition, { duDepot: false }, CAT);
  return editer(editer(s, { geste: 'appui', point: { case: { x: 1, y: 1 }, f: { x: 1, y: 1 } } }), { geste: 'relache', point: { case: { x: 1, y: 1 }, f: { x: 1, y: 1 } } });
};
const boutons = (s: SessionDEdition): Bouton[] => inspecteurDeLaSession(s).flatMap((e) => (e.type === 'choix' || e.type === 'liste' ? e.valeurs : e.type === 'bouton' ? [e] : []));
const bouton = (s: SessionDEdition, id: string): Bouton => {
  const b = boutons(s).find((x) => x.id === id);
  if (!b) throw new Error(`bouton absent : ${id}`);
  return b;
};
const presser = (s: SessionDEdition, id: string) => jouerDansLEdition(s, bouton(s, id).jeu as object);
const niveauxOfferts = (s: SessionDEdition, carriere: string) => boutons(s).map((b) => b.id).filter((id) => id.startsWith(`carriere/${carriere}/niveau/`)).map((id) => Number(id.split('/').pop()));
const parcours = (s: SessionDEdition) => sceneEditee(s).entities[0].carrieres;

describe('l’éditeur propose les niveaux déclarés', () => {
  it('chaque carrière à ses niveaux, chacun ses Talents', () => {
    const s = ouverte({ [etude]: 2, [suite]: 4 });
    expect([niveauxOfferts(s, etude), niveauxOfferts(s, suite)]).toEqual([[1, 2, 3, 4, 5], [3, 4, 5]]);
    const talents = boutons(s).map((b) => b.id).filter((id) => id.startsWith(`carriere/${suite}/talents/`));
    expect(talents).toEqual([3, 4].map((n) => `carriere/${suite}/talents/${n}/${talentDe(`${suite}-${n}`)}`));
  });

  it('la carrière qui en prolonge une autre s’ajoute à son premier niveau, une fois le rang exigé au parcours', () => {
    const refus = expect.stringContaining('« Étude »');
    expect(bouton(ouverte({ [etude]: 1 }), `carriere/ajouter/${suite}`).refus).toEqual(refus);
    expect(bouton(ouverte({ [autre]: 4 }), `carriere/ajouter/${suite}`).refus).toEqual(refus);
    expect(parcours(presser(ouverte({ [etude]: 2 }), `carriere/ajouter/${suite}`))).toEqual({ [etude]: 2, [suite]: 3 });
    expect(parcours(presser(ouverte({ [etude]: 2 }), `carriere/ajouter/${autre}`))).toEqual({ [etude]: 2, [autre]: 1 });
  });

  it('le rang exigé ne se quitte pas tant qu’elle est au parcours', () => {
    const s = ouverte({ [etude]: 2, [suite]: 3 });
    expect([`carriere/${etude}/niveau/1`, `carriere/${etude}/niveau/3`, `carriere/${etude}/retirer`, `carriere/${suite}/retirer`].map((id) => !!bouton(s, id).refus)).toEqual([true, false, true, false]);
  });
});

it('la galerie montre une carrière qui en prolonge une autre à son premier niveau', () => {
  expect(pionDeCarriere(suite, CAT)).toMatchObject({ id: suite, libelle: suite, apparence: expect.anything() });
});

it('la galerie remonte toute la suite des carrières prolongées', () => {
  const fin = idDeFixture('career', 'fin-de-test');
  const cat = catalogueAvec({
    ...livre,
    'careers.json': [...livre['careers.json'], { ...livre['careers.json'][1], id: fin, label: fin, prolonge: { id: suite } }],
    'careerLevels.json': [...livre['careerLevels.json'], ...niveauxDeTest(fin, 4, 5)],
  });
  expect(pionDeCarriere(fin, cat)).toMatchObject({ id: fin, libelle: fin, apparence: expect.anything() });
});
