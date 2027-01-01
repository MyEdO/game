// @vitest-environment jsdom
/** La page du projet ubersreik, sa partie jouée dans un fil de fond (MyEdO/game#6757) : la page lance le fil depuis son
 *  module et lui demande d'ouvrir la partie, puis le tour suivant ; l'appel « Tour suivant » reste fermé tant que le
 *  tour se joue, et un clic de plus n'en demande pas un second ; chaque rendu passe d'un fil à l'autre cloné
 *  (`structuredClone`, comme `postMessage`), et la rencontre jouée se revoit depuis son combat cloné. Le fil de test sert
 *  les demandes par `servirLaPartie`, quand le test le dit. La ville y est en guerre ouverte (`guerreOuverte`), réduite au guet et
 *  aux Doigts crochus, pour une rencontre dès le premier tour. */
import { passer, GESTE_DU_RECIT } from '../../../hotes/pions/ecranDeCombat.testkit';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { servirLaPartie } from '../../../hotes/pions/pageDeCampagne';
import { demarrer } from '../page';
import { partie } from '../partie';
import { guerreOuverte } from './guerreOuverte.testkit';

/** La partie de la page, ses compagnies de faction réduites au guet et aux Doigts crochus. */
const enPetit: typeof partie = {
  ...partie,
  ouvrir: (...entrees) => {
    const o = partie.ouvrir(...entrees);
    changer(o.partie, ({ compagnies }) => ({ compagnies: compagnies.filter((c) => !c.faction || ['guet-d-ubersreik', 'doigts-crochus'].includes(c.faction)) }));
    return o;
  },
};

type Demande = Parameters<ReturnType<typeof servirLaPartie>>[0];

/** Le fil de fond de la page, joué dans le fil du test : il garde chaque demande reçue, clonée, et en sert la plus
 *  ancienne à `servirUne`. */
class FilDeTest {
  static lance: FilDeTest | null = null;
  readonly demandes: Demande[] = [];
  onerror?: (e: ErrorEvent) => void;
  onmessageerror?: () => void;
  readonly terminate = vi.fn();
  private ecouteur: ((message: { data: unknown }) => void) | null = null;
  private readonly servir = servirLaPartie(enPetit);
  constructor(readonly adresse: string, readonly options: WorkerOptions) {
    FilDeTest.lance = this;
  }
  addEventListener(_type: 'message', ecouteur: (message: { data: unknown }) => void): void {
    this.ecouteur = ecouteur;
  }
  postMessage(demande: Demande): void {
    this.demandes.push(structuredClone(demande));
  }
  /** Sert la plus ancienne demande : son rendu, cloné, part à la page. */
  servirUne(): void {
    this.ecouteur!({ data: structuredClone({ rendu: this.servir(this.demandes.shift()!), retenu: { erreurs: [], console: [], parties: [] } }) });
  }
}
vi.stubGlobal('Worker', FilDeTest);
const paix = guerreOuverte();
afterAll(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, '', location.pathname);
  paix();
});

const page = document.createElement('main');
const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
const tour = () => $('.gs-lieu p > b')!.textContent!;
const appel = () => $('.gs-lieu > .gs-appel')!;

describe('la page du projet ubersreik, sa partie jouée dans un fil de fond (MyEdO/game#6757)', () => {
  poserLEcranDeJsdom();
  it('la page lance le fil depuis son module et lui demande d’ouvrir la partie, qu’elle montre au rendu', () => {
    page.dataset.theme = 'campagne';
    document.body.replaceChildren(page);
    expect(FilDeTest.lance, 'aucun fil au simple import de la page').toBeNull();
    history.replaceState(null, '', '?jeu');
    demarrer(undefined, undefined, () => 1);
    expect(FilDeTest.lance, 'aucun fil à l’écran titre').toBeNull();
    $('[data-id="observer"]')!.click();
    const premier = FilDeTest.lance!;
    expect($('[role="status"]')?.textContent).toContain('Ouverture');
    premier.onerror!(new ErrorEvent('error'));
    expect(premier.terminate).toHaveBeenCalledOnce();
    expect($('[role="alert"]')?.textContent).toContain('démarrer');
    $('[data-recommencer]')!.click();
    const fil = FilDeTest.lance!;
    expect(fil).not.toBe(premier);
    expect([new URL(fil.adresse).pathname.endsWith('/projets/ubersreik/page.ts'), fil.options.type], 'le fil, module de la page').toEqual([true, 'module']);
    expect(fil.demandes, 'ouvrir la partie sous le titre de la page').toEqual([{ ouvrir: 'Ubersreik', de: { graine: 1, reglages: { regles: {} } } }]);
    expect($('.gs-lieu'), 'rien à montrer avant le rendu').toBeNull();
    fil.servirUne();
    expect([tour(), appel().hasAttribute('aria-disabled')]).toEqual(['Tour 1', false]);
  }, 60_000);

  it('l’appel reste fermé tant que le tour se joue, un clic de plus n’en demande pas un second ; au rendu, le tour suivant', () => {
    const fil = FilDeTest.lance!;
    appel().click();
    expect([fil.demandes, appel().hasAttribute('aria-disabled'), tour()], 'le tour demandé, l’appel fermé').toEqual([['tour'], true, 'Tour 1']);
    appel().click();
    expect(fil.demandes, 'un seul tour demandé').toEqual(['tour']);
    fil.servirUne();
    expect([tour(), appel().hasAttribute('aria-disabled'), $('.gs-refus')]).toEqual(['Tour 2', false, null]);
  }, 60_000);

  it('la rencontre jouée se revoit depuis son combat cloné, les deux camps au plateau de son premier pas', () => {
    const revoir = page.querySelectorAll<SVGElement>('svg.carte-du-monde [data-revoir]');
    expect(revoir.length, 'une rencontre au premier tour, à la graine 1').toBeGreaterThan(0);
    revoir[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const combat = $('.combat')!;
    expect(combat.hidden, 'le rejeu ouvert').toBe(false);
    const camps = (camp: string) => combat.querySelectorAll(`.plateau .pion.camp-${camp}`).length;
    expect([camps('groupe') > 0, camps('ennemis') > 0], 'les deux camps au premier pas').toEqual([true, true]);
    passer(combat);
    combat.querySelector<HTMLElement>(GESTE_DU_RECIT)!.click();
    expect(combat.hidden, 'le rejeu fermé').toBe(true);
  }, 60_000);

  it('un fil interrompu en cours de tour garde la carte et propose un redémarrage explicite', () => {
    appel().click();
    const fil = FilDeTest.lance!;
    fil.onmessageerror!();
    expect(fil.terminate).toHaveBeenCalledOnce();
    expect(tour()).toBe('Tour 2');
    expect($('.gs-refus')?.textContent).toContain('dernière sauvegarde');
    expect([appel().querySelector('span')!.textContent, appel().hasAttribute('data-accueil'), $('[data-tour]')]).toEqual(['Revenir au titre', true, null]);
  });
});
