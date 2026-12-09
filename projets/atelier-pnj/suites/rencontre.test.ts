// @vitest-environment jsdom
/** Les rencontres de l'atelier : les PNJ de Mes PNJ rangés sous un même nom de rencontre, chacun dans son camp et à son
 *  nombre, montrés au dialogue « Rencontres », gardés au document ; « Jouer » ouvre le combat vivant dans l'écran des pions,
 *  à la cadence du MJ, et rend la main à l'atelier avec le bilan de la rencontre. MyEdO/game#5706, MyEdO/game#6541 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { combatOuvert } from '../../../hotes/pions/ecranDeCombat';
import { cliquer, jouerAuClic, presserLaFenetre } from '../../../hotes/pions/ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/kit/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { auProfil, auStatblocDuProfil, carrieresOuvertes, especeDuPersonnage, personnageDuProfil, profilsDuBestiaire, type SceneEntity } from '../atelier';
import { ecrireLeDocument, type PnjGarde } from '../mesPnj';
import { gardes, page, presser, recharger } from './page.testkit';

const profils = profilsDuBestiaire();
/** Un profil du bestiaire dont l'espèce ouvre des carrières. */
const humanoide = profils.find((p) => {
  const espece = especeDuPersonnage(personnageDuProfil(p.id));
  return espece !== undefined && carrieresOuvertes(espece, false).length > 0;
})!.id;
const premiereCarriere = carrieresOuvertes(especeDuPersonnage(personnageDuProfil(humanoide))!, false)[0].id;

/** Un PNJ de chaque sorte : PNJ de carrière, statbloc, profil du bestiaire. */
const CARRIERE = auProfil(personnageDuProfil(humanoide, 'pnj-carriere'), humanoide, { [premiereCarriere]: 1 });
const STATBLOC = auStatblocDuProfil(personnageDuProfil(profils[0].id, 'pnj-statbloc'), profils[0].id);
const PROFIL = personnageDuProfil(profils[Math.floor(profils.length / 2)].id, 'pnj-profil');

/** La page dont Mes PNJ gardent `pnj`, dans cet ordre, son dialogue Rencontres ouvert. */
const pageAvec = (pnj: readonly PnjGarde[]) => {
  const racine = page(ecrireLeDocument(pnj));
  presser(racine, 'voirRencontres');
  return racine;
};
/** `entite` rangé dans la rencontre `rencontre`, son camp `dansLeCamp` s'il en dit un. */
const range = (entite: SceneEntity, rencontre: string, dansLeCamp?: PnjGarde['dansLeCamp']): PnjGarde => ({ entite, rencontre, ...(dansLeCamp ? { dansLeCamp } : {}) });
/** La section de la rencontre `nom` du dialogue. */
const rencontreDe = (racine: HTMLElement, nom: string) => racine.querySelector<HTMLElement>(`.dialogues .une-rencontre[data-rencontre="${nom}"]`)!;
/** Les PNJ du camp `camp` de la rencontre `nom` : leur rang dans Mes PNJ, et le nombre que dit leur champ. */
const camp = (racine: HTMLElement, nom: string, c: 'allies' | 'ennemis') =>
  [...rencontreDe(racine, nom).querySelectorAll<HTMLElement>(`.camp[data-camp="${c}"] .engage`)].map((x) => [Number(x.dataset.i), x.querySelector<HTMLInputElement>('[data-a="nombreDansLaRencontre"]')!.value]);
/** Le bouton « Jouer » de la rencontre `nom`. */
const jouer = (racine: HTMLElement, nom: string) => rencontreDe(racine, nom).querySelector<HTMLButtonElement>('button[data-a="jouer"]')!;
/** Le bouton « Mesurer » de la rencontre `nom`. */
const mesurer = (racine: HTMLElement, nom: string) => rencontreDe(racine, nom).querySelector<HTMLButtonElement>('button[data-a="mesurer"]')!;

describe('le dialogue Rencontres', () => {
  beforeEach(() => localStorage.clear());

  it('sans rencontre, il dit comment en faire une ; une rencontre rangée y paraît sous son nom, ses PNJ aux ennemis d’office', () => {
    const vide = pageAvec([{ entite: STATBLOC }]);
    expect([vide.querySelector('button[data-a="voirRencontres"]')!.textContent, vide.querySelectorAll('.une-rencontre').length, !!vide.querySelector('.dialogues .glose')])
      .toEqual(['Rencontres (0)', 0, true]);
    const racine = pageAvec([range(CARRIERE, 'Embuscade'), { entite: STATBLOC }, range(PROFIL, 'Embuscade')]);
    expect(racine.querySelector('button[data-a="voirRencontres"]')!.textContent).toBe('Rencontres (1)');
    expect([...racine.querySelectorAll<HTMLElement>('.une-rencontre')].map((s) => s.dataset.rencontre)).toEqual(['Embuscade']);
    expect([camp(racine, 'Embuscade', 'allies'), camp(racine, 'Embuscade', 'ennemis')]).toEqual([[], [[0, '1'], [2, '1']]]);
  });

  it('le nombre et le camp d’un PNJ s’écrivent au document gardé et reviennent au rechargement', () => {
    const racine = pageAvec([range(CARRIERE, 'Embuscade'), range(PROFIL, 'Embuscade')]);
    const nombre = rencontreDe(racine, 'Embuscade').querySelector<HTMLInputElement>('[data-a="nombreDansLaRencontre"][data-i="1"]')!;
    nombre.value = '3';
    nombre.dispatchEvent(new Event('change', { bubbles: true }));
    cliquer(rencontreDe(racine, 'Embuscade').querySelector('button[data-a="changerDeCamp"][data-i="0"]')!);
    expect(gardes().map((p) => p.dansLeCamp)).toEqual([{ camp: 'allies', fois: 1 }, { camp: 'ennemis', fois: 3 }]);
    const rouverte = recharger();
    presser(rouverte, 'voirRencontres');
    expect([camp(rouverte, 'Embuscade', 'allies'), camp(rouverte, 'Embuscade', 'ennemis')]).toEqual([[[0, '1']], [[1, '3']]]);
  });

  it('« Jouer » et « Mesurer » sont fermés, leur raison écrite dessous, tant qu’un camp de sa rencontre est vide', () => {
    const racine = pageAvec([
      range(CARRIERE, 'Embuscade'), range(PROFIL, 'Embuscade'),
      range(STATBLOC, 'Duel', { camp: 'allies', fois: 1 }), range(PROFIL, 'Duel'),
    ].map((p, i) => ({ ...p, entite: { ...p.entite, id: `pnj-${i}` } })));
    const raison = (nom: string) => rencontreDe(racine, nom).querySelector('.refus-de-lancer')?.textContent ?? null;
    expect([jouer(racine, 'Embuscade').disabled, mesurer(racine, 'Embuscade').disabled, raison('Embuscade'), jouer(racine, 'Duel').disabled, mesurer(racine, 'Duel').disabled, raison('Duel')])
      .toEqual([true, true, 'Ajoutez au moins un PNJ aux alliés pour lancer la rencontre.', false, false, null]);
  });
});

/** Ouvre le dialogue Rencontres d'une page dont « Duel » range le PNJ de carrière allié et `adversaire` ennemi `fois`
 *  fois, coche « Jouer aussi les ennemis à la main » si `ennemisALaMain`, puis presse son « Jouer » ; rend la page et
 *  l'écran de combat. */
function jouerLeDuel(adversaire: SceneEntity, fois: number, ennemisALaMain = false) {
  const racine = pageAvec([range(CARRIERE, 'Duel', { camp: 'allies', fois: 1 }), range(adversaire, 'Duel', { camp: 'ennemis', fois })]);
  const coche = racine.querySelector<HTMLInputElement>('.dialogues input[data-a="ennemisALaMain"]')!;
  coche.checked = ennemisALaMain;
  coche.dispatchEvent(new Event('change', { bubbles: true }));
  jouer(racine, 'Duel').click();
  return { racine, combat: racine.querySelector<HTMLElement>('.combat')! };
}
/** Les pions du camp `c` au plateau de l'écran de combat. */
const pions = (combat: HTMLElement, c: 'heros' | 'ennemi') => combat.querySelectorAll(`.plateau .pion.camp-${c}`).length;

describe('« Jouer » ouvre le combat vivant de la rencontre dans l’écran des pions', () => {
  poserLEcranDeJsdom();
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  describe('en cadence auto', () => {
    sousLaCadence('auto');
    it('les deux camps au plateau, le PNJ à nombre 2 deux fois ; joué jusqu’à son issue, la main revient à l’atelier, Rencontres rouvert avec le bilan de la rencontre', () => {
      const { racine, combat } = jouerLeDuel(PROFIL, 2);
      vi.runAllTimers();
      expect([combatOuvert(), combat.hidden, racine.querySelector<HTMLElement>('.vue')!.hidden, !!combat.querySelector('.combat-tete .cadence [data-id^="preference/combat-cadence/"]')])
        .toEqual([true, false, true, true]);
      expect([pions(combat, 'heros'), pions(combat, 'ennemi')], 'un allié, l’ennemi deux fois').toEqual([1, 2]);
      jouerAuClic(combat, () => !combatOuvert());
      expect([combatOuvert(), combat.hidden, racine.querySelector<HTMLElement>('.vue')!.hidden, racine.querySelector<HTMLElement>('.dialogues')!.hidden])
        .toEqual([false, true, false, false]);
      const bilan = rencontreDe(racine, 'Duel').querySelector('.bilan')?.textContent ?? '';
      expect(bilan, bilan).toMatch(/^Le camp allié (l’emporte|est vaincu)\. Survivants alliés : .+\. Survivants ennemis : .+\.$/);
    }, 120_000);
  });

  describe('en cadence manuelle', () => {
    sousLaCadence('manuel');
    it('au tour du PNJ allié, le combat attend le geste du MJ : la main montre ses offres, dont son attaque, et la fin du tour jouée, armée puis confirmée, fait avancer le combat', () => {
      const { combat } = jouerLeDuel({ ...CARRIERE, id: 'pnj-carriere-adverse' }, 1);
      const ecran = combat.firstElementChild as HTMLElement;
      vi.runAllTimers();
      const offerte = () => ecran.querySelector<HTMLElement>('.main [data-zone="combat.offres"] [data-id="fin-de-tour"]:not([disabled])');
      for (let n = 0; n < 20 && !offerte(); n++) {
        presserLaFenetre(ecran);
        vi.runAllTimers();
      }
      const fin = offerte();
      expect(fin, 'le tour du PNJ allié n’attend pas le MJ').toBeTruthy();
      expect([ecran.querySelector('.pion.actif')!.classList.contains('camp-heros'), !!ecran.querySelector('.main [data-zone="combat.offres"] [data-id="attaque"]:not([disabled])')],
        'la main ne montre pas l’attaque du PNJ allié actif').toEqual([true, true]);
      const tour = () => `${ecran.querySelector('#round')!.textContent}/${ecran.querySelector('.pion.actif')?.getAttribute('data-id')}`;
      const avant = tour();
      vi.runAllTimers();
      expect(tour(), 'le combat avance sans le geste du MJ').toBe(avant);
      cliquer(fin!);
      vi.runAllTimers();
      cliquer(offerte()!);
      vi.runAllTimers();
      expect(tour(), 'la fin du tour jouée n’avance pas le combat').not.toBe(avant);
      jouerAuClic(combat, () => !combatOuvert());
      expect(combatOuvert()).toBe(false);
    }, 120_000);

    it('« Jouer aussi les ennemis à la main » coché, au tour de l’ennemi, la main montre ses offres et le combat attend le geste du MJ', () => {
      const { combat } = jouerLeDuel({ ...CARRIERE, id: 'pnj-carriere-adverse' }, 1, true);
      const ecran = combat.firstElementChild as HTMLElement;
      vi.runAllTimers();
      const auTourDeLEnnemi = () => !!ecran.querySelector('.pion.actif.camp-ennemi') && !!ecran.querySelector('.main [data-zone="combat.offres"] [data-id="fin-de-tour"]:not([disabled])');
      for (let n = 0; n < 40 && !auTourDeLEnnemi(); n++) {
        const fin = ecran.querySelector<HTMLElement>('.main [data-zone="combat.offres"] [data-id="fin-de-tour"]:not([disabled])');
        if (fin) {
          cliquer(fin);
          vi.runAllTimers();
          const confirmer = ecran.querySelector<HTMLElement>('.main [data-zone="combat.offres"] [data-id="fin-de-tour"]:not([disabled])');
          if (confirmer) cliquer(confirmer);
        } else presserLaFenetre(ecran);
        vi.runAllTimers();
      }
      expect([auTourDeLEnnemi(), !!ecran.querySelector('.main [data-zone="combat.offres"] [data-id="attaque"]:not([disabled])')], 'le tour de l’ennemi n’attend pas le MJ').toEqual([true, true]);
      const tour = () => `${ecran.querySelector('#round')!.textContent}/${ecran.querySelector('.pion.actif')?.getAttribute('data-id')}`;
      const avant = tour();
      vi.runAllTimers();
      expect(tour(), 'l’IA joue l’ennemi à la place du MJ').toBe(avant);
    }, 120_000);
  });
});

describe('« Mesurer » joue la rencontre N fois sans l’ouvrir et en écrit le bilan', () => {
  beforeEach(() => localStorage.clear());
  sousLaCadence('manuel');

  it('en cadence automatique quelle que soit la préférence : N issues, et par camp ses N fois engagés, hors de combat et morts (#6546)', () => {
    const racine = pageAvec([range(CARRIERE, 'Duel', { camp: 'allies', fois: 1 }), range(PROFIL, 'Duel', { camp: 'ennemis', fois: 2 })]);
    mesurer(racine, 'Duel').click();
    expect([combatOuvert(), racine.querySelector<HTMLElement>('.dialogues')!.hidden]).toEqual([false, false]);
    const bilan = rencontreDe(racine, 'Duel').querySelector('.bilan')?.textContent ?? '';
    const [, combats, victoires, defaites, impasses] = bilan.match(/^Sur (\d+) combats : (\d+) victoires? alliées?, (\d+) défaites?, (\d+) impasses?\./) ?? [];
    expect(bilan, bilan).toMatch(/Alliés : \d+ hors de combat et \d+ morts? sur 10 engagés\. Ennemis : \d+ hors de combat et \d+ morts? sur 20 engagés\.$/);
    expect([Number(combats), Number(victoires) + Number(defaites) + Number(impasses), Number(impasses)], bilan).toEqual([10, 10, 0]);
  }, 120_000);
});
