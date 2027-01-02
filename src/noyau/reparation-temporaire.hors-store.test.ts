import { carteDeMer } from './carteDeMer.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  regle,
  type Catalogue,
  bibliothequeDe,
} from '../data/schemas/catalogue/catalogue';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { reparationTemporaireTient } from './voyageEnMer/reparationTemporaire';
import { reparerAuPort } from './voyageEnMer/reparationAuPort';
import { synchroniserAvariesDuNavire, voyageShip } from './voyageEnMer/coque';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { ouvrirLeTestDEquipage } from './navireOps';
import { manoeuvrerParLeBarreur } from './shipManeuver';
import { EMPTY_FLOW } from '../engine/flowCore';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { buildRiverDayCascade, reparationDeCommande } from './riverVoyageFlow';
import { applierDe, startCascade } from './cascade';
import { poserLeDeDEtape } from './jetDeLEtape';
import { garanti } from '../lib/garanti';
import { appliquerEnChaine, draineCascade, membresHorsDifficulte, avanceEtapeCascade } from './cascade.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { totalDesBourses } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { createHero, skillCharacteristicById } from '../engine/character';
import { deMax, deMin } from '../engine/dice.testkit';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { testValue } from '../engine/skills';
import { libelleDuTeste } from './rollSeam';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { modificateurDeDifficulte, type Combatant, type Difficulty, type SkillInstance } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import type { Applique } from '../engine/faits';
import { nomDe } from '../engine/nom';
import type { Camp } from '../engine/relations';
import type { BuiltCascadeStep } from './stepBrand';
import type { GenreDeCascade } from './tablesPosees';
import type { MapPlace, MapRoute, WorldMap } from './worldMap';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planEnMer, planDeDescente } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

/** La réparation temporaire d'un navire et son Test d'Endurance de suivi. MDG 69 l.13-15 ; MSRC 30 l.11-13 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

function composerLesRegles(regles: Catalogue['composition']['regles']): void {
  const catalogue = get().catalogue;
  banc.recomposer(catalogueDeTest({ ...bibliothequeDe(catalogue), regles: { ...catalogue.composition.regles, ...regles } }));
}

const etapeJouee = (kind: GenreDeCascade, extra: Partial<Pick<CascadeStep, 'actorId' | 'result' | 'chosen' | 'meta'>> = {}): CascadeStep =>
  ({ id: String(kind), kind, label: fixtureText(String(kind)), result: { roll: 50, target: 40, sl: drFixe(1), success: verdictFixe(true) }, ...extra });

/** Le Reik de Grünburg à Altdorf, route fluviale des descentes. */
const routeDuReik: MapRoute = { id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 45, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, inns: true, perilDie: 0 };
const carteDuReik: WorldMap = { id: 'm', label: 'Le Reik', places: [{ id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } }, { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } }], routes: [routeDuReik] };

const appliquer = (st: CascadeStep, hero?: Combatant) => applierDe(st.kind)!(get, set, st, hero, { steps: [], index: 0 });

/** L'étape bâtie, jouée sur le dé `roll` (échec au-delà de la cible). */
const jouerSur = (st: CascadeStep, roll: number): CascadeStep =>
  ({ ...st, result: { roll, target: st.target!, sl: drFixe(0), success: verdictFixe(roll <= st.target!) } });

/** Le Test d'Endurance `st` raté sur `roll` ; son échec ouvre le dé des Dégâts, posé à `face` par la couture du
 *  « Fixer le dé » puis appliqué. Rend ce que le dé applique. */
function jouerLeTest(st: CascadeStep, roll: number, face: number): Applique {
  const de = appliquer(jouerSur(st, roll))?.insert?.find((x) => x.kind === 'reparation-temporaire-degats');
  return appliquer(poserLeDeDEtape(get(), get, de!, face)!)?.applique ?? [];
}

/** Le fait des Dégâts `n` de la réparation qui cède, sur `coque`, sous la source de son dé ; `camp`, celui de la coque.
 *  MDG 69 l.15 */
const degatsDeLaReparation = (coque: Combatant, n: number, camp: Camp = 'groupe'): Applique => [{
  sorte: 'fait', nom: nomDe(coque), source: { libelle: t('sv.reparationTemporaireDegats') },
  fait: { genre: 'blessures', cible: coque.id, camp, valeur: -n, mitigation: 'sans' },
}];

describe('mer — réparation temporaire de l’Entretien du soir (MDG 69 l.15, MDG 73 l.65)', () => {
  beforeEach(() => {
    seedBattleRng(1);
    set({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      battle: null, worldMap: carteDeMer, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), travelPlan: null, travelRecap: null, pendingRest: null, pendingCascade: null,
      suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0, journal: [],
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), wounds: { current: 30, max: 50 } },
    } as never);
  });

  const prendreLaMer = () => set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
  /** Le reste de la journée que la Progression insère. */
  const journee = (): readonly BuiltCascadeStep[] => appliquer(etapeJouee('equipage-progression', { result: { roll: 10, target: 60, sl: drFixe(2), success: verdictFixe(true) } }))?.insert ?? [];
  const testsDeReparation = (steps: readonly BuiltCascadeStep[]) => steps.filter((s) => s.kind === 'mer-reparation-temporaire');
  const reparerAuSoir = () => appliquerEnChaine(get, set, etapeJouee('equipage-entretien', { result: { roll: 10, target: 60, sl: drFixe(5), success: verdictFixe(true) } }), deMax);

  it('sans réparation temporaire, la journée ne joue aucun Test d’Endurance du navire', () => {
    prendreLaMer();
    expect(testsDeReparation(journee())).toEqual([]);
  });

  it('l’Entretien réussi restaure 1d10 Blessures puis, chaque jour suivant, le navire teste son Endurance (défaut maison Accessible)', () => {
    prendreLaMer();
    reparerAuSoir();
    expect(get().vessel!.wounds!.current).toBeGreaterThan(30);
    const [st, ...autres] = testsDeReparation(journee());
    expect(autres).toEqual([]);
    expect(st.worldOwner).toBe(true);
    expect(st.difficulty).toBe(regle('mer-reparation-temporaire-difficulte', get().catalogue));
    expect(st.base).toBe(effectiveChar(get().travelPlan!.vehicle!, 'endurance'));
    composerLesRegles({ 'mer-reparation-temporaire-difficulte': 'difficile' });
    expect(testsDeReparation(journee())[0].difficulty).toBe('difficile');
  });

  it('l’Entretien du soir, qui remplace le Test de réparation temporaire, se joue à sa Difficulté au jet de chaque membre (MDG 69 l.13, MDG 73 l.65 ; MDG 72 l.9)', () => {
    prendreLaMer();
    const entretien = () => journee().find((s) => s.kind === 'equipage-entretien')!;
    const parDefaut = entretien();
    const defaut = regle('mer-reparation-temporaire-reparation-difficulte', get().catalogue);
    expect(membresHorsDifficulte(parDefaut, defaut)).toEqual([]);
    composerLesRegles({ 'mer-reparation-temporaire-reparation-difficulte': 'tresDifficile' });
    const tresDifficile = entretien();
    expect(membresHorsDifficulte(tresDifficile, 'tresDifficile')).toEqual([]);
    expect(tresDifficile.meta?.aggregateFlatDR).toBe(parDefaut.meta?.aggregateFlatDR);
    // MDG 73 l.67
    expect(parDefaut.meta?.aggregateDRMods).toEqual([{ label: t('sv.entretienSansMetier'), famille: 'jet', dr: -2, ref: { category: 'regles', id: 'test-equipage-entretien' } }]);
    expect(modificateurDeDifficulte(defaut, '4e'), 'le défaut est dans la fourchette Complexe à Très Difficile').toBeLessThanOrEqual(modificateurDeDifficulte('complexe', '4e'));
  });

  it('un échec inflige 1d10−4 Dégâts à la coque, planchés à 0 ; une réussite n’en inflige aucun', () => {
    prendreLaMer();
    reparerAuSoir();
    const st = testsDeReparation(journee())[0];
    const coque = () => get().vessel!.wounds!.current;
    const avant = coque();
    expect(appliquer(jouerSur(st, 1))?.insert).toBeUndefined();
    expect(coque()).toBe(avant);
    expect(jouerLeTest(st, 99, 9)).toEqual(degatsDeLaReparation(get().travelPlan!.vehicle!, 5));
    expect(coque()).toBe(avant - 5);
    expect(jouerLeTest(st, 99, 2)).toEqual([]);
    expect(coque()).toBe(avant - 5);
  });

  it('un Test de Manœuvre du navire réparé (Évasion du Tourbillon) est suivi du Test d’Endurance', () => {
    prendreLaMer();
    reparerAuSoir();
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, crisis: { kind: 'tourbillon', whirlpoolId: 'maelstrom', need: 999, progress: 0, label: 'Maelström' } } } });
    const steps = journee();
    const i = steps.findIndex((s) => s.kind === 'equipage-tourbillon');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(steps[i + 1]?.kind).toBe('mer-reparation-temporaire');
  });

  it('la réparation au port lève « Réparation temporaire » (−1) : plus aucun Test (MDG 69 l.7, l.15)', () => {
    prendreLaMer();
    reparerAuSoir();
    expect(testsDeReparation(journee())).toHaveLength(1);
    set({ travelPlan: null, vessel: { ...get().vessel!, escale: lieuDeTest('A') } });
    verserEnBourse(get, set, get().party[0].id, { gold: 50, silver: 0, brass: 0 });
    const depuis = get().journal.length;
    reparerAuPort(get, set);
    draineCascade(get);
    expect(get().journal.slice(depuis).filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat')).toEqual([
      expect.objectContaining({ source: { libelle: t('codex.fiche.reparationsAuPort') }, fait: expect.objectContaining({ genre: 'etat', id: 'reparation-temporaire', camp: 'groupe', valeur: -1 }) }),
    ]);
    expect(reparationTemporaireTient(get().vessel!)).toBe(false);
    prendreLaMer();
    expect(testsDeReparation(journee())).toEqual([]);
  });

  it('une coque que l’Entretien a remplie se répare encore au port, à 0 CO, et le Test cesse (MDG 69 l.7)', () => {
    set({ vessel: { ...get().vessel!, wounds: { current: 49, max: 50 } } });
    prendreLaMer();
    reparerAuSoir();
    expect(get().vessel!.wounds).toEqual({ current: 50, max: 50 });
    set({ travelPlan: null, vessel: { ...get().vessel!, escale: lieuDeTest('A') } });
    const depuis = get().journal.length;
    reparerAuPort(get, set);
    expect(get().pendingCascade, 'aucune Blessure perdue : aucun Test').toBeNull();
    expect(get().journal.slice(depuis)).toMatchObject([
      { sorte: 'fait', fait: { genre: 'etat', id: 'reparation-temporaire', valeur: -1 } },
      { sorte: 'compte', compte: { flux: 'voyage', quoi: 'travaux', minutes: 60 } },
    ]);
    expect(reparationTemporaireTient(get().vessel!)).toBe(false);
    prendreLaMer();
    expect(testsDeReparation(journee())).toEqual([]);
  });

  it('le Test de Manœuvre d’un nœud de Flow est suivi du Test d’Endurance', () => {
    prendreLaMer();
    reparerAuSoir();
    const noeud = {
      kind: 'test', reussite: EMPTY_FLOW, echec: EMPTY_FLOW,
      test: { crewTestType: 'manoeuvre', difficulty: 'difficile', stake: { key: { dataset: 'voyage', kind: 'equipage-affaler-ouragan', entryId: 'ouragan', entryCategory: 'effectTableRows' } } },
    } as unknown as Extract<Flow, { kind: 'test' }>;
    expect(ouvrirLeTestDEquipage(get, set, noeud, 'Manœuvre')).toBe(true);
    expect(get().pendingCascade!.participants.map((s) => s.kind)).toEqual(['testDEquipage', 'mer-reparation-temporaire']);
    const { participants } = get().pendingCascade!;
    expect(participants[1]!.porteurDuMonde, 'le navire qui passe le Test est nommé').toBe(get().travelPlan!.vehicle!.label);
  });
});

describe('combat naval — la Manœuvre du navire réparé est suivie du Test d’Endurance (MDG 69 l.15)', () => {
  const helm = (): Combatant =>
    combattantDeTest({ id: 'helm', label: 'Timonier', camp: 'groupe',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], fortune: 2, resilience: 1,
      skills: [{ id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 40 }], talents: [], weapons: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos: { x: 5, y: 5 } });
  const ship = (): Combatant =>
    combattantDeTest({ id: 'ship', label: 'Barge', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['helm'], pos: { x: 5, y: 5 }, conditions: [], weapons: [], wounds: blessuresDeBase(40, 30) });
  const coqueDuCombat = () => get().battle!.combatants.find((c) => c.id === 'ship')!;

  /** Le combat du navire de campagne, réparé ou non, en mer ou, `fluvial`, pendant une descente du Reik. */
  function poser(reparationTemporaire: boolean, fluvial = false): void {
    seedBattleRng(7);
    set({
      battle: { combatants: [ship(), helm()], order: ['helm'], turn: 0, acted: false, log: [] } as never, party: [helm()], facing: { ship: 'N' },
      pendingCascade: null, suspendedCascades: [], scene: null as never, travelPlan: null, worldMap: carteDuReik,
      vessel: { uid: 'navire-1', vehicleId: 'bateau-de-patrouille', jauges: moralDeTest(), wounds: { current: 30, max: 40 }, ...(reparationTemporaire ? { conditions: [{ id: 'reparation-temporaire', value: 1 }] } : {}) },
    } as never);
    lierLaCoqueDeCampagne(coqueDuCombat(), get().vessel!);
    synchroniserAvariesDuNavire(coqueDuCombat(), get().vessel!, get().catalogue);
    if (fluvial) set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), routeDuReik, 'barge-fluviale')! });
  }
  /** La Manœuvre jouée par la modale du joueur. */
  function manoeuvrer(reparationTemporaire: boolean, fluvial = false): void {
    poser(reparationTemporaire, fluvial);
    get().manoeuvrerLeNavire('helm');
    avanceEtapeCascade(get);
  }
  /** La Manœuvre d'un navire de l'IA : son barreur n'est tenu par aucun siège. */
  function manoeuvrerParLeBarreurDeLIA(): void {
    const { battle } = get();
    set({ party: [], battle: { ...battle!, combatants: battle!.combatants.map((c) => (c.id === 'helm' ? { ...c, camp: 'neutre' } : c)) } } as never);
    manoeuvrerParLeBarreur(get, set, 'ship', 0);
  }
  const testsJoues = () => (get().pendingCascade?.participants ?? [])
    .filter((s) => s.kind === 'mer-reparation-temporaire' || s.kind === 'fleuve-reparation-temporaire').map((s) => `${s.kind}:${s.difficulty}`);
  const testsDeReparation = () => (get().pendingCascade?.participants ?? []).filter((s) => s.kind === 'mer-reparation-temporaire');

  it('sans réparation temporaire, aucun Test', () => {
    manoeuvrer(false);
    expect(testsDeReparation()).toEqual([]);
  });

  it('le Test se joue sur la coque du combat, et ses Dégâts la frappent', () => {
    manoeuvrer(true);
    const [st, ...autres] = testsDeReparation();
    expect(autres).toEqual([]);
    expect(st.meta?.hullId).toBe('ship');
    const avant = coqueDuCombat().wounds.current;
    expect(jouerLeTest(st, 99, 10)).toEqual(degatsDeLaReparation(coqueDuCombat(), 6, 'neutre'));
    expect(coqueDuCombat().wounds.current).toBe(avant - 6);
  });

  it('la Manœuvre du barreur seul, qu’aucun siège ne tient, est suivie du Test ; sans réparation, aucun', () => {
    poser(true);
    manoeuvrerParLeBarreurDeLIA();
    expect(testsJoues()).toEqual([`mer-reparation-temporaire:${regle('mer-reparation-temporaire-difficulte', get().catalogue)}`]);
    poser(false);
    manoeuvrerParLeBarreurDeLIA();
    expect(testsJoues()).toEqual([]);
  });

  it('pendant une descente du fleuve, le Test est celui du fleuve (Accessible) ; règle maison de Navigation désactivée : aucun (MSRC 30 l.13)', () => {
    composerLesRegles({ 'mer-reparation-temporaire-difficulte': 'difficile' });
    manoeuvrer(true, true);
    expect(testsJoues()).toEqual(['fleuve-reparation-temporaire:accessible']);
    composerLesRegles({ 'fleuve-reparation-temporaire-navigation': false });
    manoeuvrer(true, true);
    expect(testsJoues()).toEqual([]);
  });
});

describe('fleuve — réparation temporaire d’une coque percée (MSRC 30 l.11-13)', () => {
  function batelier(): Combatant {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar', seed: 11, id: 'r-gunnar' });
    for (const [id, advances, spec] of [['ramer', 50], ['voile', 45, 'chaland'], ['metier', 40, 'construction-de-bateaux']] as const) {
      h.skills.push({ id, spec, characteristic: skillCharacteristicById(id), advances } as SkillInstance);
    }
    return h;
  }
  const route = routeDuReik;

  beforeEach(() => {
    seedBattleRng(7);
    set({
      party: [batelier()], battle: null, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), travelRecap: null, pendingRest: null, pendingCascade: null, suspendedCascades: [], journal: [],
      worldMap: carteDuReik,
      vessel: null,
    } as never);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), route, 'barge-fluviale')!;
    poserLesBlessures(plan.vehicle!, { ...plan.vehicle!.wounds, current: 30 });
    set({ travelPlan: plan });
    poserSurLaCoqueDuTrajet(banc, 'voie-d-eau');
  });

  const testsDeReparation = (steps: readonly BuiltCascadeStep[]) => steps.filter((s) => s.kind === 'fleuve-reparation-temporaire');
  const journee = () => buildRiverDayCascade(get, set, route).steps;
  const colmater = () => appliquerEnChaine(get, set, etapeJouee('fleuveReparationDeBreche', { actorId: 'r-gunnar' }), deMax, { hero: get().party[0] });
  const naviguer = () => appliquer(etapeJouee('fleuveNavigation', { actorId: 'r-gunnar' }), get().party[0])?.insert ?? [];

  it('sans réparation temporaire, ni le jour ni la Navigation ne jouent de Test d’Endurance', () => {
    expect(testsDeReparation(journee())).toEqual([]);
    expect(testsDeReparation(naviguer())).toEqual([]);
  });

  it.each([1, 98])('une Navigation que retient une garde, son Calme au dé %i, ne joue qu’un Test d’Endurance (MSRC 30 l.13 ; VDM 75 l.211)', (calme) => {
    colmater();
    applyOps(get().party[0], [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
    const navigation: CascadeStep = {
      id: 'fleuveNavigation', kind: 'fleuveNavigation', label: fixtureText('fleuveNavigation'), actorId: 'r-gunnar', teste: { skill: { id: 'voile', spec: 'chaland' } },
      rollLabel: 'Voile', target: 40, difficulty: 'intermediaire',
      result: { roll: 50, target: 40, sl: drFixe(1), success: verdictFixe(true) },
    };
    const [garde, ...autres] = appliquer(navigation, get().party[0])?.insert ?? [];
    expect([garde.teste, autres]).toEqual([{ skill: { id: 'calme' } }, []]);
    expect(testsDeReparation(appliquer(jouerSur(garde, calme), get().party[0])?.insert ?? [])).toHaveLength(1);
  });

  it('le calfatage réussi impose, chaque jour de voyage, un Test d’Endurance Accessible (+20) du bateau', () => {
    colmater();
    const [st, ...autres] = testsDeReparation(journee());
    expect(autres).toEqual([]);
    expect(st.worldOwner).toBe(true);
    expect(st.difficulty).toBe('accessible');
    expect(st.base).toBe(effectiveChar(get().travelPlan!.vehicle!, 'endurance'));
  });

  it('le calfatage et les Dégâts qui suivent lisent le catalogue de la descente', () => {
    const origine = get().catalogue;
    const plan = structuredClone(get().travelPlan!);
    const doc = origine['river-navigation.json'];
    const catalogueDeLaReparation = (variante: boolean) => catalogueDeTest({
      ...livreDe(origine),
      'river-navigation.json': {
        ...doc,
        temporaryRepair: {
          ...doc.temporaryRepair,
          woundsPerRepair: { dice: { n: 1, sides: 1, plus: variante ? 6 : 1 } },
          enduranceDifficulty: variante ? 'difficile' : 'accessible',
          failDamage: { dice: { n: 1, sides: 1, plus: variante ? 3 : 0 } },
        },
      },
    });
    const a = catalogueDeLaReparation(false);
    const b = catalogueDeLaReparation(true);
    for (const cat of [a, b, a]) {
      banc.recomposer(cat);
      set({ travelPlan: structuredClone(plan) });
      const variante = cat === b;
      const soignes = variante ? 7 : 2;
      const degats = variante ? 4 : 1;
      colmater();
      expect(get().travelPlan!.vehicle!.wounds.current).toBe(30 + soignes);
      const [endurance] = testsDeReparation(journee());
      expect(endurance.difficulty).toBe(variante ? 'difficile' : 'accessible');
      expect(jouerLeTest(endurance, 99, 1)).toEqual(degatsDeLaReparation(get().travelPlan!.vehicle!, degats));
      expect(get().travelPlan!.vehicle!.wounds.current).toBe(30 + soignes - degats);
    }
  });

  it('un échec inflige 1d10−4 Dégâts à la coque, planchés à 0, sans relancer de Test sur ses propres Dégâts', () => {
    colmater();
    const st = testsDeReparation(journee())[0];
    const coque = () => get().travelPlan!.vehicle!.wounds.current;
    const avant = coque();
    const issue = appliquer(jouerSur(st, 99));
    const de = issue!.insert!.find((x) => x.kind === 'reparation-temporaire-degats')!;
    expect(testsDeReparation(issue!.insert!)).toEqual([]);
    const degats = appliquer(poserLeDeDEtape(get(), get, de, 10)!);
    expect(coque()).toBe(avant - 6);
    expect(testsDeReparation(degats?.insert ?? [])).toEqual([]);
    expect(jouerLeTest(st, 99, 4)).toEqual([]);
    expect(coque()).toBe(avant - 6);
  });

  it('règle maison active (défaut) : le Test de Navigation du barreur est suivi du Test d’Endurance ; désactivée : non', () => {
    colmater();
    expect(testsDeReparation(naviguer())).toHaveLength(1);
    composerLesRegles({ 'fleuve-reparation-temporaire-navigation': false });
    expect(testsDeReparation(naviguer())).toEqual([]);
  });

  it('règle maison active (défaut) : une étape qui inflige des Dégâts à la coque est suivie du Test ; désactivée : non', () => {
    colmater();
    const heurter = () => appliquer(etapeJouee('fleuveChoixDObstacle', { result: null, chosen: 'forcer', meta: { perilId: 'barrage', endurance: 40, blessures: 10, idDuBarrage: 'barrage', rang: 0 } }));
    const coque = () => get().travelPlan!.vehicle!.wounds.current;
    let avant = coque();
    const issue = heurter();
    expect(coque()).toBeLessThan(avant);
    expect(testsDeReparation(issue?.insert ?? [])).toHaveLength(1);
    composerLesRegles({ 'fleuve-reparation-temporaire-degats': false });
    avant = coque();
    const sans = heurter();
    expect(coque()).toBeLessThan(avant);
    expect(testsDeReparation(sans?.insert ?? [])).toEqual([]);
  });

  /** La détection ratée des rochers, chaque dé à sa face la plus basse : la coque heurtée s'ouvre. */
  const percer = () => {
    set({ pendingCascade: null });
    const { etapes } = appliquerEnChaine(get, set, etapeJouee('fleuveDetectionDePeril', { result: { roll: 99, target: 40, sl: drFixe(-5), success: verdictFixe(false) }, meta: { perilId: 'rochers' } }), deMin);
    return [...etapes, ...(get().pendingCascade?.participants ?? [])];
  };

  it('une étape qui heurte la coque et l’ouvre fait calfater sans jouer le Test : la réparation ne tenait pas avant', () => {
    const jouees = percer();
    expect(get().travelPlan!.vehicle!.wounds.current).toBeLessThan(30);
    expect(jouees.map((s) => s.kind)).toContain('fleuveReparationDeBreche');
    expect(jouees.filter((s) => s.kind === 'fleuve-reparation-temporaire')).toEqual([]);
  });

  it('le calfatage d’une coque percée se joue à la Difficulté de la règle maison, réparateur piloté ou non (MSRC 30 l.11)', () => {
    composerLesRegles({ 'fleuve-reparation-temporaire-reparation-difficulte': 'tresDifficile' });
    expect(percer().find((s) => s.kind === 'fleuveReparationDeBreche')?.difficulty).toBe('tresDifficile');
    set({ party: [{ ...get().party[0], aiControlled: true }] });
    expect(percer().find((s) => s.kind === 'fleuveReparationDeBreche')?.difficulty).toBe('tresDifficile');
  });

  it('sur le navire de campagne, le marqueur vit au navire : une nouvelle descente joue encore le Test', () => {
    set({ vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest(), wounds: { current: 10, max: 30 } } } as never);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), route, 'barge-fluviale')!;
    set({ travelPlan: plan });
    poserSurLaCoqueDuTrajet(banc, 'voie-d-eau');
    colmater();
    expect(reparationTemporaireTient(get().vessel!)).toBe(true);
    set({ travelPlan: null });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), route, 'barge-fluviale')! });
    expect(testsDeReparation(journee())).toHaveLength(1);
  });
});

it('la cale sèche applique le tarif, les Blessures et les heures du catalogue de la descente', () => {
  const origine = get().catalogue;
  const doc = origine['river-navigation.json'];
  const catalogueDeLaCale = (variante: boolean) => catalogueDeTest({
    ...livreDe(origine),
    'river-navigation.json': {
      ...doc,
      permanentRepairGoldPerDamage: variante ? 3 : 1,
      permanentRepairWounds: { dice: { n: 1, sides: 1, plus: variante ? 4 : 1 } },
      permanentRepairHours: { dice: { n: 1, sides: 1, plus: variante ? 3 : 2 } },
    },
  });
  const a = catalogueDeLaCale(false);
  const b = catalogueDeLaCale(true);
  const escale = lieuDeTest('A');
  const debut = get().gameTime;
  const des = vi.spyOn(battleRng(), 'int').mockImplementation((min) => min);
  try {
    for (const cat of [a, b, a]) {
      banc.recomposer(cat);
      set({
        ...avecLaPosition(get(), { lieu: escale }),
        worldMap: {
          ...carteDuReik,
          places: carteDuReik.places.map((lieu) => lieu.id === escale
            ? { ...lieu, amarrage: 'cale-seche', constructeurDeBateaux: 80 }
            : lieu),
        },
        gameTime: debut,
        pendingCascade: null,
        suspendedCascades: [],
        party: tousLesHerosDeScenario(idsDeTest).slice(0, 1),
        vessel: { uid: 'navire-cale', escale, vehicleId: 'barge-fluviale', jauges: moralDeTest(),
          wounds: { current: 40, max: 70 }, conditions: [{ id: 'reparation-temporaire', value: 1 }] },
      });
      verserEnBourse(get, set, get().party[0].id, { gold: 50, silver: 0, brass: 0 });
      const or = totalDesBourses(get().party).gold;
      const variante = cat === b;
      const n = variante ? 5 : 2;
      const tarif = variante ? 3 : 1;
      const heures = variante ? 4 : 3;
      const coque = voyageShip(get)!.hull;
      const ecrites = get().journal.length;
      get().reparerLeNavire();
      const devis = get().pendingCascade?.participants.find((step) => step.kind === 'reparation-permanente');
      expect(devis?.stake).toMatchObject({ values: { tarif } });
      draineCascade(get);
      expect(get().vessel?.wounds).toEqual({ current: 40 + n, max: 70 });
      const payeur = get().party[0];
      const source = { libelle: t('fleuve.caleSeche') };
      expect(get().journal.slice(ecrites), 'les Blessures, le marqueur levé, le paiement : rien d’autre').toEqual([
        { sorte: 'fait', nom: nomDe(coque), source, fait: { genre: 'blessures', cible: 'navire-cale', camp: 'groupe', valeur: n } },
        { sorte: 'fait', nom: nomDe(coque), source, fait: { genre: 'etat', cible: 'navire-cale', camp: 'groupe', id: 'reparation-temporaire', valeur: -1, tous: true } },
        { sorte: 'fait', nom: nomDe(payeur), source, fait: { genre: 'argent', cible: payeur.id, camp: 'groupe', valeur: -n * tarif * 240 } },
      ]);
      expect(reparationTemporaireTient(get().vessel!)).toBe(false);
      expect(totalDesBourses(get().party).gold).toBe(or - n * tarif);
      expect(get().gameTime).toBe(debut + heures * 60);
    }
  } finally {
    des.mockRestore();
  }
});

describe('fleuve — la réparation à la cale sèche se refuse par la raison du lieu (MSRC 30 l.5-7)', () => {
  const escale = lieuDeTest('A');
  const lieuA = (patch: Partial<MapPlace>): WorldMap => ({ ...carteDuReik, places: carteDuReik.places.map((lieu) => (lieu.id === escale ? { ...lieu, ...patch } : lieu)) });
  beforeEach(() => set({
    ...avecLaPosition(get(), { lieu: escale }), pendingCascade: null, suspendedCascades: [],
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 1),
    vessel: { uid: 'navire-cale', escale, vehicleId: 'barge-fluviale', jauges: moralDeTest(), wounds: { current: 40, max: 70 }, conditions: [{ id: 'reparation-temporaire', value: 1 }] },
  }));

  it.each([
    ['aucune cale sèche', {}, 'reparerLeNavire', 'sansCaleSeche'],
    ['cale sans constructeur', { amarrage: 'cale-seche', materiauxCaleSeche: true }, 'reparerLeNavire', 'sansConstructeur'],
    ['cale sans matériaux pour le groupe', { amarrage: 'cale-seche', constructeurDeBateaux: 80 }, 'reparerParLeGroupe', 'sansMateriaux'],
  ] as const)('%s', (_cas, patch, geste, motif) => {
    set({ worldMap: lieuA(patch) });
    get()[geste]();
    expect(get().refus?.raison).toEqual({ motif });
    expect(get().pendingCascade).toBeNull();
  });

  it('une réparation ouverte refuse la seconde ; le constructeur parti avant le Test, le chantier s’interrompt et rien n’est réparé ni payé', () => {
    set({ worldMap: lieuA({ amarrage: 'cale-seche', constructeurDeBateaux: 80 }) });
    verserEnBourse(get, set, get().party[0].id, { gold: 500, silver: 0, brass: 0 });
    get().reparerLeNavire();
    get().reparerLeNavire();
    expect(get().refus?.raison).toEqual({ motif: 'reparationEnCours' });
    const [coque, or, heure] = [get().vessel!.wounds, totalDesBourses(get().party), get().gameTime];
    set({ worldMap: lieuA({ amarrage: 'cale-seche', materiauxCaleSeche: true }) });
    draineCascade(get);
    expect(get().journal).toContainEqual({ sorte: 'refus', raison: { motif: 'chantierInterrompu' } });
    expect([get().vessel!.wounds, totalDesBourses(get().party), get().gameTime]).toEqual([coque, or, heure]);
  });
});

describe('fleuve — le Test de réparation temporaire du gréement (MSRC 30 l.11)', () => {
  /** Un batelier dont le seul Métier de réparation est `spec`. */
  function reparateur(id: string, seed: number, spec: string, advances: number): Combatant {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: id, seed, id });
    h.skills = h.skills.filter((s) => s.id !== 'metier');
    for (const [sid, adv, sp] of [['ramer', 50], ['voile', 45, 'chaland'], ['metier', advances, spec]] as const) {
      h.skills.push({ id: sid, spec: sp, characteristic: skillCharacteristicById(sid), advances: adv } as SkillInstance);
    }
    return h;
  }
  const charpentier = () => reparateur('r-bran', 21, 'charpentier', 30);

  beforeEach(() => {
    seedBattleRng(7);
    set({
      party: [charpentier()], battle: null, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), travelRecap: null, pendingRest: null, pendingCascade: null, suspendedCascades: [], journal: [],
      worldMap: carteDuReik, vessel: null,
    } as never);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), routeDuReik, 'barge-fluviale')!;
    set({ travelPlan: plan });
    poserSurLaCoqueDuTrajet(banc, 'derive');
  });

  const reparation = () => garanti(reparationDeCommande(get), 'fleuveReparationDeCommande', 'réparation');
  const cible = (d: Difficulty) => testValue(get().party[0], { skill: { id: 'metier', spec: 'charpentier' } }) + modificateurDeDifficulte(d, '4e');

  it('le meilleur des deux Métiers répare, Charpentier compris (MSRC 30 l.11)', () => {
    set({ party: [reparateur('r-cb', 21, 'construction-de-bateaux', 10), reparateur('r-ch', 22, 'charpentier', 60)] });
    const metier = (spec: string, i: number) => testValue(get().party[i], { skill: { id: 'metier', spec } });
    expect(metier('construction-de-bateaux', 0)).toBeLessThan(metier('charpentier', 1));
    expect(reparation().actorId).toBe('r-ch');
  });

  it('les deux Métiers au groupe : la réparation se jette sur la voie que le groupe retient (réglage `cascade.voie`), chacune par qui la tente (LDB 12 l.195 ; MSRC 30 l.11)', () => {
    set({ party: [reparateur('r-cb', 21, 'construction-de-bateaux', 10), reparateur('r-ch', 22, 'charpentier', 60)] });
    const st = reparation();
    expect([st.actorId, st.voie, Object.keys(st.voies ?? {})]).toEqual(['r-ch', 'metier|charpentier', ['metier|construction-de-bateaux', 'metier|charpentier']]);
    startCascade(get, set, { title: fixtureText('Réparation'), purpose: 'test', steps: [st] });
    get().jetRegler('cascade', 'voie', 'metier|construction-de-bateaux', st.id);
    const retenue = garanti(get().pendingCascade?.participants[0], st.id, 'étape de la réparation');
    const constructeur = { skill: { id: 'metier', spec: 'construction-de-bateaux' } };
    expect([retenue.actorId, retenue.voie, retenue.teste, retenue.rollLabel, retenue.target])
      .toEqual(['r-cb', 'metier|construction-de-bateaux', constructeur, libelleDuTeste(constructeur, get().catalogue), testValue(get().party[0], constructeur) + modificateurDeDifficulte(retenue.difficulty!, '4e')]);
  });

  it('le Charpentier jette la réparation temporaire sans malus, à la Difficulté de la règle maison', () => {
    const defaut = regle('fleuve-reparation-temporaire-reparation-difficulte', get().catalogue);
    expect(reparation().difficulty).toBe(defaut);
    expect(reparation().target).toBe(cible(defaut));
    composerLesRegles({ 'fleuve-reparation-temporaire-reparation-difficulte': 'tresDifficile' });
    expect(reparation().difficulty).toBe('tresDifficile');
    expect(reparation().target).toBe(cible('tresDifficile'));
  });
});
