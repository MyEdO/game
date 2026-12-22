// @vitest-environment jsdom
/** La page Rencontres, au clic : composer une rencontre et ses deux camps, son terrain par la galerie, tirer, mesurer un
 *  combat par tâche, la jouer et en revenir avec son bilan, y placer ses pions, y poser des personnages depuis
 *  Personnages. MyEdO/game#7507, MyEdO/game#6553, MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { combatOuvert } from '../../../hotes/pions/ecranDeCombat';
import { cliquer, jouerAuClic, presserLaFenetre } from '../../../hotes/pions/ecranDeCombat.testkit';
import { centre, pointer, poserLePointeurDeJsdom } from '../../../hotes/pions/editeurDuPlateau.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { RENCONTRE_DE_L_ARENE } from '../../../src/hote/combat';
import { documentDeProjet, emptyNarratif, emptyScene } from '../../../src/noyau';
import { auProfil, carrieresOuvertes, especeDuPersonnage, personnageDuProfil, profilsDuBestiaire, type SceneEntity } from '../atelier';
import { ecrireLeDocument, rencontreNeuve, type PnjGarde, type RencontreGardee } from '../mesPnj';
import { cat, choisir, cles, cocher, garder, ouvrir, page, presser, recharger, rencontreComposee, rencontresGardees } from './page.testkit';

const profils = profilsDuBestiaire();
/** Un profil du bestiaire dont l'espèce ouvre des carrières. */
const humanoide = profils.find((p) => {
  const espece = especeDuPersonnage(personnageDuProfil(p.id));
  return espece !== undefined && carrieresOuvertes(espece, false).length > 0;
})!.id;
const premiereCarriere = carrieresOuvertes(especeDuPersonnage(personnageDuProfil(humanoide))!, false)[0].id;

/** Un PNJ de carrière et un profil du bestiaire. */
const CARRIERE = { ...auProfil(personnageDuProfil(humanoide, 'pnj-carriere'), humanoide, { [premiereCarriere]: 1 }), label: 'Carrière de test' };
const PROFIL = { ...personnageDuProfil(profils[Math.floor(profils.length / 2)].id, 'pnj-profil'), label: 'Profil de test' };

/** La page dont le document garde `pnj` et `rencontres`, au lieu Rencontres, celle de nom `nom` ouverte. */
function ouverte(pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[], nom?: string): HTMLElement {
  const racine = page(ecrireLeDocument(pnj, rencontres));
  presser(racine, 'lieu', 'rencontres');
  if (nom !== undefined) presser(racine, 'voirLaRencontre', nom);
  return racine;
}
const duel = () => rencontreComposee('Duel', [[CARRIERE, 'allie'], [PROFIL, 'ennemi']]);
const bouton = (racine: HTMLElement, a: string) => racine.querySelector<HTMLButtonElement>(`button[data-a="${a}"]`);
const texte = (racine: HTMLElement, sel: string) => racine.querySelector(sel)?.textContent;
/** Le dialogue ouvert, et ce qu'il dit sous son corps. */
const dialogue = (racine: HTMLElement) => racine.querySelector<HTMLElement>('.dialogues [role="dialog"]');
const dit = (racine: HTMLElement) => texte(racine, dialogue(racine) ? '.dialogues .message' : '#toast');
/** La ligne de la mesure : son état et sa lecture. */
const mesure = (racine: HTMLElement) => texte(racine, '.atelier-droite .ligne-de-liste[role="status"]')!;
/** Les lignes du camp `camp` de la rencontre ouverte : le nom et le nombre. */
const lignes = (racine: HTMLElement, camp: 'ennemi' | 'allie') =>
  [...racine.querySelectorAll(`[data-camp="${camp}"] .ligne-de-liste`)].map((l) => [l.querySelector('.n > span')!.textContent, Number(l.querySelector('b.chiffres')!.textContent)]);
/** Les membres de la rencontre qu'on lance de la rencontre gardée `nom` : leur libellé et leur camp. */
function membres(nom: string): [string | undefined, string][] {
  const r = rencontresGardees().find((x) => x.nom === nom)!;
  const enc = r.scene.encounters.find((x) => x.id === r.combat);
  return (enc?.members ?? []).map((m) => [r.scene.entities.find((x) => x.id === m.entityId.id)?.label, m.side === 'allie' ? 'allie' : 'ennemi']);
}
/** Le bouton de l'éditeur du plateau d'id `id`. */
const boutonDeLEditeur = (racine: HTMLElement, id: string) => racine.querySelector<HTMLElement>(`.placement [data-element="bouton"][data-id="${id}"]`)!;
/** Appuie le premier personnage posé de la rencontre gardée `nom` sur le plateau et le relâche à `vers`, sa case d'office. */
function toucher(racine: HTMLElement, nom: string, vers?: { x: number; y: number }): void {
  const { scene } = rencontresGardees().find((x) => x.nom === nom)!;
  const { x, y } = scene.entities.find((e) => e.kind === 'personnage')!.pos;
  const but = vers ?? { x, y };
  const losange = (c: { x: number; y: number }) => racine.querySelector(`.placement .case[data-cle="${c.x},${c.y}"]`)!;
  pointer('pointerdown', losange({ x, y }), centre(x, y, scene.dimensions));
  if (vers) pointer('pointermove', losange(vers), centre(vers.x, vers.y, scene.dimensions));
  pointer('pointerup', losange(but), centre(but.x, but.y, scene.dimensions), 0);
}

/** Le paquet d'un projet que la page lit au choix d'un terrain : une scène, sa rencontre et son entrée adverse, et une
 *  autre sans départ, où personne ne se pose. */
const PLATEAU = { w: 8, h: 6 };
const paquetDeTest = () => {
  const scene = { ...emptyScene('plateau-de-l-atelier', PLATEAU.w, PLATEAU.h, cat), label: 'Plateau de l’atelier', entities: [{ id: 'depart', kind: 'heroStart' as const, pos: { x: 1, y: 3 } }], entryPoints: { adverse: { x: 7, y: 0 } }, encounters: [{ id: 'rencontre', adversaire: { id: 'adverse' } }] };
  return [{ fichier: 'projets/de-test/paquet-projet.json', paquet: documentDeProjet({ type: 'projet', id: 'projet-de-test', label: 'Projet de test', icon: 'scenario/arene', versionContenu: 1, maison: 'fixture de test' }, [scene, { ...emptyScene('sans-depart', PLATEAU.w, PLATEAU.h, cat), label: 'Sans départ' }], { narratif: emptyNarratif() }) }];
};
/** L'observateur du navigateur, réduit à ce que la page des plateaux en lit : chaque vue observée paraît aussitôt. */
class ObservateurImmediat {
  constructor(private readonly rappel: IntersectionObserverCallback) {}
  observe(target: Element) { this.rappel([{ isIntersecting: true, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver); }
  unobserve() {}
}

describe('la page Rencontres', () => {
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

  it('« Nouvelle » l’ouvre, son nom sélectionné ; un nom pris se refuse, se dit et se relit au document', () => {
    const racine = ouverte([], [rencontreNeuve('Prise')]);
    presser(racine, 'nouvelleRencontre');
    const champ = () => racine.querySelector<HTMLInputElement>('[data-a="nomDeLaRencontre"]')!;
    expect([document.activeElement, champ().value.slice(champ().selectionStart!, champ().selectionEnd!)]).toEqual([champ(), 'Rencontre 1']);
    choisir(racine, 'nomDeLaRencontre', 'Prise');
    expect([champ().value, dit(racine)]).toEqual(['Rencontre 1', '« Prise » est déjà le nom d’une autre rencontre.']);
    choisir(racine, 'nomDeLaRencontre', 'Le pont');
    expect([champ().value, rencontresGardees().map((r) => r.nom), dit(racine)]).toEqual(['Le pont', ['Prise', 'Le pont'], '']);
  });

  it('un gardé et un profil entrent à leur camp, le champ reprend le focus ; le nombre se règle, la fiche passe en face', () => {
    const racine = ouverte([{ entite: CARRIERE }], [rencontreNeuve('Pont'), rencontreNeuve('Autre')], 'Pont');
    expect([bouton(racine, 'jouerLaRencontre')!.disabled, bouton(racine, 'mesurerLaRencontre')!.disabled]).toEqual([true, true]);
    choisir(racine, 'ajouterALaRencontre', cles(racine, 'ajouterALaRencontre', 'allie')[0], { sorte: 'allie' });
    expect(document.activeElement!.closest('[data-camp]')!.getAttribute('data-camp')).toBe('allie');
    choisir(racine, 'ajouterALaRencontre', 'profil|loup', { sorte: 'ennemi' });
    expect(bouton(racine, 'jouerLaRencontre')!.disabled).toBe(false);
    presser(racine, 'plusDUn');
    presser(racine, 'plusDUn');
    presser(racine, 'moinsDUn');
    expect([lignes(racine, 'ennemi'), lignes(racine, 'allie')]).toEqual([[['Loup', 2]], [['Carrière de test', 1]]]);
    presser(racine, 'ficheDeLaRencontre');
    presser(racine, 'passerEnFace');
    expect([lignes(racine, 'ennemi'), lignes(racine, 'allie'), dialogue(racine)]).toEqual([[], [['Carrière de test', 1], ['Loup', 2]], null]);
    expect(membres('Autre')).toEqual([]);
  });

  it('le terrain se choisit dans la galerie ou se vide, ses personnages restent ; un échec se dit et se retente ; une réponse tardive n’écrit rien', async () => {
    const racine = ouverte([], [duel()], 'Duel');
    const terrain = () => rencontresGardees()[0].scene.id;
    const appel = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('[]', { status: 503, statusText: 'Indisponible' }));
    try {
      presser(racine, 'changerDeTerrain');
      await vi.waitFor(() => expect(dit(racine)).toBe('Les terrains ne se chargent pas : Indisponible'));
      expect(bouton(dialogue(racine)!, 'terrainVide')).not.toBeNull();
      presser(racine, 'fermerDialogue');
      for (const tardive of [new Response(JSON.stringify(paquetDeTest())), new Response('', { status: 503, statusText: 'Trop tard' })]) {
        let repondre!: (r: Response) => void;
        appel.mockReturnValueOnce(new Promise((k) => { repondre = k; }));
        presser(racine, 'changerDeTerrain');
        presser(racine, 'fermerDialogue');
        presser(racine, 'supprimerLaRencontre');
        repondre(tardive);
        await vi.advanceTimersByTimeAsync(10);
        expect([racine.querySelector('[data-designer]'), dialogue(racine)!.getAttribute('aria-label'), dit(racine)]).toEqual([null, 'Supprimer Duel ?', '']);
        presser(racine, 'fermerDialogue');
      }
    } finally {
      appel.mockRestore();
    }
    presser(racine, 'changerDeTerrain');
    await vi.waitFor(() => expect(racine.querySelector('.dialogues [data-designer]')).not.toBeNull());
    const designer = (scene: string) => racine.querySelector<HTMLElement>(`.dialogues [data-scene="${scene}"] [data-designer]`)!.click();
    designer('sans-depart');
    expect([terrain(), membres('Duel').length, dit(racine)]).toEqual(['arene', 2, 'Personne ne tient sur ce terrain : la rencontre garde le sien.']);
    bouton(racine, 'changerDeTerrain')!.focus();
    presser(racine, 'changerDeTerrain');
    await vi.waitFor(() => expect(racine.querySelector('.dialogues [data-designer]')).not.toBeNull());
    designer('plateau-de-l-atelier');
    expect([terrain(), dialogue(racine), membres('Duel').length, document.activeElement]).toEqual(['plateau-de-l-atelier', null, 2, bouton(racine, 'changerDeTerrain')]);
    presser(racine, 'changerDeTerrain');
    presser(racine, 'terrainVide');
    expect([terrain(), membres('Duel').length]).toEqual(['arene', 2]);
  });

  it('tirer au hasard, puis à nouveau : la bande remplace la précédente, l’adversaire du MJ reste', () => {
    const racine = ouverte([], [duel(), rencontreComposee('Sans allié', [[PROFIL, 'ennemi']])], 'Duel');
    presser(racine, 'tirerUneBande');
    presser(racine, 'dangerDuTirage', 'facile');
    expect(texte(racine, '.dialogues .corps')).toMatch(/Valeur visée : .+, soit 40 % de ce que valent vos alliés \(.+\)\./);
    presser(racine, 'fermerDialogue');
    presser(racine, 'voirLaRencontre', 'Sans allié');
    presser(racine, 'tirerUneBande');
    presser(racine, 'dangerDuTirage', 'mortelle');
    presser(racine, 'tirerLaBande');
    expect(lignes(racine, 'ennemi').length).toBeGreaterThan(1);
    presser(racine, 'tirerANouveau');
    expect(lignes(racine, 'ennemi')[0]).toEqual(['Profil de test', 1]);
    expect(texte(racine, '[data-camp="ennemi"]')).toMatch(/Tirés : .+ visés/);
  });

  it('mesure un combat par tâche ; arrêtée puis relancée, une seule boucle ; un changement ou un autre lieu l’efface et l’arrête', () => {
    const racine = ouverte([], [duel()], 'Duel');
    presser(racine, 'mesurerLaRencontre');
    expect([mesure(racine), vi.getTimerCount()]).toEqual([expect.stringContaining('Combat 1 sur 20'), 1]);
    vi.runOnlyPendingTimers();
    vi.runOnlyPendingTimers();
    expect(mesure(racine)).toMatch(/^Combat 3 sur 20 · .+Sur 2 combats/);
    presser(racine, 'arreterLaMesure');
    presser(racine, 'mesurerLaRencontre');
    expect(vi.getTimerCount(), 'deux boucles').toBe(1);
    vi.runOnlyPendingTimers();
    expect(mesure(racine)).toMatch(/^Combat 2 sur 20/);
    presser(racine, 'arreterLaMesure');
    vi.runAllTimers();
    expect(mesure(racine)).toMatch(/Sur 1 combat, .+Mesurer$/);
    presser(racine, 'plusDUn');
    expect(mesure(racine)).toMatch(/^Difficulté/);
    presser(racine, 'mesurerLaRencontre');
    vi.runOnlyPendingTimers();
    presser(racine, 'lieu', 'personnages');
    vi.runOnlyPendingTimers();
    expect(vi.getTimerCount()).toBe(0);
    presser(racine, 'lieu', 'rencontres');
    expect(mesure(racine)).toMatch(/^Difficulté/);
  }, 120_000);

  it('« Jouer » joue le combat jusqu’à son issue, et revient à la rencontre avec son bilan', () => {
    const racine = ouverte([], [duel()], 'Duel');
    presser(racine, 'jouerLaRencontre');
    vi.runAllTimers();
    const ecran = racine.querySelector<HTMLElement>('.combat')!;
    const vue = racine.querySelector<HTMLElement>('.vue')!;
    expect([combatOuvert(), vue.hidden]).toEqual([true, true]);
    expect([ecran.querySelectorAll('.plateau .pion.camp-heros').length, ecran.querySelectorAll('.plateau .pion.camp-ennemi').length]).toEqual([1, 1]);
    jouerAuClic(ecran, () => !combatOuvert());
    expect([combatOuvert(), vue.hidden, document.activeElement]).toEqual([false, false, bouton(racine, 'jouerLaRencontre')]);
    expect(texte(racine, '.bilan')).toMatch(/^Dernier combatLe camp allié (l’emporte|est vaincu)\. Survivants alliés : .+\. Survivants adversaires : .+\.$/);
  }, 120_000);

  it('« Placer » : déplacer, dupliquer, retirer un pion s’écrit dans la scène ; l’éditeur n’a pas d’autre commande, et la croix ramène à la rencontre', () => {
    const racine = ouverte([{ entite: CARRIERE }], [rencontreComposee('Duel', [[CARRIERE, 'allie']])], 'Duel');
    presser(racine, 'placerSurLePlateau');
    const hud = racine.querySelector<HTMLElement>('.placement .hud')!;
    expect([...hud.querySelectorAll<HTMLElement>('[data-id]')].map((x) => x.dataset.id)).toEqual(['rencontre', 'terrain', 'annuler', 'retablir', 'copier', 'coller', 'dupliquer']);
    toucher(racine, 'Duel', { x: 4, y: 4 });
    expect(rencontresGardees()[0].scene.entities.flatMap((e) => (e.kind === 'personnage' ? [e.pos] : []))).toEqual([{ x: 4, y: 4 }]);
    cliquer(boutonDeLEditeur(racine, 'dupliquer'));
    expect(membres('Duel')).toEqual([['Carrière de test', 'allie'], ['Carrière de test', 'allie']]);
    cliquer(boutonDeLEditeur(racine, `rencontre/${RENCONTRE_DE_L_ARENE}/enrole`));
    expect(membres('Duel'), 'la copie sélectionnée, retirée').toEqual([['Carrière de test', 'allie']]);
    toucher(racine, 'Duel');
    expect(membres('Duel'), 'la copie retirée le reste').toEqual([['Carrière de test', 'allie']]);
    cliquer(boutonDeLEditeur(racine, `rencontre/${RENCONTRE_DE_L_ARENE}/ennemi`));
    hud.querySelector<HTMLButtonElement>('[data-a="fermer-panneau"]')!.click();
    expect([racine.querySelector('.placement')!.childElementCount, racine.querySelector<HTMLElement>('.vue')!.hidden, document.activeElement]).toEqual([0, false, bouton(racine, 'placerSurLePlateau')]);
    expect([lignes(racine, 'ennemi'), lignes(racine, 'allie')]).toEqual([[['Carrière de test', 1]], []]);
  });

  it('« Dans une rencontre », de la fiche gardée ou de la sélection, y pose sans quitter Personnages ; « Voir la rencontre » y mène', () => {
    const racine = page(ecrireLeDocument([{ entite: CARRIERE }, { entite: PROFIL }], []));
    expect(bouton(racine, 'dansUneRencontre'), 'un personnage neuf').toBeNull();
    ouvrir(racine);
    presser(racine, 'dansUneRencontre', 'fiche');
    choisir(racine, 'nomDeLaNeuve', 'Embuscade');
    presser(racine, 'campDansLaRencontre', 'allie');
    presser(racine, 'poserDansLaRencontre');
    expect(dialogue(racine)!.textContent).toContain('Carrière de test est dans « Embuscade ».');
    presser(racine, 'fermerDialogue');
    expect(racine.querySelector('.mes-personnages')).not.toBeNull();
    presser(racine, 'choisirPlusieurs');
    expect(bouton(racine, 'dansUneRencontre')!.disabled).toBe(true);
    presser(racine, 'toutChoisir');
    presser(racine, 'dansUneRencontre', 'selection');
    choisir(racine, 'nombreDansLaRencontre', '2');
    presser(racine, 'poserDansLaRencontre');
    presser(racine, 'voirLaRencontre', 'Embuscade');
    expect([dialogue(racine), racine.querySelector<HTMLInputElement>('[data-a="nomDeLaRencontre"]')!.value]).toEqual([null, 'Embuscade']);
    expect([lignes(racine, 'ennemi').map(([, n]) => n), lignes(racine, 'allie')]).toEqual([[2, 2], [['Carrière de test', 1]]]);
  });

  it('Échap ferme son dialogue ; « Supprimer » confirmé n’ôte qu’elle', () => {
    const racine = ouverte([], [duel(), rencontreNeuve('Autre')], 'Duel');
    presser(racine, 'supprimerLaRencontre');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect([dialogue(racine), rencontresGardees().length]).toEqual([null, 2]);
    presser(racine, 'supprimerLaRencontre');
    presser(racine, 'oublierLaRencontre');
    expect([rencontresGardees().map((r) => r.nom), racine.querySelector('[data-camp]')]).toEqual([['Autre'], null]);
  });
});

/** Joue « Duel », le PNJ de carrière allié contre `adversaire`, « Jouer aussi les adversaires » coché si
 *  `adversairesALaMain` ; rend l'écran de combat. */
function jouerLeDuel(adversaire: SceneEntity, adversairesALaMain = false): HTMLElement {
  const racine = ouverte([], [rencontreComposee('Duel', [[CARRIERE, 'allie'], [adversaire, 'ennemi']])], 'Duel');
  if (adversairesALaMain) cocher(racine, 'adversairesALaMain', true);
  presser(racine, 'jouerLaRencontre');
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
    const offerte = () => ecran.querySelector<HTMLElement>('.main [data-id="fin-de-tour"]:not([disabled])');
    for (let n = 0; n < 20 && !offerte(); n++) {
      presserLaFenetre(ecran);
      vi.runAllTimers();
    }
    const fin = offerte();
    expect(fin, 'le tour du PNJ allié n’attend pas le MJ').toBeTruthy();
    expect([ecran.querySelector('.pion.actif')!.classList.contains('camp-heros'), !!ecran.querySelector('.main #gestes [data-id="attaque"]:not([disabled])')],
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

  it('« Jouer aussi les adversaires » coché, au tour de l’ennemi, la main montre ses offres et le combat attend le geste du MJ', () => {
    const combat = jouerLeDuel({ ...CARRIERE, id: 'pnj-carriere-adverse' }, true);
    const ecran = combat.firstElementChild as HTMLElement;
    vi.runAllTimers();
    const auTourDeLEnnemi = () => !!ecran.querySelector('.pion.actif.camp-ennemi') && !!ecran.querySelector('.main [data-id="fin-de-tour"]:not([disabled])');
    for (let n = 0; n < 40 && !auTourDeLEnnemi(); n++) {
      const fin = ecran.querySelector<HTMLElement>('.main [data-id="fin-de-tour"]:not([disabled])');
      if (fin) {
        cliquer(fin);
        vi.runAllTimers();
        const confirmer = ecran.querySelector<HTMLElement>('.main [data-id="fin-de-tour"]:not([disabled])');
        if (confirmer) cliquer(confirmer);
      } else presserLaFenetre(ecran);
      vi.runAllTimers();
    }
    expect([auTourDeLEnnemi(), !!ecran.querySelector('.main #gestes [data-id="attaque"]:not([disabled])')], 'le tour de l’ennemi n’attend pas le MJ').toEqual([true, true]);
    const tour = () => `${ecran.querySelector('#round')!.textContent}/${ecran.querySelector('.pion.actif')?.getAttribute('data-id')}`;
    const avant = tour();
    vi.runAllTimers();
    expect(tour(), 'l’IA joue l’ennemi à la place du MJ').toBe(avant);
  }, 120_000);
});

describe('le document gardé', () => {
  beforeEach(() => localStorage.clear());
  it('la rencontre composée revient au rechargement, sa scène et sa rencontre à lancer', () => {
    const r = rencontreComposee('Duel', [[CARRIERE, 'allie'], [PROFIL, 'ennemi']]);
    page(ecrireLeDocument([{ entite: CARRIERE }], [r]));
    garder(recharger());
    expect(rencontresGardees()).toEqual([JSON.parse(JSON.stringify(r))]);
  });
});
