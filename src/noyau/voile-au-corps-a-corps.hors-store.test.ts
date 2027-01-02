/**
 * La Voile du pilote s'oppose au coup de corps à corps porté à son aéronef en marche ; ce que l'esquive, le vent et le
 * canon à vapeur prennent au charbon. DPG 28 l.23 ; EER 014 l.43 ; DPG 29 l.52 ; #7421
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { elanDe } from '../engine/elan';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { combatSubstitute } from '../engine/skillCombatApps';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { elanFixe } from '../engine/elan.testkit';
import type { Combatant, LigneDeDR, Weapon } from '../engine/types';
import { faitsDe } from '../engine/faits';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { buildAirPlan, type AirVoyageState } from './airVoyageFlow';
import { quiDefend } from './conduiteDeCoque';
import { applyEffects } from './effets/effets';
import { doAttack } from './combat/porterLeCoup';
import { runEnemyAI } from './combat/tourDeLIA';
import { tirerLaBordeeDeLIA } from './combat/navireIA';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { CampaignVessel } from './etat';
import { fenetreDAttaque } from './fenetreDAttaque';
import { fenetreDeDefense } from './fenetreDeDefense';
import { arena } from './mapSpec';
import { avecRencontres, type AuthoredEnemy } from './monde/encounterAuthoring';
import { distanceDeCombat } from './monde/lineOfSight';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { manoeuvrerParLeBarreur, mouvementEnVol } from './shipManeuver';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { COND } from '../engine/etatsNommes';

const ADVERSE = 'enemy-e-0', PILOTE_ADVERSE = 'enemy-e-1', GUERRIER_ADVERSE = 'enemy-e-2';
const AMIE = 'enemy-e-3', PILOTE_AMI = 'enemy-e-4', GUERRIER_AMI = 'enemy-e-5';

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
afterEach(() => { vi.restoreAllMocks(); });
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const VOILE = 50, RATE = 96;
interface Mise {
  vehicule?: string; altitude?: number | null; savoir?: boolean; xAmie?: number; enMer?: boolean;
  /** Le navire de campagne est l'appareil ami, sous ce vent, à cet Enc de charbon. */
  vol?: { charbon: number } & Partial<Pick<AirVoyageState, 'windForce' | 'windDir'>>;
  profil?: object;
  /** L'armement de l'appareil ami, à la place de celui de série. */
  postes?: object[];
}

/** Deux appareils en vol face à face, trois cases entre eux : l'adverse à l'IA, l'ami au joueur, chacun son pilote et son
 *  guerrier ; le groupe au sol, au loin. */
function lancer({ vehicule = 'dirigeable-moyen', altitude = 60, savoir = true, xAmie = 26, vol, profil = {}, postes }: Mise = {}): void {
  const marin = (skills: object[], x: number, camp: AuthoredEnemy['camp']) => ({
    statblock: { type: 'statblock', label: 'Aérostier', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-combat': 40, 'capacite-de-tir': 40, B: 30 }, skills, traits: [{ id: 'arme', value: 8 }], ...profil },
    pos: { x, y: 8 }, camp, station: { id: 'pont' },
  });
  const pilote = [{ id: 'voile', spec: 'aeronef', value: VOILE }, { id: 'projectiles', spec: 'ingenierie', value: 60 }, { id: 'projectiles', spec: 'poudre-noire', value: 60 }, ...(savoir ? [{ id: 'savoir', spec: 'ingenierie', value: 40 }] : [])];
  const coque = (x: number, camp: AuthoredEnemy['camp'], crewIds: string[], plus: object = {}) => ({
    vehicule: { id: vehicule }, label: camp === 'groupe' ? 'Amie' : 'Adverse', pos: { x, y: 8 }, facing: camp === 'groupe' ? 'O' : 'E', camp, equipage: personnagesDeScene(...crewIds), ...(altitude ? { altitude } : {}), ...plus,
  });
  const scene = avecRencontres(arena({ id: 'ciel', label: 'Ciel', w: 60, h: 20, heroStart: { x: 2, y: 18 } }), [{
    id: 'e', enemies: [
      coque(20, 'ennemis', [PILOTE_ADVERSE, GUERRIER_ADVERSE]), marin(pilote, 20, 'ennemis'), marin([], 20, 'ennemis'),
      coque(xAmie, 'groupe', [PILOTE_AMI, GUERRIER_AMI], { ...(vol ? { navireDeCampagne: true } : {}), ...(postes ? { postes } : {}) }), marin(pilote, xAmie, 'groupe'), marin([], xAmie, 'groupe'),
    ] as never,
  }]);
  banc.setState({ party: groupeDeScenario(idsDeTest, ['soldat']) });
  recomputeLoadout(g().party[0]);
  g().lancerLaScene(scene);
  if (vol) {
    const { charbon, ...vent } = vol;
    const vessel: CampaignVessel = { uid: 'aero', vehicleId: vehicule, jauges: {}, cargo: charbon ? [{ uid: 'soute', cargoId: 'charbon', enc: charbon, basePriceGold: 1 }] : [] };
    banc.setState({ vessel });
    const plan = buildAirPlan(banc.getState, 'r', 'a' as never, 'b' as never, { id: 'r', a: { id: 'a' }, b: { id: 'b' }, km: 100, voie: { id: 'aerien' }, modes: [vehicule] } as never, vehicule as never)!;
    banc.setState({ travelPlan: { ...plan, air: { ...plan.air!, altitude: altitude ?? 0, propulsion: 'turbine-aeronautique' as never, ...vent } } });
  }
  applyEffects(banc.getState, banc.setState, [{ type: 'startCombat', encounter: { id: 'e' } }]);
  lancerLeRoundDu(banc);
  banc.abandonner();
}

/** `pilote` avance `coque` de `metres`. */
function manoeuvrer(pilote: string, coque: string, metres = 6): void {
  aLui(pilote);
  lesDesA(1, 11, () => { manoeuvrerParLeBarreur(banc.getState, banc.setState, coque, 0, metres); draineCascade(g); });
}
/** La cible d'une pile de corps se désigne après le clic. */
function cliquer(cible: string): void {
  cliquerSurLeCombattant(g, cible, { confirm: true });
  if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', cible);
}
/** L'attaque de `qui` sur `cible` ouverte, non jetée. */
function viser(qui: string, cible: string): void {
  aLui(qui);
  cliquer(cible);
}
/** Elle est jetée : l'attaquant à `jet`, qui s'oppose à `parade`. */
function frapper(qui: string, cible: string, jet: number, parade = RATE) {
  viser(qui, cible);
  imposerLesD100(jet, parade);
  lancerLAttaque(g());
  vi.restoreAllMocks();
  return attaqueEnCours(g())!.result!;
}
const valider = (): void => lesDesA(5, 11, () => { g().jetValider('cascade'); draineCascade(g); });
const IMMOBILE = 'Défenseur immobile (−10 DR)';
const lignes = (r: { attackerDetail?: { modsDR?: LigneDeDR[] } }) => (r.attackerDetail?.modsDR ?? []).map((l) => l.label);
const sansOpposition = (r: ReturnType<typeof frapper>) => [r.opposant, r.defenderRoll, lignes(r).includes(IMMOBILE)];
const ordre = () => g().battle!.order;
/** Le Round suivant, dont `premier` tient la main. */
function roundSuivant(premier: string): void {
  lesDesA(5, 11, () => { franchirLeRound(banc, [premier, ...ordre().filter((id) => id !== premier)]); lancerLeRoundDu(banc); });
  banc.abandonner();
}
/** `qui`, que l'IA conduit, frappe `cible` de son d100 à `jet`. */
function lIAFrappe(qui: string, cible: string, jet: number): void {
  aLui(qui);
  lesDesA(5, jet, () => { doAttack(banc.getState, banc.setState, PASSE, lu(qui), lu(cible)); });
}
/** `qui` joue ses tours d'IA jusqu'à prendre son Action, `rounds` tours au plus, ou jusqu'à la fenêtre du joueur ; chaque dé
 *  à `jet`. */
function tourDeLIA(qui: string, jet: number): void {
  aLui(qui);
  banc.setState({ battle: { ...g().battle!, tourEnCours: undefined } });
  lesDesA(5, jet, () => {
    runEnemyAI(banc.getState, banc.setState, qui);
    banc.jusquA((s) => !!defenseEnCours(s) || !!s.battle?.acted || s.battle?.order[s.battle.turn] !== qui);
  });
}

describe('le pilote d’une coque en marche jette sa Voile (DPG 28 l.23)', () => {
  it('1. en marche : il jette, et la coque ne compte plus −10 DR, à l’aperçu comme au jet', () => {
    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    viser(GUERRIER_AMI, ADVERSE);
    expect(JSON.stringify(fenetreDAttaque(g()))).not.toContain(IMMOBILE);
    const r = frapper(GUERRIER_AMI, ADVERSE, 31, 21);
    expect([r.opposant, r.defenderRoll, lignes(r)]).toEqual([PILOTE_ADVERSE, 21, []]);
    expect(r.defenderDetail).toMatchObject({ mode: 'substituee', label: 'Voile (Aéronef)', competenceSubstituee: { id: 'voile', spec: 'aeronef' }, base: VOILE });
    expect(r.hit).toBe(false);
  });

  it('2. à l’arrêt, l’équipier, l’abordeur, sans pilote, pilote Inconscient ou Surpris, au sol : −10 DR sans jet', () => {
    lancer({ xAmie: 23 });
    expect(sansOpposition(frapper(GUERRIER_AMI, ADVERSE, 31)), 'avant toute manœuvre').toEqual([undefined, undefined, true]);

    lancer({ xAmie: 23 });
    manoeuvrer(PILOTE_ADVERSE, ADVERSE, 0);
    expect(sansOpposition(frapper(GUERRIER_AMI, ADVERSE, 31)), 'une manœuvre sans avance').toEqual([undefined, undefined, true]);

    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    const abordeur = lu(GUERRIER_AMI);
    expect(quiDefend(g(), abordeur, lu(ADVERSE))?.id).toBe(PILOTE_ADVERSE);
    expect(quiDefend(g(), lu(GUERRIER_ADVERSE), lu(ADVERSE)), 'l’équipier').toBeUndefined();
    abordeur.pos = { ...lu(ADVERSE).pos! };
    lu(AMIE).crewIds = [PILOTE_AMI];
    lu(ADVERSE).crewIds = [...lu(ADVERSE).crewIds!, GUERRIER_AMI];
    expect(sansOpposition(frapper(GUERRIER_AMI, ADVERSE, 31)), 'l’abordeur').toEqual([undefined, undefined, true]);

    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    lu(PILOTE_ADVERSE).skills = [];
    expect(sansOpposition(frapper(GUERRIER_AMI, ADVERSE, 31)), 'sans pilote').toEqual([undefined, undefined, true]);

    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    poserLEtat(lu(PILOTE_ADVERSE), COND.inconscient, 1, g().catalogue, { auteur: null });
    expect(sansOpposition(frapper(GUERRIER_AMI, ADVERSE, 31)), 'Inconscient').toEqual([undefined, undefined, true]);

    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    poserLEtat(lu(PILOTE_ADVERSE), COND.surpris, 1, g().catalogue);
    expect(sansOpposition(frapper(GUERRIER_AMI, ADVERSE, 31)), 'Surpris').toEqual([undefined, undefined, true]);

    lancer({ altitude: null, xAmie: 23 });
    expect(sansOpposition(frapper(GUERRIER_AMI, ADVERSE, 31)), 'au sol').toEqual([undefined, undefined, true]);
  });

  it('3. le Round suivant, l’attaquant joue avant lui : la marche du Round d’avant vaut encore, jusqu’à sa manœuvre', () => {
    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    roundSuivant(GUERRIER_AMI);
    expect(g().battle!.survolees).toEqual({});
    expect(quiDefend(g(), lu(GUERRIER_AMI), lu(ADVERSE))?.id).toBe(PILOTE_ADVERSE);
    expect(frapper(GUERRIER_AMI, ADVERSE, 31).opposant).toBe(PILOTE_ADVERSE);
    g().jetAnnuler('cascade');
    manoeuvrer(PILOTE_ADVERSE, ADVERSE, 0);
    expect(quiDefend(g(), lu(GUERRIER_AMI), lu(ADVERSE)), 'il s’est arrêté').toBeUndefined();
    roundSuivant(GUERRIER_AMI);
    expect(quiDefend(g(), lu(GUERRIER_AMI), lu(ADVERSE)), 'le Round d’après').toBeUndefined();
  });

  it('4. l’attaquant qui a peur du pilote : l’Intimidation ne s’offre pas, sa Voile seule, que rien ne remplace', () => {
    lancer({ xAmie: 26 });
    manoeuvrer(PILOTE_AMI, AMIE);
    applyOps(lu(GUERRIER_ADVERSE), [{ op: 'beginPsych', psychType: { id: 'peur' }, sourceId: PILOTE_AMI, cause: { id: 'intimider' }, indice: 1 } as GameOp], { auteurId: PILOTE_AMI, idNeuf: idsDeTest, catalogue: g().catalogue });
    expect(combatSubstitute(lu(PILOTE_AMI), lu(GUERRIER_ADVERSE), 'defense', g().catalogue), 'prémisse').toContainEqual({ skillId: 'intimidation', gate: 'peur' });
    lIAFrappe(GUERRIER_ADVERSE, AMIE, 12);
    const avant = defenseEnCours(g())!;
    expect(fenetreDeDefense(g())).toMatchObject({ substituees: [{ valeur: 'substituee:voile', gate: null }], reaction: { choisie: 'substituee:voile' } });
    expect(fenetreDeDefense(g())!.reaction!.options.map((o) => o.valeur)).toEqual(['substituee:voile']);
    for (const reaction of ['parade', 'esquive', 'substituee:intimidation', 'renoncement'] as const) g().jetRegler('cascade', 'reaction', reaction, idDeLaDefense(g()));
    expect(defenseEnCours(g())).toEqual(avant);
  });

  it('4. son jet perdu joue sur lui la fin de l’influence de sa Compétence, jamais sur la coque (LDB 09 l.108)', () => {
    const cat = g().catalogue;
    const skills = collectionDuCatalogue('skills', cat).map((s) => (s.id === 'voile' ? { ...s, combatSubstitute: { role: 'defense' as const, gate: 'sensible' as const, joueLAction: { id: 'charmer' as const } } } : s));
    banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'skills.json': skills }));
    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    expect(frapper(GUERRIER_AMI, ADVERSE, 2).opposant).toBe(PILOTE_ADVERSE);
    valider();
    expect([PILOTE_ADVERSE, ADVERSE].map((id) => lu(id).influencesDeRencontre)).toEqual([{ charmer: 'sansIncidence' }, {}]);
  });

  it('4. le pilote du joueur : sa fenêtre, sa Chance, les Dégâts à la coque', () => {
    lancer({ xAmie: 26 });
    manoeuvrer(PILOTE_AMI, AMIE);
    lu(PILOTE_AMI).fortune = 1;
    lu(PILOTE_AMI).fate = 1;
    lIAFrappe(GUERRIER_ADVERSE, AMIE, 12);
    expect(defenseEnCours(g())).toMatchObject({ attackerId: GUERRIER_ADVERSE, defenderId: PILOTE_AMI, cibleId: AMIE, mode: 'substituee' });
    expect(fenetreDeDefense(g())).toMatchObject({ defenseurId: PILOTE_AMI, cibleId: AMIE, substituees: [{ libelle: 'Voile (Aéronef)', gate: null }], armeDeParade: null, porteBouclier: null, riposte: null, renonce: false });
    imposerLesD100(RATE);
    g().jetLancer('cascade', idDeLaDefense(g()));
    const avant = defenseEnCours(g())!.result!;
    expect([avant.hit, avant.opposant, avant.defenderRoll]).toEqual([true, PILOTE_AMI, RATE]);
    vi.restoreAllMocks();
    imposerLesD100(95);
    g().jetRelancer('cascade', idDeLaDefense(g()));
    vi.restoreAllMocks();
    expect([lu(PILOTE_AMI).fortune, defenseEnCours(g())!.result!.defenderRoll]).toEqual([0, 95]);
    const pv = [AMIE, PILOTE_AMI].map((id) => lu(id).wounds.current);
    valider();
    expect(lu(AMIE).wounds.current).toBeLessThan(pv[0]);
    expect(lu(PILOTE_AMI).wounds.current).toBe(pv[1]);
  });

  it('5. l’attaquant relance : le jet du pilote de l’IA reste', () => {
    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    lu(GUERRIER_AMI).fortune = 2;
    lu(GUERRIER_AMI).fate = 1;
    const r = frapper(GUERRIER_AMI, ADVERSE, RATE, 41);
    expect([r.hit, r.defenderRoll]).toEqual([false, 41]);
    imposerLesD100(2, 3);
    g().jetRelancer('cascade', idDeLAttaque(g()));
    vi.restoreAllMocks();
    const apres = attaqueEnCours(g())!.result!;
    expect([apres.attackerRoll, apres.defenderRoll, apres.opposant, apres.hit, lignes(apres)]).toEqual([2, 41, PILOTE_ADVERSE, true, []]);
    g().jetAjouterUnDR('cascade', idDeLAttaque(g()));
    const pousse = attaqueEnCours(g())!.result!;
    expect([lu(GUERRIER_AMI).fortune, pousse.netSL, pousse.defenderDetail?.label, pousse.opposant]).toEqual([0, apres.netSL + 1, 'Voile (Aéronef)', PILOTE_ADVERSE]);
  });

  it('6. l’Avantage va au pilote, qui le perd ; son double ne fait aucun Critique, celui de l’attaquant vaincu en fait un à la coque', () => {
    const elans = () => [GUERRIER_AMI, PILOTE_ADVERSE, ADVERSE].map((id) => Number(lu(id).advantage ?? 0));
    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    Object.assign(lu(GUERRIER_AMI), { advantage: elanFixe(2) });
    frapper(GUERRIER_AMI, ADVERSE, 49, 11);
    valider();
    expect(elans(), 'le pilote l’emporte, d’un double').toEqual([0, 1, 0]);
    expect([lu(GUERRIER_AMI), lu(ADVERSE)].map((c) => c.critEntriesSuffered ?? [])).toEqual([[], []]);

    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    Object.assign(lu(PILOTE_ADVERSE), { advantage: elanFixe(2) });
    frapper(GUERRIER_AMI, ADVERSE, 2, RATE);
    valider();
    expect(elans(), 'l’attaquant l’emporte').toEqual([1, 0, 0]);

    lancer();
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    const r = frapper(GUERRIER_AMI, ADVERSE, 44, 3);
    expect([r.hit, r.advantageTo]).toEqual([false, 'defenseur']);
    valider();
    expect(lu(ADVERSE).critEntriesSuffered).toHaveLength(1);
    expect(lu(PILOTE_ADVERSE).critEntriesSuffered ?? []).toEqual([]);
  });

  it('7. la seconde frappe à deux armes l’oppose aussi', () => {
    lancer({ profil: { talents: [{ id: 'maniement-de-deux-armes', times: 1 }], traits: [] } });
    manoeuvrer(PILOTE_ADVERSE, ADVERSE);
    const epee = (uid: string, hand: 'main' | 'secondaire') => ({ uid, label: uid, type: 'melee', group: 'base', hand, damage: { plusBF: true, flat: 4 }, qualities: [], hands: 1 }) as Weapon;
    lu(GUERRIER_AMI).weapons = [epee('droite', 'main'), epee('gauche', 'secondaire')];
    viser(GUERRIER_AMI, ADVERSE);
    g().jetRegler('cascade', 'deuxArmes', true, idDeLAttaque(g()));
    imposerLesD100(12, RATE);
    lancerLAttaque(g());
    vi.restoreAllMocks();
    valider();
    expect(g().pendingDualStrike).toMatchObject({ attackerId: GUERRIER_AMI, jet: 21 });
    imposerLesD100(41);
    g().frapperDeLaSecondeArme(ADVERSE);
    vi.restoreAllMocks();
    const seconde = attaqueEnCours(g())!;
    expect([seconde.dualSecond, seconde.result!.attackerRoll, seconde.result!.opposant, seconde.result!.defenderRoll, lignes(seconde.result!)]).toEqual([true, 21, PILOTE_ADVERSE, 41, []]);
  });

  it('8. sa Voile est celle de l’aéronef, à ses DR de manœuvre : trois de moins sans Savoir (Ingénierie)', () => {
    const jet = (savoir: boolean) => {
      lancer({ savoir });
      manoeuvrer(PILOTE_ADVERSE, ADVERSE);
      return frapper(GUERRIER_AMI, ADVERSE, 31, 21).defenderDetail!;
    };
    const [sait, ignore] = [jet(true), jet(false)];
    expect([sait.target, ignore.target, sait.sl, ignore.sl]).toEqual([VOILE, VOILE, 3, 0]);
    expect(ignore.modsDR).toEqual([expect.objectContaining({ dr: -3, ref: { category: 'skills', id: 'savoir' } })]);
  });
});

const charbon = () => (g().vessel?.cargo ?? []).reduce((n, l) => n + l.enc, 0);
const DE_COTE = { windForce: 'tres-fort', windDir: 'cote' } as const;

describe('l’esquive et le vent Très fort brûlent le charbon (EER 014 l.43)', () => {
  /** Le guerrier adverse frappe la coque du groupe, le pilote jette `parade`, `relance` s'il relance. */
  const esquive = (parade: number, relance?: number) => {
    lIAFrappe(GUERRIER_ADVERSE, AMIE, 12);
    expect(defenseEnCours(g())?.cibleId).toBe(AMIE);
    imposerLesD100(parade);
    g().jetLancer('cascade', idDeLaDefense(g()));
    vi.restoreAllMocks();
    if (relance !== undefined) { imposerLesD100(relance); g().jetRelancer('cascade', idDeLaDefense(g())); vi.restoreAllMocks(); }
  };

  it('l’effet `startCombat` ouvre la bataille pendant le vol : la coque de campagne y vole à l’altitude du trajet, sa charge pesée', () => {
    lancer({ altitude: null, vol: { charbon: 30 } });
    expect([g().travelPlan!.air!.altitude, lu(AMIE).altitude ?? 0, lu(AMIE).cargoEnc]).toEqual([0, 0, 30]);
    lancer({ altitude: 90, vol: { charbon: 30 } });
    expect([g().travelPlan!.air!.altitude, lu(AMIE).altitude, lu(AMIE).cargoEnc]).toEqual([90, 90, 30]);
  });

  it('9. deux défenses et une relance au même Round : 1 Enc, brûlé au coup qui s’applique, et dit', () => {
    lancer({ vol: { charbon: 30 } });
    manoeuvrer(PILOTE_AMI, AMIE);
    lu(PILOTE_AMI).fortune = 1;
    lu(PILOTE_AMI).fate = 1;
    const charge = lu(AMIE).cargoEnc!;
    esquive(41, 21);
    expect(charbon(), 'au jet, rien').toBe(30);
    valider();
    expect([charbon(), lu(AMIE).cargoEnc]).toEqual([29, charge - 1]);
    expect(JSON.stringify(g().battle!.log.map((l) => l.entree))).toContain('"id":"charbon"');
    esquive(41);
    valider();
    expect(charbon()).toBe(29);
  });

  it('10. sous le vent Très fort de côté : 1 Enc par Round, un seul avec une défense ; vent arrière, sans vol ni cale suivie : rien', () => {
    lancer({ vol: { charbon: 30, ...DE_COTE } });
    roundSuivant(GUERRIER_AMI);
    expect(charbon()).toBe(29);
    manoeuvrer(PILOTE_AMI, AMIE);
    esquive(41);
    valider();
    expect(charbon()).toBe(28);
    roundSuivant(GUERRIER_AMI);
    expect(charbon(), 'la défense l’a déjà brûlé').toBe(28);
    roundSuivant(GUERRIER_AMI);
    expect(charbon()).toBe(27);

    lancer({ vol: { charbon: 30, windForce: 'tres-fort', windDir: 'arriere' } });
    roundSuivant(GUERRIER_AMI);
    expect(charbon()).toBe(30);

    lancer({ altitude: null, vol: { charbon: 30, ...DE_COTE } });
    roundSuivant(GUERRIER_AMI);
    expect(charbon(), 'au sol').toBe(30);

    lancer({ vehicule: 'gyrocoptere', vol: { charbon: 30, ...DE_COTE } });
    roundSuivant(GUERRIER_AMI);
    expect(charbon(), 'un réservoir, sans cargaison').toBe(30);
  });

  it('11. le dernier Enc brûlé, la turbine s’arrête : il reste le Mouvement des ailettes', () => {
    lancer({ vol: { charbon: 1, ...DE_COTE } });
    expect(mouvementEnVol(banc.getState, lu(AMIE)), 'la turbine, M 6').toBe(6);
    roundSuivant(GUERRIER_AMI);
    expect([charbon(), mouvementEnVol(banc.getState, lu(AMIE))]).toEqual([0, 2]);
    roundSuivant(GUERRIER_AMI);
    expect(charbon()).toBe(0);
  });
});

describe('le canon à vapeur use la réserve (DPG 29 l.52)', () => {
  const VAPEUR = 'canon-a-vapeur-nain', PLEIN = 8 * 60;
  const vol = () => { const { tirsDeVapeur, minutesDeMarche } = g().travelPlan!.air!; return [tirsDeVapeur, minutesDeMarche]; };
  const piece = (engin: string) => lu(AMIE).postes!.find((p) => p.item.trappingId === engin)!;
  /** Le pilote du groupe tire la pièce `engin` de son appareil, rechargée, sur l'appareil adverse. */
  const servir = (engin = VAPEUR): void => {
    piece(engin).loaded = true;
    aLui(PILOTE_AMI);
    if (lu(PILOTE_AMI).mannedPoste !== piece(engin)) g().servirLePoste(piece(engin).item.uid);
    if (g().battle!.selectedAttack !== 'poste') g().armerLAttaque('poste');
    cliquer(ADVERSE);
    lesDesA(1, 81, () => { lancerLAttaque(g()); g().jetValider('cascade'); draineCascade(g); });
    expect(g().battle!.acted, 'le coup est parti').toBe(true);
  };
  const auVol = (vehicule = 'gyrocoptere', minutesDeMarche = 0, plus: Mise = {}): void => {
    lancer({ vehicule, xAmie: 24, vol: { charbon: 0 }, ...plus });
    banc.setState((s) => ({ travelPlan: { ...s.travelPlan!, air: { ...s.travelPlan!.air!, minutesDeMarche } } }));
  };

  it('12. le deuxième tir depuis le décollage ramène le reste de la réserve à quatre huitièmes, une fois ; le premier, le troisième : rien', () => {
    auVol('gyrocoptere', 120);
    servir();
    expect(vol()).toEqual([1, 120]);
    servir();
    expect(vol(), 'six heures restantes en font trois').toEqual([2, PLEIN - 180]);
    expect(faitsDe(g().battle!.log.map((l) => l.entree))).toContainEqual(expect.objectContaining({ genre: 'jauge', jauge: 'autonomie', valeur: -180, total: 180 }));
    servir();
    expect(vol()).toEqual([3, PLEIN - 180]);
  });

  it('12. la bordée compte comme le tir servi', () => {
    auVol('gyrocoptere', 0, { postes: [{ engin: { id: VAPEUR }, side: 'proue', servants: personnagesDeScene(PILOTE_AMI) }] });
    servir();
    piece(VAPEUR).loaded = true;
    aLui(PILOTE_AMI);
    lesDesA(1, 21, () => { expect(tirerLaBordeeDeLIA(banc.getState, banc.setState, lu(AMIE), lu(AMIE), ADVERSE)).toBe(true); draineCascade(g); });
    expect(vol()).toEqual([2, PLEIN / 2]);
  });

  it('12. le canon à soufre, et le canon à vapeur hors d’un vol du groupe : rien', () => {
    auVol('gyrocoptere', 0, { postes: [{ engin: { id: 'canon-a-soufre' }, side: 'proue', servants: personnagesDeScene(PILOTE_AMI) }] });
    servir('canon-a-soufre');
    servir('canon-a-soufre');
    expect(vol()).toEqual([undefined, 0]);
    lancer({ vehicule: 'gyrocoptere', xAmie: 24 });
    servir();
    servir();
    expect(g().travelPlan).toBeNull();
  });

  it('12. un décollage remet le compte à zéro', () => {
    auVol();
    servir();
    for (const geste of ['sePoser', 'decoller'] as const) {
      aLui(PILOTE_AMI);
      lesDesA(1, 11, () => { g()[geste](); draineCascade(g); });
    }
    expect([lu(AMIE).altitude, ...vol()]).toEqual([100, undefined, 0]);
    servir();
    expect(vol()).toEqual([1, 0]);
  });
});

describe('13. l’IA y vient', () => {
  it('une partie entière : l’équipage sans arme à distance accole son appareil, puis frappe, des deux côtés', () => {
    lancer({ xAmie: 32 });
    const camps = [{ pilote: PILOTE_ADVERSE, guerrier: GUERRIER_ADVERSE, coque: ADVERSE }, { pilote: PILOTE_AMI, guerrier: GUERRIER_AMI, coque: AMIE }];
    for (const { pilote, guerrier } of camps) for (const id of [pilote, guerrier]) lu(id).aiControlled = true;
    const accoles = () => distanceDeCombat(g().scene, lu(ADVERSE), lu(AMIE), g().catalogue) === 1;
    const jouer = (id: string): void => { tourDeLIA(id, 42); lesDesA(5, 42, () => { draineCascade(g); }); banc.abandonner(); };
    for (let round = 0; round < 4 && !accoles(); round++) {
      if (round) roundSuivant(PILOTE_ADVERSE);
      for (const { pilote } of camps) if (!accoles()) jouer(pilote);
    }
    expect([accoles(), camps.map(({ coque }) => !!g().battle!.survolees?.[coque]?.length || !!g().battle!.enMarche?.includes(coque))]).toEqual([true, [true, true]]);
    for (const [i, { guerrier }] of camps.entries()) {
      const { pilote, coque } = camps[1 - i];
      const avant = elanDe(lu(pilote));
      aLui(guerrier);
      imposerLesD100(47, 21);
      doAttack(banc.getState, banc.setState, PASSE, lu(guerrier), lu(coque));
      vi.restoreAllMocks();
      lesDesA(5, 42, () => { draineCascade(g); });
      expect(elanDe(lu(pilote)), `${pilote} s’oppose et l’emporte`).toBe(avant + 1);
    }
    roundSuivant(PILOTE_ADVERSE);
    const debut = g().battle!.log.length;
    for (const { pilote, guerrier } of camps) for (const id of [pilote, guerrier]) jouer(id);
    const suite = g().battle!.log.slice(debut);
    const bordDe = (id: string | undefined) => camps.findIndex(({ pilote, guerrier, coque }) => id === pilote || id === guerrier || id === coque);
    const frappes = suite.flatMap(({ entree, actorId, targetId }) => (entree.sorte === 'coup' ? [[actorId, bordDe(targetId)]] : []));
    expect(frappes, 'l’appareil adverse ou son équipage, d’un bord à l’autre').toEqual(camps.flatMap(({ pilote, guerrier }, i) => [[pilote, 1 - i], [guerrier, 1 - i]]));
    expect(suite.filter(({ entree }) => entree.sorte === 'geste'), 'accolés, les pilotes ne manœuvrent plus').toEqual([]);
  });

  it('la coque seule à portée, l’IA la frappe', () => {
    lancer({ xAmie: 23 });
    lu(AMIE).crewIds = [];
    for (const id of [PILOTE_AMI, GUERRIER_AMI]) { delete lu(id).station; delete lu(id).altitude; lu(id).pos = { x: 50, y: 18 }; }
    const pv = lu(AMIE).wounds.current;
    tourDeLIA(GUERRIER_ADVERSE, 12);
    lesDesA(5, 12, () => { draineCascade(g); });
    expect(g().battle!.acted).toBe(true);
    expect(lu(AMIE).wounds.current).toBeLessThan(pv);
  });
});
