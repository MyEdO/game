import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { natureAuLieu, natureIllicite, type Trafic } from './contrebande';

const cat = catalogueDuProcessus();
const trafic = [{ statut: { id: 'interdite-courante' }, cargaisons: [{ cargaison: { id: 'vin-eau-de-vie' }, nature: { id: 'interdite' } }] }] as Trafic[];

describe('la nature illicite d’un lot (Salzenmund 69 l.35-46)', () => {
  it('un lot légal ailleurs devient illicite au lieu qui interdit son bien, et reste licite sinon', () => {
    expect(natureAuLieu({ cargoId: 'vin-eau-de-vie' }, trafic, cat)).toBe('interdite');
    expect(natureAuLieu({ cargoId: 'laine-terre' }, trafic, cat)).toBeUndefined();
    expect(natureAuLieu({ cargoId: 'vin-eau-de-vie' }, undefined, cat)).toBeUndefined();
  });
  it('la pire nature l’emporte, du lot ou du lieu', () => {
    expect(natureAuLieu({ cargoId: 'vin-eau-de-vie', nature: 'taxee-de-luxe' }, trafic, cat)).toBe('interdite');
    expect(natureAuLieu({ cargoId: 'vin-eau-de-vie', nature: 'subversive' }, trafic, cat)).toBe('subversive');
  });
  it('des papiers couvrent leur nature et les moindres, jamais une pire', () => {
    const lot = { cargoId: 'vin-eau-de-vie', nature: 'taxee-courante', papiers: 'taxee-de-luxe' };
    expect(natureIllicite(lot, undefined, cat)).toBeUndefined();
    expect(natureIllicite(lot, trafic, cat)).toBe('interdite');
  });
});
