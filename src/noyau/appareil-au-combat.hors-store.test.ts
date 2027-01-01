/**
 * L'appareil de la voie aérienne en bataille : décoller, se poser, manœuvrer, rester au sol, encaisser au contact, tenir la
 * portée. DPG 28 l.19, l.23 ; DPG 29 l.21, l.52-58 ; #7421
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { sourceDeLaGraine } from './rollSeam';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import type { Combatant } from '../engine/types';
import { M, maison, villeDe } from '../scenes/fixtures/villeDEssai.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { offresDeLActif } from './verbesDeLaBarre';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { humanizeRefus } from './codex/refus';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { runEnemyAI } from './combat/tourDeLIA';
import { combatOrder } from './combatSetup';
import { fenetreDeManoeuvre } from './combat/manoeuvreDuNavire';
import { deriveManeuverFromCrew, manoeuvrerParLeBarreur, shipManeuverParams } from './shipManeuver';
import { premiereVoie } from '../engine/coque';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { codexLookupById } from './codex/registry';
import { jetsEnVue } from './jetsEnVue';
import { scenario as abattreLeDirigeable } from '../scenes/test-scenarios/28-abattre-le-dirigeable';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { arena } from './mapSpec';
import { avecRencontres, type AuthoredEnemy } from './monde/encounterAuthoring';
import { distanceDeCombat } from './monde/lineOfSight';
import { translaterFormation } from './monde/shipPostes';
import { spawnEnemy } from './monde/spawn';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { decalage } from './translationDeLaScene';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { manoeuvreEnCours, totalDEquipage } from './equipageEnCombat.testkit';
import { COND } from '../engine/etatsNommes';

const COQUE = 'enemy-e-0', PILOTE = 'enemy-e-1', SERVANT = 'enemy-e-2', VOISIN = 'enemy-e-3';
const PILOTAGE = 60;
const DECOLLAGE = PILOTAGE + 20;

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const heros = () => g().battle!.combatants.find((c) => c.id === g().party[0].id)!;
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const altitudes = () => [COQUE, PILOTE, SERVANT].map((id) => lu(id).altitude);
const offresDe = (ids: readonly string[]) => {
  const s = g();
  const active = s.battle!.combatants.find((c) => c.id === s.battle!.order[s.battle!.turn])!;
  return offresDeLActif({ scene: s.scene, active, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).filter((o) => o.gate.ok).map((o) => o.actionId).filter((id) => ids.includes(id));
};
const offertes = () => offresDe(['decollage', 'atterrissage']);
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** Le soldat du groupe face à `vehicule` authoré à `altitude`, un pilote et un arbalétrier à bord, un voisin au sol. */
function lancer({ vehicule = 'dirigeable-moyen', altitude, camp = 'ennemis', x = 20 }: { vehicule?: string; altitude?: number; camp?: AuthoredEnemy['camp']; x?: number } = {}): void {
  const marin = (skills: object[], pos: { x: number; y: number }, plus: object = {}) => ({
    statblock: { type: 'statblock', label: 'Aérostier', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 40 }, skills, traits: [{ id: 'a-distance', arg: 'arbalete', value: 8, range: 60 }] },
    pos, camp, ...plus,
  });
  const scene = avecRencontres(arena({ id: 'champ', label: 'Champ', w: 60, h: 20, heroStart: { x: 40, y: 8 } }), [{
    id: 'e', enemies: [
      { vehicule: { id: vehicule }, label: 'Appareil', pos: { x, y: 8 }, facing: 'E', camp, equipage: personnagesDeScene(PILOTE, SERVANT), ...(altitude ? { altitude } : {}) },
      marin([{ id: 'voile', spec: 'aeronef', value: PILOTAGE }, { id: 'savoir', spec: 'ingenierie', value: 40 }], { x, y: 8 }, { station: { id: 'pont' } }),
      marin([], { x, y: 8 }, { station: { id: 'pont' } }),
      marin([], { x: 34, y: 14 }),
      marin([], { x: 58, y: 18 }, { camp: 'ennemis' }),
    ] as never,
  }]);
  banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
  recomputeLoadout(g().party[0]);
  g().lancerLaScene(scene);
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
}
/** Joue `geste`, chaque d100 à `d100`. */
const jouer = (d100: number, geste: () => void): void => lesDesA(1, d100, () => { geste(); draineCascade(banc.getState); });

describe('décoller et se poser', () => {
  it('le pilote décolle à l’altitude de croisière, au Test réussi, de son Mouvement', () => {
    lancer({ camp: 'groupe' });
    aLui(PILOTE);
    expect(offertes()).toEqual(['decollage']);
    jouer(DECOLLAGE - 10, () => g().decoller());
    expect(altitudes()).toEqual([100, 100, 100]);
    expect(g().battle).toMatchObject({ acted: false });
    expect(g().battle!.movementUsed).toBeGreaterThan(0);
    jouer(1, () => g().sePoser());
    expect(altitudes(), 'le Mouvement est pris').toEqual([100, 100, 100]);
  });

  it('raté, il reste au sol, le Mouvement pris', () => {
    lancer({ camp: 'groupe' });
    aLui(PILOTE);
    jouer(DECOLLAGE + 1, () => g().decoller());
    expect(altitudes()).toEqual([undefined, undefined, undefined]);
    expect(g().battle!.movementUsed).toBeGreaterThan(0);
  });

  it('se pose au Test réussi, reste en vol au Test raté', () => {
    lancer({ camp: 'groupe', altitude: 60 });
    expect(altitudes(), 'posé en vol par son auteur').toEqual([60, 60, 60]);
    aLui(PILOTE);
    expect(offertes()).toEqual(['atterrissage']);
    jouer(DECOLLAGE + 1, () => g().sePoser());
    expect(altitudes()).toEqual([60, 60, 60]);
    aLui(PILOTE);
    jouer(DECOLLAGE - 10, () => g().sePoser());
    expect(altitudes()).toEqual([undefined, undefined, undefined]);
  });

  it('une case tenue au sol refuse l’atterrissage, rien n’est dépensé', () => {
    lancer({ camp: 'groupe', altitude: 60 });
    lu(VOISIN).pos = { ...lu(COQUE).pos! };
    aLui(PILOTE);
    jouer(1, () => g().sePoser());
    expect(g().refus?.raison).toEqual({ motif: 'pose', pose: 'occupee', navire: 'Appareil' });
    expect([altitudes(), g().battle!.movementUsed]).toEqual([[60, 60, 60], 0]);
  });

  it('ni qui ne sait pas piloter, ni l’équipage d’un navire', () => {
    lancer({ camp: 'groupe' });
    aLui(SERVANT);
    expect(offertes()).toEqual([]);
    lancer({ camp: 'groupe', vehicule: 'cogue' });
    aLui(PILOTE);
    expect(offertes()).toEqual([]);
  });

  it('au sol, il ne manœuvre ni n’avance, et le dit ; en vol, il manœuvre', () => {
    lancer({ camp: 'groupe' });
    aLui(PILOTE);
    g().manoeuvrerLeNavire(PILOTE);
    const raison = { motif: 'auSol', qui: 'Appareil' } as const;
    expect([g().refus?.raison, manoeuvreEnCours(g())]).toEqual([raison, undefined]);
    expect(humanizeRefus(raison as never, g().catalogue)).toContain('au sol');
    expect([g().avancerLeNavire(COQUE, 3), lu(COQUE).pos!.x]).toEqual([0, 20]);
    aLui(PILOTE);
    jouer(1, () => g().decoller());
    aLui(PILOTE);
    g().manoeuvrerLeNavire(PILOTE);
    expect(manoeuvreEnCours(g())?.meta?.hullId).toBe(COQUE);
    expect(g().avancerLeNavire(COQUE, 3)).toBe(3);
    expect([COQUE, PILOTE].map((id) => lu(id).pos!.x)).toEqual([23, 23]);
  });
});

describe('prendre et perdre de l’altitude (DPG 28 l.19 ; EER 014 l.45, l.109)', () => {
  const GESTES = ['prendre-de-l-altitude', 'perdre-de-l-altitude'];
  const M_EN_PIEDS = 18;
  const aBord = (altitude: number, critiques = 0) => {
    lancer({ camp: 'groupe', altitude });
    lu(COQUE).critEntriesSuffered = Array.from({ length: critiques }, () => 'ballon-aerien');
    aLui(PILOTE);
  };
  const apres = (altitude: number, geste: 'prendreDeLAltitude' | 'perdreDeLAltitude', critiques = 0) => {
    aBord(altitude, critiques);
    const des = vi.spyOn(battleRng(), 'int');
    g()[geste]();
    expect(des, 'aucun Test').not.toHaveBeenCalled();
    des.mockRestore();
    return lu(COQUE).altitude;
  };

  it('le pilote monte et descend de tout son Mouvement, sans Test, avec son équipage ; il garde son Action', () => {
    aBord(100);
    expect(offresDe(GESTES)).toEqual(GESTES);
    expect(apres(100, 'perdreDeLAltitude')).toBe(100 - M_EN_PIEDS);
    expect(apres(85, 'prendreDeLAltitude')).toBe(85 + M_EN_PIEDS);
    expect(altitudes()).toEqual([103, 103, 103]);
    expect(g().battle).toMatchObject({ acted: false });
    expect(g().battle!.movementUsed).toBeGreaterThan(0);
    expect(offresDe(GESTES), 'le Mouvement est pris').toEqual([]);
    g().prendreDeLAltitude();
    expect([g().refus?.raison, lu(COQUE).altitude]).toEqual([{ motif: 'movementStarted' }, 103]);
  });

  it('le plafond en vigueur borne la montée, l’altitude où l’on s’écrase borne la descente', () => {
    expect(apres(1990, 'prendreDeLAltitude')).toBe(2000);
    expect(apres(1490, 'prendreDeLAltitude', 1)).toBe(1500);
    expect(apres(80, 'perdreDeLAltitude')).toBe(66);
  });

  it('au bout de sa course, le geste n’est pas offert, et son refus se dit', () => {
    for (const [altitude, critiques, geste, offerts, motif] of [
      [2000, 0, 'prendreDeLAltitude', ['perdre-de-l-altitude'], 'altitudeAuPlusHaut'],
      [500, 3, 'prendreDeLAltitude', ['perdre-de-l-altitude'], 'altitudeAuPlusHaut'],
      [66, 0, 'perdreDeLAltitude', ['prendre-de-l-altitude'], 'altitudeAuPlusBas'],
    ] as const) {
      aBord(altitude, critiques);
      expect(offresDe(GESTES)).toEqual(offerts);
      g()[geste]();
      expect([g().refus?.raison, lu(COQUE).altitude, g().battle!.movementUsed]).toEqual([{ motif, qui: 'Appareil' }, altitude, 0]);
      expect(humanizeRefus(g().refus!.raison, g().catalogue)).toMatch(/^Appareil ne peut pas (monter|descendre) plus (haut|bas)/);
    }
  });

  it('ni au sol, ni à qui ne pilote pas', () => {
    lancer({ camp: 'groupe' });
    aLui(PILOTE);
    expect(offresDe(GESTES)).toEqual([]);
    lancer({ camp: 'groupe', altitude: 100 });
    aLui(SERVANT);
    expect(offresDe(GESTES)).toEqual([]);
  });
});

/** Le chasseur du groupe, arc en main, sait piloter ; `vehicule` vide l'attend au sol à côté de lui. */
function pilote(vehicule = 'gyrocoptere'): string {
  const chasseur = abattreLeDirigeable.construire(idsDeTest, catalogueDuBanc()).party[2];
  chasseur.skills.push({ id: 'voile', spec: 'aeronef', characteristic: 'agilite', advances: 20 }, { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 20 }, { id: 'savoir', spec: 'ingenierie', characteristic: 'intelligence', advances: 10 });
  const champ = arena({ id: 'champ', label: 'Champ', w: 60, h: 20, heroStart: { x: 20, y: 8 } });
  banc.setState({ party: [chasseur, ...groupeDeScenario(idsDeTest, 'soldat')] });
  g().lancerLaScene(avecRencontres(champ, [{ id: 'e', enemies: [
    { vehicule: { id: vehicule }, label: 'Appareil', pos: { x: 22, y: 8 }, facing: 'E', camp: 'groupe' },
    { creature: { id: 'soldat' }, pos: { x: 45, y: 8 }, camp: 'ennemis' },
  ] as never }]));
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
  lu(chasseur.id).pos = { x: 21, y: 8 };
  aLui(chasseur.id);
  g().prendreLaStation(COQUE, 'pont');
  return chasseur.id;
}
/** Le même, son appareil en l'air, au tour neuf de son pilote. */
function enVol(): string {
  const id = pilote();
  aLui(id);
  jouer(1, () => g().decoller());
  aLui(id);
  return id;
}
const abscisse = () => lu(COQUE).pos!.x;
/** Le Round suivant : ce que chaque coque a fait pendant le Round s'efface. */
const roundSuivant = (id: string) => { banc.setState({ battle: { ...g().battle!, crewActed: {} } }); aLui(id); };
const reglerLaDistance = (metres: number): void => g().jetRegler('cascade', 'distance', metres, manoeuvreEnCours(g())!.id);
/** Le Test que la manœuvre en cours demande, son d100 à `jet` ; sans Test, rien. */
const lancerLaManoeuvre = (jet: number): void => {
  const etape = manoeuvreEnCours(g())!;
  if (etape.difficulty) lesDesA(1, jet, () => g().jetLancer('cascade', etape.id));
};
/** La manœuvre de `id`, avancée de `metres`, son d100 à `jet`. */
const manoeuvrer = (id: string, metres?: number, jet = 11): void => {
  g().manoeuvrerLeNavire(id);
  if (metres !== undefined) reglerLaDistance(metres);
  lancerLaManoeuvre(jet);
  g().jetValider('cascade');
};

describe('mener un appareil au combat', () => {
  it('le pilote manœuvre de son Mouvement, puis tire au même tour ; la seconde manœuvre du Round est refusée. DPG 29 l.52', () => {
    const id = enVol();
    manoeuvrer(id);
    expect(abscisse(), 'M 20 : vingt mètres, dix cases').toBe(32);
    expect(g().battle).toMatchObject({ acted: false, movementUsed: expect.any(Number) });
    expect(g().battle!.movementUsed).toBeGreaterThan(0);
    expect(g().battle!.crewActed, 'le pilote garde son Action : seule la coque est inscrite').toEqual({ [COQUE]: [COQUE] });
    cliquerSurLeCombattant(banc.getState, PILOTE, { confirm: true });
    expect(attaqueEnCours(g())).toMatchObject({ attackerId: id, targetId: PILOTE });
    lesDesA(1, 99, () => { lancerLAttaque(g()); g().jetValider('cascade'); draineCascade(banc.getState); });
    expect([attaqueEnCours(g()), g().battle!.acted]).toEqual([null, true]);
    aLui(id);
    g().manoeuvrerLeNavire(id);
    expect([g().refus?.raison, manoeuvreEnCours(g())]).toEqual([{ motif: 'appareilDejaManoeuvre', qui: 'Appareil' }, undefined]);
    expect(humanizeRefus(g().refus!.raison, g().catalogue)).toContain('déjà manœuvré ce Round');
  });

  it('elle prend le Mouvement : entamé, il la refuse', () => {
    const id = enVol();
    banc.setState({ battle: { ...g().battle!, movementUsed: 1 } });
    g().manoeuvrerLeNavire(id);
    expect([g().refus?.raison, manoeuvreEnCours(g())]).toEqual([{ motif: 'movementStarted' }, undefined]);
  });

  it.each([[0, 22], [8, 26], [20, 32]])('il choisit d’avancer de %i mètres, sans dépasser. DPG 28 l.19 ; DPG 29 l.54', (metres, x) => {
    const id = enVol();
    manoeuvrer(id, metres);
    expect(abscisse()).toBe(x);
  });

  /** Les jets que la fenêtre offre, et ce qu'elle dit de la manœuvre. */
  const enFenetre = () => {
    const zones = zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 9, offres: 9, cibles: 9, gestes: 9, entites: 9 }), fenetreADessiner(g()), null, null, []);
    return [jetsEnVue(g()).flatMap((j) => j.lignes).length, Object.values(zones).flat().flatMap((e) => (e.type === 'ligne' && e.id.startsWith('manoeuvre/') ? [[e.id, e.texte]] : []))];
  };
  const testsDits = () => g().battle!.log.filter(({ entree }) => entree.sorte === 'testDEquipage').length;

  it('jusqu’à son Mouvement, aucun jet et toute la distance ; au-delà, le Test de la pointe. DPG 28 l.19-21 ; DPG 21 l.31', () => {
    const id = enVol();
    g().manoeuvrerLeNavire(id);
    expect(enFenetre()).toEqual([0, [['manoeuvre/sansTest', 'Sans Test : l’appareil vire et avance de 20 mètres.']]]);
    const des = vi.spyOn(battleRng(), 'int');
    g().jetValider('cascade');
    expect(des).not.toHaveBeenCalled();
    des.mockRestore();
    expect([abscisse(), testsDits(), manoeuvreEnCours(g())]).toEqual([32, 0, undefined]);
    roundSuivant(id);
    g().manoeuvrerLeNavire(id);
    reglerLaDistance(22);
    expect(enFenetre()).toEqual([1, [['manoeuvre/pointe', expect.stringContaining('Pointe de vitesse')]]]);
    lancerLaManoeuvre(11);
    g().jetValider('cascade');
    expect([abscisse(), testsDits()]).toEqual([43, 1]);
  });

  it('le Test que la pointe demande naît et s’en va avec la distance. DPG 28 l.19 ; DPG 29 l.58', () => {
    const id = enVol();
    const etats = (): unknown[] => [2, 22, 20].map((metres) => { reglerLaDistance(metres); const e = manoeuvreEnCours(g())!; return [e.meta?.distance, e.difficulty ?? null]; });
    g().manoeuvrerLeNavire(id);
    expect(etats()).toEqual([[2, null], [22, 'intermediaire'], [20, null]]);
    g().jetAnnuler('cascade');
    expect([abscisse(), g().battle!.movementUsed, g().battle!.crewActed ?? {}]).toEqual([22, 0, {}]);
  });

  it('hors de ses bornes, la distance ne se règle pas', () => {
    const id = enVol();
    g().manoeuvrerLeNavire(id);
    for (const horsBornes of [-2, 102, 3.5]) reglerLaDistance(horsBornes);
    expect(fenetreDeManoeuvre(g())?.distance?.courante).toBe(20);
  });

  it('la fenêtre offre la distance, entre ses bornes, à côté du virage ; aucune à la barre d’un bateau', () => {
    const reglages = () => fenetreADessiner(g())!.gestes.filter((e) => e.ouvert && ['jetRegler@cascade#virage', 'jetRegler@cascade#distance'].includes(e.cle)).map((e) => { const valeur = e.arguments.find((a) => a.saisie !== 'fixe')!; return [e.cle, valeur.valeur, valeur.bornes]; });
    g().manoeuvrerLeNavire(enVol());
    expect(reglages()).toEqual([
      ['jetRegler@cascade#virage', 0, null],
      ['jetRegler@cascade#distance', 20, { min: 0, max: 100, pas: 2 }],
    ]);
    g().manoeuvrerLeNavire(pilote('cogue'));
    expect(reglages()).toEqual([['jetRegler@cascade#virage', 0, null]]);
  });

  it('un bateau garde sa règle : la manœuvre prend l’Action, laisse le Mouvement, avance de deux mètres par point. MDG 61 l.13', () => {
    const id = pilote('cogue');
    aLui(id);
    const x = abscisse();
    g().manoeuvrerLeNavire(id);
    lesDesA(1, 99, () => g().jetLancer('cascadeEnBande', id));
    const { movement } = deriveManeuverFromCrew(lu(COQUE), totalDEquipage(manoeuvreEnCours(g())!), 'maritime', g().catalogue);
    g().jetValider('cascade');
    expect(movement).toBeGreaterThan(0);
    expect(abscisse() - x, 'deux mètres la case').toBe(movement);
    expect([g().battle!.acted, g().battle!.movementUsed, g().battle!.order.includes(COQUE)]).toEqual([true, 0, true]);
  });

  it('l’offre va au pilote en vol, ni au passager, ni à l’équipage d’un bateau, qui garde la sienne', () => {
    const offre = () => offresDe(['manoeuvre-du-navire', 'manoeuvre-de-l-appareil']);
    lancer({ camp: 'groupe', altitude: 60 });
    aLui(PILOTE);
    expect(offre()).toEqual(['manoeuvre-de-l-appareil']);
    aLui(SERVANT);
    expect(offre()).toEqual([]);
    g().manoeuvrerLeNavire(SERVANT);
    expect(manoeuvreEnCours(g())).toBeUndefined();
    lancer({ camp: 'groupe', vehicule: 'cogue' });
    expect(g().battle!.order).toContain(COQUE);
    aLui(PILOTE);
    expect(offre()).toEqual(['manoeuvre-du-navire']);
  });

  it('sa coque n’a pas de tour tant qu’un pilote est à bord : elle en sort quand il monte, y rentre quand il descend ou tombe', () => {
    const id = pilote();
    const tours = () => [g().battle!.order.includes(COQUE), g().battle!.baseOrder!.includes(COQUE)];
    expect(tours()).toEqual([false, false]);
    aLui(id);
    g().mettrePiedATerre();
    expect(tours()).toEqual([true, true]);
    expect(g().battle!.order[g().battle!.turn], 'le tour reste au pilote').toBe(id);
    aLui(id);
    g().prendreLaStation(COQUE, 'pont');
    expect(tours()).toEqual([false, false]);
    lancer({ altitude: 60 });
    expect(tours(), 'dès l’ouverture').toEqual([false, false]);
    poserLEtat(lu(PILOTE), COND.inconscient, 1, g().catalogue, { auteur: null });
    checkBattleOver(banc.getState, banc.setState);
    expect(tours()).toEqual([true, true]);
    const x = abscisse();
    aLui(COQUE);
    jouer(1, () => runEnemyAI(banc.getState, banc.setState, COQUE));
    expect(abscisse(), 'sans pilote, elle ne joue rien').toBe(x);
  });

  it('en mer, où l’équipage n’a pas de tour, la coque garde le sien', () => {
    lancer({ altitude: 60 });
    const { combatants } = g().battle!;
    expect(combatOrder(combatants, true, g().catalogue)).toContain(COQUE);
    expect(combatOrder(combatants, false, g().catalogue)).not.toContain(COQUE);
  });

  it('les pièces d’un seul bord déséquilibrent un bateau, non un appareil. MDG 57 l.67-68 ; DPG 29 l.34-40', () => {
    const mouvement = (vehicule: string) => {
      const coque = spawnEnemy({ vehicule }, 'coque', { x: 5, y: 5 }, sourceDeLaGraine);
      const lire = () => { const p = shipManeuverParams(coque, premiereVoie(vehicule), g().catalogue); return [p.baseM, p.manoeuvre, p.extraDR]; };
      const nu = lire();
      coque.postes = [{ side: 'tribord', item: { uid: 'piece', enc: 200 } }] as never;
      return [nu, lire()];
    };
    const [vide, arme] = mouvement('dirigeable-petit');
    expect(arme).toEqual(vide);
    const [lege, charge] = mouvement('cogue');
    expect(charge).not.toEqual(lege);
  });
});

describe('en vol, l’appareil ne rencontre que ce qui est à son altitude', () => {
  /** La coque à x = 20, taille 3, cap E ; une cogue du large à x = 26, à `altitude` pieds. */
  const face = (altitude?: number) => {
    lancer({ camp: 'groupe', altitude: 60 });
    g().battle!.combatants.push({ ...spawnEnemy({ vehicule: 'cogue' }, 'autre', { x: 26, y: 8 }, sourceDeLaGraine), ...(altitude ? { altitude } : {}) });
    lu(VOISIN).pos = { x: 24, y: 8 };
  };
  /** La ville d'essai, au déplacement libre, une maison sur la route de la coque. */
  const enVille = () => banc.setState({ scene: { ...villeDe([maison('m', [24 * M, 4 * M, 29 * M, 13 * M])]), deplacement: 'libre' } });
  const avancer = (n: number) => [g().avancerLeNavire(COQUE, n), lu(COQUE).pos!.x];

  it('il survole coque, corps et vide du sol ; à la même altitude, il percute', () => {
    face();
    const pv = lu('autre').wounds.current;
    expect(avancer(6)).toEqual([6, 26]);
    expect([lu(PILOTE).pos!.x, lu('autre').wounds.current]).toEqual([26, pv]);
    face();
    const scene = g().scene!;
    banc.setState({ scene: { ...scene, layers: scene.layers.map((l) => ({ ...l, tiles: l.tiles.map(() => 'vide') })) } });
    expect(avancer(3), 'aucune case au sol').toEqual([3, 23]);
    face(60);
    expect(avancer(6), 'bord à bord').toEqual([3, 23]);
    draineCascade(g, 20, undefined, () => 'laisser');
    expect(lu('autre').wounds.current).toBeLessThan(pv);
  });

  it('au déplacement libre, il survole les corps et le bâti, s’arrête à qui vole avec lui', () => {
    face();
    enVille();
    expect(avancer(4)).toEqual([4, 24]);
    face();
    enVille();
    lu(VOISIN).pos = { x: 2, y: 2 };
    for (const c of [COQUE, PILOTE, SERVANT]) delete lu(c).altitude;
    expect(translaterFormation(g().battle!.combatants, g().scene, [COQUE, PILOTE, SERVANT], decalage(4, 0)), 'au sol, la maison l’arrête').toBeNull();
    face();
    enVille();
    lu(VOISIN).altitude = 60;
    expect(avancer(4)[0]).toBeLessThan(4);
  });
});

describe('les distances d’une grande coque se prennent de bord à bord', () => {
  it('chacun se tourne vers la coque dont le bord est le plus proche, non vers le corps dont l’ancre l’est', () => {
    lancer({ camp: 'groupe' });
    const soi = heros();
    const loin = { ...spawnEnemy({ ref: 'humain' }, 'loin', { x: 30, y: 13 }, sourceDeLaGraine) };
    const coque = spawnEnemy({ vehicule: 'dirigeable-grand' }, 'coque', { x: 23, y: 8 }, sourceDeLaGraine);
    soi.pos = { x: 29, y: 8 };
    banc.setState({ battle: { ...g().battle!, combatants: [soi, loin, coque] } });
    g().orienterLesCombattants();
    expect(g().facing[soi.id]).toBe('O');
  });

  it('l’embuscade en mer arrête l’assaillant à 75 m du bord de sa cible (MDG 57 l.40)', () => {
    const coque = (x: number, camp: AuthoredEnemy['camp']) => ({ vehicule: { id: 'dirigeable-grand' }, label: 'Coque', pos: { x, y: 8 }, facing: 'N', camp });
    const scene = avecRencontres(arena({ id: 'mer', label: 'Mer', w: 60, h: 20, heroStart: { x: 50, y: 18 } }), [{ id: 'e', surprise: 'groupe', enemies: [coque(40, 'ennemis'), coque(5, 'groupe')] as never }]);
    scene.metresPerTile = 10;
    banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
    recomputeLoadout(g().party[0]);
    g().lancerLaScene(scene);
    g().lancerLeCombat('e');
    draineCascade(banc.getState);
    expect(distanceDeCombat(g().scene, lu(COQUE), lu(PILOTE), g().catalogue)).toBe(8);
  });

  it('l’embuscade en mer emmène l’équipage de l’assaillant avec sa coque', () => {
    const coque = (x: number, camp: AuthoredEnemy['camp'], plus: object = {}) => ({ vehicule: { id: 'cogue' }, label: 'Coque', pos: { x, y: 8 }, facing: 'N', camp, ...plus });
    const marin = { statblock: { type: 'statblock', label: 'Marin', char: { initiative: 30 } }, pos: { x: 41, y: 9 }, camp: 'ennemis' };
    const scene = avecRencontres(arena({ id: 'mer', label: 'Mer', w: 60, h: 20, heroStart: { x: 50, y: 18 } }), [{ id: 'e', surprise: 'groupe', enemies: [coque(40, 'ennemis', { equipage: personnagesDeScene(PILOTE) }), marin, coque(5, 'groupe')] as never }]);
    scene.metresPerTile = 10;
    banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
    recomputeLoadout(g().party[0]);
    g().lancerLaScene(scene);
    g().lancerLeCombat('e');
    draineCascade(banc.getState);
    expect([COQUE, PILOTE].map((id) => lu(id).pos)).toEqual([{ x: 15, y: 8 }, { x: 16, y: 9 }].map((p) => expect.objectContaining(p)));
  });
});

describe('la mêlée contre un appareil', () => {
  /** Le coup de `qui` sur la coque, son d100 à `jet`. */
  const frapper = (qui: string, jet: number) => {
    aLui(qui);
    cliquerSurLeCombattant(banc.getState, COQUE, { confirm: true });
    if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', COQUE);
    lancerLAttaque(g());
    g().jetImposerLeResultat('cascade', jet, idDeLAttaque(g()));
    return attaqueEnCours(g())!.result!;
  };
  const auPied = (vehicule: string, altitude?: number) => { lancer({ vehicule, altitude }); heros().pos = { ...lu(COQUE).pos!, x: lu(COQUE).pos!.x - 1 }; };
  const immobile = expect.objectContaining({ label: 'Défenseur immobile (−10 DR)', dr: 10 });

  it.each(['dirigeable-moyen', 'gyrocoptere'])('%s posé compte −10 DR sans jeter, dit au détail ; l’attaque ratée de peu porte', (vehicule) => {
    auPied(vehicule);
    const reussi = frapper(heros().id, 11)!;
    expect(reussi.attackerDetail!.modsDR).toContainEqual(immobile);
    expect([reussi.hit, reussi.defenderRoll]).toEqual([true, undefined]);
    expect(reussi.netSL).toBeGreaterThanOrEqual(10);
    auPied(vehicule);
    expect(frapper(heros().id, 94)).toMatchObject({ hit: true, attackerDetail: { success: false } });
  });

  it.each(['charrette', 'cogue'])('%s garde sa règle : aucune ligne, l’attaque ratée touche d’office, à 0 DR (EDOC 047 l.5 ; MDG 68 l.47)', (vehicule) => {
    auPied(vehicule);
    expect(frapper(heros().id, 11)!.attackerDetail!.modsDR ?? []).not.toContainEqual(immobile);
    auPied(vehicule);
    expect(frapper(heros().id, 94)).toMatchObject({ hit: true, netSL: 0, attackerDetail: { success: false } });
  });

  it('un ennemi monté à bord frappe la coque en vol ; un occupant du même camp non', () => {
    lancer({ altitude: 60, camp: 'groupe' });
    const intrus = lu(PILOTE);
    aLui(PILOTE);
    cliquerSurLeCombattant(banc.getState, COQUE, { confirm: true });
    expect([attaqueEnCours(g()), g().pendingMountTarget]).toEqual([null, null]);
    lancer({ altitude: 60 });
    const soldat = heros();
    Object.assign(soldat, { pos: { ...lu(COQUE).pos! }, station: intrus.station });
    lu(COQUE).crewIds = [...lu(COQUE).crewIds!, soldat.id];
    soldat.altitude = 60;
    expect(frapper(soldat.id, 11)).toMatchObject({ hit: true, attackerDetail: { modsDR: expect.arrayContaining([immobile]) } });
  });
});

describe('le tour d’un appareil ennemi', () => {
  const tour = (d100 = 1): void => { aLui(PILOTE); jouer(d100, () => runEnemyAI(banc.getState, banc.setState, PILOTE)); };
  const etat = () => ({ x: lu(COQUE).pos!.x, altitude: lu(COQUE).altitude });

  it('le groupe à portée des arbalètes de son bord : il tient sa place, en vol, et l’arbalétrier tire', () => {
    lancer({ altitude: 100, x: 24 });
    tour();
    expect(etat()).toEqual({ x: 24, altitude: 100 });
    aLui(SERVANT);
    runEnemyAI(banc.getState, banc.setState, SERVANT);
    expect(g().battle!.tourEnCours?.suite?.geste, 'le tir déclaré').toMatchObject({ kind: 'frappe', cibleId: heros().id });
  });

  it('qu’une perte écraserait, il remonte de son Mouvement s’il n’a pas de manœuvre à faire, et son plafond le borne', () => {
    const remonte = (altitude: number, critiques = 0) => {
      lancer({ altitude, x: 24 });
      lu(COQUE).critEntriesSuffered = Array.from({ length: critiques }, () => 'ballon-aerien');
      tour();
      expect(etat().x).toBe(24);
      return etat().altitude;
    };
    expect([60, 85, 86].map((altitude) => remonte(altitude))).toEqual([78, 103, 86]);
    expect(remonte(60, 4), 'aucun plafond').toBe(60);
    lancer({ altitude: 60, x: 2 });
    tour();
    expect(etat().altitude, 'le Mouvement est pris par l’approche').toBe(60);
  });

  it('accolé à un appareil adverse, il garde son altitude', () => {
    const bord = (altitude: number) => {
      lancer({ altitude: 60, x: 24 });
      g().battle!.combatants.push({ ...spawnEnemy({ vehicule: 'dirigeable-moyen' }, 'autre', { x: 27, y: 8 }, sourceDeLaGraine), camp: 'groupe', altitude });
      tour();
      return etat().altitude;
    };
    expect([bord(60), bord(90)]).toEqual([60, 78]);
  });

  it('il juge sa portée de bord à bord : à soixante mètres d’une grande coque, il tient sa place', () => {
    const face = (x: number) => {
      lancer({ vehicule: 'dirigeable-grand', altitude: 60, x: 2 });
      heros().pos = { x: 58, y: 2 };
      g().battle!.combatants.push({ ...spawnEnemy({ vehicule: 'dirigeable-grand' }, 'autre', { x, y: 8 }, sourceDeLaGraine), camp: 'groupe', altitude: 60 });
      tour();
      return etat().x;
    };
    expect(face(35)).toBe(2);
    expect(face(37)).toBeGreaterThan(2);
  });

  it('hors de portée, il approche du groupe au sol, une fois par Round', () => {
    lancer({ altitude: 60, x: 2 });
    tour();
    const apres = etat();
    expect(apres.x).toBeGreaterThan(2);
    expect(apres.altitude).toBe(60);
    tour();
    expect(etat()).toEqual(apres);
  });

  it('le pilote ennemi se rapproche jusqu’à la portée de l’équipage, sans la dépasser, puis il tire au même tour', () => {
    lancer({ vehicule: 'gyrocoptere', altitude: 60, x: 2 });
    heros().pos = { x: 36, y: 8 };
    const soi = lu(PILOTE), portee = 60;
    tour();
    expect(etat().x).toBe(6);
    expect(distanceDeCombat(g().scene, soi, heros(), g().catalogue) * 2).toBeLessThanOrEqual(portee);
    expect(g().battle!.tourEnCours?.suite?.geste).toMatchObject({ kind: 'frappe', cibleId: heros().id });
    expect(g().battle).toMatchObject({ acted: false });
    expect(g().battle!.movementUsed).toBeGreaterThan(0);
  });

  it('au sol et valide, il décolle ; sans plafond, il reste', () => {
    lancer({ x: 24 });
    tour();
    expect(etat()).toEqual({ x: 24, altitude: 100 });
    lancer({ x: 24 });
    lu(COQUE).critEntriesSuffered = Array.from({ length: 20 }, () => 'ballon-aerien');
    tour();
    expect(etat()).toEqual({ x: 24, altitude: undefined });
  });
});

describe('la pointe de vitesse. DPG 29 l.58', () => {
  const LONG = 100, FORT = 60;
  /** Le pilote du groupe en vol à `altitude` pieds, sa valeur de Test à soixante, `casseCou` Niveaux du Talent. */
  const enPointe = (altitude = 200, casseCou = 0): string => {
    const id = enVol();
    for (const c of [COQUE, id]) lu(c).altitude = altitude;
    lu(COQUE).pos = { x: 5, y: 8 };
    lu(id).pos = { x: 5, y: 8 };
    const c = lu(id);
    c.skills = [{ id: 'voile', spec: 'aeronef', characteristic: 'agilite', advances: FORT - c.characteristics.agilite }];
    c.talents = casseCou ? [{ talentId: 'casse-cou', times: casseCou }] : [];
    return id;
  };
  /** La manœuvre de `metres`, le dé à `jet`, puis les pieds perdus à `pieds` s'ils se jettent ; rend les étapes jouées. */
  const pousser = (id: string, metres: number, jet: number, pieds = 12): string[] => {
    manoeuvrer(id, metres, jet);
    return draineCascade(banc.getState, 60, (e) => (e.kind === 'altitudePerdue' ? pieds : undefined));
  };
  /** Ce que l'écran dit de la pointe. */
  const annonce = (): string[] => {
    const zones = zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 9, offres: 9, cibles: 9, gestes: 9, entites: 9 }), fenetreADessiner(g()), null, null, []);
    return Object.values(zones).flat().flatMap((e) => (e.type === 'ligne' && e.id.endsWith('/pointe') ? [e.texte] : []));
  };

  it('réussie, l’appareil avance de la distance choisie', () => {
    const id = enPointe();
    expect(pousser(id, LONG, 11)).toEqual([]);
    expect([abscisse(), lu(id).pos!.x, lu(COQUE).altitude]).toEqual([55, 55, 200]);
    expect(g().battle!.crewActed).toEqual({ [COQUE]: [COQUE] });
  });

  it('ratée, il avance comme à une manœuvre ratée ; de quatre DR, il perd aussi de l’altitude', () => {
    expect(pousser(enPointe(), LONG, 71)).toEqual([]);
    expect([abscisse(), lu(COQUE).altitude]).toEqual([15, 200]);
    const id = enPointe();
    expect(pousser(id, LONG, 100)).toEqual(['altitudePerdue']);
    expect([abscisse(), lu(COQUE).altitude, lu(id).altitude]).toEqual([14, 188, 188]);
  });

  it('ratée de quatre DR trop bas, il s’écrase', () => {
    expect(pousser(enPointe(77), LONG, 100, 11)).toEqual(['altitudePerdue']);
    expect(lu(COQUE).altitude).toBe(66);
    pousser(enPointe(77), LONG, 100, 12);
    expect([lu(COQUE).altitude, isOutOfAction(lu(COQUE), g().catalogue)]).toEqual([undefined, true]);
  });

  /** La même poussée de `metres` au même dé, du pilote du groupe puis d'un pilote ennemi, l'appareil portant les Critiques
   *  `criticals` ; rend ce que chacune donne, puis ce que le journal dit du jet du groupe. */
  const desDeux = (jet: number, metres = LONG, criticals: string[] = []) => {
    const issue = () => ({ avance: 2 * (abscisse() - 5), altitude: lu(COQUE).altitude });
    const id = enPointe();
    lu(COQUE).critEntriesSuffered = criticals;
    pousser(id, metres, jet, 2);
    const joueur = issue();
    const dit = g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'testDEquipage' ? [[entree.dr, entree.reussi]] : []));
    const { skills, characteristics } = lu(id);
    lancer({ vehicule: 'gyrocoptere', altitude: 200, x: 5 });
    Object.assign(lu(PILOTE), { skills, characteristics });
    lu(COQUE).critEntriesSuffered = criticals;
    aLui(PILOTE);
    lesDesA(1, jet, () => { manoeuvrerParLeBarreur(banc.getState, banc.setState, COQUE, 0, metres); draineCascade(banc.getState); });
    return { joueur, ennemi: issue(), dit };
  };

  it.each([
    [60, 0, true, 100, 200], [71, -1, false, 20, 200], [91, -3, false, 18, 200], [100, -4, false, 18, 198],
  ])('au dé de %i pour soixante, le groupe et l’ennemi ont la même issue : DR %i', (jet, dr, reussi, avance, altitude) => {
    expect(desDeux(jet)).toEqual({ joueur: { avance, altitude }, ennemi: { avance, altitude }, dit: [[dr, reussi]] });
  });

  it.each([
    [51, 0, true, 70, 200], [81, -3, false, 14, 200], [91, -4, false, 14, 198],
  ])('un moteur touché retire un DR, une fois, au dé de %i : DR %i. EER 014 l.29', (jet, dr, reussi, avance, altitude) => {
    expect(desDeux(jet, 70, ['moteur-aerien'])).toEqual({ joueur: { avance, altitude }, ennemi: { avance, altitude }, dit: [[dr, reussi]] });
  });

  it('le pilote jette sa pointe, quel que soit le rôle qu’on lui a affecté', () => {
    const id = enPointe();
    lu(id).shipRole = 'mousse';
    expect(pousser(id, LONG, 11)).toEqual([]);
    expect([abscisse(), lu(COQUE).altitude]).toEqual([55, 200]);
  });

  it('le groupe et l’ennemi font une distance ordinaire entière, sans jet, quel que soit le dé', () => {
    expect(desDeux(100, 20)).toEqual({ joueur: { avance: 20, altitude: 200 }, ennemi: { avance: 20, altitude: 200 }, dit: [] });
  });

  it('elle s’arrête au bord de la carte', () => {
    const id = enPointe();
    for (const c of [COQUE, id]) lu(c).pos = { x: 40, y: 8 };
    pousser(id, LONG, 11);
    expect([abscisse(), lu(id).pos!.x]).toEqual([59, 59]);
  });

  it('la fenêtre la règle jusqu’à cinq fois le Mouvement, et l’annonce dès qu’elle le dépasse', () => {
    const id = enPointe();
    g().manoeuvrerLeNavire(id);
    expect(fenetreDeManoeuvre(g())!.distance).toMatchObject({ courante: 20, bornes: { min: 0, max: 100 } });
    expect(annonce()).toEqual([]);
    reglerLaDistance(22);
    expect(annonce()).toEqual(['Pointe de vitesse, Test Intermédiaire (+0). Réussi, l’appareil avance de 22 mètres. Raté, il avance de 20 mètres au plus. À −4 DR ou pire, il perd aussi 2d10 pieds d’altitude, et s’écrase s’il vole trop bas.']);
    reglerLaDistance(20);
    expect(annonce()).toEqual([]);
  });

  it('un dirigeable ne se règle pas au-delà de son Mouvement', () => {
    lancer({ camp: 'groupe', altitude: 60 });
    aLui(PILOTE);
    g().manoeuvrerLeNavire(PILOTE);
    reglerLaDistance(8);
    expect(fenetreDeManoeuvre(g())).toMatchObject({ pointe: null, distance: { courante: 6, bornes: { max: 6 } } });
  });

  it('Casse-cou donne son DR à la pointe, dit au détail du jet, et rien à une manœuvre ordinaire. DPG 21 l.159', () => {
    const jet = (metres: number, casseCou: number) => {
      const id = enPointe(200, casseCou);
      g().manoeuvrerLeNavire(id);
      reglerLaDistance(metres);
      lancerLaManoeuvre(11);
      const [ligne] = jetsEnVue(g()).flatMap((j) => j.lignes) as { jet: { dr: number }; modsDR?: { label: string; dr: number }[] }[];
      if (!ligne) return null;
      return [ligne.jet.dr, ligne.modsDR?.map((m) => [m.label, m.dr])];
    };
    expect(jet(LONG, 0)).toEqual([5, undefined]);
    expect(jet(LONG, 2)).toEqual([7, [['Casse-cou', 2]]]);
    expect(jet(20, 2), 'aucun jet').toBeNull();
  });

  describe('l’IA', () => {
    /** Le gyrocoptère ennemi à x = 2 et `altitude`, le héros à x = 56 : cent huit mètres, l'équipage portant à soixante. */
    const approche = (altitude: number, jet: number, talents: object[] = []) => {
      lancer({ vehicule: 'gyrocoptere', altitude, x: 2 });
      heros().pos = { x: 56, y: 8 };
      lu(PILOTE).talents = talents as never;
      aLui(PILOTE);
      lesDesA(1, jet, () => { runEnemyAI(banc.getState, banc.setState, PILOTE); draineCascade(banc.getState); });
      return [abscisse(), lu(COQUE).altitude];
    };

    it('hors de portée après une avance ordinaire, il prend la pointe, s’arrête à portée et tire au même tour', () => {
      expect(approche(200, 1)).toEqual([26, 200]);
      expect(g().battle!.tourEnCours?.suite?.geste).toMatchObject({ kind: 'frappe', cibleId: heros().id });
    });

    it('trop bas pour perdre vingt pieds sans s’écraser, il garde l’avance ordinaire', () => {
      expect(approche(85, 1)).toEqual([12, 85]);
      expect(approche(86, 1)).toEqual([26, 86]);
    });

    it('ratée de quatre DR, il perd de l’altitude, et le combat continue', () => {
      expect(approche(200, 100)).toEqual([11, 198]);
      expect([g().pendingCascade, g().battle!.over]).toEqual([null, null]);
    });

    it('Casse-cou compte à sa pointe', () => {
      const dr = (times: number) => {
        approche(200, 11, times ? [{ talentId: 'casse-cou', times }] : []);
        const jets = g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'jet' && 'dr' in entree.camp ? [entree.camp.dr] : []));
        return jets[jets.length - 1];
      };
      expect([dr(0), dr(2)]).toEqual([5, 7]);
    });
  });
});

describe('les variantes du gyrocoptère. DPG 29 l.54-60', () => {
  it.each([
    ['gyrocoptere', ['ratelier-de-bombes-aeriennes', 'canon-a-vapeur-nain'], 20, 40, 10], ['gyrobombardier', ['ratelier-de-bombes-vengeresses', 'crepiteuse'], 15, 45, 20],
    ['gyrocoptere-au-canon-a-soufre', ['ratelier-de-bombes-aeriennes', 'canon-a-soufre'], 20, 40, 10], ['gyrocoptere-sans-canon', ['ratelier-de-bombes-aeriennes'], 25, 40, 10],
    ['gyrocoptere-rapide', [], 25, 5, 10], ['gyrocoptere-de-bat', [], 15, 40, 300],
    ['gyrocoptere-de-bat-arme', ['canon-a-vapeur-nain'], 15, 40, 250], ['gyrobombardier-de-ravitaillement', ['crepiteuse'], 15, 45, 60],
  ] as const)('%s entre en bataille avec ses pièces %j, son Mouvement de %i, son Endurance de %i, sa Contenance de %i', (vehicule, pieces, m, endurance, contenance) => {
    lancer({ vehicule, camp: 'groupe', altitude: 200 });
    const coque = lu(COQUE);
    expect([(coque.postes ?? []).map((p) => p.item.trappingId), coque.characteristics.endurance, entreeDe('vehicles', vehicule, g().catalogue)!.ship!.capacity]).toEqual([pieces, endurance, contenance]);
    aLui(PILOTE);
    g().manoeuvrerLeNavire(PILOTE);
    expect(fenetreDeManoeuvre(g())!.distance).toMatchObject({ courante: m, bornes: { max: 5 * m } });
    expect(codexLookupById('vehicles', vehicule)!.meta!.find((f) => f.label === 'Pointe de vitesse')?.value).toBe('5 × le Mouvement');
  });
});
