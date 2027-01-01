// @vitest-environment jsdom
/** La page Rencontres, au clic : composer une rencontre et ses deux camps, son terrain par la galerie, tirer, mesurer un
 *  combat par tâche, la jouer et en revenir avec son bilan, y placer ses pions, y poser des personnages depuis
 *  Personnages. MyEdO/game#7507, MyEdO/game#6553, MyEdO/game#5706, MyEdO/game#6541, MyEdO/game#6549 */
import { texteDe } from '../../../src/lib/insecables.testkit';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { combatOuvert } from '../../../hotes/pions/combatALEcran';
import { cliquer, jouerAuClic, presserLaFenetre } from '../../../hotes/pions/ecranDeCombat.testkit';
import { centre, pointer, poserLePointeurDeJsdom } from '../../../hotes/pions/surfaceDEdition.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { argumentsDuVerbe } from '../../../src/hote/geste';
import { VERBES } from '../../../src/hote/verbes.generated';
import { reglerUnePreference } from '../../../src/hote/preferences';
import { documentDeProjet, emptyNarratif, emptyScene, preferenceDef } from '../../../src/noyau';
import { aiDriven } from '../../../src/noyau/netOwnership';
import { auProfil, carrieresOuvertes, especeDuPersonnage, personnageDuProfil, profilsDuBestiaire, type SceneEntity } from '../atelier';
import { tirageDuHasard } from '../magie';
import { mesurerLaRencontre, ouvrirLaRencontre } from '../combatDeRencontre';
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
/** Presse « Jouer » à la rencontre ouverte, et attend l'écran de combat que la page charge. */
async function jouer(racine: HTMLElement): Promise<void> {
  presser(racine, 'jouerLaRencontre');
  await vi.dynamicImportSettled();
}
const duel = () => rencontreComposee('Duel', [[CARRIERE, 'groupe'], [PROFIL, 'ennemis']]);
const bouton = (racine: HTMLElement, a: string) => racine.querySelector<HTMLButtonElement>(`button[data-a="${a}"]`);
const texte = (racine: HTMLElement, sel: string) => texteDe(racine.querySelector(sel));
/** Le dialogue ouvert, et ce qu'il dit sous son corps. */
const dialogue = (racine: HTMLElement) => racine.querySelector<HTMLElement>('.dialogues [role="dialog"]');
const ferme = (racine: HTMLElement, nom: string) => [...racine.querySelectorAll('.rencontres-en-scene button')].find((b) => b.textContent!.startsWith(nom))!.getAttribute('aria-disabled') === 'true';
const dit = (racine: HTMLElement) => texte(racine, dialogue(racine) ? '.dialogues .message' : '#toast');
/** Ce que le pied dit de l'essai : son état, son geste, sa lecture. */
const mesure = (racine: HTMLElement) => texteDe([...racine.querySelectorAll('.gs-reglage')].find((r) => r.querySelector('[data-a="mesurerLaRencontre"], [data-a="arreterLaMesure"]')) ?? null)!;
/** L'issue du dernier combat au pied de la page, et qui y reste debout. */
const bilan = (racine: HTMLElement) => texteDe([...racine.querySelectorAll('.gs-reglage')].find((r) => /camp allié/.test(r.querySelector('b')!.textContent!)) ?? null);
/** Les lignes du camp `camp` de la rencontre ouverte : le nom et le nombre. */
const lignes = (racine: HTMLElement, camp: 'ennemis' | 'groupe') =>
  [...racine.querySelectorAll(`[data-camp="${camp}"] .gs-effectif`)].map((l) => [l.querySelector('.gs-elu > b')!.textContent, Number(l.querySelector('input')!.value)]);
/** Les membres de la rencontre qu'on lance de la rencontre gardée `nom` : leur libellé et leur camp. */
function membres(nom: string): [string | undefined, string][] {
  const r = rencontresGardees().find((x) => x.nom === nom)!;
  const enc = r.scene.encounters.find((x) => x.id === r.combat);
  return (enc?.members ?? []).map((m) => [r.scene.entities.find((x) => x.id === m.entityId.id)?.label, m.camp ?? 'ennemis']);
}
/** Appuie le premier personnage posé de la rencontre gardée `nom` sur le terrain, le glisse par `trajet` et le relâche à sa
 *  dernière case, la sienne d'office. */
function toucher(racine: HTMLElement, nom: string, ...trajet: { x: number; y: number }[]): void {
  const { scene } = rencontresGardees().find((x) => x.nom === nom)!;
  const { x, y } = scene.entities.find((e) => e.kind === 'personnage')!.pos;
  const but = trajet[trajet.length - 1] ?? { x, y };
  const losange = (c: { x: number; y: number }) => racine.querySelector(`.rencontres-en-scene .case[data-cle="${c.x},${c.y}"]`)!;
  pointer('pointerdown', losange({ x, y }), centre(x, y, scene.dimensions));
  for (const c of trajet) pointer('pointermove', losange(c), centre(c.x, c.y, scene.dimensions));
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
  return [{ fichier: 'projets/de-test/paquet-projet.json', composition: {}, paquet: documentDeProjet({ type: 'projet', id: 'projet-de-test', label: 'Projet de test', icon: 'scenario/arene', versionContenu: 1, maison: 'fixture de test' }, [scene, { ...terrain('sans-depart'), label: 'Sans départ' }], { narratif: emptyNarratif() }) }];
};
/** Quitte le combat ouvert sur `ecran` par son menu. */
function quitter(ecran: HTMLElement): void {
  for (const sel of ['.combat-tete [data-geste="menu"]', '.gs-pause [data-jeu*="quitter"]', '.dialogues [data-geste="quitterLeCombat"]']) cliquer(ecran.querySelector(sel)!);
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
    expect([ferme(racine, 'Jouer le combat'), bouton(racine, 'mesurerLaRencontre')]).toEqual([true, null]);
    choisir(racine, 'ajouterALaRencontre', cles(racine, 'ajouterALaRencontre', 'groupe')[0], { sorte: 'groupe' });
    expect(document.activeElement!.closest('[data-camp]')!.getAttribute('data-camp')).toBe('groupe');
    choisir(racine, 'ajouterALaRencontre', 'profil|loup', { sorte: 'ennemis' });
    expect(ferme(racine, 'Jouer le combat')).toBe(false);
    const ennemis = () => racine.querySelector<HTMLElement>('[data-camp="ennemis"]')!;
    presser(ennemis(), 'plusDUn');
    presser(ennemis(), 'plusDUn');
    presser(ennemis(), 'moinsDUn');
    expect([lignes(racine, 'ennemis'), lignes(racine, 'groupe')]).toEqual([[['Loup', 2]], [['Carrière de test', 1]]]);
    presser(ennemis(), 'ficheDeLaRencontre');
    presser(racine, 'passerEnFace');
    expect([lignes(racine, 'ennemis'), lignes(racine, 'groupe'), dialogue(racine)]).toEqual([[], [['Carrière de test', 1], ['Loup', 2]], null]);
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
    expect(racine.querySelectorAll('.rencontres-en-scene .plateau .pion')).toHaveLength(2);
    presser(racine, 'changerDeTerrain');
    presser(racine, 'terrainVide');
    expect([terrain(), membres('Duel').length]).toEqual(['arene', 2]);
  });

  it('tirer au hasard, puis à nouveau : la bande remplace la précédente, l’adversaire du MJ reste', () => {
    const racine = ouverte([], [duel(), rencontreComposee('Sans allié', [[PROFIL, 'ennemis']])], 'Duel');
    presser(racine, 'tirerUneBande');
    presser(racine, 'dangerDuTirage', 'facile');
    expect(texte(racine, '.dialogues .corps')).toContain('ajuste leur nombre à vos alliés');
    presser(racine, 'fermerDialogue');
    presser(racine, 'quitterLaRencontre');
    presser(racine, 'voirLaRencontre', 'Sans allié');
    presser(racine, 'tirerUneBande');
    presser(racine, 'dangerDuTirage', 'mortelle');
    presser(racine, 'tirerLaBande');
    expect(lignes(racine, 'ennemis').length).toBeGreaterThan(1);
    presser(racine, 'tirerANouveau');
    expect(lignes(racine, 'ennemis')[0]).toEqual(['Profil de test', 1]);
  });

  it('mesure un combat par tâche ; arrêtée puis relancée, une seule boucle ; un changement ou un autre lieu l’efface et l’arrête', () => {
    const racine = ouverte([], [duel()], 'Duel');
    presser(racine, 'mesurerLaRencontre');
    expect([mesure(racine), vi.getTimerCount()]).toEqual([expect.stringContaining('Essai 1 sur 20'), 1]);
    vi.runOnlyPendingTimers();
    vi.runOnlyPendingTimers();
    expect(mesure(racine)).toMatch(/^Essai 3 sur 20 · .+Sur 2 combats/);
    presser(racine, 'arreterLaMesure');
    presser(racine, 'mesurerLaRencontre');
    expect(vi.getTimerCount(), 'deux boucles').toBe(1);
    vi.runOnlyPendingTimers();
    expect(mesure(racine)).toMatch(/^Essai 2 sur 20/);
    presser(racine, 'arreterLaMesure');
    vi.runAllTimers();
    expect(mesure(racine)).toMatch(/Refaire l’essaiLire le récitSur 1 combat, /);
    presser(racine, 'plusDUn');
    expect(mesure(racine)).toMatch(/^Est-ce équilibré/);
    presser(racine, 'mesurerLaRencontre');
    vi.runOnlyPendingTimers();
    presser(racine, 'quitterLaRencontre');
    vi.runOnlyPendingTimers();
    expect(vi.getTimerCount()).toBe(0);
    presser(racine, 'voirLaRencontre', 'Duel');
    expect(mesure(racine)).toMatch(/^Est-ce équilibré/);
  }, 120_000);

  it('« Jouer » joue le combat jusqu’à son issue, et revient à la rencontre avec son bilan', async () => {
    const racine = ouverte([], [duel()], 'Duel');
    await jouer(racine);
    vi.runAllTimers();
    const ecran = racine.querySelector<HTMLElement>('.combat')!;
    const scene = racine.querySelector<HTMLElement>('.rencontres-en-scene')!;
    expect([combatOuvert(), scene.hidden]).toEqual([true, true]);
    expect([ecran.querySelectorAll('.plateau .pion.camp-groupe').length, ecran.querySelectorAll('.plateau .pion.camp-ennemis').length]).toEqual([1, 1]);
    jouerAuClic(ecran, () => !combatOuvert());
    expect([combatOuvert(), scene.hidden, document.activeElement]).toEqual([false, false, bouton(racine, 'jouerLaRencontre')]);
    expect(bilan(racine)).toMatch(/^Le camp allié (l’emporte|est vaincu)Lire le récitAlliés debout : .+ Adversaires debout : /);
  }, 120_000);

  describe('le joueur à la main', () => {
    sousLaCadence('rapide');

    it('les raccourcis rangés pendant un combat reviennent au suivant, à la rencontre et au personnage gardé (MyEdO/game#7796)', async () => {
      const racine = ouverte([{ entite: CARRIERE }], [duel()], 'Duel');
      const cases = () => [...racine.querySelectorAll('.combat .main .case-r > button')].map((c) => c.getAttribute('aria-label'));
      const jouerJusquALaMain = async () => {
        await jouer(racine);
        vi.runAllTimers();
        jouerAuClic(ecran, () => !!ecran.querySelector('.main .case-r > button'));
      };
      const ranger = (rang: number, action: string) => {
        ecran.querySelector(`.main .case-r:nth-child(${rang}) button`)!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        cliquer([...ecran.querySelectorAll('.main [data-piece="liste"] [data-jeu]')].find((b) => b.textContent === action)!);
      };
      const ecran = racine.querySelector<HTMLElement>('.combat')!;
      await jouerJusquALaMain();
      ranger(6, 'Défensive (Esquive)');
      expect(cases()[5]).toBe('Défensive (Esquive)');
      jouerAuClic(ecran, () => !combatOuvert());
      const barreDe = (x?: SceneEntity) => x?.combat?.barre?.rangs[5];
      const rangee = { actionId: 'defensive', cle: 'defense-esquive' };
      expect([barreDe(rencontresGardees()[0].scene.entities.find((x) => x.label === CARRIERE.label)), barreDe(gardes()[0].entite)]).toEqual([rangee, rangee]);
      expect(lignes(racine, 'groupe')).toEqual([['Carrière de test', 1]]);
      await jouerJusquALaMain();
      expect(cases()[5]).toBe('Défensive (Esquive)');
      ranger(5, 'Course');
      quitter(ecran);
      await jouerJusquALaMain();
      expect(cases().slice(4), 'le combat quitté les garde aussi').toEqual(['Course', 'Défensive (Esquive)']);
    }, 120_000);
  });

  it('quitter le combat revient à la rencontre, inchangée et sans bilan, prête à se rejouer (MyEdO/game#7797)', async () => {
    const racine = ouverte([], [duel()], 'Duel');
    const contenu = () => JSON.stringify(rencontresGardees(), (cle, valeur) => {
      if (cle !== 'combat' || !valeur) return valeur;
      const { barre: _rangee, ...reste } = valeur;
      return Object.keys(reste).length ? reste : undefined;
    });
    const avant = contenu();
    await jouer(racine);
    vi.runAllTimers();
    const ecran = racine.querySelector<HTMLElement>('.combat')!;
    const partir = () => dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(partir(), 'quitter la page en plein combat demande confirmation').toBe(false);
    quitter(ecran);
    expect(partir()).toBe(true);
    expect([combatOuvert(), racine.querySelector<HTMLElement>('.rencontres-en-scene')!.hidden, document.activeElement]).toEqual([false, false, bouton(racine, 'jouerLaRencontre')]);
    expect([contenu(), bilan(racine)]).toEqual([avant, undefined]);
    await jouer(racine);
    vi.runAllTimers();
    expect(combatOuvert()).toBe(true);
  }, 120_000);

  it('« Jouer » laisse derrière lui le message de la page', async () => {
    const racine = ouverte([], [duel()], 'Duel');
    const message = racine.querySelector<HTMLElement>('#toast')!;
    message.textContent = 'Un message de la page';
    message.hidden = false;
    await jouer(racine);
    expect([racine.querySelector<HTMLElement>('.combat')!.hidden, message.hidden]).toEqual([false, true]);
  });

  describe('le terrain sous la page', () => {
    /** La rencontre « Duel » ouverte, et les pions de son terrain. */
    const surLeTerrain = (r = duel()) => {
      const racine = ouverte([], [r], 'Duel');
      return { racine, pions: () => [...racine.querySelectorAll<HTMLElement>('.rencontres-en-scene .plateau .pion')] };
    };
    const places = () => rencontresGardees()[0].scene.entities.flatMap((e) => (e.kind === 'personnage' ? [e.pos] : []));
    const refus = (racine: HTMLElement) => texte(racine, '.gs-refus');

    it('montre une figurine par personnage, à son camp et à son nom, sans repère du décor', () => {
      const arene = duel();
      const decor = [{ id: 'depart', kind: 'heroStart' as const, pos: { x: 3, y: 3 } }];
      const { racine, pions } = surLeTerrain({ ...arene, scene: { ...arene.scene, entities: [...arene.scene.entities, ...decor], entryPoints: { porte: { x: 5, y: 5 } } } });
      expect(pions().map((p) => [p.dataset.bulle, p.classList.contains('camp-groupe'), p.classList.contains('camp-ennemis'), p.querySelectorAll('svg.figurine').length]))
        .toEqual([['Carrière de test', true, false, 1], ['Profil de test', false, true, 1]]);
      expect(racine.querySelectorAll('[data-repere], .plateau text, .plateau circle[data-id]').length).toBe(0);
    });

    it('les figurines, leurs camps et leurs places sont ceux du combat', async () => {
      const { racine, pions } = surLeTerrain();
      const lire = (ps: HTMLElement[]) => ps.map((p) => [p.dataset.id, p.style.left, p.style.top, p.classList.contains('camp-ennemis'), p.querySelector('svg.figurine')!.outerHTML]).sort();
      const avant = lire(pions());
      await jouer(racine);
      expect(lire([...racine.querySelectorAll<HTMLElement>('.combat .plateau .pion')])).toEqual(avant);
      expect(avant).toHaveLength(2);
    });

    it('un pion se glisse à sa case, sa ligne se marque ; une case refusée le dit et le laisse où il est ; le déplacement se défait', () => {
      const { racine, pions } = surLeTerrain();
      const [depart, autre] = places();
      toucher(racine, 'Duel', { x: 4, y: 4 });
      expect([places(), pions().map((p) => p.querySelector('.nom-du-pion')?.textContent), texte(racine, '.gs-essai.tenu b')]).toEqual([[{ x: 4, y: 4 }, autre], ['Carrière de test', undefined], 'Carrière de test']);
      toucher(racine, 'Duel', autre);
      expect([places(), refus(racine)]).toEqual([[{ x: 4, y: 4 }, autre], 'Personne ne tient ici : visez une case libre du terrain.']);
      toucher(racine, 'Duel', { x: 5, y: 4 });
      expect([places(), refus(racine)]).toEqual([[{ x: 5, y: 4 }, autre], undefined]);
      toucher(racine, 'Duel', { x: 5, y: 5 }, autre);
      expect([places(), refus(racine)]).toEqual([[{ x: 5, y: 5 }, autre], undefined]);
      presser(racine, 'annulerLePlacement');
      presser(racine, 'annulerLePlacement');
      presser(racine, 'annulerLePlacement');
      expect(places()).toEqual([depart, autre]);
    });

    it('« Jouer » lance le combat à la place où un pion vient d’être glissé, et l’on revient à la rencontre', async () => {
      const { racine } = surLeTerrain();
      toucher(racine, 'Duel', { x: 4, y: 4 });
      expect(places()[0]).toEqual({ x: 4, y: 4 });
      await jouer(racine);
      vi.runAllTimers();
      expect(combatOuvert()).toBe(true);
      quitter(racine.querySelector<HTMLElement>('.combat')!);
      expect([combatOuvert(), document.activeElement]).toEqual([false, bouton(racine, 'jouerLaRencontre')]);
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

  it('« Ajouter à une rencontre », de la fiche gardée ou de la sélection, y pose et l’ouvre', () => {
    const racine = page(ecrireLeDocument([{ entite: CARRIERE }, { entite: PROFIL }], []));
    expect(bouton(racine, 'dansUneRencontre'), 'un personnage neuf').toBeNull();
    ouvrir(racine);
    presser(racine, 'dansUneRencontre', 'fiche');
    presser(racine, 'campDansLaRencontre', 'groupe');
    presser(racine, 'poserDansLaRencontre');
    expect([dialogue(racine), racine.querySelector<HTMLInputElement>('[data-a="nomDeLaRencontre"]')!.value, lignes(racine, 'groupe')]).toEqual([null, 'Rencontre 1', [['Carrière de test', 1]]]);
    presser(racine, 'quitterLaRencontre');
    presser(racine, 'lieu', 'personnages');
    presser(racine, 'choisirPlusieurs');
    expect([bouton(racine, 'dansUneRencontre'), racine.querySelectorAll('.gs-gardes > footer button:not([aria-disabled="true"])').length], 'personne de choisi').toEqual([null, 0]);
    presser(racine, 'toutChoisir');
    presser(racine, 'dansUneRencontre', 'selection');
    presser(racine, 'poserDansLaRencontre');
    expect([dialogue(racine), lignes(racine, 'ennemis').map(([, n]) => n), lignes(racine, 'groupe')]).toEqual([null, [1, 1], [['Carrière de test', 1]]]);
    presser(racine, 'quitterLaRencontre');
    presser(racine, 'lieu', 'personnages');
    expect(bouton(racine, 'toutChoisir'), 'la sélection est rendue').toBeNull();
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
async function jouerLeDuel(adversaire: SceneEntity, lesDeuxCamps = false): Promise<HTMLElement> {
  const racine = ouverte([], [rencontreComposee('Duel', [[CARRIERE, 'groupe'], [adversaire, 'ennemis']])], 'Duel');
  if (lesDeuxCamps) racine.querySelector<HTMLElement>('[data-a="quiDirige"][data-sorte="ennemis"][data-k="joueur"]')!.click();
  await jouer(racine);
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

  it('au tour du PNJ allié, le combat attend le geste du MJ : la main montre ses offres, dont son attaque, et la fin du tour jouée, armée puis confirmée, fait avancer le combat', async () => {
    const combat = await jouerLeDuel({ ...CARRIERE, id: 'pnj-carriere-adverse' });
    const ecran = combat.firstElementChild as HTMLElement;
    vi.runAllTimers();
    const offerte = () => ecran.querySelector<HTMLElement>('.main [data-id="fin-de-tour"]:not([disabled])');
    for (let n = 0; n < 20 && !offerte(); n++) {
      presserLaFenetre(ecran);
      vi.runAllTimers();
    }
    const fin = offerte();
    expect(fin, 'le tour du PNJ allié n’attend pas le MJ').toBeTruthy();
    expect([ecran.querySelector('.pion.actif')!.classList.contains('camp-groupe'), !!ecran.querySelector('.main .gs-attaque [data-id="attaque"]:not([aria-disabled="true"])')],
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

  it('les adversaires dirigés par « Vous », au tour de l’ennemi, la main montre ses offres et le combat attend le geste du MJ', async () => {
    const combat = await jouerLeDuel({ ...CARRIERE, id: 'pnj-carriere-adverse' }, true);
    const ecran = combat.firstElementChild as HTMLElement;
    vi.runAllTimers();
    const auTourDeLEnnemi = () => !!ecran.querySelector('.pion.actif.camp-ennemis') && !!ecran.querySelector('.main [data-id="fin-de-tour"]:not([disabled])');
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
    expect([auTourDeLEnnemi(), !!ecran.querySelector('.main .gs-attaque [data-id="attaque"]:not([aria-disabled="true"])')], 'le tour de l’ennemi n’attend pas le MJ').toEqual([true, true]);
    const tour = () => `${ecran.querySelector('#round')!.textContent}/${ecran.querySelector('.pion.actif')?.getAttribute('data-id')}`;
    const avant = tour();
    vi.runAllTimers();
    expect(tour(), 'l’IA joue l’ennemi à la place du MJ').toBe(avant);
  }, 120_000);
});

describe('la cadence du joueur', () => {
  poserLEcranDeJsdom();
  sousLaCadence();
  const deQui = (aLaMain: { groupe: boolean; ennemis: boolean }) => {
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
      expect(deQui({ groupe: allie, ennemis: ennemi })).toEqual([[CARRIERE.label, allie ? 'joueur' : 'IA'], [PROFIL.label, ennemi ? 'joueur' : 'IA']]);
      expect(preferenceDef('combat-cadence')!.get(), 'le réglage du joueur reste le sien').toBe(cadence);
    });

  it('chaque combattant change d’arme, héros du groupe ou non', () => {
    const r = duel();
    const { partie } = ouvrirLaRencontre(r.scene, r.combat!, 1, { groupe: true, ennemis: false });
    try {
      const jeu = partie.partie.etat();
      const panoplies = jeu.battle!.combatants.flatMap((c) => (c.loadouts ?? []).map((l) => [c.id, l.id]));
      expect(panoplies).not.toEqual([]);
      for (const args of panoplies) expect(argumentsDuVerbe(jeu, 'prendreLaPanoplie', args, VERBES.prendreLaPanoplie)).toEqual(args);
    } finally {
      partie.partie.fermer();
    }
  });

  it('les quatre se choisissent sur la page de la rencontre et s’accordent à qui dirige les alliés ; Manuel ou Rapide se garde', async () => {
    localStorage.clear();
    reglerUnePreference(null, 'combat-cadence', 'auto');
    const racine = ouverte([], [duel()], 'Duel');
    const dirige = (k: string) => racine.querySelector<HTMLElement>(`[data-a="quiDirige"][data-sorte="groupe"][data-k="${k}"]`)!;
    const lue = () => [...racine.querySelectorAll<HTMLElement>('[data-a="cadenceDuCombat"]')].map((b) => `${b.dataset.k}${b.matches('.tenu') ? ' tenue' : ''}`).concat(dirige('joueur').matches('.tenu') ? 'vous' : 'ordinateur');
    expect(lue(), 'une cadence Auto gardée laisse les alliés au joueur').toEqual(['manuel tenue', 'essentiel', 'rapide', 'auto', 'vous']);
    presser(racine, 'cadenceDuCombat', 'rapide');
    expect([lue(), preferenceDef('combat-cadence')!.get(), JSON.parse(localStorage.getItem('wfrp4.prefs')!)]).toEqual([['manuel', 'essentiel', 'rapide tenue', 'auto', 'vous'], 'rapide', { 'combat-cadence': 'rapide' }]);
    presser(racine, 'cadenceDuCombat', 'auto');
    expect([lue(), preferenceDef('combat-cadence')!.get()], 'Auto donne les alliés à l’ordinateur').toEqual([['manuel', 'essentiel', 'rapide', 'auto tenue', 'ordinateur'], 'rapide']);
    dirige('joueur').click();
    expect(lue(), 'les reprendre rend la cadence d’avant').toEqual(['manuel', 'essentiel', 'rapide tenue', 'auto', 'vous']);
    dirige('ordinateur').click();
    presser(racine, 'cadenceDuCombat', 'manuel');
    expect(lue(), 'Manuel rend les alliés au joueur').toEqual(['manuel tenue', 'essentiel', 'rapide', 'auto', 'vous']);
    await jouer(racine);
    reglerUnePreference(localStorage, 'combat-cadence', 'auto');
    quitter(racine.querySelector<HTMLElement>('.combat')!);
    expect(lue(), 'la cadence prise au combat se retrouve').toEqual(['manuel', 'essentiel', 'rapide', 'auto tenue', 'ordinateur']);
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
    expect(deQui({ groupe: true, ennemis: false })).toEqual([[CARRIERE.label, 'joueur'], [PROFIL.label, 'IA']]);
  });
});

describe('le document gardé', () => {
  beforeEach(() => localStorage.clear());
  it('la rencontre composée revient au rechargement, sa scène et sa rencontre à lancer', () => {
    const r = rencontreComposee('Duel', [[CARRIERE, 'groupe'], [PROFIL, 'ennemis']]);
    page(ecrireLeDocument([{ entite: CARRIERE }], [r]));
    garder(recharger());
    expect(rencontresGardees()).toEqual([JSON.parse(JSON.stringify(r))]);
  });
});
