/**
 * parseProject — validation de FORME du document de projet (`{ type: 'projet', id, label, versionContenu,
 * scenes, worldMap?, narratif }`). Garde-fou robustesse : un document corrompu ou d'un autre format doit
 * LEVER proprement (capté en amont : l'éditeur affiche son refus, pas un crash), jamais être parsé en
 * silence ni migré (#2404).
 */
import { describe, it, expect } from 'vitest';
import {
  parseProject,
  parseSceneDeProjet,
  documentDeProjet,
  projetVersDepot,
  resolvePortRef,
  portVersDepot,
  placeServices,
  couchagesDeLAubergeDeScene,
  produitsDuProfil,
  quaiDuGroupe,
  type MapPlace,
} from './worldMap';
import { findCargoEntryById } from '../engine/cargo';
import { validateScene } from './validateScene';
import { emptyScene, type Scene } from './monde/scene';
import { emptyNarratif } from './monde/campaignNarratif';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { regionsDuPaquetSchema } from '../data/schemas/defs-scenes/projet';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));
const navalPorts = collectionDuCatalogue('navalPorts', CAT);
const lieuxServices = CAT['lieux-services.json'];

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
  const modes = ['pied', 'monture', 'mer', 'barque-fluviale', 'diligence'];
  const provenance = { maison: 'Valeur de test' };

  it('admet les modes réservés et les véhicules du catalogue avec des records partiels', () => {
    const speed = { pied: 4, 'barque-fluviale': 7 };
    const billets = { diligence: { prix: { interieur: 4 }, ...provenance } };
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
    const billet = { prix: { interieur: 4 }, ...provenance };
    expect(() => parseProject(trajet({ modes, billets: { mer: billet } }), CAT)).toThrow(/« mer »/);
    expect(() => parseProject(trajet({ modes, billets: { 'barque-fluviale': billet } }), CAT)).toThrow(/pas un véhicule à passage payant/);
    expect(() => parseProject(trajet({ modes, billets: { diligence: { ...billet, prix: { cabine: 4 } } } }), CAT)).toThrow(/classe « cabine » inconnue/);
  });

  it('distingue une absence de clé d’une valeur explicitement undefined avant la sérialisation', () => {
    expect(() => parseProject(trajet({ modes, speed: { pied: undefined } }), CAT)).toThrow();
    expect(() => parseProject(trajet({ modes, billets: { diligence: undefined } }), CAT)).toThrow();
    expect(() => parseProject(trajet({ modes, billets: { diligence: { prix: { interieur: undefined }, ...provenance } } }), CAT)).toThrow();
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

  it('la région rattache les scènes d’un lieu cartographié et d’un lieu hors carte et survit à l’export', () => {
    const scenes = [scene('s1'), scene('s2')];
    const regions = { ouest: ['Ouest', ['s1', 's2']] };
    const { scenes: lues, worldMap, narratif, regions: regionsLues, ...identite } = parseProject(projet(scenes, {
      worldMap: { ...wm, places: [place('s1')] },
      regions,
    }), CAT);
    expect(regionsLues).toEqual(regions);
    const exporte = projetVersDepot(documentDeProjet(identite, lues, { worldMap, narratif, regions: regionsLues }), CAT);
    expect(parseProject(JSON.parse(JSON.stringify(exporte)), CAT).regions).toEqual(regions);
    expect(documentDeProjet(identite, lues, { worldMap, narratif })).not.toHaveProperty('regions');
  });

  it('une région refuse une scène inconnue et une scène déjà rattachée', () => {
    const scenes = [scene('s1'), scene('s2')];
    const ouest = ['Ouest', ['s1']];
    expect(() => parseProject(projet(scenes, {
      regions: { ouest, est: ['Est', ['s-inconnue']] },
    }), CAT)).toThrow(/s-inconnue/);
    expect(() => parseProject(projet(scenes, {
      regions: { ouest, est: ['Est', ['s2', 's1']] },
    }), CAT)).toThrow(/La scène « s1 » est déjà rattachée à la région « ouest »/);
  });

  it.each(['constructor', 'prototype', 'avec espace'])('le projet refuse la clé de région « %s »', (id) => {
    const regions = { [id]: ['Ouest', ['s1']] };
    expect(() => parseProject(projet([scene('s1')], { regions }), CAT)).toThrow(`« ${id} »: Clé invalide dans record`);
  });

  it('le paquet refuse la clé __proto__ avant le filtrage des clés du record', () => {
    const scenes = [scene('s1')];
    const regions = { ['__proto__']: ['Ouest', ['s1']] };
    expect(() => parseProject(projet(scenes, { regions }), CAT)).toThrow();
    const res = parserSousCatalogue(regionsDuPaquetSchema, { scenes, regions }, CAT);
    expect(res.error?.issues).toContainEqual(expect.objectContaining({ path: ['regions', '__proto__'], message: 'Clé de région « __proto__ » invalide.' }));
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
    // Reproduit le crash « Ouvrir → L'Embuscade » (TypeError sur s.encounters.map, validateScene.ts:59) :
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

  it('MapPlace.port (Index des ports, MDG 15) survit au round-trip via parseProject', () => {
    // Un Lieu-port complet : taille/richesse/production/surplus/demande/cosmopolite/signal — édité
    // par la section « Port » de WorldMapEditor, préservé tel quel par le round-trip du projet.
    const port = {
      taille: 4, richesse: 5, production: ['commerce-mer', 'produits-de-luxe-mer'],
      surplus: { 'produits-de-luxe-mer': 1 }, demande: { cereales: 2 }, cosmopolite: true, signal: 'phare',
    };
    const mapWithPort = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: 'Marienburg', pos: { x: 50, y: 50 }, scene: { id: 's1' }, port }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapWithPort as never });
    const round = parseProject(JSON.parse(JSON.stringify(doc)), CAT);
    expect(round.worldMap!.places[0].port).toEqual(port);
  });

  it('#217 : MapPlace.port.ref seul → résolu aux valeurs du catalogue naval-ports.json au chargement', () => {
    const mapWithRef = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: 'Salzenmund', pos: { x: 50, y: 50 }, scene: { id: 's1' }, port: { ref: 'salzenmund' } }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapWithRef as never });
    const round = parseProject(JSON.parse(JSON.stringify(doc)), CAT);
    const port = round.worldMap!.places[0].port!;
    expect(port.taille).toBe(4);
    expect(port.richesse).toBe(4);
    expect(port.ref).toBe('salzenmund');
    const depot = projetVersDepot(round, CAT);
    expect(depot.worldMap!.places[0].port).toEqual({ ref: 'salzenmund' });
    expect(parseProject(depot, CAT).worldMap!.places[0].port).toEqual(port);
  });

  it('le même projet hérite du port et du sol de son catalogue, puis se réécrit sans recopier ses défauts', () => {
    const port = { ...navalPorts[0], id: 'port-du-livre-prive', production: [], surplus: undefined, demande: undefined };
    const catalogue = (taille: number, terrain: 'terre' | 'sable') => catalogueDeTest({
      ...livreDe(CAT),
      'naval-ports.json': [{ ...port, taille }],
      'semences-de-scene.json': { ...CAT['semences-de-scene.json'], terrain: { id: terrain } },
    });
    const a = catalogue(2, 'terre');
    const b = catalogue(4, 'sable');
    const { layers: _layers, ...nue } = scene('s1');
    const placeAuPort = { ...place('s1'), port: { ref: port.id, richesse: 1 } };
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
    expect(placeAuPort.port).toEqual({ ref: port.id, richesse: 1 });
  });

  it('#217 : MapPlace.port.ref + surcharge locale → la surcharge gagne sur le catalogue', () => {
    const mapWithOverride = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: 'Salzenmund', pos: { x: 50, y: 50 }, scene: { id: 's1' }, port: { ref: 'salzenmund', taille: 1 } }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapWithOverride as never });
    const round = parseProject(JSON.parse(JSON.stringify(doc)), CAT);
    const port = round.worldMap!.places[0].port!;
    expect(port.taille).toBe(1); // surcharge locale
    expect(port.richesse).toBe(4); // hérité du catalogue
  });

  it('#217 : MapPlace.port SANS ref → comportement inchangé (aucune résolution)', () => {
    const port = { taille: 2, richesse: 2, production: ['sel'] };
    const mapNoRef = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: 'Port maison', pos: { x: 50, y: 50 }, scene: { id: 's1' }, port }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapNoRef as never });
    const round = parseProject(JSON.parse(JSON.stringify(doc)), CAT);
    expect(round.worldMap!.places[0].port).toEqual(port);
  });

  it('#217 : MapPlace.port.ref inconnue → erreur EXPLICITE (fail-fast, jamais un port silencieusement vide)', () => {
    const mapBadRef = { id: 'm', label: 'Côte', places: [{ id: 'l1', label: 'Nulle-part', pos: { x: 50, y: 50 }, scene: { id: 's1' }, port: { ref: 'port-qui-n-existe-pas' } }], routes: [] };
    const doc = projet([scene('s1')], { worldMap: mapBadRef as never });
    expect(() => parseProject(JSON.parse(JSON.stringify(doc)), CAT)).toThrow(/Carte du monde › lieux « l1 » › port › référence: « port-qui-n-existe-pas » est absent du catalogue des ports \(naval-ports\.json\)/);
  });

  it('resolvePortRef : sans ref, retourne le port TEL QUEL (même référence)', () => {
    const port = { taille: 3, richesse: 3, production: [] };
    expect(resolvePortRef(port, CAT)).toBe(port);
  });

  it('#217 : resolvePortRef({ ref }) SPARSE (picker) — le catalogue l\'emporte sur le port neuf de l\'éditeur', () => {
    // Verrou anti-régression : le port neuf de l'éditeur (`portNeuf`, taille:2, richesse:2) ne doit JAMAIS écraser le catalogue.
    const resolved = resolvePortRef({ ref: 'salzenmund' }, CAT);
    expect(resolved!.taille).toBe(4); // Salzenmund, MDG 15 l.452 — pas le défaut d'auteur (2)
    expect(resolved!.richesse).toBe(4);
  });

  it('#4357 : le signal du port vient du catalogue (Bilbali, clocher — MDG 13 l.351), une surcharge locale l\'emporte', () => {
    expect(resolvePortRef({ ref: 'bilbali' }, CAT)!.signal).toBe('clocher');
    expect(resolvePortRef({ ref: 'salzenmund', signal: 'phare' }, CAT)!.signal).toBe('phare');
    expect(portVersDepot(resolvePortRef({ ref: 'salzenmund', signal: 'phare' }, CAT), CAT)).toEqual({ ref: 'salzenmund', signal: 'phare' });
    expect(portVersDepot(resolvePortRef({ ref: 'bilbali', signal: 'clocher' }, CAT), CAT)).toEqual({ ref: 'bilbali' });
  });
});

describe('portVersDepot — forme canonique : une surcharge égale au catalogue disparaît (#680)', () => {
  it('chaque port du catalogue : résolu puis rendu au dépôt, il redevient `{ ref }`, et se re-résout à l’identique', () => {
    expect(navalPorts.length, 'catalogue vide — rien ne serait mesuré').toBeGreaterThan(0);
    for (const { id } of navalPorts) {
      const resolu = resolvePortRef({ ref: id }, CAT);
      expect(portVersDepot(resolu, CAT), id).toEqual({ ref: id });
      expect(resolvePortRef(portVersDepot(resolu, CAT), CAT), id).toEqual(resolu);
    }
  });

  it('une SURCHARGE qui diffère du catalogue survit ; celle qui l’égale disparaît', () => {
    const [{ id }] = navalPorts;
    const def = resolvePortRef({ ref: id }, CAT)!;
    const autreTaille = def.taille === 1 ? 2 : 1;
    const surcharge = { ref: id, taille: autreTaille, production: [...def.production, 'commerce-local'] };
    expect(portVersDepot(resolvePortRef(surcharge, CAT), CAT)).toEqual(surcharge);
    expect(portVersDepot(resolvePortRef({ ref: id, richesse: def.richesse }, CAT), CAT)).toEqual({ ref: id });
  });

  it('sans ref, le port est rendu TEL QUEL (même référence) ; ref inconnue → la même erreur que resolvePortRef', () => {
    const port: MapPlace['port'] = { taille: 2, richesse: 2, production: [] };
    expect(portVersDepot(port, CAT)).toBe(port);
    expect(() => portVersDepot({ ref: 'port-fantome', taille: 1, richesse: 1, production: [] }, CAT)).toThrow(/réf de port inconnue "port-fantome"/);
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

  it('lieu COMPLET (port + marché + auberge propre) → 3 services, port et couchages RÉFÉRENCÉS, marché à la Taille et à la Richesse du port', () => {
    const port = { taille: 4, richesse: 5, production: ['commerce-mer'] };
    const market: NonNullable<MapPlace['market']> = { produits: ['vin-eau-de-vie'] };
    const couchages = [{ id: 'repas' as const, source: { book: 'livre-de-base', page: 302 } }];
    const p = place({ port, market, services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, rest: { quality: 'grande', couchages } }] });
    const svc = placeServices(p, undefined, CAT);
    expect(svc.map((s) => s.category)).toEqual(['port', 'marche', 'auberge']);
    expect(svc[0].port).toBe(p.port); // référence, pas une copie
    expect(svc[1].market, 'le marché à la Taille et à la Richesse du port').toEqual({ ...market, taille: 4, richesse: 5 });
    expect(svc[2].rest).toEqual({ places: { auberge: true }, quality: 'grande', couchages });
    expect(svc[2].rest?.couchages).toBe(couchages);
    expect(svc[2].label).toBe('Auberge'); // libellé du catalogue lieux-services.json
    expect(svc[0].icon).toBe('voyage/ancre'); // icône LUE au catalogue, pas codée en dur
    expect(svc[1].icon).toBe('marchand/panier');
  });

  it('toute entrée du catalogue lieux-services.json porte une icône (source unique des icônes de service)', () => {
    for (const def of lieuxServices) expect(def.icon, def.id).toBeTruthy();
  });

  it('services de catalogue (temple/forgeron) → catégorie « autre », libellé/icône du catalogue', () => {
    const svc = placeServices(place({ services: [{ id: etablissementDeTest('temple'), kind: { id: 'temple' } }, { id: etablissementDeTest('forgeron'), kind: { id: 'forgeron' } }] }), undefined, CAT);
    expect(svc.map((s) => s.id)).toEqual(['temple', 'forgeron']);
    expect(svc.every((s) => s.category === 'autre')).toBe(true);
    expect(svc[0].label).toBe('Temple');
    expect(svc[0].icon).toBe('foi/chapelle');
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
    const scene = { id: 's1', rest: { auberge: true, maison: true, quality: 'pietre' } } as Scene;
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
 * `encounters[].enemies` est le DURCISSEMENT acté par la purge `f20f16e65` (2026-06-13) : ce champ
 * n'est plus produit par l'app.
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
    const rest = { auberge: true, maison: false, camp: true, quality };
    const restZones = [{ rect, places: { auberge: false, maison: true, camp: true }, quality }];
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
    { variante: 'qualité globale inconnue', repos: { rest: { quality: 'confortable' } }, faute: /qualité: Option invalide/ },
    {
      variante: 'qualité de zone inconnue',
      repos: { restZones: [{ rect, places: {}, quality: 'confortable' }] },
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
    'books.json': [...collectionDuCatalogue('books', CAT), { id: livre, type: 'books', label: 'Livre de test', abbr: 'LDT', language: 'VF', folder: null }],
    'lieux-services.json': [...lieuxServices, { id: typeDeService, type: 'lieux-services', label: 'Hébergement de test', icon: 'repos/lit', hebergement: true }],
  });

  function lireLHebergement(rest: Record<string, unknown>) {
    const services = [{ id: 'auberge', kind: { id: typeDeService }, rest }];
    const worldMap = { ...wm, places: [{ ...place('s1'), services }] };
    return parseProject(projet([scene('s1')], { worldMap }), cat).worldMap?.places[0].services?.[0].rest;
  }

  it('préserve la qualité et les couchages d’auberge sourcées', () => {
    const rest = { quality: 'grande', couchages: [{ id: 'chambre', source: { book: livre, page: 1 } }] };
    expect(lireLHebergement(rest)).toStrictEqual(rest);
  });

  it.each(['auberge', 'maison', 'camp', 'bord'])('refuse le booléen de couchage %s', (cle) => {
    expect(() => lireLHebergement({ [cle]: true })).toThrow(`Clé non reconnue : "${cle}"`);
  });
});

describe('quaiDuGroupe', () => {
  it('un même bateau est à quai dans un lieu sans port si le catalogue le dit fluvial', () => {
    const fiche = vehiculeDuLivreDeTest('barque-du-livre-prive');
    const fluvial = catalogueDeTest({ 'vehicles.json': [{ ...fiche, hull: { ...fiche.hull!, propulsion: 'fluvial' } }] });
    const maritime = catalogueDeTest({ 'vehicles.json': [fiche] });
    const lieu = lieuDeTest('halte');
    const s = {
      compagnieDuGroupe: ID_DE_LA_COMPAGNIE_DU_GROUPE,
      compagnies: [{ id: ID_DE_LA_COMPAGNIE_DU_GROUPE, label: 'Groupe', reserve: [], position: { lieu } }],
      worldMap: { ...wm, places: [{ ...place('s1'), id: lieu }] },
    };
    const navire = { vehicleId: fiche.id };
    expect(quaiDuGroupe(s, navire, fluvial)).toEqual({ escale: lieu });
    expect(quaiDuGroupe(s, navire, maritime)).toEqual({});
  });
});

describe('produitsDuProfil — colonne Produits d’un profil commercial (MDG 15 l.321)', () => {
  it('le marqueur « commerce » nomme la plaque tournante ; seules les marchandises se listent', () => {
    const { plaque, marchandises } = produitsDuProfil(['commerce-mer', 'poisson-sale'], CAT);
    expect(plaque).toBeTruthy();
    expect(marchandises).toEqual([findCargoEntryById('poisson-sale', CAT)!.label]);
  });
});
