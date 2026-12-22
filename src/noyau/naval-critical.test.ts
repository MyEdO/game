import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { type EntreeDuJournal } from '../engine/journal';
import { applyCriticalToTarget, applyHullCriticalToTarget } from './combatFlow';
import { seedBattleRng } from './battleRng';
import { vehicleCombatant } from '../engine/vehicle';
import { findVehicleById } from '../data';
import { stacks } from '../engine/conditions';
import { toucheAuJetPose } from '../engine/combat';
import type { Combatant, Weapon } from '../engine/types';
import { makeRNG } from '../engine/dice';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { deriveManeuverFromCrew, maneuverCrewTotal, shipManeuverParams } from './shipManeuver';
import { ouvrirLeBanc } from './banc.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { emptyScene } from './monde/scene';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { jete, drFixe, verdictFixe } from '../engine/tests.testkit';
import { blessuresSurLeProfil, blessuresDeBase, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { critiquesDeNavireDe } from '../engine/journal.testkit';

/**
 * Branchement combat ↔ naval : `applyCriticalToTarget` route une COQUE (`bodyShape:'vehicule'`) vers les
 * tables de NAVIRE (MDG 13) au lieu des Traumatismes de PERSONNAGE (LDB 18). Preuve du seam unique :
 * un véhicule encaisse un Coup Critique « comme un Combattant », mais sans Trauma humain — l'effet est un
 * État NAVAL data-driven (Voie d'eau / En flammes) posé par `applyOps`, ou un coup à l'Équipage.
 */
const ship = () => vehicleCombatant(findVehicleById('cogue')!)!; // hull E45/B50, rig 'voile'
const setStub = (() => {}) as never;
/** Lecture d'état HORS bataille (aucun équipage à résoudre, aucune cascade à ouvrir). */
const getHorsBataille = (() => ({ battle: undefined, party: [], catalogue: catalogueDuProcessus() })) as never;
const sailor = (id: string): Combatant => (blessuresSurLeProfil({
  id, name: id, kind: 'pnj', porteurDeFiche: FICHE_DE_TEST, characteristics: { 'capacite-de-combat': 31, 'capacite-de-tir': 31, force: 31, endurance: 31, initiative: 31, agilite: 36, dexterite: 36, intelligence: 31, 'force-mentale': 31, sociabilite: 36 },
  skills: [], talents: [], traits: [], conditions: [], activeEffects: [], liveTraits: [], weapons: [],
  armour: { corps: 0 }, wounds: blessuresDeBase(13), advantage: elanFixe(0),
})) as unknown as Combatant;
const hache = { label: 'Hache', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 44, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };

describe('applyCriticalToTarget — coque/navire (MDG 13) au lieu de Trauma humain', () => {
  beforeEach(() => seedBattleRng(1));

  it('un véhicule ne subit JAMAIS de Trauma humain ; le Critique compte et est journalisé', () => {
    const s = ship();
    const log: EntreeDuJournal[] = [];
    applyCriticalToTarget(s, 'corps', 0, log, setStub, { get: getHorsBataille });
    expect(s.traumas ?? []).toHaveLength(0); // aucune amputation/fracture humaine sur une coque
    expect(s.criticalWounds).toBe(1);
    expect(log.length).toBeGreaterThan(0);
    // Issue TOUJOURS navale : un Critique de navire (Coque/Gréement/Avirons…), jamais un Trauma de personnage ;
    // sans équipage, un coup à l'Équipage retombe sur la Coque. (Un coup au Gréement peut être purement narratif.)
    expect(critiquesDeNavireDe(log), 'le Critique est tiré sur une table de navire').toHaveLength(1);
  });

  it('seed atteignant la Coque → pose un État NAVAL via la langue GameOp (pas de mécanique parallèle)', () => {
    // On balaie des seeds jusqu'à un coup de Coque qui pose Voie d'eau (déterministe, sans toucher au flux RNG d'autrui).
    let posed = false;
    for (let seed = 1; seed <= 40 && !posed; seed++) {
      seedBattleRng(seed);
      const s = ship();
      applyCriticalToTarget(s, 'corps', 0, [], setStub, { get: getHorsBataille });
      if (stacks(s, 'voie-d-eau') > 0 || stacks(s, 'en-flammes-navire') > 0) posed = true;
    }
    expect(posed).toBe(true);
  });

  it('un Critique de gréement en combat réduit le M de la manœuvre et suit l’UID de campagne', () => {
    const s = ship();
    const autre = ship();
    const vessel = {
      uid: 'cogue-de-campagne', vehicleId: 'cogue', criticals: ['Ancienne note'],
      morale: { score: 75, lastMoraleWeek: 0, factors: [] },
    };
    expect(lierLaCoqueDeCampagne(s, vessel)).toBe(true);
    expect(lierLaCoqueDeCampagne(autre, { ...vessel, uid: 'autre-cogue' })).toBe(true);
    const etat = {
      battle: { combatants: [s, autre] },
      party: [],
      vessel,
      forgerUnId: idsDeTest,
    };
    const get = (() => etat) as never;
    const set = ((patch: Partial<typeof etat>) => Object.assign(etat, patch)) as never;
    const opts = { get, forcedLocRoll: 15, forcedCritRoll: 2 };
    expect(shipManeuverParams(s, 'maritime').baseM).toBe(5);
    applyHullCriticalToTarget(s, 'voile', [], set, opts);
    expect(shipManeuverParams(s, 'maritime').baseM).toBe(4);
    expect(etat.vessel.criticals).toEqual(['Ancienne note', ...s.critEntriesSuffered!]);
    applyHullCriticalToTarget(autre, 'voile', [], set, opts);
    expect(shipManeuverParams(autre, 'maritime').baseM).toBe(4);
    expect(etat.vessel.criticals).toHaveLength(2);
    applyHullCriticalToTarget(s, 'voile', [], set, { ...opts, forcedCritRoll: 7 });
    expect(deriveManeuverFromCrew(s, 8, 'maritime').movement).toBe(0);
  });

  it('des Voiles détruites laissent le Knarr manœuvrer aux avirons', () => {
    const navire = vehicleCombatant(findVehicleById('knarr')!, undefined, 'maritime')!;
    expect(shipManeuverParams(navire, 'maritime')).toMatchObject({
      competence: { id: 'voile' }, baseM: 4, propulsionBloquee: false,
    });
    applyHullCriticalToTarget(navire, 'mixte', [], setStub, { get: getHorsBataille, forcedLocRoll: 15, forcedCritRoll: 7 });
    expect(shipManeuverParams(navire, 'maritime')).toMatchObject({
      competence: { id: 'ramer' }, baseM: 3, propulsionBloquee: false,
    });
    expect(deriveManeuverFromCrew(navire, 8, 'maritime').movement).toBe(5);
  });

  it('le vrai Test d’équipage en combat retire 1 DR à la rangée Voile seule, avant le doublement du Timonier', () => {
    const jouer = (avarie: boolean) => {
      seedBattleRng(7);
      const { getState: get, setState: set } = ouvrirLeBanc({ desFixes: true });
      const timonier: Combatant = {
        ...sailor('timonier'), kind: 'heros', shipRole: 'timonier',
        skills: [{ id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 20 }],
      };
      const capitaine: Combatant = {
        ...sailor('capitaine'), kind: 'heros', shipRole: 'capitaine',
        skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 20 }],
      };
      const coque: Combatant = { ...ship(), id: 'navire', pos: { x: 5, y: 5 }, crewIds: [timonier.id, capitaine.id] };
      set({
        battle: {
          combatants: [coque, timonier, capitaine], order: [timonier.id], turn: 0, round: 1,
          acted: false, log: [], over: null, reachable: new Map(), movementUsed: 0,
        } as never,
        party: [timonier, capitaine],
        facing: { [coque.id]: 'N' },
        scene: emptyScene('mer', 12, 12),
      });
      if (avarie) applyHullCriticalToTarget(coque, 'voile', [], set, { get, forcedLocRoll: 15, forcedCritRoll: 2, suppressReveal: true });
      get().manoeuvrerLeNavire(timonier.id);
      const roles = get().pendingShipManeuver!.participants;
      expect(roles.map(({ roleId, essential }) => ({ roleId, essential }))).toEqual([
        { roleId: 'timonier', essential: true }, { roleId: 'capitaine', essential: false },
      ]);
      for (const { id } of roles) {
        get().jetLancer('manoeuvreDuNavire', id);
        get().jetImposerLeResultat('manoeuvreDuNavire', 73, id);
      }
      const p = get().pendingShipManeuver!;
      const voile = jete(p.participants.find((r) => r.id === timonier.id)?.result);
      const commandement = jete(p.participants.find((r) => r.id === capitaine.id)?.result);
      const total = maneuverCrewTotal(p.participants, p.essentialRoleId, p.moraleScore, p.undercrew, p.extraDR);
      get().jetValider('manoeuvreDuNavire');
      expect(get().pendingShipManeuver).toBeNull();
      expect(get().battle!.acted).toBe(true);
      return { voile, commandement, total };
    };

    const intact = jouer(false);
    const avarie = jouer(true);
    expect(intact.voile).toMatchObject({ roll: 73, target: 56, sl: -2 });
    expect(avarie.voile).toEqual({ ...intact.voile, sl: -3 });
    expect(avarie.commandement).toEqual(intact.commandement);
    expect(avarie.commandement).toMatchObject({ roll: 73, target: 56, sl: -2 });
    expect(avarie.total).toBe(intact.total - 2);
  });

  it('n’est jamais létal (la coque ne « meurt » pas d’un Critique — destruction par Blessures/Naufrage)', () => {
    const s: Combatant = ship();
    expect(applyCriticalToTarget(s, 'corps', 0, [], setStub, { get: getHorsBataille })).toBe('subie');
  });
});

describe('applyCriticalToTarget — l’équipage lié (crewIds) encaisse via la bataille (MDG 14)', () => {
  it('crewIds résolus depuis battle.combatants → un marin est réellement touché (balayage de seeds)', () => {
    let crewTouched = false;
    for (let seed = 1; seed <= 60 && !crewTouched; seed++) {
      seedBattleRng(seed);
      const s = ship();
      const crew = Array.from({ length: 8 }, (_, i) => sailor(`m${i}`));
      s.crewIds = crew.map((c) => c.id);
      // La bataille PORTE la file de journal différée : depuis #1657 B3-1/B3-2, le Test de la rangée
      // du Critique encaissé par le marin part par la PORTE — sa voie inline y pousse ses lignes.
      const auteur = sailor('auteur');
      const get = (() => ({ battle: { combatants: [auteur, s, ...crew] }, party: [], pendingLogQueue: [], catalogue: catalogueDuProcessus() })) as never;
      const coup = { mode: 'melee' as const, weapon: hache, res: toucheAuJetPose(auteur, s, hache, jet, 2, { rng: makeRNG(1595) }) }; // le coup qui porte le Critique (MDG 13 l.584)
      applyCriticalToTarget(s, 'corps', 0, [], setStub, { get, ctx: { attackerId: auteur.id, attackerKind: 'pnj', weapon: hache.label, coup } });
      crewTouched = crew.some((c) => c.wounds.current < 13 || (c.traumas?.length ?? 0) > 0 || c.conditions.length > 0);
    }
    expect(crewTouched).toBe(true);
  });

  it('hors bataille (aucun combattant à résoudre) → effets de coque seuls, aucun crash', () => {
    seedBattleRng(1);
    const s = ship();
    s.crewIds = ['m0'];
    expect(applyCriticalToTarget(s, 'corps', 0, [], setStub, { get: getHorsBataille })).toBe('subie');
  });
});
