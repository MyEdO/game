/**
 * Tests de CÂBLAGE des familles d'effet ouvertes pour VDM (#843) — chacun part de la DONNÉE RÉELLE
 * (`spells.json`, lue via `spellEffectOps`), jamais d'ops forgées à la main : si le sort cesse de
 * porter son op, ou si le moteur cesse de l'appliquer, le test rougit.
 *
 * Familles couvertes :
 *  1. `ap` à montant NÉGATIF (retrait de Points d'Armure) ; `damageArmour` `atHitLocation` à l'échéance (`atExpiry`).
 *  2. `augmentWeapon` DÉGRADANT (retrait d'Atouts par TYPE + passif d'arme conféré).
 *  3. `corruptionExposure` `easeSteps` (atténuation d'une Influence corruptrice, en crans).
 *  4. `Formula` `times` à FACTEUR formulable (produit de deux formules).
 */
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { spellEffectOps } from './flowCore';
import { effectiveArmourAt } from './characteristics';
import { attackDRAdjust, hasQuality, resolveQualities } from './qualities/dispatch';
import { recomputeLoadout } from './items/armesDuPorteur';
import { easeExposure, corruptionEaseSteps } from './corruption';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { findSpellById } from '../data';
import { durationClockMinutes } from './magic';
import { sommeDesModificateursDR, type Combatant, type ItemInstance } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 38, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

/** Ops du sort d'`id` — DONNÉE réelle (`spells.json` → Flow → feuilles EffectOp). */
const opsOf = (id: string): GameOp[] => {
  const s = findSpellById(id);
  expect(s, `sort introuvable : ${id}`).toBeTruthy();
  return spellEffectOps(s!.effects);
};

describe('1 — op `ap` à montant NÉGATIF : Armure de fer blanc (VDM 33)', () => {
  it('la donnée porte bien un retrait de 2 PA', () => {
    const ap = opsOf('armure-de-fer-blanc').find((o) => o.op === 'ap');
    expect(ap).toEqual({ op: 'ap', amount: -2 });
  });

  it('−2 PA à CHAQUE Localisation, lus par effectiveArmourAt (le clamp à la pose rendrait l’op inerte)', () => {
    const c = dummy({ armour: { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 } });
    applyOps(c, opsOf('armure-de-fer-blanc'), { auteurId: null, idNeuf: idsDeTest, label: 'Armure de fer blanc', defaultDurationRounds: 3 });
    expect(effectiveArmourAt(c, 'corps')).toBe(1);
    expect(effectiveArmourAt(c, 'tete')).toBe(1);
  });

  it('le PLANCHER est celui du TOTAL : une armure de 1 PA tombe à 0, jamais sous', () => {
    const c = dummy({ armour: { tete: 1, brasG: 1, brasD: 1, corps: 1, jambeG: 1, jambeD: 1 } });
    applyOps(c, opsOf('armure-de-fer-blanc'), { auteurId: null, idNeuf: idsDeTest, label: 'Armure de fer blanc', defaultDurationRounds: 3 });
    expect(effectiveArmourAt(c, 'corps')).toBe(0);
  });
});

/** Ce que joue la fin des effets que porte `c`, sans touche en cours. */
const auTerme = (c: Combatant) => {
  for (const e of [...(c.activeEffects ?? [])]) if (e.flowAtExpiry) applyOps(c, spellEffectOps(e.flowAtExpiry), { auteurId: null, idNeuf: idsDeTest, label: 'Inscription' });
};

describe('1 bis — `damageArmour` `atHitLocation` : Inscription, volet acide (VDM 33)', () => {
  it('au terme, le PA est détruit à la Localisation TOUCHÉE, et nulle part ailleurs', () => {
    const c = dummy({ armour: { tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 } });
    applyOps(c, opsOf('inscription'), { auteurId: null, idNeuf: idsDeTest, label: 'Inscription', location: 'tete' });
    expect(effectiveArmourAt(c, 'tete')).toBe(2);
    auTerme(c);
    expect(effectiveArmourAt(c, 'tete')).toBe(1);
    expect(effectiveArmourAt(c, 'corps')).toBe(2);
  });

  it('hors contexte de touche, RIEN n’est détruit (jamais un repli sur « toutes les Localisations »)', () => {
    const c = dummy({ armour: { tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 } });
    applyOps(c, opsOf('inscription'), { auteurId: null, idNeuf: idsDeTest, label: 'Inscription' });
    auTerme(c);
    expect(effectiveArmourAt(c, 'tete')).toBe(2);
    expect(effectiveArmourAt(c, 'corps')).toBe(2);
  });
});

describe('2 — `augmentWeapon` DÉGRADANT : Défaut (VDM 33)', () => {
  /** Combattant tenant une épée PRÉCISE (Atout `precise` : +10 en attaque, `weaponRollMod`). */
  const wielder = (): Combatant => {
    const item: ItemInstance = { uid: 'w', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', range: null, qualities: [{ id: 'precise' }], matiere: 'metal', enc: 1, equipped: true } as ItemInstance;
    const c = dummy({ items: [item], loadouts: [{ id: 'lo', main: 'w' }], activeLoadoutId: 'lo' });
    recomputeLoadout(c);
    return c;
  };

  it('la donnée porte le retrait des Atouts par TYPE et le passif d’attaque −1 DR', () => {
    const augs = opsOf('defaut-metal').filter((o) => o.op === 'augmentWeapon' && o.magie === 'absente');
    expect(augs.length).toBeGreaterThan(0);
    for (const aug of augs) expect(aug).toMatchObject({ removeType: 'atout', passive: [{ op: 'weaponRollMod', phase: 'attaque', drMod: -1 }] });
  });

  it('« Tous les Atouts de l’arme disparaissent » — le TYPE est lu au registre, pas listé en dur', () => {
    const c = wielder();
    expect(hasQuality(c.weapons[0], 'precise')).toBe(true);
    applyOps(c, opsOf('defaut-metal'), { auteurId: null, idNeuf: idsDeTest, label: 'Défaut', defaultDurationRounds: 3 });
    expect(hasQuality(c.weapons[0], 'precise')).toBe(false);
    // Aucun Atout ne subsiste (les Défauts, eux, ne sont pas visés).
    expect(resolveQualities(c.weapons[0]).filter((r) => r.data?.polarite === 'atout')).toEqual([]);
  });

  it('« −1 DR à tous les Tests pour attaquer avec elle » — passif d’arme conféré, lu par attackDRAdjust', () => {
    const c = wielder();
    const before = sommeDesModificateursDR(attackDRAdjust(c.weapons[0], true));
    applyOps(c, opsOf('defaut-metal'), { auteurId: null, idNeuf: idsDeTest, label: 'Défaut', defaultDurationRounds: 3 });
    expect(sommeDesModificateursDR(attackDRAdjust(c.weapons[0], true))).toBe(before - 1);
  });
});

/** Les niveaux des Tests d'Exposition que l'op, sans crochet, dit dus par `c`. */
const niveauxDus = (c: Combatant, level: 'moderee' | 'majeure') =>
  applyOps(c, [{ op: 'corruptionExposure', niveau: level, nature: 'physique' }], { auteurId: null, idNeuf: idsDeTest }).flatMap((e) => (e.sorte === 'jalon' && e.jalon.flux === 'corruption' && e.jalon.test === 'exposition' ? [e.jalon.niveau] : []));

const ABRI = { op: 'corruptionExposure', easeSteps: 2 } as const;
describe('3 — `corruptionExposure` `easeSteps` : Bouclier en acier doré (VDM 28-33)', () => {
  it('la donnée porte l’abri de 2 crans', () => {
    expect(opsOf('bouclier-en-acier-dore').flatMap((o) => (o.op === 'zone' ? o.passive ?? [] : []))).toContainEqual(ABRI);
  });

  it('« une Exposition Majeure en devient une Mineure » — l’abri atténue le niveau POSÉ', () => {
    const c = dummy();
    applyOps(c, [ABRI], { auteurId: null, idNeuf: idsDeTest, label: 'Bouclier en acier doré', defaultDurationRounds: 10 });
    expect(corruptionEaseSteps(c, catalogueDuProcessus())).toBe(2);
    expect(niveauxDus(c, 'majeure')).toEqual(['mineure']);
  });

  it('sous le premier cran, aucune exposition n’est posée', () => {
    const c = dummy();
    applyOps(c, [ABRI], { auteurId: null, idNeuf: idsDeTest, label: 'Bouclier en acier doré', defaultDurationRounds: 10 });
    expect(niveauxDus(c, 'moderee')).toEqual([]);
  });

  it('sans abri, le niveau posé est intact (l’atténuation ne s’invente pas)', () => {
    expect(niveauxDus(dummy(), 'majeure')).toEqual(['majeure']);
    expect(easeExposure('majeure', 0)).toBe('majeure');
  });
});

describe('4 — le dé d’une Durée d’horloge : Contact doré (VDM 33 l.72)', () => {
  it('la Durée vaut la Force Mentale par point du dé tombé', () => {
    const { duration } = findSpellById('contact-dore')!;
    expect(duration).toEqual({ kind: 'clock', value: { charOf: 'force-mentale' }, de: { n: 1, sides: 10 }, unite: 'minutes' });
    const c = dummy(); // FM 38
    expect([1, 7, 10].map((de) => durationClockMinutes(duration, c, 0, 0, undefined, de))).toEqual([38, 266, 380]);
    expect(() => durationClockMinutes(duration, c, 0, 0)).toThrow('dé de la durée');
  });
});
