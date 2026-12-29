import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import {
  advantageCampOf, emptyPools, addToPool, mirrorPools, initialAdvantagePools, outnumberAdvantage,
  dominationTransfer, groupAdvantage,
} from './advantagePool';
import {
  sourceDeLaCapacite, advantageTransferWeight, reloadGrantsAssessAdvantage,
  fearSizeAsMount, shieldAdvantageLevel,
} from './combatFeatures/dispatch';
import { resetRule, setRule } from './policy';
import type { Combatant } from './types';
import { itemFromTrappingById } from './items/gabarit';
import { weaponFromItem } from './items/lots';

const mk = (over: Partial<Combatant> = {}): Combatant =>
  ({ kind: 'heros', advantage: elanFixe(0), talents: [], activeEffects: [], ...over }) as unknown as Combatant;
const withTalent = (id: string, kind: Combatant['kind'] = 'heros') =>
  mk({ kind, talents: [{ talentId: id, times: 1 }] as never });

describe('advantagePool — camp & réserves (AA 84 l.11-13)', () => {
  it('advantageCampOf : héros/allié → alliés ; enemy/npc → adversaires', () => {
    expect(advantageCampOf({ kind: 'heros' })).toBe('allies');
    expect(advantageCampOf({ kind: 'ennemi' })).toBe('adversaires');
    expect(advantageCampOf({ kind: 'pnj' })).toBe('adversaires');
  });

  it('addToPool ajoute et ne descend jamais sous 0', () => {
    const p = emptyPools();
    addToPool(p, 'allies', 3);
    expect(p.allies).toBe(3);
    addToPool(p, 'allies', -5);
    expect(p.allies).toBe(0);
  });

  it('mirrorPools projette la réserve du camp sur chaque combattant', () => {
    const a = mk({ kind: 'heros', advantage: elanFixe(0)});
    const b = mk({ kind: 'ennemi', advantage: elanFixe(0)});
    const p = { allies: 4, adversaires: 2 };
    mirrorPools(p, [a, b]);
    expect(a.advantage).toBe(4);
    expect(b.advantage).toBe(2);
  });
});

describe('initialAdvantagePools — table d’Avantage initial (AA 84 l.51-63)', () => {
  it('paliers de Surnombre (AA 84 l.58-60)', () => {
    expect(outnumberAdvantage(1)).toBe(0);
    expect(outnumberAdvantage(1.5)).toBe(1);
    expect(outnumberAdvantage(2)).toBe(2);
    expect(outnumberAdvantage(3)).toBe(3);
    expect(outnumberAdvantage(5)).toBe(3);
  });

  it('exemple canon (AA 84 l.65) : surprise alliés +2 ; surnombre ×2 adversaires +2 ; menace manticore adversaires +3', () => {
    // 5 aventuriers surprennent, mais 10 gobelins (×2) + chamane sur manticore (menace très dangereuse).
    const p = initialAdvantagePools({
      surprise: 'allies',
      outnumber: { camp: 'adversaires', ratio: 11 / 5 },
      threat: { camp: 'adversaires', tier: 'tresDangereuse' },
    });
    expect(p.allies).toBe(2); // surprise
    expect(p.adversaires).toBe(5); // 2 (surnombre) + 3 (manticore)
  });

  it('Terrain léger/lourd et Manœuvrabilité', () => {
    expect(initialAdvantagePools({ terrain: { camp: 'allies', heavy: false } }).allies).toBe(1);
    expect(initialAdvantagePools({ terrain: { camp: 'allies', heavy: true } }).allies).toBe(2);
    expect(initialAdvantagePools({ maneuverability: 'adversaires' }).adversaires).toBe(2);
  });
});

describe('dominationTransfer — perte d’Avantage (AA 84 l.43)', () => {
  const always = () => true;
  const one = () => 1;

  it('camp majoritaire prend 1 Avantage au défavorisé', () => {
    const pools = { allies: 2, adversaires: 3 };
    // 2 alliés vs 1 adversaire → alliés dominent.
    const r = dominationTransfer(pools, [mk({ kind: 'heros' }), mk({ kind: 'heros' }), mk({ kind: 'ennemi' })], always, one);
    expect(r).toEqual({ dominant: 'allies', pris: true });
    expect(pools).toEqual({ allies: 3, adversaires: 2 });
  });

  it('réserve du défavorisé vide → le dominant gagne 1 (sans transfert)', () => {
    const pools = { allies: 0, adversaires: 0 };
    expect(dominationTransfer(pools, [mk({ kind: 'ennemi' }), mk({ kind: 'ennemi' }), mk({ kind: 'heros' })], always, one)).toEqual({ dominant: 'adversaires', pris: false });
    expect(pools).toEqual({ allies: 0, adversaires: 1 }); // adversaires dominent (2 vs 1), alliés vides
  });

  it('égalité de combattants → pas de transfert (arbitrage MJ non modélisé)', () => {
    const pools = { allies: 2, adversaires: 2 };
    const r = dominationTransfer(pools, [mk({ kind: 'heros' }), mk({ kind: 'ennemi' })], always, one);
    expect(r).toBeNull();
    expect(pools).toEqual({ allies: 2, adversaires: 2 });
  });

  it('Coude-à-coude compte pour deux (AA 86 l.43) : 1 allié pondéré 2 égale 2 adversaires → égalité', () => {
    const pools = { allies: 1, adversaires: 1 };
    const weightOf = (c: Combatant) => (c.kind === 'heros' ? 2 : 1);
    const r = dominationTransfer(pools, [mk({ kind: 'heros' }), mk({ kind: 'ennemi' }), mk({ kind: 'ennemi' })], always, weightOf);
    expect(r).toBeNull(); // 2 (allié Coude-à-coude) == 2 (deux adversaires)
    expect(pools).toEqual({ allies: 1, adversaires: 1 });
  });
});

describe('CombatFeature — variante AA lue selon le toggle (aucun code ne nomme un Talent)', () => {
  afterEach(() => resetRule('combat-aa-avantage-groupe'));

  it('groupAdvantage suit la règle', () => {
    expect(groupAdvantage()).toBe(false);
    setRule('combat-aa-avantage-groupe', true);
    expect(groupAdvantage()).toBe(true);
  });

  it('Renversement : LDB = vol total (stealAdvantage) ; AA = vol de 1 dans la réserve (stealOne)', () => {
    const c = withTalent('renversement');
    expect(sourceDeLaCapacite(c, 'stealAdvantage')).toEqual({ kind: 'talent', id: 'renversement' });
    expect(sourceDeLaCapacite(c, 'stealOne')).toBeUndefined();
    setRule('combat-aa-avantage-groupe', true);
    expect(sourceDeLaCapacite(c, 'stealAdvantage')).toBeUndefined(); // la variante AA désactive le vol total
    expect(sourceDeLaCapacite(c, 'stealOne')).toEqual({ kind: 'talent', id: 'renversement' });
  });

  it('Porte-Bouclier : gain d’Avantage LDB, désactivé en mode groupe (variante AA)', () => {
    const shield = weaponFromItem(itemFromTrappingById('bouclier-targe', idsDeTest)!);
    const c = withTalent('porte-bouclier');
    expect(shieldAdvantageLevel(c, shield)).toBe(1);
    setRule('combat-aa-avantage-groupe', true);
    expect(shieldAdvantageLevel(c, shield)).toBe(0);
  });

  it('Coude-à-coude : poids de transfert 1 (LDB) → 2 (mode groupe)', () => {
    const c = withTalent('coude-a-coude');
    expect(advantageTransferWeight(c)).toBe(1);
    setRule('combat-aa-avantage-groupe', true);
    expect(advantageTransferWeight(c)).toBe(2);
  });

  it('Artilleur/Rechargement rapide : +1 Avantage au rechargement seulement en mode groupe', () => {
    const art = withTalent('artilleur');
    const reload = withTalent('rechargement-rapide');
    expect(reloadGrantsAssessAdvantage(art)).toBe(false);
    expect(reloadGrantsAssessAdvantage(reload)).toBe(false);
    setRule('combat-aa-avantage-groupe', true);
    expect(reloadGrantsAssessAdvantage(art)).toBe(true);
    expect(reloadGrantsAssessAdvantage(reload)).toBe(true);
  });

  it('Cavalier émérite : Taille de la monture contre la peur de Taille, mode groupe seulement', () => {
    const c = withTalent('cavalier-emerite');
    expect(fearSizeAsMount(c)).toBe(false);
    setRule('combat-aa-avantage-groupe', true);
    expect(fearSizeAsMount(c)).toBe(true);
  });
});
