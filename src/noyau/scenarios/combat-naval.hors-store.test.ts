import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { draineCascade } from '../../noyau/cascade.testkit';
import { jouerLaFile } from '../critiqueDeNavire.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { testScenarios } from '../../scenes/test-scenarios/index';
import { ficheDEntite } from '../../noyau/monde/sceneNpc';
import { applyCriticalToTarget } from '../combat/critique';
import { firedAttackBlock } from '../combat/environnement';
import { applyShipPostes } from '../../noyau/monde/shipPostes';
import { availableAttacks } from '../../noyau/combatManeuvers';
import { seedBattleRng } from '../../noyau/battleRng';
import { layerTiles } from '../../noyau/monde/scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { idDuHerosDeScenario } from '../../scenes/test-scenarios/_heros';
import type { BattleState } from '../../noyau/etat';
import type { Combatant } from '../../engine/types';
import { presetDuNarratif } from '../monde/resolveursDuNarratif';
import { poserLesNavires, provenanceDesNavires, pontsAuContact } from '../planDeNavire';
import { sourceDeLaGraine } from '../rollSeam';
import { bordeeEnCours } from '../equipageEnCombat.testkit';
import { avanceEtapeCascade, jouerLInitiative } from '../cascade.testkit';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le résolveur de preset du narratif chargé sur le banc. */
const presetPnjById = (id: string) => presetDuNarratif(banc.getState().campaignNarratif)(id);

/** Ids de PARTY pregen des 2 canonniers (Soldat + Chasseur) — chefs de pièce des pierriers de la barge amie.
 *  Couplage runtime `applyShipPostes` : ces ids ne changent PAS (ils réfèrent le groupe, pas la rencontre). */
const GUNNER_IDS: readonly string[] = [idDuHerosDeScenario('soldat'), idDuHerosDeScenario('chasseur')];

const scen = testScenarios.find((s) => s.id === 'combat-naval')!;
const scenConstruit = scen.construire(idsDeTest, CAT);

const COGUE = 'cogue-pirate';
const BARGE = 'barge-du-groupe';
const EQUIPAGE = ['pirate-1', 'pirate-2', 'jaego-roth'];

/** Le roster des membres de la rencontre (la cogue, la barge du groupe, l'équipage de la cogue), par la fiche que
 *  `combat/ouverture.ts` spawne au démarrage (`ficheDEntite`). */
function spawnRoster(): Combatant[] {
  const ids = [COGUE, BARGE, ...EQUIPAGE];
  return scenConstruit.scene.entities.filter((e) => ids.includes(e.id)).map((e) => ficheDEntite(e, presetPnjById, sourceDeLaGraine));
}

/** La Scène compilée par `buildScene(MapSpec)` : la mer, les deux navires posés par leurs ponts, l'équipage sur le pont
 *  de la cogue, la barge du groupe alliée qui porte ses 2 postes de pierrier. */
describe('Scène compilée par buildScene', () => {
  const scene = scenConstruit.scene;
  it('dimensions 20×15, terrain eau, échelle par défaut (2 m/case, non forcée), départ sur le pont de la barge', () => {
    expect(scene.dimensions).toEqual({ w: 20, h: 15 });
    expect(layerTiles(scene, 0).every((t) => t === 'eau')).toBe(true);
    expect(scene.metresPerTile).toBe(2);
    expect(sceneMetresPerTile(scene)).toBe(2);
    const depart = scene.entities.find((e) => e.kind === 'heroStart')!;
    expect(provenanceDesNavires(poserLesNavires(scene, CAT), CAT).cases.get(`${depart.pos.x},${depart.pos.y},${depart.z}`)).toBe(BARGE);
  });

  it('la rencontre : la cogue et son équipage hostiles, la barge du groupe alliée', () => {
    const members = scene.encounters.find((e) => e.id === 'enc-naval')!.members ?? [];
    expect(members).toEqual([
      { entityId: { id: COGUE } },
      { entityId: { id: BARGE }, camp: 'groupe' },
      ...EQUIPAGE.map((id) => ({ entityId: { id } })),
    ]);
    const byId = (id: string) => scene.entities.find((e) => e.id === id)!;
    expect(byId(COGUE).crewIds).toEqual(EQUIPAGE);
    expect(byId(COGUE).upgrades).toEqual([{ id: 'blindage-fer' }]);
  });

  it('l’équipage se tient sur le pont de la cogue', () => {
    const { cases } = provenanceDesNavires(poserLesNavires(scene, CAT), CAT);
    for (const id of EQUIPAGE) {
      const e = scene.entities.find((x) => x.id === id)!;
      expect(cases.get(`${e.pos.x},${e.pos.y},${e.z ?? 0}`), id).toBe(COGUE);
    }
  });

  it('la barge du groupe, cap Nord, porte ses 2 postes de pierrier servis par les canonniers', () => {
    const barge = scene.entities.find((e) => e.id === BARGE)!;
    expect(barge.facing).toBe('N');
    expect(barge.postes!.map((p) => p.side)).toEqual(['tribord', 'tribord']);
    expect(barge.postes!.map((p) => p.crewIds)).toEqual([[GUNNER_IDS[0]], [GUNNER_IDS[1]]]);
    expect(barge.crewIds).toEqual(GUNNER_IDS);
  });

  it('au départ, la cogue n’est pas au contact de la barge (hors de portée de mêlée)', () => {
    expect(pontsAuContact(poserLesNavires(scene, CAT), BARGE, COGUE, CAT)).toBe(false);
  });
});

/**
 * Vérification BOUT-EN-BOUT du scénario jouable (sans navigateur) : l'authoring (cogue + équipage) se
 * SPAWN en un navire-Combattant lié à de vrais marins, et un Coup Critique encaissé par la coque produit
 * un effet NAVAL (État sur la coque) ou touche l'équipage — toute la chaîne MDG 13-14.
 */
describe('Scénario Bataille navale — chaîne navale jouable', () => {
  it('la cogue spawn comme COQUE (vehicule, enemy, B50) liée à son ÉQUIPAGE (crewIds → vrais marins)', () => {
    const ship = spawnRoster().find((c) => c.id === COGUE)!;
    expect(ship.bodyShape).toBe('vehicule');
    expect(ship.camp).toBe('ennemis');
    expect(ship.creatureId).toBe('cogue');
    expect(ship.wounds.max).toBe(50);
    expect(ship.crewIds).toEqual(EQUIPAGE);
  });

  it('l’Amélioration d’instance « Blindage (fer) » donne 2 PA de coque au spawn (MDG 12 l.238)', () => {
    const ship = spawnRoster().find((c) => c.id === COGUE)!;
    expect(ship.upgrades).toEqual([{ id: 'blindage-fer' }]); // authoré sur l'instance de la scène (réf par id)
    expect(ship.armour.corps).toBe(2); // mitige les Dégâts navals (applyOps op wounds)
  });

  it('frapper la coque pose un État NAVAL ou touche l’équipage lié (balayage de seeds, déterministe)', () => {
    let navalEffect = false;
    for (let seed = 1; seed <= 60 && !navalEffect; seed++) {
      seedBattleRng(seed);
      const roster = spawnRoster();
      const ship = roster.find((c) => c.id === COGUE)!;
      const crew = roster.filter((c) => ship.crewIds!.includes(c.id));
      const before = crew.map((c) => c.wounds.current);
      banc.setState({ battle: { combatants: roster, order: roster.map((c) => c.id), turn: 0, round: 1, log: [] } as never, pendingCascade: null, suspendedCascades: [] });
      applyCriticalToTarget(ship, 'corps', 0, [], banc.setState, { get: banc.getState });
      jouerLaFile(banc.getState);
      const hullState = ship.conditions.length > 0;
      const crewHurt = crew.some((c, i) => c.wounds.current < before[i] || (c.traumas?.length ?? 0) > 0 || c.conditions.length > 0);
      navalEffect = hullState || crewHurt;
    }
    expect(navalEffect).toBe(true);
  });
});

/**
 * Artillerie JOUABLE par poste servi (MDG 12-13) — jamais un pierrier posé dans un inventaire.
 * Au démarrage, `applyShipPostes` sert les pierriers de la barge AMIE à leurs chefs de pièce (le Soldat +
 * le Chasseur) → l'attaque dédiée « Servir le pierrier » apparaît, épinglant le canon du poste.
 */
describe('Artillerie jouable — 2 héros SERVENT un poste de pierrier (pas d’inventaire)', () => {
  it('applyShipPostes pose le mannedPoste sur le Soldat + le Chasseur, et l’attaque « Servir » apparaît', () => {
    const party = scen.construire(idsDeTest, CAT).party;
    const all = [...party, ...spawnRoster()];
    applyShipPostes(all); // comme combat/ouverture.ts au démarrage
    const gunners = party.filter((h) => h.mannedPoste);
    expect(gunners.length).toBe(2); // le Soldat (seed 101) + le Chasseur (seed 303)
    const battle = { combatants: all, acted: false } as unknown as BattleState;
    for (const g of gunners) {
      const w = g.weapons.find((x) => x.uid === g.mannedPoste!.item.uid);
      expect(w?.type).toBe('distance'); // le pierrier servi est une arme à distance
      expect(w?.subType).toBe('armes-de-siege');
      const serve = availableAttacks(banc.getState().scene, g, battle).find((o) => o.id === 'poste');
      expect(serve).toBeDefined(); // bouton « Servir le pierrier »
      expect(serve!.weaponUid).toBe(g.mannedPoste!.item.uid); // épingle le canon (≠ arme perso auto-choisie)
    }
  });

  it('les 2 autres héros (Tueur + Sorcier) ne servent AUCUN poste — ils aborderont', () => {
    const party = scen.construire(idsDeTest, CAT).party;
    applyShipPostes([...party, ...spawnRoster()]);
    expect(party.filter((h) => !h.mannedPoste).length).toBe(2);
  });

  it('la bordée tribord PEUT TIRER sur la cogue (cap Nord = octant tribord + munition de siège + chargé)', () => {
    const party = scen.construire(idsDeTest, CAT).party;
    const all = [...party, ...spawnRoster()];
    applyShipPostes(all);
    const gunner = party.find((h) => h.mannedPoste)!;
    gunner.pos = { x: 3, y: 6 }; // à bord de la barge
    const cogue = all.find((c) => c.id === COGUE)!; // plein est de la barge
    const barge = all.find((c) => c.id === BARGE)!;
    // `orienterLesCombattants` applique le cap authoré (Nord) ; la cogue plein EST tombe dans l'arc TRIBORD.
    const get = (() => ({ catalogue: CAT, battle: { combatants: all }, facing: { [barge.id]: 'N' }, ecrireAuJournal: () => {} })) as never;
    // null = le tir PART : dans l'arc (cap Nord) + munition compatible + chargé. (Un cap 'E' le mettrait en
    // proue → motif `tirHorsArc` ; sans munition → `sansMunition`.) → garde-fou contre les deux régressions.
    expect(firedAttackBlock(get, gunner, cogue, gunner.mannedPoste!.item.uid)).toBeNull();
  });
});

/**
 * PORTE JOUEUR : la barge amie lâche sa bordée sur un pirate (MDG 14 l.128 « un ennemi »). Chaque
 * pierrier est un coup de la couture du coup : la créature encaisse comme sous un tir ordinaire, sans
 * aucun État naval (EDOC 07 l.332).
 */
describe('combat-naval — bordée de la barge sur un pirate, par la porte du joueur', () => {
  it('Test des Artilleurs puis Feu ! : chaque pierrier tire sur le pirate, rien ne lève, aucun État naval', () => {
    seedBattleRng(7);
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(scen, idsDeTest, banc.getState().catalogue));
    if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
    jouerLInitiative(banc.getState);
    const PIRATE = 'pirate-1';
    const pirate = () => banc.getState().battle!.combatants.find((c) => c.id === PIRATE)!;
    const avant = pirate().wounds.current;
    const logAvant = banc.getState().battle!.log.length;
    banc.getState().ouvrirLaBordee(BARGE, PIRATE);
    expect(bordeeEnCours(banc.getState()), `bordée refusée : ${JSON.stringify(banc.getState().refus?.raison)}`).toBeDefined();
    expect(() => avanceEtapeCascade(banc.getState)).not.toThrow();
    draineCascade(banc.getState);
    const coups = banc.getState().battle!.log.slice(logAvant).filter((e) => e.targetId === PIRATE && GUNNER_IDS.includes(e.actorId ?? ''));
    expect(new Set(coups.map((e) => e.actorId)), 'un coup par pierrier servi, touché ou raté').toEqual(new Set(GUNNER_IDS));
    expect(pirate().wounds.current).toBeLessThanOrEqual(avant);
    expect(pirate().conditions.filter((c) => /navire|voie-d-eau|gréement/.test(c.id))).toEqual([]);
  });
});
