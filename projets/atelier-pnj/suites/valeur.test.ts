// @vitest-environment jsdom
/** L'encadré montre la valeur du PNJ que rend le noyau (`valeurDuCombattant`), en une ligne, sur ses quatre corps : profil
 *  du bestiaire, PNJ de carrière, façon PJ, statbloc. MyEdO/game#6552 */
import { beforeEach, describe, expect, it } from 'vitest';
import { careersForSpecies, entreeDe, especesOffertes, newDraft } from '../../../src/noyau';
import { profilsDuBestiaire, valeurDuPersonnage } from '../atelier';
import { cat, choisir, ecrite, page, presser } from './page.testkit';

/** Un profil du bestiaire dont l'apparence désigne une espèce ouverte à des carrières, cette espèce et sa première carrière. */
const [profilDEspece, espece] = profilsDuBestiaire().flatMap((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0)).find((s) => s.id === cle || s.refChar === cle);
  return sp && careersForSpecies(sp, false, cat).length ? [[p.id, sp] as const] : [];
})[0];
const [premiere] = careersForSpecies(espece, false, cat);

beforeEach(() => localStorage.clear());

/** Les lignes de valeur de l'encadré, chacune en son libellé et sa valeur (`ligne`, `hotes/kit/textes.ts`). */
const ligne = (racine: HTMLElement) => [...racine.querySelectorAll('.atelier-droite .fiche [data-section="valeur"] [data-primitive="ligne"]')]
  .map((x) => [x.querySelector('.rub')?.textContent, x.querySelector('.valeur.nombre')?.textContent]);

describe('la valeur dans l’encadré', () => {
  it.each([
    ['profil', () => {}],
    ['carriere', (racine: HTMLElement) => { choisir(racine, 'espece', espece.id); choisir(racine, 'carriere', premiere.id); presser(racine, 'ajouterCarriere'); }],
    ['heros', (racine: HTMLElement) => { choisir(racine, 'espece', espece.id); choisir(racine, 'carriere', premiere.id); }],
    ['statbloc', () => {}],
  ] as const)('%s : une ligne, la valeur que rend le noyau', (mode, gestes) => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', mode);
    gestes(racine);
    const valeur = valeurDuPersonnage(ecrite(racine));
    expect(valeur).toBeGreaterThan(0);
    expect(ligne(racine)).toEqual([['Valeur', String(Math.round(valeur!))]]);
  });
});
