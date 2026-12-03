// @vitest-environment jsdom
/** La rencontre de deux camps de PNJ de l'atelier, sans héros : jouée par la capacité commune de combat jusqu'à son
 *  issue, chaque pas posé dans les pions ; composée et lancée depuis la page, rejouée, puis la main rendue à l'atelier
 *  avec ses camps. MyEdO/game#5706 */
import { beforeEach, describe, expect, it } from 'vitest';
import { gisant, pionsDu, poserLePas, rejeuOuvert } from '../../../hotes/pions/rejeu';
import {
  auProfil,
  auStatblocDuProfil,
  carrieresOuvertes,
  especeDuPersonnage,
  jouerLaRencontre,
  personnageDuProfil,
  profilsDuBestiaire,
  type CampsDeLaRencontre,
  type SceneEntity,
} from '../atelier';
import { ecrireLeDocument } from '../mesPnj';
import { GRAINE, page } from './page.testkit';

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
  it('jouée jusqu’à son issue ; chaque pas posé ; au premier, les deux camps présents, chaque PNJ dans son camp ; au dernier, les vaincus gisants ou sortis', () => {
    const issue = jouerLaRencontre(CAMPS, GRAINE);
    expect(['victoire', 'defaite'], 'la rencontre ne va pas à son issue').toContain(issue.issue);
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
  }, 60_000);
});

describe('la rencontre composée et lancée depuis la page', () => {
  beforeEach(() => localStorage.clear());

  /** La page dont Mes PNJ gardent `pnj`, dans cet ordre. */
  const pageAvec = (pnj: readonly SceneEntity[]) => page(ecrireLeDocument(pnj.map((entite) => ({ entite }))));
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

  it('lancée : le rejeu s’ouvre, sa suite dit l’issue pour le camp allié ; sa fin rend l’atelier avec ses camps', () => {
    const racine = pageAvec([CARRIERE, STATBLOC, PROFIL]);
    auCamp(racine, 'allies', 0);
    auCamp(racine, 'allies', 1);
    auCamp(racine, 'ennemis', 2);
    auCamp(racine, 'ennemis', 2);
    lancer(racine).click();
    const combat = racine.querySelector<HTMLElement>('.combat')!;
    expect([rejeuOuvert(), combat.hidden, racine.querySelector<HTMLElement>('.vue')!.hidden]).toEqual([true, false, true]);
    combat.querySelector<HTMLElement>('[data-v="0"]')!.click();
    const { issue } = jouerLaRencontre(CAMPS, GRAINE);
    expect(combat.querySelector('.suite-issue')!.textContent).toMatch(issue === 'victoire' ? /^Le camp allié l’emporte\. Survivants alliés : .+\. Survivants ennemis : .+\.$/ : /^Le camp allié est vaincu\. Survivants alliés : .+\. Survivants ennemis : .+\.$/);
    combat.querySelector<HTMLElement>('#combat-fin')!.click();
    expect([rejeuOuvert(), combat.hidden, racine.querySelector<HTMLElement>('.vue')!.hidden, engages(racine, 'allies'), engages(racine, 'ennemis')]).toEqual([false, true, false, 2, 2]);
  }, 60_000);
});
