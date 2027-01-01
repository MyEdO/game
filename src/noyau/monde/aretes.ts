/**
 * LES ARÊTES TELLES QU'UN HÔTE LES DESSINE (#3476, lot C) : pour chaque mur de la scène, où le poser (sa case, son
 * milieu et son sens, tourné vers son dehors, `outwardSide`), d'où elle se dresse (`piedDeLArete`), quelle pièce y va
 * (`PieceDArete`), à quelle place de son ouverture (`PositionDansLOuverture`, #4471), de quelle famille
 * (`StructureAppearanceDef.kit`, par l'apparence de l'arête, `apparenceDeLArete`, ou du mur qui porte sa porte), de
 * quelle palette (`paletteDeLApparence`, #4471), et à quelle hauteur ; de même pour chaque pan libre d'une emprise
 * (`aretesDesEmprises`) ; et la clé qui groupe en instances les pièces posées (`cleDInstance`).
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, entreeDeLaCollection, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { isDoorEdgeStructure } from '../../engine/structures';
import type { EntreeVivante } from '../../data/schemas/datasets';
import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import { apparenceDArete, edgeKey, facadeEdges } from './facades';
import { walkNeighbors, type Pt } from './path';
import { inMapBounds } from './zones';
import { hauteurDeLOeil } from './iso';
import { METRES_PER_LEVEL, EYE_H } from './relief';
import {
  croiseeOuverte,
  casesDeFace,
  edgeOf,
  escaladeDuPas,
  heightAt,
  metresDEscalade,
  piedDEscalade,
  solPraticable,
  piedDeLArete,
  porteAuteur,
  porteEnJeu,
  rectJouable,
  tileAt,
  PREFIXE_STRUCTURE_ABATTUE,
  PREFIXE_TUILE_EFFONDREE,
  signatureDesFlags,
  estUneEchelle,
  wallEnds,
  wallIsOpen,
  type Scene,
  type WallSeg,
} from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { estAbsent, terrainDeCoque } from './terrain';
import { memoByRefDeps } from './sceneMemo';
import { hash32, hash32AuMillieme } from '../../lib/hash';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { parUnitesDeCode } from '../../lib/ordre.mjs';
import { spaceCellKey } from './volume/architectureVisibility';
import type { Rot } from '../../geometry/iso';
import { cutawayOverhead, frontFacadeCutaway, type ClearedSpace, type FacadePanel } from './volume/architectureVisibility';
import { cotesDeMarchesDeLaScene } from './cotesDeMarches';
import { piecesDeToitDeLaScene } from './piecesDeToit';
import { NEIGHBOURS } from './volume/floors';
import { clearedSpace } from './volume/toits';
import { blocDeLaCase, empreinteDesDecors, octetsDuRetrait, retraitDuMonde, toitsLeves, toutesLesNappes, type RetraitDuMonde } from './volume/volume';
import { meteoDuRegard } from './meteo';
import type { MeteoDuLieu } from '../meteoDuLieu';
import { aretesHorsDesNavires, provenanceDesNavires } from '../planDeNavire';
import { outwardSide } from './volume/ornements';
import { DIR8_DELTA } from '../../geometry/dir8';
import { hauteurDeLApparence, wallPartColor } from './volume/structures';
import { aretesDesEmprises } from './volume/emprises';
import type { WallPart } from '../../data/schemas/structureAppearance.types';
import type { Slot } from '../../lib/palette';
import { FACADES_DES_KITS, LONGUEUR_DE_PAN_M, type PIECES_D_ARETE, type POSITIONS_DANS_L_OUVERTURE } from '../../data/schemas/piecesDArete';

/** La pièce qu'une arête porte, l'une de `PIECES_D_ARETE`. */
export type PieceDArete = (typeof PIECES_D_ARETE)[number];

/** La place d'une arête dans son ouverture (`ouverturesDeLaScene`), l'une de `POSITIONS_DANS_L_OUVERTURE`. */
export type PositionDansLOuverture = (typeof POSITIONS_DANS_L_OUVERTURE)[number];

/** Une arête telle qu'un hôte la dessine : sa clé (`edgeKey`), les cases de la carte qu'elle sépare à sa couche
 *  (`casesDeFace`, `inMapBounds` : une ou deux), son milieu et son sens en coins de grille (`wallEnds`,
 *  `sensDeLArete`, celui de son ouverture), la hauteur (m) d'où elle se dresse (`piedDeLArete`), sa pièce, sa place
 *  dans son ouverture, la famille du kit de son apparence, celle du mur qui porte son ouverture pour une porte
 *  (`null` pour une apparence hors du catalogue), sa palette (`paletteDeLApparence`), sa hauteur en mètres
 *  (`hauteurDeLApparence` ; le dénivelé de son escalade, `escaladee`, dressée de son pied), et le bloc de la case du
 *  segment à sa couche (`blocDeLaCase`). L'arête d'un pan libre d'emprise (`aretesDesEmprises`) porte la clé
 *  `emprise|<id>|<côté>|<travée>|<étage>`, les cases de la carte à un demi-mètre de part et d'autre de son milieu (au
 *  plus deux), son milieu et son sens en cases continues, le pied et la hauteur de son étage, le bloc de la case de
 *  son dehors, et sa pose sur la face de masse de son emprise (`surLaMasse`) : l'hôte ne pose de sa pièce que les
 *  surfaces de ces `emplacements`, reculée pour que le parement de son kit tombe au plan de `milieu`, et à la hauteur
 *  de son modèle, sans étirement vertical, si `aLaHauteurDuModele`. */
export interface AreteDessinee {
  cle: string;
  cases: Required<Pt>[];
  milieu: Pt;
  sens: Pt;
  pied: number;
  piece: PieceDArete;
  position: PositionDansLOuverture;
  famille: Apparence['kit'] | null;
  palette: Record<string, string>;
  hauteurM: number;
  bloc: string;
  escaladee?: true;
  surLaMasse?: { readonly emplacements: readonly Slot[]; readonly aLaHauteurDuModele: boolean };
}

/** Une arête que le groupe dégage : sa clé (`edgeKey`) et les crans de caméra (`Rot`, `Dims.rot`) sous lesquels elle
 *  tombe : tous si l'une des cases qu'elle sépare est au-dessus de la tête d'un allié (`cutawayOverhead`), sinon ceux
 *  où elle se dresse entre la caméra et l'espace dégagé qu'elle borde (`frontFacadeCutaway`). */
export interface AreteDegagee { cle: string; abattueSous: Rot[] }

const CRANS: readonly Rot[] = [0, 1, 2, 3];

const apparenceDe = (id: string, cat: Catalogue): Apparence | undefined =>
  entreeDeLaCollection(cat['structureAppearance.json'] ?? [], id, cat);

const aretesABordRetenues = memoByRefDeps<Scene, ReadonlyMap<string, string>>();

/** L'apparence de l'arête du segment `seg` de `scene` (`apparenceDArete`) ; d'une cloison nue des ponts d'un navire
 *  (`provenanceDesNavires`), ni Structure ni échelle, celle de la coque (`TerrainDef.appareil` de `terrainDeCoque`).
 *  MyEdO/game#7425 */
function apparenceDeLArete(scene: Scene, seg: WallSeg, cat: Catalogue): string {
  const nue = !seg.structure && !seg.appearance && !estUneEchelle(seg);
  const aBord = nue && aretesABordRetenues(scene, [cat], () => provenanceDesNavires(scene, cat).aretes).has(edgeKey(seg));
  return (aBord ? entreeDe('terrains', terrainDeCoque(cat), cat)?.appareil?.id : undefined) ?? apparenceDArete(scene, seg);
}

/** La pièce de l'arête du segment `seg` de `scene` : une porte en jeu (`porteEnJeu`) ouverte si elle laisse passer
 *  (`wallIsOpen`), une brèche pour tout autre segment qui laisse passer, une fenêtre, ouverte ou close (`croiseeOuverte`), une échelle
 *  (`climb`, LDB 15 l.55) hors d'une Structure, sinon un mur. */
function pieceDArete(scene: Scene, seg: WallSeg): PieceDArete {
  const ouverte = wallIsOpen(scene, seg);
  if (porteEnJeu(scene, seg)) return ouverte ? 'porte-ouverte' : 'porte-fermee';
  if (ouverte) return 'breche';
  if (seg.window) return croiseeOuverte(scene, seg) ? 'fenetre' : 'fenetre-close';
  if (estUneEchelle(seg) && !seg.structure) return 'echelle';
  return 'mur';
}

/** L'escalade la plus haute que porte l'arête grimpable `seg` (`climb`) de `scene` : parmi les pas qui s'escaladent par elle
 *  (`escaladeDuPas`), d'une case qu'elle sépare à sa couche, où l'on se tient (`solPraticable`), jusqu'à leur arrivée où
 *  l'on se tient, celui de plus de mètres (`metresDEscalade`), son pied la plus basse de ses deux cases ; aucune hors
 *  d'une arête grimpable ou sans pas qui monte. */
function escaladeDeLArete(scene: Scene, seg: WallSeg, cat: Catalogue): { pied: Pt; arrivee: Pt; metres: number } | null {
  if (!seg.climb) return null;
  const z = seg.z ?? 0;
  const [a, b] = casesDeFace(seg, 'les-deux');
  const tient = (c: Pt) => inMapBounds(scene.dimensions, c) && solPraticable(scene, c.x, c.y, c.z, undefined, cat);
  const pas = [[a, b], [b, a]].flatMap(([pied, cible]) => {
    const de = { ...pied, z };
    const escalade = tient(de) ? escaladeDuPas(scene, de, cible, cat) : undefined;
    if (!escalade || edgeKey(escalade.seg) !== edgeKey(seg) || !tient(escalade.arrivee)) return [];
    const vers = escalade.arrivee;
    const bas = piedDEscalade(scene, de, vers);
    return [{ pied: bas, arrivee: bas === de ? vers : de, metres: metresDEscalade(scene, de, vers) }];
  });
  const plusHaute = pas.reduce<(typeof pas)[number] | null>((m, p) => (!m || p.metres > m.metres ? p : m), null);
  return plusHaute && plusHaute.metres > 0 ? plusHaute : null;
}

/** Le dehors du segment `seg` de `scene`, en pas de grille : pour une arête qui s'escalade, vers le pied de son
 *  escalade la plus haute (`escaladeDeLArete`), d'où on la monte ; sinon son dehors (`outwardSide`), s'il en a un. */
function dehorsDuSegment(scene: Scene, seg: WallSeg, cat: Catalogue): { gx: number; gy: number } | null {
  const escalade = escaladeDeLArete(scene, seg, cat);
  if (escalade) return { gx: escalade.pied.x - escalade.arrivee.x, gy: escalade.pied.y - escalade.arrivee.y };
  const dehors = outwardSide(scene, seg, cat);
  return dehors ? DIR8_DELTA[dehors] : null;
}

/** Les deux bouts du segment `seg` de `scene` (`wallEnds`), dans l'ordre où son dehors (`dehorsDuSegment`) est à
 *  `(-sens.y, sens.x)` du sens qui va du premier au second ; dans l'ordre de `wallEnds` sans dehors. */
function sensDeLArete(scene: Scene, seg: WallSeg, cat: Catalogue): [Pt, Pt] {
  const [a, b] = wallEnds(seg);
  const dehors = dehorsDuSegment(scene, seg, cat);
  if (!dehors) return [a, b];
  const { gx, gy } = dehors;
  return gy * (b.x - a.x) - gx * (b.y - a.y) < 0 ? [b, a] : [a, b];
}

type Apparence = EntreeVivante<Catalogue['structureAppearance.json'][number]>;

/** La nature d'ouverture du segment `seg` de `scene` : une porte en jeu (`porteEnJeu`), une porte de ville (un segment
 *  sans porte authorée dont la Structure se pose comme une fermeture, `isDoorEdgeStructure`), sinon aucune. */
export function natureDOuverture(scene: Scene, seg: WallSeg, cat: Catalogue = catalogueDuProcessus()): 'porte-en-jeu' | 'porte-de-ville' | null {
  if (porteEnJeu(scene, seg)) return 'porte-en-jeu';
  const structure = entreeDe('structures', seg.structure, cat);
  return !porteAuteur(seg) && structure && isDoorEdgeStructure(structure) ? 'porte-de-ville' : null;
}

/** Une arête sur sa ligne : son segment, l'intervalle `[t0, t1]` qu'il couvre le long de la direction `d` de la ligne,
 *  sa nature d'ouverture (`natureDOuverture`) et son apparence (`apparenceDArete`). */
interface Posee { seg: WallSeg; t0: number; t1: number; nature: ReturnType<typeof natureDOuverture>; apparence: string }

/** La ligne du segment `seg` : sa clé (couche, direction `d` de signe canonique, décalage) et la direction `d`. */
function ligneDuSegment(seg: WallSeg): { ligne: string; d: Pt } {
  const [a, b] = wallEnds(seg);
  const d = b.x > a.x || (b.x === a.x && b.y > a.y) ? { x: b.x - a.x, y: b.y - a.y } : { x: a.x - b.x, y: a.y - b.y };
  return { ligne: `${seg.z ?? 0}|${d.x},${d.y}|${d.x * a.y - d.y * a.x}`, d };
}

/** La place d'une arête dans son ouverture : sa position, ses deux bouts dans le sens commun à l'ouverture, et
 *  l'apparence du mur qui porte l'ouverture, s'il en est un. */
interface DansLOuverture { position: PositionDansLOuverture; bouts: [Pt, Pt]; porteur?: Apparence }

/** Les ouvertures de `scene`, par la clé (`edgeKey`) de chacune de leurs arêtes : une ouverture est la suite maximale
 *  d'arêtes hors des navires (`aretesHorsDesNavires`) alignées et bout à bout, de même couche, de même nature
 *  d'ouverture (`natureDOuverture`) et de même apparence. Son sens est celui de sa première arête qui a un dehors
 *  (`outwardSide`), sinon de sa première ; le mur qui porte une ouverture de portes est l'arête sans nature
 *  d'ouverture qui la prolonge sur sa ligne, au bout -X, sinon au bout +X, sinon celle qui la rejoint en coin à l'un
 *  de ses bouts, dans le même ordre, d'une apparence du catalogue. Retenues par
 *  scène et catalogue (`memoByRefDeps`). */
const ouverturesRetenues = memoByRefDeps<Scene, ReadonlyMap<string, DansLOuverture>>();

function calculerLesOuvertures(scene: Scene, cat: Catalogue): ReadonlyMap<string, DansLOuverture> {
  const lignes = new Map<string, { d: Pt; poses: Posee[] }>();
  const parBout = new Map<string, Posee[]>();
  const cleDuBout = (z: number, p: Pt) => `${z}|${p.x},${p.y}`;
  for (const seg of aretesHorsDesNavires(scene, cat)) {
    const { ligne, d } = ligneDuSegment(seg);
    const [t0, t1] = wallEnds(seg).map((p) => p.x * d.x + p.y * d.y).sort((u, v) => u - v);
    const posee = { seg, t0, t1, nature: natureDOuverture(scene, seg, cat), apparence: apparenceDArete(scene, seg) };
    (lignes.get(ligne) ?? lignes.set(ligne, { d, poses: [] }).get(ligne)!).poses.push(posee);
    for (const cle of wallEnds(seg).map((p) => cleDuBout(seg.z ?? 0, p))) (parBout.get(cle) ?? parBout.set(cle, []).get(cle)!).push(posee);
  }
  const ouvertures = new Map<string, DansLOuverture>();
  for (const { d, poses } of lignes.values()) {
    poses.sort((u, v) => u.t0 - v.t0);
    for (let i = 0, j = 1; i < poses.length; i = j, j = i + 1) {
      const { nature, apparence } = poses[i];
      if (!nature) continue;
      const prolonge = (p: Posee | undefined, t: number) =>
        p?.nature === nature && p.t0 === t && p.apparence === apparence;
      while (prolonge(poses[j], poses[j - 1].t1)) j++;
      const suite = poses.slice(i, j);
      const [ra, rb] = sensDeLArete(scene, (suite.find((p) => outwardSide(scene, p.seg, cat)) ?? suite[0]).seg, cat);
      const croissant = (rb.x - ra.x) * d.x + (rb.y - ra.y) * d.y > 0;
      const bord = (p: Posee | undefined, t: number, bout: 't0' | 't1') =>
        nature === 'porte-en-jeu' && p && !p.nature && p[bout] === t ? apparenceDe(p.apparence, cat) : undefined;
      const [avant, apres] = [bord(poses[i - 1], suite[0].t0, 't1'), bord(poses[j], suite[suite.length - 1].t1, 't0')];
      const [premiere, derniere] = [suite[0], suite[suite.length - 1]];
      const enCoin = ({ seg }: Posee, t: number) => {
        const bout = wallEnds(seg).find((p) => p.x * d.x + p.y * d.y === t)!;
        return nature === 'porte-en-jeu'
          ? (parBout.get(cleDuBout(seg.z ?? 0, bout)) ?? []).filter((q) => !q.nature).map((q) => apparenceDe(q.apparence, cat)).find((a) => a !== undefined)
          : undefined;
      };
      const [coinAvant, coinApres] = [enCoin(premiere, premiere.t0), enCoin(derniere, derniere.t1)];
      const porteur = (croissant ? avant ?? apres : apres ?? avant) ?? (croissant ? coinAvant ?? coinApres : coinApres ?? coinAvant);
      const rangees = croissant ? suite : [...suite].reverse();
      rangees.forEach(({ seg }, rang) => {
        const [a, b] = wallEnds(seg);
        const dernier = rangees.length - 1;
        const position = !dernier ? 'seule' : rang === 0 ? 'gauche' : rang === dernier ? 'droite' : 'milieu';
        const bouts: [Pt, Pt] = ((b.x - a.x) * d.x + (b.y - a.y) * d.y > 0) === croissant ? [a, b] : [b, a];
        ouvertures.set(edgeKey(seg), { position, bouts, ...(porteur ? { porteur } : {}) });
      });
    }
  }
  return ouvertures;
}

const ouverturesDeLaScene = (scene: Scene, cat: Catalogue): ReadonlyMap<string, DansLOuverture> =>
  ouverturesRetenues(scene, [cat], () => calculerLesOuvertures(scene, cat));

/** Par emplacement de palette (les `surfaces` d'un modèle d'arête), la partie de mur dont il prend la couleur : celles
 *  du mur, puis celles de la menuiserie. */
const PARTIES_DU_MUR = {
  corps: 'face', bois: 'poteau', joint: 'joint', gravats: 'gravats',
} as const satisfies Partial<Record<Slot, WallPart>>;
const PARTIES_DE_LA_MENUISERIE = {
  accent: 'vantail', vet1: 'meneau', metal: 'poignee', planche: 'vantail-planche', vitre: 'vitre',
  barreau: 'herse-barreau', traverse: 'herse-traverse',
} as const satisfies Partial<Record<Slot, WallPart>>;

/** Par emplacement de `parties`, la couleur de sa partie de mur dans l'apparence `apparence` (`wallPartColor`). */
const teintes = (apparence: Apparence, parties: Partial<Record<Slot, WallPart>>, cat: Catalogue): Record<string, string> =>
  Object.fromEntries(Object.entries(parties).map(([emplacement, partie]) => [
    emplacement, wallPartColor(apparence, partie, cat),
  ]));

/** Par emplacement de palette, la couleur de sa partie de mur : celles du mur (`PARTIES_DU_MUR`) dans l'apparence du
 *  mur `porteur`, celles de la menuiserie (`PARTIES_DE_LA_MENUISERIE`) dans l'apparence `apparence` (`wallPartColor`) ;
 *  aucune sans apparence. */
export function paletteDeLApparence(apparence: Apparence | undefined, porteur = apparence, cat: Catalogue = catalogueDuProcessus()): Record<string, string> {
  if (!apparence || !porteur) return {};
  return { ...teintes(porteur, PARTIES_DU_MUR, cat), ...teintes(apparence, PARTIES_DE_LA_MENUISERIE, cat) };
}

/** D'où l'arête du segment `seg` de `scene` se dresse et sur combien de mètres : du pied de son escalade la plus haute
 *  jusqu'à son arrivée (`escaladeDeLArete`), `escaladee` ; sans elle, de son sol (`piedDeLArete`) sur la hauteur de
 *  l'apparence du mur qui porte son ouverture, ou de la sienne (`hauteurDeLApparence`), nulle pour une échelle. */
export function etendueDeLArete(scene: Scene, seg: WallSeg, cat: Catalogue = catalogueDuProcessus()): Pick<AreteDessinee, 'pied' | 'hauteurM' | 'escaladee'> {
  const escalade = escaladeDeLArete(scene, seg, cat);
  if (escalade) return { pied: piedDe(scene, escalade.pied), hauteurM: escalade.metres, escaladee: true };
  const porteur = ouverturesDeLaScene(scene, cat).get(edgeKey(seg))?.porteur ?? apparenceDe(apparenceDeLArete(scene, seg, cat), cat);
  return {
    pied: piedDeLArete(scene, seg, cat),
    hauteurM: pieceDArete(scene, seg) === 'echelle' ? 0 : hauteurDeLApparence(porteur),
  };
}

/** L'arête dessinée du segment `seg` de `scene` : dans son ouverture (`ouverturesDeLaScene`), une porte prend la
 *  famille et les teintes de mur du mur qui la porte. */
export function areteDessinee(scene: Scene, seg: WallSeg, cat: Catalogue = catalogueDuProcessus()): AreteDessinee {
  const ouverture = ouverturesDeLaScene(scene, cat).get(edgeKey(seg));
  const [a, b] = ouverture?.bouts ?? sensDeLArete(scene, seg, cat);
  const apparence = apparenceDe(apparenceDeLArete(scene, seg, cat), cat);
  const z = seg.z ?? 0;
  const etendue = etendueDeLArete(scene, seg, cat);
  return {
    cle: edgeKey(seg),
    cases: casesDeFace(seg, 'les-deux').filter((c) => inMapBounds(scene.dimensions, c)).map((c) => ({ ...c, z })),
    milieu: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    sens: { x: b.x - a.x, y: b.y - a.y },
    ...etendue,
    piece: pieceDArete(scene, seg),
    position: ouverture?.position ?? 'seule',
    famille: (ouverture?.porteur ?? apparence)?.kit ?? null,
    palette: paletteDeLApparence(apparence, ouverture?.porteur, cat),
    bloc: blocDeLaCase({ x: seg.x, y: seg.y, z }),
  };
}

/** Le sens des bouts `[a, b]` descend-il les coordonnées de la grille ? */
const descend = ([a, b]: [Pt, Pt]): boolean => b.x - a.x + b.y - a.y < 0;

/** La place de l'autre bout d'une ouverture. */
const PLACE_OPPOSEE = { seule: 'seule', gauche: 'droite', milieu: 'milieu', droite: 'gauche' } as const satisfies Record<PositionDansLOuverture, PositionDansLOuverture>;

/** Par clé d'arête (`edgeKey`), les dessins que porte chaque arête de `scene`, ponts de ses navires compris
 *  (`toutesLesAretesDeLaScene`), pris aux `dessins` de son apparence (`apparenceDeLArete`) : celui de sa pièce
 *  (`pieceDArete`) à sa place dans son ouverture (`ouverturesDeLaScene`), sinon celui de sa pièce ; et celui du mur qui
 *  la porte (`mur` du porteur de son ouverture, sinon de son apparence), qui monte au-dessus d'elle, `null` pour une
 *  échelle ou sans l'un ni l'autre : la pièce emplit alors seule toute la hauteur de son arête (#6529) ; aucune entrée pour une arête sans dessin. Un dessin se trace le long des coordonnées croissantes de la
 *  grille, sa gauche au bout le plus bas : la place d'une ouverture dont le sens les descend se lit à l'autre bout. */
export function dessinsDesAretes(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Map<string, { piece: string; mur: string | null }> {
  const ouvertures = ouverturesDeLaScene(scene, cat);
  return new Map((scene.walls ?? []).flatMap((seg) => {
    const dessins = apparenceDe(apparenceDeLArete(scene, seg, cat), cat)?.dessins;
    const piece = pieceDArete(scene, seg);
    const ouverture = ouvertures.get(edgeKey(seg));
    const place = ouverture === undefined ? 'seule' : descend(ouverture.bouts) ? PLACE_OPPOSEE[ouverture.position] : ouverture.position;
    const dessin = (place === 'seule' ? undefined : dessins?.[`${piece}--${place}`]) ?? dessins?.[piece];
    return dessin ? [[edgeKey(seg), { piece: dessin, mur: piece === 'echelle' ? null : ouverture?.porteur?.dessins?.mur ?? dessins?.mur ?? null }] as const] : [];
  }));
}

/** Le dessin du mur de l'apparence `id` (`dessins.mur`) et sa palette (`paletteDeLApparence`) : ce que porte une face
 *  dressée de cette matière, comme le pignon qui prolonge son mur ; `null` pour une apparence sans dessin de mur.
 *  MyEdO/game#6515 */
export function murDeLApparence(id: string, cat: Catalogue = catalogueDuProcessus()): { svg: string; palette: Record<string, string> } | null {
  const apparence = apparenceDe(id, cat);
  const svg = apparence?.dessins?.mur;
  return svg ? { svg, palette: paletteDeLApparence(apparence, apparence, cat) } : null;
}

/** Les arêtes dessinées de la couche `z` de `scene`, hors des ponts de ses navires, que leur modèle montre
 *  (`aretesHorsDesNavires`). */
export function aretesDeLaCouche(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): AreteDessinee[] {
  return aretesHorsDesNavires(scene, cat).filter((seg) => (seg.z ?? 0) === z).map((seg) => areteDessinee(scene, seg, cat));
}

/** Ce qui se dresse sur une arête de `scene` (une arête dessinée, un côté de marches) : sa clé et le panneau de son
 *  arête (`FacadePanel`, celui de sa façade authorée pour une arête dessinée). */
interface SurUneArete { cle: string; panneau: FacadePanel }

/** Les arêtes dessinées `dessinees` et les côtés de marches de `scene` (`cotesDeMarchesDeLaScene`), sur leur arête. */
function surLesAretes(scene: Scene, dessinees: readonly WallSeg[], cat: Catalogue): SurUneArete[] {
  const facades = facadeEdges(scene);
  return [
    ...dessinees.map((seg) => { const cle = edgeKey(seg); return { cle, panneau: { ...seg, roomZoneIds: facades.get(cle)?.roomZoneIds } }; }),
    ...cotesDeMarchesDeLaScene(scene, cat).map(({ cle, case: c, cote }) => {
      const [dx, dy] = NEIGHBOURS[cote];
      return { cle, panneau: { ...edgeOf(c.x, c.y, c.x + dx, c.y + dy)!, z: c.z } };
    }),
  ];
}

/** Ce qui se dresse sur les arêtes de `scene` (`surLesAretes`) que l'espace dégagé `cleared` (`clearedSpace`, la loi
 *  de `architectureVisibility`) abat : au-dessus de la tête d'un allié, et sur le bord de l'espace où il se tient. */
function aretesDegagees(scene: Scene, dessinees: readonly WallSeg[], cleared: ClearedSpace, cat: Catalogue): AreteDegagee[] {
  const { w, h } = scene.dimensions;
  return surLesAretes(scene, dessinees, cat).flatMap(({ cle, panneau }): AreteDegagee[] => {
    const abattueSous = casesDeFace(panneau, 'les-deux').some((c) => cutawayOverhead({ ...c, z: panneau.z }, cleared))
      ? [...CRANS]
      : CRANS.filter((rot) => frontFacadeCutaway(panneau, cleared, { w, h, rot }));
    return abattueSous.length ? [{ cle, abattueSous }] : [];
  });
}

/** Le regard qu'un hôte porte sur le plateau (#3476) : à la verticale, comme sur un plateau de jeu (`plateau`) ; de
 *  biais, à la suite du groupe (`tactique`) ; aux yeux du meneur (`immersion`). `REGARDS` les range dans l'ordre où
 *  l'hôte les fait défiler. */
export type Regard = 'plateau' | 'tactique' | 'immersion';
export const REGARDS: readonly Regard[] = ['tactique', 'plateau', 'immersion'];

/** Le regard que le jeu tient pour le regard `voulu` : l'immersion, qui marche avec le groupe en exploration, cède
 *  à la tactique le temps d'un combat. PUR. */
export function regardDuJeu(voulu: Regard, enCombat: boolean): Regard {
  return voulu === 'immersion' && enCombat ? 'tactique' : voulu;
}

/** Le sol (m) de la case d'un allié (`heightAt`). */
const piedDe = (scene: Scene, a: Pt): number => heightAt(scene, a.x, a.y, a.z ?? 0);

const couvrantsRetenus = memoByRefDeps<Scene, Map<number, ReadonlySet<string>>>();

/** Les cases `x,y,z` de `scene` qui couvrent la couche `couche` : celles d'une couche plus basse dont le sol
 *  (`heightAt`) dépasse celui de la case de `couche` à leur verticale (la hune élevée par le Nid-de-pie au-dessus de la
 *  passerelle, #4040). Retenues par scène et par catalogue (`memoByRefDeps`), chaque couche au premier appel. */
function couvrantsDeLaCouche(scene: Scene, couche: number, cat: Catalogue): ReadonlySet<string> {
  const parCouche = couvrantsRetenus(scene, [cat], () => new Map());
  const present = (x: number, y: number, z: number): boolean => !estAbsent(tileAt(scene, x, y, z, cat), cat);
  const { w, h } = scene.dimensions;
  return parCouche.get(couche) ?? parCouche.set(couche, new Set(scene.layers.filter(({ z }) => z < couche).flatMap(({ z }) =>
    Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) }))
      .filter(({ x, y }) => present(x, y, z) && present(x, y, couche) && heightAt(scene, x, y, z) > heightAt(scene, x, y, couche))
      .map(({ x, y }) => spaceCellKey(x, y, z))))).get(couche)!;
}

/** La couche la plus haute où se tient un allié de `allies` : celle que le regard `plateau` montre, rien au-dessus.
 *  Un allié dont un voisin de marche (`walkNeighbors`) est d'une couche plus haute, à un sol qui ne dépasse pas le sien
 *  (le haut d'une échelle de trappe, au niveau du pont du dessus), se tient à la couche de ce voisin. Un allié debout
 *  sur une case qui couvre une couche plus haute (`couvrantsDeLaCouche`, la hune au-dessus de la passerelle) se tient
 *  à cette couche. */
const coucheDuGroupe = (scene: Scene, allies: readonly Pt[], cat: Catalogue): number => Math.max(0, ...allies.map((a) => Math.max(a.z ?? 0,
  ...walkNeighbors(scene, a, cat).filter((n) => (n.z ?? 0) > (a.z ?? 0) && piedDe(scene, n) <= piedDe(scene, a)).map((n) => n.z ?? 0),
  ...scene.layers.map(({ z }) => z).filter((z) => couvrantsDeLaCouche(scene, z, cat).has(spaceCellKey(a.x, a.y, a.z ?? 0))))));

/** Ce qu'un regard retire du volume du monde : les couches au-dessus de `activeZ`, les cases du `couvercle` (clés
 *  `x,y,z`) ; et, par id de navire, la hauteur (m) de sa coupe. */
interface RetraitDuRegard {
  activeZ?: number;
  couvercle: ReadonlySet<string>;
  coupes: Record<string, number>;
}

/** Ce que le regard `regard` retire du volume du monde pour le groupe posé sur `groupe` : au plateau, les couches
 *  au-dessus de la sienne (`activeZ`) et ce qui la couvre (`couvrantsDeLaCouche`) au-dessus de son pied le plus haut ;
 *  en tactique, le couvercle au-dessus de la tête de chaque pion, du groupe et des `autres` pions que l'hôte pose : le
 *  sien (`clearedSpace`, `overheadCellsByAlly`) et les cases des ponts de chaque navire qui a une case de pont à sa
 *  verticale, aux couches au-dessus de la sienne, dont le sol dépasse son pied, et, pour un pion hors du groupe, aussi
 *  le pied le plus haut du groupe ; moins les cases où se tient un pion ; en immersion, rien. Un navire dont il ôte des
 *  cases de ses ponts (`provenanceDesNavires`) est coupé au plus bas de leurs sols (`coupes`, en mètres) : son modèle ne
 *  montre rien de cette hauteur et au-dessus, et le volume rien des cases de ses ponts aux couches au-dessus du groupe
 *  dont le sol y est. Un hôte qui montre le navire par son modèle, coupé à une seule hauteur, montre au-dessus du vide
 *  le pion du groupe qui se tient sur un pont au-dessus d'un autre : la coupe sert le pion abrité. MyEdO/game#6953 */
function retraitDuRegard(scene: Scene, groupe: readonly Pt[], regard: Regard, cat: Catalogue, autres: readonly Pt[] = []): RetraitDuRegard {
  const couche = coucheDuGroupe(scene, groupe, cat);
  const activeZ = regard === 'plateau' ? couche : undefined;
  const piedDuGroupe = Math.max(-Infinity, ...groupe.map((a) => piedDe(scene, a)));
  const sol = (cle: string): number => { const [x, y, z] = cle.split(',').map(Number); return heightAt(scene, x, y, z); };
  const ponts = [...provenanceDesNavires(scene, cat).cases].map(([cle, navire]) => {
    const [x, y, z] = cle.split(',').map(Number);
    return { cle, navire, x, y, z, sol: sol(cle) };
  });
  const pions = [...groupe, ...autres];
  const occupees = new Set(pions.map((a) => spaceCellKey(a.x, a.y, a.z ?? 0)));
  const couvercleDuPion = (dessus: ReadonlyMap<string, ReadonlySet<string>>) => (a: Pt, i: number): string[] => {
    const seuil = i < groupe.length ? piedDe(scene, a) : Math.max(piedDe(scene, a), piedDuGroupe);
    const surPion = ponts.filter(({ z, sol: h }) => z > (a.z ?? 0) && h > seuil);
    const couvrants = new Set(surPion.filter(({ x, y }) => x === a.x && y === a.y).map(({ navire }) => navire));
    return [...[...dessus.get(spaceCellKey(a.x, a.y, a.z ?? 0)) ?? []].filter((cle) => sol(cle) > seuil),
      ...surPion.filter(({ navire }) => couvrants.has(navire)).map(({ cle }) => cle)];
  };
  const couvercle = regard === 'tactique'
    ? new Set(pions.flatMap(couvercleDuPion(clearedSpace(scene, pions, cat).overheadCellsByAlly)).filter((cle) => !occupees.has(cle)))
    : regard === 'plateau' ? new Set([...couvrantsDeLaCouche(scene, couche, cat)].filter((cle) => sol(cle) > piedDuGroupe)) : new Set<string>();
  const coupes: Record<string, number> = {};
  for (const { cle, navire, z, sol: h } of ponts)
    if ((activeZ !== undefined && z > activeZ) || couvercle.has(cle)) coupes[navire] = Math.min(coupes[navire] ?? Infinity, h);
  const sousLaCoupe = ponts.filter(({ cle, navire, z, sol: h }) => z > couche && h >= (coupes[navire] ?? Infinity) && !occupees.has(cle)).map(({ cle }) => cle);
  return { ...(activeZ !== undefined ? { activeZ } : {}), couvercle: new Set([...couvercle, ...sousLaCoupe]), coupes };
}

/** Le masque de ce que le regard `regard` retire du volume du monde de `scene` (`retraitDuMonde`) pour le groupe posé
 *  sur `groupe` et les `autres` pions que l'hôte pose (`retraitDuRegard`). PUR. */
export function masqueDuRegard(scene: Scene, groupe: readonly Pt[], regard: Regard, cat: Catalogue = catalogueDuProcessus(), autres: readonly Pt[] = []): RetraitDuMonde {
  const { activeZ, couvercle } = retraitDuRegard(scene, groupe, regard, cat, autres);
  return retraitDuMonde(scene, activeZ, couvercle, cat);
}

/** L'empreinte de ce que `provenanceDesNavires` rend de `scene` : les cases, les arêtes et la flottaison de chaque
 *  navire posé. */
const empreinteDesNavires = (scene: Scene, cat: Catalogue): string => {
  const { cases, aretes, flottaison } = provenanceDesNavires(scene, cat);
  return jsonCanonique([[...cases], [...aretes], [...flottaison]]);
};

/** L'empreinte de la composition et des documents effectifs, retenue par catalogue. */
const empreinteDuCatalogue = memoParIdentite((cat: Catalogue): number => hash32(
  ...Object.entries(cat)
    .filter(([, document]) => document !== undefined)
    .sort(([a], [b]) => parUnitesDeCode(a, b))
    .map(([nom, document]) => hash32(nom, jsonCanonique(document))),
));

const clesRetenues = memoByRefDeps<Scene, { deLaScene: number; parRegard: Map<Regard, string> }>();

/** La clé du monde de `scene` (`PlateauDeLaScene.cleDuMonde`) sous le regard `regard` : l'empreinte de ce qui ne tient
 *  qu'à la scène (ses décors, `empreinteDesDecors`, ses tuiles effondrées et ses structures abattues, dont les couronnes tombent,
 *  `signatureDesFlags`, ses navires posés,
 *  `empreinteDesNavires`) et de son catalogue (`empreinteDuCatalogue`), poursuivie par celle de la météo du lieu
 *  `meteo` que le regard montre (`meteoDuRegard`). Retenue par scène, catalogue, temps, précipitations et visibilité du lieu
 *  (`memoByRefDeps`), chaque regard au premier appel. */
function cleDuMonde(scene: Scene, meteo: MeteoDuLieu, regard: Regard, cat: Catalogue): string {
  const { deLaScene, parRegard } = clesRetenues(scene, [cat, meteo.temps, meteo.precipitations, meteo.visibilite], () => ({
    deLaScene: hash32(
      empreinteDesDecors(scene),
      signatureDesFlags(scene, PREFIXE_TUILE_EFFONDREE),
      signatureDesFlags(scene, PREFIXE_STRUCTURE_ABATTUE),
      empreinteDesNavires(scene, cat),
      empreinteDuCatalogue(cat),
    ),
    parRegard: new Map(),
  }));
  return parRegard.get(regard) ?? parRegard.set(regard, hash32(deLaScene, jsonCanonique(meteoDuRegard(scene, meteo, regard, cat))).toString(36)).get(regard)!;
}

/** La hauteur de l'œil de chaque case marchable de `scene` où elle est plus basse que debout (`hauteurDeLOeil`), par
 *  sa clé `x,y,z` (`spaceCellKey`). Retenue par scène et par catalogue (`memoByRefDeps`). */
const oeilsRetenus = memoByRefDeps<Scene, Record<string, number>>();

export const oeilsSousPlafond = (scene: Scene, cat: Catalogue): Record<string, number> => oeilsRetenus(scene, [cat], () => {
  const { w, h } = scene.dimensions;
  const oeils: Record<string, number> = {};
  if (scene.deplacement === 'libre') return oeils;
  for (const { z } of scene.layers)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!solPraticable(scene, x, y, z, undefined, cat)) continue;
        const oeil = hauteurDeLOeil(scene, { x, y, z }, cat);
        if (oeil < EYE_H) oeils[spaceCellKey(x, y, z)] = oeil;
      }
  return oeils;
});

/**
 * Le plateau de la scène (`plateauDeLaScene`, `src/noyau/monde/aretes.ts`). Le regard retire pour le groupe posé sur
 * ses cases (chaque héros posé en combat, sinon la case du groupe, `casesDuGroupe`) : en tactique, par la loi de
 * dégagement (`clearedSpace`, `src/noyau/monde/volume/toits.ts`), les nappes de toit qui couvrent l'espace où il se
 * tient, le couvercle au-dessus de sa tête (`overheadCells` : les masses qui le surplombent et l'emprise de sa pièce
 * aux couches au-dessus de la sienne ; et les ponts d'un navire qui le surplombe, `provenanceDesNavires`) et les
 * arêtes qu'il dégage ; au plateau, toutes les nappes de toit, les couches au-dessus de la plus haute où il se tient,
 * arêtes et cases du volume, et les cases d'une couche plus basse dont le sol dépasse celui de cette couche à leur
 * verticale et le pied le plus haut du groupe ; en immersion, rien.
 * Le masque du retrait (`retrait`) nomme les cases que le regard retire. Le volume se calcule sur
 * la scène et son catalogue.
 */
export interface PlateauDeLaScene {
  /** ses dimensions : sa largeur, en cases. */
  w: number;
  /** ses dimensions : sa hauteur, en cases. */
  h: number;
  /**
   * le rectangle de cases où se joue la scène, `{ x, y, w, h }` (`rectJouable` : toute la grille sans zone jouable) ;
   * le cadrage de départ vise son centre.
   */
  zoneJouable: RectDeCases;
  /** son échelle en mètres par case (lue de la scène par `sceneMetresPerTile`, LDB 15 l.12). */
  metresParCase: number;
  /** la hauteur de l'œil au-dessus du sol, debout (`EYE_H`). */
  oeilM: number;
  /**
   * la hauteur de l'œil de chaque case marchable où elle est plus basse, par la clé `x,y,z` de la case
   * (`hauteurDeLOeil`, `src/noyau/monde/iso.ts`) : sous le plus bas des plafonds (le plus bas des sols posés plus haut
   * que le sien sur une couche au-dessus, dans sa colonne) de la case et des cases où un pas la mène (`walkNeighbors`),
   * de `MARGE_SOUS_PLAFOND_M`, l'œil qui marche vers une case basse s'abaissant dès la case d'avant.
   */
  oeilsSousPlafond: Record<string, number>;
  /** le regard de la partie (`regarder`, `regardDuJeu` : l'immersion cède à la tactique le temps d'un combat). */
  regard: Regard;
  /** celui qui le suit dans `REGARDS`. */
  regardSuivant: Regard;
  /**
   * La clé du monde, une empreinte (`hash32`) de ce que `monde` rendrait de neuf, change quand la météo que le regard
   * montre change (`meteoDuRegard`, `src/noyau/monde/meteo.ts` : un regard ou une météo changés sans météo à montrer,
   * en intérieur, ne la changent pas), quand un décor naît, sort ou change en jeu (`empreinteDesDecors`,
   * `src/noyau/monde/volume/volume.ts` : un objet posé au sol, un coffre vidé), quand une tuile s'effondre
   * (`signatureDesFlags`), quand un navire bouge (`provenanceDesNavires`) et quand le contenu ou la composition du
   * catalogue de la partie change (`empreinteDuCatalogue`) : le jeu rappelle alors `monde`.
   */
  cleDuMonde: string;
  /**
   * La clé du retrait, l'empreinte (`hash32AuMillieme`, `src/lib/hash.ts`, en base 36) des octets du masque que le
   * regard retire pour le groupe (`masqueDuRegard`) : le jeu rappelle `retrait` quand elle change.
   */
  cleDuRetrait: string;
  /**
   * L'empreinte des arêtes de la scène (`aretesDeLaScene`), de ses côtés de marches (`cotesDeMarchesDeLaScene`,
   * `src/noyau/monde/cotesDeMarches.ts`) et de ses pièces de toit (`piecesDeToitDeLaScene`, `src/noyau/monde/piecesDeToit.ts`)
   * change quand l'un d'eux change (une porte ouverte, une structure abattue, une masse de toit) : le jeu rappelle
   * alors `aretes`.
   */
  cleDesAretes: string;
  /**
   * les arêtes et les côtés de marches retirés (`{ cle, abattueSous }`, les crans de caméra (`Rot`,
   * `src/geometry/iso.ts` : 0 au sud-est, puis sud-ouest, nord-ouest, nord-est) sous lesquels chacune tombe : tous pour celles d'une couche retirée et celles dont
   * une case qu'elles séparent est au couvercle, `cutawayOverhead`, et, pour celles qui bordent l'espace où il se
   * tient, ceux où elles se dressent entre la caméra et cet espace, `frontFacadeCutaway`,
   * `src/noyau/monde/volume/architectureVisibility.ts`).
   */
  aretesDegagees: AreteDegagee[];
  /** les nappes retirées (la clé `nappeKey` de chacune). */
  toitsLeves: string[];
  /**
   * Un navire de la scène dont le regard retire des ponts (une couche au-dessus du groupe et une case qui couvre la
   * sienne au-dessus de son pied au plateau, une case du couvercle en tactique) se coupe à la hauteur du sol le plus
   * bas de ceux-là (en mètres, par l'id de son entité ; aucun en immersion), et le masque du retrait retire avec eux
   * les cases des ponts au-dessus de la couche du groupe dont le sol est à cette hauteur ou plus haut
   * (`retraitDuRegard`), pour qu'aucun décor ni sol de pont ne flotte au-dessus de la coupe.
   */
  coupesDesNavires: Record<string, number>;
}

/**
 * Les arêtes de toutes les couches de `scene` hors des ponts de ses navires, que la marche garde et que le modèle du
 * navire montre (`aretesHorsDesNavires`, `src/noyau/planDeNavire.ts`), chacune dessinée (`toutesLesAretesDeLaScene`), puis
 * celles de ses emprises (`aretesDesEmprises`, `src/noyau/monde/volume/emprises.ts`), chacune de la palette de son
 * apparence (`paletteDeLApparence`), du bloc de la case de son dehors (`blocDeLaCase`) et de sa pose sur la masse
 * (`surLaMasse` : les emplacements de la menuiserie, `PARTIES_DE_LA_MENUISERIE`, et les `muraux` de son kit,
 * `FACADES_DES_KITS` ; à la hauteur du modèle pour une porte), et leur
 * empreinte avec celles des côtés de marches et des pièces de toit de la scène (`cle`, `hash32`, `cotesDeMarchesDeLaScene`,
 * `piecesDeToitDeLaScene`). Retenues par scène et catalogue : les ponts d'un navire se lisent à la fiche de son
 * véhicule, le pied d'une arête et les côtés de marches au catalogue des terrains.
 */
const aretesRetenues = memoByRefDeps<Scene, { aretes: AreteDessinee[]; cle: string }>();

const aretesEtEmpreinte = (scene: Scene, cat: Catalogue) => aretesRetenues(scene, [cat], () => {
  const { aretes: duNavire } = provenanceDesNavires(scene, cat);
  const toutes = toutesLesAretesDeLaScene(scene, cat);
  const desEmprises = aretesDesEmprises(scene, cat).map(({ apparence, dehors, ...arete }): AreteDessinee => ({
    ...arete, palette: paletteDeLApparence(apparenceDe(apparence, cat), undefined, cat), bloc: blocDeLaCase(dehors),
    surLaMasse: {
      emplacements: [...(Object.keys(PARTIES_DE_LA_MENUISERIE) as (keyof typeof PARTIES_DE_LA_MENUISERIE)[]), ...FACADES_DES_KITS[arete.famille].muraux],
      aLaHauteurDuModele: arete.piece === 'porte-fermee',
    },
  }));
  const aretes = [...(scene.walls ?? []).flatMap((seg, i) => (duNavire.has(edgeKey(seg)) ? [] : [toutes[i]])), ...desEmprises];
  return { aretes, cle: hash32(...aretes.map(jsonCanonique), ...cotesDeMarchesDeLaScene(scene, cat).map(jsonCanonique), ...piecesDeToitDeLaScene(scene, cat).map(jsonCanonique)).toString(36) };
});

/** Les arêtes dessinées de toutes les couches de `scene` hors des ponts de ses navires, et celles de ses emprises
 *  (`aretesEtEmpreinte`). */
export const aretesDeLaScene = (scene: Scene, cat: Catalogue = catalogueDuProcessus()): AreteDessinee[] => aretesEtEmpreinte(scene, cat).aretes;

/** Le pas de quantification des étirements d'une pièce dans la clé d'instanciation (`cleDInstance`). */
const PAS_D_ETIREMENT = 16;

/** La CLÉ D'INSTANCIATION d'une pièce que l'hôte pose, sur une scène de `metresParCase` mètres par case : son catalogue
 *  de kits, sa famille, sa pièce, sa place dans son ouverture, son étirement (la longueur de son `sens` en mètres sur
 *  `LONGUEUR_DE_PAN_M`) et son étirement vertical (sa hauteur sur `METRES_PER_LEVEL`, 1 posée à la hauteur de son
 *  modèle), chacun arrondi au `PAS_D_ETIREMENT`-ième, son écart, sa palette et sa pose sur la masse (`jsonCanonique`). Ni sa place, ni son sens, ni son bloc : les pièces
 *  de même clé sont les instances d'un même groupe, et la matrice de chacune pose sa place, son sens, et l'écart entre
 *  ses étirements exacts et ceux de la clé, au plus un demi-pas sur chaque axe. PUR. */
export function cleDInstance(
  pose: Pick<AreteDessinee, 'famille' | 'piece' | 'position' | 'sens' | 'hauteurM' | 'palette' | 'surLaMasse'> & { catalogue: string; ecart: number },
  metresParCase: number,
): string {
  const quantifie = (rapport: number) => Math.round(rapport * PAS_D_ETIREMENT) / PAS_D_ETIREMENT;
  const etirement = quantifie((Math.hypot(pose.sens.x, pose.sens.y) * metresParCase) / LONGUEUR_DE_PAN_M);
  const etirementVertical = pose.surLaMasse?.aLaHauteurDuModele ? 1 : quantifie(pose.hauteurM / METRES_PER_LEVEL);
  return [pose.catalogue, pose.famille, pose.piece, pose.position, etirement, etirementVertical, pose.ecart, jsonCanonique(pose.palette), jsonCanonique(pose.surLaMasse ?? null)].join('|');
}

const toutesRetenues = memoByRefDeps<Scene, AreteDessinee[]>();

/** Les arêtes dessinées (`areteDessinee`) de toutes les couches de `scene`, ponts de ses navires compris : celles qu'un
 *  hôte qui ne montre pas un navire par son modèle dessine (`hotes/pions`). Retenues par scène et catalogue. */
export const toutesLesAretesDeLaScene = (scene: Scene, cat: Catalogue = catalogueDuProcessus()): AreteDessinee[] =>
  toutesRetenues(scene, [cat], () => (scene.walls ?? []).map((seg) => areteDessinee(scene, seg, cat)));

const plateauRetenu = memoByRefDeps<Scene, PlateauDeLaScene>();

/**
 * Le plateau d'une scène tel qu'un hôte le dessine sous le regard `regard` : ses dimensions, sa zone jouable
 * (`rectJouable`), l'empreinte de ses arêtes
 * (`cleDesAretes`, `aretesDeLaScene`), son échelle métrique (`sceneMetresPerTile`), la hauteur de l'œil au-dessus du
 * sol debout (`EYE_H`) et sous le plafond de chaque case qui l'abaisse (`oeilsSousPlafond`), le regard et celui qui le
 * suit dans `REGARDS`, la clé du monde (`cleDuMonde` : météo du lieu `meteo` que le regard montre, décors, tuiles effondrées, structures abattues, navires
 * posés, empreinte du catalogue), celle du masque du retrait (`cleDuRetrait`, `masqueDuRegard`), ce que le regard retire pour le groupe posé sur `allies` : les nappes de toit (`toitsLeves`
 * : en tactique, celles qu'il dégage ; au plateau, toutes), les arêtes (`aretesDegagees` : en tactique, celles qu'il
 * dégage ; au plateau, celles des couches au-dessus de la sienne, sous tout cran) et le haut des navires
 * (`coupesDesNavires`, la hauteur de la coupe de chacun, `retraitDuRegard`). Retenu par scène, catalogue, météo du
 * lieu, cases du groupe et regard (`memoByRefDeps`).
 */
export function plateauDeLaScene(scene: Scene, meteo: MeteoDuLieu, allies: readonly Pt[], regard: Regard, cat: Catalogue = catalogueDuProcessus()): PlateauDeLaScene {
  return plateauRetenu(scene, [cat, meteo.temps, meteo.precipitations, meteo.visibilite, regard, ...allies.flatMap((a) => [a.x, a.y, a.z])], () => plateauDuRegard(scene, meteo, allies, regard, cat));
}

function plateauDuRegard(scene: Scene, meteo: MeteoDuLieu, allies: readonly Pt[], regard: Regard, cat: Catalogue): PlateauDeLaScene {
  const { w, h } = scene.dimensions;
  const { activeZ, couvercle, coupes } = retraitDuRegard(scene, allies, regard, cat);
  const dessinees = aretesHorsDesNavires(scene, cat);
  const aretesRetirees = (): AreteDegagee[] => {
    if (regard === 'tactique') return aretesDegagees(scene, dessinees, clearedSpace(scene, allies, cat), cat);
    if (regard === 'immersion') return [];
    return surLesAretes(scene, dessinees, cat).filter(({ panneau }) => (panneau.z ?? 0) > coucheDuGroupe(scene, allies, cat)).map(({ cle }) => ({ cle, abattueSous: [...CRANS] }));
  };
  return {
    w, h, zoneJouable: rectJouable(scene), metresParCase: sceneMetresPerTile(scene), oeilM: EYE_H, oeilsSousPlafond: oeilsSousPlafond(scene, cat), regard, regardSuivant: REGARDS[(REGARDS.indexOf(regard) + 1) % REGARDS.length],
    cleDuMonde: cleDuMonde(scene, meteo, regard, cat),
    cleDuRetrait: hash32AuMillieme(octetsDuRetrait(scene, activeZ, couvercle, cat)).toString(36),
    cleDesAretes: aretesEtEmpreinte(scene, cat).cle, aretesDegagees: aretesRetirees(),
    toitsLeves: regard === 'tactique' ? toitsLeves(scene, allies, cat) : regard === 'plateau' ? toutesLesNappes(scene, cat) : [],
    coupesDesNavires: coupes,
  };
}
