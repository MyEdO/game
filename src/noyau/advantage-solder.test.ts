import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import type { AdvantagePools } from '../engine/advantagePool';
import {
  resolveBattement, battementEligible, battementRemoval,
  ruseEligible, meilleurTestDeLaRuse,
} from './combatManeuvers';
import { fearSourceFor, sourceCombattant } from '../engine/psychology';
import { riderFearSize } from './mount';
import { type RuseDuTalent, retreatAdvantageCost, keptAdvantageOnDisengage, canDisengageWithLessAdvantage } from '../engine/combatFeatures/dispatch';
import type { TestResult } from '../engine/tests';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { issue } from '../engine/tests.testkit';
import { testValue } from '../engine/skills';

// Chars de base (BF/BE = 4) — suffisant pour combatValue/effectiveChar sans surprise.
const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 35, force: 40, endurance: 40, initiative: 30, agilite: 35, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 } as const;

const mk = (id: string, camp: Combatant['camp'], over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp, advantage: elanFixe(0), conditions: [], talents: [], activeEffects: [], skills: [],
    characteristics: { ...CHARS }, weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }],
    wounds: blessuresDeBase(10), size: 'moyenne', engagedWith: [],
    ...over,
  })) as unknown as Combatant;

interface FakeBattle { combatants: Combatant[]; advantagePools?: AdvantagePools; over?: boolean }
const makeGet = (combatants: Combatant[], advantagePools?: AdvantagePools) => {
  const battle: FakeBattle = { combatants, advantagePools };
  return { get: (() => ({ battle })) as never, battle };
};

/** Jet de Test fabriqué (succès + DR voulu). */
const roll = (success: boolean, sl: number): TestResult => ({ roll: success ? 5 : 95, target: 45, ...issue(sl, success), isDouble: false });

afterEach(() => {
  retablirLaPartie('combat-aa-avantage-groupe');
});

describe('Battement (LDB 10 l.103 / AA 86 l.17)', () => {
  it('battementRemoval : LDB = 1 + DR ; mode groupe = 1 (+1 à 6 DR)', () => {
    expect(battementRemoval(0)).toBe(1);
    expect(battementRemoval(3)).toBe(4); // LDB : 1 + 3 DR
    reglerLaPartie('combat-aa-avantage-groupe', true);
    expect(battementRemoval(3)).toBe(1); // AA : 1
    expect(battementRemoval(6)).toBe(2); // AA : 1 + 1 (6 DR)
  });

  it('éligibilité : foe ARMÉ, pas plus grand, Engagé', () => {
    const a = mk('h', 'groupe', { engagedWith: ['e'] });
    const armed = mk('e', 'ennemis');
    expect(battementEligible(a, armed)).toBe(true);
    const unarmed = mk('e2', 'ennemis', { weapons: [] });
    a.engagedWith = ['e', 'e2'];
    expect(battementEligible(a, unarmed)).toBe(false); // pas d'arme
    const bigger = mk('e3', 'ennemis', { size: 'enorme' });
    a.engagedWith = ['e', 'e2', 'e3'];
    expect(battementEligible(a, bigger)).toBe(false); // Taille supérieure
  });

  const DU_BATTEMENT = { entite: { kind: 'action', id: 'battement' } };

  it('mode groupe : un Battement réussi retire de la réserve adverse (−1, −2 à 6 DR), dit par la variation réelle', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h', 'groupe', { engagedWith: ['e'] });
    const e = mk('e', 'ennemis');
    const { get, battle } = makeGet([a, e], { groupe: 0, ennemis: 2 });
    expect(resolveBattement(get, e, roll(true, 2))).toMatchObject([{ sorte: 'fait', fait: { genre: 'avantage', cible: 'e', valeur: -1, total: 1 }, source: DU_BATTEMENT }]);
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 1 });
    expect(resolveBattement(get, e, roll(true, 6))).toMatchObject([{ fait: { valeur: -1, total: 0 } }]); // −2 sur une réserve de 1
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 0 });
    expect(resolveBattement(get, e, roll(true, 6))).toEqual([]); // réserve vide : aucune variation
  });

  it('LDB : un Battement réussi au DR 2 retire 1 + DR de l’Avantage du foe à 4', () => {
    const a = mk('h', 'groupe', { engagedWith: ['e'] });
    const e = mk('e', 'ennemis', { advantage: elanFixe(4) });
    const { get } = makeGet([a, e]);
    expect(resolveBattement(get, e, roll(true, 2))).toMatchObject([{ sorte: 'fait', fait: { genre: 'avantage', cible: 'e', valeur: -3, total: 1 }, source: DU_BATTEMENT }]);
    expect(e.advantage).toBe(1);
  });

  it('LDB : le retrait au-delà de l’Avantage du foe se dit par la variation réelle', () => {
    const a = mk('h', 'groupe', { engagedWith: ['e'] });
    const e = mk('e', 'ennemis', { advantage: elanFixe(2) });
    const { get } = makeGet([a, e]);
    expect(resolveBattement(get, e, roll(true, 2))).toMatchObject([{ fait: { valeur: -2, total: 0 } }]);
  });

  it('un Battement RATÉ ne retire rien', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const a = mk('h', 'groupe', { engagedWith: ['e'] });
    const e = mk('e', 'ennemis');
    const { get, battle } = makeGet([a, e], { groupe: 0, ennemis: 3 });
    expect(resolveBattement(get, e, roll(false, -1))).toEqual([]);
    expect(battle.advantagePools).toEqual({ groupe: 0, ennemis: 3 });
  });
});

describe('Distraire (LDB 10 l.362 / AA 86 l.51)', () => {
  it('éligibilité : adversaire vivant du camp opposé', () => {
    const a = mk('h', 'groupe');
    const ruse: RuseDuTalent = { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }], contre: { id: 'calme' } };
    expect(ruseEligible(a, mk('e', 'ennemis'), ruse)).toBe(true);
    expect(ruseEligible(a, mk('h2', 'groupe'), ruse)).toBe(false);
  });

  const distrayeur = (over: Partial<Combatant> = {}): Combatant => mk('h', 'groupe', { talents: [{ talentId: 'distraire', times: 1 }] as never, ...over });

  it('le meneur teste Ag/Athlétisme', () => {
    const a = distrayeur({ skills: [{ id: 'athletisme', advances: 10 }] as never });
    const test = meilleurTestDeLaRuse(a, 'distraire');
    expect(test).toEqual({ id: 'athletisme' });
    expect(testValue(a, { skill: test })).toBe(CHARS.agilite + 10);
  });
});

describe('Cavalier émérite (AA 86 l.25) — Taille = monture face à la Peur de Taille', () => {
  it('riderFearSize : monture (mode groupe, porteur monté) ; undefined à pied ou hors mode groupe', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const horse = mk('m', 'groupe', { size: 'grande' });
    const rider = mk('r', 'groupe', { size: 'moyenne', mountId: 'm', talents: [{ talentId: 'cavalier-emerite', times: 1 }] as never });
    const { battle } = makeGet([rider, horse]);
    expect(riderFearSize(battle as never, rider)).toBe('grande'); // Taille effective = celle de la monture

    const onFoot = mk('r2', 'groupe', { size: 'moyenne', talents: [{ talentId: 'cavalier-emerite', times: 1 }] as never });
    expect(riderFearSize(makeGet([onFoot]).battle as never, onFoot)).toBeUndefined(); // pas monté → pas d’override

    const noTalent = mk('r3', 'groupe', { size: 'moyenne', mountId: 'm' });
    expect(riderFearSize(makeGet([noTalent, horse]).battle as never, noTalent)).toBeUndefined(); // pas le Talent

    retablirLaPartie('combat-aa-avantage-groupe'); // hors mode groupe : la variante AA du Talent est inerte
    expect(riderFearSize(battle as never, rider)).toBeUndefined();
  });

  it('fearSourceFor : un cavalier de Taille effective ≥ foe n’a PAS peur de la Taille (mais garde causesTerreur)', () => {
    const self = mk('r', 'groupe', { size: 'moyenne' });
    const ogre = mk('o', 'ennemis', { size: 'grande' }); // gap 1 → Peur 1 par la Taille
    expect(fearSourceFor(self, sourceCombattant(ogre))).toEqual({ kind: 'peur', indice: 1 }); // à pied : Peur de Taille
    // Monté sur une Grande monture (override Taille = grande) : plus d’écart de Taille → pas de Peur.
    expect(fearSourceFor(self, sourceCombattant(ogre), 'grande')).toBeNull();
    // Mais un démon (causesTerreur statbloc) fait TOUJOURS peur, monture ou non (RAW « uniquement par la Taille »).
    const demon = mk('d', 'ennemis', { size: 'grande', causesTerreur: 3 } as never);
    expect(fearSourceFor(self, sourceCombattant(demon), 'grande')).toEqual({ kind: 'terreur', indice: 3 });
  });
});

describe('Retraite stratégique / Impitoyable (AA 84 l.36 / AA 86 l.71, LDB 10 l.589)', () => {
  it('retreatAdvantageCost : 2 par défaut, 1 avec Impitoyable AA', () => {
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const plain = mk('h', 'groupe');
    expect(retreatAdvantageCost(plain)).toBe(2);
    const imp = mk('h2', 'groupe', { talents: [{ talentId: 'impitoyable', times: 1 }] as never });
    expect(retreatAdvantageCost(imp)).toBe(1); // variante AA : coût de la Retraite stratégique = 1
    // En mode groupe, la variante AA SUPPRIME l’effet LDB (keep/less-advantage) au profit du seul coût.
    expect(canDisengageWithLessAdvantage(imp)).toBe(false);
    expect(keptAdvantageOnDisengage(imp)).toBe(0);
  });

  it('Impitoyable LDB (mode Livre de base) : garde niveau Avantages + Désengagement sans supériorité', () => {
    const imp = mk('h', 'groupe', { talents: [{ talentId: 'impitoyable', times: 1 }] as never });
    expect(canDisengageWithLessAdvantage(imp)).toBe(true); // peut Sacrifier même avec moins d’Avantage
    expect(keptAdvantageOnDisengage(imp)).toBe(1); // garde niveau (1) au lieu de tomber à 0
    const plain = mk('h2', 'groupe');
    expect(canDisengageWithLessAdvantage(plain)).toBe(false);
    expect(keptAdvantageOnDisengage(plain)).toBe(0);
  });
});
