import { describe, it, expect } from 'vitest';
import {
  offHandPenalty, attackModesFor, sourceDeLaCapacite,
  contreSurDefenseGagnee, talentDamageBonus, traitEncumbranceFactor,
} from './dispatch';
import { slugId } from '../../data/schemas/slug';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, Weapon } from '../types';
import { penaliteDeMainSecondaire } from '../combat';
import { combattantDeTest } from '../combattantDeTest.testkit';

const mk = (talents: { name: string; times: number }[]): Combatant =>
  (combattantDeTest({ id: 'c', label: 'X', camp: 'groupe', talents: talents.map((t) => ({ talentId: slugId(t.name), times: t.times })), skills: [] }));

const source = { book: 'livre-de-base', page: 145 } as const;
const talent = { type: 'talents', max: 2, test: null, source } as const;
const catalogueDesTalents = catalogueDeTest({
  'talents.json': [
    { ...talent, id: 'ambidextre', label: 'Ambidextre', combat: { offHandPenalty: { perLevel: 10, zeroAt: 2 } } },
    { ...talent, id: 'maniement-de-deux-armes', label: 'Maniement de deux armes', combat: { attackModes: ['dual-wield'] } },
    { ...talent, id: 'diction-instinctive', label: 'Diction instinctive', combat: { castNoMiscastOnDouble: true } },
    { ...talent, id: 'harmonisation-aethyrique', label: 'Harmonisation aethyrique', combat: { focusNoMiscastOnDouble: true } },
  ],
});

describe('offHandPenalty (registre de capacités)', () => {
  it('sans Ambidextre : -20 (LDB 14 l.78)', () => {
    expect(offHandPenalty(mk([]), -20, catalogueDesTalents)).toBe(-20);
  });
  it('Ambidextre 1x : -10 (LDB 10 l.50)', () => {
    expect(offHandPenalty(mk([{ name: 'Ambidextre', times: 1 }]), -20, catalogueDesTalents)).toBe(-10);
  });
  it('Ambidextre 2x : 0', () => {
    expect(offHandPenalty(mk([{ name: 'Ambidextre', times: 2 }]), -20, catalogueDesTalents)).toBe(0);
  });
  it('insensible a la casse du nom de talent', () => {
    expect(offHandPenalty(mk([{ name: 'ambidextre', times: 1 }]), -20, catalogueDesTalents)).toBe(-10);
  });
});

describe('attackModesFor (registre de capacités)', () => {
  it('héros avec Maniement de deux armes → contient "dual-wield" (LDB 10 l.763-769)', () => {
    expect(attackModesFor(mk([{ name: 'Maniement de deux armes', times: 1 }]), catalogueDesTalents)).toContain('dual-wield');
  });
  it('sans le talent → vide', () => {
    expect(attackModesFor(mk([]), catalogueDesTalents)).toEqual([]);
  });
});

describe('sourceDeLaCapacite : l’entité qui porte une capacité de combat, par clé (LDB 10 l.342, l.554)', () => {
  it('chaque porteur rend son Talent pour sa seule capacité ; sans Talent, aucune entité', () => {
    const diction = mk([{ name: 'Diction instinctive', times: 1 }]);
    const harmonie = mk([{ name: 'Harmonisation aethyrique', times: 1 }]);
    expect([diction, harmonie, mk([])].map((c) => [
      sourceDeLaCapacite(c, 'castNoMiscastOnDouble', catalogueDesTalents),
      sourceDeLaCapacite(c, 'focusNoMiscastOnDouble', catalogueDesTalents),
    ])).toEqual([
      [{ kind: 'talent', id: 'diction-instinctive' }, undefined],
      [undefined, { kind: 'talent', id: 'harmonisation-aethyrique' }],
      [undefined, undefined],
    ]);
  });
});

describe('penaliteDeMainSecondaire : la valeur que l’attaque applique et que la fiche affiche', () => {
  it('sans Ambidextre −20 ; Ambidextre 1× −10 ; 2× 0 (LDB 14 l.78 ; LDB 10)', () => {
    expect(penaliteDeMainSecondaire(mk([]))).toMatchObject({ value: -20 });
    expect(penaliteDeMainSecondaire(mk([{ name: 'Ambidextre', times: 1 }]))).toMatchObject({ value: -10 });
    expect(penaliteDeMainSecondaire(mk([{ name: 'Ambidextre', times: 2 }]))).toBeNull();
  });
});

it('résout le Talent, le Trait et la qualité de Parade sous le même catalogue privé', () => {
  const idTalent = 'riposte-du-temoin';
  const idTrait = 'trait-de-charge-du-temoin';
  const idQualite = 'rapide-du-temoin';
  const livre = (actif: boolean) => catalogueDeTest({
    'talents.json': [{
      ...talent, id: idTalent, label: 'Riposte du témoin',
      combat: { ...(actif ? { degatsEnPlus: [{ canal: 'melee', damage: 1 }] } : {}), counterOnDefenseWin: true, counterRequiresFastParry: true, counterDeclaredPerLevel: true },
    }],
    'traits.json': [{
      id: idTrait, type: 'traits', label: 'Encombrement du témoin', source,
      capabilities: actif ? { encumbranceFactor: 3 } : {},
    }],
    'qualities.json': [{
      id: idQualite, type: 'qualities', label: 'Rapide du témoin', polarite: 'atout', subType: 'objet', source,
      capabilities: actif ? { fastStrike: true } : {},
    }],
  });
  const a = livre(true);
  const b = livre(false);
  const c: Combatant = { ...mk([]), talents: [{ talentId: idTalent, times: 2 }], traits: [{ id: idTrait }] };
  const arme: Weapon = {
    label: 'Lame du témoin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true },
    qualities: [{ id: idQualite }],
  };
  const lire = (cat: typeof a) => [
    talentDamageBonus(c, arme, { charge: false, visee: false, avantage: false }, cat),
    contreSurDefenseGagnee(c, arme, cat),
    traitEncumbranceFactor(c, cat),
  ];
  const avec = [2, { choisie: true, plafond: 2 }, 3];
  expect([lire(a), lire(b), lire(a)]).toEqual([avec, [0, null, 1], avec]);
});
