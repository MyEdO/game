import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { nomDe } from '../engine/nom';
import { chebyshev } from '../engine/grid';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { hydratePoste } from '../engine/items/postes';
import type { Combatant, ShipPoste } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { campOf } from '../engine/relations';
import { faitsDuJournal } from './combatLog.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #199 — « Annuler dépl. » sans effet sur la poussée d'un engin de siège crewé (bélier-porte). Cause
 * racine : `pushCommitTile` (targetingModes.ts) ne peuplait JAMAIS `battle.moveSnapshot` (seul
 * `cliquerLaCase` le faisait) → `annulerLeDeplacement` n'avait rien à restaurer. Fixé en mutualisant la capture
 * (`captureMoveSnapshot`, combatGeometry.ts) entre les trois sites de premier segment.
 */

const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

const mkPoste = (crewIds: string[]): ShipPoste => ({ ...hydratePoste({ engin: { id: 'belier-ade2' } }, idsDeTest('it')), crewIds });

const mkHull = (poste: ShipPoste, pos = { x: 5, y: 5 }): Combatant =>
  combattantDeTest({ id: 'hull', label: 'Bélier', camp: 'ennemis', pos, conditions: [], weapons: [],
    inert: true, wounds: blessuresDeBase(0), advantage: elanFixe(0), postes: [poste] });

const mkChef = (id: string, poste: ShipPoste, pos = { x: 5, y: 6 }): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', characteristics: CHARS, wounds: blessuresDeBase(12), advantage: elanFixe(0),
    conditions: [], skills: [], talents: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos,
    mannedPoste: poste });

const mkServant = (id: string, pos: { x: number; y: number }): Combatant =>
  combattantDeTest({ id, label: id, camp: 'neutre', characteristics: CHARS, wounds: blessuresDeBase(8), advantage: elanFixe(0),
    conditions: [], skills: [], talents: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos });

/** Le fait du Mouvement que la poussée ôte à `servant` (`valeur` 1), ou qu'une annulation lui rend (−1). */
const mouvementDe = (servant: Combatant, valeur: 1 | -1) =>
  ({ kind: 'detail', fait: { genre: 'effet', cible: servant.id, camp: campOf(servant), op: { op: 'loseTurn', what: 'movement' }, valeur } });

/** Les faits `effet` que la poussée ou son annulation ajoutent au journal. */
const effetsDuJournal = () => faitsDuJournal(banc.getState().battle!.log, 'effet');

/** Les gestes de la poussée au journal. */
const gestesDuJournal = () => banc.getState().battle!.log.map((l) => l.entree).filter((e) => e.sorte === 'geste');

function pushSetup() {
  const poste = mkPoste(['chef', 's1', 's2']); // 3 servants ≥ moitié de l'Équipe requise (6/2 = 3)
  const hull = mkHull(poste);
  const chef = mkChef('chef', poste);
  const s1 = mkServant('s1', { x: 6, y: 6 });
  const s2 = mkServant('s2', { x: 4, y: 6 });
  const combatants = [chef, hull, s1, s2];
  const battle: BattleState = {
    combatants, order: [chef.id], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  banc.setState({ party: [chef], mode: 'battle', battle, scene: emptyScene('scene-test', 20, 20) });
  return { chef, hull, s1, s2 };
}

/** Une case atteignable DISTINCTE de la case de départ (le réticule 'push' inclut l'origine à coût 0). */
function reachDest(from: { x: number; y: number }): { x: number; y: number } {
  const keys = [...banc.getState().battle!.reachable.keys()].map((k) => {
    const [x, y] = k.split(',').map(Number);
    return { x, y };
  });
  return keys.find((p) => p.x !== from.x || p.y !== from.y)!;
}

describe('#199 — annulerLeDeplacement défait une poussée d’engin de siège (pushCommitTile)', () => {
  beforeEach(() => banc.setState({ battle: null, party: [], scene: undefined }));

  it('pousse d’une case : engin + chef + servants avancent, servants marqués loseNextMovement', () => {
    const { chef, hull, s1, s2 } = pushSetup();
    banc.getState().pousserLEngin();
    expect(banc.getState().battle!.action).toBe('poussee');
    expect(banc.getState().battle!.reachable.size).toBeGreaterThan(0);
    const dest = reachDest(chef.pos!);
    banc.getState().cliquerLaCase(dest);
    const st = banc.getState();
    const find = (id: string) => st.battle!.combatants.find((c) => c.id === id)!;
    expect(find(chef.id).pos).toEqual(dest);
    expect(find(hull.id).pos).not.toEqual({ x: 5, y: 5 }); // translaté du même delta que le chef
    expect(find(s1.id).loseNextMovement).toEqual({ kind: 'action', id: 'poussee' });
    expect(find(s2.id).loseNextMovement).toEqual({ kind: 'action', id: 'poussee' });
    expect(st.battle!.moveSnapshot).not.toBeNull(); // #199 : DOIT être peuplé (c'était le bug)
    expect(effetsDuJournal(), 'un Mouvement perdu par servant libre').toEqual([mouvementDe(s1, 1), mouvementDe(s2, 1)]);
    expect(gestesDuJournal()).toEqual([{ sorte: 'geste', acteur: { id: chef.id, nom: nomDe(chef) }, geste: { verbe: 'pousser', engin: { id: hull.id, nom: nomDe(hull) }, cases: chebyshev({ x: 5, y: 6 }, dest) } }]);
  });

  it('un occupant qui ne sert pas l’engin part avec lui, sans y perdre son Mouvement', () => {
    const { chef, hull } = pushSetup();
    hull.crewIds = ['passager'];
    banc.getState().battle!.combatants.push(mkServant('passager', { ...hull.pos! }));
    banc.getState().pousserLEngin();
    banc.getState().cliquerLaCase(reachDest(chef.pos!));
    const find = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
    expect(find(hull.id).pos).not.toMatchObject({ x: 5, y: 5 });
    expect(find('passager').pos).toEqual(find(hull.id).pos);
    expect(find('passager').loseNextMovement).toBeUndefined();
  });

  it('un servant déjà privé de son Mouvement ne le perd pas une seconde fois, et l’annulation ne lui rend que ce que la poussée lui a pris', () => {
    const { chef, s1, s2 } = pushSetup();
    const oups = { kind: 'regle', id: 'maladresse-tableau-des-oups' } as const;
    s2.loseNextMovement = oups;
    banc.getState().pousserLEngin();
    banc.getState().cliquerLaCase(reachDest(chef.pos!));
    expect(effetsDuJournal(), 'seul le servant libre perd son Mouvement').toEqual([mouvementDe(s1, 1)]);
    banc.getState().annulerLeDeplacement();
    expect(effetsDuJournal().slice(1), 'l’annulation rend le Mouvement du seul servant que la poussée privait').toEqual([mouvementDe(s1, -1)]);
    const log = banc.getState().battle!.log;
    expect(texteRedige(log[log.length - 1].entree), 'l’hôte dit le Mouvement rendu').toBe('s1 retrouve son Mouvement (Pousser).');
    expect(banc.getState().battle!.combatants.find((c) => c.id === s2.id)!.loseNextMovement).toEqual(oups);
  });

  it('annulerLeDeplacement restaure positions/facing de l’engin + chef + servants ET défait loseNextMovement', () => {
    const { chef, hull, s1, s2 } = pushSetup();
    const from = { chef: { ...chef.pos! }, hull: { ...hull.pos! }, s1: { ...s1.pos! }, s2: { ...s2.pos! } };
    banc.getState().pousserLEngin();
    const dest = reachDest(from.chef);
    banc.getState().cliquerLaCase(dest);
    // Précondition : la poussée a bien bougé tout le monde et posé loseNextMovement (sinon le test ne
    // vérifie rien) — voir le test précédent pour l'assertion détaillée.
    expect(banc.getState().battle!.combatants.find((c) => c.id === chef.id)!.pos).toEqual(dest);

    banc.getState().annulerLeDeplacement();
    const st = banc.getState();
    const find = (id: string) => st.battle!.combatants.find((c) => c.id === id)!;
    expect(find(chef.id).pos).toEqual(from.chef);
    expect(find(hull.id).pos).toEqual(from.hull);
    expect(find(s1.id).pos).toEqual(from.s1);
    expect(find(s2.id).pos).toEqual(from.s2);
    expect(find(s1.id).loseNextMovement).toBeUndefined(); // annulé : plus de Mouvement perdu au tour suivant
    expect(find(s2.id).loseNextMovement).toBeUndefined();
    expect(st.battle!.movementUsed).toBe(0); // Mouvement du chef re-disponible
    expect(st.battle!.moveSnapshot ?? null).toBeNull();
    expect(gestesDuJournal().slice(1), 'la poussée défaite se dit').toEqual([{ sorte: 'geste', acteur: { id: chef.id, nom: nomDe(chef) }, geste: { verbe: 'pousser', engin: { id: hull.id, nom: nomDe(hull) }, annule: true } }]);
    expect(effetsDuJournal().slice(2), 'un Mouvement rendu par servant que la poussée privait').toEqual([mouvementDe(s1, -1), mouvementDe(s2, -1)]);
  });
});
