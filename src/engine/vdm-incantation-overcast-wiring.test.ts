/**
 * Câblage de l'axe Dégâts de la Surincantation révisée (`VDM 10 l.198`, `magie-vdm-incantation`) :
 * le Projectile magique peut regagner en Dégâts le DR que `degatsDuProjectile` lui retire sous
 * l'option. Chaque cas est mesuré OPTION OFF puis ON sur le MÊME appel — le volet OFF est la
 * garde de non-régression du Livre de base, le volet ON rougit si le point de lecture est
 * débranché.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { evaluateMissile, degatsDuProjectile } from './testDeMagie';
import { type CastResult } from './magic';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { drFixe } from './tests.testkit';

const OFF = catalogueDeTest(LIVRE_D_INCANTATION);
const ON = catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  regles: { 'magie-vdm-incantation': true },
  'surincantation.json': [{
    id: 'surincantation', type: 'surincantation', label: 'Surincantation témoin',
    source: { book: 'vents-de-la-magie', page: 23 },
    entries: [{ id: 'palier-temoin', label: 'Palier témoin', seuil: 3, targets: 1, damage: 7, range: 2, zone: 2, duration: 2 }],
  }],
});

function mk(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', label: 'Sujet', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 42, sociabilite: 30 },
    wounds: blessuresDeBase(14), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], spells: [], xp: 0,
    ...p,
  }) as Combatant;
}

/** Projectile SANS attribut de Domaine : seuls Dégâts du Sort, DR et BFM entrent dans le calcul. */
const projectile = { label: 'Trait d’essai', type: 'Magie des Arcanes', missile: true, damage: 4, cn: 2, range: null, target: 1, duration: null, desc: 'Il s’agit d’un Projectile magique avec Dégâts +4.' };

const crit = (sl: number): CastResult => ({ cast: true, roll: 44, target: 60, sl: drFixe(sl), isCritical: true, isFumble: false });

describe('degatsDuProjectile — axe Dégâts (`VDM 10 l.198/207-215`)', () => {
  const caster = mk(); // BFM 4
  const degats = (dr: number, verses: number, cat: typeof OFF) => degatsDuProjectile(caster, 4, dr, verses, 'arcane', cat);

  it('le DR s’ajoute sous le Livre de base, jamais sous la table (`LDB 46 l.104` ; `VDM 10 l.68`)', () => {
    expect([degats(3, 0, OFF), degats(3, 0, ON)]).toEqual([4 + 4 + 3, 4 + 4]);
  });

  it('3 DR versés à l’axe Dégâts : +7 selon le palier témoin, sans effet sous le Livre de base', () => {
    expect([degats(3, 3, ON), degats(3, 3, OFF)]).toEqual([4 + 4 + 7, 4 + 4 + 3]);
  });
});

describe('evaluateMissile — le Projectile magique regagne ses Dégâts (`VDM 10 l.198`)', () => {
  const caster = mk({ id: 'w', label: 'Mage' }); // BFM 4
  const target = mk({ id: 't', camp: 'ennemis' }); // BE 3, aucune PA

  it('option ON SANS allocation à l’axe Dégâts : le DR ne s’ajoute pas', () => {
    const r = evaluateMissile(caster, target, projectile as never, crit(3), undefined, 0, ON);
    expect(r.damage).toBe(4 + 4); // Dégâts du Sort + BFM, DR non ajouté
  });

  it('option ON AVEC 3 DR alloués à l’axe Dégâts : les Dégâts sont réparés', () => {
    const r = evaluateMissile(caster, target, projectile as never, crit(3), undefined, 3, ON);
    expect(r.damage).toBe(4 + 4 + 7); // Dégâts du Sort + BFM + bonus du palier témoin
  });
});
