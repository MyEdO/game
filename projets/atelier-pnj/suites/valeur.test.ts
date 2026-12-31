// @vitest-environment jsdom
/** La fiche montre sous le nom la valeur du PNJ que rend le noyau (`valeurDuCombattant`), sur ses quatre corps : profil
 *  du bestiaire, PNJ de carrière, façon PJ, statbloc. MyEdO/game#6552 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { sansInsecables } from '../../../src/lib/insecables.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, especesOffertes, newDraft } from '../../../src/noyau';
import { profilsDuBestiaire, valeurDuPersonnage } from '../atelier';
import { cat, choisir, ecrite, page, presser } from './page.testkit';

/** Un profil du bestiaire dont l'apparence désigne une espèce ouverte à des carrières, cette espèce et sa première carrière. */
const [profilDEspece, espece] = profilsDuBestiaire().flatMap((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0)).find((s) => s.id === cle || s.refChar.id === cle);
  return sp && careersForSpecies(sp, false, cat).length ? [[p.id, sp] as const] : [];
})[0];
const [premiere] = careersForSpecies(espece, false, cat);

beforeEach(() => localStorage.clear());

describe('la valeur sous le nom', () => {
  it.each([
    ['profil', () => {}],
    ['carriere', (racine: HTMLElement) => { choisir(racine, 'espece', espece.id); choisir(racine, 'carriere', premiere.id); presser(racine, 'ajouterCarriere'); }],
    ['heros', (racine: HTMLElement) => { choisir(racine, 'espece', espece.id); choisir(racine, 'carriere', premiere.id); }],
    ['statbloc', () => {}],
  ] as const)('%s : la valeur que rend le noyau', (mode, gestes) => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    presser(racine, 'mode', mode);
    gestes(racine);
    const valeur = valeurDuPersonnage(ecrite(racine));
    expect(valeur).toBeGreaterThan(0);
    expect(sansInsecables(racine.querySelector('.gs-personnages header p')!.textContent!)).toMatch(new RegExp(`Force au combat ${sansInsecables(Math.round(valeur!).toLocaleString('fr-FR'))} PX$`));
  });
});
