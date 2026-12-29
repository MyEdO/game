/**
 * LE TIREUR TIRE SA MUNITION (#5252) : un tireur du camp des héros, allié à fiche compris, et un héros quel que soit son
 * camp tirent la munition chargée dans leur arme (`tireSesMunitions`) ; une créature adverse apparue de sa fiche tire son
 * arme nue. LDB 62 l.119, l.229 ; #126
 */
import { describe, it, expect } from 'vitest';
import { firedWeapon } from './combat/arme';
import { combattantDeTest, FICHE_DE_TEST, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { loadWeapon } from '../engine/items/munitions';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { TrappingData } from '../data';
import type { Combatant, Weapon } from '../engine/types';

const ARME = 'arme-de-fixture';
const MUNITION = 'munition-de-fixture';

/** L'objet de fixture `id`, de la catégorie `categorie`, aux Dégâts `flat` et aux Atouts `qualities`. */
function objetDeFixture(id: string, categorie: TrappingData['categorie'], flat: number, qualities: TrappingData['qualities']): TrappingData {
  return {
    id, label: id, categorie, subType: { id: 'groupe-de-fixture' }, enc: 0, availability: null,
    range: 10, damage: { plusBF: false, flat }, qualities, price: null, source: { book: 'livre-de-base', page: 1 },
  };
}

/** L'arme à distance de fixture, qui nomme sa munition, et la munition, qui ajoute 2 Dégâts et l'Atout Perforante. */
const FIXTURES: Record<string, TrappingData> = {
  [ARME]: { ...objetDeFixture(ARME, 'distance', 4, []), munitions: [MUNITION] },
  [MUNITION]: objetDeFixture(MUNITION, 'ammunition', 2, [{ id: 'perforante' }]),
};
const resoudre: TrappingResolver = (id) => FIXTURES[id];

/** Un tireur à l'arme de fixture chargée de sa munition ; rend le tireur et son arme. */
function tireur(over: SurchargeDeCombattant): { c: Combatant; arme: Weapon } {
  const c = combattantDeTest({ id: 'tireur', label: 'Tireur', ...over });
  c.items = [itemFromTrappingById(ARME, idsDeTest, resoudre)!, { ...itemFromTrappingById(MUNITION, idsDeTest, resoudre)!, qty: 10 }];
  recomputeLoadout(c);
  const arme = c.weapons.find((w) => w.type === 'distance')!;
  loadWeapon(resoudre, c, arme);
  return { c, arme };
}

const cible = combattantDeTest({ id: 'cible', label: 'Cible', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST });

/** Les Dégâts et les Atouts de l'arme que `c` tire. */
function tir(c: Combatant, arme: Weapon): { degats: Weapon['damage']; atouts: string[] } {
  const f = firedWeapon(resoudre, null, c, cible, arme.uid);
  return { degats: f.damage, atouts: f.qualities.map((q) => q.id) };
}

describe('#5252 — qui tire sa munition', () => {
  it('le héros du groupe, l’allié à fiche du groupe et le héros adverse tirent avec les Dégâts et l’Atout de leur munition', () => {
    for (const over of [{ kind: 'heros' }, { kind: 'heros', porteurDeFiche: FICHE_DE_TEST }, { kind: 'ennemi' }] as const) {
      const { c, arme } = tireur(over);
      expect(tir(c, arme), JSON.stringify(over)).toEqual({ degats: { plusBF: false, flat: 6 }, atouts: ['perforante'] });
    }
  });

  it('la créature adverse apparue de sa fiche tire son arme nue, sans les Dégâts ni l’Atout de la munition', () => {
    const { c, arme } = tireur({ kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST });
    expect({ degats: arme.damage, atouts: arme.qualities.map((q) => q.id) }, 'témoin : l’arme nue, sans la munition').toEqual({ degats: { plusBF: false, flat: 4 }, atouts: [] });
    expect(tir(c, arme)).toEqual({ degats: { plusBF: false, flat: 4 }, atouts: [] });
  });
});
