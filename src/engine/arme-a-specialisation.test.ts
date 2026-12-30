/** VDM 78 l.21-121 : le `skillMod` d'une arme vaut pour la Spécialisation qu'il nomme, au Test comme à l'attaque. */
import { describe, expect, it } from 'vitest';
import { combatValue, combatValueModParts } from './modeDeCombat';
import { testValue } from './skills';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Combatant, ItemInstance, Weapon } from './types';

const arme = (subType: string): Weapon => ({ label: subType, type: 'distance', subType, damage: { plusBF: false, flat: 3 }, qualities: [], hands: 1 }) as unknown as Weapon;
const tireur = (items: ItemInstance[]): Combatant => combattantDeTest({
  items, characteristics: { 'capacite-de-tir': 30 },
  skills: ['arc', 'poudre-noire'].map((spec) => ({ id: 'projectiles', spec, characteristic: 'capacite-de-tir', advances: 10 })) as never,
});
const ARC_LIE = { uid: 'a', trappingId: 'arc-de-test', label: 'Arc de test', kind: 'misc', equipped: true, qualities: [], enc: 0, passive: [{ op: 'skillMod', skill: { id: 'projectiles', spec: 'arc' }, mod: 20 }] } as unknown as ItemInstance;

describe('bonus d’arme borné à sa Spécialisation', () => {
  it('+20 à Projectiles (Arc), rien à Projectiles (Poudre noire), au Test et à l’attaque', () => {
    const [nu, lie] = [tireur([]), tireur([ARC_LIE])];
    const gain = (spec: string) => [
      testValue(lie, { skill: { id: 'projectiles', spec } }) - testValue(nu, { skill: { id: 'projectiles', spec } }),
      combatValue(lie, 'distance', arme(spec)) - combatValue(nu, 'distance', arme(spec)),
      combatValueModParts(lie, 'distance', arme(spec)).reduce((n, l) => n + l.value, 0),
    ];
    expect([gain('arc'), gain('poudre-noire')]).toEqual([[20, 20, 20], [0, 0, 0]]);
  });

  it('chaque arme maudite du livre nomme sa Spécialisation', () => {
    const spec = (id: string) => entreeDe('trappings', id, catalogueDuProcessus())!.passive!.flatMap((o) => (o.op === 'skillMod' ? [[o.skill.id, o.skill.spec, o.mod]] : []));
    expect(['arc-d-empathie-sanglante', 'pistolet-de-solitude-involontaire', 'dague-voleuse-de-chance', 'dechireur-de-sociabilite'].map(spec)).toEqual([
      [['projectiles', 'arc', 20]], [['projectiles', 'poudre-noire', 20]], [['corps-a-corps', 'base', 20]], [['corps-a-corps', 'base', 30]],
    ]);
  });
});
