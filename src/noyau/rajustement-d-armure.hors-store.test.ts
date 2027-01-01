/** Un forgeron remet à la Taille du héros ses armures faites pour un autre, sans toucher à leurs enchantements. ADE II 21 l.304 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { pratiquer, tirerSansEffet, expertDeTest } from './interlude.testkit';
import { refusDuChoix } from './choixDeFenetre';
import { porteHorsDeSaTaille } from '../engine/wearPenalty';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { toBrass } from '../engine/money';
import type { Combatant, ItemInstance } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';

const RAJUSTER = 'rajuster-une-armure';
const CAPACITE = 'armure-de-resilience';
const piece = (id: string, champs: Partial<ItemInstance>, ...qualites: string[]): ItemInstance => {
  const it = itemFromTrappingById(id, idsDeTest)!;
  return { ...it, equipped: true, ...champs, qualities: [...it.qualities, ...qualites.map((q) => ({ id: q }))] };
};

function interlude(items: ItemInstance[]): Banc {
  const base = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 738 });
  const h: Combatant = { ...withBourseMoney({ ...base, items: [] }, { gold: 10, silver: 0, brass: 0 }, idsDeTest), id: 'A', expertConnu: expertDeTest() };
  poserLInventaire(h, [...h.items!, ...items]);
  const banc = ouvrirLeBanc({ graine: 738, desFixes: false, etat: { party: [h], screen: 'interlude' } });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const heros = (banc: Banc) => banc.getState().party[0];
const armures = (banc: Banc) => heros(banc).items!.filter((i) => i.kind === 'armor');

describe('Faire rajuster son armure', () => {
  it('chaque armure prend sa Taille et perd l’Encombrement de trop, garde sa capacité, au prix et au temps de la donnée', () => {
    const banc = interlude([piece('plastron', { sizeFor: 'petite' }, CAPACITE), piece('heaume', {}, 'armure-trop-grande', CAPACITE)]);
    expect(porteHorsDeSaTaille(heros(banc))).toBe(true);
    const avant = [toBrass(bourseOf(heros(banc))), banc.getState().interlude!.perHero.A.left];
    pratiquer(banc.getState, 'A', RAJUSTER);
    expect(porteHorsDeSaTaille(heros(banc))).toBe(false);
    for (const a of armures(banc)) {
      const ids = a.qualities.map((q) => q.id);
      expect(ids).toContain(CAPACITE);
      expect(ids).not.toContain('armure-trop-grande');
    }
    expect([avant[0] - toBrass(bourseOf(heros(banc))), avant[1] - banc.getState().interlude!.perHero.A.left]).toEqual([720, 1]);
  });
  it('sans armure à rajuster, l’Activité se refuse', () => {
    const banc = interlude([piece('plastron', {})]);
    expect(refusDuChoix(banc.getState(), 'interlude', 'activite', RAJUSTER, 'A')).toMatchObject({ motif: 'reussiteSansObjet', sansObjet: { op: 'taillerLObjet' } });
  });
});
