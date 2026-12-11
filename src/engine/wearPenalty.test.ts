import { describe, it, expect } from 'vitest';
import { wornArmourPenalty, wornSocialMod } from './wearPenalty';
import { testValue } from './skills';
import { candidatsDuGroupe } from './testDeGroupe';
import { qualitySocMod } from './qualities/dispatch';
import { totalEncumbrance } from './items';
import type { Combatant, QualityInstance } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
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
  return combattantDeTest({
    id: 'h', label: 'A', kind: 'heros',
    characteristics: { initiative: 40, agilite: 40, sociabilite: 40 },
    items: [{ uid: 'a1', label: 'Heaume', kind: 'armor', qualities, pa: 2, locs: ['tete'], enc: 2, equipped: true }],
  });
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
  const coiffe: NonNullable<Combatant['items']>[number] = {
    uid: 'a', label: 'Coiffe de mailles', kind: 'armor', qualities: [port('perception', -10)], enc: 2, equipped: true,
  };
  it('testValue soustrait la pénalité de Perception d’une coiffe équipée', () => {
    const c = combattantDeTest({ kind: 'heros', characteristics: { initiative: 40 }, items: [coiffe] });
    expect(testValue(c, { skill: { id: 'perception' } }, undefined, cat)).toBe(30);
  });
  it('la porte du Test de groupe propose le héros non armuré pour un Test de Perception', () => {
    const armure = combattantDeTest({ id: 'arm', kind: 'heros', characteristics: { initiative: 45 }, items: [coiffe] });
    const leste = combattantDeTest({ id: 'leste', kind: 'heros', characteristics: { initiative: 40 } });
    expect(candidatsDuGroupe([armure, leste], { skill: { id: 'perception' } }, {}, cat)!.propose.actor.id).toBe('leste');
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
  it('Laid pénalise le Charme et laisse la Perception intacte', () => {
    const c = mkWearer([q('laid')]);
    expect(testValue(c, { skill: { id: 'charme' } }, undefined, cat)).toBe(30);
    expect(testValue(c, { skill: { id: 'perception' } }, undefined, cat)).toBe(40);
  });
});

it('lit les deux pénalités d’équipement dans le catalogue du Test', () => {
  const livre = livreDe(cat);
  const qualites = livre['qualities.json'] ?? [];
  const privee = { id: 'defaut-prive', type: 'qualities', label: 'Défaut privé', polarite: 'defaut', subType: 'objet', source } as const;
  const a = catalogueDeTest({
    ...livre,
    'qualities.json': [...qualites, {
      ...privee, passive: [{ op: 'testMod', amount: -17, characteristic: 'sociabilite' }],
    }],
  });
  const b = catalogueDeTest({
    ...livre,
    'qualities.json': [...qualites, {
      ...privee, passive: [{ op: 'testMod', amount: -31, characteristic: 'sociabilite' }], capabilities: { beats: ['pratique'] },
    }],
  });
  const porteur = mkWearer([q(privee.id), q('pratique'), port('perception', -20)]);
  expect([a, b, a].map((catalogue) => [
    testValue(porteur, { characteristic: 'sociabilite' }, undefined, catalogue),
    testValue(porteur, { skill: { id: 'perception' } }, undefined, catalogue),
  ])).toEqual([[23, 30], [9, 20], [23, 30]]);
});

describe('Volumineux porté (garde — déjà câblé items.ts)', () => {
  it('une armure Volumineux portée vaut Enc 1 (LDB 60 l.62)', () => {
    const c = { items: [{ uid: 'a', name: 'Plastron lourd', kind: 'armor', qualities: [q('volumineux')], enc: 3, equipped: true }] } as unknown as Combatant;
    expect(totalEncumbrance(c, cat)).toBe(1);
  });
});
