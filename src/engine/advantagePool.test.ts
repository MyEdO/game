import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import {
  addToPool, mirrorPools, initialAdvantagePools, outnumberAdvantage,
  dominationTransfer, groupAdvantage, reserveOuVerse, type AdvantagePools,
} from './advantagePool';
import {
  sourceDeLaCapacite, advantageTransferWeight, reloadGrantsAssessAdvantage,
  fearSizeAsMount, shieldAdvantageLevel,
} from './combatFeatures/dispatch';
import { resetRule, setRule } from './policy';
import type { Combatant } from './types';
import { itemFromTrappingById } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import { combattantDeTest } from './combattantDeTest.testkit';

const mk = (over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ camp: 'groupe', advantage: elanFixe(0), talents: [], activeEffects: [], ...over });
const withTalent = (id: string, camp: Combatant['camp'] = 'groupe') =>
  mk({ camp, talents: [{ talentId: id, times: 1 }] as never });

describe('advantagePool — camp & réserves (AA 84 l.11-13)', () => {
  it('chacun verse à la réserve de son bloc, un neutre à celle du premier adverse au groupe', () => {
    const trois: AdvantagePools = { groupe: 0, 'camp-3': 0, ennemis: 0 };
    const verse = (pools: AdvantagePools, camp: Combatant['camp'], bloc?: Combatant['bloc']) => reserveOuVerse(pools, mk({ camp, ...(bloc ? { bloc } : {}) }));
    expect([verse(trois, 'groupe'), verse(trois, 'ennemis'), verse(trois, 'camp-3'), verse(trois, 'neutre')]).toEqual(['groupe', 'ennemis', 'camp-3', 'camp-3']);
    expect(verse({ groupe: 0, ennemis: 0 }, 'camp-3', 'groupe'), 'un camp allié verse à la réserve de son bloc').toBe('groupe');
  });

  it('addToPool ajoute et ne descend jamais sous 0', () => {
    const p: AdvantagePools = { groupe: 0, ennemis: 0 };
    addToPool(p, 'groupe', 3);
    expect(p.groupe).toBe(3);
    addToPool(p, 'groupe', -5);
    expect(p.groupe).toBe(0);
  });

  it('mirrorPools projette la réserve du camp sur chaque combattant', () => {
    const a = mk({ camp: 'groupe', advantage: elanFixe(0)});
    const b = mk({ camp: 'ennemis', advantage: elanFixe(0)});
    const p: AdvantagePools = { groupe: 4, ennemis: 2 };
    mirrorPools(p, [a, b]);
    expect(a.advantage).toBe(4);
    expect(b.advantage).toBe(2);
  });
});

describe('initialAdvantagePools — table d’Avantage initial (AA 84 l.51-63)', () => {
  it('paliers de Surnombre (AA 84 l.58-60)', () => {
    expect(outnumberAdvantage(1, catalogueDuProcessus())).toBe(0);
    expect(outnumberAdvantage(1.5, catalogueDuProcessus())).toBe(1);
    expect(outnumberAdvantage(2, catalogueDuProcessus())).toBe(2);
    expect(outnumberAdvantage(3, catalogueDuProcessus())).toBe(3);
    expect(outnumberAdvantage(5, catalogueDuProcessus())).toBe(3);
  });

  it('exemple canon (AA 84 l.65) : surprise alliés +2 ; surnombre ×2 adversaires +2 ; menace manticore adversaires +3', () => {
    // 5 aventuriers surprennent, mais 10 gobelins (×2) + chamane sur manticore (menace très dangereuse).
    const p = initialAdvantagePools(['groupe', 'ennemis'], {
      surprise: 'groupe',
      outnumber: { camp: 'ennemis', ratio: 11 / 5 },
      threat: { camp: 'ennemis', tier: 'tresDangereuse' },
    }, catalogueDuProcessus());
    expect(p.groupe).toBe(2); // surprise
    expect(p.ennemis).toBe(5); // 2 (surnombre) + 3 (manticore)
  });

  it('Terrain léger/lourd et Manœuvrabilité', () => {
    expect(initialAdvantagePools(['groupe', 'ennemis'], { terrain: { camp: 'groupe', heavy: false } }, catalogueDuProcessus()).groupe).toBe(1);
    expect(initialAdvantagePools(['groupe', 'ennemis'], { terrain: { camp: 'groupe', heavy: true } }, catalogueDuProcessus()).groupe).toBe(2);
    expect(initialAdvantagePools(['groupe', 'ennemis'], { maneuverability: 'ennemis' }, catalogueDuProcessus()).ennemis).toBe(2);
  });
});

describe('dominationTransfer — perte d’Avantage (AA 84 l.43)', () => {
  const always = () => true;
  const one = () => 1;
  const sansTactique = () => 0;

  it('camp majoritaire prend 1 Avantage au défavorisé', () => {
    const pools: AdvantagePools = { groupe: 2, ennemis: 3 };
    // 2 alliés vs 1 adversaire → alliés dominent.
    const r = dominationTransfer(pools, [mk({ camp: 'groupe' }), mk({ camp: 'groupe' }), mk({ camp: 'ennemis' })], always, one, sansTactique);
    expect(r).toEqual({ dominant: 'groupe', faible: 'ennemis', pris: true });
    expect(pools).toEqual({ groupe: 3, ennemis: 2 });
  });

  it('réserve du défavorisé vide → le dominant gagne 1 (sans transfert)', () => {
    const pools: AdvantagePools = { groupe: 0, ennemis: 0 };
    expect(dominationTransfer(pools, [mk({ camp: 'ennemis' }), mk({ camp: 'ennemis' }), mk({ camp: 'groupe' })], always, one, sansTactique)).toEqual({ dominant: 'ennemis', faible: 'groupe', pris: false });
    expect(pools).toEqual({ groupe: 0, ennemis: 1 }); // adversaires dominent (2 vs 1), alliés vides
  });

  it('égalité de combattants : l’avantage tactique départage, le nombre passe avant lui', () => {
    const pools: AdvantagePools = { groupe: 2, ennemis: 2 };
    const auxEnnemis = (bloc: string) => (bloc === 'ennemis' ? 1 : 0);
    expect(dominationTransfer(pools, [mk({ camp: 'groupe' }), mk({ camp: 'ennemis' })], always, one, auxEnnemis)).toEqual({ dominant: 'ennemis', faible: 'groupe', pris: true });
    expect(dominationTransfer(pools, [mk({ camp: 'groupe' }), mk({ camp: 'groupe' }), mk({ camp: 'ennemis' })], always, one, auxEnnemis)).toEqual({ dominant: 'groupe', faible: 'ennemis', pris: true });
  });

  it('égalité de combattants et de position → pas de transfert', () => {
    const pools: AdvantagePools = { groupe: 2, ennemis: 2 };
    const r = dominationTransfer(pools, [mk({ camp: 'groupe' }), mk({ camp: 'ennemis' })], always, one, sansTactique);
    expect(r).toBeNull();
    expect(pools).toEqual({ groupe: 2, ennemis: 2 });
  });

  it('à trois camps, le plus nombreux prend au moins nombreux ; à égalité de tête, personne', () => {
    const camps = (...n: [Combatant['camp'], number][]) => n.flatMap(([camp, x]) => Array.from({ length: x }, () => mk({ camp })));
    const pools: AdvantagePools = { groupe: 2, ennemis: 2, 'camp-3': 2 };
    expect(dominationTransfer(pools, camps(['groupe', 2], ['ennemis', 3], ['camp-3', 1]), always, one, sansTactique)).toEqual({ dominant: 'ennemis', faible: 'camp-3', pris: true });
    expect(pools).toEqual({ groupe: 2, ennemis: 3, 'camp-3': 1 });
    expect(dominationTransfer(pools, camps(['groupe', 3], ['ennemis', 3], ['camp-3', 1]), always, one, sansTactique)).toBeNull();
  });

  it('Coude-à-coude compte pour deux (AA 86 l.43) : 1 allié pondéré 2 égale 2 adversaires → égalité', () => {
    const pools: AdvantagePools = { groupe: 1, ennemis: 1 };
    const weightOf = (c: Combatant) => (c.camp === 'groupe' ? 2 : 1);
    const r = dominationTransfer(pools, [mk({ camp: 'groupe' }), mk({ camp: 'ennemis' }), mk({ camp: 'ennemis' })], always, weightOf, sansTactique);
    expect(r).toBeNull(); // 2 (allié Coude-à-coude) == 2 (deux adversaires)
    expect(pools).toEqual({ groupe: 1, ennemis: 1 });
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
