/**
 * LES TABLES DU JOUR D'UN PROFIL DE VOYAGE : chaque jour de trajet tire la table de son lieu, une ou plusieurs fois, sans dé
 * de péril. SYL 09 l.51-53, l.128 ; SYL 10 l.25 ; SYL 11 l.29
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { avecLesTablesDuJour } from '../engine/profilsDeVoyageDeTest.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { rencontresDuJour, tableDuJourDuProfil } from './rencontresDeVoyage';
import type { MapRoute, MapRouteTrace, WorldMap } from './worldMap';
import type { TravelPlan } from './devisDeTrajet';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();

const VIDE = catalogueDeTest({});
const source = { book: 'sylvania', page: 20 };
const PROFIL = idDeFixtureSousCatalogue('profilDeVoyage', 'profil-aux-tables-du-jour', undefined, VIDE);
const table = (id: string) => idDeFixtureSousCatalogue('table', id, 'rencontre', VIDE);
const RIVIERE = table('jour-de-riviere');
const MARAIS = table('jour-de-marais');
const PARTOUT = table('jour-de-partout');

function livre(cadence: boolean): Catalogue {
  const { composition } = get().catalogue;
  return catalogueAvec({
    'profils-de-voyage.json': [{
      type: 'profils-de-voyage', id: PROFIL, label: 'Tables du jour', source, saisons: ['printemps'], modificateurs: [],
      kmParEtape: { rule: 'voyage-etapes-km-par-etape' }, etapesMax: 4, agresseurs: { id: 'agresseurs-des-routes' }, milieuxDesRoutes: ['route'],
      tablesDuJour: [
        { table: { id: RIVIERE }, tirages: 1 },
        { table: { id: MARAIS }, tirages: 2 },
        { table: { id: PARTOUT }, tirages: 1, sansMarcher: 2 },
      ],
      ...(cadence ? { cadence: { die: { n: 1, sides: 10 }, seuil: 8 } } : {}),
    }],
    'tables.json': ([[RIVIERE, 'riviere'], [MARAIS, 'marais'], [PARTOUT, undefined]] as const).map(([id, lieu]) => ({
      type: 'tables' as const, kind: 'tiree' as const, id, label: id, source, die: { n: 1, sides: 10 }, nature: 'rencontre' as const,
      stake: { key: { dataset: 'voyage' as const, kind: 'etape-rencontre' } }, ...(lieu ? { lieu: { id: lieu } } : {}),
      entries: [{ id: `${id}-rangee`, label: id, min: 1, max: 10, ops: [] }],
    })),
  }, { ...composition, regles: { ...composition.regles, 'voyage-etapes': true } });
}

const route = (extra: Partial<MapRouteTrace> = {}): MapRoute => ({
  id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 40, modes: ['pied'], perilDie: 8, region: { id: regionDeTest('region-des-tables') }, ...extra,
});

/** Pose la carte dont la région, au milieu du marais, désigne le profil, et le trajet en cours au mode `mode`. */
function poser(r: MapRoute, mode: TravelPlan['mode'] = 'pied', cadence = false): MapRoute {
  banc.recomposer(livre(cadence));
  const maison = { maison: 'Banc des tables du jour.' };
  const worldMap: WorldMap = {
    id: 'c', label: 'c',
    regions: [{ id: regionDeTest('region-des-tables'), label: 'Région', milieux: ['marais'], provenanceDesMilieux: maison, profilDeVoyage: { id: PROFIL }, provenanceDuProfilDeVoyage: maison } as never],
    places: ['pa', 'pb'].map((id, i) => ({ id: lieuDeTest(id), label: id, pos: { x: 20 + 40 * i, y: 40 }, scene: { id } })),
    routes: [r],
  };
  banc.setState({ party: [combattantDeTest({ id: 'h', label: 'h', camp: 'groupe' })], worldMap, travelPlan: { mode } as TravelPlan });
  return r;
}
const tablesTirees = (r: MapRoute) => rencontresDuJour(get, 'groupe', 0, r, 'jour').map((e) => e.table?.tableId);

describe('la table du jour est celle du lieu', () => {
  it.each([
    ['la rivière', route({ voie: { id: 'fluvial' } }), RIVIERE],
    ['le site hors-piste, par ses milieux', route({ horsPiste: true }), MARAIS],
    ['la route, par la table de tout lieu', route(), PARTOUT],
  ])('%s', (_lieu, r, attendue) => {
    poser(r);
    expect(tableDuJourDuProfil(get().worldMap, r, get().catalogue)?.table.id).toBe(attendue);
  });
});

describe('les tirages du jour', () => {
  it('chaque jour tire sa table autant de fois qu’elle le dit, sans dé de péril (SYL 10 l.25)', () => {
    const tirees = tablesTirees(poser(route({ horsPiste: true, perilDie: 0 })));
    expect(tirees).toHaveLength(2);
    expect(new Set(tirees).size).toBe(1);
  });

  it('en selle ou en voiture, `sansMarcher` remplace les tirages (SYL 09 l.51-53)', () => {
    expect(tablesTirees(poser(route()))).toHaveLength(1);
    expect(tablesTirees(poser(route(), 'monture'))).toHaveLength(2);
  });

  it('le dé de l’Étape du profil tient lieu des tables du jour (LSS 37 l.7)', () => {
    expect(tablesTirees(poser(route(), 'pied', true))).toEqual([]);
  });
});

describe('la table que nomme la route (MapRoute.rencontres ; MSRC 37 l.5)', () => {
  const nommee = { rencontres: { id: idDeFixtureSousCatalogue('table', PARTOUT, 'tiree', VIDE) } };
  it.each([
    ['celle du profil', route({ ...nommee, voie: { id: 'fluvial' } }), false],
    ['le dé de l’Étape', route(nommee), true],
  ])('tient lieu de %s, au dé du jour', (_quoi, r, cadence) => {
    const [de, ...reste] = rencontresDuJour(get, 'groupe', 0, poser(r, 'pied', cadence), 'jour');
    expect(reste).toEqual([]);
    expect(de.meta?.tablesDuJour).toEqual([PARTOUT]);
  });
  it('dé éteint, rien ne se tire', () => {
    expect(tablesTirees(poser(route({ ...nommee, perilDie: 0 })))).toEqual([]);
  });
});

describe('la ville dont sort une compagnie en route au tour (CRB 076 l.183)', () => {
  it.each([
    ['le premier jour, d’une ville', 0, 3, ['vie-urbaine', 'rencontres-de-route']],
    ['le deuxième jour, d’une ville', 1, 3, ['rencontres-de-route']],
    ['le premier jour, d’un village', 0, 2, ['rencontres-de-route']],
  ])('%s', (_cas, jour, taille, tables) => {
    const r = poser(route({ region: undefined })), { worldMap, party, compagnieDuGroupe: compagnie } = get();
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [], '5e'));
    banc.setState({
      party: party.map((h) => ({ ...h, progression: '5e' as const })),
      worldMap: { ...worldMap!, places: worldMap!.places.map((p) => ({ ...p, taille })) },
      tourDeCampagne: { trajets: { [compagnie]: { route: r.id, mode: 'pied', depuis: { lieu: r.a.id }, vers: { lieu: r.b.id } } } } as never,
    });
    expect(rencontresDuJour(get, { compagnie }, jour, r, 'jour').map((e) => e.meta?.tablesDuJour)).toEqual(tables.map((t) => [t]));
  });
});
