// @vitest-environment jsdom
/** Les bases du PNJ dans la saisie de l'atelier : le segment des bases et la glose de celle choisie en tête du seul
 *  onglet Origine, qui ne montre que les blocs et les champs de la base choisie ; aucun bloc ne
 *  paraît pour seulement dire qu'il est sans objet ; l'onglet Identité porte les champs de l'identité. MyEdO/game#6541 */
import { careersForSpecies } from '../../../src/data/schemas/catalogue/carrieresAleatoires';
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, especesOffertes, newDraft } from '../../../src/noyau';
import { avecApparenceTiree, figureDuPersonnage, personnageDuProfil, profilsDuBestiaire } from '../atelier';
import { LONGUEURS, SANS_COMPLEMENT, sortesDecrites, termeDuCodex } from '../../../src/hote/ficheDePnj';
import { cat, choisir, cles, ecrite, ficheDuNoyau, page, presser } from './page.testkit';

beforeEach(() => localStorage.clear());

/** Un profil du bestiaire d'une espèce ouverte à des carrières. */
const profilDEspece = profilsDuBestiaire().find((p) => {
  const cle = entreeDe('creatures', p.id, cat)?.appearance?.species;
  const sp = especesOffertes(newDraft(0)).find((s) => s.id === cle || s.refChar.id === cle);
  return sp && careersForSpecies(sp, false, cat).length;
})!.id;

/** Les onglets des réglages. */
const ONGLETS = ['identite', 'caracteristiques', 'talents', 'equipement', 'magie', 'origine'];
/** Les intertitres des blocs de la saisie. */
const blocs = (racine: HTMLElement) => [...racine.querySelectorAll('.gs-saisie .gs-corps .bloc > .rub')].map((r) => r.textContent);
/** Les gestes de l'onglet Origine qui ne sont pas ceux de toute base. */
const GESTES_DE_BASE = ['profil', 'espece', 'ignorer', 'carriere', 'niveau', 'ajouterCarriere', 'talentsDeCarriere', 'retirer', 'aide', 'ajouterGabarit'] as const;
/** Les gestes de `GESTES_DE_BASE` que montre l'onglet courant de la saisie, champ, bouton ou liste à choisir. */
const gestes = (racine: HTMLElement) => GESTES_DE_BASE.filter((a) => racine.querySelector(`.gs-saisie .gs-corps [data-a="${a}"]`)
  || [...racine.querySelectorAll<HTMLElement>('.gs-saisie .gs-corps .liste-a-choisir')].some((l) => l.dataset.attrs!.includes(`data-a="${a}"`)));
/** La base en tête de la saisie : la base choisie et sa glose ; `undefined` sans elle. */
function enTete(racine: HTMLElement): [string, string] | undefined {
  const base = racine.querySelector('.gs-saisie .gs-corps > .base-du-pnj:first-child');
  return base ? [base.querySelector('button[data-a="mode"][aria-pressed="true"]')!.textContent!, base.querySelector('.glose')!.textContent!] : undefined;
}

describe('les bases du PNJ', () => {
  it('chaque base ne montre dans l’onglet Origine que ses blocs et ses champs', () => {
    const racine = page();
    choisir(racine, 'profil', profilDEspece);
    const vus = (['profil', 'carriere', 'heros', 'statbloc'] as const).map((mode) => {
      presser(racine, 'mode', mode);
      presser(racine, 'onglet', 'origine');
      return [mode, blocs(racine), gestes(racine), !!racine.querySelector('.gs-saisie .gs-corps .cadenas')];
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
      racine.querySelector<HTMLElement>('.gs-saisie .gs-corps [data-a="talentDeCarriere"]')!.click();
      presser(racine, 'onglet', 'origine');
      if (quitter === 'autre') choisir(racine, 'carriere', cles(racine, 'carriere').pop()!);
      else presser(racine, 'mode', quitter);
      expect(racine.querySelector('.gs-personnages .fautes'), quitter).toBeNull();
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
        return [...racine.querySelectorAll('.gs-saisie .gs-corps .bloc')].filter((b) => [...b.children].every((c) => c.matches('.rub, .glose, p.message'))).map((b) => `${mode} ${k} ${b.querySelector('.rub')?.textContent}`);
      });
    });
    expect(vides).toEqual([]);
  });

  it('l’onglet Identité porte les champs de l’identité, qu’Origine n’a pas ; ce qui s’imprime se règle à l’impression, de ce que le personnage a seulement', () => {
    const racine = page();
    presser(racine, 'onglet', 'origine');
    const champs = ['nom', 'tirerNom', 'sexe', 'sousTitre', 'apparence', 'tirerApparence', 'description', 'notes'];
    const presents = () => champs.filter((a) => racine.querySelector(`.gs-saisie .gs-corps [data-a="${a}"]`));
    const peuple = () => [...racine.querySelectorAll<HTMLElement>('.gs-saisie .gs-corps .liste-a-choisir')].some((l) => l.dataset.attrs!.includes('data-a="peuple"'));
    expect([presents(), peuple()]).toEqual([[], false]);
    presser(racine, 'onglet', 'identite');
    expect([blocs(racine), presents(), peuple()]).toEqual([[], champs, true]);
    const options = () => {
      presser(racine, 'sortirLaFiche');
      const lues = [...racine.querySelectorAll<HTMLElement>('.sortie-de-la-fiche :is(input, .segments button)[data-a]')].map((x) => [x.dataset.a, x.dataset.k].filter(Boolean).join(' '));
      presser(racine, 'fermerDialogue');
      return lues;
    };
    const decrites = [...sortesDecrites(ficheDuNoyau(ecrite(racine)), { ...SANS_COMPLEMENT, lire: (r) => termeDuCodex(r, cat) }).map((k) => `descriptionDe ${k}`), ...LONGUEURS.map(([k]) => `longueur ${k}`)];
    expect(options()).toEqual(['bourseDansLEncadre', ...decrites]);
    choisir(racine, 'apparence', 'Borgne');
    choisir(racine, 'notes', 'Note de test');
    expect(options()).toEqual(['apparenceDansLEncadre', 'notesDansLEncadre', 'bourseDansLEncadre', ...decrites]);
  });

  it('les cheveux et les yeux tirés sont ceux de la figurine ; une rangée « Au choix » n’en écrit rien (MyEdO/game#7945)', () => {
    const tirees = Array.from({ length: 300 }, (_, graine) => avecApparenceTiree(personnageDuProfil(profilDEspece), graine)!);
    for (const { ent } of tirees) for (const [ou, { id }] of Object.entries(ent.appearance!.couleurs!)) expect(figureDuPersonnage(ent)!.portee!.palette).toMatchObject({ [ou]: entreeDe('materials', id, cat)!.couleur });
    expect(new Set(tirees.map(({ ent }) => ent.appearance!.couleurs!.cheveux?.id)).size).toBeGreaterThan(1);
    expect(tirees.filter(({ apparence }) => /choix/.test(apparence))).toEqual([]);
  });
});
