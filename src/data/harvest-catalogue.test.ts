import { describe, expect, it } from 'vitest';
import { harvestSizeOf, testsDeRecolte } from '../engine/harvest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';

describe('Récolte du bestiaire', () => {
  const cat = catalogueDuProcessus();

  // ZI 13 l.316
  it('admet les Tests d’après les Traits des créatures du bestiaire', () => {
    const noms = (id: string) => testsDeRecolte(entreeDe('creatures', id, cat)!).map((x) => `${x.skill?.id}/${x.skill?.spec}`);
    const toutes = ['savoir/betes-sauvages', 'savoir/remedes'];
    expect(noms('geant')).toEqual(toutes);
    expect(noms('vouivre'), 'venimeuse : Trait Venin').toEqual([...toutes, 'metier/empoisonneur']);
    expect(noms('chimere'), 'mystique : Trait Magique').toEqual([...toutes, 'savoir/magie']);
  });

  // ZI 13 l.304-310
  it('lit les Tailles de récolte portées par la cockatrice et le dragon', () => {
    expect(harvestSizeOf(entreeDe('creatures', 'cockatrice', cat)!, cat)).toBe('grande');
    expect(harvestSizeOf(entreeDe('creatures', 'dragon-de-la-foret', cat)!, cat)).toBe('enorme');
  });

  // LDB 10 l.943
  it('utilise le Talent Petit de la bibliothèque en l’absence du Trait Taille', () => {
    const talents = [{ id: 'petit' }];
    expect(harvestSizeOf({ talents }, cat)).toBe('inf-moyenne');
    expect(harvestSizeOf({ traits: [{ id: 'taille', arg: 'grande' }], talents }, cat)).toBe('grande');
  });
});
