/**
 * LA TENUE D'UN PERSONNAGE 3D (#4338) : ce qu'une portée du noyau (`porteeDeComposition`, d'un preset de
 * `src/data/presets-de-personnage.json`) monte sur une base, parmi les modèles commités. Une tête, une coiffure ou une
 * pièce va à l'élément lié à la base que sa clé désigne ; un objet, à l'un de ceux que son point offre (`baseMontee`).
 */
import {
  cataloguesDeComposition,
  emplacementsDeRangement,
  findTeinteById,
  maniementDeLaForme,
  porteeDeComposition,
  type Maniement,
  type Portee,
  type PorteeDeComposition,
} from '../../../src/noyau/index';
import { ligneAuRang, type Attache, type EmplacementOffert } from './attache';
import type { ManifesteDElement } from './element';
import type { PoseDuGabarit } from './gabarit';
import type { ManifesteDeBase } from './manifesteDeBase';
import { indexerModeles, type EntreeDeModele } from './modeles';

/** Le corps sur lequel une tenue se range : la pose de son gabarit et les poids de ses formes. */
export interface CorpsDeRangement {
  readonly gabarit?: PoseDuGabarit;
  readonly morphes: Readonly<Record<string, number>>;
}

/** Un instant où la tenue se pose : le clip (vide au repos) et son instant. */
export interface InstantDeRangement {
  readonly clip: string;
  readonly t: number;
}

/** Un point d'accroche : un emplacement ou une prise de la base, ou un emplacement que des pièces offrent (`offertPar`,
 *  par id d'élément, son repère et les os qu'il suit) ; `elements`, les ids des objets qui s'y montent. */
export interface PointDAccroche {
  readonly id: string;
  readonly genre: 'emplacement' | 'prise';
  readonly attache: Attache;
  readonly elements: readonly string[];
  readonly offertPar?: Readonly<Record<string, EmplacementOffert>>;
}

/** Une base et les éléments construits pour elle : ses points d'accroche, ses `pieces` (les éléments liés au `squelette`
 *  ou en `surface`, et les accessoires), le maniement de la forme de chaque élément à seconde prise, `null` sans forme ou
 *  sans déclaration, ses clips à deux mains par maniement et les prises qu'occupe chaque clip. */
export interface BaseMontee {
  readonly points: readonly PointDAccroche[];
  readonly pieces: readonly string[];
  readonly secondesPrises: ReadonlyMap<string, Maniement | null>;
  readonly clipsDeuxMains: NonNullable<ManifesteDeBase['clipsDeuxMains']>;
  readonly prisesOccupees: NonNullable<ManifesteDeBase['prisesOccupees']>;
}

/** Une chose portée et sa `ligne`, unique dans la tenue : `tete`, `coiffure`, `piece/<id>`, `emplacement/<id>` d'un
 *  accessoire, ou le point de l'objet, `<point>#<rang>` à partir du deuxième (`ligneAuRang`) ; l'élément qui la monte,
 *  `null` sans élément, et la palette `#rrggbb` de sa teinte, vide sans teinte. */
export interface Monte {
  readonly ligne: string;
  readonly element: string | null;
  readonly palette: Readonly<Record<string, string>>;
}

const elementDe = (e: EntreeDeModele): ManifesteDElement => e.brut as ManifesteDElement;
const cleDe = (manifeste: unknown): Readonly<Record<string, string | undefined>> => (manifeste as ManifesteDElement).cle;

/** La base de modèle `base` et ses éléments, parmi `manifestes` (id de modèle → manifeste) aux os de leurs meshes rigides
 *  `osDesRigides` (`listage`, `hotes/godot/listage.mjs`). Un objet rigide va à chaque emplacement dont l'os porte l'un de
 *  ses meshes ; un objet tenu (l'os d'une prise en porte un), à chaque prise et aux emplacements où se range sa forme
 *  (`emplacementsDeRangement`). Lève sur un refus de l'index ou une base absente. */
export function baseMontee(manifestes: Readonly<Record<string, unknown>>, osDesRigides: Readonly<Record<string, readonly string[]>>, base: string): BaseMontee {
  const index = indexerModeles(Object.entries(manifestes).map(([id, brut]) => ({ id, brut })));
  if (index.refus.length) throw new Error(`tenue : ${index.refus.join(' ; ')}`);
  const entree = [...index.bases.values()].find(({ id }) => id === base);
  if (!entree) throw new Error(`tenue : base « ${base} » absente des modèles`);
  const m = entree.brut as ManifesteDeBase;
  const deLaBase = [...index.elements.values()].filter((e) => { const d = elementDe(e); return 'base' in d && d.base === m.base; });
  const estUnePiece = (e: EntreeDeModele) => elementDe(e).liaison.mode !== 'rigide' || elementDe(e).categorie === 'accessoire';
  const pieces = deLaBase.filter(estUnePiece);
  const objets = deLaBase.filter((e) => !estUnePiece(e));
  const pendA = (e: EntreeDeModele, porteurs: readonly string[]) => (osDesRigides[e.id] ?? []).some((os) => porteurs.includes(os));
  const osDesPrises = Object.values(m.prises ?? {}).map((a) => a.os);
  const seRangeA = (e: EntreeDeModele, point: string) => {
    const { apparence } = cleDe(e.brut);
    return apparence !== undefined && pendA(e, osDesPrises) && emplacementsDeRangement(apparence).includes(point);
  };
  const point = (genre: PointDAccroche['genre'], id: string, attache: Attache): PointDAccroche => ({
    id, genre, attache,
    elements: objets.filter((e) => (genre === 'prise' ? pendA(e, osDesPrises) : pendA(e, [attache.os]) || seRangeA(e, id))).map((e) => e.id),
  });
  const offerts = new Map<string, Record<string, EmplacementOffert>>();
  for (const { id: piece, brut } of pieces) {
    for (const [id, attache] of Object.entries((brut as { emplacements?: Readonly<Record<string, EmplacementOffert>> }).emplacements ?? {}))
      if (!(id in m.emplacements)) offerts.set(id, { ...offerts.get(id), [piece]: attache });
  }
  return {
    points: [
      ...Object.entries(m.emplacements).map(([id, attache]) => point('emplacement', id, attache)),
      ...[...offerts].map(([id, offertPar]) => ({ ...point('emplacement', id, Object.values(offertPar)[0]), offertPar })),
      ...Object.entries(m.prises ?? {}).map(([id, attache]) => point('prise', id, attache)),
    ],
    pieces: pieces.map((e) => e.id),
    secondesPrises: new Map(objets.flatMap((e) => {
      const { liaison } = elementDe(e);
      const { apparence } = cleDe(e.brut);
      return 'secondePrise' in liaison && liaison.secondePrise ? [[e.id, (apparence && maniementDeLaForme(apparence)) || null] as const] : [];
    })),
    clipsDeuxMains: m.clipsDeuxMains ?? {},
    prisesOccupees: m.prisesOccupees ?? {},
  };
}

/** L'emplacement de montage d'une chose portée : une variante va à la ligne de sa pièce racine (#3446). */
function ouMonter({ cle, point }: Portee): string {
  if (cle.champ === 'tete' || cle.champ === 'coiffure') return cle.champ;
  if (cle.champ === 'apparence') return point!;
  return point === undefined ? `piece/${('racine' in cle ? cle.racine : undefined) ?? cle.id}` : `emplacement/${point}`;
}

/** Les choses de `portee` montées sur `base`, dans leur ordre, chacune à l'élément que sa clé désigne, une variante à
 *  défaut à celui de sa racine. */
export function monterSurLaBase(base: BaseMontee, manifestes: Readonly<Record<string, unknown>>, portee: PorteeDeComposition): Monte[] {
  const rangs = new Map<string, number>();
  return portee.portees.map((p) => {
    const emplacement = ouMonter(p);
    const estUnObjet = p.cle.champ === 'apparence';
    const rang = estUnObjet ? (rangs.get(emplacement) ?? 0) + 1 : 1;
    rangs.set(emplacement, rang);
    const ids = 'racine' in p.cle && p.cle.racine !== undefined ? [p.cle.id, p.cle.racine] : [p.cle.id];
    const candidats = estUnObjet ? (base.points.find((q) => q.id === emplacement)?.elements ?? []) : base.pieces;
    const element = ids.map((id) => candidats.find((e) => cleDe(manifestes[e])[p.cle.champ] === id)).find((e) => e !== undefined) ?? null;
    return { ligne: ligneAuRang(emplacement, rang), element, palette: { ...(element === null ? undefined : findTeinteById(p.teinte)?.palette) } };
  });
}

/** La portée du preset de personnage `preset` (`porteeDeComposition`) ; lève si `preset` n'en est aucun. */
export function porteeDuPreset(preset: string): PorteeDeComposition {
  const trouve = cataloguesDeComposition().presets.find((p) => p.id === preset);
  if (!trouve) throw new Error(`preset de personnage : « ${preset} » n’en est aucun`);
  return porteeDeComposition(trouve.composition);
}

/** Les ids des éléments que la portée `portee` monte sur la base `base` (`monterSurLaBase`), dans l'ordre, un élément
 *  monté sur plusieurs lignes autant de fois. */
export const tenueDeLaPortee = (portee: PorteeDeComposition, base: string, manifestes: Readonly<Record<string, unknown>>, osDesRigides: Readonly<Record<string, readonly string[]>>): string[] =>
  monterSurLaBase(baseMontee(manifestes, osDesRigides, base), manifestes, portee).flatMap((m) => (m.element === null ? [] : [m.element]));
