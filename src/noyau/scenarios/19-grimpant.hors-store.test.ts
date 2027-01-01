import { nomDe } from '../../engine/nom';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { scenario } from '../../scenes/test-scenarios/19-grimpant';
import { attackPlan } from '../combat/resolution';
import { placeCombatant } from '../monde/spawn';
import { runEnemyAI } from '../combat/tourDeLIA';
import { donnerUnTourNeuf } from '../combatDeTest.testkit';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const scenarioConstruit = scenario.construire(idsDeTest, CAT);

/**
 * GRIMPANT (#504) : preuve LIVE sur la scène RÉELLE du scénario — l'araignée géante (Trait Grimpant)
 * franchit l'arête `WallSeg.climb` posée au pied du plateau, SANS Test (aucune modale de jet ouverte),
 * et arrive au contact du Chasseur en peu de tours (anti-grind).
 */
function startGrimpant(): { spider: import('../../engine/types').Combatant } {
  banc.setState({ party: scenario.construire(idsDeTest, banc.getState().catalogue).party });
  banc.getState().lancerLaScene(scenarioConstruit.scene);
  banc.getState().lancerLeCombat('enc-grimpant');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const spider = b.combatants.find((c) => c.camp === 'ennemis')!;
  // Le Chasseur ne craint rien : l'Action de l'araignée retenue n'ouvre pas sa défense.
  for (const c of b.combatants) if (c.camp === 'groupe') c.psychImmune = true;
  spider.influencesDeRencontre = { charmer: 'sansIncidence' };
  return { spider };
}

/** Les tours de l'araignée, un par Round, jusqu'au plateau ou à son 2e tour libre (borne `TOURS_MAX`) : sa porte de Peur
 *  se rouvre à chaque tour comme au changement de tour (`advanceTurn`). Source de Peur : LDB 85 l.59 ; retenue :
 *  LDB 21 l.27. */
const TOURS_MAX = 40;
function toursJusquAuPlateau(id: string): void {
  let joues = 0;
  let parLaPeur = 0;
  for (let round = 0; round < TOURS_MAX && joues - parLaPeur < 2 && !banc.getState().battle!.over; round++) {
    const b = banc.getState().battle!;
    const sp = b.combatants.find((c) => c.id === id)!;
    if (!sp.pos || sp.pos.y <= 2) break; // déjà sur le plateau
    if (b.turn === -1) {
      banc.getState().fenetreValider('debutDuRound');
      banc.abandonner();
    }
    donnerUnTourNeuf(banc, id, { round: round + 1, fearGate: null });
    // Le test d’approche et la fin du tour peuvent tomber à la même échéance.
    // Relever le verdict avant qu’advanceTurn ne remette la porte à zéro.
    let retenue = false;
    const arreter = banc.subscribe(s => {
      if (s.battle?.fearGate === 'failed') retenue = true;
    });
    runEnemyAI(banc.getState, banc.setState, id);
    banc.jusquA(s => !s.battle || s.battle.order[s.battle.turn] !== id || s.battle.round !== round + 1);
    arreter();
    joues++;
    if (retenue) parLaPeur++;
  }
}

describe('Grimpant — l’araignée escalade (grimpant)', () => {

  it('scène : plateau à 4 m, une seule arête climb au pied (5,3), Chasseur posté dessus (5,1)', () => {
    const s = scenarioConstruit.scene;
    expect(s.dimensions).toEqual({ w: 10, h: 10 });
    const climb = s.walls!.find((w) => w.climb);
    expect(climb).toMatchObject({ x: 5, y: 3, side: 'N' });
    expect(banc.getState().party ?? scenario.construire(idsDeTest, banc.getState().catalogue).party).toBeTruthy();
  });

  it('l’araignée (Trait Grimpant) franchit la falaise SANS Test et atteint le plateau en ≤ 2 tours où sa Peur ne la retient pas (anti-grind)', () => {
    const { spider } = startGrimpant();
    expect(spider.traits?.some((t) => t.id === 'grimpant')).toBe(true);
    expect(spider.pos!.y).toBeGreaterThan(2); // départ au sol, sous la falaise

    toursJusquAuPlateau(spider.id);
    const after = banc.getState().battle!.combatants.find((c) => c.id === spider.id)!;
    expect([after.pos!.y <= 2, after.pos!.h], 'sur le plateau, à 4 m').toEqual([true, 4]);
  });

  // LDB 15 l.12
  it('en contrebas, l’araignée est refusée au corps à corps pour sa hauteur, chiffrée ; loin au sol, pour sa distance', () => {
    const { spider } = startGrimpant();
    const { scene, battle, catalogue } = banc.getState();
    const chasseur = battle!.combatants.find((c) => c.camp === 'groupe')!;
    const refus = (hPos: { x: number; y: number }, vPos: { x: number; y: number }) => {
      placeCombatant(chasseur, scene!, hPos, catalogue);
      placeCombatant(spider, scene!, vPos, catalogue);
      return attackPlan(banc.getState, chasseur, spider, { reach: 1, forceMelee: true });
    };
    chasseur.weapons = chasseur.weapons.filter((w) => w.type === 'melee');
    expect(refus({ x: 1, y: 2 }, { x: 1, y: 3 })).toEqual({ kind: 'bloque', reason: { motif: 'tropBas', qui: nomDe(spider), metres: 4 } });
    expect(refus({ x: 1, y: 3 }, { x: 1, y: 2 })).toMatchObject({ kind: 'bloque', reason: { motif: 'tropHaut', metres: 4 } });
    expect(refus({ x: 1, y: 2 }, { x: 1, y: 9 })).toMatchObject({ kind: 'bloque', reason: { motif: 'chargeHorsPortee' } });
  });

  it('journalise le franchissement, le geste `franchir` d’escalade : le pathing IA n’est pas un jet silencieux (#504)', () => {
    const { spider } = startGrimpant();
    toursJusquAuPlateau(spider.id);
    const escalades = banc.getState().battle!.log.filter((l) => l.entree.sorte === 'geste' && l.entree.geste.verbe === 'franchir');
    expect(escalades).toEqual([
      { kind: 'deplacement', entree: { sorte: 'geste', acteur: { id: spider.id, nom: spider.label }, geste: { verbe: 'franchir', passage: 'escalade' } }, actorId: spider.id },
    ]);
  });
});
