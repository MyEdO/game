import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant, Weapon } from './types';
import { skillAdvantageCap, combatAdvantageSkills, combatSubstitute, fearsBy } from './skillCombatApps';
import { defenseValue, defenseModifiers, rollMeleeDefender, finishMelee, type ModLine } from './combat';
import { skillBaseValue } from './skills';
import { makeRNG } from './dice';
import { ligneDe } from './modLine.testkit';
import { refDeRegle } from './reglesChiffrees';
import { RULE_REF } from './ruleRefs';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { drFixe, verdictFixe } from './tests.testkit';
import { LIVRE_DES_COMPETENCES } from './competencesDeTest.testkit';

const cat = catalogueDeTest({
  ...LIVRE_DES_COMPETENCES,
  'localisation.json': {
    id: 'localisation', type: 'localisation', label: 'Localisation de test', source: { book: 'livre-de-base', page: 159 },
    personnage: { shapes: { humanoide: [{ min: 1, max: 100, loc: 'corps' }] } },
    navire: { source: { book: 'livre-de-base', page: 159 }, entries: [] },
    'navire-fluvial': { source: { book: 'livre-de-base', page: 159 }, entries: [] },
  },
  'reglesOptionnelles.json': [
    ...LIVRE_DES_COMPETENCES['reglesOptionnelles.json'], ...REGLES_DES_FLUX,
    { id: 'combat-longueur-arme', type: 'reglesOptionnelles', label: 'Longueur d’arme',
      ref: 'LDB 62 l.172', group: 'Combat', kind: 'flag', default: false, coeur: '4e' },
    { id: 'combat-plafond-bonus-difficulte', type: 'reglesOptionnelles', label: 'Plafond des bonus de Difficulté',
      ref: 'LDB 14 l.95', group: 'Combat', kind: 'param', default: 60, min: 0, max: 100 },
    { id: 'combat-plafond-malus-difficulte', type: 'reglesOptionnelles', label: 'Plafond des malus de Difficulté',
      ref: 'LDB 14 l.95', group: 'Combat', kind: 'param', default: 30, min: 0, max: 100 },
  ],
});

function mk(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'a', name: 'A', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 45, 'force-mentale': 30, sociabilite: 38 },
    conditions: [], activeEffects: [], skills: [], talents: [], traits: [], psychState: [],
    weapons: [], armour: [], wounds: blessuresDeBase(10), advantage: elanFixe(0),
    ...over,
  }) as unknown as Combatant;
}

describe('Applications de combat — cumuler l’Avantage (LDB 09 l.305-308)', () => {
  it('Intuition (base) : plafond = Bonus d’Intelligence (Int 45 → 4)', () => {
    const c = mk();
    expect(skillAdvantageCap(c, 'intuition', cat)).toBe(4); // Base : possédée sans Augmentation
  });
  it('Prière (avancée) : plafond = Bonus de Sociabilité, mais SEULEMENT si possédée', () => {
    const sansPriere = mk();
    expect(skillAdvantageCap(sansPriere, 'priere', cat)).toBe(0); // avancée non prise → 0
    const avecPriere = mk({ skills: [{ id: 'priere', advances: 5 } as never] });
    expect(skillAdvantageCap(avecPriere, 'priere', cat)).toBe(3); // Bonus Soc 38 → 3
  });
  it('une Compétence sans application « Avantage » → 0', () => {
    expect(skillAdvantageCap(mk(), 'corps-a-corps', cat)).toBe(0);
  });
  it('combatAdvantageSkills liste les Compétences possédées éligibles, Compétences de base non inscrites comprises', () => {
    const c = mk({ skills: [{ id: 'savoir', advances: 2 } as never] });
    const ids = combatAdvantageSkills(c, cat).map((s) => s.skillId).sort();
    expect(ids).toEqual(['intuition', 'savoir', 'survie-en-exterieur']);
  });
});

describe('Applications de combat — substitution sociale (LDB 09 l.204-207, l.287)', () => {
  const defender = () => mk({ id: 'def', skills: [{ id: 'intimidation', advances: 4 } as never, { id: 'dressage', spec: 'chien', advances: 4 } as never] });
  /** L'adversaire qui a Peur de `def` : par un Trait (sans cause), ou par l'action `cause` de `def`. */
  const attacker = (...peurs: (string | undefined)[]) => mk({
    id: 'atk',
    psychState: peurs.map((cause) => ({ type: 'peur', sourceId: 'def', indice: 2, calmeDR: 0, ...(cause ? { cause } : {}) }) as never),
  });

  it('`fearsBy` : une Peur sourcée par le personnage, de l’action nommée quand elle l’est', () => {
    expect([fearsBy(attacker(undefined), defender()), fearsBy(attacker(), defender())]).toEqual([true, false]);
    expect([fearsBy(attacker('dresser'), defender(), 'dresser'), fearsBy(attacker(undefined), defender(), 'dresser'), fearsBy(attacker('intimider'), defender(), 'dresser')]).toEqual([true, false, false]);
  });
  it('Intimidation substitue Corps à corps face à qui a peur du personnage, quelle qu’en soit la cause (LDB 09 l.287)', () => {
    for (const cause of [undefined, 'intimider']) expect(combatSubstitute(defender(), attacker(cause), 'defense', cat)?.skillId, String(cause)).toBe('intimidation');
    expect(combatSubstitute(defender(), attacker(undefined), 'defense', cat)?.value).toBe(44); // F 40 + 4 Augmentations
  });
  it('Dressage ne substitue que contre la cible à qui Dresser a instillé la peur (LDB 09 l.204-207)', () => {
    const dresseur = () => mk({ id: 'def', skills: [{ id: 'dressage', spec: 'chien', advances: 4 } as never] });
    expect(combatSubstitute(dresseur(), attacker('dresser'), 'defense', cat)?.skillId).toBe('dressage');
    expect(combatSubstitute(dresseur(), attacker(undefined), 'defense', cat)).toBeNull();
    expect(combatSubstitute(dresseur(), attacker('intimider'), 'defense', cat)).toBeNull();
  });
  it('pas de peur, ou pas la Compétence → pas de substitution', () => {
    expect(combatSubstitute(defender(), attacker(), 'defense', cat)).toBeNull();
    expect(combatSubstitute(mk({ id: 'def' }), attacker(undefined), 'defense', cat)).toBeNull();
  });
  it('la valeur de substitution == skillBaseValue (source UNIQUE offre==résolution)', () => {
    const d = defender();
    expect(combatSubstitute(d, attacker(undefined), 'defense', cat)!.value).toBe(skillBaseValue(d, { skill: { id: 'intimidation' } }, cat));
  });
});

describe('Mode de défense « social » branché dans le moteur (LDB 09 l.287)', () => {
  const fist: Weapon = { label: 'Mains nues', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] };
  const defender = () => mk({ id: 'def', weapons: [fist], skills: [{ id: 'intimidation', advances: 4 } as never], dualStrikeDefensePenalty: -10 });
  const attacker = () => mk({ id: 'atk', weapons: [fist], psychState: [{ type: 'peur', sourceId: 'def', indice: 2, calmeDR: 0 } as never] });

  it('defenseValue(social) renvoie la base sociale fournie, pas Corps à corps ni Agilité', () => {
    expect(defenseValue(defender(), 'social', undefined, 44, cat)).toBe(44);
    expect(defenseValue(defender(), 'social', undefined, undefined, cat)).toBe(0);
  });
  it('defenseModifiers(social) : ni « Main secondaire », ni ligne de contexte de Parade ou d’Esquive, ni « Maniement deux armes »', () => {
    const contexte: ModLine = { label: 'Esquive en neige épaisse, dans l’eau ou en terrain difficile', value: -30, famille: 'circonstance', ref: refDeRegle('neige-eau-terrain-difficile') };
    const mods = defenseModifiers(defender(), 'social', { parade: [contexte], esquive: [contexte] }, defender().weapons[0], cat).mods;
    expect(ligneDe(mods, RULE_REF['combat-deux-armes'])).toBeUndefined();
    expect(ligneDe(mods, refDeRegle('main-secondaire'))).toBeUndefined();
    expect(ligneDe(mods, contexte.ref!)).toBeUndefined();
  });
  it('finishMelee(social) : le breakdown défenseur porte le libellé, la base et l’id de la Compétence', () => {
    const def = defender(); const atk = attacker();
    const sub = combatSubstitute(def, atk, 'defense', cat)!;
    const dRoll = rollMeleeDefender(def, 'social', makeRNG(1), undefined, undefined, atk.weapons[0], { base: sub.value, label: 'Intimidation', skillId: 'intimidation' }, cat);
    const aRoll = { roll: 55, target: 40, success: verdictFixe(false), sl: drFixe(-1), isDouble: false };
    const res = finishMelee(atk, def, atk.weapons[0], aRoll, dRoll, 'social', { rng: makeRNG(1595) }, undefined, [], undefined, undefined, undefined, false, { base: sub.value, label: 'Intimidation', skillId: 'intimidation' }, undefined, undefined, cat);
    expect(res.defenderDetail?.mode).toBe('social');
    expect(res.defenderDetail?.substituteSkillId).toBe('intimidation');
    expect(res.defenderDetail?.label).toBe('Intimidation');
    expect(res.defenderDetail?.base).toBe(sub.value); // = F + Augmentations d'Intimidation
  });
});

it('recalcule le plafond de la même compétence sous deux catalogues privés', () => {
  const selon = (cap: 'intelligence' | 'sociabilite') => catalogueDeTest({
    'skills.json': [{ id: 'intuition', type: 'skills', label: 'Intuition', characteristic: 'initiative', acces: 'base', source: { book: 'livre-de-base', page: 1 }, combatAdvantage: { cap } }],
  });
  const a = selon('intelligence');
  const b = selon('sociabilite');
  const c = mk();

  expect([a, b, a].map((sous) => combatAdvantageSkills(c, sous)[0]?.cap)).toEqual([4, 3, 4]);
});
