/**
 * Les Dégâts en plus qu'un Talent donne sans condition comptent une fois dans une attaque imprimée, créature et bloc de
 * scène, au coup joué comme à l'espérance de l'IA (MyEdO/game#7793). LDB 85 l.35 ; LDB 10 l.283 ; LDB 11 l.95 ; LDB 76 l.9
 */
import { describe, expect, it } from 'vitest';
import { expectedDamage } from './aiSpellValue';
import { firedWeapon } from '../combat/arme';
import { creatureToCombatant, spawnEnemy, statblockDeLaCreature, statblockToCombatant } from './spawn';
import { type SpawnExtras } from './variantesDuProfil';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { CreatureData } from '../../data/schemas/creatures.types';
import { creatureAttacks } from '../../engine/creatureAttacks';
import { freeAttackWeapon } from '../../engine/combat';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { drFixe, verdictFixe } from '../../engine/tests.testkit';
import { CHAR_KEYS, type Combatant, type Weapon } from '../../engine/types';
import { tableTotale } from '../../lib/tableTotale';
import { sourceDeLaGraine } from '../rollSeam';
import { poserLInventaire } from '../../engine/items/pose';
import { resolveMeleePassive } from '../../engine/attaqueSansOpposition';

const COGNEUR = 'cogneur-de-test';
const TIREUR = 'tireur-de-test';
const CHARGEUR = 'chargeur-de-test';
const source = { book: 'livre-de-base', page: 1 };
const talent = (id: string, degatsEnPlus: object) => ({ id, type: 'talents', label: id, source, max: 9, test: null, combat: { degatsEnPlus: [degatsEnPlus] } });
const arme = (id: string, categorie: 'melee' | 'distance', damage: object | null) => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie, subType: { id: categorie === 'melee' ? 'base' : 'arc' }, availability: null, qualities: [], price: null, source,
  damage, ...(categorie === 'melee' ? { reach: 'Moyenne' } : { range: 50 }),
});
const cat = catalogueAvec({
  'talents.json': [
    talent(COGNEUR, { canal: 'melee', damage: 1 }), talent(TIREUR, { canal: 'distance', damage: 1 }), talent(CHARGEUR, { canal: 'melee', circonstance: 'charge', damage: 1 }),
  ],
  'trappings.json': [
    arme('epee-de-test', 'melee', { plusBF: true, flat: 4 }), arme('trident-de-test', 'melee', { plusBF: true, flat: 6 }), arme('arc-de-test', 'distance', { plusBF: true, flat: 4 }),
    arme('pistolet-de-test', 'distance', { plusBF: false, flat: 8 }), arme('relique-de-test', 'melee', null),
  ],
} as never);

/** Un profil de Force `force`, aux Talents `talents`, aux Traits d'attaque `traits`. */
const profil = (force: number, talents: object[], ...traits: object[]): CreatureData => ({
  id: 'profil-de-test', type: 'creatures', label: 'Profil de test', source, char: { M: 4, ...tableTotale(CHAR_KEYS, () => 40), force, B: 20 },
  traits, optionals: [], skills: [], talents, trappings: [], spells: [],
}) as never;
const engage = (p: CreatureData, extras?: SpawnExtras) => creatureToCombatant(p, 'e1', sourceDeLaGraine, undefined, extras, cat);
const copie = (p: CreatureData, extras?: SpawnExtras) => statblockToCombatant(statblockDeLaCreature(p, 'e1', sourceDeLaGraine, cat), 'e1', sourceDeLaGraine, undefined, undefined, extras, cat);

const cible = combattantDeTest({ id: 'c', size: 'moyenne' });
/** Les Dégâts d'un coup de `weapon` porté au DR 0. LDB 13 l.149-163 */
const coup = (c: Combatant, weapon: Weapon = c.weapons[0]): number | undefined =>
  resolveMeleePassive(c, cible, weapon, { roll: 30, target: 50, success: verdictFixe(true), sl: drFixe(0), isDouble: false }, { catalogue: cat }, 'corps').damage;
const gratuite = (c: Combatant, kind: string): Weapon => freeAttackWeapon(creatureAttacks(c.traits ?? [], cat).find((a) => a.kind === kind)!, cat);

const cogneur = (times: number) => ({ id: COGNEUR, times });
const tireur = (times: number) => ({ id: TIREUR, times });
const lame = (value: number, arg = 'epee-de-test') => ({ id: 'arme', value, arg });
const tir = (value: number, arg: string) => ({ id: 'a-distance', value, arg, range: 50 });

describe.each([['la créature', engage], ['le bloc de scène', copie]] as const)('l’attaque imprimée de %s', (_porte, naitre) => {
  it.each([
    ['le Triton (MDG 91 l.28, l.48) : 7 + 6 + 3', 79, [cogneur(3)], lame(16, 'trident-de-test'), 16],
    ['Long Drong, épée (MDG 93) : 5 + 4 + 1', 56, [cogneur(1), tireur(1)], lame(10), 10],
    ['Long Drong, pistolet (MDG 93) : l’Indice oublie le bonus', 56, [cogneur(1), tireur(1)], tir(8, 'pistolet-de-test'), 9],
    ['Wolfgard Hohmann : 4 + 4, l’Indice oublie le bonus', 42, [cogneur(1)], lame(8), 9],
    ['le cultiste de la Lune, arc long (ZI 33 l.53) : 4 + 4 + 2', 40, [tireur(2)], tir(10, 'arc-de-test'), 10],
    ['un Indice qui ne compte qu’une part du bonus', 40, [cogneur(3)], lame(9), 11],
    ['un Indice sous Bonus de Force et arme', 40, [cogneur(1)], lame(6), 7],
    ['une arme sans Dégâts au catalogue', 40, [cogneur(2)], lame(9, 'relique-de-test'), 9],
  ] as const)('%s', (_cas, force, talents, trait, degats) => {
    const c = naitre(profil(force, [...talents], trait));
    expect([c.weapons[0].damage, coup(c)]).toMatchObject([{ flat: trait.value }, degats]);
  });

  it('Brise-Krag (ZI 12 l.36-42) : ses Cornes à 13, à l’attaque comme à la gratuite, sa Charge en plus', () => {
    const c = naitre(profil(65, [cogneur(2), { id: CHARGEUR, times: 3 }], { id: 'arme', value: 13, arg: 'Cornes nasales', natural: true }, { id: 'cornes', value: 13 }));
    expect([coup(c), coup(c, gratuite(c, 'cornes'))]).toEqual([13, 13]);
    c.chargedThisTurn = true;
    expect([coup(c), coup(c, gratuite(c, 'cornes'))]).toEqual([16, 16]);
  });

  it('une attaque gratuite sans arme naturelle, la queue, compte de même', () => {
    const c = naitre(profil(60, [cogneur(2)], { id: 'attaque-caudale', value: 10 }));
    expect(coup(c, gratuite(c, 'caudale'))).toBe(10);
  });

  it('un niveau de l’auteur ou acquis après la naissance s’ajoute', () => {
    const deLAuteur = naitre(profil(40, [cogneur(2)], lame(10)), { talents: [cogneur(3)] as never });
    const acquis = naitre(profil(40, [cogneur(2)], lame(10)));
    acquis.talents = [{ ...acquis.talents[0], times: 3 }];
    expect([coup(deLAuteur), coup(acquis)]).toEqual([11, 11]);
  });

  it('la Force de l’auteur déplace l’Indice, jamais la part comprise', () => {
    expect(coup(naitre(profil(40, [cogneur(2)], lame(10)), { charAdvances: { force: 10 } }))).toBe(11);
  });

  it('l’IA espère le même coup qu’un profil de même Indice sans Talent', () => {
    const espere = (c: Combatant) => expectedDamage(c, cible, c.weapons[0], { kind: 'melee' }, cat);
    expect(espere(naitre(profil(79, [cogneur(3)], lame(16, 'trident-de-test'))))).toBeCloseTo(espere(naitre(profil(79, [], lame(16, 'trident-de-test')))));
  });
});

it('l’arme de la dotation que le Trait décrit compte de même', () => {
  const { char, traits, talents } = profil(56, [cogneur(1)], lame(10));
  const c = spawnEnemy({ statblock: { type: 'statblock', label: 'Garde', char, traits, talents, trappings: [{ id: 'epee-de-test' }] } as never }, 'e1', undefined, sourceDeLaGraine, undefined, cat);
  expect([c.weapons[0].trappingId, coup(c)]).toEqual(['epee-de-test', 10]);
});

it('la flèche d’un tireur allié garde la part comprise', () => {
  const c = engage(profil(40, [tireur(2)], tir(10, 'arc-de-test')));
  c.camp = 'groupe';
  poserLInventaire(c, [...(c.items ?? []), { ...itemFromTrappingById('fleche', idsDeTest, undefined, undefined, cat)!, qty: 12 }]);
  const tiree = firedWeapon((id) => entreeDe('trappings', id, cat), null, c, cible, c.weapons[0].uid, undefined, undefined, undefined, cat);
  expect([tiree.qualities.map((q) => q.id), coup(c, tiree)]).toEqual([['empaleuse'], 10]);
});

it('un héros à l’épée ajoute tout son bonus', () => {
  const h = combattantDeTest({ id: 'h', camp: 'groupe', characteristics: { force: 40 }, talents: [{ talentId: COGNEUR, times: 2 }] });
  poserLInventaire(h, [itemFromTrappingById('epee-de-test', idsDeTest, undefined, undefined, cat)!]);
  recomputeLoadout(h, cat);
  expect(coup(h)).toBe(10);
});
