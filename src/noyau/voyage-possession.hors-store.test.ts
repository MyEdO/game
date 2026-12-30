/**
 * #1262 V2 lot 2 — POSSESSION des flux de VOYAGE (mer, fleuve, route). Même
 * défaut de fond que les lots V1, sur les quatre feuilles hors combat :
 *  - la BANDE d'équipage de mer (`contributors.map`) ne déclarait AUCUNE possession → `modalOwnerOf`
 *    `undefined`, c'est-à-dire fenêtre à l'HÔTE SEUL, qui jouait le Test du héros d'un invité
 *    (classe #1268) ;
 *  - les CHOIX collectifs (Progression du jour, interpellation pirate)
 *    n'avaient pas de porteur → même fenêtre hôte-seul, et l'hôte tranchait pour autrui ;
 *  - les GATES d'insertion lisaient l'affordance LOCALE (`humanControlled` — « qui a la main devant
 *    CET écran ») au lieu de la SURFACE (`surfaceOf` — « un siège humain QUELCONQUE tient ce
 *    porteur ») : le conducteur d'un invité repartait sur le chemin synchrone, jet roulé en silence.
 *
 * En SOLO les deux prédicats coïncident (tout est à l'hôte) : ces régressions y sont INVISIBLES —
 * d'où le harnais à deux sièges (#1262 B7).
 *
 * LOT 3 y ajoute les POSTES d'Étape (voyage terrestre, `travelPostes`) : la bande des Activités et la
 * bande de Résistance de traversée naissaient de littéraux SANS possession — même fenêtre hôte-seul.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { avanceJusquAuGenre } from './cascade.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { runSeaDay } from './voyageEnMer/journee';
import { buildStageSteps, etapeDeLEpreuve } from './travelPostes';
import { startCascade } from './cascade';
import { poserLEtat } from '../engine/poseDesEtats';
import { verserEnBourse } from './bourse.testkit';
import { seedBattleRng } from './battleRng';
import { createHero, skillCharacteristicById } from '../engine/character';
import { modalOwnerOf } from './modalArbiter';
import { humanControlled } from './netOwnership';
import { seatOwns } from './sieges';
import { surfaceOf } from './surfaceDesJets';
import { buildScene } from './mapSpec';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { setCadence, resetCadence, cadenceAuto } from '../engine/cadence';
import type { Combatant, SkillInstance } from '../engine/types';
import type { WorldMap, MapRouteTrace } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { COND } from '../engine/etatsNommes';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
// La saison du jour de mer se lit au calendrier de fixture : l'époque y tombe au printemps.
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.recomposer(avecLeCalendrierDeFixture(banc.getState().catalogue));
});

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const NET0 = etatInitialDuJeu().net;
const etapes = () => get().pendingCascade?.participants ?? [];
const parKind = (k: string) => etapes().find((s) => s.kind === k);

/** Deux sièges : l'hôte (0) et un invité (1) qui possède les héros nommés. */
function deuxSieges(...idsInvite: string[]): void {
  const ownership: Record<string, number> = {};
  for (const id of idsInvite) ownership[id] = 1;
  banc.setState({ net: { ...NET0, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership } } as never);
}

function skill(c: Combatant, skillId: string, advances: number, spec?: string): void {
  const ex = c.skills.find((s) => s.id === skillId && (s.spec ?? null) === (spec ?? null));
  if (ex) ex.advances = Math.max(ex.advances, advances);
  else c.skills.push({ id: skillId, spec, characteristic: skillCharacteristicById(skillId), advances } as SkillInstance);
}

// ── MER ──────────────────────────────────────────────────────────────────────────────────────────

const seaMap: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

function fraisMer(): void {
  seedBattleRng(1);
  banc.setState({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, worldMap: seaMap, travelPlan: null, travelRecap: null,
    pendingRest: null, pendingCascade: null, suspendedCascades: [],
    gameTime: 8 * 60, lastUpkeepDay: 0,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() },
    journal: [],
  } as never);
}

describe('#1262 V2 — la journée en MER se possède (classe #1268)', () => {
  beforeEach(fraisMer);

  it('Progression : le CHOIX porte le barreur, et la bande d’équipage est PARTAGÉE (plus de fenêtre hôte-seul)', () => {
    // Un barreur qui peut tenter la Voile (LDB 09 l.30) : aucun prétiré ne l'a.
    banc.setState({ party: get().party.map((h, i) => (i === 0 ? { ...h, skills: [...h.skills, { id: 'voile', characteristic: 'agilite' as const, advances: 10 }] } : h)) });
    const equipage = get().party;
    deuxSieges(equipage[0].id, equipage[1].id, equipage[2].id); // TOUT l'équipage est à l'invité
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])! });
    runSeaDay(get, set);

    const choix = avanceJusquAuGenre(get, 'merProgressionChoix');
    expect(choix, 'la journée s’ouvre sur le choix de Progression').toBeTruthy();
    expect(choix.actorId, 'le choix a un PORTEUR : le barreur que la voie Navigation ferait jouer').toBeTruthy();
    expect(seatOwns(get(), 1, modalOwnerOf(get()) as string), 'la fenêtre est au siège qui tient ce barreur').toBe(true);
    expect(seatOwns(get(), 0, modalOwnerOf(get()) as string), 'et plus à l’hôte').toBe(false);

    get().jetRegler('cascade', 'choix', 'crew', choix.id);
    get().jetValider('cascade');
    const bande = parKind('equipage-progression')!;
    expect(bande, 'la voie ÉQUIPAGE insère sa bande').toBeTruthy();
    // La possession se DÉDUIT du nombre de porteurs (`bandStep`) : `groupOwner` à plusieurs, le porteur
    // à un seul. Ce qui est verrouillé ici, c'est qu'elle ne soit JAMAIS absente — l'owner `undefined`
    // rendait la fenêtre à l'hôte SEUL, qui jouait le Test du héros d'un invité (#1268).
    const porteurs = new Set(bande.participants!.map((p) => p.id));
    expect(porteurs.size, 'la bande a au moins un contributeur').toBeGreaterThan(0);
    if (porteurs.size > 1) {
      expect(bande.groupOwner, 'plusieurs porteurs : fenêtre partagée').toBe(true);
      expect(modalOwnerOf(get()), 'owner « * » — chaque siège voit la fenêtre où se tient SA rangée').toBe('*');
    } else {
      expect(bande.actorId, 'un seul porteur : la bande EST la sienne').toBe([...porteurs][0]);
      expect(modalOwnerOf(get())).toBe([...porteurs][0]);
      expect(seatOwns(get(), 1, modalOwnerOf(get()) as string), 'la fenêtre est au siège du porteur').toBe(true);
      expect(seatOwns(get(), 0, modalOwnerOf(get()) as string), 'et plus à l’hôte').toBe(false);
    }
    expect(modalOwnerOf(get()), 'jamais anonyme (c’était la fenêtre hôte-seul)').not.toBeUndefined();
  });
});

// ── FLEUVE ───────────────────────────────────────────────────────────────────────────────────────

const quai = (id: string, label: string) => buildScene({ id, label, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

function riverMap(extra: Partial<MapRouteTrace> = {}): WorldMap {
  return {
    id: 'm', label: 'Le Reik',
    places: [
      { id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } },
      { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } },
    ],
    routes: [{ id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 45, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, inns: true, perilDie: 0, ...extra }],
  };
}

describe('#1262 V2 — la descente FLUVIALE : le barreur garde sa fenêtre, le péril sans barreur est au MONDE', () => {
  it('barreur de l’invité : les étapes du jour lui appartiennent (jamais à l’hôte)', () => {
    seedBattleRng(7);
    const gunnar = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar', seed: 11, id: 'r-gunnar' });
    skill(gunnar, 'ramer', 50);
    skill(gunnar, 'voile', 45);
    const otto = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Otto', seed: 12, id: 'r-otto' });
    get().fixerLeGroupe([gunnar, otto]);
    get().chargerLeProjet({ scenes: [quai('quai-a', 'Grünburg'), quai('quai-b', 'Altdorf')], entryId: 'quai-a', worldMap: riverMap(), projet: null });
    set({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
    deuxSieges(gunnar.id, otto.id); // tout le bord est à l'invité
    expect(humanControlled(get(), gunnar), 'chez l’hôte, il ne pilote pas le batelier de l’invité…').toBe(false);
    expect(surfaceOf(get, gunnar.id), '…mais un siège humain le tient').toBe(true);

    get().partirEnVoyage('r-reik', 'barge-fluviale');
    const jour = etapes().filter((s) => s.target != null);
    expect(jour.length, 'la journée porte ses jets').toBeGreaterThan(0);
    // Chaque étape NOMME son jeteur (le mint le dérive de l'acteur déclaré) et la fenêtre suit son siège.
    for (const st of jour) {
      expect(st.actorId, `l’étape ${st.kind} nomme son jeteur`).toBeTruthy();
      expect(seatOwns(get(), 1, st.actorId!), `${st.kind} : au siège de l’invité`).toBe(true);
      expect(seatOwns(get(), 0, st.actorId!), `${st.kind} : plus à l’hôte`).toBe(false);
    }
    expect(seatOwns(get(), 1, modalOwnerOf(get()) as string), 'la fenêtre du jour est au siège du bord').toBe(true);
  });

  it('péril SANS barreur (équipage hors d’action, LDB 16 l.113) : le pas de vérification, porté par le MONDE, n’arrête pas la journée (#3534)', () => {
    seedBattleRng(7);
    const gunnar = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar', seed: 11, id: 'r-gunnar' });
    skill(gunnar, 'ramer', 50);
    get().fixerLeGroupe([gunnar]);
    get().chargerLeProjet({ scenes: [quai('quai-a', 'Grünburg'), quai('quai-b', 'Altdorf')], entryId: 'quai-a', worldMap: riverMap({ riverPerils: [{ perilId: 'debris', chance: 100 }] }), projet: null });
    set({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
    deuxSieges(gunnar.id);
    poserLEtat(get().party[0], COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    const pc = get().pendingCascade;
    expect(pc?.participants.some((s) => s.kind === 'fleuveNavigation'), 'personne ne tient la barre : aucun Test de Navigation').not.toBe(true);
    expect(pc?.participants[pc.cursor]?.kind, 'aucune fenêtre ne se pose sur le pas de vérification').not.toBe('fleuveTestDePeril');
    expect(get().journal.length, 'la journée est allée au journal').toBeGreaterThan(0);
  });
});

// ── ROUTE ────────────────────────────────────────────────────────────────────────────────────────

describe('#1262 V2 — l’allure FORCÉE ouvre sa cascade pour le conducteur d’un INVITÉ', () => {
  it('conducteur d’un autre siège : la journée devient influençable au lieu de se rouler en silence', () => {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const lead = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'cocher', label: 'Lead', seed: 21, id: 't-lead' });
    skill(lead, 'conduite-d-attelage', 40);
    const aide = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Aide', seed: 22, id: 't-aide' });
    skill(aide, 'conduite-d-attelage', 5);
    banc.setState({ party: [lead, aide], travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] } as never);
    get().chargerLeProjet({
      scenes: [buildScene({ id: 'lieu-a', label: 'A', desc: '.', size: [8, 6], terrain: 'herbe', heroStart: [2, 3] }),
        buildScene({ id: 'lieu-b', label: 'B', desc: '.', size: [8, 6], terrain: 'herbe', heroStart: [2, 3] })],
      entryId: 'lieu-a',
      worldMap: { id: 'c', label: 'c', places: [
        { id: 'pa', label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a' } },
        { id: 'pb', label: 'B', pos: { x: 70, y: 0 }, scene: { id: 'lieu-b' } },
      ], routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 20, modes: ['diligence', 'pied'], perilDie: 0 }] } as WorldMap,
      projet: null,
    });
    verserEnBourse(get, set, lead.id, { gold: 500, silver: 0, brass: 0 });
    deuxSieges(lead.id, aide.id); // l'attelage entier est conduit depuis le siège de l'invité
    expect(humanControlled(get(), lead), 'chez l’hôte, le conducteur de l’invité n’est pas « à la main »').toBe(false);

    get().partirEnVoyage('r1', 'diligence', { allure: 'galop' });

    const km = parKind('rythmeForceATerre');
    expect(km, 'le Test de Conduite d’attelage s’OUVRE (le chemin synchrone le roulait sans fenêtre)').toBeTruthy();
    expect(km!.actorId).toBe(lead.id);
    expect(km!.result, 'rien n’a été roulé à sa place').toBeNull();
    expect(seatOwns(get(), 1, modalOwnerOf(get()) as string), 'la fenêtre est au siège du conducteur').toBe(true);
    expect(seatOwns(get(), 0, modalOwnerOf(get()) as string), 'et plus à l’hôte').toBe(false);
  });

  /**
   * TABLE DE VÉRITÉ du gate (#1262 V2 lot 2) — ce que le remplacement `humanControlled` → `surfaceOf`
   * change, et ce qu'il NE change pas. Le seul écart de comportement est la COLONNE COOP ; l'écart de
   * cadence, lui, est INATTEIGNABLE par construction sur ce site : `surfaceOf` est faux en cadence
   * non-manuelle, mais `humanControlled` l'est aussi dès qu'aucun siège humain local ne tient l'acteur —
   * et quand l'hôte le tient, les deux prédicats sont vrais en solo. La ligne « rapide/auto » ci-dessous
   * fige ce fait : les deux tombent ENSEMBLE, il n'y a pas de journée qui basculerait du différé au
   * synchrone par la seule cadence.
   */
  it('table de vérité : solo identique · cadence identique · COOP = le seul écart', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'cocher', label: 'D', seed: 31, id: 'tv-d' });
    banc.setState({ party: [h] } as never);

    // 1. SOLO (aucun siège invité) : les deux prédicats disent VRAI.
    banc.setState({ net: { ...NET0, mode: 'local', mySeat: 0, ownership: {} } } as never);
    expect(humanControlled(get(), h)).toBe(true);
    expect(surfaceOf(get, h.id)).toBe(true);

    // 2. CADENCE non manuelle : les deux tombent ENSEMBLE (aucun écart à exploiter).
    for (const c of ['rapide', 'auto'] as const) {
      setCadence(c);
      expect(surfaceOf(get, h.id), `cadence ${c} : rien à surfacer`).toBe(false);
      expect(humanControlled(get(), h) && !cadenceAuto(), `cadence ${c} : le gate d’avant ne surfaçait pas non plus`).toBe(false);
    }
    resetCadence();

    // 3. COOP — le héros est à l'INVITÉ : c'est LÀ que les deux divergent (le bug de la classe).
    banc.setState({ net: { ...NET0, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership: { [h.id]: 1 } } } as never);
    expect(humanControlled(get(), h), 'l’ancien gate : « pas ma main » → jet roulé en silence').toBe(false);
    expect(surfaceOf(get, h.id), 'le nouveau : un siège humain le tient → sa fenêtre lui revient').toBe(true);

    // 4. ACTEUR CONDUIT PAR L'IA (aucun siège) : les deux disent FAUX — le repli inline reste le bon.
    const pnj = { ...h, id: 'tv-ia', aiControlled: true } as Combatant;
    banc.setState({ party: [pnj], net: { ...NET0, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership: {} } } as never);
    expect(humanControlled(get(), pnj)).toBe(false);
    expect(surfaceOf(get, pnj.id)).toBe(false);
  });
});

// ── POSTES D'ÉTAPE (voyage terrestre) ────────────────────────────────────────────────────────────

describe('#1262 V2 lot 3 — les BANDES de l’Étape se possèdent (classe #1268)', () => {
  it('bande des Postes et bande de Résistance de traversée : jamais une fenêtre sans propriétaire', () => {
    seedBattleRng(3);
    const a = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Poste A', seed: 41, id: 'p-a' });
    const b = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Poste B', seed: 42, id: 'p-b' });
    banc.setState({
      party: [a, b], battle: null, pendingCascade: null, suspendedCascades: [],
      travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { [a.id]: { activityId: 'plein-air' }, [b.id]: { activityId: 'plein-air' } } },
    } as never);
    deuxSieges(b.id); // A à l'hôte, B à l'invité

    const postes = buildStageSteps(get, set, 'groupe', 'beau', 'ete', 0).find((s) => s.kind === 'etapePosteEnBande')!;
    expect(postes.participants!.map((p) => p.id).sort()).toEqual([a.id, b.id].sort());
    expect(postes.groupOwner, 'deux héros postés : fenêtre PARTAGÉE').toBe(true);
    startCascade(get, set, { title: fixtureText('Étape'), purpose: 'travelDay', steps: [postes] });
    // Owner « * » : chaque siège voit la fenêtre où se tient SA rangée — jamais `undefined`, qui la
    // rendait à l'hôte SEUL (`netOwnership.ownsLocal`), lequel jouait alors le poste de l'invité.
    expect(modalOwnerOf(get())).toBe('*');

    // Résistance de traversée (Neige, l.86) : même bande, même possession.
    set({ pendingCascade: null });
    const epreuve = () => {
      startCascade(get, set, { title: fixtureText('Traversée'), purpose: 'travelDay', steps: etapeDeLEpreuve(get(), 'groupe', 'neige', 0) });
      if (!get().pendingCascade?.participants.some((s) => s.kind === 'testDeChacun')) get().jetValider('cascade');
      return get().pendingCascade!.participants.find((s) => s.kind === 'testDeChacun')!;
    };
    expect(epreuve().groupOwner).toBe(true);
    expect(modalOwnerOf(get())).toBe('*');

    // UN SEUL voyageur : la bande EST la sienne (le porteur, jamais l'hôte par défaut).
    set({ party: [b], pendingCascade: null });
    const seul = epreuve();
    expect(seul.groupOwner).toBeUndefined();
    expect(seul.actorId).toBe(b.id);
    expect(seatOwns(get(), 1, modalOwnerOf(get()) as string), 'la fenêtre suit le siège du seul porteur').toBe(true);
    expect(seatOwns(get(), 0, modalOwnerOf(get()) as string), 'et pas l’hôte').toBe(false);
  });
});
