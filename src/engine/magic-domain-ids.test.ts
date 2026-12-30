/**
 * Phase 3 — MAGIE : specs de magie unifiées sur les IDS de `domains.json` (fin de l'incohérence
 * Vent↔Lore). `focalisation` porte des ids de domaine et AFFICHE le Vent (Ghur) ; `magie-des-arcanes`
 * porte des ids de domaine et AFFICHE le Lore (Bête) ; `beni`/`invocation`/`magie-du-chaos` portent des
 * `gods.key`. Un mage Bête (focalisation `bete` [Ghur] + magie-des-arcanes `bete` [Bête]) matche un Sort
 * Bête (`domainId:'bete'`) — le Talent lanceur ET la Focalisation le trouvent.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { canauxDuSort } from './canauxDeMagie';
import { focusSkillFor } from './magic';
import { eligibleTalent } from './grimoire';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const source = { book: 'livre-de-base', page: 122 } as const;
const CATALOGUE = catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  'domains.json': [
    { id: 'bete', label: 'Bête', type: 'domains', ventDeMagie: 'Ghur' },
    { id: 'dhar', label: 'Magie noire', type: 'domains', ventDeMagie: 'Dhar' },
  ],
  'skills.json': [{
    id: 'focalisation', label: 'Focalisation', type: 'skills', specsSource: 'winds',
    characteristic: 'force-mentale', acces: 'avancee', source, desc: '',
  }],
  'talents.json': [
    { id: 'magie-des-arcanes', label: 'Magie des Arcanes', type: 'talents', specsSource: 'arcaneDomains',
      combat: { castingKind: 'arcane' }, source, max: 1, test: null, desc: '' },
    { id: 'beni', label: 'Béni', type: 'talents', specsSource: 'cultBlessings', source, max: 1, test: null, desc: '' },
    { id: 'invocation', label: 'Invocation', type: 'talents', specsSource: 'cultMiracles', source, max: 1, test: null, desc: '' },
    { id: 'magie-du-chaos', label: 'Magie du Chaos', type: 'talents', specsSource: 'cultChaos', source, max: 1, test: null, desc: '' },
  ],
  'gods.json': [
    { id: 'sigmar', label: 'Sigmar', type: 'gods', titre: 'Culte témoin', blessings: [], miracles: [], associatedSkills: ['priere'], source, desc: '' },
    { id: 'manann', label: 'Manann', type: 'gods', titre: 'Culte témoin', blessings: [], miracles: [], associatedSkills: ['priere'], source, desc: '' },
    { id: 'tzeentch', label: 'Tzeentch', type: 'gods', titre: 'Culte témoin', blessings: [], miracles: [], associatedSkills: ['priere'], source, desc: '' },
  ],
  'spells.json': [{
    id: 'sort-de-la-bete-temoin', label: 'Sort d’épreuve', domain: { id: 'bete' }, type: 'spells',
    ecole: 'Magie des Arcanes', famille: 'arcane', subType: null, range: null, target: null, duration: null,
    cn: 7, source, desc: '',
  }],
});

function mage(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'm', label: 'Mage', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 42, 'force-mentale': 40, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], spells: [], xp: 1000,
    ...p,
  }) as Combatant;
}

describe('refLabel — affichage Vent (focalisation) vs Lore (arcanes) vs Culte (prières)', () => {
  it('Focalisation affiche le VENT du domaine (id bete → « Ghur »)', () => {
    expect(refLabel('skills', { id: 'focalisation', spec: 'bete' }, undefined, CATALOGUE)).toBe('Focalisation (Ghur)');
    expect(refLabel('skills', { id: 'focalisation', spec: 'dhar' }, undefined, CATALOGUE)).toBe('Focalisation (Dhar)');
  });
  it('Magie des Arcanes affiche le LORE du domaine (id bete → « Bête »)', () => {
    expect(refLabel('talents', { id: 'magie-des-arcanes', spec: 'bete' }, undefined, CATALOGUE)).toBe('Magie des Arcanes (Bête)');
  });
  it('Béni/Invocation/Magie du Chaos affichent le nom du dieu (id → label via gods.label)', () => {
    expect(refLabel('talents', { id: 'beni', spec: 'sigmar' }, undefined, CATALOGUE)).toBe('Béni (Sigmar)');
    expect(refLabel('talents', { id: 'invocation', spec: 'manann' }, undefined, CATALOGUE)).toBe('Invocation (Manann)');
    expect(refLabel('talents', { id: 'magie-du-chaos', spec: 'tzeentch' }, undefined, CATALOGUE)).toBe('Magie du Chaos (Tzeentch)');
  });
});

describe('mage Bête — Focalisation ET Talent lanceur matchent un Sort Bête (domainId bete)', () => {
  const beteSpell = entreeDe('spells', 'sort-de-la-bete-temoin', CATALOGUE)!;

  it('le Sort se focalise au canal de son Domaine', () => {
    expect(canauxDuSort(mage(), beteSpell, CATALOGUE)).toEqual(['bete']);
  });

  it('la Focalisation (Ghur) [id bete] est trouvée pour un Sort Bête', () => {
    const c = mage({ skills: [{ id: 'focalisation', spec: 'bete', characteristic: 'force-mentale', advances: 5 }] as never });
    expect(focusSkillFor(c, beteSpell)).toBeTruthy();
    // Une Focalisation d'un AUTRE Vent (Aqshy → feu) ne matche pas un Sort Bête.
    const feuMage = mage({ skills: [{ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 5 }] as never });
    expect(focusSkillFor(feuMage, beteSpell)).toBeFalsy();
  });

  it('le Talent Magie des Arcanes (Bête) [id bete] rend le Sort Bête apprenable', () => {
    const c = mage({ talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }] });
    expect(eligibleTalent(c, beteSpell, CATALOGUE)).toBeTruthy();
    // Un mage d'un autre Domaine (Feu) ne peut pas l'apprendre.
    const feuMage = mage({ talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] });
    expect(eligibleTalent(feuMage, beteSpell, CATALOGUE)).toBeFalsy();
  });
});
