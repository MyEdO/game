/**
 * La galerie des décors (#6457) : chaque décor du catalogue posé au cap S et au cap E, chaque pièce de chaque apparence
 * d'arête au milieu de son mur, en coin, chaque terrain en plaque, et chaque navire à plan des ponts (#6461) aux caps S
 * et N, en blocs, le gabarit de sa coque, et sous son dessin s'il en a un, le cadre exact de ce dessin
 * (`cadreDeLaCoque`) à son libellé, et chaque véhicule (#6491) et engin de siège (#6522) entier dessiné aux quatre caps ; chacun sur une petite scène que la projection rend comme en jeu
 * (`terrainDeLaScene`), avec ce qui n'y porte pas encore de dessin. Montée par `hotes/pions/galerieDesDecors.ts`.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { NOM_DE_LA_PIECE } from '../data/schemas/defs/scene/structureAppearance';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { coqueDesPonts } from '../data/schemas/grammaire/carte-ascii';
import { cadreDeLaCoque, cadreDeLEmpreinte } from '../data/schemas/grammaire/svg';
import {
  emptyScene,
  facesDuDecor,
  sceneEnJeu,
  setDoorOpen,
  setStructureDown,
  typesDeNavire,
  type Catalogue,
  type Scene,
  porteAuteur,
} from '../noyau';
import { terrainDeLaScene } from './projection';
import { vueAuCap } from './figurinesEnVue';
import { type TerrainEnVue } from './formesDeLaProjection';

/** Une vignette de la galerie : l'id et le libellé de ce qu'elle montre, ses plateaux, et ce qui y manque de dessin. */
export interface VignetteDeLaGalerie {
  readonly id: string;
  readonly libelle: string;
  readonly plateaux: readonly TerrainEnVue[];
  readonly sansDessin: boolean;
}

/** Une section de la galerie des décors : ses groupes de vignettes sous leur titre. */
export interface SectionDesDecors {
  readonly id: 'decors' | 'aretes' | 'terrains' | 'navires' | 'vehicules' | 'engins';
  readonly titre: string;
  readonly groupes: readonly { readonly titre: string; readonly vignettes: readonly VignetteDeLaGalerie[] }[];
}

type Apparence = Catalogue['structureAppearance.json'][number];
type WallSeg = NonNullable<Scene['walls']>[number];
type Piece = keyof typeof NOM_DE_LA_PIECE;

/** Une scène vide de `w`×`h` cases au terrain de la semence, en intérieur pour qu'aucune heure ne l'assombrisse. */
const scene = (id: string, w: number, h: number, cat: Catalogue = catalogueDuProcessus()): Scene => ({ ...emptyScene(`galerie-${id}`, w, h, cat), ambiance: 'interieur' });

/** Le décor `prop` au milieu d'une scène carrée qui contient son emprise (`facesDuDecor`) et une case autour, tourné
 *  vers `cap`, sous le catalogue `cat`. */
function plateauDuDecor(prop: EntreeDuDataset<'props'>, cap: 'S' | 'E', cat: Catalogue): TerrainEnVue {
  const portee = Math.max(0.5, ...(facesDuDecor(prop.id, { ancre: { x: 0, y: 0 }, facing: cap, baseHeightM: 0 }, 2, cat) ?? []).flatMap((f) => f.poly.flatMap((q) => [Math.abs(q.x), Math.abs(q.y)])));
  const milieu = Math.ceil(portee - 0.5) + 1;
  const s = scene(`${prop.id}-${cap}`, 2 * milieu + 1, 2 * milieu + 1, cat);
  return terrainDeLaScene({ ...s, entities: [{ id: prop.id, kind: 'prop', decor: { id: prop.id }, pos: { x: milieu, y: milieu }, facing: cap } as Scene['entities'][number]] }, cat);
}

/** Les pièces que montre l'apparence `a` : les deux états de sa porte, sinon son mur, sa croisée s'il en a une, et sa
 *  brèche ; et son échelle si elle en dessine une. */
const piecesDeLApparence = (a: Apparence): Piece[] => [
  ...(a.door ? ['porte-fermee', 'porte-ouverte'] as const : ['mur', ...(a.window ? ['fenetre', 'fenetre-close'] as const : []), 'breche'] as const),
  ...(a.dessins?.echelle ? ['echelle'] as const : []),
];

/** La pièce `piece` de l'apparence `a` sur `largeur` arêtes en coin, au milieu de chacun de ses deux murs d'une arête de
 *  plus à chaque bout : le long de x (le côté N de la rangée y = 1) et le long de y (le côté E de la colonne x = 0). Une
 *  porte s'ouvre dans le mur par défaut ; une brèche abat la structure de son arête, la première du catalogue ; une
 *  échelle se grimpe (`climb`) ; sous le catalogue `cat`. */
function plateauDeLaPiece(a: Apparence, piece: Piece, largeur: number, structure: string, cat: Catalogue): TerrainEnVue {
  const porte = piece === 'porte-fermee' || piece === 'porte-ouverte';
  const milieu: Partial<WallSeg> = {
    appearance: a.id,
    ...(porte ? { door: true } : {}),
    ...(piece === 'fenetre' || piece === 'fenetre-close' ? { window: true, ...(piece === 'fenetre-close' ? { shuttered: true } : {}) } : {}),
    ...(piece === 'breche' ? { structure } : {}),
    ...(piece === 'echelle' ? { climb: { kind: 'ladder' } } : {}),
  };
  const bord: Partial<WallSeg> = porte ? {} : { appearance: a.id };
  const n = largeur + 2;
  const walls = Array.from({ length: n }, (_, i) => (i === 0 || i === n - 1 ? bord : milieu))
    .flatMap((genre, i): WallSeg[] => [{ x: i + 1, y: 1, side: 'N', ...genre }, { x: 0, y: i + 1, side: 'E', ...genre }]);
  let s: Scene = { ...scene(`${a.id}-${piece}-${largeur}`, n + 1, n + 1, cat), walls };
  for (const seg of walls.filter((w) => porteAuteur(w) || w.structure)) {
    s = piece === 'breche' ? setStructureDown(s, seg.x, seg.y, seg.side, 0, true) : setDoorOpen(s, seg.x, seg.y, seg.side, 0, piece === 'porte-ouverte');
  }
  return terrainDeLaScene(s, cat);
}

/** Le terrain `t` en plaque de 3×3 cases au milieu d'une scène de 5×5 cases, sous le catalogue `cat`. */
function plateauDuTerrain(t: EntreeDuDataset<'terrains'>, cat: Catalogue): TerrainEnVue {
  const s = scene(t.id, 5, 5, cat);
  const tiles = s.layers[0].tiles.map((sol, i) => (i % 5 >= 1 && i % 5 <= 3 && i >= 5 && i < 20 ? t.id : sol));
  return terrainDeLaScene({ ...s, layers: [{ ...s.layers[0], tiles }] }, cat);
}

/** Le navire `id`, de ponts `w` × `h` cases, posé au cap `cap` au milieu d'une scène qui contient ses ponts et deux cases
 *  autour, en jeu (`sceneEnJeu`, qui pose ses ponts) : en blocs (`gabarit`), sans sa coque dessinée ni le pied de flanc
 *  qu'elle pose, sinon tel qu'en jeu. */
function plateauDuNavire(id: string, w: number, h: number, cap: 'S' | 'N', gabarit: boolean, cat: Catalogue): TerrainEnVue {
  const n = Math.max(w, h) + 4;
  const s = scene(`${id}-${cap}`, n, n, cat);
  const terrain = terrainDeLaScene(sceneEnJeu({ ...s, entities: [{ id, kind: 'personnage', vehicule: { id }, pos: { x: Math.floor(n / 2) - 1, y: Math.floor(n / 2) - 1 }, facing: cap } as Scene['entities'][number]] }, cat), cat);
  return gabarit ? { ...terrain, coques: [], cases: terrain.cases.map((c) => c && { ...c, piedM: 0 }) } : terrain;
}

/** Le corps `fiche` (véhicule ou engin de siège), d'empreinte `empreinte` cases de côté, dessiné entier (`vues`) au cap
 *  `cap` au milieu d'une scène qui contient son empreinte et une case autour : son dessin posé comme une coque terrestre
 *  (`TerrainEnVue.coques`), au sol, sous le centre de son empreinte ; sous le catalogue `cat`. */
function plateauDuCorps(fiche: EntreeDuDataset<'vehicles' | 'siegeEngines'>, empreinte: number, cap: 'S' | 'E' | 'N' | 'O', cat: Catalogue): TerrainEnVue {
  const terrain = terrainDeLaScene(scene(`${fiche.id}-${cap}`, empreinte + 2, empreinte + 2, cat), cat);
  const centre = 1 + (empreinte - 1) / 2;
  return { ...terrain, coques: [{ id: fiche.id, centre: [centre, centre], hM: 0, fond: [1, 1], dessin: vueAuCap(fiche.vues, cap)! }], parLeMonde: [fiche.id] };
}

/** Les sections de la galerie. */
export function sectionsDesDecors(cat: Catalogue = catalogueDuProcessus()): SectionDesDecors[] {
  const props = collectionDuCatalogue('props', cat);
  const structure = collectionDuCatalogue('structures', cat)[0].id;
  const decors = props.map((p): VignetteDeLaGalerie => ({ id: p.id, libelle: p.label, plateaux: [plateauDuDecor(p, 'S', cat), plateauDuDecor(p, 'E', cat)], sansDessin: !p.svg }));
  const aretes = cat['structureAppearance.json'].map((a) => ({
    titre: a.label,
    vignettes: piecesDeLApparence(a).flatMap((piece): VignetteDeLaGalerie[] => [
      { id: `${a.id}--${piece}`, libelle: NOM_DE_LA_PIECE[piece], plateaux: [plateauDeLaPiece(a, piece, 1, structure, cat)], sansDessin: !a.dessins?.[piece] },
      ...(a.dessins?.[`${piece}--milieu`] ? [{ id: `${a.id}--${piece}--large`, libelle: `${NOM_DE_LA_PIECE[piece]} sur trois arêtes`, plateaux: [plateauDeLaPiece(a, piece, 3, structure, cat)], sansDessin: false }] : []),
    ]),
  }));
  const terrains = collectionDuCatalogue('terrains', cat).map((t): VignetteDeLaGalerie => ({ id: t.id, libelle: t.label, plateaux: [plateauDuTerrain(t, cat)], sansDessin: !t.motif }));
  const navires = typesDeNavire(cat).flatMap(({ id, label }): VignetteDeLaGalerie[] => {
    const fiche = entreeDe('vehicles', id, cat)!;
    const coque = fiche.ponts && coqueDesPonts(fiche.ponts);
    if (!coque) return [];
    const { x, y, largeur, hauteur } = cadreDeLaCoque(coque);
    const plateaux = (gabarit: boolean) => (['S', 'N'] as const).map((cap) => plateauDuNavire(id, coque.w, coque.h, cap, gabarit, cat));
    return [{ id, libelle: `${label} · coque au viewBox « ${x} ${y} ${largeur} ${hauteur} »`, plateaux: [...plateaux(true), ...(fiche.dessins ? plateaux(false) : [])], sansDessin: !fiche.dessins }];
  });
  const corps = (fiche: EntreeDuDataset<'vehicles' | 'siegeEngines'>, empreinte: number): VignetteDeLaGalerie => {
    const { x, y, largeur, hauteur } = cadreDeLEmpreinte(empreinte);
    return {
      id: fiche.id, libelle: `${fiche.label} · viewBox « ${x} ${y} ${largeur} ${hauteur} »`, sansDessin: !fiche.vues,
      plateaux: fiche.vues ? (['S', 'E', 'N', 'O'] as const).map((cap) => plateauDuCorps(fiche, empreinte, cap, cat)) : [],
    };
  };
  const vehicules = collectionDuCatalogue('vehicles', cat).map((v) => corps(v, v.hull?.footprint ?? 1));
  const engins = collectionDuCatalogue('siegeEngines', cat).map((e) => corps(e, e.siegeFootprint ?? 1));
  const dessinesOuNon = (vignettes: VignetteDeLaGalerie[]) =>
    [{ titre: 'Dessinés aux caps S, E, N et O', vignettes: vignettes.filter((v) => !v.sansDessin) }, { titre: 'Sans dessin', vignettes: vignettes.filter((v) => v.sansDessin) }].filter((g) => g.vignettes.length);
  return [
    { id: 'decors', titre: 'Décors', groupes: [{ titre: 'Dessinés', vignettes: decors.filter((d) => !d.sansDessin) }, { titre: 'Sans dessin', vignettes: decors.filter((d) => d.sansDessin) }].filter((g) => g.vignettes.length) },
    { id: 'aretes', titre: 'Murs, portes et clôtures', groupes: aretes },
    { id: 'terrains', titre: 'Terrains', groupes: [{ titre: 'Motif dessiné', vignettes: terrains.filter((t) => !t.sansDessin) }, { titre: 'Tracé du plateau', vignettes: terrains.filter((t) => t.sansDessin) }].filter((g) => g.vignettes.length) },
    { id: 'navires', titre: 'Navires', groupes: [{ titre: 'Coques aux caps S et N, en blocs puis dessinées', vignettes: navires }] },
    { id: 'vehicules', titre: 'Véhicules', groupes: dessinesOuNon(vehicules) },
    { id: 'engins', titre: 'Engins de siège', groupes: dessinesOuNon(engins) },
  ];
}
