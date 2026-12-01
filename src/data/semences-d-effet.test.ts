/**
 * #1882, #2404 — ce qu'un effet NEUF sème avant tout choix d'auteur (`creatureSemee`, `vehiculeSeme`,
 * `navireSeme`, `objetSeme`, lus par `noyau/combatEffects.ts` et l'atelier) : la PREMIÈRE entrée
 * offerte par son catalogue, et une entrée qui y EXISTE.
 */
import { describe, expect, it } from 'vitest';
import { creatureSemee, vehiculeSeme, navireSeme, objetSeme, creatures, vehicles, findCreatureById, findVehicleById, trappingsInstanciables } from './index';

describe('semences d’effet — la réf. semée est la PREMIÈRE offerte par le catalogue (#1882)', () => {
  it('créature : la première du catalogue des créatures, qui y existe', () => {
    expect(creatureSemee()).toBe(creatures[0].id);
    expect(findCreatureById(creatureSemee())?.id).toBe(creatureSemee());
  });

  it('véhicule : le premier du catalogue des véhicules, qui y existe', () => {
    expect(vehiculeSeme()).toBe(vehicles[0].id);
    expect(findVehicleById(vehiculeSeme())?.id).toBe(vehiculeSeme());
  });

  it('navire : le premier véhicule `ship` du catalogue, qui y existe et EST un navire', () => {
    expect(navireSeme()).toBe(vehicles.find((v) => v.ship)!.id);
    expect(findVehicleById(navireSeme())?.ship).toBeTruthy();
  });

  it('objet : le premier trapping instanciable par id, qui y existe', () => {
    expect(objetSeme()).toBe(trappingsInstanciables()[0].id);
  });
});
