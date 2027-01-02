import { describe, it, expect } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { woundsFromHit } from './woundsCalc';
import { itemFromTrappingById } from './items/gabarit';
import { recomputeLoadout } from './items/armesDuPorteur';
import { applyOps } from './ops';
import { idsDeTest } from './idsDeTest.testkit';
import { blesseDeTest } from './combattantDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { immuniseALEtat } from './conditions';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { structureCombatant } from './structures';
import type { Weapon, Combatant } from './types';

const source = { book: 'livre-de-base', page: 299 } as const;
const cat = catalogueDeTest({
  'qualities.json': [
    { id: 'inoffensive', type: 'qualities', label: 'Inoffensive', polarite: 'defaut', subType: 'arme', source, passive: [{ op: 'weaponDamageMod', armureDoublee: true, sansMinimumDeBlessure: true }] },
    { id: 'siege', type: 'qualities', label: 'Siège', polarite: 'atout', subType: 'arme', source, capabilities: { siege: true } },
  ],
  'structures.json': [
    { id: 'porte', type: 'structures', label: 'Porte', kind: 'porte', char: { BE: 2, B: 8 }, traits: [], metier: { id: 'metier', spec: 'charpentier' }, size: 'grande', source },
  ],
});

/**
 * Inoffensive (LDB 62 l.325) : « Tous les PA sont doublés contre les armes Inoffensives. De plus,
 * vous n'infligez pas automatiquement le minimum de 1 Blessure sur une touche réussie en combat. »
 * `woundsFromHit` = POINT UNIQUE (#473).
 */
const mkWeapon = (over: Partial<Weapon> = {}): Weapon => ({
  label: 'arme',
  type: 'melee',
  damage: { plusBF: false, flat: 0 },
  qualities: [],
  ...over,
});

const target = (armour: number): Combatant =>
  ({
    bodyShape: 'humanoide',
    conditions: [], skills: [], characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    armour: { tete: armour, brasG: armour, brasD: armour, corps: armour, jambeG: armour, jambeD: armour },
  } as unknown as Combatant);

describe('woundsFromHit — Inoffensive (LDB 62 l.325)', () => {
  it('PA doublés : 2 PA (arme normale) vs 4 PA effectifs (arme Inoffensive), BE identique', () => {
    const normale = mkWeapon({ qualities: [] });
    const inoffensive = mkWeapon({ qualities: [{ id: 'inoffensive' }] });
    // BE(30)=3, PA=2, Dégâts totaux=10 → normale : 10-(3+2)=5 ; Inoffensive : 10-(3+4)=3.
    expect(woundsFromHit(normale, target(2), 'corps', 10, 0, 1, undefined, cat)).toBe(5);
    expect(woundsFromHit(inoffensive, target(2), 'corps', 10, 0, 1, undefined, cat)).toBe(3);
  });

  it('minimum de 1 Blessure NON forcé : une touche trop faible tombe à 0 (≠ arme normale, plancher 1)', () => {
    const normale = mkWeapon({ qualities: [] });
    const inoffensive = mkWeapon({ qualities: [{ id: 'inoffensive' }] });
    // BE(30)=3, PA=2 → normale : max(1, 4-(3+2))=1(plancher) ; Inoffensive : PA doublés à 4 → max(0, 4-(3+4))=0.
    expect(woundsFromHit(normale, target(2), 'corps', 4, 0, 1, undefined, cat)).toBe(1);
    expect(woundsFromHit(inoffensive, target(2), 'corps', 4, 0, 1, undefined, cat)).toBe(0);
  });

  it('branche STRUCTURE intacte (ADE II 29) : minWounds=0 déjà géré, PA=0 (aucune Localisation)', () => {
    const canon = mkWeapon({ label: 'Canon', type: 'distance', qualities: [{ id: 'siege' }] });
    const struct = structureCombatant(entreeDe('structures', 'porte', cat)!, undefined, cat);
    expect(woundsFromHit(canon, struct, undefined, 10, 0, 1, undefined, cat)).toBe(18); // BE 2 (E20) → 20 dégâts (×2 Siège) - 2 = 18
  });
});

/** L'Armure draconique de la donnée réelle. HEPG 09 l.80-85 */
describe('Coups retenus : le DR n’ajoute aucun Dégât (EDO 44 l.21)', () => {
  it('le DR du coup s’ôte des Dégâts de qui porte l’atténuation, d’elle seule', () => {
    const arme = mkWeapon({ qualities: [] });
    const retenu: Combatant = { ...target(0), activeEffects: [{ effetDurable: { id: 'coups-retenus' }, rounds: 12, passive: [{ op: 'mitigateIncoming', mode: 'sansDR' }] }] as never };
    // BE 3, Dégâts 10 dont 4 de DR : 10-3=7, puis (10-4)-3=3 ; un DR négatif n'ôte rien.
    const blessures = (c: Combatant, dr: number) => woundsFromHit(arme, c, 'corps', 10, 0, 1, undefined, cat, 0, dr);
    expect([blessures(target(0), 4), blessures(retenu, 4), blessures(retenu, -2)]).toEqual([7, 3, 7]);
  });
});

describe('Armure draconique (HEPG 09 l.80-85)', () => {
  const porteur = (...pieces: string[]): Combatant => {
    const c = blesseDeTest(40, { ...target(0), items: pieces.map((id) => ({ ...itemFromTrappingById(id, idsDeTest)!, equipped: true })) });
    recomputeLoadout(c);
    return c;
  };
  const perdues = (c: Combatant, op: object): number => {
    applyOps(c, [{ op: 'wounds', amount: 20, ...op }] as never, { auteurId: null, idNeuf: idsDeTest, location: 'corps' });
    return 40 - c.wounds.current;
  };
  const SOUFFLE = { typeDeDegats: { id: 'feu' }, ignoreAP: true, ignoreTB: false };

  it('une attaque de feu qui ignore l’armure ne l’ignore pas et y rencontre le double de ses PA', () => {
    expect(perdues(porteur('plastron'), SOUFFLE), 'plates ordinaires ignorées : 20 - BE 3').toBe(17);
    expect(perdues(porteur('plastron-draconique'), SOUFFLE), '20 - BE 3 - PA 2 × 2').toBe(13);
    expect(perdues(porteur('plastron-draconique'), { ignoreAP: false, ignoreTB: false }), 'hors chaleur : PA 2').toBe(15);
    expect(perdues(porteur('plastron-draconique'), { ...SOUFFLE, typeDeDegats: { id: 'froid' } }), 'froid : ignorée').toBe(17);
  });

  it('l’État En flammes d’un coup est écarté à la Localisation couverte, à elle seule', () => {
    const flammes = (location: 'corps' | 'tete') => {
      const c = porteur('plastron-draconique');
      applyOps(c, [{ op: 'condition', id: { id: 'en-flammes' } }] as never, { auteurId: null, idNeuf: idsDeTest, location });
      return c.conditions.length;
    };
    expect(flammes('corps')).toBe(0);
    expect(flammes('tete')).toBe(1);
  });

  it('sans Localisation, seule l’armure complète en protège', () => {
    const complete = porteur('plastron-draconique', 'brassards-draconiques', 'jambieres-draconiques', 'heaume-draconique');
    expect(new Set(complete.items!.flatMap((i) => i.locs ?? [])).size).toBe(LOCALISATIONS_DE_COUP.length);
    expect(immuniseALEtat(complete, 'en-flammes', catalogueDuProcessus())).toBe(true);
    expect(immuniseALEtat(porteur('plastron-draconique', 'heaume-draconique'), 'en-flammes', catalogueDuProcessus())).toBe(false);
  });
});
