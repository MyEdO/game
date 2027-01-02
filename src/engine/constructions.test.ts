/** LES CONSTRUCTIONS D'UN LIEU (MyEdO/game#6075) : leur prix, ce qui empêche d'en bâtir une, celle que des penchants préfèrent. Lustria 86 ; ADE III 05 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { EtablissementCompte } from './croissances';
import {
  constructionPreferee,
  constructionsDebout,
  empechementDeBatir,
  prixDeLaConstruction,
  sommeDesConstructions,
  sortesABatir,
  type SiteDuChantier,
} from './constructions';

const CAT = catalogueDuProcessus();
const sorte = (id: string) => sortesABatir(CAT).find((x) => x.id === id)!;
const bati = (...ids: string[]) => ids.map((id) => ({ kind: { id } }) as EtablissementCompte);
const SITE: SiteDuChantier = { clos: false, peutClore: true, fleuve: false, postes: ['garnison'] };
const refus = (id: string, place: Parameters<typeof empechementDeBatir>[0], site: Partial<SiteDuChantier> = {}) => empechementDeBatir({ habitants: 800, ...place }, sorte(id), { ...SITE, ...site }, CAT);

describe('les constructions d’un lieu', () => {
  it('une construction coûte son prix, sinon le fret de son premier niveau au prix de l’importation', () => {
    expect(prixDeLaConstruction(sorte('auberge'), CAT)).toBe(155 * 240);
    expect(prixDeLaConstruction(sorte('fortification'), CAT), '80 points de Bois à une couronne').toBe(80 * 240);
  });

  it('un lieu n’en porte qu’une de chaque sorte, à sa Taille, au bord d’un fleuve, près de ce qu’elle exige', () => {
    expect(refus('auberge', { services: bati('auberge') })).toBe('dejaBati');
    expect([refus('temple', { taille: 1 }), refus('temple', { taille: 2 })]).toEqual(['lieuTropPetit', null]);
    expect([refus('quai', { taille: 2 }), refus('quai', { taille: 2 }, { fleuve: true })]).toEqual(['sansCoursDEau', null]);
    expect([refus('mine-seigneuriale', { taille: 1 }), refus('mine-seigneuriale', { taille: 1, services: bati('gisement') })]).toEqual(['sansCeQuIlFaut', null]);
  });

  it('ce qui renforce une enceinte la demande, ce qui clôt un lieu le veut ouvert, et des hommes se lèvent où leur poste en compte', () => {
    expect([refus('tour-de-guet', { taille: 1 }), refus('tour-de-guet', { taille: 1 }, { clos: true })]).toEqual(['sansMurs', null]);
    expect([refus('fortification', {}, { clos: true }), refus('fortification', {}, { peutClore: false }), refus('fortification', {})]).toEqual(['dejaClos', 'murSansPlace', null]);
    expect([refus('poste-du-guet', { taille: 2 }), refus('caserne', { taille: 2 })]).toEqual(['posteSansHommes', null]);
    expect([refus('auberge', { habitants: 0 }), refus('fontaine', { habitants: 0, taille: 1 }), refus('fortification', { habitants: 0 })], 'nul client, nul mécontent').toEqual(['sansHabitants', 'sansHabitants', null]);
  });

  it('les effets des constructions debout s’ajoutent, une fois par sorte ; un établissement d’une sorte qui ne se bâtit pas n’en a aucun', () => {
    const place = { taille: 3, services: [...bati('taverne', 'grenier'), ...bati('taverne', 'gisement')] };
    expect(constructionsDebout(place, CAT)).toHaveLength(2);
    expect([sommeDesConstructions(place, 'revenu', CAT), sommeDesConstructions(place, 'vivres', CAT)]).toEqual([sorte('taverne').construction.revenu, sorte('grenier').construction.vivres]);
  });

  it('des penchants préfèrent ce qui les sert, la moins chère à égalité ; ils n’ont rien à faire de ce qui les laisse froids', () => {
    const [taverne, auberge, caserne] = ['taverne', 'auberge', 'caserne'].map(sorte);
    expect(constructionPreferee([taverne, auberge, caserne], { commerce: 1 }, CAT)?.id, 'deux au commerce').toBe('auberge');
    expect(constructionPreferee([sorte('mur-d-enceinte'), caserne, taverne], { defense: 1 }, CAT)?.id).toBe('caserne');
    expect(constructionPreferee([taverne, auberge], { defense: 2 }, CAT)).toBeUndefined();
  });
});
