import { elanFixe } from './elan.testkit';
import { findTrappingById } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { armeALaBandeDuTir, resolveMelee, resolveRanged } from './toucheResolue';
import { cannotDefend } from './porteeDUnTest';
import { poserLEtat } from './poseDesEtats';
import type { Combatant, Weapon } from './types';
import { deFixe, desDe } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const rngOf = deFixe;

const mk = (_over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'c',
    name: 'C',
    camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12),
    advantage: elanFixe(0),
    conditions: [],
    skills: [],
    talents: [],
    weapons: [{ name: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    movement: 4,
    size: 'moyenne',
  }) as unknown as Combatant);

const sword: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [] };

describe('Attaque contre un Inconscient (LDB 16 l.113)', () => {
  it('un Inconscient ne peut pas se défendre', () => {
    const ko = mk();
    poserLEtat(ko, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    expect(cannotDefend(ko, catalogueDuProcessus())).toBe(true);
  });

  it('mêlée : touche automatiquement même sur un jet raté (98) et inflige un Critique', () => {
    const target = mk();
    poserLEtat(target, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    // CC 40, jet 98 → échec normal ; vs Inconscient → « Je ne faillirai pas ! » : réussite + critique.
    const res = resolveMelee(mk(), target, sword, desDe(rngOf(98)));
    expect(res.hit).toBe(true);
    expect(res.critical).toBe(true);
  });

  it('mêlée : un défenseur conscient esquive/pare ce même jet raté (pas de touche)', () => {
    const target = mk();
    const res = resolveMelee(mk(), target, sword, desDe(rngOf(98)), { defense: 'aucune' });
    expect(res.hit).toBe(false); // jet 98 vs CC 40 → échec, cible consciente
  });

  it('distance : touche automatiquement et inflige un Critique', () => {
    const target = mk();
    poserLEtat(target, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    const res = resolveRanged(findTrappingById, mk(), target, bow, desDe(rngOf(95)), 5, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false });
    expect(res.hit).toBe(true);
    expect(res.critical).toBe(true);
  });

  // Portée 60 m, 2 m la case : 1 case à bout portant, 30 à portée moyenne, 80 à portée extrême.
  const tirer = (cible: Combatant, arme: Weapon, cases: number, de = 35) =>
    resolveRanged(findTrappingById, mk(), cible, arme, desDe(rngOf(de)), cases, undefined, undefined, undefined, 2, undefined, undefined, { deFace: false });
  const inconscient = () => { const c = mk(); poserLEtat(c, 'inconscient', 1, catalogueDuProcessus(), { auteur: null }); return c; };

  it.each([1, 30, 80])('distance : à %i cases, le DR et les Dégâts du tir à bout portant, ni plus ni moins', (cases) => {
    const temoin = tirer(mk(), bow, 1);
    const tir = tirer(inconscient(), bow, cases);
    expect([tir.netSL, tir.damage, tir.attackerDetail!.target]).toEqual([temoin.netSL, temoin.damage, temoin.attackerDetail!.target]);
    expect(tirer(mk(), bow, 30).damage!, 'témoin : la portée moyenne fait moins').toBeLessThan(temoin.damage!);
  });

  it('distance : au-delà de la Portée extrême, le tir reste hors de portée', () => {
    expect(tirer(inconscient(), bow, 100).issue?.genre).toBe('horsDePortee');
  });

  it('distance : le Tir de zone y ajoute son Indice aux Dégâts, à toute portée (AA 49 l.15)', () => {
    const zone: Weapon = { ...bow, qualities: [{ id: 'tir-de-zone', value: 2 }] };
    const ajout = (cible: Combatant, distanceTiles: number) =>
      armeALaBandeDuTir(zone, { distanceTiles, rangeM: 60, metresPerTile: 2, ignorees: new Set(), tireur: mk(), cible }, catalogueDuProcessus()).degatsDeBande;
    expect([ajout(mk(), 80), ajout(inconscient(), 80), ajout(inconscient(), 30)]).toEqual([-2, 2, 2]);
  });
});
