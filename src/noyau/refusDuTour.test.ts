/**
 * Les refus élémentaires du tour lus en DONNÉE (`gating.movement`, `etats.json`) : `crawl` (À Terre, LDB 16 l.35) est
 * la même moitié de Mouvement que `half` (Sonné, LDB 16 l.125), et ferme en plus la Course et la Charge ; `none`
 * (Empêtré) ôte tout Mouvement. Chaque État se pose par la couture du jeu (`poserLEtat`).
 */
import { refLabel } from '../data/schemas/catalogue/libelles';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { conditionGating } from '../engine/porteeDUnTest';
import { poserLEtat } from '../engine/poseDesEtats';
import { effectiveMovement } from '../engine/encumbrance';
import { refusDeCharge, refusDeCourse, refusRampe } from './refusDuTour';
import { nomDe } from '../engine/nom';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));

function porteur(movement: number, etats: string[]): { c: Combatant; battle: BattleState } {
  const c = blessuresSurLeProfil({
    id: 'h1', label: 'Doc', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement, engagedWith: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, pos: { x: 1, y: 1 },
  }) as unknown as Combatant;
  for (const e of etats) poserLEtat(c, e, 1, CAT, { auteur: null });
  const battle = { combatants: [c], order: ['h1'], turn: 0, round: 1, acted: false, movementUsed: 0, reachable: new Map(), log: [] } as unknown as BattleState;
  return { c, battle };
}

describe('`gating.movement` : `crawl` divise le Mouvement comme `half`, et ne laisse ni courir ni charger', () => {
  const prone: RaisonDuRefus = { motif: 'prone' };
  const horsDAgir: RaisonDuRefus = { motif: 'actionInterdite', qui: nomDe({ id: 'h1', label: 'Doc' }), source: refLabel('etats', { id: 'sonne' }, undefined, CAT) };
  const immobile: RaisonDuRefus = { motif: 'cannotMove' };
  for (const M of [4, 5]) {
    const moitie = Math.floor(M / 2);
    const attendus: [string, string[], { gate: string; eff: number; rampe: RaisonDuRefus | null; course: RaisonDuRefus | null; charge: RaisonDuRefus | null }][] = [
      ['aucun', [], { gate: 'normal', eff: M, rampe: null, course: null, charge: null }],
      ['Sonné', ['sonne'], { gate: 'half', eff: moitie, rampe: null, course: horsDAgir, charge: horsDAgir }],
      ['À Terre', ['a-terre'], { gate: 'crawl', eff: moitie, rampe: prone, course: prone, charge: prone }],
      ['Sonné + À Terre', ['sonne', 'a-terre'], { gate: 'crawl', eff: moitie, rampe: prone, course: horsDAgir, charge: prone }],
      ['Empêtré', ['empetre'], { gate: 'none', eff: 0, rampe: null, course: immobile, charge: immobile }],
      ['À Terre + Empêtré', ['a-terre', 'empetre'], { gate: 'none', eff: 0, rampe: null, course: immobile, charge: immobile }],
    ];
    for (const [nom, etats, attendu] of attendus) {
      it(`M${M}, ${nom}`, () => {
        const { c, battle } = porteur(M, etats);
        expect({
          gate: conditionGating(c, CAT).movement, eff: effectiveMovement(c), rampe: refusRampe(c, CAT),
          course: refusDeCourse(null, battle, c, CAT), charge: refusDeCharge(null, battle, c, CAT),
        }).toEqual(attendu);
      });
    }
  }
});

describe('Mouvement entamé : la Charge se ferme, la Course non (LDB 15 l.35-41)', () => {
  it('refusDeCharge dit le Mouvement entamé, refusDeCourse reste ouvert', () => {
    const { c, battle } = porteur(4, []);
    battle.movementUsed = 1;
    expect([refusDeCharge(null, battle, c, CAT), refusDeCourse(null, battle, c, CAT)]).toEqual([{ motif: 'movementStarted' }, null]);
  });
});

describe('Rampant : aucune Action de Course (MSRC 52 l.41)', () => {
  it('refusDeCourse le refuse, la Charge reste à son propre verdict', () => {
    const { c, battle } = porteur(4, []);
    c.traits = [{ id: 'rampant' }];
    expect([refusDeCourse(null, battle, c, CAT), refusDeCharge(null, battle, c, CAT)]).toEqual([{ motif: 'cannotRun' }, null]);
  });
});

describe('Neige et blizzard : aucun mouvement plus rapide que la marche (EDOC 052 l.39)', () => {
  it('le temps que subit le porteur ferme la Course et la Charge ; la pluie les laisse', () => {
    const { c, battle } = porteur(4, []);
    const verdicts = (temps: NonNullable<NonNullable<typeof c.ciel>['temps']>) => {
      c.ciel = { temps };
      return [refusDeCourse(null, battle, c, CAT), refusDeCharge(null, battle, c, CAT)];
    };
    for (const id of ['neige', 'blizzard'] as const) {
      const refus = { motif: 'marcheSeulement', temps: refLabel('weatherConditions', { id }, undefined, CAT) };
      expect(verdicts(id)).toEqual([refus, refus]);
    }
    expect(verdicts('pluie')).toEqual([null, null]);
  });
});
