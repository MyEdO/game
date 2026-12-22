// @vitest-environment jsdom
/** Les bases du PNJ dans la saisie de l'atelier : le segment des bases et la glose de celle choisie en tête du seul
 *  onglet Origine, qui ne montre que les blocs et les champs de la base choisie ; aucun bloc ne
 *  paraît pour seulement dire qu'il est sans objet ; l'onglet Identité porte les champs de l'identité. MyEdO/game#6541 */
import { beforeEach, describe, expect, it } from 'vitest';
import { careersForSpecies, entreeDe, especesOffertes, newDraft } from '../../../src/noyau';
import { profilsDuBestiaire } from '../atelier';
import { LONGUEURS, SORTES_DE_DESCRIPTIONS } from '../../../src/hote/ficheDePnj';
import { cat, choisir, cles, page, presser } from './page.testkit';

beforeEach(() => localStorage.clear());

/** Un profil du bestiaire d'une espèce ouverte à des carrières. */
const profilDEspece = profilsDuBestiaire().find((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0)).find((s) => s.id === cle || s.refChar === cle);
  return sp && careersForSpecies(sp, false, cat).length;
})!.id;

/** Les onglets des réglages. */
const ONGLETS = ['identite', 'caracteristiques', 'talents', 'equipement', 'magie', 'origine'];
/** Les intertitres des blocs de la saisie. */
const blocs = (racine: HTMLElement) => [...racine.querySelectorAll('.atelier-gauche .zone-corps .bloc > .rub')].map((r) => r.textContent);
/** Les gestes de l'onglet Origine qui ne sont pas ceux de toute base. */
const GESTES_DE_BASE = ['profil', 'espece', 'ignorer', 'carriere', 'niveau', 'ajouterCarriere', 'talentsDeCarriere', 'retirer', 'aide', 'ajouterGabarit'] as const;
/** Les gestes de `GESTES_DE_BASE` que montre l'onglet courant de la saisie, champ, bouton ou liste à choisir. */
const gestes = (racine: HTMLElement) => GESTES_DE_BASE.filter((a) => racine.querySelector(`.atelier-gauche .zone-corps [data-a="${a}"]`)
  || [...racine.querySelectorAll<HTMLElement>('.atelier-gauche .zone-corps .liste-a-choisir')].some((l) => l.dataset.attrs!.includes(`data-a="${a}"`)));
/** La base en tête de la saisie : la base choisie et sa glose ; `undefined` sans elle. */
function enTete(racine: HTMLElement): [string, string] | undefined {
  const base = racine.querySelector('.atelier-gauche .zone-corps > .base-du-pnj:first-child');
  return base ? [base.querySelector('button[data-a="mode"][aria-pressed="true"]')!.textContent!, base.querySelector('.glose')!.textContent!] : undefined;
}

describe('les bases du PNJ', () => {
  it('chaque base ne montre dans l’onglet Origine que ses blocs et ses champs', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const vus = (['profil', 'carriere', 'heros', 'statbloc'] as const).map((mode) => {
      presser(racine, 'mode', mode);
      presser(racine, 'onglet', 'origine');
      return [mode, blocs(racine), gestes(racine), !!racine.querySelector('.atelier-gauche .zone-corps .cadenas')];
    });
    expect(vus).toEqual([
      ['profil', ['Profil', 'Variation', 'Aides de création', 'Gabarits de créature'], ['profil', 'aide', 'ajouterGabarit'], false],
      ['carriere', ['Profil et carrière', 'Variation'], ['profil', 'espece', 'ignorer', 'carriere', 'niveau', 'ajouterCarriere', 'talentsDeCarriere'], false],
      ['heros', ['Espèce et carrière'], ['espece', 'ignorer', 'carriere', 'niveau', 'ajouterCarriere', 'retirer'], false],
      ['statbloc', ['Profil', 'Variation', 'Aides de création', 'Gabarits de créature'], ['profil', 'aide', 'ajouterGabarit'], false],
    ]);
  });

  it('un Talent de carrière choisi part avec sa carrière, quelle que soit la base qui la quitte (#7507)', () => {
    for (const quitter of ['heros', 'statbloc', 'profil', 'autre'] as const) {
      const racine = page();
      choisir(racine, 'profil', profilDEspece);
      presser(racine, 'mode', 'carriere');
      presser(racine, 'onglet', 'talents');
      racine.querySelector<HTMLElement>('.atelier-gauche .zone-corps [data-a="talentDeCarriere"]')!.click();
      presser(racine, 'onglet', 'origine');
      if (quitter === 'autre') choisir(racine, 'carriere', cles(racine, 'carriere').pop()!);
      else presser(racine, 'mode', quitter);
      expect(racine.querySelector('.atelier-droite .fiche-de-pnj'), quitter).not.toBeNull();
      expect(racine.querySelector('.message')!.textContent, quitter).toBe('');
    }
  });

  it('la base choisie et sa glose en tête d’Origine, et là seulement', () => {
    const racine = page();
    presser(racine, 'mode', 'carriere');
    const vus = ONGLETS.map((k) => {
      presser(racine, 'onglet', k);
      return [k, enTete(racine)];
    });
    const base = ['Carrière', 'Un profil du bestiaire qui gagne les Niveaux d’une ou de plusieurs carrières.'];
    expect(vus).toEqual([
      ['identite', undefined], ['caracteristiques', undefined], ['talents', undefined], ['equipement', undefined], ['magie', undefined], ['origine', base],
    ]);
  });

  it('sous aucune base ni aucun onglet un bloc ne paraît pour seulement dire qu’il est sans objet', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const vides = (['profil', 'carriere', 'heros', 'statbloc'] as const).flatMap((mode) => {
      presser(racine, 'mode', mode);
      return ONGLETS.flatMap((k) => {
        presser(racine, 'onglet', k);
        return [...racine.querySelectorAll('.atelier-gauche .zone-corps .bloc')].filter((b) => [...b.children].every((c) => c.matches('.rub, .glose, p.message'))).map((b) => `${mode} ${k} ${b.querySelector('.rub')?.textContent}`);
      });
    });
    expect(vides).toEqual([]);
  });

  it('l’onglet Identité porte les champs de l’identité, qu’Origine n’a pas ; ce que la fiche imprime se règle sous elle', () => {
    const racine = page();
    presser(racine, 'onglet', 'origine');
    const champs = ['nom', 'tirerNom', 'sexe', 'sousTitre', 'apparence', 'tirerApparence', 'description', 'notes'];
    const presents = () => champs.filter((a) => racine.querySelector(`.atelier-gauche .zone-corps [data-a="${a}"]`));
    const peuple = () => [...racine.querySelectorAll<HTMLElement>('.atelier-gauche .zone-corps .liste-a-choisir')].some((l) => l.dataset.attrs!.includes('data-a="peuple"'));
    expect([presents(), peuple()]).toEqual([[], false]);
    presser(racine, 'onglet', 'identite');
    expect([blocs(racine), presents(), peuple()]).toEqual([['Identité'], champs, true]);
    expect([...racine.querySelectorAll<HTMLElement>('.options-de-la-fiche [data-a]')].map((x) => [x.dataset.a, x.dataset.k].filter(Boolean).join(' '))).toEqual([
      'apparenceDansLEncadre', 'notesDansLEncadre', 'bourseDansLEncadre', ...SORTES_DE_DESCRIPTIONS.map(([k]) => `descriptionDe ${k}`), ...LONGUEURS.map(([k]) => `longueur ${k}`),
    ]);
  });
});
