import { propulsionsDuNavire } from '../engine/shipBuild';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect, vi } from 'vitest';
import { rotateDir8 } from '../geometry/dir8';
import { actionGate } from './actionRegistry';
import { inFireArc, targetArc } from './monde/fireArc';
import { directionDesCorps } from './monde/footprint';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng, battleRng } from './battleRng';
import { makeRNG } from '../engine/dice';
import { ECHEC_SANS_JET } from '../engine/tests';
import {
  applyShipManeuver,
  deriveManeuver,
  deriveManeuverFromCrew,
  maneuverSansJet,
  manoeuvrerParLeBarreur,
  shipManeuverParams,
} from './shipManeuver';
import { fenetreADessiner } from '../hote/gestes';
import { modalOwnerOf } from './modalArbiter';
import { inscritAuRole } from './pendings/cascade';
import * as navalTraitsMod from '../engine/navalTraits';
import { crewTestSuccess } from '../engine/crewMorale';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { entreeDeRefus } from '../engine/journal';
import { humanizeRefus } from './codex/refus';
import { progressionMovement } from '../engine/shipNavigation';
import { windEffect } from '../engine/navigationAuVent';
import type { TravelPlan } from './devisDeTrajet';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, NavalTraitRef, ShipPoste } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { scenario as embuscadeFluviale } from '../scenes/test-scenarios/16-embuscade-fluviale';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { lancerLeScenario } from './lancementDeScenario';
import { capEnCombat, coquesDeLaScene, provenanceDesNavires } from './planDeNavire';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { manoeuvreEnCours, rangeeDe, totalDEquipage } from './equipageEnCombat.testkit';
import { fenetreDeManoeuvre } from './combat/manoeuvreDuNavire';
import { setCadence } from '../engine/cadence';
import { garanti } from '../lib/garanti';
import { draineCascade, jeteursAuChoix, retenirLesParticipants } from './cascade.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Phase 2 « Manœuvre du navire » (MDG 59-70). Le cœur PUR : tourner le cap (`rotateDir8`) RE-MAPPE d'un coup
 * tous les arcs de bordée (la cible change de côté) ; le virage suit l'issue du Test qui le porte.
 */
describe('rotateDir8 — rotation du cap', () => {
  it('vire tribord (horaire, steps>0) / bâbord (anti-horaire, steps<0) par crans de 45°', () => {
    expect(rotateDir8('N', 2)).toBe('E'); // 90° à droite (tribord)
    expect(rotateDir8('N', -2)).toBe('O'); // 90° à gauche (bâbord)
    expect(rotateDir8('N', 1)).toBe('NE');
    expect(rotateDir8('N', -1)).toBe('NO');
    expect(rotateDir8('E', 4)).toBe('O'); // demi-tour
    expect(rotateDir8('NO', 1)).toBe('N'); // wrap horaire
    expect(rotateDir8('N', 0)).toBe('N');
  });
});

describe('Manœuvre → re-mapping des bordées (aligner / désaligner sa bordée)', () => {
  const versEst = directionDesCorps(null, { pos: { x: 5, y: 5 } }, { pos: { x: 9, y: 5 } }); // cible plein EST du navire

  it('cap Nord : la cible plein est tombe dans la bordée TRIBORD', () => {
    expect(targetArc('N', versEst)).toBe('tribord');
    expect(inFireArc('tribord', 'N', versEst)).toBe(true);
  });

  it('virer tribord (N → E) SORT la cible de la bordée tribord (elle passe en PROUE)', () => {
    const h = rotateDir8('N', 2); // 'E'
    expect(targetArc(h, versEst)).toBe('proue');
    expect(inFireArc('tribord', h, versEst)).toBe(false); // la bordée tribord ne porte plus
  });

  it('virer bâbord (N → O) met la cible plein est DERRIÈRE (poupe), hors des deux bordées', () => {
    expect(targetArc(rotateDir8('N', -2), versEst)).toBe('poupe'); // 'O' : on s'est détourné de la cible
  });

  it('demi-tour (N → S) fait passer la cible de tribord à BÂBORD (bordée opposée)', () => {
    expect(targetArc(rotateDir8('N', 4), versEst)).toBe('babord'); // 'S'
  });
});

describe('virerLeNavire (action store) — vire le cap, branché aux arcs', () => {
  const ship = (): Combatant =>
    combattantDeTest({ id: 'ship', label: 'Cogue', camp: 'ennemis', pos: { x: 5, y: 5 }, conditions: [], weapons: [] });

  it('vire tribord 90° (N → E)', () => {
    banc.setState({ battle: { combatants: [ship()], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'N' } });
    banc.getState().virerLeNavire('ship', 2);
    expect(banc.getState().facing.ship).toBe('E'); // firedAttackBlock/targeting reliront ce cap → arcs re-mappés
  });

  it('vire bâbord 90° (N → O)', () => {
    banc.setState({ battle: { combatants: [ship()], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'N' } });
    banc.getState().virerLeNavire('ship', -2);
    expect(banc.getState().facing.ship).toBe('O');
  });

  it('navire sans cap → no-op (aucun virage fantôme)', () => {
    banc.setState({ battle: { combatants: [], order: [], turn: 0, log: [] } as never, facing: {} });
    banc.getState().virerLeNavire('ghost', 2);
    expect(banc.getState().facing.ghost).toBeUndefined();
  });
});

it('la barge de l’embuscade garde le cap de ses ponts pendant un geste d’orientation (#3835)', () => {
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(embuscadeFluviale, idsDeTest, banc.getState().catalogue));
  const id = 'barge-du-groupe';
  const avant = banc.getState();
  expect(avant.facing[id]).toBeUndefined();
  expect(capEnCombat(avant, id)).toBe('E');
  // Une orientation de combat d'une partie antérieure ne commande pas le plateau.
  banc.setState({ facing: { ...avant.facing, [id]: 'N' } });
  const barge = avant.battle!.combatants.find((c) => c.id === id)!;
  banc.getState().orienterVers(barge, combattantDeTest({ id: 'au-sud', pos: { x: 4, y: 12 } }));
  const apres = banc.getState();
  expect(capEnCombat(apres, id)).toBe('E');
  expect(apres.facing[id]).toBe('N');
  expect(apres.battle!.combatants.find((c) => c.id === id)?.pos).toMatchObject({ x: 4, y: 9 });
  expect(coquesDeLaScene(apres.scene!, apres.catalogue).find((c) => c.id === id)).toMatchObject({ vehicule: { cap: 'E' }, centre: { x: 4.5, y: 10 } });
  const { flottaison } = provenanceDesNavires(apres.scene!, apres.catalogue);
  expect([...flottaison].filter(([, navire]) => navire === id).map(([cle]) => cle).sort()).toEqual(
    Array.from({ length: 8 }, (_, x) => [9, 10, 11].map((y) => `${x + 1},${y},0`)).flat().sort(),
  );
});

describe('Test de Manœuvre du barreur seul (MDG 62 l.5-9)', () => {
  const helmsman = (): Combatant =>
    combattantDeTest({
      id: 'helm', label: 'Timonier', camp: 'neutre',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [],
      skills: [{ id: 'voile', characteristic: 'agilite', advances: 40 }], talents: [], weapons: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos: { x: 5, y: 5 },
    });
  const ship = (): Combatant =>
    combattantDeTest({ id: 'ship', label: 'Barge', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['helm'], pos: { x: 5, y: 5 }, conditions: [], weapons: [] });

  const coque = () => banc.getState().battle!.combatants.find((c) => c.id === 'ship')!;
  /** Joue la manœuvre de `navire` par son meilleur barreur, à la graine `graine`, depuis le cap Nord ; rend le journal du combat. */
  const manoeuvrer = (navire: Combatant, equipage: Combatant[], graine: number, virage = 2) => {
    seedBattleRng(graine);
    banc.setState({ battle: { combatants: [navire, ...equipage], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'N' }, scene: null as never });
    manoeuvrerParLeBarreur(banc.getState, banc.setState, 'ship', virage);
    return banc.getState().battle!.log.map((l) => l.entree);
  };
  const jet = (sl: number, success = sl >= 0) => ({ sl, success });
  const derive = (navire: Combatant, sl: number, milieu: 'maritime' | 'fluvial' = 'maritime') => deriveManeuver(navire, jet(sl), milieu, banc.getState().catalogue);

  it('le Test passe par la porte : le dé du meilleur barreur se dit, et sa réussite vire puis avance le long du nouveau cap', () => {
    const journal = manoeuvrer(ship(), [helmsman()], 7);
    expect(journal.filter((e) => e.sorte === 'jet')).toEqual([{
      sorte: 'jet', reussi: true,
      camp: { nom: 'Timonier', sujet: { teste: { skill: { id: 'voile', spec: 'chaland' } }, difficulte: 'intermediaire' }, roll: 2, cible: 40, dr: 4 },
    }]);
    expect(banc.getState().facing.ship).toBe('E');
    expect(coque().pos!.x).toBeGreaterThan(5);
    expect(coque().pos!.y).toBe(5);
  });

  it('deux marins savent barrer : le meilleur est proposé, l’autre prend la barre sur demande (LDB 12 l.189)', () => {
    setCadence('manuel');
    const marin = (id: string, advances: number) => ({ ...helmsman(), id, label: id, camp: 'groupe', skills: [{ id: 'voile', spec: 'chaland', characteristic: 'agilite', advances }] }) as Combatant;
    manoeuvrer({ ...ship(), camp: 'groupe', crewIds: ['a', 'b'] } as Combatant, [marin('a', 10), marin('b', 40)], 7);
    expect(jeteursAuChoix(banc.getState)).toEqual({ retenu: 'b', candidats: ['a', 'b'] });
    retenirLesParticipants(banc.getState, ['a']);
    expect(jeteursAuChoix(banc.getState).retenu).toBe('a');
  });

  it('un Test raté : le cap tient, le navire avance quand même (MDG 61 l.32-39), et rien ne redit le verdict du dé', () => {
    const faible = { ...helmsman(), skills: [{ id: 'voile', characteristic: 'agilite', advances: 1 }], characteristics: { ...helmsman().characteristics, agilite: 10 } } as Combatant;
    const journal = manoeuvrer(ship(), [faible], 3);
    expect(journal.filter((e) => e.sorte === 'jet')).toMatchObject([{ reussi: false }]);
    expect(journal.map((e) => e.sorte)).toEqual(['jet', 'geste']);
    expect(journal[1]).toMatchObject({ geste: { verbe: 'avancer', cap: 'N' } });
    expect(banc.getState().facing.ship).toBe('N');
    expect(coque().pos!.y).toBeLessThan(5);
  });

  // MSRC 32 l.25 ; MDG 54 l.90
  it('la même barge manœuvre avec M8 sur le fleuve et M3 en mer', () => {
    const barge = { ...ship(), creatureId: 'barge-fluviale' };
    expect(derive(barge, 0, 'fluvial').movement).toBe(progressionMovement(8, derive(barge, 0, 'fluvial').dr));
    expect(derive(barge, 0).movement).toBe(progressionMovement(3, derive(barge, 0).dr));
  });

  // MSRC 32 l.25 ; MDG 54 l.90
  it('le milieu est celui du voyage en cours : la barge parcourt moins en mer que sur le fleuve', () => {
    const barge = () => ({ ...ship(), creatureId: 'barge-fluviale', pos: { x: 5, y: 20 } });
    const equipage = () => ({ ...helmsman(), pos: { x: 5, y: 20 }, skills: [{ id: 'voile', spec: 'chaland', characteristic: 'agilite' as const, advances: 40 }] });
    banc.setState({ travelPlan: null });
    manoeuvrer(barge(), [equipage()], 7, 0);
    const fleuve = 20 - coque().pos!.y;
    const mer: TravelPlan = {
      routeId: 'traversee', fromPlaceId: lieuDeTest('a'), toPlaceId: lieuDeTest('b'), mode: 'mer',
      km: 25, kmDone: 0, hoursPerDay: 6, diseasesAtStart: [], interrupted: true, vehicle: { ...barge(), voie: 'maritime' },
      sea: {
        heading: 'ouest', weather: { precipitations: 'aucune', temperature: 'mediane', visibilite: 'degage', vent: 'brise-fraiche' }, windFrom: 'est',
        debutDuJour: 0, daysAtSea: 1, lines: [], milesToday: 0, hullAtDayStart: barge().wounds.current,
      },
    };
    banc.setState({ travelPlan: mer });
    manoeuvrer(barge(), [equipage()], 7, 0);
    expect(fleuve - (20 - coque().pos!.y)).toBe(5);
  });

  it('« Peu maniable » : −1 DR par niveau, cumulé au Man de la colonne (MDG 55 l.67)', () => {
    expect(derive({ ...ship(), creatureId: 'cogue' }, 3).dr).toBe(1);
  });

  it('« Lissage » : M +1, DR inchangé (MDG 56 l.97)', () => {
    const lisse = derive({ ...ship(), upgrades: [{ id: 'lissage' }] as NavalTraitRef[] }, 0);
    expect(lisse.dr).toBe(derive(ship(), 0).dr);
    expect(lisse.movement).toBe(derive(ship(), 0).movement + 1);
  });

  it('pièces massées sur un bord (poids > 50 % de la Contenance) : −2 M, −2 Man, −2 DR de Navigation (MDG 57 l.67-68)', () => {
    const postes = [{ side: 'tribord', item: { enc: 100000 }, crewIds: [] } as unknown as ShipPoste];
    const lourd = derive({ ...ship(), postes }, 0);
    expect(lourd.dr).toBe(derive(ship(), 0).dr - 4);
    expect(lourd.movement).toBeLessThan(derive(ship(), 0).movement);
  });

  it('la réussite du virage est celle du Test : ni le Man ni le DR final ne la changent (LDB 12 l.11 ; MDG 62 l.9)', () => {
    const cogue = { ...ship(), creatureId: 'cogue' };
    expect(derive(cogue, 1)).toMatchObject({ success: true, dr: -1 });
    expect(deriveManeuver({ ...ship(), creatureId: 'barque-fluviale' }, jet(-1, false), 'maritime', banc.getState().catalogue)).toMatchObject({ success: false, dr: 1 });
  });

  it.each([[{ upgrades: [{ id: 'bouteur' }] }, 'bouteur', 20], [{ conditions: [{ id: 'gouvernail-brise', value: 1 }] }, 'gouvernail-brise', -30]] as const)(
    '%s pèse sur la cible du barreur, jamais en DR (MSRC 39 l.65 ; MSRC 29 l.43)', (porte, id, value) => {
      const navire = { ...ship(), ...structuredClone(porte) } as Combatant;
      setCadence('manuel');
      manoeuvrer({ ...navire, camp: 'groupe' } as Combatant, [{ ...helmsman(), camp: 'groupe', skills: [{ id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 40 }] }], 7);
      const [{ mods = [] }] = garanti(banc.getState().pendingCascade, id, 'cascade').participants;
      expect(mods.filter((m) => m.ref?.id === id).map((m) => m.value)).toEqual([value]);
      expect(derive(navire, 0).dr).toBe(derive(ship(), 0).dr);
    });

  it('succès : le barreur, à bord, suit la coque du même déplacement', () => {
    const h = { ...helmsman(), pos: { x: 5, y: 4 } };
    manoeuvrer(ship(), [h], 7);
    const { x, y } = coque().pos!;
    expect(x).toBeGreaterThan(5);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'helm')!.pos).toEqual({ x, y: y - 1 });
  });

  it('un marin hors de combat n’est jamais désigné à la barre', () => {
    const down = { ...helmsman(), id: 'ace', label: 'As' } as Combatant;
    poserLesBlessures(down, blessuresDeBase(10, 0, down));
    const ok = { ...helmsman(), skills: [{ id: 'voile', characteristic: 'agilite', advances: 10 }] } as Combatant;
    const journal = manoeuvrer({ ...ship(), crewIds: ['ace', 'helm'] }, [down, ok], 7);
    expect(journal.filter((e) => e.sorte === 'jet')).toMatchObject([{ camp: { nom: 'Timonier' } }]);
  });

  it('personne ne peut tenir la barre (sans Voile, Inconscient) : le refus est dit, aucun dé, le cap tient (LDB 09 l.30 ; LDB 16 l.113 ; #2588 Q1)', () => {
    const { competence } = shipManeuverParams(ship(), 'maritime', banc.getState().catalogue);
    for (const h of [{ ...helmsman(), skills: [] }, { ...helmsman(), conditions: [{ id: 'inconscient', value: 1 }] }] as Combatant[]) {
      const journal = manoeuvrer(ship(), [h], 7);
      expect(journal.map((e) => e.sorte)).toEqual(['refus', 'geste']);
      expect(journal[0]).toEqual(entreeDeRefus(refusPersonneNePeutTenter({ skill: competence })));
      expect(banc.getState().facing.ship).toBe('N');
    }
  });

  it('barre sans jet sur un esquif (Man +1) : la Progression au DR de l’échec sans jet, sans Man (MDG 54 l.51 ; MDG 61 l.32-39, MDG 62 l.9)', () => {
    const esquif = { ...ship(), creatureId: 'esquif' };
    const { baseM, manoeuvre } = shipManeuverParams(esquif, 'maritime', banc.getState().catalogue);
    expect(manoeuvre).toBeGreaterThan(0);
    expect(maneuverSansJet(esquif, 'maritime', banc.getState().catalogue)).toMatchObject({ success: false, dr: ECHEC_SANS_JET.sl, movement: baseM });
    manoeuvrer(esquif, [{ ...helmsman(), skills: [] }], 7);
    expect(coque().pos).toEqual({ x: 5, y: 5 - baseM });
  });

  it('sans personne à bord en état de tenir la barre, la coque ne manœuvre pas (MDG 62 l.9)', () => {
    const mort = { ...helmsman(), dead: true };
    for (const [navire, equipage] of [[{ ...ship(), crewIds: [] }, []], [ship(), [mort]]] as [Combatant, Combatant[]][]) {
      expect(manoeuvrer(navire, equipage, 7)).toEqual([]);
      expect([coque().pos, banc.getState().facing.ship]).toEqual([{ x: 5, y: 5 }, 'N']);
    }
  });
});

describe('avancerLeNavire (action store) — avance coque + équipage le long du cap (MDG 59-70)', () => {
  const hull = (over: Partial<Combatant> = {}): Combatant =>
    combattantDeTest({ id: 'ship', label: 'Cogue', camp: 'neutre', pos: { x: 5, y: 5 }, crewIds: ['m1', 'm2'], conditions: [], weapons: [], ...over });
  const sailor = (id: string, pos: { x: number; y: number }): Combatant =>
    combattantDeTest({ id, label: id, camp: 'neutre', pos, conditions: [], weapons: [] });

  it('cap E, 3 cases → coque +3x ; équipage translaté du MÊME delta (offsets conservés) ; renvoie 3', () => {
    const m1 = sailor('m1', { x: 4, y: 4 });
    const m2 = sailor('m2', { x: 4, y: 6 });
    banc.setState({ battle: { combatants: [hull(), m1, m2], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'E' }, scene: null as never });
    expect(banc.getState().avancerLeNavire('ship', 3)).toBe(3);
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === 'ship')!.pos).toEqual({ x: 8, y: 5 });
    expect(b.combatants.find((c) => c.id === 'm1')!.pos).toEqual({ x: 7, y: 4 }); // +3x, offset (−1,−1) gardé
    expect(b.combatants.find((c) => c.id === 'm2')!.pos).toEqual({ x: 7, y: 6 });
  });

  it('clampe aux bornes de scène : coque près du bord → moved < cases, équipage translaté du même moved', () => {
    const m1 = sailor('m1', { x: 4, y: 5 });
    banc.setState({ battle: { combatants: [hull({ crewIds: ['m1'] }), m1], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'E' }, scene: emptyScene('scene-test', 7, 10) });
    expect(banc.getState().avancerLeNavire('ship', 5)).toBe(1); // bord est à x=6 → 1 seule case dispo depuis x=5
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === 'ship')!.pos).toEqual({ x: 6, y: 5 });
    expect(b.combatants.find((c) => c.id === 'm1')!.pos).toEqual({ x: 5, y: 5 }); // +1 (même moved)
  });

  it('s’arrête au bord de la zone jouable, pas à celui de la grille (#4392)', () => {
    const m1 = sailor('m1', { x: 4, y: 5 });
    const scene = { ...emptyScene('scene-test', 12, 10), zoneJouable: { x: 0, y: 0, w: 7, h: 10 } };
    banc.setState({ battle: { combatants: [hull({ crewIds: ['m1'] }), m1], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'E' }, scene });
    expect(banc.getState().avancerLeNavire('ship', 5)).toBe(1);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'ship')!.pos).toEqual({ x: 6, y: 5 });
  });

  it('cap absent OU 0 case dispo → no-op, renvoie 0 (aucune mutation)', () => {
    banc.setState({ battle: { combatants: [hull()], order: ['ship'], turn: 0, log: [] } as never, facing: {}, scene: null as never });
    expect(banc.getState().avancerLeNavire('ship', 3)).toBe(0); // pas de cap
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'ship')!.pos).toEqual({ x: 5, y: 5 }); // intacte
  });

  // ── Séparation jet ⟂ application (patron des flux différés) : le jet ne mute RIEN ; l'application vire+avance. ──
  const helm2 = (): Combatant =>
    combattantDeTest({ id: 'helm', label: 'Timonier', camp: 'groupe',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [],
      skills: [{ id: 'voile', characteristic: 'agilite', advances: 40 }], talents: [], weapons: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos: { x: 5, y: 5 } });
  const ship2 = (): Combatant =>
    combattantDeTest({ id: 'ship', label: 'Barge', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['helm'], pos: { x: 5, y: 5 }, conditions: [], weapons: [] });

  it('applyShipManeuver avance de 2 m par point de M, en cases à l’échelle de la scène, plancher d’une case (MDG 61 l.13 ; LDB 15 l.12)', () => {
    for (const [metresPerTile, movement, cases] of [[10, 4, 1], [10, 6, 1], [2, 4, 4], [10, 0, 0]] as const) {
      seedBattleRng(7);
      banc.setState({ battle: { combatants: [{ ...ship2(), pos: { x: 10, y: 10 } }, { ...helm2(), pos: { x: 10, y: 10 } }], order: ['ship', 'helm'], turn: 0, log: [] } as never, facing: { ship: 'N' }, scene: { ...emptyScene('scene-test', 20, 20), metresPerTile } });
      applyShipManeuver(() => banc.getState(), banc.setState, 'ship', { success: false, movement, dr: 0, label: '' }, 0);
      expect(banc.getState().battle!.combatants.find((c) => c.id === 'ship')!.pos, `M${movement} à ${metresPerTile} m/case`).toEqual({ x: 10, y: 10 - cases });
    }
  });

  // Coque COMPLÈTE pour l'éperonnage : characteristics/PB (IC), creatureId (M), bodyShape (détection de coque).
  const navHull = (id: string, x: number, creatureId: string, E: number, pb: number): Combatant =>
    combattantDeTest({ id, label: id, camp: 'neutre', creatureId, bodyShape: 'vehicule', pos: { x, y: 5 }, crewIds: [],
      characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: E, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
      wounds: blessuresDeBase(pb), advantage: elanFixe(0), conditions: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [] });

  it('avance vers une AUTRE coque → s’arrête ADJACENT (pas de chevauchement) et les deux coques encaissent', () => {
    const ship = navHull('ship', 5, 'cogue', 45, 50);
    const other = navHull('other', 8, 'knarr', 40, 30);
    banc.setState({ battle: { combatants: [ship, other], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'E', other: 'O' }, scene: null as never });
    expect(banc.getState().avancerLeNavire('ship', 5)).toBe(2); // cap E : cases 6,7 libres ; 8 occupée → stop à 7
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === 'ship')!.pos).toEqual({ x: 7, y: 5 }); // adjacent, PAS sur (8,5)
    expect(b.combatants.find((c) => c.id === 'other')!.wounds.current).toBeLessThan(30); // la victime encaisse
    expect(b.combatants.find((c) => c.id === 'ship')!.wounds.current).toBeLessThan(50); // le causeur aussi (MDG 66 l.25)
  });

  /** Les Blessures des deux coques au choc où la barre du percuteur suit `consigne`, son d100 posé à `de`. */
  const auChoc = (consigne: 'limiter' | 'aggraver' | 'laisser', de = 1): { ship: number; other: number } => {
    seedBattleRng(7);
    const barreur = combattantDeTest({ id: 'helm', label: 'Timonier', camp: 'groupe', pos: { x: 5, y: 5 }, characteristics: { ...navHull('x', 0, 'cogue', 30, 1).characteristics, agilite: 60 }, skills: [{ id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 20 }] });
    const ship = { ...navHull('ship', 5, 'cogue', 45, 50), crewIds: ['helm'] };
    banc.setState({ battle: { combatants: [ship, navHull('other', 8, 'knarr', 40, 40), barreur], order: ['helm'], turn: 0, log: [] } as never, party: [barreur], facing: { ship: 'E', other: 'O' }, scene: null as never });
    banc.getState().avancerLeNavire('ship', 5);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'other')!.wounds.current, 'le choc attend la barre').toBe(40);
    const kinds = draineCascade(banc.getState, 20, () => de, () => consigne);
    expect(kinds).toEqual(consigne === 'laisser' ? ['choc-consigne'] : ['choc-consigne', 'choc-manoeuvre']);
    const pb = (id: string): number => banc.getState().battle!.combatants.find((c) => c.id === id)!.wounds.current;
    return { ship: pb('ship'), other: pb('other') };
  };

  // MDG 66 l.37-40
  it('la barre du percuteur limite ou aggrave le choc des deux coques, à son DR ; un Test manqué n’y change rien', () => {
    const [limite, nu, aggrave] = [auChoc('limiter'), auChoc('laisser'), auChoc('aggraver')];
    expect(nu.other - aggrave.other).toBeGreaterThan(0);
    expect([limite.ship - nu.ship, limite.other - nu.other]).toEqual([nu.ship - aggrave.ship, nu.other - aggrave.other]);
    expect(auChoc('aggraver', 100)).toEqual(nu);
  });

  it('la victime qui tient le même cap s’éloigne : les deux coques perdent moins, de son M (MDG 66 l.34)', () => {
    const pertes = (cap: 'E' | 'N') => {
      banc.setState({ battle: { combatants: [navHull('ship', 5, 'cogue', 45, 50), navHull('other', 8, 'knarr', 40, 30)], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'E', other: cap }, scene: null as never });
      banc.getState().avancerLeNavire('ship', 5);
      const pb = (id: string): number => banc.getState().battle!.combatants.find((c) => c.id === id)!.wounds.current;
      return [50 - pb('ship'), 30 - pb('other')];
    };
    const [travers, fuite] = [pertes('N'), pertes('E')];
    const m = propulsionsDuNavire('knarr', undefined, 'maritime', banc.getState().catalogue)[0].m;
    expect(travers.map((perte, i) => perte - fuite[i])).toEqual(travers.map((perte) => Math.min(perte, m)));
  });

  it('tuile cible libre (aucune coque sur le chemin) → avance pleine, AUCUNE collision', () => {
    const ship = navHull('ship', 5, 'cogue', 45, 50);
    const other = navHull('other', 20, 'knarr', 40, 30); // hors de portée
    banc.setState({ battle: { combatants: [ship, other], order: ['ship'], turn: 0, log: [] } as never, facing: { ship: 'E', other: 'O' }, scene: null as never });
    expect(banc.getState().avancerLeNavire('ship', 3)).toBe(3); // rien devant → avance pleine
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'other')!.wounds.current).toBe(30); // intacte
  });
});

describe('flux manoeuvreDuNavire (store) — bouton HUD → modale → confirm (MDG 62)', () => {
  const helm = (): Combatant =>
    combattantDeTest({ id: 'helm', label: 'Timonier', camp: 'groupe',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], fortune: 2, resilience: 1,
      skills: [{ id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 40 }], talents: [], weapons: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos: { x: 5, y: 5 } });
  const ship = (): Combatant =>
    combattantDeTest({ id: 'ship', label: 'Barge', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['helm'], pos: { x: 5, y: 5 }, conditions: [], weapons: [] });

  it('manoeuvrerLeNavire ouvre le Test d’équipage (participants) ; setTurn ; roll PJ ; confirm → Action consommée', () => {
    seedBattleRng(7);
    banc.setState({ battle: { combatants: [ship(), helm()], order: ['helm'], turn: 0, acted: false, log: [] } as never, party: [helm()], facing: { ship: 'N' }, scene: null as never });
    banc.getState().manoeuvrerLeNavire('helm');
    const p = manoeuvreEnCours(banc.getState())!;
    expect([p.meta?.hullId, rangeeDe(p, 'helm').roleId]).toEqual(['ship', 'timonier']);
    banc.getState().jetRegler('cascade', 'virage', 2, p.id); // tribord 90° (virage ⟂ jet)
    expect(fenetreDeManoeuvre(banc.getState())!.virage.choisie).toBe(2);
    banc.getState().jetLancer('cascadeEnBande', 'helm'); // le PJ lance SON rôle (interactif)
    expect(banc.getState().facing.ship).toBe('N'); // cap encore intact : application différée à la confirmation
    const { catalogue } = banc.getState();
    const { dr, success } = deriveManeuverFromCrew(ship(), totalDEquipage(manoeuvreEnCours(banc.getState())!), 'maritime', catalogue);
    banc.getState().jetValider('cascade');
    const st = banc.getState();
    expect(manoeuvreEnCours(st)).toBeUndefined();
    expect(st.battle!.acted).toBe(true); // un jet = une Action
    expect(st.battle!.log.map((l) => l.entree).filter((e) => e.sorte === 'testDEquipage')).toEqual([{ sorte: 'testDEquipage', libelle: 'Manœuvrer', dr, reussi: success }]);
  });

  /** Marin ÉPINGLÉ (`shipRole`) à la barre sans Voile — Compétence Avancée sans Augmentation (LDB 09 l.30) :
   *  la seule façon pour un rôle d'échoir à qui ne peut pas le tenter (`shipDefaultRoles` n'élit que des formés). */
  const sansVoile = (): Combatant => ({ ...helm(), id: 'muet', label: 'Muet', skills: [], shipRole: 'timonier' }) as unknown as Combatant;
  const ouvreAvecSansVoile = (): void => {
    seedBattleRng(7);
    const shipC = { ...ship(), crewIds: ['helm', 'muet'] } as unknown as Combatant;
    banc.setState({ battle: { combatants: [shipC, helm(), sansVoile()], order: ['helm'], turn: 0, acted: false, log: [] } as never, party: [helm(), sansVoile()], facing: { ship: 'N' }, scene: null as never });
    banc.getState().manoeuvrerLeNavire('helm');
  };

  it('rôle que son titulaire ne peut pas tenter : N+1 rangées, dont UNE échec sans jet à refus nommé (LDB 09 l.30 ; #2588 Q1)', () => {
    ouvreAvecSansVoile();
    const parts = manoeuvreEnCours(banc.getState())!.participants!;
    expect(parts.map((x) => x.id)).toEqual(['helm', 'muet']);
    const muet = parts.find((x) => x.id === 'muet')!;
    expect(muet.result).toEqual(ECHEC_SANS_JET);
    expect(humanizeRefus(muet.refus!)).toBe('Muet ne peut pas tenter le Test de Voile (Chaland).');
    expect(muet.interactive).toBe(false);
    expect(parts.find((x) => x.id === 'helm')!.result).toBeNull(); // le titulaire tentable attend SON jet
  });

  it('rôle non tentable : le total = Σ des N jets + DR plats, la ligne sans jet n’y pèse rien (MDG 72 l.9)', () => {
    ouvreAvecSansVoile();
    banc.getState().jetLancer('cascadeEnBande', 'helm');
    const p = manoeuvreEnCours(banc.getState())!;
    const muet = totalDEquipage(p) - totalDEquipage({ ...p, participants: [rangeeDe(p, 'helm')] });
    expect(muet).toBe(0);
  });

  it('rôle non tentable : ni jet, ni Résilience, ni Chance — aucun tirage consommé (LDB 09 l.30 ; #2588 Q1)', () => {
    ouvreAvecSansVoile();
    const st = banc.getState();
    st.jetLancer('cascadeEnBande', 'muet');
    st.jetForcerLaReussite('cascadeEnBande', 'muet');
    st.jetAjouterUnDR('cascadeEnBande', 'muet');
    st.jetRelancer('cascadeEnBande', 'muet');
    expect(rangeeDe(manoeuvreEnCours(banc.getState()), 'muet').result).toEqual(ECHEC_SANS_JET);
    const muet = banc.getState().battle!.combatants.find((c) => c.id === 'muet')!;
    expect([muet.fortune, muet.resilience]).toEqual([2, 1]); // aucun point dépensé
    expect(battleRng().int(1, 1_000_000)).toBe(makeRNG(7).int(1, 1_000_000)); // le flux n'a rien tiré depuis la graine
  });

  it('la fenêtre règle le virage, et l’annule sans rien coûter (MDG 61 l.13-39 ; MDG 72 l.48)', () => {
    const ennemi = combattantDeTest({ id: 'ennemi', label: 'Ennemi', camp: 'ennemis', pos: { x: 20, y: 20 } });
    banc.setState({ battle: { combatants: [ship(), helm(), ennemi], order: ['helm'], turn: 0, acted: false, log: [] } as never, party: [helm()], facing: { ship: 'N' }, scene: null as never });
    banc.getState().manoeuvrerLeNavire('helm');
    const ouverts = fenetreADessiner(banc.getState())!.gestes.filter((e) => e.ouvert).map((e) => e.cle);
    expect(ouverts).toEqual(expect.arrayContaining(['jetRegler@cascade#virage', 'jetAnnuler@cascade']));
    banc.getState().jetRegler('cascade', 'virage', 2, manoeuvreEnCours(banc.getState())!.id);
    banc.getState().jetAnnuler('cascade');
    const { battle, facing, pendingCascade } = banc.getState();
    expect([pendingCascade, facing.ship, battle!.acted, battle!.log, battle!.combatants[0].pos]).toEqual([null, 'N', false, [], { x: 5, y: 5 }]);
  });

  it('« Bouteur » : +20 nommé sur la cible du timonier de l’équipage, aucun DR plat (MSRC 39 l.65)', () => {
    const rangee = (upgrades: NavalTraitRef[]) => {
      banc.setState({ pendingCascade: null, battle: { combatants: [{ ...ship(), upgrades }, helm()], order: ['helm'], turn: 0, acted: false, log: [] } as never, party: [helm()], facing: { ship: 'N' }, scene: null as never });
      banc.getState().manoeuvrerLeNavire('helm');
      const etape = manoeuvreEnCours(banc.getState())!;
      return { ...rangeeDe(etape, 'helm'), plat: etape.meta?.aggregateFlatDR };
    };
    const sans = rangee([]), avec = rangee([{ id: 'bouteur' }]);
    expect(avec.mods).toContainEqual({ label: 'Bouteur', value: 20, famille: 'circonstance', ref: { category: 'navalTraits', id: 'bouteur' } });
    expect([avec.target! > sans.target!, avec.plat]).toEqual([true, sans.plat]);
  });

  it('sans joueur à bord, qui a la main attend à la fenêtre et choisit le virage (MDG 72 l.9)', () => {
    const coque = { ...ship(), camp: 'groupe' as const };
    banc.setState({ battle: { combatants: [coque, { ...helm(), camp: 'neutre' }], order: ['ship'], turn: 0, acted: false, log: [] } as never, party: [], facing: { ship: 'N' }, scene: null as never });
    banc.getState().manoeuvrerLeNavire('ship');
    const etape = manoeuvreEnCours(banc.getState())!;
    expect([etape.decideur, modalOwnerOf(banc.getState()), !!rangeeDe(etape, 'helm').result]).toEqual(['ship', 'ship', true]);
    banc.getState().jetRegler('cascade', 'virage', 2, etape.id);
    expect(fenetreDeManoeuvre(banc.getState())!.virage.choisie).toBe(2);
    banc.getState().jetValider('cascade');
    expect([banc.getState().pendingCascade, banc.getState().battle!.crewActed]).toEqual([null, { ship: ['helm'] }]);
  });

  it('un marin embauché seul à la barre : qui a la main choisit le virage, le monde tient la rangée (MDG 72 l.9, l.36)', () => {
    const coque = { ...ship(), id: 'campagne', camp: 'groupe' as const, crewIds: [], navireDeCampagneUid: 'campagne' };
    banc.setState({
      battle: { combatants: [coque], order: ['campagne'], turn: 0, acted: false, log: [] } as never, party: [], facing: { campagne: 'N' }, scene: null as never,
      vessel: { uid: 'campagne', vehicleId: 'bateau-de-patrouille', wounds: coque.wounds, crew: [{ role: 'timonier', count: 1 }] } as never,
    });
    banc.getState().manoeuvrerLeNavire('campagne');
    const etape = manoeuvreEnCours(banc.getState())!;
    expect([etape.decideur, etape.participants!.map((r) => r.id)]).toEqual(['campagne', [inscritAuRole('timonier')]]);
  });

  it('héros qui ne sert aucun navire → manoeuvrerLeNavire n’ouvre rien', () => {
    banc.setState({ battle: { combatants: [helm()], order: ['helm'], turn: 0, acted: false, log: [] } as never, party: [], facing: {}, scene: null as never });
    banc.getState().manoeuvrerLeNavire('helm');
    expect(manoeuvreEnCours(banc.getState())).toBeUndefined();
  });

  it('au tour de la coque : manœuvre, bordée et chant ne s’offrent que si quelqu’un la sert (MDG 62 l.9 ; MDG 73 l.73)', () => {
    const offertes = (equipage: Combatant[]) => {
      banc.setState({ battle: { combatants: [ship(), ...equipage], order: ['ship'], turn: 0, acted: false, log: [] } as never, party: [], facing: { ship: 'N' }, scene: null as never });
      const { battle, catalogue, gameTime } = banc.getState();
      const gate = (id: string) => actionGate(id, { active: battle!.combatants[0], battle: battle!, scene: null, netMode: 'solo', gameTime, catalogue, state: banc.getState() });
      return ['manoeuvre-du-navire', 'bordee', 'chanson-de-marin'].map((id) => { const g = gate(id); return g.ok || (g.reason as { motif?: string }).motif; });
    };
    expect(offertes([])).toEqual(['notAtHelm', 'notAVessel', 'notAVessel']);
    expect(offertes([helm()])).toEqual([true, 'noLoadedPostes', 'noShantySinger']);
  });

  it('Action déjà dépensée → manoeuvrerLeNavire n’ouvre rien', () => {
    banc.setState({ battle: { combatants: [ship(), helm()], order: ['helm'], turn: 0, acted: true, log: [] } as never, party: [], facing: { ship: 'N' }, scene: null as never });
    banc.getState().manoeuvrerLeNavire('helm');
    expect(manoeuvreEnCours(banc.getState())).toBeUndefined();
  });

  // #351 : `navalTestTypeDR(traits,'manoeuvre')` s'additionne UNE fois, à la bande (`drPlatsDEquipage`).
  it('shipManeuverParams n’ajoute JAMAIS le mod `testType:"manoeuvre"` (site canonique : `drPlatsDEquipage`)', () => {
    const shipC = ship();
    const baseline = shipManeuverParams(shipC, 'maritime', banc.getState().catalogue).extraDR; // sans mod `testType`
    const spy = vi.spyOn(navalTraitsMod, 'navalTestTypeDR').mockImplementation((_traits, testTypeId) => (testTypeId === 'manoeuvre' ? 3 : 0));
    try {
      // Si shipManeuverParams consommait encore `navalTestTypeDR('manoeuvre')`, cette valeur (3) SE VERRAIT ICI —
      // elle ne doit rien changer : le mod est lu par `drPlatsDEquipage` seul.
      expect(shipManeuverParams(shipC, 'maritime', banc.getState().catalogue).extraDR).toBe(baseline);
    } finally {
      spy.mockRestore();
    }
  });

  it('Test d’équipage de manœuvre : le DR final ne compte le mod `testType:"manoeuvre"` qu’UNE SEULE fois', () => {
    const spy = vi.spyOn(navalTraitsMod, 'navalTestTypeDR').mockImplementation((_traits, testTypeId) => (testTypeId === 'manoeuvre' ? 3 : 0));
    try {
      seedBattleRng(7);
      banc.setState({ battle: { combatants: [ship(), helm()], order: ['helm'], turn: 0, acted: false, log: [] } as never, party: [helm()], facing: { ship: 'N' }, scene: null as never });
      banc.getState().manoeuvrerLeNavire('helm');
      const p = manoeuvreEnCours(banc.getState())!;
      expect(p.meta?.aggregateFlatDR).toBe(3);
      banc.getState().jetLancer('cascadeEnBande', 'helm');
      const total = totalDEquipage(manoeuvreEnCours(banc.getState())!);
      const shipC = banc.getState().battle!.combatants.find((c) => c.id === 'ship')!;
      const params = shipManeuverParams(shipC, 'maritime', banc.getState().catalogue); // n'a jamais lu le mod `testType` (test précédent)
      const result = deriveManeuverFromCrew(shipC, total, 'maritime', banc.getState().catalogue);
      expect(result.dr).toBe(total + params.manoeuvre + params.extraDR); // AUCUN +3 caché en plus
    } finally {
      spy.mockRestore();
    }
  });

  /**
   * SEUIL DE SUCCÈS du Test d'équipage de MANŒUVRE (#1019) — MDG 72 l.9 : « Si le total est de 1 DR ou
   * plus, le résultat global est un succès. Le MJ peut aussi considérer un résultat de 0 comme un succès
   * en fonction des circonstances. » Le virage passe par le MÊME socle que la bordée (`crewTestSuccess`)
   * — sonde du juge : à DR final 0, la manœuvre divergeait du socle sous la règle optionnelle.
   */
  it('DR final 0 : virage RATÉ par défaut, RÉUSSI sous « 0 DR compte comme un succès » — même socle que la bordée', () => {
    const shipC = { ...ship(), creatureId: 'bateau-de-patrouille' } as Combatant; // Man 0, aucun trait à passif
    const params = shipManeuverParams(shipC, 'maritime', banc.getState().catalogue);
    const crewTotal = -(params.manoeuvre + params.extraDR); // DR final = crewTotal + Man + extra = 0 pile
    expect(deriveManeuverFromCrew(shipC, crewTotal, 'maritime', banc.getState().catalogue).dr).toBe(0);
    expect(deriveManeuverFromCrew(shipC, crewTotal, 'maritime', banc.getState().catalogue).success).toBe(crewTestSuccess(0, banc.getState().catalogue)); // le socle, jamais un seuil local
    expect(deriveManeuverFromCrew(shipC, crewTotal, 'maritime', banc.getState().catalogue).success).toBe(false); // défaut RAW : 0 = échec
    const { catalogue } = banc.getState();
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), regles: { ...catalogue.composition.regles, 'equipage-zero-dr-succes': true } }));
    expect(deriveManeuverFromCrew(shipC, crewTotal, 'maritime', banc.getState().catalogue).success).toBe(true); // Succès Minime → le navire vire
    expect(deriveManeuverFromCrew(shipC, crewTotal - 1, 'maritime', banc.getState().catalogue).success).toBe(false); // −1 reste un échec
  });
});

describe('navire encalminé que remorque son embarcation de bord (MDG 63 l.136)', () => {
  const cogue = (upgrades: NavalTraitRef[]): Combatant =>
    combattantDeTest({ id: 'cogue', label: 'Cogue', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'cogue', upgrades, crewIds: [], wounds: blessuresDeBase(60), conditions: [], weapons: [] });
  const manoeuvre = (upgrades: NavalTraitRef[], vent: string) => {
    const cat = banc.getState().catalogue;
    const { baseM, manoeuvre: man, competence } = shipManeuverParams(cogue(upgrades), 'maritime', cat, undefined, windEffect(vent, 'arriere', 'none', cat));
    return { m: baseM, man, competence: competence.id };
  };
  const barque: NavalTraitRef[] = [{ id: 'embarcation-de-bord' }];

  it('sans vent, elle avance à la rame au Mouvement 1, sa Manœuvre à −4 DR', () => {
    const [seule, remorquee] = [manoeuvre([], 'calme-plat'), manoeuvre(barque, 'calme-plat')];
    expect(remorquee).toEqual({ m: 1, man: seule.man - 4, competence: 'ramer' });
    expect(seule.competence).toBe('voile');
  });

  it('dès qu’il y a du vent, elle va à la voile comme sans embarcation', () => {
    expect(manoeuvre(barque, 'brise-fraiche')).toEqual(manoeuvre([], 'brise-fraiche'));
  });
});
