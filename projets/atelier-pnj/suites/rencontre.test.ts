// @vitest-environment jsdom
/** Les rencontres de l'atelier : une rencontre est une scène du document, nommée comme l'étiquette de ses PNJ, née sur
 *  l'arène vide quand on range sous un nom neuf ; sa composition choisit son plateau tant que rien n'y est enrôlé (l'arène
 *  ou un plateau des projets, par la page des plateaux), y pose ses PNJ par l'éditeur du plateau, chaque personnage neuf
 *  sélectionné enrôlé aux ennemis dans la rencontre qu'on lance, jamais réenrôlé une fois retiré ; « Jouer » ouvre le
 *  combat vivant dans l'écran des pions et rend la main à la composition avec son bilan, « Mesurer » le joue N fois ; tous
 *  deux fermés tant qu'un camp est vide. MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { combatOuvert } from '../../../hotes/pions/ecranDeCombat';
import { cliquer, jouerAuClic, presserLaFenetre } from '../../../hotes/pions/ecranDeCombat.testkit';
import { centre, pointer, poserLePointeurDeJsdom } from '../../../hotes/pions/editeurDuPlateau.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { RENCONTRE_DE_L_ARENE } from '../../../src/hote/combat';
import { documentDeProjet, emptyNarratif, emptyScene } from '../../../src/noyau';
import { auProfil, auStatblocDuProfil, carrieresOuvertes, especeDuPersonnage, personnageDuProfil, profilsDuBestiaire, type SceneEntity } from '../atelier';
import { ecrireLeDocument, type PnjGarde, type RencontreGardee } from '../mesPnj';
import { cat, choisir, gardes, page, presser, recharger, rencontreComposee, rencontresGardees } from './page.testkit';

const profils = profilsDuBestiaire();
/** Un profil du bestiaire dont l'espèce ouvre des carrières. */
const humanoide = profils.find((p) => {
  const espece = especeDuPersonnage(personnageDuProfil(p.id));
  return espece !== undefined && carrieresOuvertes(espece, false).length > 0;
})!.id;
const premiereCarriere = carrieresOuvertes(especeDuPersonnage(personnageDuProfil(humanoide))!, false)[0].id;

/** Un PNJ de chaque sorte : PNJ de carrière, statbloc, profil du bestiaire. */
const CARRIERE = { ...auProfil(personnageDuProfil(humanoide, 'pnj-carriere'), humanoide, { [premiereCarriere]: 1 }), label: 'Carrière de test' };
const STATBLOC = { ...auStatblocDuProfil(personnageDuProfil(profils[0].id, 'pnj-statbloc'), profils[0].id), label: 'Statbloc de test' };
const PROFIL = { ...personnageDuProfil(profils[Math.floor(profils.length / 2)].id, 'pnj-profil'), label: 'Profil de test' };

/** `entite` rangé dans la rencontre `rencontre`. */
const range = (entite: SceneEntity, rencontre: string): PnjGarde => ({ entite, rencontre });
/** La page dont le document garde `pnj` et `rencontres`, la rencontre `nom` ouverte à sa composition. */
function composition(pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[], nom: string): HTMLElement {
  const racine = page(ecrireLeDocument(pnj, rencontres));
  presser(racine, 'voirRencontres');
  racine.querySelector<HTMLElement>(`.dialogues .une-rencontre[data-rencontre="${nom}"] [data-a="ouvrirLaRencontre"]`)!.click();
  return racine;
}
/** La tête de la composition ouverte. */
const tete = (racine: HTMLElement) => racine.querySelector<HTMLElement>('.composition .hud')!;
/** Les boutons « Jouer » et « Mesurer » de la composition, et la raison écrite dessous. */
const lancement = (racine: HTMLElement) => [
  tete(racine).querySelector<HTMLButtonElement>('button[data-id="jouer"]')!.disabled,
  tete(racine).querySelector<HTMLButtonElement>('button[data-id="mesurer"]')!.disabled,
  tete(racine).querySelector('[data-id="refus-de-lancer"]')?.textContent ?? null,
];
/** Les membres de la rencontre qu'on lance de la rencontre gardée `nom` : leur entité, leur libellé et leur camp. */
function membres(nom: string): [string | undefined, string][] {
  const r = rencontresGardees().find((x) => x.nom === nom)!;
  const enc = r.scene.encounters.find((x) => x.id === r.combat);
  return (enc?.members ?? []).map((m) => [r.scene.entities.find((x) => x.id === m.entityId.id)?.label, m.side === 'allie' ? 'allie' : 'ennemi']);
}
/** Le bouton de l'éditeur de la composition d'id `id`. */
const boutonDeLEditeur = (racine: HTMLElement, id: string) => racine.querySelector<HTMLElement>(`.editeur-de-la-rencontre [data-element="bouton"][data-id="${id}"]`)!;
/** Pose le PNJ à poser `nom` sur la case (x, y) du plateau de la composition, de dimensions `dims` : le PNJ choisi, puis
 *  la case appuyée, relâchée, cliquée. */
function poser(racine: HTMLElement, nom: string, [x, y]: readonly [number, number], dims: { w: number; h: number }): void {
  [...tete(racine).querySelectorAll<HTMLElement>('button[data-id^="aPoser-"]')].find((b) => b.textContent === nom)!.click();
  const losange = racine.querySelector(`.editeur-de-la-rencontre .case[data-cle="${x},${y}"]`)!;
  pointer('pointerdown', losange, centre(x, y, dims));
  pointer('pointerup', losange, centre(x, y, dims), 0);
  losange.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

/** Le paquet d'un projet que la page lit au choix d'un plateau : une scène, sa rencontre et son entrée adverse. */
const PLATEAU = { w: 8, h: 6 };
const paquetDeTest = () => {
  const scene = { ...emptyScene('plateau-de-l-atelier', PLATEAU.w, PLATEAU.h, cat), label: 'Plateau de l’atelier', entryPoints: { adverse: { x: 7, y: 0 } }, encounters: [{ id: 'rencontre', adversaire: { id: 'adverse' } }] };
  return [{ fichier: 'projets/de-test/paquet-projet.json', paquet: documentDeProjet({ type: 'projet', id: 'projet-de-test', label: 'Projet de test', icon: 'scenario/arene', versionContenu: 1, maison: 'fixture de test' }, [scene], { narratif: emptyNarratif() }) }];
};
/** L'observateur du navigateur, réduit à ce que la page des plateaux en lit : chaque vue observée paraît aussitôt. */
class ObservateurImmediat {
  constructor(private readonly rappel: IntersectionObserverCallback) {}
  observe(target: Element) { this.rappel([{ isIntersecting: true, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver); }
  unobserve() {}
}

describe('une rencontre naît du rangement, sur l’arène vide', () => {
  beforeEach(() => localStorage.clear());

  it('ranger sous un nom neuf crée la rencontre sur l’arène vide, ce que dit l’attente du champ ; Rencontres la montre, gardée au document', () => {
    const racine = page(ecrireLeDocument([{ entite: STATBLOC }, { entite: PROFIL }], []));
    expect(racine.querySelector('button[data-a="voirRencontres"]')!.textContent).toBe('Rencontres (0)');
    presser(racine, 'voirMesPnj');
    expect(racine.querySelector<HTMLElement>('.liste-a-choisir[data-attrs*="rangement"] [data-filtre]')!.getAttribute('placeholder')).toBe('Rencontre (un nom neuf la crée)');
    presser(racine, 'toutChoisir');
    choisir(racine, 'rangement', 'Embuscade');
    presser(racine, 'ranger');
    expect(rencontresGardees().map((r) => [r.nom, r.scene.id, r.combat, r.scene.entities.filter((x) => x.kind === 'personnage').length])).toEqual([['Embuscade', 'arene', RENCONTRE_DE_L_ARENE, 0]]);
    presser(racine, 'voirRencontres');
    expect([...racine.querySelectorAll<HTMLElement>('.dialogues .une-rencontre')].map((s) => [s.dataset.rencontre, !!s.querySelector('[data-a="ouvrirLaRencontre"]')])).toEqual([['Embuscade', true]]);
    expect(recharger().querySelector('button[data-a="voirRencontres"]')!.textContent).toBe('Rencontres (1)');
  });

  it('une rencontre nommée sans scène au document (import, conversion) naît par la même règle', () => {
    presser(page(ecrireLeDocument([range(STATBLOC, 'Duel')], [])), 'garder');
    expect(rencontresGardees().map((r) => [r.nom, r.scene.id, r.combat])).toEqual([['Duel', 'arene', RENCONTRE_DE_L_ARENE]]);
  });
});

describe('la composition d’une rencontre', () => {
  poserLEcranDeJsdom();
  poserLePointeurDeJsdom();
  beforeAll(() => {
    vi.stubGlobal('IntersectionObserver', ObservateurImmediat);
    vi.stubGlobal('fetch', async (url: string) => (url === 'paquets.json' ? new Response(JSON.stringify(paquetDeTest())) : new Response('', { status: 404 })));
  });
  afterAll(() => vi.unstubAllGlobals());
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());
  sousLaCadence('auto');

  it('un paquet illisible laisse le placement ouvert et permet de recharger les plateaux', async () => {
    const racine = composition([], [rencontreComposee('Vide', [])], 'Vide');
    const appel = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('[]', { status: 503, statusText: 'Indisponible' }));
    try {
      boutonDeLEditeur(racine, 'choisirUnPlateau').click();
      await vi.waitFor(() => expect(tete(racine).querySelector('[data-id="message"]')?.textContent).toContain('Indisponible'));
      expect(racine.querySelector('.plateaux-a-choisir [role="dialog"]')).toBeNull();
      boutonDeLEditeur(racine, 'choisirUnPlateau').click();
      await vi.waitFor(() => expect(racine.querySelector('.plateaux-a-choisir [data-designer]')).not.toBeNull());
      racine.querySelector<HTMLElement>('.plateaux-a-choisir [data-designer]')!.click();
      expect(tete(racine).querySelector('[data-id="message"]')).toBeNull();
    } finally {
      appel.mockRestore();
    }
  });

  it('ranger, choisir un plateau, poser, régler le camp, lancer : le combat se joue jusqu’à son issue et la main revient à la composition avec son bilan', async () => {
    const racine = page(ecrireLeDocument([{ entite: CARRIERE }, { entite: PROFIL }], []));
    presser(racine, 'voirMesPnj');
    presser(racine, 'toutChoisir');
    choisir(racine, 'rangement', 'Embuscade');
    presser(racine, 'ranger');
    presser(racine, 'voirRencontres');
    racine.querySelector<HTMLElement>('[data-a="ouvrirLaRencontre"]')!.click();
    expect([racine.querySelector<HTMLElement>('.vue')!.hidden, racine.querySelector<HTMLElement>('.composition')!.hidden]).toEqual([true, false]);
    expect(lancement(racine)).toEqual([true, true, 'Ajoutez au moins un PNJ à chaque camp pour lancer la rencontre.']);

    expect(tete(racine).querySelector('[data-id="outils"], [data-id="scenes"], [data-id="couches"], [data-id="tester"]')).toBeNull();
    boutonDeLEditeur(racine, 'choisirUnPlateau').click();
    await vi.waitFor(() => expect(racine.querySelector('.plateaux-a-choisir [data-designer]')).not.toBeNull());
    racine.querySelector<HTMLElement>('.plateaux-a-choisir [data-scene="plateau-de-l-atelier"] [data-designer]')!.click();
    expect(rencontresGardees().map((r) => [r.scene.id, r.combat])).toEqual([['plateau-de-l-atelier', null]]);
    expect(racine.querySelector('.plateaux-a-choisir')!.innerHTML).toBe('');

    poser(racine, 'Carrière de test', [2, 2], PLATEAU);
    const [{ combat }] = rencontresGardees();
    expect(combat, 'la première pose crée la rencontre qu’on lance').not.toBeNull();
    expect(combat).not.toBe('rencontre');
    expect(membres('Embuscade')).toEqual([['Carrière de test', 'ennemi']]);
    expect(tete(racine).querySelector('[data-id="choisirUnPlateau"]'), 'le plateau ne se change plus').toBeNull();
    expect(lancement(racine)).toEqual([true, true, 'Ajoutez au moins un PNJ aux alliés pour lancer la rencontre.']);

    cliquer(boutonDeLEditeur(racine, `rencontre/${combat}/allie`));
    poser(racine, 'Profil de test', [5, 3], PLATEAU);
    expect(membres('Embuscade')).toEqual([['Carrière de test', 'allie'], ['Profil de test', 'ennemi']]);
    expect(lancement(racine)).toEqual([false, false, null]);

    tete(racine).querySelector<HTMLElement>('button[data-id="jouer"]')!.click();
    vi.runAllTimers();
    const ecran = racine.querySelector<HTMLElement>('.combat')!;
    expect([combatOuvert(), racine.querySelector<HTMLElement>('.composition')!.hidden]).toEqual([true, true]);
    expect([ecran.querySelectorAll('.plateau .pion.camp-heros').length, ecran.querySelectorAll('.plateau .pion.camp-ennemi').length]).toEqual([1, 1]);
    jouerAuClic(ecran, () => !combatOuvert());
    expect([combatOuvert(), racine.querySelector<HTMLElement>('.composition')!.hidden]).toEqual([false, false]);
    const bilan = tete(racine).querySelector('[data-id="bilan"]')?.textContent ?? '';
    expect(bilan, bilan).toMatch(/^Le camp allié (l’emporte|est vaincu)\. Survivants alliés : .+\. Survivants ennemis : .+\.$/);
  }, 120_000);

  it('un personnage dupliqué entre à son camp ; un retiré par le MJ n’est jamais réenrôlé ; l’arène revient tant que rien n’est enrôlé', async () => {
    const racine = composition([range(CARRIERE, 'Duel'), range(PROFIL, 'Duel')], [rencontreComposee('Duel', [[CARRIERE, 'allie']])], 'Duel');
    const [{ scene }] = rencontresGardees();
    const dims = scene.dimensions;
    const [x, y] = [scene.entities.find((e) => e.kind === 'personnage')!.pos.x, scene.entities.find((e) => e.kind === 'personnage')!.pos.y];
    const losange = racine.querySelector(`.editeur-de-la-rencontre .case[data-cle="${x},${y}"]`)!;
    pointer('pointerdown', losange, centre(x, y, dims));
    pointer('pointerup', losange, centre(x, y, dims), 0);
    cliquer(boutonDeLEditeur(racine, 'dupliquer'));
    expect(membres('Duel')).toEqual([['Carrière de test', 'allie'], ['Carrière de test', 'allie']]);
    cliquer(boutonDeLEditeur(racine, `rencontre/${RENCONTRE_DE_L_ARENE}/enrole`));
    expect(membres('Duel'), 'la copie sélectionnée, retirée').toEqual([['Carrière de test', 'allie']]);
    poser(racine, 'Profil de test', [5, 5], dims);
    expect(membres('Duel'), 'la copie retirée reste hors de la rencontre').toEqual([['Carrière de test', 'allie'], ['Profil de test', 'ennemi']]);

    const vide = composition([range(STATBLOC, 'Vide')], [rencontreComposee('Vide', [])], 'Vide');
    boutonDeLEditeur(vide, 'choisirUnPlateau').click();
    await vi.waitFor(() => expect(vide.querySelector('.plateaux-a-choisir [data-designer]')).not.toBeNull());
    vide.querySelector<HTMLElement>('.plateaux-a-choisir [data-designer]')!.click();
    boutonDeLEditeur(vide, 'areneVide').click();
    expect(rencontresGardees().map((r) => [r.scene.id, r.combat])).toEqual([['arene', RENCONTRE_DE_L_ARENE]]);
    tete(vide).querySelector<HTMLButtonElement>('[data-a="fermer-panneau"]')!.click();
    expect(vide.querySelector('.editeur-de-la-rencontre')!.childElementCount).toBe(0);
    expect(vide.querySelector<HTMLElement>('.vue')!.hidden).toBe(false);
  });

  it('chaque zone du placement à sa place : nom, plateau, Jouer et Mesurer en barre de tête ; PNJ à poser aux volets ; pion choisi à l’inspecteur ; refus au pied (#6787)', () => {
    const racine = composition([range(CARRIERE, 'Duel'), range(PROFIL, 'Duel')], [rencontreComposee('Duel', [[CARRIERE, 'allie']])], 'Duel');
    const cadre = (role: string) => racine.querySelector<HTMLElement>(`.composition .edition-${role}`)!;
    const ids = (role: string) => [...cadre(role).querySelectorAll<HTMLElement>('[data-id]')].map((e) => e.dataset.id);
    expect(ids('barre-d-outils')).toEqual(expect.arrayContaining(['rencontre', 'plateau', 'jouer', 'mesurer']));
    expect(ids('volets')).toEqual(expect.arrayContaining(['aPoser-0', 'aPoser-1']));
    expect(ids('pied')).toEqual(['refus-de-lancer']);
    expect(racine.querySelector('.composition .surface-de-l-ecran .plateau'), 'le plateau occupe la surface, sous les cadres').not.toBeNull();
    expect(racine.querySelector('.composition .hud .plateau')).toBeNull();
    const [{ scene }] = rencontresGardees();
    const { x, y } = scene.entities.find((e) => e.kind === 'personnage')!.pos;
    const losange = racine.querySelector(`.editeur-de-la-rencontre .case[data-cle="${x},${y}"]`)!;
    pointer('pointerdown', losange, centre(x, y, scene.dimensions));
    pointer('pointerup', losange, centre(x, y, scene.dimensions), 0);
    expect(ids('inspecteur')).toEqual(expect.arrayContaining([`rencontre/${RENCONTRE_DE_L_ARENE}/allie`, `rencontre/${RENCONTRE_DE_L_ARENE}/ennemi`, `rencontre/${RENCONTRE_DE_L_ARENE}/enrole`, `rencontre/${RENCONTRE_DE_L_ARENE}/ia`, 'entite/supprimer']));
  });

  it('« Jouer » et « Mesurer » sont fermés, leur raison écrite dessous, tant qu’un camp de la rencontre qu’on lance est vide', () => {
    const rencontres = [rencontreComposee('Embuscade', [[CARRIERE, 'ennemi'], [PROFIL, 'ennemi']]), rencontreComposee('Duel', [[STATBLOC, 'allie'], [PROFIL, 'ennemi']])];
    expect(lancement(composition([], rencontres, 'Embuscade'))).toEqual([true, true, 'Ajoutez au moins un PNJ aux alliés pour lancer la rencontre.']);
    expect(lancement(composition([], rencontres, 'Duel'))).toEqual([false, false, null]);
  });
});

/** Ouvre la composition d'une page dont « Duel » pose le PNJ de carrière allié et `adversaire` ennemi, coche « Jouer
 *  aussi les ennemis à la main » si `ennemisALaMain`, puis presse son « Jouer » ; rend l'écran de combat. */
function jouerLeDuel(adversaire: SceneEntity, ennemisALaMain = false): HTMLElement {
  const racine = composition([], [rencontreComposee('Duel', [[CARRIERE, 'allie'], [adversaire, 'ennemi']])], 'Duel');
  if (ennemisALaMain) boutonDeLEditeur(racine, 'ennemisALaMain').click();
  tete(racine).querySelector<HTMLElement>('button[data-id="jouer"]')!.click();
  return racine.querySelector<HTMLElement>('.combat')!;
}

describe('« Jouer » en cadence manuelle', () => {
  poserLEcranDeJsdom();
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());
  sousLaCadence('manuel');

  it('au tour du PNJ allié, le combat attend le geste du MJ : la main montre ses offres, dont son attaque, et la fin du tour jouée, armée puis confirmée, fait avancer le combat', () => {
    const combat = jouerLeDuel({ ...CARRIERE, id: 'pnj-carriere-adverse' });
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
    const combat = jouerLeDuel({ ...CARRIERE, id: 'pnj-carriere-adverse' }, true);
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

describe('« Mesurer » joue la rencontre N fois sans l’ouvrir et en écrit le bilan', () => {
  beforeEach(() => localStorage.clear());
  sousLaCadence('manuel');

  it('en cadence automatique quelle que soit la préférence : N issues, et par camp ses N fois engagés, hors de combat et morts (#6546)', () => {
    const racine = composition([], [rencontreComposee('Duel', [[CARRIERE, 'allie'], [PROFIL, 'ennemi'], [{ ...PROFIL, id: 'pnj-profil-2' }, 'ennemi']])], 'Duel');
    tete(racine).querySelector<HTMLElement>('button[data-id="mesurer"]')!.click();
    expect(combatOuvert()).toBe(false);
    const bilan = tete(racine).querySelector('[data-id="bilan"]')?.textContent ?? '';
    const [, combats, victoires, defaites, impasses] = bilan.match(/^Sur (\d+) combats : (\d+) victoires? alliées?, (\d+) défaites?, (\d+) impasses?\./) ?? [];
    expect(bilan, bilan).toMatch(/Alliés : \d+ hors de combat et \d+ morts? sur 10 engagés\. Ennemis : \d+ hors de combat et \d+ morts? sur 20 engagés\.$/);
    expect([Number(combats), Number(victoires) + Number(defaites) + Number(impasses), Number(impasses)], bilan).toEqual([10, 10, 0]);
  }, 120_000);
});

describe('le document gardé', () => {
  beforeEach(() => localStorage.clear());
  it('la rencontre composée revient au rechargement, sa scène et sa rencontre à lancer', () => {
    const r = rencontreComposee('Duel', [[CARRIERE, 'allie'], [PROFIL, 'ennemi']]);
    page(ecrireLeDocument([range(CARRIERE, 'Duel')], [r]));
    presser(recharger(), 'garder');
    expect(rencontresGardees()).toEqual([JSON.parse(JSON.stringify(r))]);
    expect(gardes().map((p) => p.rencontre)).toEqual(['Duel', undefined]);
  });
});
