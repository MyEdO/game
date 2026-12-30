import {
  aDesVolets,
  croiseeOuverte,
  edgeOf,
  isWalkable,
  porteEnJeu,
  structureIsDown,
  verrousDe,
  verrousDeLArete,
  verrousMis,
  wallIsOpen,
  type PorteurDeVerrous,
  type Scene,
  type WallSeg,
} from './scene';
import { ouvrirLesPortesBaties, porteBatieOuverte, setDoorOpen } from './gestesDePorte';
import { pointDeCase, tileKey, walkComponentAt, walkComponentsFrom, walkNeighbors, type Pt } from './path';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { PorteDuBati } from './bati/portesDuBati';
import { espaceDeLaScene, type PiedPose } from './espaceDeLaScene';
import { porteeDuContact } from './footprint';
import { memoByRefDeps } from './sceneMemo';
import { aretesA } from './wallIndex';
import { occupiedRoomIds, roomsByTile } from './rooms';
import { sceneMetresPerTile } from '../../geometry/grid';
import { parUnitesDeCode } from '../../lib/ordre.mjs';

export type RoomPortalKind = 'passage' | 'door-open' | 'door-closed';

export interface RoomPortal {
  id: string;
  z: number;
  edge: { x: number; y: number; side: 'N' | 'E' };
  fromZoneId: string | null;
  toZoneId: string | null;
  kind: RoomPortalKind;
  /** Ce qui la tient fermée, tant qu'un verrou est mis (`tenueFermee`). */
  verrous?: PorteurDeVerrous;
  exterior: boolean;
  from: Pt;
  to: Pt;
}

/** Une porte du bâti d'une scène au déplacement libre, l'accès que `RoomPortal` est à une arête. */
export interface PorteBatie {
  id: string;
  kind: 'door-open' | 'door-closed';
  verrous?: PorteurDeVerrous;
  porte: PorteDuBati;
}

/** Les volets d'une croisée (`aDesVolets`), au bord de la case d'un mobile : ouverts, la vue y passe, jamais le pas. */
export interface VoletsAuContact {
  id: string;
  kind: 'volets-ouverts' | 'volets-clos';
  verrous?: undefined;
  /** La case qui les touche, et celle d'en face. */
  from: Pt;
  to: Pt;
  volets: WallSeg;
}

/** Clé d'une ARÊTE dans l'`id` d'un accès. */
const edgeKey = (x: number, y: number, side: WallSeg['side'], z: number) => `${z}:${x},${y}:${side}`;

/** Le premier segment de l'arête dans l'ordre du document, lu à l'index d'arêtes (`aretesA`). */
function wallAt(scene: Scene, edge: RoomPortal['edge'], z: number): WallSeg | undefined {
  return aretesA(scene, edge.x, edge.y, edge.side, z)[0];
}

/** Nature de l'ACCÈS que porte une arête, tranchée sur le prédicat CANONIQUE d'ouverture
 *  (`wallIsOpen` — porte ouverte OU structure abattue, `scene.ts`) et non sur le MATÉRIAU : une arête
 *  `door` reste une porte quelle que soit sa `structure`, qui n'ajoute que la destructibilité (même
 *  doctrine que les arêtes barrières du BFS, `path.ts`). Une porte dont la structure est ABATTUE n'est
 *  plus une porte mais une brèche — on la franchit, on ne l'ouvre pas. Une porte secrète masquée n'est
 *  pas une porte (`porteEnJeu`). `null` = l'arête barre : aucun
 *  accès à signaler. */
function portalKind(scene: Scene, wall: WallSeg | undefined): RoomPortalKind | null {
  if (!wall) return 'passage';
  if (wallIsOpen(scene, wall)) return porteEnJeu(scene, wall) && !structureIsDown(scene, wall) ? 'door-open' : 'passage';
  return porteEnJeu(scene, wall) ? 'door-closed' : null;
}

/** Le champ `verrous` d'une porte fermée que `p` tient encore. */
const tenueFermee = (scene: Scene, kind: RoomPortalKind, p: PorteurDeVerrous): { verrous?: PorteurDeVerrous } =>
  (kind === 'door-closed' && verrousMis(scene, p).length ? { verrous: p } : {});

function connected(scene: Scene, from: Pt, to: Pt, cat: Catalogue): boolean {
  return walkNeighbors(scene, from, cat).some((neighbor) =>
    neighbor.x === to.x
    && neighbor.y === to.y
    && (neighbor.z ?? 0) === (to.z ?? 0));
}

function roomPortalsUncached(scene: Scene, cat: Catalogue): RoomPortal[] {
  const indexed = roomsByTile(scene);
  const portals = new Map<string, RoomPortal>();
  const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

  for (const { point: from, zoneIds: fromZoneIds } of indexed.values()) {
    const z = from.z ?? 0;
    for (const [dx, dy] of directions) {
      const to = pointDeCase(from.x + dx, from.y + dy, z);
      const edge = edgeOf(from.x, from.y, to.x, to.y);
      if (!edge) continue;
      const mur = wallAt(scene, edge, z);
      const kind = portalKind(scene, mur);
      if (!kind) continue;
      const toZoneIds = indexed.get(tileKey(to.x, to.y, z))?.zoneIds ?? [];
      if (
        !connected(scene, from, to, cat)
        && (kind !== 'door-closed' || (!toZoneIds.length && !isWalkable(scene, to.x, to.y, z, undefined, cat)))
      ) continue;

      for (const fromZoneId of fromZoneIds) {
        const destinations = toZoneIds.filter((zoneId) => zoneId !== fromZoneId);
        if (!destinations.length && toZoneIds.includes(fromZoneId)) continue;
        for (const toZoneId of destinations.length ? destinations : [null]) {
          const id = `${edgeKey(edge.x, edge.y, edge.side, z)}:${fromZoneId}:${toZoneId ?? 'exterior'}`;
          portals.set(id, {
            id,
            z,
            edge,
            fromZoneId,
            toZoneId,
            kind,
            ...(mur ? tenueFermee(scene, kind, verrousDeLArete(mur)) : {}),
            exterior: toZoneId === null,
            from,
            to,
          });
        }
      }
    }
  }

  return [...portals.values()].sort((a, b) => parUnitesDeCode(a.id, b.id));
}

const portailsRetenus = memoByRefDeps<Scene, readonly RoomPortal[]>();

/** Accès de pièce d'une SCÈNE — dérivés de ses zones intérieures, de ses murs et de l'état runtime de
 *  ses portes/structures (`scene.flags`) et de la marchabilité du catalogue. Mémoïsé par identité
 *  de la scène et du catalogue (`memoByRefDeps`). Ouvrir une porte ne change que `flags` — une clé sur les murs seuls raterait l'invalidation. Un pas qui ne modifie
 *  pas la scène ne réénumère donc rien. Le tableau rendu est PARTAGÉ : d'où le type en lecture seule.
 *  Aucune invalidation manuelle — toute mutation de scène passe par un spread (`setDoorOpen`,
 *  `setStructureDown`) et fournit une réf neuve. */
export const roomPortals = (scene: Scene, cat: Catalogue = catalogueDuProcessus()): readonly RoomPortal[] =>
  portailsRetenus(scene, [cat], () => roomPortalsUncached(scene, cat));

export function portalsFromRooms(
  scene: Scene,
  occupiedZoneIds: ReadonlySet<string>,
  cat: Catalogue = catalogueDuProcessus(),
): RoomPortal[] {
  return roomPortals(scene, cat).filter((portal) =>
    portal.fromZoneId !== null && occupiedZoneIds.has(portal.fromZoneId));
}

/** Prédicat « joignable À PIED depuis `from` », sans borne de portée — tranché par ÉTIQUETAGE des
 *  composantes marchables de la scène (`walkComponentsFrom`/`walkComponentAt`, `path.ts`), bâti UNE
 *  fois par scène et partagé par tous les pas : même étiquette = relié à pied. `from` compte toujours
 *  (un départ est joignable de lui-même, comme un chemin de longueur nulle). */
function reachedOnFootFrom(scene: Scene, from: Pt, cat: Catalogue): (p: Pt) => boolean {
  const startKey = tileKey(from.x, from.y, from.z ?? 0);
  const components = walkComponentsFrom(scene, from, cat);
  return (p: Pt) => {
    const z = p.z ?? 0;
    if (tileKey(p.x, p.y, z) === startKey) return true;
    const id = walkComponentAt(scene, p.x, p.y, z, cat);
    return id !== null && components.has(id);
  };
}

/** Accès de pièce qu'un mobile posé en `partyPos` peut emprunter : ceux des pièces qu'il occupe
 *  (`occupiedRoomIds`), et hors de toute pièce, les entrées que sa composante marchable rejoint. Aucun au déplacement
 *  libre, dont les accès sont les `portesBatiesAuContact`. */
export function portalsForParty(scene: Scene, partyPos: Pt, cat: Catalogue = catalogueDuProcessus()): RoomPortal[] {
  if (scene.deplacement === 'libre') return [];
  const occupiedZoneIds = occupiedRoomIds(scene, [partyPos]);
  if (occupiedZoneIds.size) return portalsFromRooms(scene, occupiedZoneIds, cat);
  // Sorties ACCESSIBLES au groupe. L'environnement de traversée est FIXE ici — aucune case bloquée,
  // empreinte 1×1, aucun saut, aucune capacité de nage/escalade : « il existe un chemin jusqu'à cette
  // porte » se réduit donc exactement à « sa case est dans la composante marchable du groupe ». La
  // composante dépend de la scène et du catalogue : un pas ne la recalcule pas, il ne fait que la relire.
  const reached = reachedOnFootFrom(scene, partyPos, cat);
  return roomPortals(scene, cat)
    .filter((portal) =>
      portal.exterior
      && portal.toZoneId === null
      && reached(portal.to))
    .map((portal) => ({
      ...portal,
      id: `${edgeKey(portal.edge.x, portal.edge.y, portal.edge.side, portal.z)}:exterior:${portal.fromZoneId}`,
      fromZoneId: null,
      toZoneId: portal.fromZoneId,
      from: portal.to,
      to: portal.from,
    }));
}

/** Les portes du bâti à portée de contact (`porteeDuContact`) d'un corps posé en `pos`, ou à son `allonge` (m) ; aucune sur une grille.
 *  LDB 62 l.161-162 */
export function portesBatiesAuContact(scene: Scene, pos: PiedPose, cat: Catalogue = catalogueDuProcessus(), allonge = 0): PorteBatie[] {
  if (scene.deplacement !== 'libre') return [];
  return espaceDeLaScene(scene, cat).portesAPortee(pos, Math.max(allonge, porteeDuContact(scene) * sceneMetresPerTile(scene)))
    .map((porte) => {
      const kind = porteBatieOuverte(scene, porte) ? 'door-open' : 'door-closed';
      return { id: porte.id, kind, ...tenueFermee(scene, kind, verrousDe(porte)), porte };
    });
}

/** Les volets des croisées debout qui bordent la case `pos`, à son étage ; aucun au déplacement libre. MDG 56 l.168 */
export function voletsAuContact(scene: Scene, { x, y, z = 0 }: Pt): VoletsAuContact[] {
  if (scene.deplacement === 'libre') return [];
  return ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).flatMap(([dx, dy]) => {
    const arete = edgeOf(x, y, x + dx, y + dy);
    const seg = arete && aretesA(scene, arete.x, arete.y, arete.side, z).find((w) => aDesVolets(w) && !structureIsDown(scene, w));
    return seg ? [{ id: `${edgeKey(arete.x, arete.y, arete.side, z)}:volets`, kind: croiseeOuverte(scene, seg) ? 'volets-ouverts' : 'volets-clos', from: { x, y, z }, to: { x: x + dx, y: y + dy, z }, volets: seg }] : [];
  });
}

const auxPortesOuvertes = memoByRefDeps<Scene, Scene>();

/** La porte bâtie se pousse-t-elle : fermée, sans verrou mis ? */
const sePousse = (scene: Scene, p: PorteDuBati): boolean => !porteBatieOuverte(scene, p) && !verrousMis(scene, verrousDe(p)).length;

/** `scene`, chaque porte fermée sans verrou mis ouverte ; elle-même quand aucune ne l'est. Une par scène. PUR. */
export const sceneAuxPortesOuvertes = (scene: Scene, cat: Catalogue = catalogueDuProcessus()): Scene =>
  auxPortesOuvertes(scene, [cat], () => {
    if (scene.deplacement === 'libre') {
      const fermees = espaceDeLaScene(scene, cat).bati.portes.filter((p) => sePousse(scene, p));
      return fermees.length ? ouvrirLesPortesBaties(scene, fermees) : scene;
    }
    return roomPortals(scene, cat).filter((p) => p.kind === 'door-closed' && !p.verrous)
      .reduce((s, { edge, z }) => setDoorOpen(s, edge.x, edge.y, edge.side, z, true), scene);
  });

/** Une porte fermée, vue d'un de ses côtés : les places d'où elle s'actionne, celles de l'autre côté. */
export interface PorteAOuvrir {
  id: string;
  depuis: readonly Pt[];
  audela: readonly Pt[];
}

/** Les portes fermées, sans verrou mis, qu'un corps de rayon `rayonM` posé en `pos` va ouvrir : sur une grille celles de ses accès
 *  (`portalsForParty`), depuis leur case ; au déplacement libre celles du bâti à `distance` unités au plus, chacune vue de
 *  ses deux côtés. */
export function portesAOuvrir(scene: Scene, pos: Pt, rayonM: number, distance: number, cat: Catalogue = catalogueDuProcessus()): PorteAOuvrir[] {
  if (scene.deplacement !== 'libre')
    return portalsForParty(scene, pos, cat).filter((p) => p.kind === 'door-closed' && !p.verrous).map(({ id, from, to }) => ({ id, depuis: [from], audela: [to] }));
  const mpt = sceneMetresPerTile(scene), porteeM = porteeDuContact(scene) * mpt;
  return espaceDeLaScene(scene, cat)
    .abordsDesPortes(pos, { retenue: (p) => sePousse(scene, p), distanceM: distance * mpt + porteeM, rayonM, porteeM })
    .flatMap(({ porte: { id }, cotes: [a, b] }) => [{ id, depuis: a, audela: b }, { id, depuis: b, audela: a }]);
}
