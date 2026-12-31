/** EER 010 l.539 ; EER 010 l.579 ; EER 093 l.33 ; #7422 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { conditionalDamageNote } from '../engine/weaponStats';
import { resolveMelee } from '../engine/toucheResolue';
import { hasQuality } from '../engine/qualities/dispatch';
import { makeRNG } from '../engine/dice';
import type { Weapon } from '../engine/types';
import { firedWeapon } from './combat/arme';
import { creatureToCombatant } from './monde/spawn';
import { desDe } from '../engine/dice.testkit';
import { sourceDeLaGraine } from './rollSeam';

const duCatalogue = (id: string): Weapon => weaponFromItem(itemFromTrappingById(id, idsDeTest)!);
/** Une arme ordinaire qui porte la seule rune. */
const runique = (): Weapon => ({ ...duCatalogue('arme-simple'), qualities: [{ id: 'rune-de-tuegobelin' }] });

const porteurDe = (arme: Weapon) => combattantDeTest({
  id: 'porteur', camp: 'groupe', pos: { x: 0, y: 0 }, weapons: [arme],
  skills: ['base', 'deux-mains'].map((spec) => ({ id: 'corps-a-corps', spec, characteristic: 'capacite-de-combat' as const, advances: 60 })),
});
const cible = (id: string) => creatureToCombatant(entreeDe('creatures', id, catalogueDuProcessus())!, 'cible', sourceDeLaGraine, { x: 1, y: 0 });
const contre = (arme: Weapon, id: string): Weapon => firedWeapon(findTrappingById, null, porteurDe(arme), cible(id), arme.uid);
/** Les Dégâts du même jet (graine 6) sur la créature `id`, avec l'arme `arme` déjà liée. */
const degats = (arme: Weapon, id: string): number => {
  const res = resolveMelee(porteurDe(arme), cible(id), arme, desDe(makeRNG(6)), { defense: 'aucune' });
  expect(res.hit).toBe(true);
  return res.damage!;
};

describe('firedWeapon — le profil d’une arme contre un Groupe', () => {
  it.each(['orc', 'gobelin', 'snotling', 'hobgobelin', 'gobelin-des-forets', 'gobelin-de-la-nuit', 'chamane-gobelin-des-forets'])(
    'Rune de Tuegobelin : Percutante contre %s', (id) => {
      expect(hasQuality(contre(runique(), id), 'percutante')).toBe(true);
    });

  it.each(['humain', 'guerrier-des-clans', 'squig-des-cavernes'])('Rune de Tuegobelin : rien contre %s', (id) => {
    const arme = runique();
    expect(contre(arme, id)).toBe(arme);
  });

  it('Percutante, donnée contre un gobelin, pèse sur les Dégâts de la touche', () => {
    const arme = runique();
    expect(degats(contre(arme, 'gobelin'), 'gobelin')).toBeGreaterThan(degats(arme, 'gobelin'));
    expect(degats(contre(arme, 'humain'), 'humain')).toBe(degats(arme, 'humain'));
  });

  it('un Atout déjà présent ne se double pas', () => {
    const arme: Weapon = { ...runique(), qualities: [{ id: 'percutante' }, { id: 'rune-de-tuegobelin' }] };
    expect(contre(arme, 'gobelin').qualities.filter((q) => q.id === 'percutante')).toHaveLength(1);
    expect(degats(contre(arme, 'gobelin'), 'gobelin')).toBe(degats(arme, 'gobelin'));
  });

  it('Ghal-Maraz porte la rune', () => {
    for (const id of ['ghal-maraz', 'ghal-maraz-regenere']) {
      expect(hasQuality(contre(duCatalogue(id), 'orc'), 'percutante'), id).toBe(true);
      expect(hasQuality(contre(duCatalogue(id), 'humain'), 'percutante'), id).toBe(false);
    }
  });

  it('Taille-Rats : Percutante contre un skaven seul', () => {
    expect(hasQuality(contre(duCatalogue('taille-rats'), 'guerrier-des-clans'), 'percutante')).toBe(true);
    expect(hasQuality(contre(duCatalogue('taille-rats'), 'gobelin'), 'percutante')).toBe(false);
  });

  it('Feu pur : BF+5 contre un démon, BF+4 sinon', () => {
    const arme = duCatalogue('feu-pur');
    expect(contre(arme, 'sanguinaire-de-khorne').damage).toEqual({ plusBF: true, flat: 5 });
    expect(contre(arme, 'humain').damage).toEqual({ plusBF: true, flat: 4 });
    expect(degats(contre(arme, 'sanguinaire-de-khorne'), 'sanguinaire-de-khorne')).toBe(degats(arme, 'sanguinaire-de-khorne') + 1);
  });

  it.each(['minotaure', 'tzaangors', 'cultiste-du-chaos', 'maraudeur-du-chaos', 'maraudeur-du-chaos-chef-de-bande', 'maraudeur-du-chaos-chef-de-guerre'])('Feu pur : BF+5 contre un suivant du Chaos, %s', (id) => {
    expect(contre(duCatalogue('feu-pur'), id).damage).toEqual({ plusBF: true, flat: 5 });
  });

  it('la note des Dégâts conditionnels dit la clause de l’arme et celle de sa rune', () => {
    expect(conditionalDamageNote(duCatalogue('taille-rats'))).toBe('Percutante contre Skaven');
    expect(conditionalDamageNote(duCatalogue('feu-pur'))).toMatch(/^\+1 Dégâts contre Chaos.*Homme-bête/);
    expect(conditionalDamageNote(runique())).toBe('Percutante contre Peau-Verte');
  });
});
