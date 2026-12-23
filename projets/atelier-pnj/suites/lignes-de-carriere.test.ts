// @vitest-environment jsdom
/** L'atelier devant une carrière à cinq niveaux et une carrière qui en prolonge une autre. MyEdO/game#5817 ; #7492 */
import { beforeEach, describe, expect, it } from 'vitest';
import { lignesJouablesDeTest, poserLesLignesJouables } from '../../../src/data/carriereDeTest.testkit';
import {
  brouillonDuPJ, carrieresOuvertes, competencesDuPersonnage, especesDeCreation, niveauxDeLaCarriere, selonLeBrouillon, talentsDeCarriereNonPris, type SceneEntity,
} from '../atelier';
import { ficheDuCodex } from '../listes';
import { choisir, cles, ecrite, gardes, page, POS, presser, recharger } from './page.testkit';

const lignes = lignesJouablesDeTest('humain');
const { etude, suite, autre, talentDe } = lignes;
poserLesLignesJouables(lignes);
beforeEach(() => localStorage.clear());

const ESPECE = 'humains-reiklander';
const ouverte = (id: string, avant?: Record<string, number>, ignorer = false) => carrieresOuvertes(ESPECE, ignorer, avant).some((c) => c.id === id);
const pnj = (carrieres: Record<string, number>): SceneEntity => ({ id: 'pnj', kind: 'personnage', pos: POS, creature: { id: 'humain' }, carrieres });

describe('les niveaux déclarés', () => {
  it('se proposent tous, et eux seuls', () => {
    expect([etude, suite, autre].map((c) => niveauxDeLaCarriere(c).map((n) => n.niveau))).toEqual([[1, 2, 3, 4, 5], [3, 4, 5], [1, 2, 3, 4]]);
  });

  it('une carrière qui en prolonge une autre ne s’ouvre qu’après elle, à son rang', () => {
    expect([ouverte(etude), ouverte(suite), ouverte(suite, {}, true), ouverte(suite, { [etude]: 1 }), ouverte(suite, { [etude]: 2 })]).toEqual([true, false, false, false, true]);
  });

  it('les Talents non pris se rangent au rang de leur niveau', () => {
    const deSuite = talentsDeCarriereNonPris({ ...pnj({ [etude]: 2, [suite]: 4 }), talentsDeCarriere: { [suite]: [{ id: talentDe(`${suite}-3`) }, { id: talentDe(`${suite}-4`) }] } }).filter((n) => n.carriere === suite);
    expect(deSuite.map((n) => [n.niveau, n.libelle])).toEqual([[3, 'Rang 3'], [4, 'Rang 4']]);
  });

  it('la fiche d’une carrière montre les Niveaux demandés par leur rang, sans leurs alternatifs', () => {
    const titres = (id: string, niveaux: number[]) => [ficheDuCodex('careers', id, niveaux)!.sections ?? []].flat().map((x) => x.titre.replace(/.*(Rang \d|Variante).*/, '$1'));
    expect([titres(suite, [3, 4]), titres(etude, [2, 3])]).toEqual([['Rang 3', 'Rang 4'], ['Rang 2', 'Rang 3']]);
  });

  it('les Compétences prolongées restent de carrière', () => {
    const deCarriere = competencesDuPersonnage(pnj({ [etude]: 2, [suite]: 3 }))!.filter((c) => c.deCarriere).map((c) => c.id);
    expect(deCarriere).toEqual(expect.arrayContaining(lignes.livre['skills.json'].map((s) => s.id)));
  });
});

describe('la page', () => {
  /** La page d'un PNJ de carrière à `etude` au Niveau 2, né du geste `naissance` s'il est donné. */
  const depart = (naissance?: 'auHasard') => {
    const racine = page();
    if (naissance) presser(racine, naissance);
    choisir(racine, 'profil', 'humain');
    presser(racine, 'mode', 'carriere');
    choisir(racine, 'carriere', etude);
    choisir(racine, 'niveau', '2');
    return racine;
  };

  it('pose la carrière suivante à son premier niveau', () => {
    const racine = depart();
    presser(racine, 'ajouterCarriere');
    choisir(racine, 'carriere', suite, { rang: 1 });
    expect(ecrite(racine).carrieres).toEqual({ [etude]: 2, [suite]: 3 });
    expect(cles(racine, 'carriere')).not.toContain(suite);
  });

  it('le PNJ au hasard à sa carrière figée garde le parcours qu’elle prolonge, à un niveau qu’elle déclare', () => {
    const racine = depart('auHasard');
    presser(racine, 'ajouterCarriere');
    choisir(racine, 'carriere', suite, { rang: 1 });
    presser(racine, 'cadenas', 'carriere');
    presser(racine, 'unAutre');
    const { [etude]: rang, [suite]: niveau, ...reste } = ecrite(racine).carrieres!;
    expect([rang, reste]).toEqual([2, {}]);
    expect([3, 4]).toContain(niveau);
  });
});

describe('le PNJ créé façon PJ dans une carrière qui en prolonge une autre', () => {
  const PARCOURS = { [etude]: 2, [suite]: 3 };
  /** La page d'un PNJ façon PJ au parcours `PARCOURS`. */
  const depart = () => {
    const racine = page();
    presser(racine, 'mode', 'heros');
    choisir(racine, 'espece', ESPECE);
    choisir(racine, 'carriere', etude);
    choisir(racine, 'niveau', '2');
    presser(racine, 'ajouterCarriere');
    choisir(racine, 'carriere', suite, { rang: 1 });
    return racine;
  };
  const message = (racine: HTMLElement) => racine.querySelector('[role=status]')?.textContent?.trim() ?? '';

  it('gardé puis rechargé, reprend sa création sans rien dire', () => {
    expect(ecrite(depart()).heros!.carrieres).toEqual(PARCOURS);
    const racine = recharger();
    expect(message(racine)).toBe('');
    expect(gardes()[0]).toMatchObject({ brouillon: { careerId: etude }, entite: { heros: { carrieres: PARCOURS } } });
  });

  it('d’une autre espèce ouverte, garde son parcours ; d’une autre première carrière, perd celle que rien ne porte plus', () => {
    const ent = ecrite(depart());
    const autreEspece = especesDeCreation().map((s) => s.id).find((id) => id !== ESPECE && carrieresOuvertes(id, false, { [etude]: 2 }).some((c) => c.id === suite))!;
    const suivre = (espece: string, carriere: string) => selonLeBrouillon(ent, { brouillon: brouillonDuPJ(ESPECE, etude, 3) }, { brouillon: brouillonDuPJ(espece, carriere, 3) }).heros!;
    expect(suivre(autreEspece, etude)).toMatchObject({ species: { id: autreEspece }, carrieres: PARCOURS });
    expect(suivre(ESPECE, autre).carrieres).toEqual({ [autre]: 1 });
  });

  it('sous le rang exigé, se refuse en nommant la carrière prolongée et son rang', () => {
    const racine = depart();
    choisir(racine, 'niveau', '1', { rang: 0 });
    expect(message(racine)).toBe(`Fiche refusée : ${suite}, la carrière « ${suite} » exige, avant elle au parcours, « ${etude} » au Niveau 2.`);
    expect(ecrite(racine).heros!.carrieres).toEqual(PARCOURS);
  });
});
