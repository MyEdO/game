/**
 * LE TIREUR TIRE SA MUNITION (#5252, #5052) : quel que soit son camp, héros ou apparu de sa fiche, il tire la munition chargée
 * dans son arme (`loadedAmmo`) ; qui n'en porte pas tire son arme nue, sauf une arme d'équipe. LDB 62 l.119, l.229 ; LDB 85 l.9 ; LRCC 21 l.267-288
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
import { poserLInventaire } from '../engine/items/pose';

const ARME = 'arme-de-fixture';
const ARME_D_EQUIPE = 'arme-d-equipe-de-fixture';
const MUNITION = 'munition-de-fixture';

/** L'objet de fixture `id`, de la catégorie `categorie`, aux Dégâts `flat` et aux Atouts `qualities`. */
function objetDeFixture(id: string, categorie: TrappingData['categorie'], flat: number, qualities: TrappingData['qualities']): TrappingData {
  return {
    id, label: id, categorie, subType: { id: 'groupe-de-fixture' }, enc: 0, availability: null,
    range: 10, damage: { plusBF: false, flat }, qualities, price: null, source: { book: 'livre-de-base', page: 1 },
  };
}

/** L'arme à distance de fixture, qui nomme sa munition, la même en arme d'équipe, et la munition, qui ajoute 2 Dégâts et l'Atout Perforante. */
const FIXTURES: Record<string, TrappingData> = {
  [ARME]: { ...objetDeFixture(ARME, 'distance', 4, []), munitions: [MUNITION] },
  [ARME_D_EQUIPE]: { ...objetDeFixture(ARME_D_EQUIPE, 'distance', 4, [{ id: 'arme-d-equipe', value: 2 }]), munitions: [MUNITION] },
  [MUNITION]: objetDeFixture(MUNITION, 'ammunition', 2, [{ id: 'perforante' }]),
};
const resoudre: TrappingResolver = (id) => FIXTURES[id];

/** Un tireur à l'arme de fixture chargée de sa munition ; rend le tireur et son arme. */
function tireur(over: SurchargeDeCombattant, armeId = ARME): { c: Combatant; arme: Weapon } {
  const c = combattantDeTest({ id: 'tireur', label: 'Tireur', ...over });
  poserLInventaire(c, [itemFromTrappingById(armeId, idsDeTest, resoudre)!, { ...itemFromTrappingById(MUNITION, idsDeTest, resoudre)!, qty: 10 }]);
  recomputeLoadout(c);
  const arme = c.weapons.find((w) => w.type === 'distance')!;
  loadWeapon(resoudre, c, arme);
  return { c, arme };
}

const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST });

/** Les Dégâts et les Atouts de l'arme que `c` tire. */
function tir(c: Combatant, arme: Weapon): { degats: Weapon['damage']; atouts: string[] } {
  const f = firedWeapon(resoudre, null, c, cible, arme.uid);
  return { degats: f.damage, atouts: f.qualities.map((q) => q.id) };
}

describe('#5252 — qui tire sa munition', () => {
  it('héros, allié à fiche, héros adverse et créature adverse tirent avec les Dégâts et l’Atout de leur munition', () => {
    for (const over of [{ camp: 'groupe' }, { camp: 'groupe', porteurDeFiche: FICHE_DE_TEST }, { camp: 'ennemis' }, { camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST }] as const) {
      const { c, arme } = tireur(over);
      expect(tir(c, arme), JSON.stringify(over)).toEqual({ degats: { plusBF: false, flat: 6 }, atouts: ['perforante'] });
    }
  });

  it('la créature sans munition tire son arme nue', () => {
    const { c, arme } = tireur({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST });
    poserLInventaire(c, c.items!.filter((i) => i.kind !== 'ammo'));
    expect(tir(c, arme)).toEqual({ degats: { plusBF: false, flat: 4 }, atouts: [] });
  });

  it('la créature sans munition tire de son arme d’équipe la munition que l’arme nomme (LRCC 21 l.267-288)', () => {
    const { c, arme } = tireur({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST }, ARME_D_EQUIPE);
    poserLInventaire(c, c.items!.filter((i) => i.kind !== 'ammo'));
    expect(tir(c, arme)).toEqual({ degats: { plusBF: false, flat: 6 }, atouts: ['arme-d-equipe', 'perforante'] });
  });
});
