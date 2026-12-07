// @vitest-environment jsdom
/** La rencontre de deux camps de PNJ de l'atelier, sans héros : jouée par la capacité commune de combat jusqu'à son
 *  issue, chaque pas posé dans les pions ; composée et lancée depuis la page, rejouée, puis la main rendue à l'atelier
 *  avec ses camps, gardés au rechargement (MyEdO/game#5817). MyEdO/game#5706 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combatOuvert, gisant, pionsDu, poserLePas } from '../../../hotes/pions/ecranDeCombat';
import {
  auProfil,
  auStatblocDuProfil,
  carrieresOuvertes,
  especeDuPersonnage,
  jouerLaRencontre,
  personnageDuProfil,
  profilsDuBestiaire,
  survivantsDeLaRencontre,
  type CampsDeLaRencontre,
  type SceneEntity,
} from '../atelier';
import { isOutOfAction } from '../../../src/noyau';
import { ecrireLeDocument } from '../mesPnj';
import { cat, GRAINE, gardes, page, presser, recharger } from './page.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/kit/ecranDeJsdom.testkit';
import { GESTE_DU_RECIT } from '../../../hotes/pions/ecranDeCombat.testkit';

const profils = profilsDuBestiaire();
/** Un profil du bestiaire dont l'espèce ouvre des carrières. */
const humanoide = profils.find((p) => {
  const espece = especeDuPersonnage(personnageDuProfil(p.id));
  return espece !== undefined && carrieresOuvertes(espece, false).length > 0;
})!.id;
const premiereCarriere = carrieresOuvertes(especeDuPersonnage(personnageDuProfil(humanoide))!, false)[0].id;

/** Un PNJ de chaque sorte : statbloc, profil du bestiaire, PNJ de carrière. */
const STATBLOC = auStatblocDuProfil(personnageDuProfil(profils[0].id, 'pnj-statbloc'), profils[0].id);
const PROFIL = personnageDuProfil(profils[Math.floor(profils.length / 2)].id, 'pnj-profil');
const CARRIERE = auProfil(personnageDuProfil(humanoide, 'pnj-carriere'), humanoide, { [premiereCarriere]: 1 });
const CAMPS: CampsDeLaRencontre = { allies: [CARRIERE, STATBLOC], ennemis: [PROFIL, PROFIL] };

describe('une rencontre de l’atelier, deux camps de PNJ sans héros, rejouée dans les pions', () => {
  it('jouée jusqu’à son issue ; chaque pas posé ; au premier, les deux camps présents, chaque PNJ dans son camp ; au dernier, les vaincus gisants ou sortis ; les survivants des deux camps lus dans l’issue, tels que le dernier pas les montre', () => {
    const issue = jouerLaRencontre(CAMPS, GRAINE);
    expect(issue.issue, 'à cette graine, le camp allié tombe').toBe('defaite');
    const conteneur = document.createElement('div');
    for (const pas of issue.pas) {
      poserLePas(conteneur, pas);
      expect([...conteneur.querySelectorAll<HTMLElement>('.pion')].map((el) => el.dataset.id).sort()).toEqual(pionsDu(pas).map((c) => c.id).sort());
    }
    const [premier] = issue.pas;
    const camps = (camp: string) => premier.plateau.filter((c) => c.camp === camp).length;
    expect([camps('heros'), camps('ennemi')], 'au premier pas, un camp manque ou un PNJ est hors de son camp').toEqual([CAMPS.allies.length, CAMPS.ennemis.length]);
    const dernier = issue.pas[issue.pas.length - 1];
    const vaincus = dernier.plateau.filter((c) => (issue.issue === 'victoire' ? c.camp !== 'heros' : c.camp === 'heros'));
    expect(vaincus.length, 'au dernier pas, le camp vaincu est absent').toBe(issue.issue === 'victoire' ? CAMPS.ennemis.length : CAMPS.allies.length);
    const dessin = (id: string) => conteneur.querySelector(`.pion[data-id="${id}"]`)!.classList;
    for (const c of vaincus) {
      expect(c.horsCombat || gisant(c), `${c.nom} reste dans la rencontre`).toBe(true);
      expect([dessin(c.id).contains('gisant'), dessin(c.id).contains('sorti')], c.nom).toEqual([!c.sorti, c.sorti]);
    }
    const survivants = survivantsDeLaRencontre(issue);
    expect(survivants.allies, 'un allié debout après la défaite').toEqual([]);
    expect(survivants.ennemis.length, 'aucun ennemi debout après la défaite').toBeGreaterThan(0);
    const debout = issue.combattants.filter((c) => c.kind === 'ennemi' && !isOutOfAction(c, cat));
    expect(survivants.ennemis.map((s) => [s.nom, ...s.blessures]), 'un survivant ennemi s’écarte de son combattant (deux PNJ d’un camp peuvent porter le même nom)')
      .toEqual(debout.map((c) => [c.label, c.wounds.current, c.wounds.max]));
    const parId = <T extends { id: string }>(l: readonly T[]) => [...l].sort((a, b) => a.id.localeCompare(b.id));
    expect(parId(issue.combattants).map((c) => [c.id, c.wounds.current, c.wounds.max, !!c.outOfRencontre]), 'l’issue s’écarte de l’état du jeu au dernier pas')
      .toEqual(parId(dernier.plateau).map((c) => [c.id, ...c.pb, c.sorti]));
  }, 60_000);
});

describe('la rencontre composée et lancée depuis la page', () => {
  poserLEcranDeJsdom();

  beforeEach(() => localStorage.clear());

  /** La page dont Mes PNJ gardent `pnj`, dans cet ordre, son dialogue ouvert. */
  const pageAvec = (pnj: readonly SceneEntity[]) => {
    const racine = page(ecrireLeDocument(pnj.map((entite) => ({ entite }))));
    presser(racine, 'voirMesPnj');
    return racine;
  };
  /** Presse le bouton qui range le PNJ gardé de rang `i` dans le camp `camp`. */
  const auCamp = (racine: HTMLElement, camp: keyof CampsDeLaRencontre, i: number) =>
    racine.querySelector<HTMLElement>(`button[data-a="auCamp"][data-camp="${camp}"][data-i="${i}"]`)!.click();
  const engages = (racine: HTMLElement, camp: keyof CampsDeLaRencontre) => racine.querySelectorAll(`.camps .camp[data-camp="${camp}"] .engage`).length;
  const lancer = (racine: HTMLElement) => racine.querySelector<HTMLButtonElement>('button[data-a="lancer"]')!;

  it('un camp vide : le bouton inactif, et l’écran dit pourquoi ; un PNJ retiré de son camp', () => {
    const racine = pageAvec([STATBLOC, PROFIL]);
    expect([lancer(racine).disabled, racine.querySelector('.refus-de-lancer')?.textContent]).toEqual([true, 'Ajoutez au moins un PNJ à chaque camp pour lancer la rencontre.']);
    auCamp(racine, 'allies', 0);
    expect([lancer(racine).disabled, racine.querySelector('.refus-de-lancer')?.textContent]).toEqual([true, 'Ajoutez au moins un PNJ aux ennemis pour lancer la rencontre.']);
    auCamp(racine, 'ennemis', 1);
    auCamp(racine, 'ennemis', 1);
    expect([lancer(racine).disabled, racine.querySelector('.refus-de-lancer'), engages(racine, 'ennemis')]).toEqual([false, null, 2]);
    racine.querySelector<HTMLElement>('button[data-a="retirerDuCamp"][data-camp="ennemis"][data-r="0"]')!.click();
    expect(engages(racine, 'ennemis')).toBe(1);
  });

  it('ses camps rouverts au rechargement, tels que composés ; un PNJ ouvert puis regardé garde son camp', () => {
    const racine = pageAvec([CARRIERE, STATBLOC, PROFIL]);
    auCamp(racine, 'allies', 0);
    auCamp(racine, 'ennemis', 1);
    auCamp(racine, 'ennemis', 2);
    auCamp(racine, 'ennemis', 2);
    auCamp(racine, 'allies', 1);
    const noms = (r: HTMLElement, camp: keyof CampsDeLaRencontre) => [...r.querySelectorAll(`.camps .camp[data-camp="${camp}"] .engage`)].map((x) => x.firstChild!.textContent!.trim());
    const avant = [noms(racine, 'allies'), noms(racine, 'ennemis')];
    expect(avant.map((l) => l.length)).toEqual([2, 2]);
    const rouverte = recharger();
    presser(rouverte, 'voirMesPnj');
    expect([noms(rouverte, 'allies'), noms(rouverte, 'ennemis')]).toEqual(avant);
    rouverte.querySelector<HTMLElement>('button[data-a="ouvrir"][data-i="2"]')!.click();
    presser(rouverte, 'garder');
    expect(gardes()[2].dansLeCamp).toEqual({ camp: 'ennemis', fois: 2 });
  });

  it('lancée : l’écran de combat s’ouvre, sa suite dit l’issue pour le camp allié ; sa fin rend l’atelier avec ses camps', () => {
    const racine = pageAvec([CARRIERE, STATBLOC, PROFIL]);
    auCamp(racine, 'allies', 0);
    auCamp(racine, 'allies', 1);
    auCamp(racine, 'ennemis', 2);
    auCamp(racine, 'ennemis', 2);
    lancer(racine).click();
    const combat = racine.querySelector<HTMLElement>('.combat')!;
    expect([combatOuvert(), combat.hidden, racine.querySelector<HTMLElement>('.vue')!.hidden]).toEqual([true, false, true]);
    combat.querySelector<HTMLElement>('[data-v="0"]')!.click();
    const debout = jouerLaRencontre(CAMPS, GRAINE).combattants.filter((c) => c.kind === 'ennemi' && !isOutOfAction(c, cat));
    expect(debout.length, 'aucun ennemi debout à cette graine').toBeGreaterThan(0);
    const suite = combat.querySelector('.ecran-plein [data-place="issue/suite"]')!.textContent!;
    expect(suite.startsWith('Le camp allié est vaincu. Survivants alliés : aucun. Survivants ennemis : '), suite).toBe(true);
    for (const c of debout) expect(suite, c.label).toContain(`${c.label} (${Math.max(0, c.wounds.current)}/${c.wounds.max} Blessures`);
    combat.querySelector<HTMLElement>(GESTE_DU_RECIT)!.click();
    expect([combatOuvert(), combat.hidden, racine.querySelector<HTMLElement>('.vue')!.hidden, engages(racine, 'allies'), engages(racine, 'ennemis')]).toEqual([false, true, false, 2, 2]);
  }, 60_000);
});
