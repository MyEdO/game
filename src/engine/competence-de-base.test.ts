/** Une Compétence donnée par un Trait (op `competenceDeBase`) et la Compétence de combat d'une attaque naturelle.
 *  CRB 115 l.11, l.33, l.260, l.280, l.288 ; LDB 85 l.9 */
import { describe, it, expect } from 'vitest';
import { composer, bibliothequeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import { attackTestOf, combatBaseValue } from './modeDeCombat';
import { freeAttackWeapon } from './combat';
import { attaqueNaturelle } from './creatureAttacks';
import { drPassifs } from './porteeDUnTest';
import { focusSkillFor } from './magic';
import { type SpellLike } from './canauxDeMagie';
import { augmentationsDe, hasSkillAdvance, possesses, skillBaseValue, testValue } from './skills';
import { garanti } from '../lib/garanti';
import type { Combatant } from './types';

type Trait = NonNullable<LivreDeTest['traits.json']>[number];
type Manoeuvre = NonNullable<LivreDeTest['maneuvers.json']>[number];
const SOURCE = { book: 'livre-de-test', page: 1 };
const trait = (id: string, reste: Partial<Trait>): Trait => ({ id, type: 'traits', label: id, desc: 'Texte.', source: SOURCE, ...reste }) as Trait;
const PRIANT = trait('priant-de-test', { passive: [{ op: 'competenceDeBase', skill: { id: 'priere' }, augmentations: 10 }] });
const MAGE = trait('mage-de-test', { specsSource: 'arcaneDomains', passive: [{ op: 'competenceDeBase', skill: { id: 'focalisation', choix: true }, augmentations: 10 }] });
const FURTIF = trait('furtif-de-test', { passive: [{ op: 'competenceDeBase', skill: { id: 'discretion', spec: 'rurale' }, augmentations: 10 }] });
const NAGEUR = trait('nageur-de-test', { passive: [{ op: 'competenceDeBase', skill: { id: 'natation' } }, { op: 'testMod', skills: [{ id: 'natation' }], amount: 1, unite: 'dr' }] });
const CROC: Manoeuvre = {
  id: 'croc-de-test', type: 'maneuvers', label: 'Croc de test', kind: 'morsure', activation: 'free', coutEnAvantage: 1, stat: 'capacite-de-combat', defense: 'auto',
  ciblage: 'melee', effects: [], source: SOURCE, stake: 'Enjeu.', stakeForm: 'descripteur', rendu: null, subType: { id: 'bagarre' },
};
const MORDANT = trait('mordant-de-test', { indice: { label: 'Indice' }, attaque: true, bfInclus: true, grantsManeuvers: [{ id: CROC.id }], capabilities: { naturalWeapon: {} } } as Partial<Trait>);

const livre = livreDe(catalogueDuProcessus());
const CAT = catalogueDeTest({
  ...livre,
  'traits.json': [...(livre['traits.json'] ?? []), PRIANT, MAGE, FURTIF, NAGEUR, MORDANT],
  'maneuvers.json': [...(livre['maneuvers.json'] ?? []), CROC],
  'weaponGroups.json': (livre['weaponGroups.json'] ?? []).map((g) => (g.id === 'bagarre'
    ? { ...g, variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 361 }, couvertSansSpecialisation: true }] } : g)) as never,
});
const CAT5: Catalogue = composer(bibliothequeDe(CAT), { regles: CAT.composition.regles, coeur: '5e' });
const porteur = (id: string, over: SurchargeDeCombattant = {}): Combatant => combattantDeTest({ traits: [{ id }], characteristics: { sociabilite: 35, agilite: 40, 'force-mentale': 45 }, ...over });
const PRIERE = { skill: { id: 'priere' } } as const;

describe('Compétence donnée par un Trait (CRB 115 l.33, l.280, l.288)', () => {
  it('absente du profil, elle vaut la Caractéristique et ses Augmentations, et se possède ; sans le Trait, la Caractéristique nue', () => {
    const lit = (c: Combatant) => [skillBaseValue(c, PRIERE, CAT), testValue(c, PRIERE, undefined, CAT), possesses(c, PRIERE.skill, CAT), hasSkillAdvance(c, PRIERE.skill, CAT)];
    expect(lit(porteur(PRIANT.id))).toEqual([45, 45, true, true]);
    expect(lit(combattantDeTest({ characteristics: { sociabilite: 35 } }))).toEqual([35, 35, false, false]);
  });

  it('imprimée au profil, elle garde sa valeur', () => {
    const skills = [{ id: 'priere', characteristic: 'sociabilite' as const, advances: 5 }];
    expect(skillBaseValue(porteur(PRIANT.id, { skills }), PRIERE, CAT)).toBe(40);
  });

  it('une Spécialisation donnée ne vaut pas pour sa sœur', () => {
    const c = porteur(FURTIF.id);
    expect([augmentationsDe(c, { id: 'discretion', spec: 'rurale' }, CAT), augmentationsDe(c, { id: 'discretion', spec: 'urbaine' }, CAT)]).toEqual([10, 0]);
  });

  it('au choix, la Focalisation suit le Domaine que nomme l’instance, ou vaut pour tous sans lui', () => {
    const sort = (domaine: string): SpellLike => garanti(CAT['spells.json'].find((s) => s.domain?.id === domaine), domaine, 'sort') as SpellLike;
    const mage = (arg?: string) => porteur(MAGE.id, { traits: [{ id: MAGE.id, ...(arg ? { arg } : {}) }] });
    const specs = (c: Combatant) => [!!focusSkillFor(c, sort('feu'), CAT), !!focusSkillFor(c, sort('ombres'), CAT)];
    expect([specs(mage('feu')), specs(mage()), specs(combattantDeTest())]).toEqual([[true, false], [true, true], [false, false]]);
  });

  it('un Trait donne +1 DR aux Tests de sa Compétence, et à eux seuls (CRB 115 l.11)', () => {
    const c = porteur(NAGEUR.id);
    const dr = (id: string) => drPassifs(c, { skill: { id } }, CAT).map((l) => l.dr);
    expect([dr('natation'), dr('escalade')]).toEqual([[1], []]);
  });
});

describe('Compétence de combat d’une attaque naturelle (CRB 115 l.260 ; CRB 086 l.66)', () => {
  const gratuite = (c: Combatant) => freeAttackWeapon(garanti(attaqueNaturelle(c.traits ?? [], CROC.id, CAT5), CROC.id, 'attaque'), CAT5);
  const cac = (advances: number, spec?: string) => ({ id: 'corps-a-corps', characteristic: 'capacite-de-combat' as const, advances, ...(spec ? { spec } : {}) });
  const mordant = (skills: Combatant['skills']) => porteur(MORDANT.id, { traits: [{ id: MORDANT.id, value: 7 }], characteristics: { 'capacite-de-combat': 40 }, skills });

  it('une Morsure lit Corps à corps (Bagarre), pas (Base)', () => {
    const c = mordant([cac(5, 'base'), cac(20, 'bagarre')]);
    expect([attackTestOf(c, gratuite(c), 'melee', { cat: CAT5 }), combatBaseValue(c, 'melee', gratuite(c), { cat: CAT5 })])
      .toEqual([{ skill: { id: 'corps-a-corps', spec: 'bagarre' } }, 60]);
  });

  it('un Corps à corps imprimé sans Spécialisation vaut pour elle au cœur 5e, pas au cœur 4e', () => {
    const c = mordant([cac(20)]);
    expect([CAT5, CAT].map((cat) => combatBaseValue(c, 'melee', gratuite(c), { cat }))).toEqual([60, 40]);
  });

  it('les ajustements d’arme de l’instance s’appliquent à l’attaque gratuite (LDB 85 l.9)', () => {
    const c = porteur(MORDANT.id, { traits: [{ id: MORDANT.id, value: 7, profilDArme: { ajusteeAuPorteur: true } }] });
    const nue = porteur(MORDANT.id, { traits: [{ id: MORDANT.id, value: 7 }] });
    expect([gratuite(nue).sizeless, gratuite(c).sizeless, gratuite(c).damage]).toEqual([undefined, true, gratuite(nue).damage]);
  });
});
