/**
 * LE PROFIL DE VOYAGE D'UNE ROUTE (MyEdO/game#6498) : une route lit le profil de la plus interne des régions de sa lignée
 * qui en déclare un ; sans déclaration, le profil `parDefaut`. EDOC 08 l.25 ; Lustria 83 l.15
 */
import { describe, expect, it } from 'vitest';
import { emptyWorldMap, fatigueTenaceDe, profilDeVoyageDeLaRoute, type WorldMap } from './worldMap';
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

  it('sous un profil à fatigue tenace, le repos laisse l’Exténué en route et à un site, pas à une colonie ; Lustria 83 l.66', () => {
    const [COLONIE, SITE] = ['colonie', 'site'].map((id) => lieuDeTest(id));
    const lieu = (id: string, site?: object) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id: `scene-${id}` }, region: { id: FIEF }, ...(site ? { site } : {}) });
    const worldMap = { ...CARTE, places: [lieu(COLONIE), lieu(SITE, {})] } as WorldMap;
    const tenaceA = (ou: { lieu: string } | { route: string }, tenace = true): boolean => fatigueTenaceDe({
      worldMap, compagnies: [{ id: 'c', reserve: [], position: 'lieu' in ou ? ou : null }] as never, compagnieDuGroupe: 'c' as never, tourDeCampagne: null,
      travelPlan: ('route' in ou ? { routeId: ou.route } : null) as never,
    }, catalogueDeTest({ 'profils-de-voyage.json': LIVRE_DES_PROFILS['profils-de-voyage.json'].map((p) => (p.id === JUNGLE && tenace ? { ...p, fatigueTenace: true as const } : p)) }));
    expect({ route: tenaceA({ route: 'dans-le-fief' }), site: tenaceA({ lieu: SITE }), colonie: tenaceA({ lieu: COLONIE }), ailleurs: tenaceA({ route: 'hors-region' }), sansLaRegle: tenaceA({ route: 'dans-le-fief' }, false) })
      .toEqual({ route: true, site: true, colonie: false, ailleurs: false, sansLaRegle: false });
  });
});
