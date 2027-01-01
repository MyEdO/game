/**
 * Écrivains de la carte du monde (`./worldMapEdit`) : ce qu'un hôte qui embarque le noyau édite sans
 * écran — défauts, bornes, dédoublonnage, cascades.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { LIVRE_DES_SERVICES_DE_CARTE } from './worldMapCatalogue.testkit';
import { emptyScene, type Scene } from './monde/scene';
import {
  couchagesDeLAubergeDeScene,
  couchagesDuType,
  routesFrom,
  type MapPlace,
  type CouchageDAuberge,
  type PlaceService,
  type MapRoute,
  type WorldMap,
} from './worldMap';
import {
  BORNES_DE_CARTE, ajouterLieu, retirerDuDecor, ajouterZone, basculerMode, ciblerPoi, etablissementAjoute, etablissementNeuf, etablissementRetire, lierLieux, majCarte, majDuDecor, majLieu, majRoute, couchageAjoute, couchagesAuChoix, couchagesChanges, couchagesDeLaScene, couchagesDeLEtablissement, couchageRetire, supprimerLieu, supprimerRoute, typesDEtablissement, ajouterRegion, deplacerSommetDeRegion, supprimerRegion,
  siegeNeuf, siegeRenomme,
} from './worldMapEdit';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { FORET } from '../engine/milieuxDeTest.testkit';
import { MALADIES_DE_TEST, idDeMaladie } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const lieu = (id: string, x: number, y = 50): MapPlace => ({ id: lieuDeTest(id), label: id, pos: { x, y }, scene: { id: 's' } });
const route = (id: string, a: string, b: string, plus: Partial<MapRoute> = {}): MapRoute => ({ id, a: { id: a }, b: { id: b }, km: 5, modes: ['pied'], ...plus }) as MapRoute;
const carte = (places: MapPlace[] = [], routes: MapRoute[] = []): WorldMap => ({ id: 'm', label: 'Carte', places, routes });

const CAT = catalogueDeTest({
  ...LIVRE_DES_SERVICES_DE_CARTE,
  'semences-de-scene.json': LIVRE_DE_SCENE['semences-de-scene.json'],
});

describe('ajouterLieu', () => {
  it('pose le libellé de la semence et la première scène du projet', () => {
    const catalogue = catalogueDeTest({
      ...livreDe(CAT),
      'semences-de-scene.json': { ...CAT['semences-de-scene.json'], lieu: 'Bourg sans nom' },
    });
    const m = ajouterLieu(carte(), 'l1', { x: 50, y: 50 }, [{ id: 'scene-a' }, { id: 'scene-b' }], null, catalogue);
    expect(m.places).toEqual([{ id: 'l1', label: 'Bourg sans nom', pos: { x: 50, y: 50 }, scene: { id: 'scene-a' } }]);
  });

  it('sans scène au projet, la scène liée est vide', () => {
    expect(ajouterLieu(carte(), 'l1', { x: 50, y: 50 }, [], null, CAT).places[0].scene).toEqual({ id: '' });
  });

  it('plafonne la position aux bornes de la carte et l’arrondit', () => {
    const m = ajouterLieu(carte(), 'l1', { x: -20, y: 140.4 }, [], null, CAT);
    expect(m.places[0].pos).toEqual({ x: BORNES_DE_CARTE.x.min, y: BORNES_DE_CARTE.y.max });
    expect(ajouterLieu(carte(), 'l1', { x: 33.6, y: 41.2 }, [], null, CAT).places[0].pos).toEqual({ x: 34, y: 41 });
  });

  it('décale vers la droite un ajout qui chevauche un lieu', () => {
    const m = ajouterLieu(carte([lieu('a', 50), lieu('b', 58)]), 'l1', { x: 50, y: 50 }, [], null, CAT);
    expect(m.places[m.places.length - 1].pos).toEqual({ x: 66, y: 50 });
  });

  it('un ajout sans place libre à droite repart de la borne gauche ; sur une ligne pleine, il s’arrête après un tour, sans boucler', () => {
    let m = carte();
    for (let i = 0; i < 9; i++) m = ajouterLieu(m, `l${i}`, { x: 50, y: 50 }, [], null, CAT);
    expect(m.places.map((p) => p.pos.x)).toEqual([50, 58, 66, 74, 82, 90, 98, 2, 10]);
    const pleine = carte(Array.from({ length: 25 }, (_, i) => lieu(`p${i}`, 2 + 4 * i)));
    expect(ajouterLieu(pleine, 'l', { x: 50, y: 50 }, [], null, CAT).places.slice(-1)[0].pos).toEqual({ x: 50, y: 50 });
  });

  it('refuse un id déjà porté', () => {
    const m = carte([lieu('a', 10)]);
    expect(ajouterLieu(m, 'a', { x: 50, y: 50 }, [], null, CAT)).toBe(m);
  });
});

describe('lierLieux', () => {
  const deux = carte([lieu('a', 10), lieu('b', 80)]);

  it('relie deux lieux par une route de 10 km à pied, à double sens', () => {
    expect(lierLieux(deux, 'r1', 'a', 'b').routes).toEqual([{ id: 'r1', a: { id: 'a' }, b: { id: 'b' }, km: 10, modes: ['pied'] }]);
  });

  it('refuse une paire déjà reliée à double sens, dans un sens comme dans l’autre', () => {
    const m = lierLieux(deux, 'r1', 'a', 'b');
    expect(lierLieux(m, 'r2', 'a', 'b')).toBe(m);
    expect(lierLieux(m, 'r2', 'b', 'a')).toBe(m);
  });

  it('une paire reliée dans un seul sens reçoit la route de l’autre sens', () => {
    const m = carte(deux.places, [route('aller', 'a', 'b', { from: { id: lieuDeTest('a') } })]);
    const r = lierLieux(m, 'retour', 'a', 'b').routes.find((x) => x.id === 'retour');
    expect(r?.from).toEqual({ id: 'b' });
    const apres = lierLieux(m, 'retour', 'a', 'b');
    expect(routesFrom(apres, lieuDeTest('a')).map((x) => x.id)).toEqual(['aller']);
    expect(routesFrom(apres, lieuDeTest('b')).map((x) => x.id)).toEqual(['retour']);
  });

  it('refuse une paire reliée dans ses deux sens par deux routes à sens unique', () => {
    const m = carte(deux.places, [route('aller', 'a', 'b', { from: { id: lieuDeTest('a') } }), route('retour', 'b', 'a', { from: { id: lieuDeTest('b') } })]);
    expect(lierLieux(m, 'r3', 'a', 'b')).toBe(m);
  });

  it('refuse une boucle, un lieu inconnu et un id de route déjà porté', () => {
    expect(lierLieux(deux, 'r1', 'a', 'a')).toBe(deux);
    expect(lierLieux(deux, 'r1', 'a', 'z')).toBe(deux);
    const m = carte([...deux.places, lieu('c', 40)], [route('r1', 'a', 'b')]);
    expect(lierLieux(m, 'r1', 'a', 'c')).toBe(m);
  });
});

describe('suppressions', () => {
  it('supprimer un lieu retire ses routes, et seulement elles', () => {
    const m = carte([lieu('a', 10), lieu('b', 50), lieu('c', 90)], [route('ab', 'a', 'b'), route('bc', 'b', 'c'), route('ca', 'c', 'a')]);
    const apres = supprimerLieu(m, 'a');
    expect(apres.places.map((p) => p.id)).toEqual(['b', 'c']);
    expect(apres.routes.map((r) => r.id)).toEqual(['bc']);
  });

  it('supprimer une route coupe la suite des billets qui la couvrent', () => {
    const m = carte([lieu('a', 10), lieu('b', 50), lieu('c', 90), lieu('d', 70, 20)], [
      route('ab', 'a', 'b', { from: { id: lieuDeTest('a') }, modes: ['diligence'], billets: { diligence: { price: {}, suite: ['bc', 'cd'] } } }),
      route('bc', 'b', 'c', { modes: ['diligence'] }),
      route('cd', 'c', 'd', { modes: ['diligence'], billets: { diligence: { price: {}, depuis: { id: lieuDeTest('c') }, suite: ['bc'] } } }),
    ]);
    const apres = supprimerRoute(m, 'cd');
    expect(apres.routes.map((r) => r.id)).toEqual(['ab', 'bc']);
    expect(apres.routes[0].billets?.diligence?.suite).toEqual(['bc']);
    const sansBc = supprimerRoute(m, 'bc');
    expect(sansBc.routes.find((r) => r.id === 'ab')!.billets!.diligence).toEqual({ price: {} });
    expect(sansBc.routes.find((r) => r.id === 'cd')!.billets!.diligence).toEqual({ price: {}, depuis: { id: 'c' } });
  });

  it('supprimer un lieu coupe aussi la suite des billets qui couvraient ses routes', () => {
    const m = carte([lieu('a', 10), lieu('b', 50), lieu('c', 90)], [
      route('ab', 'a', 'b', { from: { id: lieuDeTest('a') }, modes: ['diligence'], billets: { diligence: { price: {}, suite: ['bc'] } } }),
      route('bc', 'b', 'c', { modes: ['diligence'] }),
    ]);
    expect(supprimerLieu(m, 'c').routes).toEqual([route('ab', 'a', 'b', { from: { id: lieuDeTest('a') }, modes: ['diligence'], billets: { diligence: { price: {} } } })]);
  });
});

describe('patchs et modes', () => {
  it('majCarte, majLieu et majRoute patchent leur cible seule', () => {
    const m = carte([lieu('a', 10), lieu('b', 80)], [route('r', 'a', 'b')]);
    expect(majCarte(m, { label: 'Reikland' }).label).toBe('Reikland');
    expect(majLieu(m, 'a', { label: 'Altdorf' }).places.map((p) => p.label)).toEqual(['Altdorf', 'b']);
    expect(majRoute(m, 'r', { km: 42 }).routes[0].km).toBe(42);
  });

  it('un lieu déplacé reste dans les bornes de la carte', () => {
    const m = majLieu(carte([lieu('a', 10)]), 'a', { pos: { x: 120, y: 1 } });
    expect(m.places[0].pos).toEqual({ x: BORNES_DE_CARTE.x.max, y: BORNES_DE_CARTE.y.min });
  });

  it('basculerMode coche puis décoche ; le dernier mode décoché retombe à pied', () => {
    let m = carte([lieu('a', 10), lieu('b', 80)], [route('r', 'a', 'b', { modes: ['diligence'] })]);
    m = basculerMode(m, 'r', 'monture');
    expect(m.routes[0].modes).toEqual(['diligence', 'monture']);
    m = basculerMode(basculerMode(m, 'r', 'diligence'), 'r', 'monture');
    expect(m.routes[0].modes).toEqual(['pied']);
  });

  it('retirer un mode qui porte un billet est refusé : la carte reste inchangée', () => {
    const billets = { diligence: { price: {} } } as unknown as MapRoute['billets'];
    const m = carte([lieu('a', 10), lieu('b', 80)], [route('r', 'a', 'b', { modes: ['diligence', 'pied'], billets })]);
    expect(basculerMode(m, 'r', 'diligence')).toBe(m);
    expect(majRoute(m, 'r', { modes: ['pied'] })).toBe(m);
    expect(basculerMode(m, 'r', 'pied').routes[0].modes).toEqual(['diligence']);
  });

  it('des modes vidés par un patch retombent à pied', () => {
    const m = carte([lieu('a', 10), lieu('b', 80)], [route('r', 'a', 'b', { voie: { id: 'maritime' }, modes: ['mer'] })]);
    expect(majRoute(m, 'r', { voie: undefined, modes: [] }).routes[0].modes).toEqual(['pied']);
  });
});

describe('établissements d’un lieu (#4277)', () => {
  const avec = (l: MapPlace, ...kinds: PlaceService['kind']['id'][]) => kinds.reduce((x, k) => ({ ...x, ...etablissementAjoute(x, etablissementNeuf(x, k, CAT)) }), l);

  it('un établissement neuf prend l’identifiant de son type, puis le premier suffixe libre, jamais celui d’un service automatique du lieu', () => {
    expect(avec(lieu('a', 10), 'auberge', 'auberge', 'temple').services).toEqual([
      { id: 'auberge', kind: { id: 'auberge' } }, { id: 'auberge-2', kind: { id: 'auberge' } }, { id: 'temple', kind: { id: 'temple' } },
    ]);
    expect(etablissementNeuf({ ...lieu('a', 10), port: { taille: 2, richesse: 2, production: [] } }, 'port', CAT).id).toBe('port-2');
    expect(typesDEtablissement(CAT).map((sv) => sv.id)).not.toContain('port');
  });

  it('un établissement se retire, la liste vidée retirée ; refusé tant qu’un point d’intérêt le vise', () => {
    const l = avec(lieu('a', 10), 'auberge', 'forgeron');
    expect(etablissementRetire(l, 'auberge')).toEqual({ services: [{ id: 'forgeron', kind: { id: 'forgeron' } }] });
    expect(etablissementRetire(avec(lieu('a', 10), 'auberge'), 'auberge')).toEqual({ services: undefined });
    expect(etablissementRetire({ ...l, poi: [{ id: 'p', pos: { x: 1, y: 1 }, service: { id: 'forgeron' } }] }, 'forgeron')).toBeUndefined();
  });

  it('un point d’intérêt change de cible, son identifiant, sa position et son icône gardés', () => {
    const m = carte([{ ...lieu('a', 10), poi: [{ id: 'p', pos: { x: 1, y: 2 }, icon: 'navigation/repos', label: 'Porte', sceneId: { id: 's' } }] }]);
    const service = ciblerPoi(m, 'a', 'p', { service: { id: 'auberge' } });
    expect(service.places[0].poi).toEqual([{ id: 'p', pos: { x: 1, y: 2 }, icon: 'navigation/repos', service: { id: 'auberge' } }]);
    expect(ciblerPoi(service, 'a', 'p', { label: 'Salle', sceneId: { id: 's' } }).places[0].poi).toEqual([{ id: 'p', pos: { x: 1, y: 2 }, icon: 'navigation/repos', label: 'Salle', sceneId: { id: 's' } }]);
  });
});

describe('couchages d’auberge d’un établissement (#4277)', () => {
  const ACE = { book: 'altdorf-couronne-de-l-empire', page: 50, note: 'ACE 23 l.56' };
  /** L'asile de nuit de Miriam : chambre commune 5 sc (vérole urticante 5 %), repas 3 sc (courante galopante 5 %), sans chambre. ACE 23 l.56 */
  const ASILE: CouchageDAuberge[] = [
    { id: 'commune', price: { brass: 5 }, risque: { disease: { id: idDeMaladie('verole-de-test') }, pct: 5 }, source: ACE },
    { id: 'repas', price: { brass: 3 }, risque: { disease: { id: idDeMaladie('courante-de-test') }, pct: 5 }, source: ACE },
  ];
  const avec = (...services: PlaceService[]): MapPlace => ({ ...lieu('a', 10), services });
  const auberge: PlaceService = { id: etablissementDeTest('auberge'), kind: { id: 'auberge' } };
  const asile: PlaceService = { id: etablissementDeTest('asile'), kind: { id: 'auberge' }, rest: { qualiteDuRepos: 'pietre', couchages: ASILE } };
  const couchagesDe = (patch: ReturnType<typeof couchageAjoute>, id: string) => patch?.services?.find((sv) => sv.id === id)?.rest?.couchages?.map((o) => o.id);

  it('retirer le repas d’une auberge qui vend les couchages du livre lui laisse les trois autres, à leur source', () => {
    const patch = couchageRetire(avec(auberge), 'auberge', 'repas', CAT);
    expect(patch?.services?.[0].rest).toEqual({ couchages: couchagesDuType('auberge', CAT).filter((o) => o.id !== 'repas') });
    expect(couchagesDe(patch, 'auberge')).toEqual(['commune', 'chambre', 'grande']);
  });

  it('l’asile vend en plus une chambre du livre, sans prix ni risque propres, ses couchages déclarées et sa qualité gardées', () => {
    const patch = couchageAjoute(avec(asile, auberge), 'asile', 'chambre', CAT);
    expect(patch?.services?.[0].rest).toEqual({ qualiteDuRepos: 'pietre', couchages: [...ASILE, { id: 'chambre', source: { book: 'registre-du-bourg', page: 12 } }] });
    expect(patch?.services?.[1], 'l’autre établissement inchangé').toBe(auberge);
  });

  it('l’asile retire sa commune ; sans plus rien à vendre, sa liste vide reste, qui ne retombe pas sur les couchages du livre', () => {
    const sansCommune = { ...asile, ...couchageRetire(avec(asile), 'asile', 'commune', CAT)!.services![0] };
    expect(sansCommune.rest?.couchages).toEqual([ASILE[1]]);
    expect(couchageRetire(avec(sansCommune), 'asile', 'repas', CAT)?.services?.[0].rest?.couchages).toEqual([]);
  });

  it('un couchage déjà vendu ne s’ajoute pas, un couchage non vendu ne se retire pas, un établissement absent ou qui n’héberge pas ne vend rien', () => {
    const forge: PlaceService = { id: etablissementDeTest('forge'), kind: { id: 'forgeron' } };
    expect([
      couchageAjoute(avec(auberge), 'auberge', 'repas', CAT),
      couchageRetire(avec(asile), 'asile', 'grande', CAT),
      couchageAjoute(avec(forge), 'forge', 'repas', CAT),
      couchageAjoute(avec(auberge), 'absent', 'repas', CAT),
    ]).toEqual([undefined, undefined, undefined, undefined]);
    expect(couchagesDeLEtablissement(avec(forge), 'forge', CAT)).toBeUndefined();
  });

  it('chaque couchage du schéma, à son libellé, se dit vendu ou non', () => {
    expect(couchagesDeLEtablissement(avec(asile), 'asile', CAT)).toEqual([
      { id: 'commune', libelle: 'Chambre commune', vendu: true },
      { id: 'chambre', libelle: 'Chambre', vendu: false },
      { id: 'grande', libelle: 'Grande chambre', vendu: false },
      { id: 'repas', libelle: 'Repas', vendu: true },
    ]);
    expect(couchagesDeLEtablissement(avec(auberge), 'auberge', CAT)?.every((o) => o.vendu), 'sans déclaration, les couchages du livre').toBe(true);
  });
});

describe('couchages d’auberge d’une scène (#5149)', () => {
  const scene = (rest?: Scene['rest'], restZones?: Scene['restZones']): Scene => ({ ...emptyScene('s', 4, 4, CAT), ...(rest ? { rest } : {}), ...(restZones ? { restZones } : {}) });
  const NOTE_NULLE: CouchageDAuberge = { id: 'chambre', price: { brass: 0 }, source: { book: 'livre-de-base', page: 302 } };

  it('une scène sans auberge, ni en entier ni en zone, ne vend rien', () => {
    expect([couchagesDeLaScene(scene(), CAT), couchagesDeLaScene(scene({ camp: true, couchages: [NOTE_NULLE] }), CAT)]).toEqual([undefined, undefined]);
  });

  it('sans déclaration, l’auberge de la scène vend celles de l’auberge de scène ; une zone d’auberge suffit', () => {
    const attendu = { vendus: couchagesDeLAubergeDeScene(CAT), duType: couchagesDeLAubergeDeScene(CAT) };
    expect(couchagesDeLaScene(scene({ auberge: true }), CAT)).toEqual(attendu);
    expect(couchagesDeLaScene(scene(undefined, [{ rect: { x: 0, y: 0, w: 1, h: 1 }, places: { auberge: true } }]), CAT)).toEqual(attendu);
  });

  it('ses couchages déclarées se vendent, se disent au choix, s’augmentent à la source du type et se retirent jusqu’à la liste vide', () => {
    const h = couchagesDeLaScene(scene({ auberge: true, couchages: [NOTE_NULLE] }), CAT)!;
    expect(couchagesAuChoix(h, CAT).filter((o) => o.vendu).map((o) => o.id)).toEqual(['chambre']);
    expect(couchagesChanges(h, { ajouter: 'repas' })).toEqual([NOTE_NULLE, { id: 'repas', source: couchagesDeLAubergeDeScene(CAT).find((o) => o.id === 'repas')!.source }]);
    expect(couchagesChanges(h, { retirer: 'chambre' })).toEqual([]);
    expect([couchagesChanges(h, { ajouter: 'chambre' }), couchagesChanges(h, { retirer: 'repas' })], 'déjà vendu, ou pas vendu : sans objet').toEqual([undefined, undefined]);
  });
});

describe('décor de la carte (#5630)', () => {
  it('une zone semée qui passe à un motif d’aplat perd sa densité et garde sa graine', () => {
    const posee = ajouterZone(carte(), 'z', 'vegetation/sapin', [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 20, y: 30 }], null);
    const dense = majDuDecor(posee, 'zones', 'z', { densite: 3 });
    expect(dense.decor!.zones[0].densite).toBe(3);
    const lac = majDuDecor(dense, 'zones', 'z', { motif: 'eau/lac' }).decor!.zones[0];
    expect(lac).not.toHaveProperty('densite');
    expect([lac.motif, lac.graine]).toEqual(['eau/lac', posee.decor!.zones[0].graine]);
  });

  it('le décor vidé se retire, sauf s’il porte le milieu de son terrain nu (MyEdO/game#7466)', () => {
    const posee = ajouterZone(carte(), 'z', 'vegetation/sapin', [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 20, y: 30 }], null);
    expect(retirerDuDecor(posee, 'zones', 'z')).not.toHaveProperty('decor');
    const nu = { milieu: { id: FORET }, provenanceDuMilieu: { maison: 'fixture' } };
    expect(retirerDuDecor({ ...posee, decor: { ...posee.decor!, ...nu } }, 'zones', 'z').decor).toEqual({ poses: [], zones: [], traces: [], ...nu });
  });
});

describe('régions de la carte (MyEdO/game#5490)', () => {
  const region = (id: string, parent?: string): NonNullable<WorldMap['regions']>[number] =>
    ({ id: regionDeTest(id), label: id, ...(parent ? { parent: { id: regionDeTest(parent) } } : {}) });
  const dans = <N extends object>(n: N, r: string): N => ({ ...n, region: { id: regionDeTest(r) } });
  /** Une province, son fief et le domaine du fief ; un lieu et une route dans le fief, un lieu dans le domaine. */
  const m: WorldMap = {
    ...carte([dans(lieu('a', 10), 'fief'), dans(lieu('b', 60), 'domaine')], [dans(route('ab', 'a', 'b'), 'fief')]),
    regions: [region('province'), region('fief', 'province'), region('domaine', 'fief')],
  };

  it('ajouterRegion déclare la région, son contour plafonné au plan ; refuse un id pris ou un contour de moins de trois sommets', () => {
    const contour = [{ x: -5, y: 10 }, { x: 50, y: 10 }, { x: 30, y: 40 }];
    expect(ajouterRegion(carte(), 'r', 'R', null, contour).regions).toEqual([{ id: 'r', label: 'R', contour: [{ x: 0, y: 10 }, { x: 50, y: 10 }, { x: 30, y: 40 }] }]);
    expect(ajouterRegion(carte(), 'r', 'R', null).regions).toEqual([{ id: 'r', label: 'R' }]);
    expect(ajouterRegion(m, 'fief', 'Autre', null)).toBe(m);
    expect(ajouterRegion(carte(), 'r', 'R', null, contour.slice(0, 2))).toEqual(carte());
  });

  it('deplacerSommetDeRegion pose le sommet de son rang au point, les autres gardés', () => {
    const r = ajouterRegion(carte(), 'r', 'R', null, [{ x: 10, y: 10 }, { x: 50, y: 10 }, { x: 30, y: 40 }]);
    expect(deplacerSommetDeRegion(r, 'r', 1, { x: 55, y: 15 }).regions![0].contour).toEqual([{ x: 10, y: 10 }, { x: 55, y: 15 }, { x: 30, y: 40 }]);
  });

  it('supprimerRegion rattache à sa parente les lieux, les routes et les sous-régions qui la désignent', () => {
    expect(supprimerRegion(m, 'fief')).toEqual({
      ...carte([dans(lieu('a', 10), 'province'), dans(lieu('b', 60), 'domaine')], [dans(route('ab', 'a', 'b'), 'province')]),
      regions: [region('province'), region('domaine', 'province')],
    });
  });

  it('supprimerRegion d’une région racine laisse ses sous-régions sans parente ; la dernière retirée, la carte n’a plus de régions', () => {
    const sansProvince = supprimerRegion(m, 'province');
    expect(sansProvince.regions).toEqual([region('fief'), region('domaine', 'fief')]);
    const vide = supprimerRegion(supprimerRegion(sansProvince, 'fief'), 'domaine');
    expect(vide, 'les lieux et les routes sans région').toEqual(carte([lieu('a', 10), lieu('b', 60)], [route('ab', 'a', 'b')]));
  });

  it('supprimerLieu retire le départ de la carte qui le désigne, et garde celui d’un autre lieu', () => {
    const avecDepart = { ...carte([lieu('a', 10), lieu('b', 60)]), depart: { id: lieuDeTest('a') } };
    expect(supprimerLieu(avecDepart, 'a')).toEqual(carte([lieu('b', 60)]));
    expect(supprimerLieu(avecDepart, 'b')).toEqual({ ...carte([lieu('a', 10)]), depart: { id: lieuDeTest('a') } });
  });

  it('supprimerLieu détache la région dont il est le chef-lieu, et garde celui d’un autre lieu (MyEdO/game#7563)', () => {
    const avecChefLieu = { ...carte([lieu('a', 10), lieu('b', 60)]), regions: [{ ...region('fief'), chefLieu: { id: lieuDeTest('a') } }] };
    expect(supprimerLieu(avecChefLieu, 'a')).toEqual({ ...carte([lieu('b', 60)]), regions: [region('fief')] });
    expect(supprimerLieu(avecChefLieu, 'b')).toEqual({ ...avecChefLieu, places: [lieu('a', 10)] });
  });
});

describe('le conseil d’un lieu (#7769)', () => {
  const conseil = { label: 'Conseil', sieges: [{ id: 'maire', label: 'Le maire' }, { id: 'greffe', label: 'Le greffier', sansVote: true as const }], departage: { id: 'greffe' } };
  const ville: MapPlace = { ...lieu('a', 10), habitants: 100, gouvernement: conseil };

  it('un siège neuf prend le premier identifiant que le conseil laisse libre', () => {
    expect(siegeNeuf([])).toEqual({ id: 'siege', label: 'Siège' });
    expect(siegeNeuf([siegeNeuf([])]).id).toBe('siege-2');
  });

  it('un siège renommé garde son départage ; un identifiant vide, pris, ou la voix du seigneur ne change rien', () => {
    expect(siegeRenomme(ville, 'greffe', ' notaire ')).toEqual({ gouvernement: { ...conseil, sieges: [conseil.sieges[0], { ...conseil.sieges[1], id: 'notaire' }], departage: { id: 'notaire' } } });
    expect(siegeRenomme(ville, 'maire', 'echevin')?.gouvernement?.departage).toEqual(conseil.departage);
    for (const refuse of [' ', 'maire', 'greffe', 'seigneur']) expect(siegeRenomme(ville, 'maire', refuse), refuse).toBeUndefined();
    expect(siegeRenomme(ville, 'absent', 'echevin')).toBeUndefined();
  });
});
