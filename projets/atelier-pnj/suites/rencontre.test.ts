// @vitest-environment jsdom
/** La page Rencontres, au clic : composer une rencontre et ses deux camps, son terrain par la galerie, tirer, mesurer un
 *  combat par tâche, la jouer et en revenir avec son bilan, y placer ses pions, y poser des personnages depuis
 *  Personnages. MyEdO/game#7507, MyEdO/game#6553, MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
import { texteDe } from '../../../src/lib/insecables.testkit';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { combatOuvert } from '../../../hotes/pions/ecranDeCombat';
import { cliquer, jouerAuClic, presserLaFenetre } from '../../../hotes/pions/ecranDeCombat.testkit';
import { centre, pointer, poserLePointeurDeJsdom } from '../../../hotes/pions/editeurDuPlateau.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { reglerUnePreference } from '../../../src/hote/preferences';
import { documentDeProjet, emptyNarratif, emptyScene, preferenceDef } from '../../../src/noyau';
import { aiDriven } from '../../../src/noyau/netOwnership';
import {
  auProfil,
  carrieresOuvertes,
  especeDuPersonnage,
  mesurerLaRencontre,
  ouvrirLaRencontre,
  personnageDuProfil,
  profilsDuBestiaire,
  tirageDuHasard,
  type SceneEntity,
} from '../atelier';
import { ecrireLeDocument, rencontreNeuve, type PnjGarde, type RencontreGardee } from '../mesPnj';
import { cat, choisir, cles, garder, gardes, ouvrir, page, presser, recharger, rencontreComposee, rencontresGardees } from './page.testkit';

const profils = profilsDuBestiaire();
/** Un profil du bestiaire dont l'espèce ouvre des carrières. */
const humanoide = profils.find((p) => {
  const espece = especeDuPersonnage(personnageDuProfil(p.id));
  return espece !== undefined && carrieresOuvertes(espece, false).length > 0;
})!.id;
const premiereCarriere = carrieresOuvertes(especeDuPersonnage(personnageDuProfil(humanoide))!, false)[0].id;

/** Un PNJ de carrière et un profil du bestiaire. */
const CARRIERE = { ...auProfil(personnageDuProfil(humanoide, 'pnj-carriere'), humanoide, { [premiereCarriere]: 1 }), label: 'Carrière de test' };
const PROFIL = { ...personnageDuProfil(humanoide, 'pnj-profil'), label: 'Profil de test' };

/** La page dont le document garde `pnj` et `rencontres`, au lieu Rencontres, celle de nom `nom` ouverte. */
function ouverte(pnj: readonly PnjGarde[], rencontres: readonly RencontreGardee[], nom?: string): HTMLElement {
  const racine = page(ecrireLeDocument(pnj, rencontres));
  presser(racine, 'lieu', 'rencontres');
  if (nom !== undefined) presser(racine, 'voirLaRencontre', nom);
  return racine;
}
const duel = () => rencontreComposee('Duel', [[CARRIERE, 'allie'], [PROFIL, 'ennemi']]);
const bouton = (racine: HTMLElement, a: string) => racine.querySelector<HTMLButtonElement>(`button[data-a="${a}"]`);
const texte = (racine: HTMLElement, sel: string) => texteDe(racine.querySelector(sel));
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
const boutonDeLEditeur = (racine: HTMLElement, id: string) => racine.querySelector<HTMLButtonElement>(`.placement [data-element="bouton"][data-id="${id}"]`)!;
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
  /** La scène vide `id`, une tuile d'eau sur son herbe : un terrain, que la galerie offre (`monterLesPlateaux`). */
  const terrain = (id: string) => {
    const vide = emptyScene(id, PLATEAU.w, PLATEAU.h, cat);
    return { ...vide, layers: vide.layers.map((l) => ({ ...l, tiles: l.tiles.map((t, i) => (i === 0 ? 'eau' : t)) })) };
  };
  const scene = { ...terrain('plateau-de-l-atelier'), label: 'Plateau de l’atelier', entities: [{ id: 'depart', kind: 'heroStart' as const, pos: { x: 1, y: 3 } }], entryPoints: { adverse: { x: 7, y: 0 } }, encounters: [{ id: 'rencontre', adversaire: { id: 'adverse' } }] };
  return [{ fichier: 'projets/de-test/paquet-projet.json', livre: {}, paquet: documentDeProjet({ type: 'projet', id: 'projet-de-test', label: 'Projet de test', icon: 'scenario/arene', versionContenu: 1, maison: 'fixture de test' }, [scene, { ...terrain('sans-depart'), label: 'Sans départ' }], { narratif: emptyNarratif() }) }];
};
/** Quitte le combat ouvert sur `ecran` par son menu. */
function quitter(ecran: HTMLElement): void {
  for (const sel of ['.combat-tete [data-geste="menu"]', '.pause [data-id="quitter"]', '.dialogues [data-geste="quitterLeCombat"]']) cliquer(ecran.querySelector(sel)!);
}

describe('la page Rencontres', () => {
  poserLEcranDeJsdom();
  poserLePointeurDeJsdom();
  beforeAll(() => {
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
    expect([bouton(racine, 'jouerLaRencontre')!.disabled, bouton(racine, 'mesurerLaRencontre')]).toEqual([true, null]);
    choisir(racine, 'ajouterALaRencontre', cles(racine, 'ajouterALaRencontre', 'allie')[0], { sorte: 'allie' });
    expect(document.activeElement!.closest('[data-camp]')!.getAttribute('data-camp')).toBe('allie');
    choisir(racine, 'ajouterALaRencontre', 'profil|loup', { sorte: 'ennemi' });
    expect(bouton(racine, 'jouerLaRencontre')!.disabled).toBe(false);
    const ennemis = () => racine.querySelector<HTMLElement>('[data-camp="ennemi"]')!;
    presser(ennemis(), 'plusDUn');
    presser(ennemis(), 'plusDUn');
    presser(ennemis(), 'moinsDUn');
    expect([lignes(racine, 'ennemi'), lignes(racine, 'allie')]).toEqual([[['Loup', 2]], [['Carrière de test', 1]]]);
    presser(ennemis(), 'ficheDeLaRencontre');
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
    const designer = (scene: string) => racine.querySelector<HTMLElement>(`.dialogues [data-scene="${scene}"][data-designer]`)!.click();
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
    expect(mesure(racine)).toMatch(/Sur 1 combat, .+Refaire l’essai$/);
    presser(racine, 'plusDUn');
    expect(mesure(racine)).toMatch(/^Est-ce équilibré/);
    presser(racine, 'mesurerLaRencontre');
    vi.runOnlyPendingTimers();
    presser(racine, 'lieu', 'personnages');
    vi.runOnlyPendingTimers();
    expect(vi.getTimerCount()).toBe(0);
    presser(racine, 'lieu', 'rencontres');
    expect(mesure(racine)).toMatch(/^Est-ce équilibré/);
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
    const lu = racine.querySelector('.bilan')!;
    expect(lu.querySelector('.issue')!.textContent).toMatch(/^Le camp allié (l’emporte|est vaincu)$/);
    expect(lu.textContent).toMatch(/Alliés debout \(\d+\).*Adversaires debout \(\d+\)/);
  }, 120_000);

  describe('le joueur à la main', () => {
    sousLaCadence('rapide');

    it('les raccourcis rangés pendant un combat reviennent au suivant, à la rencontre et au personnage gardé (MyEdO/game#7796)', () => {
      const racine = ouverte([{ entite: CARRIERE }], [duel()], 'Duel');
      const cases = () => [...racine.querySelectorAll('.combat .main #rapides .case-r > .rubrique')].map((c) => c.textContent);
      const jouer = () => {
        presser(racine, 'jouerLaRencontre');
        vi.runAllTimers();
        jouerAuClic(ecran, () => !!ecran.querySelector('.main [data-a="garnir"]'));
      };
      const ranger = (rang: number, action: string) => {
        cliquer(ecran.querySelector(`.main #rapides .case-r:nth-child(${rang}) [data-a="garnir"]`)!);
        cliquer([...ecran.querySelectorAll('.main #liste [data-jeu]')].find((b) => b.textContent === action)!);
      };
      const ecran = racine.querySelector<HTMLElement>('.combat')!;
      jouer();
      ranger(6, 'Défensive');
      expect(cases()[5]).toBe('Défensive');
      jouerAuClic(ecran, () => !combatOuvert());
      const barreDe = (x?: SceneEntity) => x?.combat?.barre?.rangs[5];
      const rangee = { actionId: 'defensive', cle: 'defensive' };
      expect([barreDe(rencontresGardees()[0].scene.entities.find((x) => x.label === CARRIERE.label)), barreDe(gardes()[0].entite)]).toEqual([rangee, rangee]);
      expect(lignes(racine, 'allie')).toEqual([['Carrière de test', 1]]);
      jouer();
      expect(cases()[5]).toBe('Défensive');
      ranger(5, 'Course');
      quitter(ecran);
      jouer();
      expect(cases().slice(4), 'le combat quitté les garde aussi').toEqual(['Course', 'Défensive']);
    }, 120_000);
  });

  it('quitter le combat revient à la rencontre, inchangée et sans bilan, prête à se rejouer (MyEdO/game#7797)', () => {
    const racine = ouverte([], [duel()], 'Duel');
    const avant = JSON.stringify(rencontresGardees());
    presser(racine, 'jouerLaRencontre');
    vi.runAllTimers();
    const ecran = racine.querySelector<HTMLElement>('.combat')!;
    quitter(ecran);
    expect([combatOuvert(), racine.querySelector<HTMLElement>('.vue')!.hidden, document.activeElement]).toEqual([false, false, bouton(racine, 'jouerLaRencontre')]);
    expect([JSON.stringify(rencontresGardees()), racine.querySelector('.bilan')]).toEqual([avant, null]);
    presser(racine, 'jouerLaRencontre');
    vi.runAllTimers();
    expect(combatOuvert()).toBe(true);
  }, 120_000);

  it.each([['jouerLaRencontre', '.combat'], ['placerSurLePlateau', '.placement']])('« %s » laisse derrière lui le message de la page', (geste, couche) => {
    const racine = ouverte([], [duel()], 'Duel');
    const message = racine.querySelector<HTMLElement>('#toast')!;
    message.textContent = 'Un message de la page';
    message.hidden = false;
    presser(racine, geste);
    expect([racine.querySelector<HTMLElement>(couche)!.hidden, message.hidden]).toEqual([false, true]);
  });

  describe('« Placer »', () => {
    /** La rencontre « Duel » ouverte au placement, ses zones et ses pions. */
    const placement = (r = rencontreComposee('Duel', [[CARRIERE, 'allie'], [PROFIL, 'ennemi']])) => {
      const racine = ouverte([{ entite: CARRIERE }], [r], 'Duel');
      presser(racine, 'placerSurLePlateau');
      const lieu = racine.querySelector<HTMLElement>('.placement')!;
      const ids = (sel: string) => [...lieu.querySelectorAll<HTMLElement>(`${sel} [data-id]`)].map((x) => x.dataset.id);
      const pions = () => [...lieu.querySelectorAll<HTMLElement>('.plateau .pion')];
      return { racine, lieu, ids, pions };
    };
    const places = () => rencontresGardees()[0].scene.entities.flatMap((e) => (e.kind === 'personnage' ? [e.pos] : []));

    it('montre une figurine par personnage, à son camp et à son nom, sans repère du décor ni cadre vide', () => {
      const arene = rencontreComposee('Duel', [[CARRIERE, 'allie'], [PROFIL, 'ennemi']]);
      const decor = [{ id: 'depart', kind: 'heroStart' as const, pos: { x: 3, y: 3 } }];
      const { lieu, ids, pions } = placement({ ...arene, scene: { ...arene.scene, entities: [...arene.scene.entities, ...decor], entryPoints: { porte: { x: 5, y: 5 } } } });
      expect(pions().map((p) => [p.dataset.bulle, p.classList.contains('camp-heros'), p.classList.contains('camp-ennemi'), p.querySelectorAll('svg.figurine').length]))
        .toEqual([['Carrière de test', true, false, 1], ['Profil de test', false, true, 1]]);
      expect([lieu.querySelectorAll('[data-repere], .plateau text, .plateau circle[data-id]').length, lieu.querySelector('.edition-inspecteur'), lieu.querySelector('[data-a="fermer-panneau"]')]).toEqual([0, null, null]);
      expect(ids('.hud')).toEqual(['rencontre', 'terrain', 'annuler', 'retablir', 'dupliquer', 'terminer', 'jouer', 'aide']);
      expect(ids('.plateau')).toHaveLength(2);
    });

    it('les figurines, leurs camps et leurs places sont ceux du combat', () => {
      const { racine, pions } = placement();
      const lire = (ps: HTMLElement[]) => ps.map((p) => [p.dataset.id, p.style.left, p.style.top, p.classList.contains('camp-ennemi'), p.querySelector('svg.figurine')!.outerHTML]).sort();
      const places = lire(pions());
      cliquer(boutonDeLEditeur(racine, 'jouer'));
      expect(lire([...racine.querySelectorAll<HTMLElement>('.combat .plateau .pion')])).toEqual(places);
      expect(places).toHaveLength(2);
    });

    it('« Jouer » y lance le combat, dont on revient à la rencontre ; un camp vide le ferme et dit pourquoi', () => {
      const { racine, lieu } = placement();
      cliquer(boutonDeLEditeur(racine, 'jouer'));
      vi.runAllTimers();
      const vue = racine.querySelector<HTMLElement>('.vue')!;
      expect([combatOuvert(), lieu.hidden, lieu.childElementCount, vue.hidden]).toEqual([true, true, 0, true]);
      quitter(racine.querySelector<HTMLElement>('.combat')!);
      expect([combatOuvert(), lieu.hidden, vue.hidden, document.activeElement]).toEqual([false, true, false, bouton(racine, 'jouerLaRencontre')]);
      presser(racine, 'placerSurLePlateau');
      toucher(racine, 'Duel');
      cliquer(boutonDeLEditeur(racine, 'pion/ennemi'));
      const ferme = boutonDeLEditeur(racine, 'jouer');
      expect([ferme.disabled, texte(lieu, '.edition-pied')]).toEqual([true, expect.stringContaining('Ajoutez un allié pour jouer.')]);
      cliquer(boutonDeLEditeur(racine, 'annuler'));
      expect(boutonDeLEditeur(racine, 'jouer').disabled).toBe(false);
    });

    it('le personnage choisi se nomme, et son inspecteur n’offre que son camp et son retrait', () => {
      const { racine, lieu, ids, pions } = placement();
      toucher(racine, 'Duel');
      expect(pions().map((p) => [p.classList.contains('actif'), p.querySelector('.nom-du-pion')?.textContent])).toEqual([[true, 'Carrière de test'], [false, undefined]]);
      expect(ids('.edition-inspecteur')).toEqual(['pion', 'pion/camp', 'pion/ennemi', 'pion/allie', 'entite/supprimer']);
      expect([...lieu.querySelectorAll('.edition-inspecteur button')].map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['Adversaire', 'false'], ['Allié', 'true'], ['Retirer de la rencontre', 'false']]);
    });

    it('un pion se glisse à sa case ; une case refusée le dit et le laisse où il est', () => {
      const { racine, lieu } = placement();
      const [, autre] = places();
      toucher(racine, 'Duel', { x: 4, y: 4 });
      expect(places()).toEqual([{ x: 4, y: 4 }, autre]);
      toucher(racine, 'Duel', autre);
      expect([places(), texte(lieu, '.edition-pied')]).toEqual([[{ x: 4, y: 4 }, autre], 'Personne ne tient ici : visez une case libre du terrain.']);
      toucher(racine, 'Duel', { x: 5, y: 4 });
      expect([places(), texte(lieu, '.edition-pied')]).toEqual([[{ x: 5, y: 4 }, autre], 'Glissez un personnage sur sa case.']);
    });

    it('dupliquer, retirer, annuler et changer de camp s’écrivent dans la scène ; « Retour » ramène à la rencontre, qui les relit', () => {
      const { racine, lieu, pions } = placement(rencontreComposee('Duel', [[CARRIERE, 'allie']]));
      toucher(racine, 'Duel');
      cliquer(boutonDeLEditeur(racine, 'dupliquer'));
      expect([membres('Duel'), places().length, pions().length]).toEqual([[['Carrière de test', 'allie'], ['Carrière de test', 'allie']], 2, 2]);
      cliquer(boutonDeLEditeur(racine, 'entite/supprimer'));
      expect([membres('Duel'), places().length, pions().length, lieu.querySelector('.edition-inspecteur')], 'la copie choisie quitte la scène').toEqual([[['Carrière de test', 'allie']], 1, 1, null]);
      cliquer(boutonDeLEditeur(racine, 'annuler'));
      expect([membres('Duel').length, pions().length]).toEqual([2, 2]);
      cliquer(boutonDeLEditeur(racine, 'retablir'));
      toucher(racine, 'Duel');
      cliquer(boutonDeLEditeur(racine, 'pion/ennemi'));
      expect(pions().map((p) => p.classList.contains('camp-ennemi'))).toEqual([true]);
      cliquer(lieu.querySelector<HTMLElement>('[data-id="terminer"]')!);
      expect([lieu.childElementCount, racine.querySelector<HTMLElement>('.vue')!.hidden, document.activeElement]).toEqual([0, false, bouton(racine, 'placerSurLePlateau')]);
      expect([lignes(racine, 'ennemi'), lignes(racine, 'allie')]).toEqual([[['Carrière de test', 1]], []]);
    });
  });

  it('un fichier d’une seule rencontre l’importe, le dit et l’ouvre', async () => {
    const racine = page(ecrireLeDocument([{ entite: CARRIERE }], []));
    const input = racine.querySelector<HTMLInputElement>('[data-a="importer"]')!;
    Object.defineProperty(input, 'files', { value: [new File([ecrireLeDocument([], [duel()])], 'duel.json')], configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(dit(racine)).toBe('1 rencontre importée.'));
    expect([racine.querySelector<HTMLInputElement>('[data-a="nomDeLaRencontre"]')?.value, gardes().length]).toEqual(['Duel', 1]);
  });

  it('« Ajouter à une rencontre », de la fiche gardée ou de la sélection, y pose sans quitter Personnages ; « Voir la rencontre » y mène', () => {
    const racine = page(ecrireLeDocument([{ entite: CARRIERE }, { entite: PROFIL }], []));
    expect(bouton(racine, 'dansUneRencontre'), 'un personnage neuf').toBeNull();
    ouvrir(racine);
    presser(racine, 'dansUneRencontre', 'fiche');
    choisir(racine, 'nomDeLaNeuve', 'Embuscade');
    presser(racine, 'campDansLaRencontre', 'allie');
    presser(racine, 'poserDansLaRencontre');
    expect(texteDe(dialogue(racine))).toContain('Carrière de test est dans « Embuscade ».');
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

/** Joue « Duel », le PNJ de carrière allié contre `adversaire`, les adversaires dirigés par le joueur si
 *  `lesDeuxCamps` ; rend l'écran de combat. */
function jouerLeDuel(adversaire: SceneEntity, lesDeuxCamps = false): HTMLElement {
  const racine = ouverte([], [rencontreComposee('Duel', [[CARRIERE, 'allie'], [adversaire, 'ennemi']])], 'Duel');
  if (lesDeuxCamps) racine.querySelector<HTMLElement>('[data-a="quiDirige"][data-sorte="ennemi"][data-k="joueur"]')!.click();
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

  it('les adversaires dirigés par « Vous », au tour de l’ennemi, la main montre ses offres et le combat attend le geste du MJ', () => {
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

describe('la cadence du joueur', () => {
  sousLaCadence();
  const deQui = (aLaMain: { allie: boolean; ennemi: boolean }) => {
    const r = duel();
    const { partie } = ouvrirLaRencontre(r.scene, r.combat!, 1, aLaMain);
    try {
      const jeu = partie.partie.etat();
      return jeu.battle!.combatants.map((c) => [c.label, aiDriven(jeu, c) ? 'IA' : 'joueur']);
    } finally {
      partie.partie.fermer();
    }
  };

  it.each((['manuel', 'rapide', 'auto'] as const).flatMap((cadence) => [true, false].flatMap((allie) => [true, false].map((ennemi) => ({ cadence, allie, ennemi })))))(
    'en cadence $cadence, chaque camp va à qui le dirige : les alliés au joueur ($allie), les adversaires au joueur ($ennemi)', ({ cadence, allie, ennemi }) => {
      reglerUnePreference(null, 'combat-cadence', cadence);
      expect(deQui({ allie, ennemi })).toEqual([[CARRIERE.label, allie ? 'joueur' : 'IA'], [PROFIL.label, ennemi ? 'joueur' : 'IA']]);
      expect(preferenceDef('combat-cadence')!.get(), 'le réglage du joueur reste le sien').toBe(cadence);
    });

  it('elle se choisit sur la page de la rencontre, se garde, et se ferme quand l’ordinateur dirige les alliés', () => {
    localStorage.clear();
    reglerUnePreference(null, 'combat-cadence', 'auto');
    const racine = ouverte([], [duel()], 'Duel');
    const lue = () => [...racine.querySelectorAll<HTMLButtonElement>('[data-a="cadenceDuCombat"]')].map((b) => `${b.dataset.k}${b.disabled ? ' fermée' : ''}${b.matches('.la') ? ' tenue' : ''}`);
    expect(lue(), 'une cadence Auto gardée laisse les alliés au joueur').toEqual(['manuel tenue', 'rapide']);
    presser(racine, 'cadenceDuCombat', 'rapide');
    expect([lue(), preferenceDef('combat-cadence')!.get(), JSON.parse(localStorage.getItem('wfrp4.prefs')!)]).toEqual([['manuel', 'rapide tenue'], 'rapide', { 'combat-cadence': 'rapide' }]);
    presser(racine, 'cadenceDuCombat', 'manuel');
    racine.querySelector<HTMLElement>('[data-a="quiDirige"][data-sorte="allie"][data-k="ordinateur"]')!.click();
    expect([lue(), preferenceDef('combat-cadence')!.get()]).toEqual([['manuel fermée', 'rapide tenue'], 'manuel']);
  });

  it('un combat mesuré et un personnage tiré au hasard rendent au joueur sa cadence et ses dés fixés : il mène ses alliés au combat suivant', () => {
    const lues = () => [preferenceDef('combat-cadence')!.get(), preferenceDef('des-fixes')!.get()];
    reglerUnePreference(null, 'combat-cadence', 'manuel');
    reglerUnePreference(null, 'des-fixes', true);
    onTestFinished(() => { reglerUnePreference(null, 'des-fixes', false); });
    const r = duel();
    mesurerLaRencontre(r.scene, r.combat!, 1, 1).next();
    expect(lues(), 'après l’essai').toEqual(['manuel', true]);
    tirageDuHasard(1, {});
    expect(lues(), 'après « Au hasard »').toEqual(['manuel', true]);
    reglerUnePreference(null, 'des-fixes', false);
    expect(deQui({ allie: true, ennemi: false })).toEqual([[CARRIERE.label, 'joueur'], [PROFIL.label, 'IA']]);
  });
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
