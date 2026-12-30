import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { effectiveChar } from './characteristics';
import { testValue } from './skills';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from './competencesDeTest.testkit';

const source = { book: 'livre-de-base', page: 168 } as const;
const PAGE_DES_PALIERS = { book: 'livre-de-base', page: 295 } as const;
type Etat = NonNullable<LivreDeTest['etats.json']>[number];
const etat = (id: string, passif: NonNullable<Etat['passive']>[number]): Etat =>
  ({ id, type: 'etats', label: `État ${id}`, source, marqueCouleur: '#808080', gravite: 1, perStack: true, passive: [passif] });
const cat = catalogueDeTest({
  ...LIVRE_DES_COMPETENCES,
  'etats.json': [
    etat('empoisonne', { op: 'testMod', amount: -10 }),
    etat('extenue', { op: 'testMod', amount: -10 }),
    etat('brise', { op: 'testMod', amount: -10, exceptSkills: [{ id: 'athletisme' }, { id: 'discretion' }] }),
  ],
  'regles.json': [...LIVRE_DES_COMPETENCES['regles.json'], { id: 'encombrement', type: 'regles', label: 'Encombrement', desc: '', source: { book: 'livre-de-base', page: 293 } }],
  /** Les paliers 0 et 1 d'Encombrement (LDB 61 l.37-38). */
  'encumbranceTiers.json': [
    { id: 'palier-0', type: 'encumbranceTiers', label: 'Palier 0', tier: 0, movePenalty: 0, moveFloor: 0, agilityPenalty: 0, agilityFloor: null, travelFatigue: 0, extenueSupplementaire: 0, immobile: false, source: PAGE_DES_PALIERS },
    { id: 'palier-1', type: 'encumbranceTiers', label: 'Palier 1', tier: 1, movePenalty: 1, moveFloor: 3, agilityPenalty: -10, agilityFloor: null, travelFatigue: 1, extenueSupplementaire: 0, immobile: false, source: PAGE_DES_PALIERS },
  ],
});

function mk(opts: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', label: 'c', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 35, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 35, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as never,
    conditions: [], skills: [], talents: [], items: [], activeEffects: [],
    advantage: elanFixe(0), armour: {} as never, weapons: [], movement: 4, wounds: blessuresDeBase(10),
    ...opts,
  }) as Combatant;
}

describe('testValue HORS COMBAT — mêmes modulations qu’en combat (audit, LDB 16/18/61)', () => {
  it('État Empoisonné → −10 (LDB 16 l.72)', () => {
    expect(testValue(mk({ conditions: [{ id: 'empoisonne', value: 1 }] }), { characteristic: 'intelligence' }, undefined, cat)).toBe(20); // 30 − 10
  });

  it('État Exténué ×2 → −20 (LDB 16 l.11/90)', () => {
    expect(testValue(mk({ conditions: [{ id: 'extenue', value: 2 }] }), { characteristic: 'intelligence' }, undefined, cat)).toBe(10); // 30 − 20
  });

  it('Non-cumul (LDB 16 l.13) : Brisé(−10) + Exténué×2(−20) → −20 seulement', () => {
    const c = mk({ conditions: [{ id: 'brise', value: 1 }, { id: 'extenue', value: 2 }] });
    expect(testValue(c, { characteristic: 'intelligence' }, undefined, cat)).toBe(10); // 30 − 20 (la pire), pas −30
  });

  it('Brisé : −10 sur un Test normal, EXEMPTÉ pour course (Athlétisme) / dissimulation (Discrétion) (LDB 16 l.52)', () => {
    const broke = mk({ conditions: [{ id: 'brise', value: 1 }] });
    const ok = mk();
    expect(testValue(ok, { skill: { id: 'perception' } }, undefined, cat) - testValue(broke, { skill: { id: 'perception' } }, undefined, cat)).toBe(10); // Test normal pénalisé
    expect(testValue(broke, { skill: { id: 'athletisme' } }, undefined, cat)).toBe(testValue(ok, { skill: { id: 'athletisme' } }, undefined, cat)); // course → pas de malus
    expect(testValue(broke, { skill: { id: 'discretion' } }, undefined, cat)).toBe(testValue(ok, { skill: { id: 'discretion' } }, undefined, cat)); // dissimulation → pas de malus
  });

  it('Caractéristique EFFECTIVE : un malus actif (effet/Traumatisme via effectiveChar) baisse la valeur (LDB 18)', () => {
    const c = mk({ activeEffects: [{ characteristic: 'force', bonus: -10 }] as never });
    expect(testValue(c, { characteristic: 'force' }, undefined, cat)).toBe(20); // 30 − 10 (effectiveChar)
  });

  it('Encombrement : Surchargé → −10 à la Caractéristique Agilité, donc à son Test (LDB 61 l.38-39)', () => {
    const heavy = mk({ items: [{ enc: 10, qualities: [] } as never] }); // capacité = BF+BE = 3+3 = 6 ; 10 > 6 → palier 1
    expect(effectiveChar(heavy, 'agilite', cat)).toBe(25);
    expect(testValue(mk(), { characteristic: 'agilite' }, undefined, cat) - testValue(heavy, { characteristic: 'agilite' }, undefined, cat)).toBe(10);
    // l'Encombrement ne touche QUE l'Agilité, pas les autres caractéristiques :
    expect(testValue(heavy, { characteristic: 'intelligence' }, undefined, cat)).toBe(testValue(mk(), { characteristic: 'intelligence' }, undefined, cat));
  });

  it('combattant sain → valeur brute (aucune régression)', () => {
    expect(testValue(mk(), { characteristic: 'intelligence' }, undefined, cat)).toBe(30);
    expect(testValue(mk({ skills: [{ id: 'perception', advances: 10 } as never] }), { skill: { id: 'perception' } }, undefined, cat)).toBeGreaterThanOrEqual(30);
  });
});
