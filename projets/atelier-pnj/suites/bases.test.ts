// @vitest-environment jsdom
/** Les bases du PNJ dans la saisie de l'atelier : le segment des bases et la glose de celle choisie en tête de chaque
 *  onglet hors de l'encadré ; l'onglet Base ne montre que les blocs et les champs de la base choisie ; aucun bloc ne
 *  paraît pour seulement dire qu'il est sans objet ; l'onglet Identité porte les champs de l'identité. MyEdO/game#6541 */
import { beforeEach, describe, expect, it } from 'vitest';
import { careersForSpecies, entreeDe, especesOffertes, newDraft } from '../../../src/noyau';
import { profilsDuBestiaire } from '../atelier';
import { cat, choisir, page, presser } from './page.testkit';

beforeEach(() => localStorage.clear());

/** Un profil du bestiaire d'une espèce ouverte à des carrières. */
const profilDEspece = profilsDuBestiaire().find((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0)).find((s) => s.id === cle || s.refChar === cle);
  return sp && careersForSpecies(sp, false, cat).length;
})!.id;

/** Les onglets de la saisie, l'encadré compris. */
const ONGLETS = ['base', 'identite', 'caracteristiques', 'talents', 'equipement', 'magie', 'encadre'];
/** Les intertitres des blocs de la saisie. */
const blocs = (racine: HTMLElement) => [...racine.querySelectorAll('.saisie .bloc > .rub')].map((r) => r.textContent);
/** Les gestes de l'onglet Base qui ne sont pas ceux de toute base. */
const GESTES_DE_BASE = ['profil', 'espece', 'ignorer', 'carriere', 'niveau', 'ajouterCarriere', 'talentsDeCarriere', 'retirer', 'aide', 'ajouterGabarit'] as const;
/** Les gestes de `GESTES_DE_BASE` que montre l'onglet courant de la saisie, champ, bouton ou liste à choisir. */
const gestes = (racine: HTMLElement) => GESTES_DE_BASE.filter((a) => racine.querySelector(`.saisie [data-a="${a}"]`)
  || [...racine.querySelectorAll<HTMLElement>('.saisie .liste-a-choisir')].some((l) => l.dataset.attrs!.includes(`data-a="${a}"`)));
/** La base en tête de la saisie : la base choisie et sa glose ; `undefined` sans elle. */
function enTete(racine: HTMLElement): [string, string] | undefined {
  const base = racine.querySelector('.saisie > .fond > .base-du-pnj:first-child');
  return base ? [base.querySelector('button[data-a="mode"][aria-pressed="true"]')!.textContent!, base.querySelector('.glose')!.textContent!] : undefined;
}

describe('les bases du PNJ', () => {
  it('chaque base ne montre dans l’onglet Base que ses blocs et ses champs', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const vus = (['profil', 'carriere', 'heros', 'statbloc'] as const).map((mode) => {
      presser(racine, 'mode', mode);
      presser(racine, 'onglet', 'base');
      return [mode, blocs(racine), gestes(racine), !!racine.querySelector('.saisie .cadenas-de-carriere')];
    });
    expect(vus).toEqual([
      ['profil', ['Profil', 'Aides de création', 'Gabarits de créature'], ['profil', 'aide', 'ajouterGabarit'], false],
      ['carriere', ['Profil et carrière'], ['profil', 'espece', 'ignorer', 'carriere', 'niveau', 'ajouterCarriere', 'talentsDeCarriere'], true],
      ['heros', ['Espèce et carrière'], ['espece', 'ignorer', 'carriere', 'niveau', 'ajouterCarriere', 'retirer'], true],
      ['statbloc', ['Profil', 'Aides de création', 'Gabarits de créature'], ['profil', 'aide', 'ajouterGabarit'], false],
    ]);
  });

  it('la base choisie et sa glose en tête de chaque onglet, hors de l’encadré', () => {
    const racine = page();
    presser(racine, 'mode', 'carriere');
    const vus = ONGLETS.map((k) => {
      presser(racine, 'onglet', k);
      return [k, enTete(racine)];
    });
    const base = ['PNJ de carrière', 'Un profil du bestiaire qui gagne les Niveaux d’une ou de plusieurs carrières.'];
    expect(vus).toEqual([
      ['base', base], ['identite', base], ['caracteristiques', base], ['talents', base], ['equipement', base], ['magie', base], ['encadre', undefined],
    ]);
  });

  it('sous aucune base ni aucun onglet un bloc ne paraît pour seulement dire qu’il est sans objet', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const vides = (['profil', 'carriere', 'heros', 'statbloc'] as const).flatMap((mode) => {
      presser(racine, 'mode', mode);
      return ONGLETS.flatMap((k) => {
        presser(racine, 'onglet', k);
        return [...racine.querySelectorAll('.saisie .bloc')].filter((b) => [...b.children].every((c) => c.matches('.rub, .glose, p.message'))).map((b) => `${mode} ${k} ${b.querySelector('.rub')?.textContent}`);
      });
    });
    expect(vides).toEqual([]);
  });

  it('l’onglet Identité porte les champs de l’identité, que l’onglet Base n’a pas', () => {
    const racine = page();
    const champs = ['nom', 'tirerNom', 'sexe', 'sousTitre', 'apparence', 'tirerApparence', 'apparenceDansLEncadre', 'description', 'notes', 'notesDansLEncadre', 'rencontre'];
    const presents = () => champs.filter((a) => racine.querySelector(`.saisie [data-a="${a}"]`));
    const peuple = () => [...racine.querySelectorAll<HTMLElement>('.saisie .liste-a-choisir')].some((l) => l.dataset.attrs!.includes('data-a="peuple"'));
    expect([presents(), peuple()]).toEqual([[], false]);
    presser(racine, 'onglet', 'identite');
    expect([blocs(racine), presents(), peuple()]).toEqual([['Identité'], champs, true]);
  });
});
