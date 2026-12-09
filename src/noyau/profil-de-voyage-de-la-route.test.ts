/**
 * LE PROFIL DE VOYAGE D'UNE ROUTE (MyEdO/game#6498) : une route lit le profil de la plus interne des régions de sa lignée
 * qui en déclare un ; sans déclaration, le profil `parDefaut`. EDOC 08 l.25 ; Lustria 83 l.15
 */
import { describe, expect, it } from 'vitest';
import { emptyWorldMap, profilDeVoyageDeLaRoute, type WorldMap } from './worldMap';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { EMPIRE, JUNGLE, LIVRE_DES_PROFILS } from '../engine/profilsDeVoyageDeTest.testkit';

const DUCHE = regionDeTest('duche');
const FIEF = regionDeTest('fief');
const maison = { maison: 'profil de la fixture' };
const route = (id: string, region?: string) => ({ id, a: { id: lieuDeTest('a') }, b: { id: lieuDeTest('b') }, km: 10, modes: ['pied' as const], ...(region ? { region: { id: region } } : {}) });

/** Un duché de jungle, un fief du duché qui ne déclare rien ; une route dans le fief, une route hors de toute région. */
const CARTE = {
  ...emptyWorldMap('monde'),
  regions: [
    { id: DUCHE, label: 'Duché', profilDeVoyage: { id: JUNGLE }, provenanceDuProfilDeVoyage: maison },
    { id: FIEF, label: 'Fief', parent: { id: DUCHE } },
  ],
  routes: [route('dans-le-fief', FIEF), route('hors-region')],
} as WorldMap;

describe('le profil de voyage d’une route (MyEdO/game#6498)', () => {
  it('une route d’une région sans profil lit celui de sa parente ; une route sans région lit le profil par défaut', () => {
    const cat = catalogueDeTest(LIVRE_DES_PROFILS);
    expect([profilDeVoyageDeLaRoute(CARTE, 'dans-le-fief', cat).id, profilDeVoyageDeLaRoute(CARTE, 'hors-region', cat).id]).toEqual([JUNGLE, EMPIRE]);
  });
});
