import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, expect, it } from 'vitest';
import type { Combatant, ItemInstance } from './types';
import { hasActiveFlag, consumeActiveFlag } from './activeFlags';
import { applyOps, opSansObjet } from './ops';
import { hasCondition, combatTestPenalty, testStatePenalty, endOfRound, poserLEtat } from './conditions';
import { lanceDeuxFois } from './combatFeatures/dispatch';
import { findSpellById } from '../data';
import { spellOps } from './flowCore';
import { deFixe, desDuTest } from './dice.testkit';
import { ciblePsy } from './psych/ciblage';
import { contractDisease } from './disease';
import { effectivePsychTraits, isFrenzyCapable, sourceCombattant, targetedTrigger } from './psychology';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { campOf } from './relations';
import { issueDeMarge } from './issueDeTest';

/** Ops `on:'target'` d'un sort par label (les EFFETS vivent sur `SpellData.effects`, plus sur la spec). */
const opsOf = (id: string) => spellOps(findSpellById(id)?.effects, 'target');

function mk(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', name: 'Cobaye', kind: 'heros', size: 'moyenne', advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 },
    conditions: [], skills: [], talents: [], traits: [], groups: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    movement: 4, wounds: blessuresDeBase(12),
    ...over,
  }) as unknown as Combatant;
}

describe('activeFlags — drapeaux portés par un ActiveEffect (Jalon 2.6 L9)', () => {
  it('hasActiveFlag : faux sans effet, vrai avec un effet porteur', () => {
    const c = mk();
    expect(hasActiveFlag(c, 'freeReroll')).toBe(false);
    c.activeEffects = [{ label: 'Bénédiction de Chance', bonus: 0, duration: { scale: 'rounds', left: 6 }, freeReroll: true }];
    expect(hasActiveFlag(c, 'freeReroll')).toBe(true);
  });
  it('consumeActiveFlag : retire UNE instance et rend son label ; null si absent', () => {
    const c = mk();
    c.activeEffects = [
      { label: 'Bénédiction de Chance', bonus: 0, duration: { scale: 'rounds', left: 6 }, freeReroll: true },
      { label: 'Autre buff', bonus: 10, characteristic: 'capacite-de-combat', duration: { scale: 'rounds', left: 6 } },
    ];
    expect(consumeActiveFlag(c, 'freeReroll')).toBe('Bénédiction de Chance');
    expect(c.activeEffects).toHaveLength(1);
    expect(consumeActiveFlag(c, 'freeReroll')).toBeNull();
  });
});

describe("Endurance de l'anachorète — « ne subit aucune pénalité causée par les États » (LDB 42)", () => {
  it('combatTestPenalty : pénalités d’États annulées sous le drapeau (Sonné + Exténué)', () => {
    const c = mk();
    poserLEtat(c, 'sonne', 1, catalogueDuProcessus());
    poserLEtat(c, 'extenue', 2, catalogueDuProcessus());
    expect(combatTestPenalty(c)).toBe(-20);
    c.activeEffects = [{ label: 'Endurance de l’anachorète', bonus: 0, duration: { scale: 'rounds', left: 3 }, ignoreStatePenalties: true }];
    expect(combatTestPenalty(c)).toBe(0);
  });
  it('combatTestPenalty : l’aura Perturbante (trait, pas un État) n’est PAS annulée', () => {
    const c = mk();
    poserLEtat(c, 'sonne', 1, catalogueDuProcessus()); // −10, annulé par le drapeau
    c.passifsProjetes = [{ op: { op: 'testMod', amount: -20 }, src: { category: 'traits', id: 'perturbant' } }]; // aura projetée (aurasDuCombat) : trait, ≠ État
    c.activeEffects = [{ label: 'Endurance', bonus: 0, duration: { scale: 'rounds', left: 3 }, ignoreStatePenalties: true }];
    expect(combatTestPenalty(c)).toBe(-20); // l'aura survit au drapeau (Endurance de l'anachorète, LDB 42)
  });
  it('testStatePenalty : annulée sous le drapeau (Empoisonné, déplacement À Terre)', () => {
    const c = mk();
    poserLEtat(c, 'empoisonne', 1, catalogueDuProcessus(), { auteur: null });
    poserLEtat(c, 'a-terre', 1, catalogueDuProcessus());
    expect(testStatePenalty(c, 'athletisme')).toBe(-20);
    c.activeEffects = [{ label: 'Endurance', bonus: 0, duration: { scale: 'rounds', left: 3 }, ignoreStatePenalties: true }];
    expect(testStatePenalty(c, 'athletisme')).toBe(0);
  });
  it("op ignoreStatePenalties : pose l'effet actif à la durée du sort, et son fait", () => {
    const c = mk();
    const lines = applyOps(c, [{ op: 'ignoreStatePenalties' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Endurance de l’anachorète', defaultDurationRounds: 3 });
    expect(c.activeEffects?.[0]).toMatchObject({ label: 'Endurance de l’anachorète', ignoreStatePenalties: true, duration: { scale: 'rounds', left: 3 } });
    expect(faitsDe(lines)).toEqual([{ genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'ignoreStatePenalties' }, valeur: 1, duree: { rounds: 3 } }]);
  });
  it('effets curés : Endurance de l’anachorète porte l’op (plus de narrative seul)', () => {
    expect(opsOf('endurance-de-l-anachorete').some((o) => o.op === 'ignoreStatePenalties')).toBe(true);
  });
});

describe('Sommeil — « Si la cible possède un État À Terre, elle gagne Inconscient » (LDB 47 l.277)', () => {
  it('onlyIfCondition : cible À Terre → Inconscient pour la durée du sort (BFM du lanceur)', () => {
    const caster = mk({ id: 'w', label: 'Sorcier' });
    const target = mk({ id: 't', label: 'Cible' });
    poserLEtat(target, 'a-terre', 1, catalogueDuProcessus());
    applyOps(target, [{ op: 'condition', id: { id: 'inconscient' }, durationRounds: { bonusOf: 'force-mentale' }, onlyIfCondition: { id: 'a-terre' } }], { auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster, label: 'Sommeil' });
    expect(hasCondition(target, 'inconscient')).toBe(true);
    expect(target.conditions.find((x) => x.id === 'inconscient')?.roundsLeft).toBe(4); // BFM 40 → 4
  });
  it('onlyIfCondition : cible debout → PAS d’Inconscient ; unlessCondition pose À Terre à la place', () => {
    const caster = mk({ id: 'w' });
    const target = mk({ id: 't' });
    applyOps(target, [
      { op: 'condition', id: { id: 'inconscient' }, durationRounds: { bonusOf: 'force-mentale' }, onlyIfCondition: { id: 'a-terre' } },
      { op: 'condition', id: { id: 'a-terre' }, unlessCondition: { id: 'a-terre' } },
    ], { auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster, label: 'Sommeil' });
    expect(hasCondition(target, 'inconscient')).toBe(false);
    expect(hasCondition(target, 'a-terre')).toBe(true);
  });
  it('unlessCondition : cible déjà À Terre → l’op À Terre ne double pas l’État', () => {
    const caster = mk({ id: 'w' });
    const target = mk({ id: 't' });
    poserLEtat(target, 'a-terre', 1, catalogueDuProcessus());
    applyOps(target, [{ op: 'condition', id: { id: 'a-terre' }, unlessCondition: { id: 'a-terre' } }], { auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster, label: 'Sommeil' });
    expect(target.conditions.filter((x) => x.id === 'a-terre')).toHaveLength(1);
    expect(target.conditions.find((x) => x.id === 'a-terre')?.value).toBe(1);
  });
});

describe('Bénédiction de Sauvagerie — « deux lancers, choisissez le meilleur » (LDB 41)', () => {
  it('l’op critTwice fait lancer deux fois la sévérité des Critiques du porteur tant que l’effet dure', () => {
    const beni = mk({ id: 'b' });
    expect(lanceDeuxFois(beni, 'critique')).toBe(false);
    applyOps(beni, [{ op: 'critTwice' }], { auteurId: beni.id, idNeuf: idsDeTest, rng: desDuTest, caster: beni, label: 'Bénédiction', defaultDurationRounds: 6 });
    expect({ critique: lanceDeuxFois(beni, 'critique'), mutation: lanceDeuxFois(beni, 'mutation') }).toEqual({ critique: true, mutation: false });
  });
  it('effets curés : Bénédiction de Sauvagerie porte l’op critTwice', () => {
    expect(opsOf('benediction-de-sauvagerie').some((o) => o.op === 'critTwice')).toBe(true);
  });
  it('effets curés : Bénédiction de Chance porte l’op freeReroll', () => {
    expect(opsOf('benediction-de-chance').some((o) => o.op === 'freeReroll')).toBe(true);
  });
});

describe('Baume pour un esprit blessé — « Tous les Traits Psychologiques sont retirés pour la durée » (LDB 43 l.70)', () => {
  it('op suppressPsych : déplace psychTraits dans l’effet porteur et purge psychState', () => {
    const c = mk({
      psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }, { type: 'phobie', cible: ciblePsy.groupe('serpent'), indice: 1 }],
      psychState: [{ type: 'animosite', cible: ciblePsy.groupe('elfe'), active: true }],
    });
    const lines = applyOps(c, [{ op: 'suppressPsych' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Baume pour un esprit blessé', defaultDurationRounds: 9999, defaultUntilTime: 120 });
    expect(c.psychTraits).toEqual([]);
    expect(c.psychState).toEqual([]);
    const eff = c.activeEffects?.find((e) => e.suppressedPsych);
    expect(eff?.suppressedPsych).toHaveLength(2);
    expect(eff?.duration).toEqual({ scale: "clock", until: 120 });
    expect(faitsDe(lines)).toContainEqual(expect.objectContaining({ genre: 'effet', cible: c.id, op: { op: 'suppressPsych' } }));
  });
  it('expiration en fin de Round : les Traits psy suspendus sont restitués', () => {
    const c = mk({ psychTraits: [{ type: 'haine', cible: ciblePsy.groupe('skaven') }] });
    applyOps(c, [{ op: 'suppressPsych' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Baume', defaultDurationRounds: 1 });
    expect(c.psychTraits).toEqual([]);
    endOfRound(c, desDuTest, idsDeTest); // l'effet expire (1 round) → restitution
    expect(c.psychTraits).toEqual([{ type: 'haine', cible: ciblePsy.groupe('skaven') }]);
    expect(c.activeEffects?.some((e) => e.suppressedPsych)).toBe(false);
  });
  it('cible sans Trait psy : l’op est sans objet, `applyOps` la tait et ne pose aucun effet porteur', () => {
    const c = mk();
    expect(opSansObjet(c, { op: 'suppressPsych' }, {})).toEqual({ op: 'suppressPsych' });
    const lines = applyOps(c, [{ op: 'suppressPsych' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Baume', defaultDurationRounds: 3 });
    expect(c.activeEffects?.some((e) => e.suppressedPsych) ?? false).toBe(false);
    expect(lines).toEqual([]);
  });
  it('Traits psy DÉRIVÉS (Talent, maladie) : l’effet se pose, même vide, et les masque', () => {
    const dz = contractDisease('verole-cerebrale-a-taches-vertes', deFixe(1), { incubation: 0, duration: 1 })!;
    const c = mk({ talents: [{ talentId: 'haine', spec: 'peau-verte', times: 1 }], diseases: [dz] });
    const orque = sourceCombattant(mk({ id: 'orque', groups: ['peau-verte'] }));
    expect(effectivePsychTraits(c)).toContainEqual({ type: 'haine', cible: ciblePsy.groupe('peau-verte') });
    expect(effectivePsychTraits(c)).toContainEqual({ type: 'haine', cible: ciblePsy.groupe('vivant') });
    applyOps(c, [{ op: 'suppressPsych' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Baume', defaultDurationRounds: 3 });
    expect(c.activeEffects?.find((e) => e.suppressedPsych)?.suppressedPsych).toEqual([]);
    expect(effectivePsychTraits(c)).toEqual([]);
    expect(targetedTrigger(c, [orque])).toBeNull();
  });
  it('Frénésie, Talent ou Trait : plus de Frénésie possible sous l’effet', () => {
    for (const over of [{ talents: [{ talentId: 'frenesie', times: 1 }] }, { traits: [{ id: 'frenesie' }] }]) {
      const c = mk(over);
      expect(isFrenzyCapable(c)).toBe(true);
      applyOps(c, [{ op: 'suppressPsych' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Baume', defaultDurationRounds: 3 });
      expect(isFrenzyCapable(c)).toBe(false);
    }
  });
  it('Animosité masquée par l’Ivresse (ignoreAnimosity) : l’effet se pose et la retire de la fiche', () => {
    const c = mk({ psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('peau-verte') }] });
    c.activeEffects = [{ label: 'Ivresse', bonus: 0, duration: { scale: 'rounds', left: 1 }, ignoreAnimosity: true }];
    applyOps(c, [{ op: 'suppressPsych' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Baume', defaultDurationRounds: 3 });
    expect(c.psychTraits).toEqual([]);
    expect(c.activeEffects?.find((e) => e.suppressedPsych)?.suppressedPsych).toHaveLength(1);
  });
  it('effets curés : Baume porte l’op suppressPsych', () => {
    expect(opsOf('baume-pour-un-esprit-blesse').some((o) => o.op === 'suppressPsych')).toBe(true);
  });
});

describe("N'écoutez point la Sorcière — « −20 aux Tests de Langue (Magick) […] dans les (BSoc) mètres » (LDB 43 l.145)", () => {
  it('op castWard : pose l’aura au rayon BSoc, élargie de +BSoc par +2 DR', () => {
    const priest = mk({ id: 'p', characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 40 } as Combatant['characteristics'] });
    applyOps(priest, [
      { op: 'castWard', radius: { bonusOf: 'sociabilite' }, mod: -20, perSL: { every: 2, radiusFormula: { bonusOf: 'sociabilite' } } },
    ], { auteurId: priest.id, idNeuf: idsDeTest, rng: desDuTest, caster: priest, label: 'N’écoutez point la Sorcière', defaultDurationRounds: 4, issue: issueDeMarge(4) });
    const eff = priest.activeEffects?.find((e) => e.castWard);
    expect(eff?.castWard?.radiusMeters).toBe(4 + 2 * 4); // BSoc 4 + 2 paliers (+2 DR) × BSoc
    expect(eff?.duration).toEqual({ scale: "rounds", left: 4 });
  });
  it('sans DR excédentaire : rayon de base seul', () => {
    const priest = mk({ id: 'p', characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 40 } as Combatant['characteristics'] });
    applyOps(priest, [
      { op: 'castWard', radius: { bonusOf: 'sociabilite' }, mod: -20, perSL: { every: 2, radiusFormula: { bonusOf: 'sociabilite' } } },
    ], { auteurId: priest.id, idNeuf: idsDeTest, rng: desDuTest, caster: priest, label: 'N’écoutez point la Sorcière', defaultDurationRounds: 4, issue: issueDeMarge(0) });
    expect(priest.activeEffects?.find((e) => e.castWard)?.castWard?.radiusMeters).toBe(4);
  });
});

// LDB 47 l.238
describe('Putréfaction : le cuir porté perd 1 PA à une Localisation', () => {
  const leather = (over: Partial<ItemInstance> = {}): ItemInstance => ({
    uid: 'a1', name: 'Armure de cuir souple', subType: 'cuir-souple', kind: 'armor', pa: 1, locs: ['corps'], equipped: true, enc: 1, qualities: [], ...over,
  } as unknown as ItemInstance);
  it('endommage de 1 PA une pièce de cuir portée (et re-dérive l’armure)', () => {
    const c = mk({ items: [leather()] });
    const lines = applyOps(c, [{ op: 'damageArmour', material: 'cuir' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Putréfaction' });
    expect(c.items![0].usure).toEqual({ corps: 1 });
    expect(lines.map((e) => e.sorte), 'le fait est la seule voix de l’usure').toEqual(['fait']);
    expect(faitsDe(lines)).toEqual([{ genre: 'objet', cible: c.id, camp: campOf(c), objet: { armure: 'corps' }, valeur: -1, issue: 'usee' }]);
  });
  it('un objet nommé s’use, de toute matière, et lui seul (TOS 20 l.9)', () => {
    const c = mk({ items: [leather(), leather({ uid: 'a2', trappingId: 'heaume-elfe-noir', subType: 'plate', locs: ['tete'] } as Partial<ItemInstance>)] });
    const op = { op: 'damageArmour', objet: { id: 'heaume-elfe-noir' } } as const;
    applyOps(c, [op, op], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Usure' });
    expect(c.items!.map((i) => i.usure)).toEqual([undefined, { tete: 1 }]);
    expect(opSansObjet(c, op, {})).toEqual({ op: 'damageArmour' });
  });
  it('sans cuir porté : l’op est sans objet, `applyOps` la tait et n’endommage rien', () => {
    const c = mk();
    expect(opSansObjet(c, { op: 'damageArmour', material: 'cuir' }, {})).toEqual({ op: 'damageArmour' });
    const avant = JSON.stringify(c);
    expect(applyOps(c, [{ op: 'damageArmour', material: 'cuir' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Putréfaction' })).toEqual([]);
    expect(JSON.stringify(c)).toBe(avant);
  });
});
