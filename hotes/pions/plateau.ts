/**
 * LE PLATEAU DES PIONS (#5200) : la carte tactique d'une scène telle que le groupe la connaît (`TerrainEnVue`,
 * `src/hote/formesDeLaProjection.ts`), dessinée en cases isométriques (`src/geometry/iso.ts`) : les cases connues teintes de
 * leur terrain, voilées si elles ne sont qu'explorées, les cases hors de la zone jouable (`TerrainEnVue.zoneJouable`)
 * en décor, sans geste, perdues dans la pénombre en s'éloignant de la zone, la zone jouable cernée de son liseré, les
 * arêtes par leur pièce, les décors en volumes ou en dessins, sous le voile de l'ambiance (`TerrainEnVue.palier`), et
 * au-delà des bords le hors-carte que le noyau en dit (`TerrainEnVue.horsCarte`). Chaque case se dessine à sa couche
 * montrée : levée à sa hauteur, sur ses flancs dressés de leur pied, appareillés des assises de leur pierre
 * (`TerrainEnVue.appareils`), dallée de cette pierre, sous la crête de sa crénelure (`TerrainEnVue.cretes`) ; une case
 * qui surplombe (`CaseEnVue.sous`) laisse voir sous elle le sol du passage ; et la coque d'un navire dessiné sous ses
 * ponts (`TerrainEnVue.coques`). Ce qui se dresse hors de la zone jouable ou n'est qu'exploré s'assombrit de la
 * pénombre sans laisser voir derrière lui (`voilesDuPlateau`).
 */
import {
  teinteDuSol,
  usureDuSol,
  tapisDuSol,
  terrasseDuPlateau,
  COTES_DE_CASE,
  type CoteDeCase,
  morsuresDeLaCase,
  tracesDesLangues,
  lisereDesLangues,
  penombreDuPourtour,
  bordDeLaCase,
} from './solDuPlateau';
import type { Tapis, SolDessine } from './solDuPlateau';
import { mursRompus } from './mursRompus';
import { massesDuPlateau, ombresDuPlateau } from './ombresDuPlateau';
import { traveesDuBati } from './batisDuPlateau';
import { idDuBati } from './batisDuPlateau';
import { dessinDuBati } from './batisDuPlateau';
import { boiteDe } from '../../src/geometry/indexDeBoites';
import { depth, diamondPath, HAUTEUR_D_ARETE, screenToTileF, tileCenter, TH, TW, type Dims } from '../../src/geometry/iso';
import { hash32 } from '../../src/lib/hash';
import { cleDeLaCase } from '../../src/hote/figurinesEnVue';
import {
  COINS_DES_BORDS,
  type CaseEnVue,
  type CombattantProjete,
  type CoteDuBord,
  type PenteEnVue,
  type TerrainEnVue,
} from '../../src/hote/formesDeLaProjection';
import { type SolDuTourEnVue, type ViseeDuSol } from '../../src/hote/projection';
import type { Boite } from '../kit/effets';
import type { Point } from '../kit/encre';
import { esc } from '../kit/kit';
import { hasard, melange, adoucie } from '../kit/peinture';
import { definition, DEMI_MONTANT, dessinDuMontant, entre, OMBRE_DU_FLANC, pan, paroiEscaladee, PIERRE_DE_LA_PAROI, pt, TRAIT } from './pansDresses';
import {
  appareilsDuPlateau,
  type Cadre,
  cadreDesPoints,
  cadreDuDessin,
  cotesDeLaFace,
  type Debout,
  dessinDeLaCrete,
  type Dessins,
  type Dresse,
  ECHELLE_DES_FIGURINES,
  echelleDuDecor,
  encombrement,
  enRetrait,
  facesVuesDeLaCrete,
  flancs,
  FLOU,
  OMBRE,
  ombrePortee,
  RANG_DU_PORTE,
  renvoiAuDessin,
  toitsDuPlateau,
  tuilesDesMotifs,
  variables,
  vectoriel,
  volume,
  volumeDesFaces,
} from './piecesDuPlateau';
import { garanti } from '../../src/lib/garanti';
import { objetPeint } from './objetsPeints';

/** Ce que l'écran de combat demande à ce qui porte ses pions : la carte à cases (`Plateau`), ou la ville 3D vue de haut
 *  (`villeVueDeHaut`, `villeVueDeHaut.ts`). Chacun répond dans son repère, en pixels à l'échelle 1. MyEdO/game#7456 */
export interface SolDuCombat {
  /** Le terrain qu'il montre. */
  terrain: TerrainEnVue;
  /** La fenêtre à montrer. */
  cadrage: Boite;
  /** Le centre au sol d'un pion de `n` cases de côté posé en (x, y) à la couche `z`, ou à l'étage `z`. */
  centre(x: number, y: number, n: number, z: number): [number, number];
  /** Ce centre au plan du sol, sans hauteur : son rang de profondeur. */
  pied(x: number, y: number, n: number): [number, number];
  /** Jusqu'où l'écran s'en éloigne, en parts de la taille dessinée des figurines : à l'ouverture, puis au plus loin. */
  recul: { ouverture: number; auPlusLoin: number };
  /** Se dresse derrière le champ `champ`, en disant à `avancer` la part faite ; absent d'un sol dessiné d'un coup. */
  monter?(champ: HTMLElement, avancer: (part: number) => void): Promise<void>;
  /** Regarde la `fenetre` de son repère que le champ montre. */
  montrer?(fenetre: Boite): void;
  /** Suit les pions posés en `places`, et l'étage de l'`actif` en vue. */
  suivre?(places: readonly PlaceEnVue[], actif: PlaceEnVue | null): void;
  /** Reprend `terrain` à la place du sien, sans se redresser ; `false` : c'est un autre sol. */
  reprendre?(terrain: TerrainEnVue): boolean;
  /** Son sol, s'il n'a pas de case. */
  libre?: SolSansCase;
  /** Un pion à l'étage `z` est-il dans le plan montré ? */
  auPlan?(z: number): boolean;
  /** Le dessin de ce qui se dresse devant un pion de `n` cases de côté posé en (x, y) à la couche `z`, plus haut que son pied, dans la fenêtre `boite` ; vide si rien ne l'y cache. */
  devant?(x: number, y: number, n: number, z: number, boite: Boite, appui?: Boite & { degager(id: string): void }): string;
  demonter?(): void;
}

/** Le sol sans case de la ville vue de haut, dessiné dans ses calques (`CALQUES_DU_SOL`), à l'étage montré. */
export interface SolSansCase {
  /** Le point au plan de la scène, sous un point de son repère. */
  point(px: number, py: number): { x: number; y: number };
  /** L'étage montré, où se tient l'actif. */
  coupe(): { x: number; y: number; z: number };
  /** Dessine ses nappes, puis par à-coups le voile de ce que le groupe ne voit pas, s'ils ont changé. */
  peindre(calques: Element): Generator<void, void>;
  /** Efface les portées du tour, puis dessine par à-coups celles de `tour`. */
  porter(calques: Element, tour: SolDuTourEnVue | null): Generator<void, void>;
  /** Montre la visée du curseur à la place de la précédente. */
  viser(calques: Element, visee: ViseeDuSol | null): void;
}

export type PlaceEnVue = NonNullable<CombattantProjete['pos']>;

/** Un plateau dessiné : son `<svg>` (posé dans le repère du plateau) ; sa fenêtre est la zone jouable, et les décors
 *  dessinés debout sur elle et sur ses cases voisines ; le centre d'un pion est à la hauteur de sa case
 *  (`TerrainEnVue.hauteursParCouche`). */
export interface Plateau extends SolDuCombat {
  svg: string;
  /** Ce que le `<svg>` couvre : la carte et le hors-carte qui l'entoure. */
  boite: Boite;
  /** Le point en cases continues, à la hauteur du plan en mètres. */
  projete(x: number, y: number, hM: number): [number, number];
}
/** Les cases du hors-carte que la boîte du dessin comprend autour de la carte. */
const MARGE = 3;
/** La place au-dessus de la carte que le cadrage garde pour les figurines. */
export const TETE = 150 * ECHELLE_DES_FIGURINES;
/** L'échelle la plus proche du plateau : 1,8 fois la taille dessinée des figurines. */
export const PLUS_PRES = 1.8 / ECHELLE_DES_FIGURINES;
/** Les bornes du zoom d'un plateau de recul `recul`. */
export const bornesDuZoom = (recul: SolDuCombat['recul']) => ({ loin: recul.auPlusLoin / ECHELLE_DES_FIGURINES, pres: PLUS_PRES });
/** L'ouverture du plateau dans un champ de `champ` pixels : l'emprise des pions aux pieds `pieds` (`placeDuPion`), d'une
 *  case de marge et de la tête d'une figurine (`TETE`) au-dessus, et l'échelle `k` qui la fait tenir dans le champ, entre
 *  les `bornes`, sans elles entre la taille dessinée des figurines et `PLUS_PRES`. */
export function ouvertureDuPlateau(pieds: readonly Point[], champ: Pick<Boite, 'largeur' | 'hauteur'>, { loin, pres } = { loin: 1 / ECHELLE_DES_FIGURINES, pres: PLUS_PRES }): { emprise: Boite; k: number } {
  const [xs, ys] = [pieds.map((p) => p[0]), pieds.map((p) => p[1])];
  const x = Math.min(...xs) - TW;
  const y = Math.min(...ys) - TH - TETE;
  const emprise = { x, y, largeur: Math.max(...xs) + TW - x, hauteur: Math.max(...ys) + TH - y };
  return { emprise, k: Math.min(pres, Math.max(loin, Math.min(champ.largeur / emprise.largeur, champ.hauteur / emprise.hauteur))) };
}

/** L'opacité d'une case explorée hors de vue. */
export const VOILE_DE_L_EXPLORE = 0.82;
/** De combien de cases derrière sa façade se mesure la pénombre d'une maison : celles d'une même rue ont la même. */
const RECUL_DU_VOILE = 1.5;

/** Le rayon du socle d'une figurine (`figurine`), à l'échelle 1. */
export const RAYON_DU_SOCLE = 24;
/** Les pixels d'un mètre de la ville vue de haut : ce socle y a le rayon d'un corps de Taille Moyenne (`sizes.json::rayonM`). */
export const PIXELS_D_UN_METRE = (RAYON_DU_SOCLE * ECHELLE_DES_FIGURINES) / 0.36;

/** Le pied d'un pion dans sa boîte (`.pion`, `pions.css`, `transform-origin`). */
export const PIED_DU_PION = [50, 130] as const;

/** De combien la jauge d'un pion est au-dessus de sa figurine. */
export const JAUGE_AU_DESSUS = 14;

/** La position d'un pion de `n` cases de côté posé en (x, y) à la couche `z` sur `plateau` : son centre au sol de sa
 *  case, le coin de sa boîte, son rang de profondeur (celui de sa case au plan du sol, `SolDuCombat.pied`) et son échelle, celle
 *  où son socle a le rayon `rayonM` de son corps sur un plan sans cases ; `avance` l'écarte d'autant de cases, à la hauteur de la sienne. */
export function placeDuPion(plateau: SolDuCombat, x: number, y: number, n: number, z: number, rayonM?: number, avance?: readonly [number, number] | null): { px: number; py: number; gauche: number; haut: number; rang: number; echelle: number } {
  const [cx, cy] = plateau.centre(x, y, n, z);
  const [ici, la] = [plateau.pied(x, y, n), plateau.pied(x + (avance?.[0] ?? 0), y + (avance?.[1] ?? 0), n)];
  const [px, py] = [cx + la[0] - ici[0], cy + la[1] - ici[1]];
  return { px, py, gauche: px - PIED_DU_PION[0], haut: py - PIED_DU_PION[1], rang: Math.round(la[1]), echelle: rayonM === undefined ? ECHELLE_DES_FIGURINES * (n > 1 ? 1.5 : 1) : (rayonM * PIXELS_D_UN_METRE) / RAYON_DU_SOCLE };
}

/** Ce qui sépare, en cases et à plat sur l'écran, deux pions que le relief met au même point ; la distance, en pixels, où ils s'y cachent. */
const COTE_A_COTE = 0.44, AU_MEME_POINT = 14;

/** La place (`placeDuPion`) de chacun des `pions` sur `plateau`, par son id ; ceux de cases différentes que le relief met au même point de l'écran s'y tiennent
 *  côte à côte, du fond vers l'avant. */
export function placesDesPions(plateau: SolDuCombat, pions: readonly Pick<CombattantProjete, 'id' | 'pos' | 'empreinte' | 'rayonM' | 'avance'>[]): Map<string, ReturnType<typeof placeDuPion>> {
  const poser = (c: (typeof pions)[number], cote = 0) => { const [x, y, z] = c.pos!; return placeDuPion(plateau, x, y, c.empreinte, z, c.rayonM, cote ? [(c.avance?.[0] ?? 0) + cote, (c.avance?.[1] ?? 0) - cote] : c.avance); };
  const places = pions.map((c) => ({ c, place: poser(c) }));
  return new Map(places.map(({ c, place }) => {
    const ensemble = places.filter((q) => Math.hypot(q.place.px - place.px, q.place.py - place.py) < AU_MEME_POINT && (q.c === c || q.place.rang !== place.rang)).sort((a, b) => a.place.rang - b.place.rang);
    return [c.id, ensemble.length > 1 ? poser(c, (ensemble.findIndex((q) => q.c === c) - (ensemble.length - 1) / 2) * COTE_A_COTE) : place];
  }));
}

/** La levée en pixels de la case (x, y) à la couche `z` du plateau `p` : sa hauteur à l'écran (`Plateau.centre`
 *  au-dessus de `Plateau.pied`). */
export const levee = (p: SolDuCombat, x: number, y: number, z: number): number => p.pied(x, y, 1)[1] - p.centre(x, y, 1, z)[1];

/** Combien de cases, en diagonale, une hauteur du terrain peut écarter un point de l'écran de sa case au plan du sol. */
const CASES_LEVEES = 12;

/** La case du plateau `p` que montre son point (px, py), à la couche `z` : la plus proche de l'écran dont le losange, levé
 *  à sa hauteur, le tient ; sinon celle du plan du sol. */
export function caseSousLePoint(p: SolDuCombat, px: number, py: number, z: number): { x: number; y: number } {
  const dims: Dims = { w: p.terrain.w, h: p.terrain.h };
  const sol = screenToTileF(px, py, dims);
  const [x0, y0] = [Math.round(sol.x), Math.round(sol.y)];
  for (let d = 2 * CASES_LEVEES; d >= -2 * CASES_LEVEES; d--) {
    const [x, y] = [x0 + Math.ceil(d / 2), y0 + Math.floor(d / 2)];
    for (const [cx, cy] of d % 2 ? [[x, y], [y - y0 + x0, x - x0 + y0]] : [[x, y]]) {
      if (cx < 0 || cy < 0 || cx >= dims.w || cy >= dims.h) continue;
      const f = screenToTileF(px, py + levee(p, cx, cy, z), dims);
      if (Math.round(f.x) === cx && Math.round(f.y) === cy) return { x: cx, y: cy };
    }
  }
  return { x: x0, y: y0 };
}

/** Le dessin d'une arête de `a` à `b` selon sa pièce, teint de sa palette. */
function dessinDeLArete(piece: TerrainEnVue['aretes'][number]['piece'], palette: Record<string, string>, a: [number, number], b: [number, number]): string {
  const corps = palette.corps ?? PIERRE_DE_LA_PAROI;
  const bois = palette.accent ?? palette.planche ?? palette.bois ?? '#6a4c2e';
  const H = HAUTEUR_D_ARETE;
  const [g1, g2] = [entre(a, b, 0.2), entre(a, b, 0.8)];
  switch (piece) {
    case 'mur': return pan(a, b, H, corps);
    case 'porte-fermee': return pan(a, b, H, corps) + pan(g1, g2, H * 0.85, bois);
    case 'porte-ouverte': return pan(a, g1, H, corps) + pan(g2, b, H, corps) + `<path d="M${g1[0]},${g1[1] - H}L${g2[0]},${g2[1] - H}" stroke="${corps}" stroke-width="3"/>`;
    case 'breche': return pan(a, b, H * 0.3, palette.gravats ?? corps);
    case 'fenetre': case 'fenetre-close': {
      const [h1, h2] = [entre(a, b, 0.3), entre(a, b, 0.7)];
      const vitre = piece === 'fenetre' ? palette.vitre ?? '#9ab8c8' : bois;
      return pan(a, b, H, corps) + `<path d="M${h1[0]},${h1[1] - H * 0.4}L${h2[0]},${h2[1] - H * 0.4}L${h2[0]},${h2[1] - H * 0.8}L${h1[0]},${h1[1] - H * 0.8}Z" fill="${vitre}" ${TRAIT}/>`;
    }
    case 'echelle': {
      let barreaux = '';
      for (let k = 1; k < 5; k++) barreaux += `M${g1[0]},${g1[1] - (H * k) / 5}L${g2[0]},${g2[1] - (H * k) / 5}`;
      return `<path d="M${pt(g1)}l0,${-H}M${pt(g2)}l0,${-H}${barreaux}" stroke="${bois}" stroke-width="2" fill="none"/>`;
    }
  }
}
const PENTE_DE_L_OMBRE = +((1 - OMBRE_DU_FLANC.ombre) / (1 - OMBRE_DU_FLANC.clair)).toFixed(3);

/** Le dessin `svg` d'une pièce d'arête (repère `arete`, `src/data/schemas/grammaire/svg.ts`) posé sur l'arête de `a` à
 *  `b` : à l'échelle des figurines, au milieu de l'arête, tel quel le long de l'axe x de la grille (vers le bas à droite,
 *  le flanc éclairé), retourné et mis à l'ombre (`OMBRE`) le long de l'axe y, teint de la `palette` de son apparence : un
 *  renvoi au dessin (`renvoiAuDessin`) ; dressé sur `pans` pans, son pied le long de l'arête, quand il emplit seul une
 *  arête plus haute qu'un pan. */
function dessinPoseSurLArete(svg: string, palette: Record<string, string>, a: [number, number], b: [number, number], dessins: Dessins, pans = 1, entamer = (mur: string) => mur): string {
  const k = ECHELLE_DES_FIGURINES;
  const axeX = (b[0] - a[0]) * (b[1] - a[1]) > 0;
  const [mx, my] = entre(a, b, 0.5);
  const dresse = pans === 1 ? '' : ` matrix(1,${-(pans - 1) / 2},0,${pans},0,0)`;
  return `<g transform="translate(${+mx.toFixed(2)},${+my.toFixed(2)}) scale(${axeX ? k : -k},${k})${dresse}"${variables(palette)}${axeX ? '' : ` filter="url(#${OMBRE})"`}>${entamer(renvoiAuDessin(svg, dessins))}</g>`;
}

/** Les flancs du dessus en pente `pente` de la case (x, y), tournés vers le regard (ses côtés `E` et `S`), dressés du
 *  pied `piedM` de chacun (en mètres) jusqu'au bord de son dessus : leur contour `d` à l'écran (`projete`), qui découpe les pans
 *  de son bloc dressés jusqu'à leur `sommet` (`flancs`), le plus haut de ces bords en mètres ; le joint de son dessus
 *  (`solDeLaCase`) les coiffe. */
function flancsDeLaPente(pente: PenteEnVue, x: number, y: number, piedM: (cote: 'E' | 'S') => number, projete: (x: number, y: number, hM: number) => [number, number]): { d: string; sommet: number } {
  const d = (['E', 'S'] as const).map((cote) => {
    const bas = piedM(cote);
    const bord = pente.bords[cote].map(([t, hM]) => pt(projete(...surLeBord(cote, x, y, t), Math.max(bas, hM))));
    return `M${bord.join('L')}L${pt(projete(...surLeBord(cote, x, y, 1), bas))}L${pt(projete(...surLeBord(cote, x, y, 0), bas))}Z`;
  }).join('');
  return { d, sommet: Math.max(...pente.bords.E.map(([, hM]) => hM), ...pente.bords.S.map(([, hM]) => hM)) };
}

/** Le décor a-t-il une pièce de son volume posée à son pied ? Une enseigne, un tableau n'en ont pas. */
const toucheLeSol = ({ faces, piedM }: TerrainEnVue['decors'][number]): boolean =>
  !faces || faces.some(({ sommets }) => sommets.some(([, , hM]) => hM - piedM < DECOLLE_DU_SOL_M));

/** Le décor d'id `id` (`TerrainEnVue.decors`) au dessin `dessin` posé en (cx, cy), l'ancre de sa recette, à son échelle
 *  (`echelleDuDecor`), retourné s'il le demande, sur son ombre portée à la largeur de son repère s'il est `auSol` : un renvoi au dessin
 *  (`renvoiAuDessin`), ses couleurs en retrait (`enRetrait`) s'il n'est pas `vif`. */
const dessinDuDecor = (id: string, { svg, miroir }: { svg: string; miroir: boolean }, vif: boolean, auSol: boolean, cx: number, cy: number, dessins: Dessins) => {
  const largeur = cadreDuDessin(svg)[2];
  const k = +echelleDuDecor(id).toFixed(4);
  return `<g transform="translate(${+cx.toFixed(2)},${+cy.toFixed(2)}) scale(${miroir ? -k : k},${k})">${auSol ? ombrePortee(6, 3, 24 * largeur / 180, 9 * largeur / 180) : ''}${renvoiAuDessin(svg, dessins, vif ? undefined : enRetrait)}</g>`;
};

/** La coque `c` (`TerrainEnVue.coques`) posée à sa hauteur sous le centre de ses ponts ou de son empreinte, à
 *  l'échelle des figurines, retournée si son cap le demande : un renvoi à son dessin (`renvoiAuDessin`), dans le cadre
 *  de son plan (`cadreDeLaCoque`) ou de son empreinte (`cadreDeLEmpreinte`, `src/data/schemas/grammaire/svg.ts`). */
const dessinDeLaCoque = ({ id, centre: [x, y], hM, dessin: { svg, miroir } }: TerrainEnVue['coques'][number], projete: (x: number, y: number, hM: number) => [number, number], dessins: Dessins) => {
  const [cx, cy] = projete(x, y, hM);
  const k = +ECHELLE_DES_FIGURINES.toFixed(4);
  return `<g class="coque" data-cle="${id}" transform="translate(${+cx.toFixed(2)},${+cy.toFixed(2)}) scale(${miroir ? -k : k},${k})">${renvoiAuDessin(svg, dessins)}</g>`;
};

/** Ce que couvre à l'écran le dessin de la coque `coque` (`dessinDeLaCoque`). */
function cadreDeLaCoque({ centre: [x, y], hM, dessin: { svg, miroir } }: TerrainEnVue['coques'][number], projete: (x: number, y: number, hM: number) => [number, number]): Cadre {
  const [cx, cy] = projete(x, y, hM);
  const [vx, vy, largeur, hauteur] = cadreDuDessin(svg).map((v) => v * ECHELLE_DES_FIGURINES);
  return [cx + (miroir ? -vx - largeur : vx), cy + vy, largeur, hauteur];
}

/** `dessin` enveloppé, s'il est d'un navire `navire` (`TerrainEnVue`), dans le groupe qui le désigne (`data-navire`) :
 *  ce que l'écran fait glisser quand le navire se déplace (`poserLePas`). */
const aBord = (navire: string | undefined, dessin: string): string => (navire ? `<g data-navire="${navire}">${dessin}</g>` : dessin);

/** Le rayon du voile de l'ambiance, en part de la somme des côtés de la zone jouable fois la largeur d'une case : le
 *  demi-empan de la zone à l'écran, doublé. */
const RAYON_DE_L_AMBIANCE = 0.5;

/** Un dégradé radial d'arrêts `arrets` posé au plan du sol, de centre (cx, cy) à l'écran et de rayon `rayon` en
 *  largeur : sa définition et le `url(#…)` qui le peint, chaque tracé en recevant la part de son lieu. */
function degradeAuPlan([cx, cy]: [number, number], rayon: number, arrets: [number, string, number][]): [string, string] {
  const [x, y] = [+cx.toFixed(2), +cy.toFixed(2)];
  const corps = arrets.map(([offset, couleur, opacite]) => `<stop offset="${offset}" stop-color="${couleur}" stop-opacity="${+opacite.toFixed(3)}"/>`).join('');
  const [id, degrade] = definition('degrade', 'radialGradient', ` gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${+rayon.toFixed(2)}" gradientTransform="translate(${x},${y}) scale(1,${TH / TW}) translate(${-x},${-y})">${corps}`);
  return [degrade, `url(#${id})`];
}

/** Le voile de l'éclairage ambiant de `terrain` sur toute la boîte `boite` : sa pénombre (`horsCarte.penombre`) d'autant
 *  plus dense que le palier (`TerrainEnVue.palier`) est bas, plus dense encore en s'éloignant du centre (cx, cy) de la
 *  zone jouable, et pleine au-delà de `rayon` (son demi-empan à l'écran), sur le reste de la boîte. Il couvre les cases
 *  sans jamais prendre un geste : le clic du joueur atteint la case ou le décor dessous. */
function voileDeLAmbiance({ palier, horsCarte: { penombre } }: TerrainEnVue, centre: [number, number], rayon: number, boite: Boite): string {
  const [def, url] = degradeAuPlan(centre, rayon, [[0.55, penombre, (1 - palier) * 0.5], [1, penombre, Math.min(0.92, 0.7 + (1 - palier) * 0.25)]]);
  return `${def}<rect class="ambiance" pointer-events="none" x="${boite.x}" y="${boite.y}" width="${boite.largeur}" height="${boite.hauteur}" fill="${url}"/>`;
}

/** L'opacité d'une lueur à son cœur dans l'obscurité, et la part qu'elle en garde en plein jour. */
const COEUR_D_UNE_LUEUR = 0.9;
const PART_DU_JOUR = 0.25;

/** Les lueurs de `terrain` (`TerrainEnVue.lueurs`), chacune autour de son foyer, de sa couleur, pleine à son cœur, faible
 *  à son rayon, éteinte à une fois et demie : `auSol`, celles du sol ; `surLeDessus`, celles du contour `d` d'une case
 *  levée à `hauteurM`, au même point du plan, vide hors de portée de tout foyer, hauteur comprise. Une couche se pose en
 *  écran, sans jamais prendre un geste, d'autant plus faible que l'éclairage ambiant est haut (`TerrainEnVue.palier`) :
 *  les lueurs qui s'y recouvrent n'éclairent jamais plus que le cœur d'une seule. */
function lueursDuPlateau(terrain: TerrainEnVue, point: (x: number, y: number) => [number, number]): { auSol: string; surLeDessus: (x: number, y: number, hauteurM: number, d: string) => string } {
  const opacite = +(COEUR_D_UNE_LUEUR * Math.min(1, 1 + PART_DU_JOUR - terrain.palier)).toFixed(3);
  const couche = (peintes: string[]) => (peintes.length ? `<g class="lueurs" pointer-events="none" opacity="${opacite}" style="mix-blend-mode:screen">${peintes.join('')}</g>` : '');
  const foyers = terrain.lueurs.map(({ x, y, rayonCases, couleur }) => {
    const [cx, cy] = point(x, y);
    const portee = 1.5 * rayonCases;
    const rx = portee * TW / Math.SQRT2;
    const foyerM = Math.max(0, terrain.cases[Math.round(y) * terrain.w + Math.round(x)]?.hauteurM ?? 0);
    const [def, url] = degradeAuPlan([cx, cy], rx, [[0, couleur, 1], [0.3, couleur, 0.54], [0.6, couleur, 0.18], [1, couleur, 0]]);
    return { x, y, portee, foyerM, url, sol: `${def}<ellipse class="lueur" cx="${+cx.toFixed(2)}" cy="${+cy.toFixed(2)}" rx="${+rx.toFixed(2)}" ry="${+(rx * TH / TW).toFixed(2)}" fill="${url}"/>` };
  });
  return {
    auSol: couche(foyers.map((l) => l.sol)),
    surLeDessus: (x, y, hauteurM, d) => couche(foyers
      .filter((l) => Math.hypot(x - l.x, y - l.y, (hauteurM - l.foyerM) / terrain.metresParCase) < l.portee)
      .map(({ url }) => `<path class="lueur" d="${d}" fill="${url}"/>`)),
  };

}

/** La direction de la lumière d'un dessus en pente, en cases et en hauteurs de case : qu'une face tournée vers le sud-
 *  ouest (+y) ou le sud-est (+x) prenne, à la verticale, le ton du flanc éclairé ou à l'ombre (`TONS`), et le dessus
 *  plat sa couleur. */
const LUMIERE_DU_DESSUS = [0.44, 0.72, 1] as const;
/** La part de son surcroît d'éclairement qu'une face d'un dessus en pente tournée vers la lumière prend en éclat : un
 *  blanc pur délave le sol. */
const ECLAT_DU_DESSUS = 0.4;
/** Le pas des ombres d'un dessus en pente : ses faces dont l'éclairement diffère de moins d'un pas se fondent. */
const PAS_DE_L_OMBRE = 0.03;

/** Le contour, à plat à l'écran (`projete`), du dessus en pente `pente` de la case (x, y) : ses bords mis bout à bout. */
const contourDuDessus = (pente: PenteEnVue, x: number, y: number, projete: (x: number, y: number, hM: number) => [number, number]) =>
  `M${(Object.keys(COINS_DES_BORDS) as CoteDuBord[]).flatMap((cote) => pente.bords[cote].map(([t, hM]) => pt(projete(...surLeBord(cote, x, y, t), hM)))).join('L')}Z`;

/** Le point à la part `t` du côté `cote` de la case (x, y), en cases continues (`COINS_DES_BORDS`). */
const surLeBord = (cote: CoteDuBord, x: number, y: number, t: number): [number, number] => {
  const [[ax, ay], [bx, by]] = COINS_DES_BORDS[cote];
  return [x + ax + (bx - ax) * t, y + ay + (by - ay) * t];
};

/** Le relief du dessus en pente `pente`, projeté (`projete`) sur son sol peint de `fond` : en marches, chaque giron et
 *  chaque contremarche de bas en haut, peints de `fond`, une contremarche au ton de son flanc (`TONS`) ; en pente, les
 *  ombres et les éclats de ses faces au pas `PAS_DE_L_OMBRE`, sous la lumière `LUMIERE_DU_DESSUS`, une peinture par
 *  pas. `metresParCase` met les hauteurs à l'échelle des cases. */
function reliefDuDessus(pente: PenteEnVue, fond: string, projete: (x: number, y: number, hM: number) => [number, number], metresParCase: number): string {
  const normale = (f: PenteEnVue['faces'][number]) => {
    const p = f.map(([x, y, hM]) => [x, y, hM / metresParCase]);
    const n = vectoriel(p[1].map((v, k) => v - p[0][k]), p[2].map((v, k) => v - p[0][k]));
    const l = Math.hypot(...n) || 1;
    return n.map((v) => (v * Math.sign(n[2] || 1)) / l);
  };
  const chemin = (f: PenteEnVue['faces'][number]) => `M${f.map(([x, y, hM]) => pt(projete(x, y, hM))).join('L')}Z`;
  if (pente.marches) return pente.faces.map((f) => {
    const [nx, ny, nz] = normale(f);
    const ombre = Math.abs(nz) < 1e-6 ? `<path d="${chemin(f)}" fill="#000" opacity="${OMBRE_DU_FLANC[Math.abs(nx) > Math.abs(ny) ? 'ombre' : 'clair']}"/>` : '';
    return `<path class="marche" d="${chemin(f)}" fill="${fond}" stroke="${fond}" stroke-width=".6" stroke-linejoin="round"/>${ombre}`;
  }).join('');
  const parPas = new Map<number, string>();
  for (const f of pente.faces) {
    const n = normale(f);
    const pas = Math.round((n.reduce((s, v, k) => s + v * LUMIERE_DU_DESSUS[k], 0) - 1) / PAS_DE_L_OMBRE);
    if (pas !== 0) parPas.set(pas, (parPas.get(pas) ?? '') + chemin(f));
  }
  return [...parPas].map(([pas, d]) => `<path class="relief" d="${d}" fill="${pas < 0 ? '#000' : '#fff'}" opacity="${+Math.abs(pas * PAS_DE_L_OMBRE * (pas < 0 ? 1 : ECLAT_DU_DESSUS)).toFixed(3)}"/>`).join('');
}

/** La part dont la case (x, y) est perdue dans la pénombre du hors-carte de `terrain` : nulle dans sa zone jouable,
 *  pleine à `horsCarte.fonduCases` cases de son bord. */
const perdueHorsDeLaZone = ({ zoneJouable: z, horsCarte: { fonduCases } }: TerrainEnVue, x: number, y: number) =>
  adoucie(Math.hypot(Math.max(0, z.x - x - 0.5, x - (z.x + z.w - 1) - 0.5), Math.max(0, z.y - y - 0.5, y - (z.y + z.h - 1) - 0.5)) / fonduCases);

/** Les voiles de ce qui se dresse sur un plateau à la pénombre `penombre` : l'attribut qui assombrit un dessin de la
 *  part `1 - opacite` de cette pénombre, sur sa seule silhouette, sans le rendre translucide (vide à pleine opacité),
 *  un filtre par part servie, et leurs définitions (`defs`, lues le plateau dessiné). */
function voilesDuPlateau(penombre: string): { defs: () => string; voile: (opacite: number) => string } {
  const filtres = new Map<string, string>();
  return {
    defs: () => [...filtres.values()].join(''),
    voile: (opacite) => {
      const part = +(1 - opacite).toFixed(2);
      if (part <= 0) return '';
      const [id, filtre] = definition('voile', 'filter', ` class="voile" color-interpolation-filters="sRGB"><feFlood flood-color="${penombre}" flood-opacity="${part}"/><feComposite in2="SourceAlpha" operator="in" result="voile"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="voile"/></feMerge>`);
      filtres.set(id, filtre);
      return ` filter="url(#${id})"`;
    },
  };
}

/** Le hors-carte de `terrain` (`TerrainEnVue.horsCarte`), sur la
 *  pénombre : s'il a un sol, ses cases autour de la carte, posées au `tapis`, chacune voilée comme la case du bord la plus proche (absente si elle est inconnue, voilée si elle n'est
 *  qu'explorée) et perdue dans la pénombre à mesure que son centre s'éloigne de la zone jouable
 *  (`perdueHorsDeLaZone`). */
function poserLeHorsCarte(terrain: TerrainEnVue, tapisDe: (caseDuBord: number) => Tapis): void {
  const { w, h, cases, horsCarte: { sol, fonduCases } } = terrain;
  if (!sol) return;
  const dims: Dims = { w, h };

  for (let x = -fonduCases; x < w + fonduCases; x++) for (let y = -fonduCases; y < h + fonduCases; y++) {
    const [bx, by] = [Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y))];
    const bord = cases[by * w + bx];
    if ((x === bx && y === by) || !bord || perdueHorsDeLaZone(terrain, x, y) >= 1) continue;
    tapisDe(by * w + bx).poser(x, y, diamondPath(x, y, dims), sol, bord.vue === 1 ? VOILE_DE_L_EXPLORE : 1);
  }

}

/** Le corps du nom d'un but, couché le long de son bord sud, en pixels. */
const CORPS_DU_NOM = 17;

/** Le diamètre du médaillon qui montre au-dessus de sa case l'objet qu'un but donne à prendre ou à fouiller, en pixels du plateau. */
const OBJET_A_PRENDRE = TW * 0.72;
/** Le côté d'un lot au fond de l'eau, posé sur sa case, en pixels du plateau. */
const LOT_AU_FOND = TW * 0.4;

/** De combien la découpe d'un flanc déborde sur le suivant, qu'aucun jour ne les sépare. */
const JOINT_DU_FLANC = 1.03;

/** Le plateau du terrain `terrain`, sur son hors-carte. */
export function dessinerLePlateau(terrain: TerrainEnVue): Plateau {
  const { w, h } = terrain;
  const dims: Dims = { w, h };
  const point = (x: number, y: number): [number, number] => { const c = tileCenter(x, y, dims); return [c.cx, c.cy]; };
  const pixelsParMetre = HAUTEUR_D_ARETE / terrain.metresParCase;
  const projete = (x: number, y: number, hM: number): [number, number] => { const [px, py] = point(x, y); return [px, py - hM * pixelsParMetre]; };
  const [gauche, droite] = [point(-0.5 - MARGE, h - 0.5 + MARGE)[0], point(w - 0.5 + MARGE, -0.5 - MARGE)[0]];
  const faites = terrain.batis.map((b) => projete(b.ancre.x, b.ancre.y, b.solM)[1] + dessinDuBati(b).cadre[1]);
  const [haut, bas] = [Math.min(point(-0.5 - MARGE, -0.5 - MARGE)[1] - 160, ...faites), point(w - 0.5 + MARGE, h - 0.5 + MARGE)[1] + 20];
  const boite = { x: gauche, y: haut, largeur: droite - gauche, hauteur: bas - haut };
  const motifs = tuilesDesMotifs(terrain.motifs, terrain.toits.flatMap(({ tuile }) => (tuile ? [tuile] : [])));
  const murs = new Set(terrain.aretes.map(({ milieu }) => `${2 * milieu.x},${2 * milieu.y}`));
  const mure = (x: number, y: number, dx: number, dy: number) => murs.has(`${2 * x + dx},${2 * y + dy}`);
  const [nord, est, ouest]: [number, number][] = [point(-0.5, -0.5), point(0.5, -0.5), point(-0.5, 0.5)];
  const peinture = (sol: SolDessine): string => {
    const dessus = motifs.dessus(sol.terrain);
    return dessus ? `url(#${dessus(sol.teintes, teinteDuSol(sol), [nord, est, ouest])})` : teinteDuSol(sol);
  };
  const [idDeLUsure, usure] = usureDuSol(point(0, 0));
  const [tapis, tapisHaut] = [0, 1].map(() => tapisDuSol({ penombre: terrain.horsCarte.penombre, point, peinture, mure, usure: `url(#${idDeLUsure})` }));
  const terrasse = terrasseDuPlateau(terrain);
  poserLeHorsCarte(terrain, (i) => (terrasse.cases.has(i) ? tapisHaut : tapis));
  let s = '';
  const rompus = mursRompus(terrain);
  const appareils = appareilsDuPlateau(terrain.appareils, point(0, 0), pixelsParMetre, terrain.metresParCase);
  const voiles = voilesDuPlateau(terrain.horsCarte.penombre);
  const voileDuDresse = (x: number, y: number, vue: 1 | 2) => voiles.voile((vue === 1 ? VOILE_DE_L_EXPLORE : 1) * (1 - perdueHorsDeLaZone(terrain, x, y)));
  /** La pénombre qui prend le dessus d'une case levée hors de la zone jouable, d'un bord à l'autre de la case (x, y). */
  const fonduDuDessus = (x: number, y: number, contour: string): string => {
    const [dx, dy] = [Math.max(0, x - zone.x - zone.w + 1) - Math.max(0, zone.x - x), Math.max(0, y - zone.y - zone.h + 1) - Math.max(0, zone.y - y)];
    const ecart = Math.hypot(dx, dy);
    if (!ecart) return '';
    const [ux, uy] = [dx / ecart / 2, dy / ecart / 2], [o, i, j] = [point(0, 0), point(1, 0), point(0, 1)];
    const arrets = [-1, 0, 1].map((k) => `<stop offset="${(k + 1) / 2}" stop-color="${terrain.horsCarte.penombre}" stop-opacity="${+perdueHorsDeLaZone(terrain, x + k * ux, y + k * uy).toFixed(3)}"/>`).join('');
    const [id, degrade] = definition('fondu', 'linearGradient', ` gradientUnits="userSpaceOnUse" x1="${+(x - ux).toFixed(3)}" y1="${+(y - uy).toFixed(3)}" x2="${+(x + ux).toFixed(3)}" y2="${+(y + uy).toFixed(3)}" gradientTransform="matrix(${i[0] - o[0]},${i[1] - o[1]},${j[0] - o[0]},${j[1] - o[1]},${pt(o)})">${arrets}`);
    return `${degrade}<path class="fondu" d="${contour}" fill="url(#${id})" pointer-events="none"/>`;
  };
  const poseeA = (leve: number, x: number, y: number) => `${leve > 0 ? ` transform="translate(0,${-leve})"` : ''}${voileDuDresse(x, y, 2)}`;
  const lueurs = lueursDuPlateau(terrain, point);
  const blocs: Debout[] = [];
  const dresses: Dresse[] = [];

  const zone = terrain.zoneJouable;
  const ombres = ombresDuPlateau(massesDuPlateau(terrain), terrain.metresParCase, terrain.palier);
  /** La lumière que prend de sa hauteur sur la terrasse une case levée à `hM`, de contour `contour`. */
  const jour = (hM: number, contour: string): string => `<path class="jour" d="${contour}" fill="#ffe8bf" opacity="${+Math.min(LUMIERE_MAXIMALE, Math.max(0, hM - terrasse.hauteurM) * LUMIERE_PAR_METRE).toFixed(3)}" pointer-events="none"/>`;
  /** Le sol de même hauteur que `c` au-delà du pas (dx, dy) de (x, y), qu'aucun mur n'en sépare. */
  const voisinDeplain = (c: CaseEnVue, x: number, y: number, dx: number, dy: number): CaseEnVue | null => {
    if (mure(x, y, dx, dy) || x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) return null;
    let v = terrain.cases[(y + dy) * w + x + dx];
    while (v && v.hauteurM > c.hauteurM) v = v.sous;
    return v && v.hauteurM === c.hauteurM && !v.pente ? v : null;
  };
  /** Un plancher se tient-il en (x, y) à la hauteur `hM` ? */
  const plancherA = (x: number, y: number, hM: number): boolean => {
    let v = x < 0 || y < 0 || x >= w || y >= h ? null : terrain.cases[y * w + x];
    while (v && v.hauteurM > hM) v = v.sous;
    return v?.hauteurM === hM;
  };
  /** Les lèvres claires du dessus de (x, y), le long des côtés d'où l'on tombe, arrêtées au bout de ses lames `rompu`es. */
  const levres = (c: CaseEnVue, x: number, y: number): string => {
    const d = COTES_DE_CASE.filter((cote) => {
      const [vx, vy] = [x + cote[0], y + cote[1]];
      let v = vx < 0 || vy < 0 || vx >= w || vy >= h ? null : terrain.cases[vy * w + vx];
      while (v && v.hauteurM > c.hauteurM + DOMINATION_M) v = v.sous;
      return v && c.hauteurM - v.hauteurM > DOMINATION_M && !rompu(c, x, y, cote);
    }).map((cote) => {
      const [, , [ax, ay], [bx, by]] = cote;
      const k = COTES_DE_CASE.indexOf(cote);
      const [debut, fin] = [(k + 3) % 4, (k + 1) % 4].map((voisin) => (rompu(c, x, y, COTES_DE_CASE[voisin]) ? RETRAIT_DU_BOUT[1] : 0));
      const au = (t: number) => pt(point(x + ax + (bx - ax) * t, y + ay + (by - ay) * t));
      return `M${au(debut)}L${au(1 - fin)}`;
    }).join('');
    return d && `<path class="levre" d="${d}" fill="none" stroke="#ffe9c0" stroke-width="1.8" stroke-opacity="${+Math.min(0.9, 0.2 + c.hauteurM * 0.08).toFixed(2)}" stroke-linecap="round" pointer-events="none"/>`;
  };
  /** Le plancher en surplomb `c` de (x, y) est-il rompu de son côté `cote` (`COTES_DE_CASE`), au bord d'un vide d'une case qu'un autre plancher borde à la même hauteur ? */
  const rompu = (c: CaseEnVue, x: number, y: number, [dx, dy]: CoteDeCase): boolean =>
    c.sous !== null && c.piedM > c.sous.hauteurM && !plancherA(x + dx, y + dy, c.hauteurM) && plancherA(x + 2 * dx, y + 2 * dy, c.hauteurM);
  /** Le dessus du plancher `c` de (x, y) aux lames rompues en retrait de ses côtés `rompu`, et ces bouts de lames ; `null` s'il est entier. */
  const boutsRompus = (c: CaseEnVue, x: number, y: number): { contour: [number, number][]; bouts: [number, number][][] } | null => {
    const casses = COTES_DE_CASE.map((cote) => rompu(c, x, y, cote));
    if (!casses.includes(true)) return null;
    const bouts: [number, number][][] = [];
    const contour = COTES_DE_CASE.flatMap(([dx, dy, [ax, ay], [bx, by]], k): [number, number][] => {
      if (!casses[k]) return casses[(k + 3) % 4] ? [] : [point(x + ax, y + ay)];
      const r = hasard(hash32('bout', x, y, dx, dy));
      return Array.from({ length: LAMES_DU_BOUT }, (_, i): [number, number][] => {
        const retrait = RETRAIT_DU_BOUT[0] + r() * (RETRAIT_DU_BOUT[1] - RETRAIT_DU_BOUT[0]);
        const biais = (r() - 0.5) * 0.12;
        const au = (t: number, recul: number): [number, number] => point(x + ax + (bx - ax) * t - dx * recul, y + ay + (by - ay) * t - dy * recul);
        const bout = [au(i / LAMES_DU_BOUT, retrait - biais), au((i + 1) / LAMES_DU_BOUT, retrait + biais)];
        if (dx + dy > 0) bouts.push(bout);
        return bout;
      }).flat();
    });
    return { contour, bouts };
  };
  let noms = '';
  const hachures = new Map<string, string>();
  /** Par case d'un but ou d'une nappe, ses marques au sol : leur teinte, et leur bord en retrait de la case. */
  const marques = new Map<string, string>();
  const marquer = (cle: string, marque: string) => { marques.set(cle, (marques.get(cle) ?? '') + marque); };
  for (const { cases, couleur } of terrain.nappes) {
    const du = new Set(cases.map(([x, y]) => `${x},${y}`));
    for (const [x, y, z] of cases) {
      const cle = cleDeLaCase(x, y, z), bord = bordDeLaCase(du, x, y, point);
      marquer(cle, `<g class="nappe-de-cases${couleur ? '' : ' menace'}" data-cle="${cle}"${couleur ? ` style="color:${couleur}"` : ''} pointer-events="none"><path d="${diamondPath(x, y, dims)}"/>${bord && `<path class="bord" d="${bord}"/>`}</g>`);
    }
  }
  const auxFonds: Debout[] = [];
  let aPrendre = '';
  for (const { cases, camp, banniere, nom, objets } of terrain.buts) {
    const du = new Set(cases.map(([x, y]) => `${x},${y}`));
    const teinte = `var(--but-${camp ?? 'aucun'})`, sien = banniere ? ` du-${banniere.camp}` : '';
    const [hachure, motif] = definition('hachure', 'pattern', ` patternUnits="userSpaceOnUse" width="16" height="16" patternTransform="skewY(-26.57)"><rect${sien && ` class="${sien.trim()}"`} width="16" height="6" fill="${teinte}"/>`);
    hachures.set(hachure, motif);
    for (const [x, y, z] of cases) {
      const bord = bordDeLaCase(du, x, y, point);
      const losange = diamondPath(x, y, dims);
      const cle = cleDeLaCase(x, y, z);
      marquer(cle, `<g class="but${sien}" data-camp="${camp ?? ''}" data-cle="${cle}" pointer-events="none"><path d="${losange}" fill="${teinte}" fill-opacity=".16"/><path d="${losange}" fill="url(#${hachure})" fill-opacity=".3"/>${bord && `<path d="${bord}" fill="none" stroke="#120d08" stroke-width="7" stroke-opacity=".7"/><path d="${bord}" fill="none" stroke="${teinte}" stroke-width="4" stroke-linecap="square"/>`}</g>`);
    }
    for (const { icone, pos: [ox, oy, oz], auFond } of cases.length ? objets : []) {
      const objet = garanti(objetPeint(icone), icone, 'objet peint du but');
      const [cx, cy] = projete(ox, oy, Math.max(0, terrain.hauteursParCouche[oz][Math.round(oy) * w + Math.round(ox)]));
      if (auFond) {
        const cote = LOT_AU_FOND, [gauche, haut] = [cx - cote / 2, cy - cote * 0.8];
        auxFonds.push({
          profondeur: depth(ox, oy, dims) + RANG_DU_PORTE, cadre: [gauche, haut, cote, cote],
          dessin: `<g class="objet-du-but" pointer-events="none"><ellipse cx="${cx}" cy="${cy}" rx="${cote * 0.42}" ry="${cote * 0.16}" fill="#120d08" opacity=".5"/>${objet.replace('<svg ', `<svg x="${gauche}" y="${haut}" width="${cote}" height="${cote}" `)}</g>`,
        });
        continue;
      }
      const r = OBJET_A_PRENDRE / 2, haut = cy - TH * 0.3 - r * 2.7;
      aPrendre += `<g class="objet-du-but" pointer-events="none"><ellipse cx="${cx}" cy="${cy}" rx="${r * 0.5}" ry="${r * 0.2}" fill="#120d08" opacity=".5"/><path d="M${cx},${cy} L${cx - r * 0.42},${haut + r * 1.86} H${cx + r * 0.42} Z" fill="#e8b93a"/><circle cx="${cx}" cy="${haut + r}" r="${r - 2}" fill="#2a1d33" stroke="#e8b93a" stroke-width="4"/>${objet.replace('<svg ', `<svg x="${cx - r * 0.68}" y="${haut + r * 0.32}" width="${r * 1.36}" height="${r * 1.36}" `)}</g>`;
    }
    if (nom !== null && !objets.length && cases.length) {
      const rive = Math.max(...cases.map(([, y]) => y));
      const bout = cases.filter(([, y]) => y === rive);
      const [bx, , bz] = bout[0];
      const [mx, my] = projete((Math.min(...bout.map(([x]) => x)) + Math.max(...bout.map(([x]) => x))) / 2, rive + 0.5, Math.max(0, terrain.hauteursParCouche[bz][rive * w + bx]));
      noms += `<text class="nom-du-but${sien}" transform="matrix(1,${TH / TW},0,1,${mx},${my})" y="${CORPS_DU_NOM}" text-anchor="middle" font-size="${CORPS_DU_NOM}" fill="${teinte}" stroke="#120d08" stroke-width="5" paint-order="stroke" pointer-events="none">${esc(nom)}</text>`;
    }
  }
  const prendre = (cle: string): string => { const siennes = marques.get(cle) ?? ''; marques.delete(cle); return siennes; };
  /** D'où se voit (m) le flanc d'un bloc en (x, y), dressé de `piedM`, vers sa voisine de (dx, dy) : de la terrasse, si elle s'y tient. */
  const basDuFlanc = (x: number, y: number, dx: number, dy: number, piedM: number) => (x + dx < w && terrasse.aNiveau.has((y + dy) * w + x + dx) ? Math.max(piedM, terrasse.hauteurM) : piedM);
  /** La découpe de ce que la terrasse laisse voir des flancs d'un bloc en (x, y), de `piedM` à `sommetM` : `null` si elle les cache tous deux, vide si aucun. */
  const horsDeLaTerrasse = (x: number, y: number, piedM: number, sommetM: number): [id: string | null, element: string] => {
    const cotes = COTES_DE_CASE.slice(1, 3).map(([dx, dy, a, b]) => ({ a, b, bas: basDuFlanc(x, y, dx, dy, piedM) }));
    if (cotes.every(({ bas }) => bas === piedM)) return ['', ''];
    const vus = cotes.filter(({ bas }) => bas < sommetM);
    if (!vus.length) return [null, ''];
    const au = ([dx, dy]: readonly [number, number], hM: number) => pt(projete(x + dx * JOINT_DU_FLANC, y + dy * JOINT_DU_FLANC, hM));
    return definition('flanc', 'clipPath', `><path d="${vus.map(({ a, b, bas }) => `M${au(a, bas)}L${au(a, sommetM)}L${au(b, sommetM)}L${au(b, bas)}Z`).join('')}"/>`);
  };
  const dessinerLaCase = (c: CaseEnVue, x: number, y: number): void => {
    if (c.sous) dessinerLaCase(c.sous, x, y);
    const genre = x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h ? 'case' : 'hors-zone';
    const cle = cleDeLaCase(x, y, c.z);
    const attributs = ` class="${genre}" data-cle="${cle}"`;
    const [cx, cy] = point(x, y);
    const losange = diamondPath(x, y, dims);
    if (c.hauteurM <= 0 && !c.pente) {
      const opacite = c.vue === 1 ? VOILE_DE_L_EXPLORE : 1;
      if (!c.navire) tapis.poser(x, y, losange, c, opacite);
      s += c.navire ? aBord(c.navire, `<path${attributs} d="${losange}" fill="${peinture(c)}"${opacite < 1 ? ` opacity="${+opacite.toFixed(3)}"` : ''}/>`) : `<path${attributs} d="${losange}" fill="transparent"/>${rompus.surLaCase(c, x, y, point)}`;
      return;
    }
    if (!c.sous && terrasse.cases.has(y * w + x)) {
      tapisHaut.poser(x, y, losange, c, c.vue === 1 ? VOILE_DE_L_EXPLORE : 1);
      s += `<g transform="translate(0,${-c.hauteurM * pixelsParMetre})"><path${attributs} d="${losange}" fill="transparent"/>${rompus.surLaCase(c, x, y, point)}${prendre(cle)}</g>`;
      return;
    }
    if (!c.pente && c.hauteurM === terrasse.hauteurM) tapisHaut.border(x, y, c);
    const voile = voileDuDresse(x, y, c.vue);
    const dallage = c.dalle === false ? null : appareils.motif(c.appareil, 'dessus');
    const [haut, pied] = [c.hauteurM * pixelsParMetre, Math.max(0, c.piedM) * pixelsParMetre];
    const leve = (px: number, py: number, hM: number): [number, number] => projete(px, py, hM - c.hauteurM);
    const casse = boutsRompus(c, x, y);
    const dessus = c.pente ? contourDuDessus(c.pente, x, y, leve) : casse ? `M${casse.contour.map(pt).join('L')}Z` : losange;
    const fond = dallage ? `url(#${dallage})` : peinture(c);
    const bords = dallage || c.pente || casse ? [] : morsuresDeLaCase(x, y, c, (dx, dy) => voisinDeplain(c, x, y, dx, dy));
    const sol = `<path${attributs} d="${dessus}" fill="${fond}" stroke="${fond}" stroke-width=".8" stroke-linejoin="round"/>`
      + bords.map((b) => { const d = tracesDesLangues(b.langues, point); return `${lisereDesLangues(d, b.sol, peinture(b.sol))}<path class="langue" d="${d}" fill="${peinture(b.sol)}"/>`; }).join('');
    const ombre = c.sous && c.piedM > c.sous.hauteurM ? `<path class="ombre-du-surplomb" d="${losange}" transform="translate(0,${-Math.max(0, c.sous.hauteurM) * pixelsParMetre})" fill="#000" opacity=".2" pointer-events="none"/>` : '';
    const flancsEnPente = c.pente && flancsDeLaPente(c.pente, x, y, (cote) => basDuFlanc(x, y, cote === 'E' ? 1 : 0, cote === 'S' ? 1 : 0, Math.max(0, c.piedM)), projete);
    const sommet = flancsEnPente ? flancsEnPente.sommet * pixelsParMetre : haut;
    const auCoin = (v: CaseEnVue | null | undefined, cote: 'N' | 'O', bout: 'debut' | 'fin') => {
      const bord = v?.pente?.bords[cote];
      return v ? (bord ? bord[bout === 'debut' ? 0 : bord.length - 1][1] : v.hauteurM) * pixelsParMetre - pied : 0;
    };
    const angle = Math.max(auCoin(y + 1 < h ? terrain.cases[(y + 1) * w + x] : null, 'N', 'fin'), auCoin(x + 1 < w ? terrain.cases[y * w + x + 1] : null, 'O', 'debut'));
    const [idDeDecoupe, decoupe] = flancsEnPente ? definition('pente', 'clipPath', `><path d="${flancsEnPente.d}"/>`) : ['', ''];
    const [idDuFlanc, flanc] = horsDeLaTerrasse(x, y, Math.max(0, c.piedM), sommet / pixelsParMetre);
    const pans = idDuFlanc !== null && sommet > pied ? flancs(point, x, y, pied, sommet - pied, angle, c.teintes, c.bati, motifs.flanc(c.terrain), (axe) => appareils.motif(c.appareil, axe)) : '';
    const dalle = haut - pied;
    const [idDuBout, bout] = casse ? definition('bout', 'clipPath', `><g transform="translate(0,${-haut})"><path d="${dessus}"/>${casse.contour.map((p, i, tous) => [p, tous[(i + 1) % tous.length]]).map(([p, q]) => `<path d="M${pt(p)}L${pt(q)}l0,${dalle}L${p[0]},${p[1] + dalle}Z"/>`).join('')}</g>`) : ['', ''];
    const tranches = casse ? `<g transform="translate(0,${-haut})">${casse.bouts.map(([p, q]) => `<path class="bout-rompu" d="M${pt(p)}L${pt(q)}l0,${dalle}L${p[0]},${p[1] + dalle}Z" fill="${melange(c.teintes[1], '#000000', 0.35)}" ${TRAIT}/>`).join('')}</g>` : '';
    const dresse = !pans ? '' : casse
      ? `<g class="bloc" data-cle="${cle}"${voile}>${bout}<g clip-path="url(#${idDuBout})">${pans}</g>${tranches}</g>` : flancsEnPente
      ? `<g class="bloc" data-cle="${cle}"${voile}>${decoupe}<g clip-path="url(#${idDeDecoupe})">${pans}</g></g>`
      : `<g class="bloc" data-cle="${cle}"${voile}>${flanc}${idDuFlanc ? `<g clip-path="url(#${idDuFlanc})">${pans}</g>` : pans}</g>`;
    const relief = c.pente ? reliefDuDessus(c.pente, fond, leve, terrain.metresParCase) : '';
    dresses.push({ emprise: [x - 0.5, y - 0.5, x + 0.5, y + 0.5], sommetM: c.hauteurM, profondeur: depth(x, y, dims) });
    blocs.push({ profondeur: depth(x, y, dims), sommetM: c.hauteurM, cadre: [cx - TW / 2, cy - TH / 2 - Math.max(haut, sommet), TW, TH + Math.max(haut, sommet) - pied], dessin: aBord(c.navire, `${ombre}${dresse}<g class="levee" transform="translate(0,${-haut})"${voiles.voile(c.vue === 1 ? VOILE_DE_L_EXPLORE : 1)}>${sol}${relief}${jour(c.hauteurM, dessus)}${c.pente ? '' : ombres.surLaCase(x, y, c.hauteurM, point)}${c.pente ? '' : rompus.surLaCase(c, x, y, point) + levres(c, x, y)}${fonduDuDessus(x, y, dessus)}${lueurs.surLeDessus(x, y, c.hauteurM, dessus)}${prendre(cle)}</g>`) });
  };
  terrain.cases.forEach((c, i) => { if (c) dessinerLaCase(c, i % w, Math.floor(i / w)); });
  const inconnues = terrain.cases.flatMap((c, i) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    return c || x < zone.x || x >= zone.x + zone.w || y < zone.y || y >= zone.y + zone.h ? [] : [diamondPath(x, y, dims)];
  }).join('');
  if (inconnues) s += `<path class="brume" d="${inconnues}" fill="${terrain.horsCarte.penombre}" stroke="${terrain.horsCarte.penombre}" stroke-width="${LISIERE_DE_LA_BRUME}" stroke-linejoin="round" style="filter:blur(${LISIERE_DE_LA_BRUME / 2}px)" pointer-events="none"/>`;
  const cadreDuDecor = ({ id, pos, piedM, dessin, faces }: TerrainEnVue['decors'][number]): Cadre => {
    if (!dessin) return faces ? cadreDesPoints(faces.flatMap(({ sommets }) => sommets.map((p) => projete(...p)))) : cadreDesPoints(COTES_DE_CASE.map(([, , [x, y]]) => projete(pos[0] + x, pos[1] + y, Math.max(0, piedM))), HAUTEUR_D_ARETE);
    const [x, y, largeur, hauteur] = cadreDuDessin(dessin.svg);
    const [cx, cy] = projete(...dessin.ancre, Math.max(0, piedM));
    const k = echelleDuDecor(id);
    return [cx + (dessin.miroir ? -x - largeur : x) * k, cy + y * k, largeur * k, hauteur * k];
  };
  const [x0, y0, x1, y1] = [zone.x - 0.5, zone.y - 0.5, zone.x + zone.w - 0.5, zone.y + zone.h - 0.5];
  const dessins: Dessins = new Map();
  s += [...marques.values()].join('')
    + `<path class="lisere" d="M${[point(x0, y0), point(x1, y0), point(x1, y1), point(x0, y1)].map(pt).join('L')}Z" fill="none" stroke="#efe2bd" stroke-opacity=".1" stroke-width="2"/>`
    + lueurs.auSol;
  const pans = new Map<string, string>();
  const cretes = terrain.cretes.map((crete) => ({ crete, vues: facesVuesDeLaCrete(crete, projete, terrain.metresParCase) }));
  const cotesDesCretes = new Map<string, number>();
  for (const { vues } of cretes) for (const cote of vues.flatMap(cotesDeLaFace)) cotesDesCretes.set(cote, (cotesDesCretes.get(cote) ?? 0) + 1);
  const navires = new Set(terrain.cases.flatMap((c) => (c?.navire ? [c.navire] : [])));
  const debout: Debout[] = [
    ...terrain.coques.map((c): Debout => ({ profondeur: depth(...c.fond, dims) - 1, cadre: cadreDeLaCoque(c, projete), dessin: aBord(navires.has(c.id) ? c.id : undefined, dessinDeLaCoque(c, projete, dessins)) })),
    ...blocs,
    ...cretes.map(({ crete, vues }): Debout => {
      const [x, y, z] = crete.case;
      const cle = cleDeLaCase(x, y, z);
      return { profondeur: depth(x + (crete.cote === 'E' ? 0.25 : 0), y + (crete.cote === 'S' ? 0.25 : 0), dims), cadre: cadreDesPoints(vues.flatMap(({ ecran }) => ecran)), dessin: `<g class="crete" data-cle="${cle}" data-cote="${crete.cote}"${voileDuDresse(x, y, terrain.cases[y * w + x]!.vue)}>${dessinDeLaCrete(crete.appareil, vues, appareils.motif, (cote) => cotesDesCretes.get(cote)! > 1)}</g>` };
    }),
    ...terrain.montants.map(({ case: [x, y, z], face: { sommets: [tete, pied], couleur } }): Debout => {
      const porteur = terrain.cases[y * w + x]!;
      const [rx, ry] = COTES_DE_CASE.reduce(([sx, sy], cote) => (rompu(porteur, x, y, cote) && (tete[0] - x) * cote[0] + (tete[1] - y) * cote[1] > 0 ? [sx - cote[0] * RETRAIT_DU_MONTANT, sy - cote[1] * RETRAIT_DU_MONTANT] : [sx, sy]), [0, 0]);
      const [a, b] = [tete, pied].map(([px, py, hM]) => projete(px + rx, py + ry, hM));
      return { mince: true, profondeur: depth(tete[0] + rx, tete[1] + ry, dims) - RANG_DU_PORTE, cadre: [a[0] - DEMI_MONTANT, a[1], 2 * DEMI_MONTANT, b[1] + DEMI_MONTANT / 2 - a[1]], dessin: `<g class="montant" data-cle="${cleDeLaCase(x, y, z)}"${voileDuDresse(x, y, 2)}>${dessinDuMontant(a, b, couleur)}</g>` };
    }),
    ...terrain.aretes.map((a): Debout => {
      const [d, f] = [point(a.milieu.x - a.sens.x / 2, a.milieu.y - a.sens.y / 2), point(a.milieu.x + a.sens.x / 2, a.milieu.y + a.sens.y / 2)];
      const parPan = (pan: (di: [number, number], fi: [number, number], i: number) => string) => Array.from({ length: a.etages }, (_, i) =>
        pan([d[0], d[1] - i * HAUTEUR_D_ARETE], [f[0], f[1] - i * HAUTEUR_D_ARETE], i)).join('');
      const { dessin } = a, palette = rompus.palette(a);
      const mur = dessin?.mur ?? null;
      const pans = a.escaladee && a.piece !== 'echelle' ? paroiEscaladee(d, f, a.etages * HAUTEUR_D_ARETE, a.palette.corps ?? PIERRE_DE_LA_PAROI, hash32('paroi', a.cle)) : !dessin ? parPan((di, fi) => dessinDeLArete(a.piece, palette, di, fi))
        : rompus.entame(a) ? dessinPoseSurLArete(a.piece === 'breche' ? mur! : dessin.piece, palette, d, f, dessins, 1, (entier) => rompus.dresser(a, entier))
        : mur === null ? dessinPoseSurLArete(dessin.piece, palette, d, f, dessins, a.etages)
        : rompus.tranche(a, d, f, a.etages * HAUTEUR_D_ARETE) + parPan((di, fi, i) => dessinPoseSurLArete(i === 0 ? dessin.piece : mur, palette, di, fi, dessins));
      const profondeur = depth(a.milieu.x, a.milieu.y, dims);
      const [ex, ey] = [Math.abs(a.sens.x) / 2 || 1e-3, Math.abs(a.sens.y) / 2 || 1e-3];
      const sommetM = Math.max(0, a.pied) + a.etages * terrain.metresParCase;
      dresses.push({ emprise: [a.milieu.x - ex, a.milieu.y - ey, a.milieu.x + ex, a.milieu.y + ey], sommetM, profondeur });
      const pied = Math.max(0, a.pied) * pixelsParMetre;
      return { profondeur, sommetM, cadre: cadreDesPoints([d, f].map(([x, y]) => [x, y - pied] as const), a.etages * HAUTEUR_D_ARETE), dessin: aBord(a.navire, `<g class="arete" data-cle="${a.cle}" data-piece="${a.piece}"${poseeA(pied, a.milieu.x, a.milieu.y)}>${pans}</g>`) };
    }),
    ...terrain.decors.flatMap((e): Debout[] => {
      const [ax, ay] = e.dessin?.ancre ?? e.pos;
      const dessin = e.dessin ? dessinDuDecor(e.id, e.dessin, !!e.vif, toucheLeSol(e), ...point(ax, ay), dessins) : e.faces ? volumeDesFaces(e.faces, projete, terrain.metresParCase) : volume(...point(ax, ay));
      const [x, y] = e.pos;
      const profondeur = (e.piedM > 0 ? depth(2 * ax - x, 2 * ay - y, dims) : depth(ax, ay, dims)) + (e.surplombe ? -RANG_DU_PORTE : RANG_DU_PORTE);
      if (e.faces?.length && terrain.toits.length) dresses.push({ ...encombrement(e.faces), profondeur });
      const pose = `class="decor" data-cle="${e.id}"${poseeA(!e.dessin && e.faces ? 0 : Math.max(0, e.piedM) * pixelsParMetre, x, y)}`;
      const cadre = cadreDuDecor(e);
      const [largeur, rangees] = [2 * Math.abs(ax - x) + 1, 2 * Math.abs(ay - y) + 1];
      if (!e.dessin || (largeur === 1) === (rangees === 1)) return [{ profondeur, cadre, dessin: aBord(e.navire, `<g ${pose}>${dessin}</g>`) }];
      const [px, dx, dy] = [point(ax, ay)[0], largeur > 1 ? 1 : 0, rangees > 1 ? 1 : 0];
      const travees = Math.max(largeur, rangees);
      const dessus = e.piedM > 0 ? depth(Math.max(x, 2 * ax - x), Math.max(y, 2 * ay - y), dims) : -Infinity;
      return Array.from({ length: travees }, (_, i): Debout => {
        const [tx, ty] = [Math.min(x, 2 * ax - x) + dx * i, Math.min(y, 2 * ay - y) + dy * i];
        const rang = dx ? i : travees - 1 - i;
        const [g, d] = [rang === 0 ? cadre[0] - TW : px + (rang - travees / 2) * TW / 2, rang === travees - 1 ? cadre[0] + cadre[2] + TW : px + (rang + 1 - travees / 2) * TW / 2];
        const [idDeLaTravee, travee] = definition('travee', 'clipPath', `><rect x="${+g.toFixed(2)}" y="${boite.y}" width="${+(d - g + 1).toFixed(2)}" height="${2 * boite.hauteur}"/>`);
        return { profondeur: Math.max(depth(tx, ty, dims), dessus) + RANG_DU_PORTE, cadre: [Math.max(g, cadre[0]), cadre[1], Math.min(d, cadre[0] + cadre[2]) - Math.max(g, cadre[0]), cadre[3]], dessin: aBord(e.navire, `<g ${pose}>${travee}<g clip-path="url(#${idDeLaTravee})">${dessin}</g></g>`) };
      });
    }),
    ...auxFonds,
    ...terrain.batis.flatMap((b): Debout[] => {
      const { defs, trace, cadre: [bx, by, largeur, hauteur] } = dessinDuBati(b);
      const [[ox], [ax, ay], id, tour] = [point(0, 0), projete(b.ancre.x, b.ancre.y, b.solM), idDuBati(b), boiteDe(b.contour)];
      pans.set(id, `${defs}<g id="${id}">${trace}</g>`);
      const auVoile = (a0: number, a1: number, z0: number, z1: number) => { const m = (a0 + a1) / 2; return a1 < z0 ? Math.max(m, a1 - RECUL_DU_VOILE) : a0 > z1 ? Math.min(m, a0 + RECUL_DU_VOILE) : m; };
      const voile = voileDuDresse(auVoile(tour.x0, tour.x1, zone.x, zone.x + zone.w), auVoile(tour.y0, tour.y1, zone.y, zone.y + zone.h), b.vue);
      return traveesDuBati(b.contour, 2).map(({ de, a, milieu: m }, i, toutes): Debout => {
        const [g, d] = [i === 0 ? ax + bx - 1 : ox + de * TW / 2, i === toutes.length - 1 ? ax + bx + largeur + 1 : ox + a * TW / 2];
        const [coupe, travee] = definition('travee', 'clipPath', `><rect x="${+g.toFixed(2)}" y="${+(ay + by - 1).toFixed(2)}" width="${+(d - g + 0.3).toFixed(2)}" height="${+(hauteur + 2).toFixed(2)}"/>`);
        return { profondeur: depth(m / 2, m / 2, dims), cadre: [g, ay + by, d - g, hauteur], dessin: `<g class="bati" data-cle="${esc(b.id)}"${voile}>${travee}<g clip-path="url(#${coupe})"><use href="#${id}" x="${+ax.toFixed(2)}" y="${+ay.toFixed(2)}"/></g></g>` };
      });
    }),
    ...toitsDuPlateau(terrain.toits, dresses, projete, terrain.metresParCase, (x, y) => depth(x, y, dims), motifs.couverture, voileDuDresse, pans, dessins),
  ];
  /** Un sol sous ses ombres, à `hM`, perdu dans la pénombre autour de la zone. */
  const etendue = (sol: Tapis, hM: number) => `${sol.dessin()}${ombres.auSol(hM, point)}${penombreDuPourtour(zone, terrain.horsCarte.fonduCases, (d) => adoucie(d / terrain.horsCarte.fonduCases), terrain.horsCarte.penombre, `M${boite.x},${boite.y}h${boite.largeur}v${boite.hauteur}h${-boite.largeur}Z`, point)}`;
  const levee = () => {
    const [id, decoupe] = definition('terrasse', 'clipPath', `><path d="${tapisHaut.contour()}"/>`);
    return `<g class="terrasse" transform="translate(0,${-terrasse.hauteurM * pixelsParMetre})">${decoupe}<g clip-path="url(#${id})">${etendue(tapisHaut, terrasse.hauteurM)}</g></g>`;
  };
  s = `<rect class="penombre" x="${boite.x}" y="${boite.y}" width="${boite.largeur}" height="${boite.hauteur}" fill="${terrain.horsCarte.penombre}"/>${etendue(tapis, 0)}${terrasse.cases.size ? levee() : ''}${s}`;
  for (const { dessin } of debout.sort((a, b) => a.profondeur - b.profondeur)) s += `<g id="${idDuDresse(dessin)}">${dessin}</g>`;
  s += aPrendre;
  s += noms;
  s += voileDeLAmbiance(terrain, point(zone.x + (zone.w - 1) / 2, zone.y + (zone.h - 1) / 2), (zone.w + zone.h) * TW * RAYON_DE_L_AMBIANCE, boite);
  const cadre = [point(x0, y0), point(x1, y0), point(x1, y1), point(x0, y1)];
  const dessus = Math.min(cadre[0][1] - TETE, ...faites, ...terrain.decors.flatMap((e) => {
    if (!e.dessin) return [];
    const [ax, ay] = e.dessin.ancre;
    return ax >= x0 - 1 && ax <= x1 + 1 && ay >= y0 - 1 && ay <= y1 + 1 ? [point(ax, ay)[1] + cadreDuDessin(e.dessin.svg)[1] * echelleDuDecor(e.id)] : [];
  }));
  return {
    terrain, projete, recul: RECUL_DU_PLATEAU, boite,
    svg: `<svg class="plateau-sol" viewBox="${boite.x} ${boite.y} ${boite.largeur} ${boite.hauteur}" width="${boite.largeur}" height="${boite.hauteur}" style="left:${boite.x}px;top:${boite.y}px" aria-hidden="true"><defs><filter id="${FLOU}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2"/></filter><filter id="${OMBRE}"><feComponentTransfer><feFuncR type="linear" slope="${PENTE_DE_L_OMBRE}"/><feFuncG type="linear" slope="${PENTE_DE_L_OMBRE}"/><feFuncB type="linear" slope="${PENTE_DE_L_OMBRE}"/></feComponentTransfer></filter>${motifs.defs()}${appareils.defs()}${voiles.defs()}${usure}${[...pans.values()].join('')}${[...hachures.values()].join('')}${[...dessins.values()].map(([, element]) => element).join('')}</defs>${s}</svg>`,
    cadrage: { x: cadre[3][0] - TW / 2, y: dessus, largeur: cadre[1][0] - cadre[3][0] + TW, hauteur: cadre[2][1] + TH - dessus },
    centre: (x, y, n, z) => {
      const [px, py] = point(x + (n - 1) / 2, y + (n - 1) / 2);
      return [px, py - Math.max(0, terrain.hauteursParCouche[z][y * w + x]) * pixelsParMetre];
    },
    pied: (x, y, n) => point(x + (n - 1) / 2, y + (n - 1) / 2),
    devant: (x, y, n, z, { x: bx, y: by, largeur, hauteur }, appui) => {
      const rang = depth(x + n - 1, y + n - 1, dims) + RANG_DU_PORTE;
      const piedM = terrain.hauteursParCouche[z][y * w + x];
      return debout.flatMap(({ dessin, profondeur, mince, sommetM = Infinity, cadre: [cx, cy, l, h] }) => {
        if (profondeur <= rang || sommetM <= piedM) return [];
        const devant = !mince && cx < bx + largeur && cx + l > bx && cy < by + hauteur && cy + h > by;
        const auPied = appui && cx < appui.x + appui.largeur && cx + l > appui.x && cy < appui.y + appui.hauteur && cy + h > appui.y;
        if (!devant && !auPied) return [];
        const id = idDuDresse(dessin);
        if (auPied) appui.degager(id);
        return devant ? [`<use href="#${id}"/>`] : [];
      }).join('');
    },
  };
}

/** La lumière qu'un mètre de hauteur donne à un sol, et celle qu'il ne dépasse pas, en opacité. */
const LUMIERE_PAR_METRE = 0.05;
const LUMIERE_MAXIMALE = 0.42;
/** Ce dont la brume des cases inconnues de la zone jouable déborde sur les connues, en pixels. */
const LISIERE_DE_LA_BRUME = 16;
/** Les lames d'un bout de plancher rompu, et leur retrait du bord de sa case, le moindre et le plus grand, en cases. */
const LAMES_DU_BOUT = 6;
const RETRAIT_DU_BOUT = [0.12, 0.42] as const;
/** De combien de mètres un décor se décolle de son pied pour n'y porter aucune ombre. */
const DECOLLE_DU_SOL_M = 0.1;
/** De combien de mètres une case domine sa voisine pour que son bord s'éclaire. */
const DOMINATION_M = 1;

/** Ce dont un montant se retire d'un bout rompu, en cases. */
const RETRAIT_DU_MONTANT = 0.5;

/** L'id, au `<svg>` du plateau, de la pièce dressée que peint `dessin` (`Debout`). */
const idDuDresse = (dessin: string) => `plateau-debout-${hash32(dessin).toString(36)}`;

/** Le recul d'un plateau dessiné : 720 pixels de haut y montrent 20 m à l'ouverture, 36 au plus loin. */
const RECUL_DU_PLATEAU = { ouverture: 1, auPlusLoin: 0.62 };

/** La clé des ids de chaque plateau de la page (`auxIdsPropres`), par conteneur. */
const cles = new WeakMap<HTMLElement, string>();

let plateaux = 0;

export const cleDuPlateau = (conteneur: HTMLElement): string => {
  const cle = cles.get(conteneur) ?? `p${++plateaux}`;
  cles.set(conteneur, cle);
  return cle;
};
/** Le dessin `svg` d'un plateau (`Plateau.svg`), ses ids propres à `cle` : parmi plusieurs plateaux d'une page qui en cache,
 *  un id partagé se résout dans le premier venu, dont les motifs ne se peignent plus s'il est caché. */
export const auxIdsPropres = (svg: string, cle: string): string => svg.replace(/(id="|#)plateau-/g, `$1plateau-${cle}-`);

/** L'image du plateau `plateau` : son `<svg>` cadré sur `boite`, `largeur` × `hauteur` pixels. */
export const imageDuPlateau = ({ svg }: Plateau, boite: Boite, largeur: number, hauteur: number): string =>
  svg.replace(/^<svg class="plateau-sol" viewBox="[^"]*" width="[^"]*" height="[^"]*" style="[^"]*"/,
    `<svg xmlns="http://www.w3.org/2000/svg" class="plateau-sol" viewBox="${boite.x} ${boite.y} ${boite.largeur} ${boite.hauteur}" width="${largeur}" height="${hauteur}"`);

/** Le `<svg>` d'un plateau cadré sur sa fenêtre à montrer (`cadrage`) au lieu du hors-carte qui l'entoure, à l'échelle
 *  `k`. */
export const plateauCadre = (plateau: Plateau, k: number): string =>
  imageDuPlateau(plateau, plateau.cadrage, k * plateau.cadrage.largeur, k * plateau.cadrage.hauteur);

/** Pose le dessin `contenu` dans `cadre` à l'échelle `k`, cadré sur la fenêtre `boite` de son repère (`Plateau.cadrage`) :
 *  le cadre à la taille de la fenêtre fois `k`, le contenu mis à l'échelle depuis son coin, le coin de la fenêtre au coin
 *  du cadre. */
export function poserALEchelle(cadre: HTMLElement, contenu: HTMLElement, { x, y, largeur, hauteur }: Boite, k: number): void {
  cadre.style.width = `${largeur * k}px`;
  cadre.style.height = `${hauteur * k}px`;
  contenu.style.transform = `scale(${k}) translate(${-x}px, ${-y}px)`;
}
