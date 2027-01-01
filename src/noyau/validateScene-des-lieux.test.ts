/** Le verdict d'une scène sur ses lieux : points d'intérêt, assises, repos, port. */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { architectureSelectionForWarning, validateScene } from './validateScene';
import { emptyNarratif } from './monde/campaignNarratif';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { enjeuParleSousCatalogue } from '../data/schemas/catalogue/enjeuDeCascade';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { startOf, type Scene } from './monde/scene';
import * as zones from './monde/zones';
import { scenePlanDefects } from './planDefects';
import { unreachableDescriptiveZones } from './mapQC';
import { addEntity } from './sceneEdit/entites';
import { deleteSel } from './sceneEdit/selection';
import { paintTiles } from './sceneEdit/terrain';
import { setSceneFlags, setSceneLabel } from './sceneEdit/racine';
import { setSceneScalaires } from './sceneEdit/porteurs';
import { toggleEdgeWall } from './sceneEdit/murs';
import { relaisAEtage } from '../scenes/fixtures/plans.testkit';
import { scenario as fenetreEcuries } from '../scenes/test-scenarios/23-fenetre-ecuries';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { WorldMap, MapPlace, PlacePoi } from './worldMap';
import type { SeatAssignments } from './monde/seating';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { PERSONNAGE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { flowFromEffects } from './monde/flow';
import { base, CAT, msgs, source } from './validateScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

describe('validateScene — POI de plan (#345 phase 5)', () => {
  // `services` : le lieu doit RÉSOUDRE (`placeServices`) la cible d'un POI de service (#360 — un POI
  // peut aussi cibler le port/marché AUTOMATIQUES du lieu, `port`/`marche`, sans service déclaré).
  const place = (poi: MapPlace['poi'], services?: MapPlace['services']): MapPlace => ({ id: lieuDeTest('lieu'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 'A' }, poi, services });
  const wm = (poi: MapPlace['poi'], services?: MapPlace['services']): WorldMap => ({ id: 'w', label: 'Carte', places: [place(poi, services)], routes: [] });

  it('POI bien formé ciblant une scène du projet → aucune erreur', () => {
    const w = validateScene([base()], wm([{ id: 'poi-1', label: 'Entrée', pos: { x: 10, y: 10 }, sceneId: { id: 'A' } }]), undefined, CAT);
    expect(w.filter((x) => x.level === 'error')).toEqual([]);
  });

  it('POI bien formé ciblant un établissement DÉCLARÉ par le lieu, sans libellé → aucune erreur', () => {
    const w = validateScene([base()], wm(
      [{ id: 'poi-1', pos: { x: 10, y: 10 }, service: { id: 'auberge-miteuse' } }],
      [{ id: etablissementDeTest('auberge-miteuse'), kind: { id: 'auberge' }, label: 'Les lits miteux' }],
    ), undefined, CAT);
    expect(w.filter((x) => x.level === 'error')).toEqual([]);
  });

  it('POI ciblant le PORT automatique du lieu (`service` `port`, sans service déclaré) → aucune erreur', () => {
    const w = validateScene([base()], {
      id: 'w', label: 'Carte',
      places: [{
        id: lieuDeTest('lieu'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 'A' },
        port: { navalPort: undefined, taille: 1, richesse: 1, production: [] } as unknown as MapPlace['port'],
        poi: [{ id: 'poi-1', pos: { x: 10, y: 10 }, service: { id: 'port' } }],
      }],
      routes: [],
    }, undefined, CAT);
    expect(w.filter((x) => x.level === 'error')).toEqual([]);
  });

  it('id de POI dupliqué (même lieu) → erreur du SCHÉMA de carte, le POI répété nommé par son libellé', () => {
    const w = validateScene([base()], wm([
      { id: 'poi-1', label: 'A', pos: { x: 1, y: 1 }, sceneId: { id: 'A' } },
      { id: 'poi-1', label: 'B', pos: { x: 2, y: 2 }, sceneId: { id: 'A' } },
    ]), undefined, CAT);
    expect(w.filter((x) => x.level === 'error')).toEqual([
      expect.objectContaining({ scope: 'worldMap', refId: 'poi-1', message: 'points d’intérêt « B » : « poi-1 » dupliqué : « id » identifie l’élément dans sa liste, il y est unique.' }),
    ]);
  });

  it('id de POI dupliqué d’un lieu à l’AUTRE → erreur de carte, l’id et le lieu qui le porte déjà sont le sujet', () => {
    const w = validateScene([base()], {
      id: 'w', label: 'Carte', routes: [],
      places: [
        { ...place([{ id: 'poi-1', label: 'A', pos: { x: 1, y: 1 }, sceneId: { id: 'A' } }]), id: lieuDeTest('lieu-1'), label: 'Lieu 1' },
        { ...place([{ id: 'poi-1', label: 'B', pos: { x: 2, y: 2 }, sceneId: { id: 'A' } }]), id: lieuDeTest('lieu-2'), label: 'Lieu 2' },
      ],
    }, undefined, CAT);
    expect(w.filter((x) => x.level === 'error')).toEqual([
      expect.objectContaining({ scope: 'worldMap', refId: 'poi-1', message: 'points d’intérêt « B » : POI « poi-1 » déjà posé au lieu « lieu-1 » : un id de POI est unique sur la carte.' }),
    ]);
  });

  it('ni scène ni service (cible absente) → erreur EXCLUSIVE', () => {
    const w = validateScene([base()], wm([{ id: 'poi-1', label: 'Rien', pos: { x: 1, y: 1 } } as unknown as PlacePoi]), undefined, CAT);
    expect(msgs(w).some((m) => /cible EXCLUSIVE/.test(m))).toBe(true);
  });

  it('scène ET service à la fois → erreur EXCLUSIVE', () => {
    const w = validateScene([base()], wm([{ id: 'poi-1', label: 'Les deux', pos: { x: 1, y: 1 }, sceneId: { id: 'A' }, service: { id: 'auberge' } } as unknown as PlacePoi]), undefined, CAT);
    expect(msgs(w).some((m) => /cible EXCLUSIVE/.test(m))).toBe(true);
  });

  it('POI vers une scène sans libellé, POI vers un service avec libellé → erreur du SCHÉMA sur « label »', () => {
    const w = validateScene([base()], wm([
      { id: 'poi-1', pos: { x: 1, y: 1 }, sceneId: { id: 'A' } } as unknown as PlacePoi,
      { id: 'poi-2', label: 'Copie', pos: { x: 2, y: 2 }, service: { id: 'auberge' } } as unknown as PlacePoi,
    ], [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }]), undefined, CAT);
    expect(msgs(w).filter((m) => /« label »/.test(m))).toEqual([
      expect.stringContaining('un point d’intérêt qui mène à une scène porte son « label »'),
      expect.stringContaining('un point d’intérêt qui vise un service ne porte aucun « label »'),
    ]);
  });

  it('sceneId inexistant → erreur', () => {
    const w = validateScene([base()], wm([{ id: 'poi-1', label: 'Fantôme', pos: { x: 1, y: 1 }, sceneId: { id: 'nope' } }]), undefined, CAT);
    expect(msgs(w).some((m) => /scène inexistante/.test(m))).toBe(true);
  });

  it('POI vers un établissement que le lieu ne déclare pas → erreur du SCHÉMA (les établissements du lieu nommés) et du lieu', () => {
    const w = validateScene([base()], wm([{ id: 'poi-1', pos: { x: 1, y: 1 }, service: { id: 'nawak' } }], [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }]), undefined, CAT);
    const erreurs = msgs(w.filter((x) => x.level === 'error'));
    expect(erreurs.some((m) => /nawak/.test(m) && /établissements du lieu/.test(m)), erreurs.join('\n')).toBe(true);
    expect(erreurs).toContain('POI « nawak » → service absent du lieu « nawak »');
  });

  it('POI vers un type du catalogue que le lieu n’offre pas → erreur, le POI nommé par son id faute de service', () => {
    const w = validateScene([base()], wm([{ id: 'poi-1', pos: { x: 1, y: 1 }, service: { id: 'temple' } }]), undefined, CAT);
    expect(msgs(w.filter((x) => x.level === 'error'))).toEqual(['POI « temple » → service absent du lieu « temple »']);
  });

  it('une réponse prend l’offre d’un établissement de la carte : absente, un avis ; l’établissement absent, une erreur', () => {
    const id = etablissementDeTest('auberge');
    const carte = wm([], [{ id, kind: { id: 'auberge' }, offres: [{ id: 'dormir', label: 'Dormir', flow: flowFromEffects([]), temps: { minutes: 0 } }] }]);
    const dite = (etablissement: typeof id, offre: string): Scene => ({
      ...base(),
      dialogues: [{ id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [{ id: 'c', label: 'Prendre', offre: { etablissement: { id: etablissement }, offre } }] }] }],
    });
    const avis = (etablissement: typeof id, offre: string) =>
      validateScene([dite(etablissement, offre)], carte, undefined, CAT).filter((w) => w.message.includes('la réponse « Prendre »')).map((w) => [w.level, w.message]);
    expect(avis(id, 'dormir')).toEqual([]);
    expect(avis(id, 'absente')).toEqual([['warn', `Dialogue « d » → la réponse « Prendre » prend une offre absente « absente » de l’établissement « ${id} »`]]);
    expect(avis(etablissementDeTest('nulle-part'), 'dormir')).toEqual([['error', 'Dialogue « d » → la réponse « Prendre » s’adresse à un établissement inexistant « nulle-part »']]);
  });

  it('deux établissements du même id dans un lieu → erreur du SCHÉMA', () => {
    const w = validateScene([base()], wm(undefined, [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }, { id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }]), undefined, CAT);
    expect(msgs(w.filter((x) => x.level === 'error')).some((m) => /« auberge » dupliqué/.test(m))).toBe(true);
  });

  it('établissement déclaré sous l’id d’un service AUTOMATIQUE du lieu → erreur', () => {
    const w = validateScene([base()], {
      id: 'w', label: 'Carte', routes: [],
      places: [{
        ...place(undefined, [{ id: etablissementDeTest('port'), kind: { id: 'temple' } }]),
        port: { navalPort: undefined, taille: 1, richesse: 1, production: [] } as unknown as MapPlace['port'],
      }],
    }, undefined, CAT);
    expect(msgs(w.filter((x) => x.level === 'error'))).toEqual(['Lieu « Lieu » → deux services du lieu portent l’identifiant « port »']);
  });

  it('établissement sous l’id `auberge` alors que la scène du lieu offre l’auberge : refusé en doublon s’il n’héberge pas, l’auberge de la scène refusée s’il héberge', () => {
    const scene = { ...base(), rest: { auberge: true } };
    const erreurs = (services: MapPlace['services']) => msgs(validateScene([scene], wm(undefined, services), undefined, CAT).filter((x) => x.level === 'error'));
    expect(erreurs([{ id: etablissementDeTest('auberge'), kind: { id: 'temple' } }]), 'un temple nommé « auberge » croise l’auberge de la scène')
      .toEqual(['Lieu « Lieu » → deux services du lieu portent l’identifiant « auberge »']);
    expect(erreurs([{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }]), 'l’auberge déclarée porte seule l’offre de repos')
      .toEqual([`Scène « ${scene.label} » → le lieu « Lieu » déclare l’hébergement « auberge » : l’auberge est celle de l’établissement, retire-la de la scène`]);
  });
});

/**
 * ASSISE AUTHORÉE — invariant de DOCUMENT : la `pos` d'un PNJ authoré assis EST exactement la case
 * d'abord résolue de sa place (sa position LOGIQUE : c'est de là qu'il s'est assis et là qu'il se
 * relève). La case du MEUBLE (round de l'ancre) n'est pas une position de corps :
 * les 4 places de la table ronde y tiennent toutes, et elle est solide.
 */
describe('validateScene — assise authorée (`Scene.seatAssignments`)', () => {
  /** Table ronde en (2,2) cap `N` → abords : nord (2,1), est (3,2), sud (2,3), ouest (1,2). */
  const ABORD = { nord: { x: 2, y: 1 }, est: { x: 3, y: 2 }, sud: { x: 2, y: 3 }, ouest: { x: 1, y: 2 } };
  function attable(seatAssignments: SeatAssignments, pnjPos = ABORD.nord) {
    const s = base();
    s.entities.push({ id: 'table-1', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: 'table-ronde-4-tabourets' }, facing: 'N' });
    s.entities.push({ id: 'pnj-1', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: pnjPos });
    s.seatAssignments = seatAssignments;
    return s;
  }

  it('assise saine (PNJ posé sur l’abord de sa place) = 0 avertissement', () => {
    expect(validateScene([attable({ 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-1' } } } })], undefined, undefined, CAT)).toEqual([]);
    expect(validateScene([attable({ 'table-1': { 'place-4': { kind: 'entite', entityId: { id: 'pnj-1' } } } }, ABORD.ouest)], undefined, undefined, CAT)).toEqual([]);
  });

  it('juge la même assise selon les places du meuble dans chaque catalogue privé', () => {
    const table = entreeDe('props', 'table-ronde-4-tabourets', CAT)!;
    const livre = livreDe(CAT);
    const avecPlace = catalogueDeTest({ ...livre, 'props.json': [table] });
    const sansPlace = catalogueDeTest({ ...livre, 'props.json': [{ ...table, seatSlots: [] }] });
    const scene = attable({ 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-1' } } } });
    expect(validateScene([scene], undefined, undefined, avecPlace)).toEqual([]);
    expect(msgs(validateScene([scene], undefined, undefined, sansPlace))).toContainEqual(
      expect.stringContaining("n'offre pas de place « place-1 »"),
    );
    expect(validateScene([scene], undefined, undefined, avecPlace)).toEqual([]);
  });

  it('meuble, place et personnage inexistants portent chacun leur erreur NOMMÉE', () => {
    const absent = attable({ 'nulle-part': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-1' } } } });
    expect(msgs(validateScene([absent], undefined, undefined, CAT)).some((m) => /« nulle-part\/place-1 ».*« pnj-1 ».*aucun décor/.test(m))).toBe(true);

    const place = attable({ 'table-1': { plafond: { kind: 'entite', entityId: { id: 'pnj-1' } } } });
    expect(msgs(validateScene([place], undefined, undefined, CAT)).some((m) => /« table-1\/plafond ».*n'offre pas de place « plafond »/.test(m))).toBe(true);

    const corps = attable({ 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'fantome' } } } });
    expect(msgs(validateScene([corps], undefined, undefined, CAT)).some((m) => /« table-1\/place-1 ».*aucun personnage « fantome »/.test(m))).toBe(true);
  });

  it('un PNJ assis POSÉ ailleurs que sur l’ABORD de sa place est une erreur qui dit les deux cases', () => {
    const w = validateScene([attable({ 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-1' } } } }, { x: 4, y: 0 })], undefined, undefined, CAT);
    expect(w.some((x) => x.refId === 'pnj-1' && /est posé en \(4,0\) alors que l’abord de sa place est en \(2,1\)/.test(x.message))).toBe(true);
  });

  it('un PNJ posé sur la case du MEUBLE est REFUSÉ (l’ancienne règle inversée ne doit pas revenir)', () => {
    const w = validateScene([attable({ 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-1' } } } }, { x: 2, y: 2 })], undefined, undefined, CAT);
    expect(w.some((x) => x.refId === 'pnj-1' && /est posé en \(2,2\) alors que l’abord de sa place est en \(2,1\)/.test(x.message))).toBe(true);
  });

  it('chaque place a SON abord : la même `pos` ne vaut pas pour deux places différentes', () => {
    // `pnj-1` posé sur l'abord NORD mais affecté à l'EST → refus nommant l'abord de l'est.
    const w = validateScene([attable({ 'table-1': { 'place-2': { kind: 'entite', entityId: { id: 'pnj-1' } } } }, ABORD.nord)], undefined, undefined, CAT);
    expect(w.some((x) => x.refId === 'pnj-1' && /« table-1\/place-2 ».*\(2,1\).*l’abord de sa place est en \(3,2\)/.test(x.message))).toBe(true);
  });

  it('une place tenue par le GROUPE ne réclame aucune entité de scène', () => {
    expect(validateScene([attable({ 'table-1': { 'place-2': { kind: 'groupe', rang: 1 } } })], undefined, undefined, CAT)).toEqual([]);
  });
});

describe('validateScene — point d’entrée hors de la convention de pose (`borneALaCarte`)', () => {
  const entrees = (entryPoints: Scene['entryPoints']) =>
    validateScene([{ ...base(), entryPoints }], undefined, undefined, CAT).filter((w) => w.message.startsWith('Point d\'entrée'));

  it('signale un point d’entrée hors carte ou hors d’une case entière, rattaché à son id', () => {
    const avis = entrees({ dehors: { x: 5, y: 0 }, negatif: { x: 1, y: -1 }, demi: { x: 1.5, y: 2 } });
    expect(avis.map((w) => [w.level, w.scope, w.refId])).toEqual([
      ['warn', 'scene', 'dehors'], ['warn', 'scene', 'negatif'], ['warn', 'scene', 'demi'],
    ]);
    expect(avis[0].message).toContain('(5,0)');
  });

  it('un point d’entrée posé sur une case de la carte, à tout étage, ne dit rien', () => {
    expect(entrees({ coin: { x: 4, y: 4 }, origine: { x: 0, y: 0 }, etage: { x: 2, y: 2, z: 1 } })).toEqual([]);
  });
});

describe('architectureSelectionForWarning', () => {
  it('sélectionne une cible architecturale de warning par ids stables', () => {
    expect(architectureSelectionForWarning({
      level: 'error',
      sceneId: 'scene',
      scope: 'architecture',
      refId: 'feature-0',
      message: 'Feature invalide',
      architectureRef: { type: 'facadeSection', bodyId: 'corps-0', id: 'facade-0' },
    })).toEqual({ type: 'facadeSection', bodyId: 'corps-0', id: 'facade-0' });
  });

  it('un avertissement hors architecture ne sélectionne rien', () => {
    expect(architectureSelectionForWarning({
      level: 'error', sceneId: 'scene', scope: 'entity', refId: 'e', message: 'x',
      architectureRef: { type: 'architectureBody', id: 'corps-0' },
    })).toBeNull();
  });
});

describe('validateScene — une écriture rend les avertissements d’une validation entière (#4043)', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Un projet de deux scènes bâties (relais à étage, fenêtre sur les écuries), reliées par sa carte du monde, et
   *  un narratif qui porte un objet de campagne. */
  const projetDeTest = () => {
    const scenes = [relaisAEtage(CAT), fenetreEcuries.construire(idsDeTest, CAT).scene];
    const worldMap: WorldMap = {
      id: 'carte-de-test', label: 'Carte de test', routes: [],
      places: scenes.map((scene, i) => ({ id: lieuDeTest(`lieu-${i}`), label: scene.label, pos: { x: i, y: 0 }, scene: { id: scene.id } })),
    };
    return { scenes, worldMap, narratif: { ...emptyNarratif(), objets: [objetDeCampagne({}, CAT)] } };
  };

  /** Les retouches réelles de l'éditeur sur la première scène du projet. */
  const RETOUCHES: readonly [string, (s: Scene) => Scene][] = [
    ['peindre une case', (s) => paintTiles(s, { x: 1, y: 1 }, 'dalle', 1)],
    ['poser un mur', (s) => toggleEdgeWall(s, 5, 5, 'E', 0, 'wall')],
    ['retirer le mur', (s) => toggleEdgeWall(s, 5, 5, 'E', 0, 'wall')],
    ['poser une entité', (s) => addEntity(s, { id: 'pnj-sonde', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 3, y: 3 } }, undefined, CAT)],
    ['retirer l’entité', (s) => deleteSel(s, { type: 'entity', id: 'pnj-sonde' }, CAT)],
    ['renommer la scène', (s) => setSceneLabel(s, `${s.label} (retouchée)`)],
    ['décrire', (s) => setSceneScalaires(s, { desc: 'Une description retouchée.' })],
    ['changer la météo', (s) => setSceneScalaires(s, { meteo: { temps: { id: 'pluie' }, visibilite: { id: 'brouillard' } } })],
    ['poser un drapeau', (s) => setSceneFlags(s, { sonde: true })],
  ];

  it('après chaque retouche, ceux du projet cloné (identités neuves), ordre compris', { timeout: 60_000 }, () => {
    const projet = projetDeTest();
    let scenes = projet.scenes;
    for (const [nom, retouche] of RETOUCHES) {
      scenes = [retouche(scenes[0]), ...scenes.slice(1)];
      const clone = structuredClone({ scenes, worldMap: projet.worldMap, narratif: projet.narratif });
      expect(validateScene(scenes, projet.worldMap, projet.narratif, CAT), nom).toEqual(validateScene(clone.scenes, clone.worldMap, clone.narratif, CAT));
    }
    const terrains = collectionDuCatalogue('terrains', CAT).map((terrain) =>
      terrain.id === 'plancher' ? { ...terrain, walkable: !terrain.walkable } : terrain);
    const cat = catalogueDeTest({ ...livreDe(CAT), 'terrains.json': terrains });
    const clone = structuredClone({ scenes, worldMap: projet.worldMap, narratif: projet.narratif });
    expect(validateScene(scenes, projet.worldMap, projet.narratif, cat))
      .toEqual(validateScene(clone.scenes, clone.worldMap, clone.narratif, cat));
  });

  /** Les cases de zone que lisent les défauts de plan et les pièces inatteignables pendant `f` (`sceneZoneTiles`,
   *  espionnée sur son namespace) : zéro si aucun des deux audits ne se refait. */
  function auditsRefaits(f: () => void): number {
    let n = 0;
    const ns = zones as unknown as Record<string, unknown>;
    const vrai = ns.sceneZoneTiles as (...a: unknown[]) => unknown;
    vi.spyOn(ns, 'sceneZoneTiles', 'get').mockReturnValue((...a: unknown[]) => (n++, vrai(...a)));
    f();
    vi.restoreAllMocks();
    return n;
  }
  const audits = (s: Scene) => { scenePlanDefects(s, CAT); const depart = startOf(s); if (depart) unreachableDescriptiveZones(s, depart, CAT); };

  it('un libellé ne refait ni les défauts de plan ni la connexité ; une case peinte ne refait que ceux de SA scène', () => {
    const { scenes } = projetDeTest();
    scenes.forEach(audits);
    expect(auditsRefaits(() => audits(setSceneLabel(scenes[0], 'Renommée'))), 'nommer').toBe(0);
    const peinte = paintTiles(scenes[0], { x: 1, y: 1 }, 'dalle', 1);
    expect(auditsRefaits(() => audits(peinte)), 'la scène peinte se refait').toBeGreaterThan(0);
    expect(auditsRefaits(() => scenes.slice(1).forEach(audits)), 'les autres scènes').toBe(0);
  });
});

describe('validateScene — l’offre de repos d’un lieu à hébergement a un porteur, l’établissement (#4277)', () => {
  const carte = (services: MapPlace['services']): WorldMap => ({ id: 'w', label: 'Carte', places: [{ id: lieuDeTest('lieu'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 'A' }, services }], routes: [] });
  const asile: MapPlace['services'] = [{ id: etablissementDeTest('asile'), kind: { id: 'auberge' }, label: 'L’asile' }];
  const erreurs = (scene: Scene, services: MapPlace['services']) => msgs(validateScene([scene], carte(services), undefined, CAT).filter((w) => w.level === 'error'));

  it('la qualité du repos de la scène du lieu est refusée, à la scène', () => {
    const s = { ...base(), rest: { qualiteDuRepos: 'grande' as const } };
    const w = validateScene([s], carte(asile), undefined, CAT).filter((x) => x.level === 'error');
    expect(w.map((x) => [x.scope, x.sceneId, x.message])).toEqual([['scene', s.id, `Scène « ${s.label} » → le lieu « Lieu » déclare l’hébergement « L’asile » : la qualité du repos se règle sur l’établissement, retire-la de la scène`]]);
  });

  it('les couchages d’auberge de la scène du lieu sont refusées, à la scène (#5149)', () => {
    const s = { ...base(), rest: { couchages: [{ id: 'repas' as const, price: { brass: 0 }, source }] } };
    const w = validateScene([s], carte(asile), undefined, CAT).filter((x) => x.level === 'error');
    expect(w.map((x) => [x.scope, x.sceneId, x.message])).toEqual([['scene', s.id, `Scène « ${s.label} » → le lieu « Lieu » déclare l’hébergement « L’asile » : les couchages d’auberge se règlent sur l’établissement, retire-les de la scène`]]);
  });

  it('l’auberge de la scène du lieu est refusée, à la scène', () => {
    const s = { ...base(), rest: { auberge: true } };
    expect(erreurs(s, asile)).toEqual([`Scène « ${s.label} » → le lieu « Lieu » déclare l’hébergement « L’asile » : l’auberge est celle de l’établissement, retire-la de la scène`]);
  });

  it('l’auberge d’une zone de repos de la scène du lieu est refusée, à la scène', () => {
    const s: Scene = { ...base(), restZones: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, places: { auberge: true } }] };
    expect(erreurs(s, asile)).toEqual([`Scène « ${s.label} » → le lieu « Lieu » déclare l’hébergement « L’asile » : l’auberge est celle de l’établissement, retire-la de la scène`]);
  });

  it('la qualité d’une zone de repos de la scène du lieu est refusée, à la scène', () => {
    const s: Scene = { ...base(), restZones: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, places: { camp: true }, qualiteDuRepos: 'pietre' }] };
    expect(erreurs(s, asile)).toEqual([`Scène « ${s.label} » → le lieu « Lieu » déclare l’hébergement « L’asile » : la qualité du repos se règle sur l’établissement, retire-la des zones de repos`]);
  });

  it('deux couchages de même id dans un établissement sont refusées', () => {
    const doublon: MapPlace['services'] = [{ ...asile[0], rest: { couchages: [{ id: 'commune', source }, { id: 'commune', price: { brass: 5 }, source }] } }];
    expect(erreurs(base(), doublon)).toEqual(['lieux « Lieu » › services « L’asile » › repos › couchages « commune » : « commune » dupliqué : « id » identifie l’élément dans sa liste, il y est unique.']);
  });

  it('la qualité du repos de la scène d’un hébergement (`PlaceService.scene`) est refusée, à cette scène (MyEdO/game#5474)', () => {
    const chambre: Scene = { ...emptyScene('scene-test', 5, 5, CAT), id: 'B', label: 'Chambre', rest: { qualiteDuRepos: 'grande' } };
    const w = validateScene([base(), chambre], carte([{ ...asile[0], scene: { id: 'B' } }]), undefined, CAT).filter((x) => x.level === 'error');
    expect(w.map((x) => [x.scope, x.sceneId, x.message])).toEqual([['scene', 'B', 'Scène « Chambre » → le lieu « Lieu » déclare l’hébergement « L’asile » : la qualité du repos se règle sur l’établissement, retire-la de la scène']]);
  });

  it('la scène d’un établissement absente du projet est refusée, au lieu (MyEdO/game#5474)', () => {
    expect(erreurs(base(), [{ ...asile[0], scene: { id: 'Z' } }])).toEqual(['Lieu « Lieu » → l’établissement « L’asile » → scène inexistante « Z »']);
  });

  it('témoin : sans hébergement au lieu, la scène porte sa qualité et son auberge', () => {
    const zones: Scene['restZones'] = [{ rect: { x: 0, y: 0, w: 1, h: 1 }, places: { auberge: true }, qualiteDuRepos: 'pietre' }];
    expect(erreurs({ ...base(), rest: { auberge: true, qualiteDuRepos: 'grande' }, restZones: zones }, [{ id: etablissementDeTest('temple'), kind: { id: 'temple' } }])).toEqual([]);
  });
});

describe('validateScene — l’empreinte d’un membre se juge hors de son propre corps (#4471)', () => {
  const avisDEmpreinte = (s: Scene) => validateScene([s], undefined, undefined, CAT).filter((w) => w.refId === 'dil' && w.message.includes('empreinte'));
  const cour = (...decors: Scene['entities']): Scene => {
    const s = emptyScene('cour', 12, 10, CAT);
    s.entities = [{ id: 'dil', kind: 'personnage', vehicule: { id: 'diligence' }, pos: { x: 4, y: 4 } }, ...decors];
    s.encounters = [{ id: 'enc', members: [{ entityId: { id: 'dil' } }] }];
    return s;
  };

  it('une diligence membre sur un sol libre : aucun avertissement, ses cases ne la barrent pas', () => {
    expect(avisDEmpreinte(cour())).toEqual([]);
  });

  it('un brasero sous la diligence : sa case seule est signalée', () => {
    const [avis] = avisDEmpreinte(cour({ id: 'feu', kind: 'prop', decor: { id: 'brasero' }, pos: { x: 5, y: 5 } }));
    expect(avis?.message).toContain('1 case(s) non marchable(s)');
    expect(avis?.message).toContain('(5,5)');
  });
});

describe('#5473 — le lieu d’un Effet `openPort` se juge dans la carte du projet, à l’éditeur comme au projet', () => {
  const ouvrir = (lieu: string): Effect => ({ type: 'openPort', lieu: { id: lieuDeTest(lieu) } });
  const lieu = (id: string, x: number) => ({ id: lieuDeTest(id), label: id, pos: { x, y: 0 }, scene: { id: 'A' } });
  const carte = (perils: Effect[] = [], places = [lieu('port', 0), lieu('quai', 50)]): WorldMap => ({
    id: 'w', label: 'Carte', places,
    routes: [{ id: 'r', a: { id: lieuDeTest('port') }, b: { id: lieuDeTest('quai') }, km: 10, modes: ['pied'], ...(perils.length ? { perils: [{ label: 'Dérive', chance: 10, effects: perils }] } : {}) }],
  });
  const enScene = (effet: Effect) => {
    const s = base();
    s.triggers = [{ id: 't', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'effet', effet } } as Scene['triggers'][number]];
    return s;
  };
  const refus = (id: string) => `« ${id} » est absent du catalogue des lieux de la carte (collection « worldMap.places » du document).`;
  const erreurs = (scenes: Scene[], wm: WorldMap) => msgs(validateScene(scenes, wm, undefined, CAT).filter((w) => w.level === 'error'));

  it.each(['inconnu', ''])('en scène : un lieu « %s » hors de la carte est refusé', (id) => {
    expect(erreurs([enScene(ouvrir(id))], carte())).toContain(`déclencheur « t » › effet Ouvrir un port › lieu › identifiant : ${refus(id)}`);
  });

  it.each(['inconnu', ''])('en péripétie de route : un lieu « %s » hors de la carte est refusé', (id) => {
    expect(erreurs([base()], carte([ouvrir(id)]))).toContain(`routes « r » › périls 1 › effets 1 › lieu › identifiant : ${refus(id)}`);
  });

  it('un lieu de la carte se désigne ; retiré de la carte, il est refusé', () => {
    expect(erreurs([enScene(ouvrir('quai'))], carte())).toEqual([]);
    const sansLeQuai = carte([], [lieu('port', 0), lieu('quai', 50), lieu('ile', 90)]);
    expect(erreurs([enScene(ouvrir('ile'))], sansLeQuai)).toEqual([]);
    expect(erreurs([enScene(ouvrir('ile'))], { ...sansLeQuai, places: sansLeQuai.places.filter((p) => p.id !== 'ile') })).toContain(`déclencheur « t » › effet Ouvrir un port › lieu › identifiant : ${refus('ile')}`);
  });
});

describe('enjeu dérivé sous catalogue', () => {
  it('juge le porteur dans le catalogue qui contient sa fiche', () => {
    const trait = { ...CAT['traits.json'][0], id: 'trait-prive-de-lenjeu' };
    const avec = catalogueDeTest({ ...livreDe(CAT), 'traits.json': [trait] });
    const sans = catalogueDeTest({ ...livreDe(CAT), 'traits.json': [] });
    const enjeu = { from: { kind: 'trait', id: trait.id } } as const;

    expect(enjeuParleSousCatalogue(enjeu, avec)).toBe(true);
    expect(enjeuParleSousCatalogue(enjeu, sans)).toBe(false);
    expect(enjeuParleSousCatalogue(enjeu, avec)).toBe(true);
  });
});
