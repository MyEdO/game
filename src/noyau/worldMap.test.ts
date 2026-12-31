/**
 * parseProject — validation de FORME du document de projet (`{ type: 'projet', id, label, versionContenu,
 * scenes, worldMap?, narratif }`). Garde-fou robustesse : un document corrompu ou d'un autre format doit
 * LEVER proprement (capté en amont : l'éditeur affiche son refus, pas un crash), jamais être parsé en
 * silence ni migré (#2404).
 */
import { describe, it, expect } from 'vitest';
import { parseProject, parseSceneDeProjet, documentDeProjet, projetVersDepot } from './documentDeProjet';
import { kmDeLaRoute } from './mesureDesRoutes';
import {
  resolvePortRef,
  portVersDepot,
  placeServices,
  marcheDuLieu,
  couchagesDeLAubergeDeScene,
  produitsDuProfil,
  quaiDuGroupe,
  carteEcrite,
  dansLaRegion,
  ouSeTient,
  regionDe,
  type MapPlace,
  type MapRoute,
} from './worldMap';
import { arcsDesRoutes, distancesDepuis } from './routesDuPlan';
import { findCargoEntryById } from '../engine/cargo';
import { conditionCtx } from '../engine/flowCore';
import { validateScene } from './validateScene';
import { type Scene } from './monde/scene';
import { emptyNarratif } from './monde/campaignNarratif';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, NAVIGATION_DE_TEST, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE, avecLaPosition } from './compagnies';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { LIVRE_DE_SCENE, terrainDeTest } from './monde/sceneCatalogue.testkit';
import { LIVRE_DES_SERVICES_DE_CARTE } from './worldMapCatalogue.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const SOURCE = { book: 'carnet-de-la-cote', page: 7 };
const VIDE = catalogueDeTest({});
const PLAQUE = idDeFixtureSousCatalogue('cargo', 'commerce-du-large', 'mer', VIDE);
const POISSON = idDeFixtureSousCatalogue('cargo', 'poisson-fume-du-large', 'mer', VIDE);
const SEL = idDeFixtureSousCatalogue('cargo', 'sel-du-large', 'mer', VIDE);
const CIDRE = idDeFixtureSousCatalogue('cargo', 'cidre-du-bourg', 'terre', VIDE);
const PORT_DE_LA_DUNE = {
  id: 'port-de-la-dune', type: 'naval-ports', label: 'Port de la Dune', source: SOURCE,
  region: 'Côte du Banc', taille: 5, richesse: 3, production: [PLAQUE, POISSON], demande: { [SEL]: 2 },
} satisfies NonNullable<LivreDeTest['naval-ports.json']>[number];
const PORT_DU_CLOCHER = {
  id: 'port-du-clocher', type: 'naval-ports', label: 'Port du Clocher', source: SOURCE,
  region: 'Côte du Banc', taille: 2, richesse: 1, signal: 'clocher',
} satisfies NonNullable<LivreDeTest['naval-ports.json']>[number];
const COCHE = 'coche-du-bourg';
const BARQUE = {
  id: 'barque-du-canal', type: 'vehicles', label: 'Barque du Canal', source: SOURCE,
  hull: { char: { endurance: 2, B: 3 }, bodyShape: 'vehicule' }, voies: [{ voie: { id: 'fluvial' } }],
} satisfies NonNullable<LivreDeTest['vehicles.json']>[number];

const CAT = catalogueDeTest({
  ...LIVRE_DES_SERVICES_DE_CARTE,
  'semences-de-scene.json': LIVRE_DE_SCENE['semences-de-scene.json'],
  'terrains.json': [...LIVRE_DE_SCENE['terrains.json'], terrainDeTest('sable')],
  'materials.json': LIVRE_DE_SCENE['materials.json'],
  'naval-ports.json': [PORT_DE_LA_DUNE, PORT_DU_CLOCHER],
  'vehicles.json': [
    BARQUE,
    {
      id: COCHE, type: 'vehicles', label: 'Coche du Bourg', source: SOURCE, voies: [{ voie: { id: 'terrestre' } }],
      travel: { movement: 6, classes: [{ id: 'interieur', label: 'Intérieur', brassPerKm: 3 }] },
    },
  ],
  'cargoes.json': [
    { id: PLAQUE, type: 'cargoes', label: 'Commerce du large', source: SOURCE, voie: 'mer', echangeable: false, tradeHub: true },
    { id: POISSON, type: 'cargoes', label: 'Poisson fumé du large', source: SOURCE, voie: 'mer', price: { dice: { n: 1, sides: 6 } } },
    { id: SEL, type: 'cargoes', label: 'Sel du large', source: SOURCE, voie: 'mer', price: { dice: { n: 1, sides: 8 } } },
    { id: CIDRE, type: 'cargoes', label: 'Cidre du bourg', source: SOURCE, voie: 'terre', price: { dice: { n: 1, sides: 4 } } },
  ],
});
const navalPorts = collectionDuCatalogue('navalPorts', CAT);

const scene = (id: string): Scene => ({ ...emptyScene('scene-test', 3, 3, CAT), id, label: id });

/** Un document de projet au format courant, ses scènes et ses champs en plus fournis par le cas. */
const projet = (scenes: unknown[], plus: Record<string, unknown> = {}) => ({
  type: 'projet', id: 'projet-de-test', label: 'Projet de test', versionContenu: 1, maison: 'fixture de test',
  narratif: emptyNarratif(), scenes, ...plus,
});
const wm = { id: 'm', label: 'Carte', places: [], routes: [] };

const place = (id: string) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id } });
const trajet = (route: Record<string, unknown>) => projet([scene('s1'), scene('s2')], {
  worldMap: {
    ...wm,
    places: [place('s1'), place('s2')],
    routes: [{ id: 'liaison', a: { id: 's1' }, b: { id: 's2' }, from: { id: 's1' }, km: 2, modes: ['pied'], ...route }],
  },
});

describe('parseProject — modes et tarifs du trajet', () => {
  const modes = ['pied', 'monture', 'mer', BARQUE.id, COCHE];
  const provenance = { maison: 'Valeur de test' };

  it('admet les modes réservés et les véhicules du catalogue avec des records partiels', () => {
    const speed = { pied: 4, [BARQUE.id]: 7 };
    const billets = { [COCHE]: { price: { interieur: 4 }, ...provenance } };
    const projet = trajet({ modes, speed, provenances: { speed: provenance }, billets });
    expect(parseProject(projet, CAT).worldMap!.routes[0]).toMatchObject({ modes, speed, billets });
    expect(parseProject(trajet({ modes, speed: {}, billets: {} }), CAT).worldMap!.routes[0]).toMatchObject({ speed: {}, billets: {} });
  });

  it('refuse un mode inconnu dans la liste des modes et dans les clés de vitesse', () => {
    expect(() => parseProject(trajet({ modes: ['pied', 'mode-de-voyage-inconnu'] }), CAT)).toThrow(/mode-de-voyage-inconnu/);
    expect(() => parseProject(trajet({
      speed: { 'mode-de-voyage-inconnu': 7 },
      provenances: { speed: provenance },
    }), CAT)).toThrow(/mode-de-voyage-inconnu/);
  });

  it('refuse un billet sur une réserve ou un véhicule sans passage et un prix de classe inconnue', () => {
    const billet = { price: { interieur: 4 }, ...provenance };
    expect(() => parseProject(trajet({ modes, billets: { mer: billet } }), CAT)).toThrow(/« mer »/);
    expect(() => parseProject(trajet({ modes, billets: { [BARQUE.id]: billet } }), CAT)).toThrow(/pas un véhicule à passage payant/);
    expect(() => parseProject(trajet({ modes, billets: { [COCHE]: { ...billet, price: { cabine: 4 } } } }), CAT)).toThrow(/classe « cabine » inconnue/);
  });

  it('distingue une absence de clé d’une valeur explicitement undefined avant la sérialisation', () => {
    expect(() => parseProject(trajet({ modes, speed: { pied: undefined } }), CAT)).toThrow();
    expect(() => parseProject(trajet({ modes, billets: { [COCHE]: undefined } }), CAT)).toThrow();
    expect(() => parseProject(trajet({ modes, billets: { [COCHE]: { price: { interieur: undefined }, ...provenance } } }), CAT)).toThrow();
  });

  it('exige un libellé de transition, y compris pour un POI qui porte la valeur undefined', () => {
    const poi = { id: 'passage', pos: { x: 0, y: 0 }, sceneId: { id: 's2' }, label: undefined };
    const places = [{ ...place('s1'), poi: [poi] }, place('s2')];
    const doc = projet([scene('s1'), scene('s2')], { worldMap: { ...wm, places } });
    expect(() => parseProject(doc, CAT)).toThrow(/point d’intérêt qui mène à une scène porte son « label »/);
  });
});

describe('parseProject — validation du format projet', () => {
  it('document valide → scènes restituées', () => {
    expect(parseProject(projet([scene('s1'), scene('s2')]), CAT).scenes.map((s) => s.id)).toEqual(['s1', 's2']);
  });

  it('worldMap optionnel : présent → restitué ; absent → undefined', () => {
    expect(parseProject(projet([scene('s1')], { worldMap: wm }), CAT).worldMap).toEqual(wm);
    expect(parseProject(projet([scene('s1')]), CAT).worldMap).toBeUndefined();
  });

  /** Une carte à régions : l'Empire contient le Reikland, où se tient le lieu `s1` ; la route `liaison` traverse
   *  l'Empire. `regions` remplace les régions. */
  const carteARegions = (regions: Record<string, unknown>[] = [
    { id: 'empire', label: 'Empire' },
    { id: 'reikland', label: 'Reikland', parent: { id: 'empire' }, decalageMeteo: 10, provenanceDuDecalage: { maison: 'Valeur de test' } },
  ]) => ({
    ...wm, regions,
    places: [{ ...place('s1'), region: { id: 'reikland' } }, place('s2')],
    routes: [{ id: 'liaison', a: { id: 's1' }, b: { id: 's2' }, km: 2, modes: ['pied'], region: { id: 'empire' } }],
  });

  it('les régions de la carte, leur parent et la région d’un lieu et d’une route survivent à l’export', () => {
    const carte = carteARegions();
    const { scenes, worldMap, narratif, ...identite } = parseProject(projet([scene('s1'), scene('s2')], { worldMap: carte }), CAT);
    expect(worldMap).toEqual(carte);
    const exporte = projetVersDepot(documentDeProjet(identite, scenes, { worldMap, narratif }), CAT);
    expect(parseProject(JSON.parse(JSON.stringify(exporte)), CAT).worldMap).toEqual(carte);
  });

  it('refuse un parent de région inconnu, une région de lieu inconnue et une imbrication circulaire', () => {
    const lire = (carte: Record<string, unknown>) => () => parseProject(projet([scene('s1'), scene('s2')], { worldMap: carte }), CAT);
    expect(lire(carteARegions([{ id: 'empire', label: 'Empire' }, { id: 'reikland', label: 'Reikland', parent: { id: 'bretonnie' } }]))).toThrow(/bretonnie/);
    expect(lire({ ...carteARegions(), places: [{ ...place('s1'), region: { id: 'kislev' } }, place('s2')] })).toThrow(/kislev/);
    expect(lire(carteARegions([
      { id: 'empire', label: 'Empire', parent: { id: 'reikland' } },
      { id: 'reikland', label: 'Reikland', parent: { id: 'empire' } },
    ]))).toThrow(/la région « empire » se contient elle-même par ses régions parentes/);
  });

  it('refuse une ville dont un lieu ou le contour sort du cadre de son plan, 0 à 100 sur chaque axe (#4277)', () => {
    const lire = (carte: Record<string, unknown>) => () => parseProject(projet([scene('s1'), scene('s2')], { worldMap: carte }), CAT);
    const ville = (contour: { x: number; y: number }[]) => [{ id: 'empire', label: 'Empire' }, { id: 'reikland', label: 'Reikland', parent: { id: 'empire' }, plan: { pos: { x: 300, y: 50 } }, contour }];
    const dedans = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }];
    const enVille = (pos: { x: number; y: number }) => ({ ...carteARegions(ville(dedans)), places: [{ ...place('s1'), pos, region: { id: 'reikland' } }, { ...place('s2'), pos: { x: -5, y: 140 } }] });
    expect(lire(enVille({ x: 100, y: 0 }))).not.toThrow();
    expect(lire(enVille({ x: 101, y: 50 }))).toThrow(/le lieu « s1 » sort du cadre du plan de la ville « reikland »/);
    expect(lire(carteARegions(ville([...dedans, { x: 50, y: -1 }])))).toThrow(/le contour de la région « reikland » sort du cadre du plan de la ville « reikland »/);
  });

  it('refuse tout point dont le cadre est une ville hors de son plan : contour d’une sous-région, symbole d’une ville imbriquée, décor (#4277)', () => {
    const lire = (carte: Record<string, unknown>) => () => parseProject(projet([scene('s1'), scene('s2')], { worldMap: carte }), CAT);
    const sous = (patch: Record<string, unknown>) => carteARegions([
      { id: 'empire', label: 'Empire' },
      { id: 'reikland', label: 'Reikland', parent: { id: 'empire' }, plan: { pos: { x: 300, y: 50 } } },
      { id: 'quartier', label: 'Quartier', parent: { id: 'reikland' }, ...patch },
    ]);
    const contour = (y: number) => [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y }];
    expect(lire(sous({ contour: contour(100) }))).not.toThrow();
    expect(lire(sous({ contour: contour(101) }))).toThrow(/le contour de la région « quartier » sort du cadre du plan de la ville « reikland »/);
    expect(lire(sous({ plan: { pos: { x: 0, y: 100 } } }))).not.toThrow();
    expect(lire(sous({ plan: { pos: { x: -1, y: 50 } } }))).toThrow(/le symbole de la ville « quartier » sort du cadre du plan de la ville « reikland »/);
    const decor = (pos: { x: number; y: number }) => ({ plan: { pos: { x: 10, y: 10 }, decor: {
      poses: [{ id: 'colline', motif: 'relief/colline', pos }],
      zones: [{ id: 'bois', motif: 'vegetation/sapin', contour: [{ x: 0, y: 0 }, { x: 10, y: 0 }, pos], graine: 1 }],
      traces: [{ id: 'riviere', motif: 'eau/riviere', points: [{ x: 0, y: 0 }, pos] }],
    } } });
    expect(lire(sous(decor({ x: 100, y: 100 })))).not.toThrow();
    for (const quoi of ['la pose « colline »', 'la zone « bois »', 'le tracé « riviere »'])
      expect(lire(sous(decor({ x: 100, y: 120 })))).toThrow(`${quoi} du décor sort du cadre du plan de la ville « quartier »`);
  });

  it('refuse un lieu ou une ville au point même du symbole d’une ville sœur, sur le même cadre (#4277)', () => {
    const lire = (carte: Record<string, unknown>) => () => parseProject(projet([scene('s1'), scene('s2')], { worldMap: carte }), CAT);
    const deuxVilles = (pos: { x: number; y: number }, ville2: { x: number; y: number }) => ({
      ...carteARegions([
        { id: 'empire', label: 'Empire' },
        { id: 'reikland', label: 'Reikland', parent: { id: 'empire' }, plan: { pos: { x: 30, y: 40 } } },
        { id: 'talabecland', label: 'Talabecland', parent: { id: 'empire' }, plan: { pos: ville2 } },
      ]),
      places: [{ ...place('s1'), pos: { x: 30, y: 40 }, region: { id: 'reikland' } }, { ...place('s2'), pos, region: { id: 'empire' } }],
    });
    expect(lire(deuxVilles({ x: 31, y: 40 }, { x: 70, y: 60 })), 'le lieu s1 au même point, mais au cadre de la ville').not.toThrow();
    expect(lire(deuxVilles({ x: 30, y: 40 }, { x: 70, y: 60 }))).toThrow(/le lieu « s2 » se pose au point même du symbole de la ville « reikland », sur le même cadre/);
    expect(lire(deuxVilles({ x: 31, y: 40 }, { x: 30, y: 40 }))).toThrow(/la ville « talabecland » se pose au point même du symbole de la ville « reikland », sur le même cadre/);
  });

  it('refuse une ville dont l’id est celui d’un lieu : son symbole sur le cadre parent porterait l’id du lieu (#4277)', () => {
    const lire = (id: string) => () => parseProject(projet([scene('s1'), scene('s2')], { worldMap: carteARegions([{ id: 'empire', label: 'Empire' }, { id: 'reikland', label: 'Reikland', parent: { id: 'empire' } }, { id, label: 'Ville', parent: { id: 'empire' }, plan: { pos: { x: 50, y: 50 } } }]) }), CAT);
    expect(lire('ville')).not.toThrow();
    expect(lire('s2')).toThrow(/la ville « s2 » porte l'id d'un lieu de la carte/);
  });

  it.each([5, 31, -40])('refuse le décalage de météo %s, hors de 0 et de ±10 à ±30', (decalageMeteo) => {
    const regions = [{ id: 'empire', label: 'Empire' }, { id: 'reikland', label: 'Reikland', decalageMeteo, provenanceDuDecalage: { maison: 'Valeur de test' } }];
    expect(() => parseProject(projet([scene('s1'), scene('s2')], { worldMap: carteARegions(regions) }), CAT)).toThrow(/décalage de météo vaut 0/);
  });

  it('refuse un décalage de météo sans sa provenance', () => {
    const regions = [{ id: 'empire', label: 'Empire' }, { id: 'reikland', label: 'Reikland', decalageMeteo: 10 }];
    expect(() => parseProject(projet([scene('s1'), scene('s2')], { worldMap: carteARegions(regions) }), CAT)).toThrow(/provenance manquante/);
  });

  it('un numéro de forme `schema` (autre format) → refus EXPLICITE, nommé à la racine', () => {
    expect(() => parseProject(projet([scene('s1')], { schema: 18 }), CAT))
      .toThrow(/^Projet d’un autre format, ou mal formé — JSON invalide contre son schéma :\n {2}- \(racine\): Clé non reconnue : "schema"/);
  });

  it('scenes manquant ou non-tableau → lève', () => {
    const { scenes: _sans, ...sansScenes } = projet([]);
    expect(() => parseProject(sansScenes, CAT)).toThrow(/Projet d’un autre format, ou mal formé/);
    expect(() => parseProject(projet([], { scenes: 'nope' }), CAT)).toThrow(/Projet d’un autre format, ou mal formé/);
  });

  it('formats ANTÉRIEURS (tableau de scènes nu, scène unique, null) → lèvent', () => {
    expect(() => parseProject([scene('s1')], CAT)).toThrow(/Projet d’un autre format, ou mal formé/); // ancien : tableau nu
    expect(() => parseProject(scene('s1'), CAT)).toThrow(/Projet d’un autre format, ou mal formé/); // ancien : scène unique
    expect(() => parseProject(null, CAT)).toThrow(/Projet d’un autre format, ou mal formé/);
  });

  it('scène SANS ses collections optionnelles → normalisée, ne crashe pas validateScene', () => {
    // Reproduit le crash « Ouvrir → L'Embuscade » (TypeError sur s.encounters.map, dans `validateScene`) :
    // une scène qui n'écrit pas `encounters`/`dialogues`/… les reçoit de `normalizeScene`.
    const { layers: _l, entities: _e, dialogues: _d, triggers: _t, encounters: _n, flags: _f, ...nue } = scene('nue');
    const { scenes } = parseProject(projet([nue]), CAT);
    expect(scenes[0].encounters).toEqual([]);
    expect(scenes[0].dialogues).toEqual([]);
    expect(scenes[0].triggers).toEqual([]);
    expect(scenes[0].entities).toEqual([]);
    expect(scenes[0].flags).toEqual({});
    expect(scenes[0].layers.length).toBeGreaterThan(0);
    expect(() => validateScene(scenes, undefined, undefined, CAT)).not.toThrow();
  });

  it('MapPlace.port (Index des ports, MDG 78-81) survit au round-trip via parseProject', () => {
    // Un Lieu-port complet : taille/richesse/production/surplus/demande/cosmopolite/signal — édité
    // par la section « Port » de WorldMapEditor, préservé tel quel par le round-trip du projet.
    const port = {
      taille: 4, richesse: 5, production: [PLAQUE, POISSON],
      surplus: { [POISSON]: 1 }, demande: { [SEL]: 2 }, cosmopolite: true, signal: 'phare',
    };
    const mapWithPort = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: 'Havre du Large', pos: { x: 50, y: 50 }, scene: { id: 's1' }, port }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapWithPort as never });
    const round = parseProject(JSON.parse(JSON.stringify(doc)), CAT);
    expect(round.worldMap!.places[0].port).toEqual(port);
  });

  it('#217 : MapPlace.port.navalPort seul → résolu aux valeurs du catalogue naval-ports.json au chargement', () => {
    const mapWithRef = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: PORT_DE_LA_DUNE.label, pos: { x: 50, y: 50 }, scene: { id: 's1' }, port: { navalPort: { id: PORT_DE_LA_DUNE.id } } }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapWithRef as never });
    const round = parseProject(JSON.parse(JSON.stringify(doc)), CAT);
    const port = round.worldMap!.places[0].port!;
    expect(port.taille).toBe(5);
    expect(port.richesse).toBe(3);
    expect(port.navalPort).toEqual({ id: PORT_DE_LA_DUNE.id });
    const depot = projetVersDepot(round, CAT);
    expect(depot.worldMap!.places[0].port).toEqual({ navalPort: { id: PORT_DE_LA_DUNE.id } });
    expect(parseProject(depot, CAT).worldMap!.places[0].port).toEqual(port);
  });

  it('le même projet hérite du port et du sol de son catalogue, puis se réécrit sans recopier ses défauts', () => {
    const port = { ...PORT_DE_LA_DUNE, id: 'port-du-livre-prive' };
    const catalogue = (taille: number, terrain: 'terre' | 'sable') => catalogueDeTest({
      ...livreDe(CAT),
      'naval-ports.json': [{ ...port, taille }],
      'semences-de-scene.json': { ...CAT['semences-de-scene.json'], terrain: { id: terrain } },
    });
    const a = catalogue(2, 'terre');
    const b = catalogue(4, 'sable');
    const { layers: _layers, ...nue } = scene('s1');
    const placeAuPort = { ...place('s1'), port: { navalPort: { id: port.id }, richesse: 1 } };
    const doc = projet([nue], { worldMap: { ...wm, places: [placeAuPort] } });
    const luA = parseProject(doc, a);
    const luB = parseProject(doc, b);
    expect(luA.worldMap?.places[0].port).toMatchObject({ taille: 2, richesse: 1 });
    expect(luB.worldMap?.places[0].port).toMatchObject({ taille: 4, richesse: 1 });
    expect(luA.scenes[0].layers).toEqual([{ z: 0, tiles: Array(9).fill('terre') }]);
    expect(luB.scenes[0].layers).toEqual([{ z: 0, tiles: Array(9).fill('sable') }]);
    expect(parseSceneDeProjet(nue, b).layers).toEqual(luB.scenes[0].layers);
    expect(projetVersDepot(luA, a).worldMap?.places[0].port).toEqual(placeAuPort.port);
    expect(projetVersDepot(luB, b).worldMap?.places[0].port).toEqual(placeAuPort.port);
    expect(projetVersDepot(luA, b).worldMap?.places[0].port).toEqual({ ...placeAuPort.port, taille: 2 });
    expect(placeAuPort.port).toEqual({ navalPort: { id: port.id }, richesse: 1 });
  });

  it('#217 : MapPlace.port.navalPort + surcharge locale → la surcharge gagne sur le catalogue', () => {
    const mapWithOverride = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: PORT_DE_LA_DUNE.label, pos: { x: 50, y: 50 }, scene: { id: 's1' }, port: { navalPort: { id: PORT_DE_LA_DUNE.id }, taille: 1 } }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapWithOverride as never });
    const round = parseProject(JSON.parse(JSON.stringify(doc)), CAT);
    const port = round.worldMap!.places[0].port!;
    expect(port.taille).toBe(1); // surcharge locale
    expect(port.richesse).toBe(3); // hérité du catalogue
  });

  it('#217 : MapPlace.port SANS ref → comportement inchangé (aucune résolution)', () => {
    const port = { taille: 2, richesse: 2, production: [SEL] };
    const mapNoRef = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: 'Port maison', pos: { x: 50, y: 50 }, scene: { id: 's1' }, port }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapNoRef as never });
    const round = parseProject(JSON.parse(JSON.stringify(doc)), CAT);
    expect(round.worldMap!.places[0].port).toEqual(port);
  });

  it('#217 : MapPlace.port.navalPort inconnue → erreur EXPLICITE (fail-fast, jamais un port silencieusement vide)', () => {
    const mapBadRef = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: 'Nulle-part', pos: { x: 50, y: 50 }, scene: { id: 's1' }, port: { navalPort: { id: 'port-qui-n-existe-pas' } } }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapBadRef as never });
    expect(() => parseProject(JSON.parse(JSON.stringify(doc)), CAT)).toThrow(/Carte du monde › lieux « l1 » › port › port du catalogue › identifiant: « port-qui-n-existe-pas » est absent du catalogue des ports \(naval-ports\.json\)/);
  });

  it('resolvePortRef : sans ref, retourne le port TEL QUEL (même référence)', () => {
    const port = { taille: 3, richesse: 3, production: [] };
    expect(resolvePortRef(port, CAT)).toBe(port);
  });

  it('#217 : resolvePortRef({ ref }) SPARSE (picker) — le catalogue l\'emporte sur le port neuf de l\'éditeur', () => {
    // Verrou anti-régression : le port neuf de l'éditeur (`portNeuf`, taille:2, richesse:2) ne doit JAMAIS écraser le catalogue.
    const resolved = resolvePortRef({ navalPort: { id: PORT_DE_LA_DUNE.id } }, CAT);
    expect(resolved!.taille).toBe(5);
    expect(resolved!.richesse).toBe(3);
  });

  it('#4357 : le signal du port vient du catalogue, une surcharge locale l\'emporte', () => {
    expect(resolvePortRef({ navalPort: { id: PORT_DU_CLOCHER.id } }, CAT)!.signal).toBe('clocher');
    expect(resolvePortRef({ navalPort: { id: PORT_DE_LA_DUNE.id }, signal: 'phare' }, CAT)!.signal).toBe('phare');
    expect(portVersDepot(resolvePortRef({ navalPort: { id: PORT_DE_LA_DUNE.id }, signal: 'phare' }, CAT), CAT)).toEqual({ navalPort: { id: PORT_DE_LA_DUNE.id }, signal: 'phare' });
    expect(portVersDepot(resolvePortRef({ navalPort: { id: PORT_DU_CLOCHER.id }, signal: 'clocher' }, CAT), CAT)).toEqual({ navalPort: { id: PORT_DU_CLOCHER.id } });
  });
});

describe('portVersDepot — forme canonique : une surcharge égale au catalogue disparaît (#680)', () => {
  it('chaque port du catalogue : résolu puis rendu au dépôt, il redevient `{ ref }`, et se re-résout à l’identique', () => {
    expect(navalPorts.length, 'catalogue vide — rien ne serait mesuré').toBeGreaterThan(0);
    for (const { id } of navalPorts) {
      const resolu = resolvePortRef({ navalPort: { id: id } }, CAT);
      expect(portVersDepot(resolu, CAT), id).toEqual({ navalPort: { id: id } });
      expect(resolvePortRef(portVersDepot(resolu, CAT), CAT), id).toEqual(resolu);
    }
  });

  it('une SURCHARGE qui diffère du catalogue survit ; celle qui l’égale disparaît', () => {
    const [{ id }] = navalPorts;
    const def = resolvePortRef({ navalPort: { id: id } }, CAT)!;
    const autreTaille = def.taille === 1 ? 2 : 1;
    const surcharge = { navalPort: { id: id }, taille: autreTaille, production: [...def.production, 'commerce-local'] };
    expect(portVersDepot(resolvePortRef(surcharge, CAT), CAT)).toEqual(surcharge);
    expect(portVersDepot(resolvePortRef({ navalPort: { id: id }, richesse: def.richesse }, CAT), CAT)).toEqual({ navalPort: { id: id } });
  });

  it('sans ref, le port est rendu TEL QUEL (même référence) ; ref inconnue → la même erreur que resolvePortRef', () => {
    const port: MapPlace['port'] = { taille: 2, richesse: 2, production: [] };
    expect(portVersDepot(port, CAT)).toBe(port);
    expect(() => portVersDepot({ navalPort: { id: 'port-fantome' }, taille: 1, richesse: 1, production: [] }, CAT)).toThrow(/réf de port inconnue "port-fantome"/);
  });
});

/**
 * placeServices — API UNIQUE des services d'un lieu (#343). Compose port + marché + services de
 * catalogue + auberge (propre OU dérivée de la scène) en une liste, sans dupliquer la vérité (port/
 * marché/offre de repos sont RÉFÉRENCÉS, jamais recopiés).
 */
describe('placeServices — vocabulaire unique des services de lieu (#343)', () => {
  const place = (patch: Partial<MapPlace>): MapPlace =>
    ({ id: lieuDeTest('l1'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 's1' }, ...patch });

  it('lieu COMPLET (port + marché + auberge propre) → 3 services, port, marché et couchages RÉFÉRENCÉS ; le profil du marché à la Taille et à la Richesse du port', () => {
    const port = { taille: 4, richesse: 5, production: [PLAQUE] };
    const market: NonNullable<MapPlace['market']> = { produits: [CIDRE] };
    const couchages = [{ id: 'repas' as const, source: { book: 'livre-de-base', page: 302 } }];
    const p = place({ port, market, services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, rest: { qualiteDuRepos: 'grande', couchages } }] });
    const svc = placeServices(p, undefined, CAT);
    expect(svc.map((s) => s.category)).toEqual(['port', 'marche', 'auberge']);
    expect(svc[0].port).toBe(p.port); // référence, pas une copie
    expect(svc[1].market).toBe(p.market);
    expect(marcheDuLieu(p, conditionCtx({ flags: {}, gameTime: 0 })), 'le profil du marché à la Taille et à la Richesse du port').toEqual({ ...market, taille: 4, richesse: 5 });
    expect(svc[2].rest).toEqual({ places: { auberge: true }, quality: 'grande', couchages });
    expect(svc[2].rest?.couchages).toBe(couchages);
    expect(svc[2].label).toBe('Auberge de la Traverse');
    expect(svc[0].icon).toBe('voyage/phare');
    expect(svc[1].icon).toBe('marchand/pieces');
  });

  it('services de catalogue (temple/forgeron) → catégorie « autre », libellé/icône du catalogue', () => {
    const svc = placeServices(place({ services: [{ id: etablissementDeTest('temple'), kind: { id: 'temple' } }, { id: etablissementDeTest('forgeron'), kind: { id: 'forgeron' } }] }), undefined, CAT);
    expect(svc.map((s) => s.id)).toEqual(['temple', 'forgeron']);
    expect(svc.every((s) => s.category === 'autre')).toBe(true);
    expect(svc[0].label).toBe('Temple du Clocher');
    expect(svc[0].icon).toBe('foi/priere');
  });

  it('hameau NU (aucun service, aucune scène offrant l\'auberge) → liste VIDE', () => {
    expect(placeServices(place({}), undefined, CAT)).toEqual([]);
  });

  it('auberge DÉRIVÉE de l\'offre de repos de la scène si non déclarée en service propre', () => {
    const scene = { id: 's1', rest: { auberge: true, camp: true } } as Scene;
    const svc = placeServices(place({}), scene, CAT);
    expect(svc.map((s) => s.category)).toEqual(['auberge']);
    expect(svc[0].rest).toEqual({ places: { auberge: true, maison: undefined, camp: true }, quality: 'normale', couchages: couchagesDeLAubergeDeScene(CAT) });
  });

  it('l\'établissement d\'hébergement l\'emporte : pas de doublon avec l\'offre de la scène, ni de ses lieux ou de sa qualité', () => {
    const scene = { id: 's1', rest: { auberge: true, maison: true, qualiteDuRepos: 'pietre' } } as Scene;
    const svc = placeServices(place({ services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }] }), scene, CAT);
    expect(svc.filter((s) => s.category === 'auberge')).toHaveLength(1);
    expect(svc[0].rest).toEqual({ places: { auberge: true }, quality: 'normale', couchages: couchagesDeLAubergeDeScene(CAT) });
  });

  it('offre d\'auberge via une restZone de la scène (pas seulement scene.rest)', () => {
    const scene = { id: 's1', restZones: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, places: { auberge: true } }] } as Scene;
    const svc = placeServices(place({}), scene, CAT);
    expect(svc.map((s) => s.category)).toEqual(['auberge']);
  });
});

/**
 * La PORTE de schéma du seam (#1466 T3-a) : `parseProject` fait traverser un document par
 * `projetSchema` (`validateDocument`), seul contrôle de forme (#2404). Le refus de
 * `encounters[].enemies` est le DURCISSEMENT acté par la purge `f20f16e65` (2026-06-13) : l'app
 * ne produit pas ce champ.
 */
describe('parseProject — porte de schéma', () => {
  it('`encounters[].enemies` (forme ANTÉRIEURE) est refusé PAR SON NOM, jamais absorbé en silence', () => {
    const doc = projet([{ ...scene('s1'), encounters: [{ id: 'e1', enemies: [{ ref: 'gobelin', count: 2 }] }] }]);
    expect(() => parseProject(doc, CAT)).toThrow(/scène « s1 » › rencontres « e1 »: Clé non reconnue : "enemies"/);
  });

  it('un nœud `null` dans un Flow est REFUSÉ par les deux portes, jamais purgé', () => {
    const flow = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'x' } }, null] };
    const avecNull = { ...scene('s1'), triggers: [{ id: 't1', rect: { x: 0, y: 0, w: 1, h: 1 }, flow }] };
    expect(() => parseProject(projet([avecNull]), CAT)).toThrow(/déclencheur « t1 » › étape 2: .*null reçu/);
    expect(() => parseSceneDeProjet(avecNull, CAT)).toThrow(/déclencheur « t1 » › étape 2: .*null reçu/);
  });
});

describe.each([
  { porte: 'parseSceneDeProjet', lire: (brute: unknown) => parseSceneDeProjet(brute, CAT) },
  { porte: 'parseProject', lire: (brute: unknown) => parseProject(projet([brute]), CAT).scenes[0] },
])('$porte — offre de couchage de scène', ({ lire }) => {
  const rect = { x: 0, y: 0, w: 1, h: 1 };

  it('préserve l’absence et les offres vides', () => {
    const sansOffre = lire(scene('s1'));
    expect(sansOffre.rest).toBeUndefined();
    expect(sansOffre.restZones).toBeUndefined();

    const restZones = [{ rect, places: {} }];
    const offreVide = lire({ ...scene('s1'), rest: {}, restZones });
    expect(offreVide.rest).toStrictEqual({});
    expect(offreVide.restZones).toStrictEqual(restZones);
  });

  it.each(['pietre', 'normale', 'grande'])('préserve les couchages combinés et la qualité %s', (quality) => {
    const rest = { auberge: true, maison: false, camp: true, qualiteDuRepos: quality };
    const restZones = [{ rect, places: { auberge: false, maison: true, camp: true }, qualiteDuRepos: quality }];
    const chargee = lire({ ...scene('s1'), rest, restZones });
    expect(chargee.rest).toStrictEqual(rest);
    expect(chargee.restZones).toStrictEqual(restZones);
  });

  it.each([
    { variante: 'bord dans l’offre globale', repos: { rest: { bord: true } }, faute: /Clé non reconnue : "bord"/ },
    {
      variante: 'bord dans les places d’une zone',
      repos: { restZones: [{ rect, places: { bord: true } }] },
      faute: /Clé non reconnue : "bord"/,
    },
    {
      variante: 'qualité dans les places d’une zone',
      repos: { restZones: [{ rect, places: { quality: 'normale' } }] },
      faute: /Clé non reconnue : "quality"/,
    },
    { variante: 'couchage global non booléen', repos: { rest: { maison: 'oui' } }, faute: /chez soi:.*booléen attendu/ },
    {
      variante: 'couchage de zone non booléen',
      repos: { restZones: [{ rect, places: { maison: 'oui' } }] },
      faute: /chez soi:.*booléen attendu/,
    },
    { variante: 'qualité globale inconnue', repos: { rest: { qualiteDuRepos: 'confortable' } }, faute: /qualité: Option invalide/ },
    {
      variante: 'qualité de zone inconnue',
      repos: { restZones: [{ rect, places: {}, qualiteDuRepos: 'confortable' }] },
      faute: /qualité: Option invalide/,
    },
  ])('refuse la variante « $variante »', ({ repos, faute }) => {
    expect(() => lire({ ...scene('s1'), ...repos })).toThrow(faute);
  });
});

describe('parseProject — offre de l’établissement', () => {
  const livre = 'livre-de-test';
  const typeDeService = 'hebergement-de-test';
  const cat = catalogueDeTest({
    ...livreDe(CAT),
    'books.json': [{ id: livre, type: 'books', label: 'Livre de test', abbr: 'LDT', langue: 'VF', folder: null }],
    'lieux-services.json': [...LIVRE_DES_SERVICES_DE_CARTE['lieux-services.json'], { id: typeDeService, type: 'lieux-services', label: 'Hébergement de test', icon: 'repos/lit', hebergement: true }],
  });

  function lireLHebergement(rest: Record<string, unknown>) {
    const services = [{ id: 'auberge', kind: { id: typeDeService }, rest }];
    const worldMap = { ...wm, places: [{ ...place('s1'), services }] };
    return parseProject(projet([scene('s1')], { worldMap }), cat).worldMap?.places[0].services?.[0].rest;
  }

  it('préserve la qualité et les couchages d’auberge sourcées', () => {
    const rest = { qualiteDuRepos: 'grande', couchages: [{ id: 'chambre', source: { book: livre, page: 1 } }] };
    expect(lireLHebergement(rest)).toStrictEqual(rest);
  });

  it.each(['auberge', 'maison', 'camp', 'bord'])('refuse le booléen de couchage %s', (cle) => {
    expect(() => lireLHebergement({ [cle]: true })).toThrow(`Clé non reconnue : "${cle}"`);
  });
});

describe('quaiDuGroupe', () => {
  it('un même bateau est à quai dans un lieu sans port si le catalogue le dit fluvial', () => {
    const fluvial = catalogueDeTest({ ...NAVIGATION_DE_TEST, 'vehicles.json': [BARQUE] });
    const maritime = catalogueDeTest({ ...NAVIGATION_DE_TEST, 'vehicles.json': [{ ...BARQUE, hull: { ...BARQUE.hull }, voies: [{ voie: { id: 'maritime' } }] }] });
    const lieu = lieuDeTest('halte');
    const s = {
      compagnieDuGroupe: ID_DE_LA_COMPAGNIE_DU_GROUPE,
      compagnies: [{ id: ID_DE_LA_COMPAGNIE_DU_GROUPE, label: 'Groupe', reserve: [], position: { lieu } }],
      worldMap: { ...wm, places: [{ ...place('s1'), id: lieu }] },
    };
    const navire = { vehicleId: BARQUE.id };
    const ctx = conditionCtx({ flags: {}, gameTime: 0 });
    expect(quaiDuGroupe(s, navire, ctx, fluvial)).toEqual({ escale: lieu });
    expect(quaiDuGroupe(s, navire, ctx, maritime)).toEqual({});
  });
});

describe('la région où se tient le groupe (`ouSeTient`, `regionDe`, `dansLaRegion`, MyEdO/game#5490)', () => {
  const EMPIRE = regionDeTest('empire');
  const REIKLAND = regionDeTest('reikland');
  const AVERLAND = regionDeTest('averland');
  /** L'Empire contient le Reikland et l'Averland ; le Bourg est au Reikland, le Hameau d'aucune région ; la route du
   *  Bourg au Hameau traverse l'Empire. */
  const carte = carteEcrite({
    ...wm,
    regions: [{ id: 'empire', label: 'Empire' }, { id: 'reikland', label: 'Reikland', parent: { id: 'empire' } }, { id: 'averland', label: 'Averland', parent: { id: 'empire' } }],
    places: [{ ...place('bourg'), region: { id: 'reikland' } }, place('hameau')],
    routes: [{ id: 'chemin', a: { id: 'bourg' }, b: { id: 'hameau' }, km: 12, modes: ['pied'], region: { id: 'empire' } }],
  });
  const region = (id: IdDeRegion) => carte.regions?.find((r) => r.id === id);
  const enVoyage = {
    routeId: 'chemin', fromPlaceId: lieuDeTest('bourg'), toPlaceId: lieuDeTest('hameau'), mode: 'pied',
    hoursPerDay: 1, km: 12, kmDone: 6, diseasesAtStart: [], interrupted: false,
  } as const;

  it('`ouSeTient` : le lieu de la position du groupe, la route de son trajet hors de tout lieu, rien hors carte', () => {
    const etat = etatInitialDuJeu(0);
    expect(ouSeTient({ ...etat, ...avecLaPosition(etat, { lieu: lieuDeTest('bourg') }), travelPlan: enVoyage })).toEqual({ lieu: lieuDeTest('bourg') });
    expect(ouSeTient({ ...etat, ...avecLaPosition(etat, null), travelPlan: enVoyage })).toEqual({ route: 'chemin' });
    expect(ouSeTient({ ...etat, ...avecLaPosition(etat, null), travelPlan: null })).toBeUndefined();
    const auTour = { trajets: { [etat.compagnieDuGroupe]: { route: 'chemin' } } } as unknown as typeof etat.tourDeCampagne;
    expect(ouSeTient({ ...etat, ...avecLaPosition(etat, null), travelPlan: null, tourDeCampagne: auTour }), 'au tour de campagne').toEqual({ route: 'chemin' });
  });

  it('`regionDe` : la région la plus interne d’un lieu ou d’une route ; aucune pour un lieu sans région ni hors carte', () => {
    expect(regionDe(carte, { lieu: lieuDeTest('bourg') })).toEqual(region(REIKLAND));
    expect(regionDe(carte, { route: 'chemin' })).toEqual(region(EMPIRE));
    expect(regionDe(carte, { lieu: lieuDeTest('hameau') })).toBeUndefined();
    expect(regionDe(carte, undefined)).toBeUndefined();
    expect(regionDe(null, { lieu: lieuDeTest('bourg') })).toBeUndefined();
  });

  it('`dansLaRegion` : une portée touche sa région et ses sous-régions, jamais une région sœur ni sa parente', () => {
    expect(dansLaRegion(carte, REIKLAND, region(REIKLAND)), 'la région').toBe(true);
    expect(dansLaRegion(carte, EMPIRE, region(REIKLAND)), 'une sous-région').toBe(true);
    expect(dansLaRegion(carte, AVERLAND, region(REIKLAND)), 'une région sœur').toBe(false);
    expect(dansLaRegion(carte, REIKLAND, region(EMPIRE)), 'la région parente').toBe(false);
    expect(dansLaRegion(carte, REIKLAND, undefined), 'hors région').toBe(false);
  });
});

describe('distancesDepuis — distances depuis un lieu sur un ensemble de routes', () => {
  /** A —4— B —1— C, et A —9— C, D isolé derrière C (C —2— D). */
  const carte = carteEcrite({
    ...wm,
    places: ['a', 'b', 'c', 'd'].map(place),
    routes: [
      { id: 'ab', a: { id: 'a' }, b: { id: 'b' }, km: 4, modes: ['pied'] },
      { id: 'bc', a: { id: 'b' }, b: { id: 'c' }, km: 1, modes: ['pied'] },
      { id: 'ac', a: { id: 'a' }, b: { id: 'c' }, km: 9, modes: ['pied'] },
      { id: 'cd', a: { id: 'c' }, b: { id: 'd' }, km: 2, modes: ['pied'] },
    ],
  });
  const depuis = (cout: (r: MapRoute) => number) => (lieu: IdDeLieu) => arcsDesRoutes(carte.routes.filter((r) => r.a.id === lieu || r.b.id === lieu), lieu, cout);
  const km = (r: MapRoute) => kmDeLaRoute(carte, r);

  it('le plus court chemin de chaque lieu, au coût de la route, et la route du premier pas', () => {
    const { distance, premierPas } = distancesDepuis(lieuDeTest('a'), depuis(km));
    expect(Object.fromEntries(distance)).toEqual({ a: 0, b: 4, c: 5, d: 7 });
    expect(Object.fromEntries([...premierPas].map(([l, r]) => [l, r.id]))).toEqual({ b: 'ab', c: 'ab', d: 'ab' });
  });

  it('le coût est celui que l’appelant donne, et un lieu évité n’est jamais traversé', () => {
    const enHeures = distancesDepuis(lieuDeTest('a'), depuis((r) => (r.id === 'bc' ? 10 : km(r) / 2)));
    expect(Object.fromEntries(enHeures.distance)).toEqual({ a: 0, b: 2, c: 4.5, d: 5.5 });
    const sansB = distancesDepuis(lieuDeTest('a'), depuis(km), new Set([lieuDeTest('b')]));
    expect(Object.fromEntries(sansB.distance)).toEqual({ a: 0, c: 9, d: 11 });
  });
});

describe('produitsDuProfil — colonne Produits d’un profil commercial (MDG 81 l.15)', () => {
  it('le marqueur « commerce » nomme la plaque tournante ; seules les marchandises se listent', () => {
    const { plaque, marchandises } = produitsDuProfil([PLAQUE, POISSON], CAT);
    expect(plaque).toBeTruthy();
    expect(marchandises).toEqual([findCargoEntryById(POISSON, CAT)!.label]);
  });
});
