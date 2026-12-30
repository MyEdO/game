import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { effectiveWeaponDamage } from './weaponDamage';
import { mainsNuesDe, recomputeLoadout } from './items/armesDuPorteur';
import { itemFromGive } from './items/don';
import type { TrappingData } from '../data';
import { estMagique } from './qualities/dispatch';
import { applyOps } from './ops';
import { opSansObjet } from './ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { endOfRound } from './conditions';
import { runPureFlowLines } from '../noyau/combat/flowEval';
import type { Combatant, ItemInstance, Weapon } from './types';
import { reecrireFlow } from './marcheDuFlux';
import { type FlowTest, type TriggeredEffect, type Flow } from './flowCore';
import { resoudreFlowTest } from './decisionDuTest';
import { easeDifficulty } from './tests';
import { TAILLES_DOSEES } from './tailles.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

/** Construit un `TriggeredEffect` onHit→victim portant `ops` (forme unifiée des onHit d'arme). */
const onHitFlow = (ops: unknown[]): TriggeredEffect =>
  ({ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'victim', ops } as never } });

/**
 * Enchantement d'arme (op `augmentWeapon`) : B. de Droiture (Magique), Marteau ardent de Sigmar
 * (Magique, +BSoc, En flammes + À Terre à la touche), Épée ardente de Rhuin (+6, Percutante, En
 * flammes), Épée de justice (bypass + Test gaté). L'enchantement vit SUR L'ARME (`ItemInstance.enchants`)
 * et est replié dans l'arme active par `recomputeLoadout` → `c.weapons[0]` est déjà enchantée
 * (visible partout ET appliquée à la résolution). À l'expiration, l'enchant est retiré de l'objet.
 */
const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'X', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 45 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

/** Arme NUE pour les comparaisons de mitigation (non enchantée). */
const sword = (): Weapon => ({ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', range: null, qualities: [] });

const weaponItem = (uid: string, name: string): ItemInstance =>
  ({ uid, label: name, kind: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', range: null, qualities: [], enc: 1, equipped: true });

/** Combattant tenant une arme dans son set actif (l'op enchante l'arme TENUE). */
const wielder = (item: ItemInstance, p: Partial<Combatant> = {}): Combatant => {
  const c = dummy({ items: [item], loadouts: [{ id: 'lo', main: item.uid }], activeLoadoutId: 'lo', ...p });
  recomputeLoadout(c);
  return c;
};
const heldEnchants = (c: Combatant) => (c.items ?? []).find((i) => i.uid === 'w')?.enchants;

describe('augmentWeapon — enchantement porté par l’arme, replié dans c.weapons', () => {
  /** LDB 42 l.139-145 ; LDB 43 l.246-252/281 ; AA 51 l.37/45, AA 57 l.36, AA 58 l.15-21 */
  it.each([
    ['hache', 'morsure-de-l-hiver', true],
    ['brise_epee', 'epee-de-justice', false],
    ['rapiere', 'epee-de-justice', true],
    ['pique', 'lance-de-myrmidia', true],
    ['pique_armes', 'lance-de-myrmidia', false],
    ['pertuisane', 'lance-de-myrmidia', false],
    ['hallebarde', 'lance-de-myrmidia', false],
    ['hallebarde', 'morsure-de-l-hiver', false],
  ] as const)('forme %s sous %s → enchantement %s', (forme, miracle, admis) => {
    const arme: TrappingData = {
      id: 'arme-a-enchanter', label: 'Pertuisane', categorie: 'melee', subType: { id: 'armes-d-hast' },
      shape: { id: forme }, damage: { plusBF: true, flat: 4 }, availability: null, qualities: [],
      price: null, source: { book: 'aux-armes', page: 97 },
    };
    const item = structuredClone(itemFromGive({ trappingId: arme.id, qualities: ['empaleuse', 'taillade'] }, idsDeTest, undefined,
      (id) => id === arme.id ? arme : undefined));
    const c = wielder(item);
    const enchantements = {
      'lance-de-myrmidia': { requiresWeapon: ['pique', 'pertuisane_lance'], addQualities: ['percutante', 'magique'] },
      'morsure-de-l-hiver': { requiresWeapon: ['hache'], addQualities: ['magique'] },
      'epee-de-justice': { requiresWeapon: ['rapiere'], addQualities: ['magique'] },
    } satisfies Record<string, Pick<Extract<GameOp, { op: 'augmentWeapon' }>, 'requiresWeapon' | 'addQualities'>>;
    const enchantement = enchantements[miracle];
    expect(c.weapons[0]?.uid).toBe(item.uid);
    expect(opSansObjet(c, { op: 'augmentWeapon', ...enchantement }, {})).toEqual(admis ? null : { op: 'augmentWeapon' });
    applyOps(c, [{ op: 'augmentWeapon', ...enchantement }], { auteurId: null,
      idNeuf: idsDeTest, label: miracle, defaultDurationRounds: 4,
    });
    expect(item.enchants?.map((e) => e.addQualities) ?? []).toEqual(admis ? [enchantement.addQualities] : []);
    expect(c.weapons[0]?.qualities.map((q) => q.id)).toEqual([
      'empaleuse', 'taillade', ...(admis ? enchantement.addQualities : []),
    ]);
  });

  it('B. de Droiture : l’arme tenue devient Magique (estMagique → touche l’Éthéré), objet non muté', () => {
    const c = wielder(weaponItem('w', 'Épée'));
    applyOps(c, [{ op: 'augmentWeapon', addQualities: ['magique'] }], { auteurId: null, idNeuf: idsDeTest, label: 'Bénédiction de Droiture', defaultDurationRounds: 6 });
    expect(estMagique(c.weapons[0])).toBe(true); // arme active enchantée
    expect(heldEnchants(c)).toHaveLength(1); // l'enchant vit sur l'OBJET
    expect(c.items![0].qualities).toEqual([]); // les qualités de base de l'objet ne sont pas mutées
  });

  it('Marteau ardent : +BSoc Dégâts (du PRÊTRE) + Magique + En flammes/À Terre à la touche', () => {
    const priest = dummy({}); // BSoc 4
    const fighter = wielder(weaponItem('w', 'Épée'), { id: 'f' });
    applyOps(fighter, [{
      op: 'augmentWeapon', addQualities: ['magique'], damageBonus: { bonusOf: 'sociabilite' },
      onHitEffects: [onHitFlow([{ op: 'condition', id: { id: 'en-flammes' } }, { op: 'condition', id: { id: 'a-terre' } }])],
    }], { auteurId: priest.id, idNeuf: idsDeTest, label: 'Marteau ardent de Sigmar', caster: priest, defaultDurationRounds: 4 });
    expect(effectiveWeaponDamage(fighter.weapons[0], { bf: 3, passif: 0 })).toBe(3 + 4 + 4); // BF 3 + arme 4 + BSoc 4 du prêtre
    expect(estMagique(fighter.weapons[0])).toBe(true);
    // L'onHit est replié sur l'arme (weapon.onHitEffects) ; exécuté par le dispatcher → 2 États sur la cible.
    const victim = dummy({ id: 'v' });
    runPureFlowLines(victim, fighter, fighter.weapons[0].onHitEffects![0].flow, { auteurId: null, idNeuf: idsDeTest });
    expect(victim.conditions.map((c) => c.id).sort()).toEqual(['en-flammes', 'a-terre'].sort());
  });

  it('Épée ardente de Rhuin : +6 et Percutante s’apposent, et l’enchantement EXPIRE (objet nettoyé)', () => {
    const c = wielder(weaponItem('w', 'Épée'));
    applyOps(c, [{ op: 'augmentWeapon', addQualities: ['percutante'], damageBonus: 6, onHitEffects: [onHitFlow([{ op: 'condition', id: { id: 'en-flammes' } }])] }], { auteurId: null, idNeuf: idsDeTest, label: 'Épée ardente de Rhuin', defaultDurationRounds: 1,
    });
    expect(c.weapons[0].qualities.some((q) => q.id === 'percutante')).toBe(true);
    expect(effectiveWeaponDamage(c.weapons[0], { bf: 3, passif: 0 })).toBe(3 + 4 + 6);
    endOfRound(c, idsDeTest); // Round écoulé → dissipation
    expect(c.weapons[0].qualities.some((q) => q.id === 'percutante')).toBe(false);
    expect(effectiveWeaponDamage(c.weapons[0], { bf: 3, passif: 0 })).toBe(3 + 4);
    expect(heldEnchants(c)).toBeUndefined(); // enchant retiré de l'objet
  });

  it.each([['épée', 4], ['lourde', 9]] as const)('les Dégâts de l’enchantement remplacent ceux de l’arme (%s), le bonus s’y ajoute : CRB 071 l.195', (_nom, flat) => {
    const c = wielder({ ...weaponItem('w', 'Épée'), damage: { plusBF: true, flat } } as never);
    applyOps(c, [{ op: 'augmentWeapon', damage: 6 }], { auteurId: null, idNeuf: idsDeTest, label: 'Lame', defaultDurationRounds: 1 });
    expect(effectiveWeaponDamage(c.weapons[0], { bf: 3, passif: 0 })).toBe(3 + 6);
    applyOps(c, [{ op: 'augmentWeapon', damageBonus: 2 }], { auteurId: null, idNeuf: idsDeTest, label: 'Autre', defaultDurationRounds: 1 });
    expect(effectiveWeaponDamage(c.weapons[0], { bf: 3, passif: 0 })).toBe(3 + 6 + 2);
    endOfRound(c, idsDeTest);
    expect(effectiveWeaponDamage(c.weapons[0], { bf: 3, passif: 0 })).toBe(3 + flat);
  });

  it('Épée de justice : bypass « all » lie l’ÉPÉE tenue (requiresWeapon) ; un marteau tenu → fizzle', async () => {
    const { woundsFromHit } = await import('./combat');
    const c = wielder({ ...itemFromGive({ trappingId: 'arme-simple' }, idsDeTest), uid: 'w' });
    applyOps(c, [{ op: 'augmentWeapon', requiresWeapon: ['epee'], addQualities: ['magique'], bypass: 'all' }], { auteurId: null, idNeuf: idsDeTest, label: 'Épée de justice', defaultDurationRounds: 4 });
    expect(c.weapons[0].bypass).toBe('all'); // épée tenue → enchantée
    const hammerGuy = wielder({ ...itemFromGive({ trappingId: 'marteau-de-guerre' }, idsDeTest), uid: 'w' }, { id: 'h' });
    applyOps(hammerGuy, [{ op: 'augmentWeapon', requiresWeapon: ['epee'], addQualities: ['magique'], bypass: 'all' }], { auteurId: null, idNeuf: idsDeTest, label: 'Épée de justice', defaultDurationRounds: 4 });
    expect(hammerGuy.weapons[0].bypass).toBeUndefined(); // pas d'épée tenue → fizzle
    expect(heldEnchants(hammerGuy)).toBeUndefined();
    const armored = dummy({ armour: { tete: 0, brasG: 0, brasD: 0, corps: 5, jambeG: 0, jambeD: 0 } }); // 5 PA corps, BE 3
    expect(woundsFromHit(sword(), armored, 'corps', 12, 0, 1, undefined)).toBe(12 - 3 - 5); // arme nue : −BE −PA
    expect(woundsFromHit(c.weapons[0], armored, 'corps', 12, 0, 1, undefined)).toBe(12 - 3); // épée enchantée : ignore les 5 PA
  });

  it('Épée de justice : onHit porte un NŒUD FLOW `test` GATÉ par le Groupe « Criminel » (Inconscient sur échec)', () => {
    // Le Test « à la touche » de l'Épée de justice est un nœud de STRUCTURE Flow `{kind:'test'}`, gaté
    // par `onlyGroups:['criminel']` sur le FlowTest. L'enchant
    // doit PORTER ce nœud sur l'arme active. La RÉSOLUTION cadence-aware du gate `onlyGroups` (no-op si la
    // victime n'est pas du Groupe) est couverte par `engine/decisionDuTest.test.ts` (`resoudreFlowTest`).
    const justiceTest: Flow = {
      kind: 'test',
      test: { skill: { id: 'resistance' }, difficulty: 'accessible', onlyGroups: ['criminel'] },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'inconscient' } }] } },
    };
    const c = wielder(weaponItem('w', 'Épée'));
    applyOps(c, [{
      op: 'augmentWeapon', addQualities: ['magique'],
      onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: justiceTest }],
    }], { auteurId: null, idNeuf: idsDeTest, label: 'Épée de justice', defaultDurationRounds: 4 });
    const node = c.weapons[0].onHitEffects![0].flow;
    expect(node.kind).toBe('test');
    if (node.kind === 'test') {
      expect(node.test.skill).toEqual({ id: 'resistance' });
      expect(node.test.onlyGroups).toEqual(['criminel']); // gate porté par le FlowTest
    }
    endOfRound(c, idsDeTest); endOfRound(c, idsDeTest); endOfRound(c, idsDeTest); endOfRound(c, idsDeTest);
    expect(heldEnchants(c)).toBeUndefined(); // dissipé avec l'enchantement
  });
});

describe('augmentWeapon — doses d’un même poison sur une lame (CRB 040 l.11)', () => {
  const cat = catalogueDeTest({ coeur: '5e', 'sizes.json': TAILLES_DOSEES, 'trappings.json': [MAINS_NUES_DE_TEST] });
  const resister: FlowTest = { characteristic: 'endurance', skill: { id: 'resistance' }, difficulty: 'intermediaire', menace: 'poison' };
  const poison: GameOp = { op: 'augmentWeapon', onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: {
    kind: 'si', condition: { kind: 'woundsDealt', op: '>', value: 0 },
    alors: { kind: 'test', test: resister, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } },
  } }] };
  const enduire = (c: Combatant, id: string) => applyOps(c, [poison], {
    auteurId: null, idNeuf: idsDeTest, label: id, source: { kind: 'objet', id }, defaultDurationRounds: 4, catalogue: cat,
  });
  /** Les Tests que l'arme qui frappe impose à la touche. */
  const testsDe = (c: Combatant): FlowTest[] => c.weapons.flatMap((x) => (x.onHitEffects ?? []).flatMap((e) => {
    const tests: FlowTest[] = [];
    reecrireFlow(e.flow, (n) => { if (n.kind === 'test') tests.push(n.test); return n; });
    return tests;
  }));

  it('le même poison deux fois : un enchant, un Test, une dose de plus', () => {
    const c = wielder(weaponItem('w', 'Épée'));
    enduire(c, 'venin-de-test');
    enduire(c, 'venin-de-test');
    expect(heldEnchants(c)).toHaveLength(1);
    const tests = testsDe(c);
    expect(tests).toHaveLength(1);
    expect(resoudreFlowTest(tests[0], { cc: { flags: {}, gameTime: 0 }, catalogue: cat, sujet: dummy() }).difficulty).toBe(easeDifficulty('intermediaire', -1));
  });

  it('la lame passée à un autre porteur garde ses doses : la suivante s’y ajoute', () => {
    const lame = weaponItem('w', 'Épée');
    enduire(wielder(lame), 'venin-de-test');
    const autre = wielder(lame);
    enduire(autre, 'venin-de-test');
    expect(testsDe(autre).map((t) => t.doses)).toEqual([2]);
  });

  it('deux poisons : deux enchants, chacun d’une dose', () => {
    const c = wielder(weaponItem('w', 'Épée'));
    enduire(c, 'venin-de-test');
    enduire(c, 'autre-venin-de-test');
    expect(heldEnchants(c)).toHaveLength(2);
    expect(testsDe(c).map((t) => t.doses)).toEqual([undefined, undefined]);
  });
});

it('un Talent qui altère les armes chiffre la sévérité de ses Critiques sur son porteur', () => {
  const cat = catalogueDeTest({
    'trappings.json': [MAINS_NUES_DE_TEST],
    'talents.json': [{
      id: 'main-funeste-de-test', label: 'Main funeste', type: 'talents', max: 1, test: null,
      source: { book: 'livre-de-base', page: 144 },
      passive: [{ op: 'augmentWeapon', severiteDesCritiques: { bonusOf: 'sociabilite' } }],
    }],
  });
  const c = dummy({ talents: [{ talentId: 'main-funeste-de-test', times: 1 }] });
  recomputeLoadout(c, cat);
  expect(mainsNuesDe(c, cat).severiteDesCritiques).toBe(4);
});
