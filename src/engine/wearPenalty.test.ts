import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { wornArmourPenalty, wornSocialMod } from './wearPenalty';
import { testValue } from './skills';
import { candidatsDuGroupe } from './testDeGroupe';
import { qualitySocMod } from './qualities/dispatch';
import { totalEncumbrance } from './items';
import type { Combatant, QualityInstance } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from './competencesDeTest.testkit';

const source = { book: 'livre-de-base', page: 292 } as const;
const cat = catalogueDeTest({
  ...LIVRE_DES_COMPETENCES,
  'qualities.json': [
    { id: 'pratique', type: 'qualities', label: 'Pratique', polarite: 'atout', subType: 'objet', source },
    { id: 'peu-fiable', type: 'qualities', label: 'Peu Fiable', polarite: 'defaut', subType: 'objet', source },
    { id: 'laid', type: 'qualities', label: 'Laid', polarite: 'defaut', subType: 'objet', source, passive: [{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }] },
    { id: 'precise', type: 'qualities', label: 'Précise', polarite: 'atout', subType: 'arme', source },
    { id: 'volumineux', type: 'qualities', label: 'Volumineux', polarite: 'defaut', subType: 'objet', source, capabilities: { encDelta: 1 } },
  ],
});

/** Pénalité de port `en-<skillId>` (LDB 63 l.12) : la forme structurée de la donnée d'armure. */
const port = (skill: string, value: number): QualityInstance => ({ id: `en-${skill}`, value });
const q = (id: string): QualityInstance => ({ id });

function mkWearer(qualities: QualityInstance[]): Combatant {
  return blessuresSurLeProfil({
    id: 'h', name: 'A', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 40, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [{ uid: 'a1', name: 'Heaume', kind: 'armor', qualities, pa: 2, locs: ['tete'], enc: 2, equipped: true }],
  }) as unknown as Combatant;
}

describe('wornArmourPenalty', () => {
  it('somme la pénalité de la compétence portée (Perception -20 sur un Heaume)', () => {
    expect(wornArmourPenalty(mkWearer([port('discretion', -10), port('perception', -20)]), 'perception', cat)).toBe(-20);
    expect(wornArmourPenalty(mkWearer([port('discretion', -10), port('perception', -20)]), 'discretion', cat)).toBe(-10);
  });
  it('ignore une pièce NON équipée', () => {
    const c = mkWearer([port('perception', -20)]);
    c.items![0].equipped = false;
    expect(wornArmourPenalty(c, 'perception', cat)).toBe(0);
  });
  it('Pratique réduit la pénalité d’un niveau (+10, plancher 0)', () => {
    expect(wornArmourPenalty(mkWearer([port('perception', -20), q('pratique')]), 'perception', cat)).toBe(-10);
    expect(wornArmourPenalty(mkWearer([port('discretion', -10), q('pratique')]), 'discretion', cat)).toBe(0);
  });
  it('Peu Fiable double la pénalité', () => {
    expect(wornArmourPenalty(mkWearer([port('discretion', -10), q('peu-fiable')]), 'discretion', cat)).toBe(-20);
  });
  it('la pénalité se lit par skillId stable, jamais par libellé', () => {
    expect(wornArmourPenalty(mkWearer([port('discretion', -10)]), 'discretion', cat)).toBe(-10);
    expect(wornArmourPenalty(mkWearer([port('discretion', -10)]), 'Discrétion', cat)).toBe(0);
  });
});

describe('testValue + port d’armure', () => {
  function hero(id: string, ag: number, items: unknown[]): Combatant {
    return blessuresSurLeProfil({
      id, name: id, kind: 'heros',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: ag, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
      skills: [{ id: 'discretion', characteristic: 'agilite', advances: 0 }], talents: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items,
    }) as unknown as Combatant;
  }
  it('testValue soustrait la pénalité de Discrétion d’une cotte équipée', () => {
    const c = hero('h1', 40, [{ uid: 'a', name: 'Cotte de mailles', kind: 'armor', qualities: [port('discretion', -10)], enc: 3, equipped: true }]);
    expect(testValue(c, { skill: { id: 'discretion' } }, undefined, cat)).toBe(30); // Ag 40 − 10
  });
  it('la porte du Test de groupe propose le héros NON armuré pour un Test de Discrétion', () => {
    const armure = hero('arm', 45, [{ uid: 'a', name: 'Cotte de mailles', kind: 'armor', qualities: [port('discretion', -10)], enc: 3, equipped: true }]); // 35
    const leste = hero('leste', 40, []); // 40
    expect(candidatsDuGroupe([armure, leste], { skill: { id: 'discretion' } }, {}, cat)!.propose.actor.id).toBe('leste');
  });
});

describe('qualitySocMod (Laid)', () => {
  it('somme socMod (Laid = -10 ; qualité sans socMod = 0)', () => {
    expect(qualitySocMod({ qualities: [q('laid')] }, cat)).toBe(-10);
    expect(qualitySocMod({ qualities: [q('precise')] }, cat)).toBe(0);
  });
});

describe('wornSocialMod', () => {
  it('somme les Laid ÉQUIPÉS (-10), ignore les non équipés', () => {
    const c = { items: [
      { uid: 'a', name: 'Heaume hideux', kind: 'armor', qualities: [q('laid')], enc: 2, equipped: true },
      { uid: 'b', name: 'Babiole', kind: 'misc', qualities: [q('laid')], enc: 0, equipped: false },
    ] } as unknown as Combatant;
    expect(wornSocialMod(c, cat)).toBe(-10);
  });
});

describe('testValue + Laid (Sociabilité)', () => {
  it('un objet Laid équipé impose -10 aux Tests Soc (caractéristique brute)', () => {
    const c = { characteristics: { sociabilite: 40 }, skills: [], items: [{ uid: 'a', name: 'X', kind: 'armor', qualities: [q('laid')], enc: 1, equipped: true }] } as unknown as Combatant;
    expect(testValue(c, { characteristic: 'sociabilite' }, undefined, cat)).toBe(30);
  });
  it('-10 sur une compétence Soc-based (Charme), rien sur une compétence non-Soc (Discrétion)', () => {
    const c = {
      characteristics: { sociabilite: 40, agilite: 40, force: 30, endurance: 30 }, // F/E requis : sinon maxEncumbrance = NaN → faux palier d'Encombrement
      skills: [{ id: 'charme', characteristic: 'sociabilite', advances: 0 }, { id: 'discretion', characteristic: 'agilite', advances: 0 }],
      items: [{ uid: 'a', name: 'X', kind: 'armor', qualities: [q('laid')], enc: 1, equipped: true }],
    } as unknown as Combatant;
    expect(testValue(c, { skill: { id: 'charme' } }, undefined, cat)).toBe(30); // Soc 40 − 10
    expect(testValue(c, { skill: { id: 'discretion' } }, undefined, cat)).toBe(40); // non-Soc, pas de pénalité d'armure → inchangé
  });
});

describe('Volumineux porté (garde — déjà câblé items.ts)', () => {
  it('une armure Volumineux portée vaut Enc 1 (LDB 60 l.62)', () => {
    const c = { items: [{ uid: 'a', name: 'Plastron lourd', kind: 'armor', qualities: [q('volumineux')], enc: 3, equipped: true }] } as unknown as Combatant;
    expect(totalEncumbrance(c, cat)).toBe(1);
  });
});
