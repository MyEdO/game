// @vitest-environment jsdom
/** La pause d'une partie en scène (`ouvrirLaPauseDeScene`, MyEdO/game#7875) : le menu et ses sauvegardes, les options et leurs règles, au
 *  clic et aux touches. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jouerUnReglage, reglagesEnScene } from '../../src/hote/reglages';
import { reglesDuStockage } from '../../src/hote/reglesMaison';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde, type AnySlot } from '../../src/hote/sauvegardes';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { etatInitialDuJeu, snapshotSave } from '../../src/noyau/index';
import { sousLeBanc } from '../../src/noyau/persistance/save.testkit';
import { gardeDeLaPartie } from './gardeDeLaPartie';
import { dessinsDeLaPage } from './page';
import { partieDuScenario } from './partie.testkit';
import { ouvrirLaPauseDeScene, type PageDeLaPause } from './pauseDeScene';

const JEU = { id: 'jeu-de-la-pause', formatDuContenu: null, composition: { regles: {} } };
const partie = partieDuScenario('salle-et-reduit', 7, 'auto').partie;
const dessins = dessinsDeLaPage(() => partie.etat());
const sauver = (le = '2026-12-26T20:00:00.000Z') => snapshotSave(sousLeBanc(etatInitialDuJeu()), le);
let ouverte: ReturnType<typeof ouvrirLaPauseDeScene> | null = null;

beforeEach(() => { Element.prototype.scrollIntoView = () => undefined; });
afterEach(() => {
  ouverte?.clore();
  ouverte = null;
});

/** La pause ouverte à `page` sur les sauvegardes des emplacements `ecrits`, dont la partie est `aJour` ou non. */
function pause(page: PageDeLaPause, { ecrits = [], aJour = true, refus = null }: { ecrits?: AnySlot[]; aJour?: boolean; refus?: string | null } = {}) {
  const stockage = stockageEnMemoire();
  ecrits.forEach((slot, i) => ecrireLaSauvegarde(stockage, JEU, slot, sauver(`2026-12-2${i + 1}T20:00:00.000Z`)));
  const place = document.createElement('div');
  document.body.replaceChildren(place);
  const reprendre = vi.fn(), fermer = vi.fn(() => ouverte!.clore()), aLaPage = vi.fn();
  document.body.addEventListener('click', aLaPage);
  const garde = gardeDeLaPartie(stockage, JEU, { refus, aJour, auJourLeJour: false, catalogue: partie.etat().catalogue, sauver: () => sauver('2026-12-27T01:00:00.000Z'), reprendre });
  ouverte = ouvrirLaPauseDeScene(place, page, {
    menu: () => ({ partie: { sous: 'Le camp', niveau: null, bourse: null, garde, reglesDuJeu: {}, catalogue: partie.etat().catalogue, sortie: { nom: 'Partir', touche: 'T', attrs: 'data-jeu=\'{"quitter":true}\'', precision: null } }, raccourcis: [], reglages: () => reglagesEnScene(stockage, reglesDuStockage(stockage), null, {}) }),
    dessins, fermer, regler: (r) => { jouerUnReglage(stockage, reglesDuStockage(stockage), r, null); },
  });
  const presser = (motif: string) => place.querySelector<HTMLElement>(motif)!.click();
  const touche = (key: string) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  const lue = (slot: AnySlot) => lireLaSauvegarde(stockage, JEU, slot);
  return { place, reprendre, fermer, aLaPage, presser, touche, lue, texte: () => place.textContent! };
}

describe('le menu de la partie en scène', () => {
  it('garde le moment à une place libre, sans rien demander, et le tient choisi', () => {
    const { touche, lue, place, texte } = pause('menu', { ecrits: [1] });
    touche('s');
    expect([lue(1)?.savedAt, lue(2)?.savedAt]).toEqual(['2026-12-21T20:00:00.000Z', '2026-12-27T01:00:00.000Z']);
    expect(place.querySelector('.gs-demande')).toBeNull();
    expect(place.querySelector<HTMLElement>('[data-sauvegarde][aria-pressed="true"]')!.dataset.sauvegarde).toBe('2');
    expect(texte()).toContain('Partie sauvegardée');
  });

  it('ses places prises, demande une fois avant de remplacer la plus ancienne ; Échap n’en touche aucune', () => {
    const { touche, lue, place, fermer } = pause('menu', { ecrits: [2, 1, 3] });
    touche('s');
    expect(place.querySelector('.gs-demande')).not.toBeNull();
    touche('Escape');
    expect([place.querySelector('.gs-demande'), fermer.mock.calls.length, lue(2)?.savedAt]).toEqual([null, 0, '2026-12-21T20:00:00.000Z']);
    touche('s');
    touche('Enter');
    expect([lue(2), lue(1), lue(3)].map((x) => x!.savedAt)).toEqual(['2026-12-27T01:00:00.000Z', '2026-12-22T20:00:00.000Z', '2026-12-23T20:00:00.000Z']);
  });

  it('demande avant d’effacer et avant de reprendre une autre partie', () => {
    const { presser, touche, lue, reprendre } = pause('menu', { ecrits: [1, 2] });
    presser('[data-sauvegarde="1"]');
    touche('Enter');
    expect(reprendre).not.toHaveBeenCalled();
    touche('Enter');
    expect(reprendre).toHaveBeenCalledWith(lue(1));
    touche('Delete');
    expect(lue(1)).not.toBeNull();
    touche('Enter');
    expect([lue(1), lue(2)?.savedAt]).toEqual([null, '2026-12-22T20:00:00.000Z']);
  });

  it('reprendre la sauvegarde automatique à jour revient au jeu ; en retard sur lui, demande', () => {
    const aJour = pause('menu', { ecrits: [AUTO_SLOT] });
    aJour.touche('Enter');
    expect([aJour.fermer.mock.calls.length, aJour.reprendre.mock.calls.length]).toEqual([1, 0]);
    const enRetard = pause('menu', { ecrits: [AUTO_SLOT], aJour: false });
    enRetard.touche('Enter');
    expect([enRetard.fermer.mock.calls.length, enRetard.place.querySelector('.gs-demande')]).toEqual([0, expect.anything()]);
  });

  it('dit pourquoi le moment ne se garde pas, et ne le garde pas', () => {
    const { texte, touche, lue } = pause('menu', { refus: 'Finissez le combat.' });
    expect(texte()).toContain('Finissez le combat.');
    touche('s');
    expect(lue(1)).toBeNull();
  });

  it('tient « Signaler un problème » dans sa liste et laisse à la page ce qui la quitte', () => {
    const { place, presser, aLaPage } = pause('menu');
    expect([...place.querySelectorAll('.gs-au-menu b')].map((b) => b.textContent)).toEqual(['Sauvegarder', 'Options', 'Signaler un problème', 'Partir']);
    presser('[data-pause="options"]');
    expect(aLaPage).not.toHaveBeenCalled();
    ouverte!.clore();
    pause('menu').presser('[data-touche="T"]');
    expect(aLaPage).toHaveBeenCalled();
  });
});

describe('les options en scène', () => {
  const regles = (place: HTMLElement) => [...place.querySelectorAll<HTMLElement>('[data-regle]')].map((r) => r.dataset.regle!);

  it('la recherche ne laisse que les règles qui portent le mot, accents compris ; Échap la vide', () => {
    const { place, touche, fermer } = pause('options');
    const toutes = regles(place).length;
    touche('f');
    const champ = document.activeElement as HTMLInputElement;
    champ.value = 'penurie';
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    expect(regles(place)).toEqual(['penurie-d-eau']);
    touche('Escape');
    expect([regles(place).length, fermer.mock.calls.length]).toEqual([toutes, 0]);
  });

  /** Presse, dans la tuile de la règle `id`, une valeur qu'elle n'a pas. */
  const changer = (place: HTMLElement, id: string) => place.querySelector<HTMLElement>(`.gs-reglage:has([data-regle="${id}"]) .gs-modes > [aria-pressed="false"]`)!.click();
  const auPanneau = (place: HTMLElement) => [...place.querySelectorAll<HTMLElement>('.gs-panneau:last-of-type .gs-ligne')];

  it('une règle que sa tuile règle ne redit pas ses valeurs au panneau ; changée, elle marque sa famille et offre le retour au départ', () => {
    const { place, presser } = pause('options');
    presser('[data-regle="penurie-d-eau"]');
    expect(place.querySelector('.gs-panneau:last-of-type h2')!.textContent).toBe('Pénurie d’eau');
    const changees = () => place.querySelectorAll('.gs-changee').length;
    expect([changees(), auPanneau(place).length]).toEqual([0, 0]);
    changer(place, 'penurie-d-eau');
    expect([changees(), auPanneau(place).length]).toEqual([1, 1]);
    auPanneau(place)[0]!.click();
    expect([changees(), auPanneau(place).length]).toEqual([0, 0]);
  });

  it('une règle trop longue pour sa tuile n’y montre que sa valeur, et les offre toutes au panneau', () => {
    const { place, presser } = pause('options');
    const sansBoutons = [...place.querySelectorAll<HTMLElement>('.gs-reglage:has([data-regle]):not(:has(.gs-modes, .gs-curseur)) [data-regle]')].map((r) => r.dataset.regle!);
    expect(sansBoutons.length).toBeGreaterThan(0);
    for (const id of sansBoutons) {
      presser(`[data-regle="${id}"]`);
      expect([id, auPanneau(place).length > 1]).toEqual([id, true]);
    }
  });

  it('« Remettre les règles de départ » n’existe qu’avec une règle changée, et demande', () => {
    const { place, touche } = pause('options');
    expect(place.querySelector('[data-pause="remettre"]')).toBeNull();
    changer(place, 'penurie-d-eau');
    touche('x');
    expect(place.querySelectorAll('.gs-changee')).toHaveLength(1);
    touche('Enter');
    expect(place.querySelectorAll('.gs-changee, [data-pause="remettre"]')).toHaveLength(0);
  });
});
