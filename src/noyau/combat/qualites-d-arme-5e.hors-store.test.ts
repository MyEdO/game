/**
 * Les qualités d'arme du CRB sous le cœur 5e, par le flux de la touche : Assommante (touche à la Tête et Blessures au
 * moins égales au Bonus d'Endurance de la cible, sans Test) lit les Blessures que la touche inflige ; et le tir dans la
 * mêlée ne compte pas le tireur parmi les engagés de sa cible. CRB 086 l.262 ; CRB 036 l.203 ; LDB 14 l.114 ; #6968
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { AttackResult } from '../../engine/combat';
import { hasCondition } from '../../engine/conditions';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../../engine/combattantDeTest.testkit';
import { issueDuCoupDeTest } from '../../engine/journal.testkit';
import type { Combatant, HitLocation, Weapon } from '../../engine/types';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { seedBattleRng } from '../battleRng';
import { applyAttackResult, engagesDuTirDansLaMelee } from '../combatFlow';
import type { BattleState } from '../etat';
import { emptyScene } from '../monde/scene';

const ASSOMMANTE = 'assommante-de-fixture';
const FIXTURES: Omit<LivreDeTest, 'regles'> = {
  'qualities.json': [{
    id: ASSOMMANTE, type: 'qualities', label: ASSOMMANTE, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: sourceDuCoeur('4e'),
    variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), effects: [{ trigger: 'onHit', on: 'victime', flow: {
      kind: 'si',
      condition: { kind: 'all', of: [
        { kind: 'location', is: 'tete' },
        { kind: 'compare', subject: { who: 'target', field: 'blessuresRecues' }, op: '>=', value: { who: 'target', characteristic: 'endurance', bonus: true } },
      ] },
      alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } },
    } }] }],
  }],
};
const CAT: Record<'4e' | '5e', Catalogue> = {
  '4e': catalogueAvec(FIXTURES, { regles: SANS_DEROUTE, coeur: '4e' }),
  '5e': catalogueAvec(FIXTURES, { regles: SANS_DEROUTE, coeur: '5e' }),
};

const MARTEAU: Weapon = { uid: 'marteau', label: 'marteau', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [{ id: ASSOMMANTE }], hand: 'main', hands: 1 };
/** Endurance 30 : Bonus d'Endurance 3. */
const combattant = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, kind: 'ennemi', camp: 'ennemi', porteurDeFiche: FICHE_DE_TEST, pos: { x, y: 0 }, size: 'moyenne', wounds: blessuresDeBase(30), ...over } as Partial<Combatant>);

describe('Assommante sous 5e : Tête et Blessures ≥ Bonus d’Endurance → Sonné, sans Test (CRB 086 l.262)', () => {
  let banc: Banc;
  const sonneApres = (location: HitLocation, blessures: number): boolean => {
    banc = ouvrirLeBanc({ catalogue: CAT['5e'] });
    seedBattleRng(1);
    const a = combattant('a', 0, { weapons: [MARTEAU] });
    const v = combattant('v', 1);
    banc.setState({
      scene: emptyScene('scene-test', 8, 4), gameTime: 12 * 60,
      battle: { combatants: [a, v], order: ['a', 'v'], turn: 0, round: 1, log: [], acted: false, movementUsed: 0, movedPreAction: false, reachable: new Map() } as never,
    });
    const b = banc.getState().battle!;
    const touche = {
      hit: true, attackerRoll: 30, netSL: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, woundsLost: blessures, location,
      attackerDetail: { roll: 30, target: 50, success: true, sl: 2 }, issue: issueDuCoupDeTest(true),
    } as unknown as AttackResult;
    applyAttackResult(banc.getState, banc.setState, b.combatants[0], b.combatants[1], MARTEAU, touche);
    return hasCondition(banc.getState().battle!.combatants.find((c) => c.id === 'v')!, 'sonne', CAT['5e']);
  };
  it('touche à la Tête : 3 Blessures sur Bonus d’Endurance 3, Sonné ; 2 Blessures, rien', () => {
    expect({ egales: sonneApres('tete', 3), moindres: sonneApres('tete', 2) }).toEqual({ egales: true, moindres: false });
  });
  it('touche hors de la Tête : rien, quelles que soient les Blessures', () => {
    expect(sonneApres('corps', 8)).toBe(false);
  });
});

describe('Tir dans la mêlée : le tireur ne compte pas parmi les engagés de sa cible (CRB 036 l.203 ; LDB 14 l.114)', () => {
  const engages = (coeur: '4e' | '5e', avecAllie: boolean): string[] => {
    const tireur = combattantDeTest({ id: 'tireur', camp: 'joueur', engagedWith: ['cible'] } as Partial<Combatant>);
    const allie = combattantDeTest({ id: 'allie', camp: 'joueur', engagedWith: ['cible'] } as Partial<Combatant>);
    const cible = combattantDeTest({ id: 'cible', camp: 'ennemi', engagedWith: avecAllie ? ['tireur', 'allie'] : ['tireur'] } as Partial<Combatant>);
    const battle = { combatants: [tireur, cible, ...(avecAllie ? [allie] : [])] } as unknown as BattleState;
    return engagesDuTirDansLaMelee(battle, tireur, cible, CAT[coeur]).map((c) => c.id);
  };
  it('sous 5e : seul au contact de sa cible, aucun engagé ; un allié au contact, lui seul', () => {
    expect({ seul: engages('5e', false), avecAllie: engages('5e', true) }).toEqual({ seul: [], avecAllie: ['allie'] });
  });
  it('sous 4e : un allié au contact, lui seul', () => {
    expect(engages('4e', true)).toEqual(['allie']);
  });
});
