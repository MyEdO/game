/**
 * LE PLATEAU DES PIONS (#5200) : la carte tactique d'une scène telle que le groupe la connaît (`TerrainEnVue`,
 * `src/hote/projection.ts`), dessinée en cases isométriques (`src/geometry/iso.ts`) : les cases connues teintes de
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
import { depth, diamondPath, HAUTEUR_D_ARETE, screenToTileF, tileCenter, TH, TW, type Dims } from '../../src/geometry/iso';
import { hash32 } from '../../src/lib/hash';
import {
  cleDeLaCase,
  COINS_DES_BORDS,
  type AppareilEnVue,
  type CaseEnVue,
  type CombattantProjete,
  type CoteDuBord,
  type FaceEnVue,
  type PenteEnVue,
  type SolDuTourEnVue,
  type TerrainEnVue,
  type ViseeDuSol,
} from '../../src/hote/projection';
import type { Boite, Point } from '../kit/effets';
import { esc } from '../kit/kit';
import { hasard, melange } from '../kit/peinture';
import type { ImmersionMontee } from '../immersion/immersion';

/** Ce que l'écran de combat demande à ce qui porte ses pions : la carte à cases (`Plateau`), ou la ville 3D vue de haut
 *  (`villeVueDeHaut`). Chacun répond dans son repère, en pixels à l'échelle 1. MyEdO/game#7456 */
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
  devant?(x: number, y: number, n: number, z: number, boite: Boite): string;
  demonter?(): void;
}

/** Le sol sans case de la ville vue de haut, dessiné dans ses calques (`CALQUES_DU_SOL`), à l'étage montré. */
interface SolSansCase {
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

type PlaceEnVue = NonNullable<CombattantProjete['pos']>;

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

/** L'échelle d'une figurine (dessinée pour une case de 92 px de large) sur la case isométrique. */
export const ECHELLE_DES_FIGURINES = TW / 92;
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
/** Le trait qui cerne chaque face du plateau et de ses décors. */
export const TRAIT = 'stroke="#15131a" stroke-width=".9" stroke-linejoin="round"';
/** Le flou des ombres portées (`ombrePortee`), défini dans le `<svg>` du plateau. */
const FLOU = 'plateau-flou';

/** L'opacité d'une case explorée hors de vue. */
const VOILE_DE_L_EXPLORE = 0.45;

/** Le pied d'un pion dans sa boîte (`.pion`, `pions.css`, `transform-origin`). */
export const PIED_DU_PION = [50, 130] as const;

/** La position d'un pion de `n` cases de côté posé en (x, y) à la couche `z` sur `plateau` : son centre au sol de sa
 *  case, le coin de sa boîte, son rang de profondeur (celui de sa case au plan du sol, `SolDuCombat.pied`) et son échelle, celle
 *  où son socle a le rayon `rayonM` de son corps sur un plan sans cases ; `avance` l'écarte d'autant de cases, à la hauteur de la sienne. */
export function placeDuPion(plateau: SolDuCombat, x: number, y: number, n: number, z: number, rayonM?: number, avance?: readonly [number, number] | null): { px: number; py: number; gauche: number; haut: number; rang: number; echelle: number } {
  const [cx, cy] = plateau.centre(x, y, n, z);
  const [ici, la] = [plateau.pied(x, y, n), plateau.pied(x + (avance?.[0] ?? 0), y + (avance?.[1] ?? 0), n)];
  const [px, py] = [cx + la[0] - ici[0], cy + la[1] - ici[1]];
  return { px, py, gauche: px - PIED_DU_PION[0], haut: py - PIED_DU_PION[1], rang: Math.round(la[1]), echelle: rayonM === undefined ? ECHELLE_DES_FIGURINES * (n > 1 ? 1.5 : 1) : (rayonM * PIXELS_D_UN_METRE) / RAYON_DU_SOCLE };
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

const pt = ([x, y]: readonly [number, number]) => `${x},${y}`;

/** Le pan dressé de `a` à `b`, de `hauteur` pixels : son contour. */
const contourDuPan = (a: [number, number], b: [number, number], hauteur: number) =>
  `M${pt(a)}L${pt(b)}L${b[0]},${b[1] - hauteur}L${a[0]},${a[1] - hauteur}Z`;

/** Un pan dressé de `a` à `b`, de `hauteur` pixels, de la `couleur` de sa matière, au ton de son flanc (`TONS`) :
 *  éclairé s'il descend vers la droite (tourné vers le sud-ouest), à l'ombre sinon ; sous son `cerne`, le trait par
 *  défaut (`TRAIT`), vide pour un flanc de bloc que cerne `cerneDuBloc`. */
const pan = (a: [number, number], b: [number, number], hauteur: number, couleur: string, cerne = TRAIT) =>
  `<path d="${contourDuPan(a, b, hauteur)}" fill="${TONS[(b[0] - a[0]) * (b[1] - a[1]) > 0 ? 'clair' : 'ombre'](couleur)}" ${cerne}/>`;

/** Le point à la part `t` de `a` à `b`. */
const entre = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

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

/** La teinte d'une paroi qu'aucune apparence ne colore. */
const PIERRE_DE_LA_PAROI = '#8a8478';
/** Les assises d'un pan de paroi, et ses pierres par assise. */
const ASSISES_DE_LA_PAROI = 5;
const PIERRES_PAR_ASSISE = 4;

/** Une paroi qu'on escalade, de `a` à `b`, de `hauteur` pixels : ses pierres mal jointes, de la teinte `corps` au ton de
 *  son flanc, dont une sur trois saille en prise. */
function paroiEscaladee(a: [number, number], b: [number, number], hauteur: number, corps: string, graine: number): string {
  const r = hasard(graine);
  const ton: Ton = (b[0] - a[0]) * (b[1] - a[1]) > 0 ? 'clair' : 'ombre';
  const rangs = Math.round((hauteur / HAUTEUR_D_ARETE) * ASSISES_DE_LA_PAROI);
  const en = (u: number, v: number): [number, number] => { const [x, y] = entre(a, b, u); return [x, y - v * hauteur]; };
  const trace = (points: [number, number][]) => `M${points.map(([x, y]) => `${+x.toFixed(1)},${+y.toFixed(1)}`).join('L')}Z`;
  let pierres = '', prises = '';
  for (let rang = 0; rang < rangs; rang++) {
    const coupes = [0, ...Array.from({ length: PIERRES_PAR_ASSISE - 1 }, (_, i) => (i + 1 + (rang % 2 ? 0.3 : -0.3) + (r() - 0.5) * 0.5) / PIERRES_PAR_ASSISE), 1];
    for (let i = 0; i < PIERRES_PAR_ASSISE; i++) {
      const jeu = () => 0.012 + r() * 0.02;
      const [g, d, bas, haut] = [coupes[i] + jeu(), coupes[i + 1] - jeu(), (rang + 0.1 + r() * 0.12) / rangs, (rang + 0.88 + r() * 0.1) / rangs];
      const teinte = TONS[ton](melange(corps, r() < 0.5 ? '#000000' : '#ffffff', r() * 0.22));
      const biais = (d - g) * 0.16;
      const coins = [en(g, bas + 0.02), en(g + biais, bas), en(d - biais, bas), en(d, bas + 0.02), en(d, haut - 0.02), en(d - biais, haut), en(g + biais, haut), en(g, haut - 0.02)];
      if ((rang + i + (graine % 3)) % 3 || rang === rangs - 1) { pierres += `<path d="${trace(coins)}" fill="${teinte}"/>`; continue; }
      const [sx, sy] = ton === 'clair' ? [-SAILLIE_DE_LA_PRISE, SAILLIE_DE_LA_PRISE / 2] : [SAILLIE_DE_LA_PRISE, SAILLIE_DE_LA_PRISE / 2];
      const [hg, hd, bd, bg] = [en(g, haut), en(d, haut), en(d, bas), en(g, bas)];
      const sorti = ([x, y]: [number, number]): [number, number] => [x + sx, y + sy];
      prises += `<path d="${trace([hg, hd, sorti(hd), sorti(hg)])}" fill="${melange(corps, '#ffffff', 0.38)}" ${TRAIT}/><path d="${trace([sorti(hg), sorti(hd), sorti(bd), sorti(bg)])}" fill="${melange(corps, '#ffffff', ton === 'clair' ? 0.2 : 0.02)}" ${TRAIT}/>`;
    }
  }
  return `<path d="${contourDuPan(a, b, hauteur)}" fill="${melange(TONS[ton](corps), '#000000', 0.55)}" ${TRAIT}/>${pierres}${prises}`;
}

/** Ce dont une prise saille de sa paroi (`paroiEscaladee`), en pixels. */
const SAILLIE_DE_LA_PRISE = 4;

/** Le ton d'une face à la `couleur` de sa matière, comme les boîtes des décors dessinés : le dessus à sa couleur, le flanc
 *  sud-ouest éclairé assombri d'un peu plus d'un quart, le flanc sud-est à l'ombre de plus de moitié. */
type Ton = 'dessus' | 'clair' | 'ombre';
/** La part de noir qui met un flanc à son ton. */
const OMBRE_DU_FLANC: Record<Exclude<Ton, 'dessus'>, number> = { clair: 0.28, ombre: 0.56 };
const TONS: Record<Ton, (couleur: string) => string> = {
  dessus: (c) => c,
  clair: (c) => melange(c, '#000000', OMBRE_DU_FLANC.clair),
  ombre: (c) => melange(c, '#000000', OMBRE_DU_FLANC.ombre),
};

/** Le filtre qui met à l'ombre un dessin d'arête posé sur l'autre axe de la grille, défini dans le `<svg>` du plateau :
 *  ses tons passent de ceux du flanc éclairé à ceux du flanc à l'ombre (`TONS`). */
const OMBRE = 'plateau-ombre';
const PENTE_DE_L_OMBRE = +((1 - OMBRE_DU_FLANC.ombre) / (1 - OMBRE_DU_FLANC.clair)).toFixed(3);

/** Les variables CSS d'une palette (`--<emplacement>: <couleur>`), en attribut `style`. */
const variables = (palette: Record<string, string>) => {
  const v = Object.entries(palette).map(([k, c]) => `--${k}:${c}`).join(';');
  return v && ` style="${v}"`;
};

/** Le dessin `svg` d'une pièce d'arête (repère `arete`, `src/data/schemas/grammaire/svg.ts`) posé sur l'arête de `a` à
 *  `b` : à l'échelle des figurines, au milieu de l'arête, tel quel le long de l'axe x de la grille (vers le bas à droite,
 *  le flanc éclairé), retourné et mis à l'ombre (`OMBRE`) le long de l'axe y, teint de la `palette` de son apparence : un
 *  renvoi au dessin (`renvoiAuDessin`) ; dressé sur `pans` pans, son pied le long de l'arête, quand il emplit seul une
 *  arête plus haute qu'un pan. */
function dessinPoseSurLArete(svg: string, palette: Record<string, string>, a: [number, number], b: [number, number], dessins: Dessins, pans = 1): string {
  const k = ECHELLE_DES_FIGURINES;
  const axeX = (b[0] - a[0]) * (b[1] - a[1]) > 0;
  const [mx, my] = entre(a, b, 0.5);
  const dresse = pans === 1 ? '' : ` matrix(1,${-(pans - 1) / 2},0,${pans},0,0)`;
  return `<g transform="translate(${+mx.toFixed(2)},${+my.toFixed(2)}) scale(${axeX ? k : -k},${k})${dresse}"${variables(palette)}${axeX ? '' : ` filter="url(#${OMBRE})"`}>${renvoiAuDessin(svg, dessins)}</g>`;
}

/** Une définition `<balise>` du plateau, de contenu `contenu` (ses attributs, puis « > » et son corps) : son id et son
 *  élément. L'id se tire de tout ce contenu, puisque deux plateaux d'une même page (le fond d'un lieu sous l'écran de
 *  combat) partagent l'espace des ids : deux définitions de même id y sont identiques. */
function definition(genre: string, balise: string, contenu: string): [id: string, element: string] {
  const id = `plateau-${genre}-${hash32(genre, contenu).toString(36)}`;
  return [id, `<${balise} id="${id}"${contenu}</${balise}>`];
}

/** Les dessins qu'un plateau renvoie (`renvoiAuDessin`), par leur `svg` : la définition de chacun (`definition`). */
type Dessins = Map<string, [id: string, element: string]>;

/** Le pavage du dessus d'un terrain : l'id du motif (`<pattern>`) qui couvre de sa tuile, sur sa `teinte` et aux deux
 *  tons `teintes` de son terrain, une case aux coins nord, est et ouest donnés, posée au réseau des cases. */
type PavageDuDessus = (teintes: readonly [string, string], teinte: string, coins: [n: [number, number], e: [number, number], o: [number, number]]) => string;

/** Le pavage d'un étage du flanc d'un terrain, à l'écran d'origine `o` (le haut du bout gauche), de côtés `u` (vers son
 *  bout droit) et haut de `h`, assombri au ton `ton` de son flanc (`TONS`) : l'id de son motif (`<pattern>`), posé au
 *  réseau de ses côtés, donc partagé par tous les flancs de même axe, de même hauteur d'étage et de mêmes tons. */
type PavageDuFlanc = (teintes: readonly [string, string], ton: Exclude<Ton, 'dessus'>, o: [number, number], u: [number, number], h: number) => string;

/** Les pavages du flanc d'un terrain : celui de ses étages, et celui de l'étage du sommet (`haut`), de la tuile
 *  `flanc-haut` du terrain, `null` s'il n'en porte pas. */
interface PavagesDuFlanc { etage: PavageDuFlanc; haut: PavageDuFlanc | null }

/** Les tuiles de motif d'un plateau (`TerrainEnVue.motifs`) et ses tuiles de couverture `couvertures` : leurs
 *  `<symbol>` et les pavages servis à poser dans ses définitions (`defs`, lues le plateau dessiné), l'id du symbole
 *  d'une couverture, et le pavage du dessus d'un terrain (`PavageDuDessus`) et ceux de son flanc (`PavagesDuFlanc`),
 *  `null` sans leur tuile : un `<pattern>` par tuile, par tons et par pose, partagé par toutes les faces qui les portent,
 *  jamais une copie de la tuile par face. */
function tuilesDesMotifs(motifs: TerrainEnVue['motifs'], couvertures: readonly string[]): {
  defs: () => string; couverture: (svg: string) => string;
  dessus: (terrain: string) => PavageDuDessus | null; flanc: (terrain: string) => PavagesDuFlanc | null;
} {
  const symboles = new Map([...Object.values(motifs).flatMap((motif) => Object.values(motif)), ...couvertures].map((svg) => [svg, definition('motif', 'symbol', ` viewBox="0 0 64 64">${svg}`)] as const));
  const idDe = (svg: string) => symboles.get(svg)![0];
  const pavages = new Map<string, [id: string, element: string]>();
  /** Le motif de la tuile `svg` aux variables CSS `style`, sur `fond` et sous `voile`, posée par `matrice`, dont `pose`
   *  distingue les réseaux : celle du premier servi vaut pour toute face du même réseau. */
  const paver = (svg: string, pose: string, matrice: string, style: string, fond: string, voile = ''): string => {
    const contenu = `${style}>${fond}<use href="#${idDe(svg)}" width="64" height="64"/>${voile}`;
    const cle = pose + contenu;
    if (!pavages.has(cle)) pavages.set(cle, definition('pavage', 'pattern', ` patternUnits="userSpaceOnUse" width="64" height="64" patternTransform="${matrice}"${contenu}`));
    return pavages.get(cle)![0];
  };
  const etage = (svg: string): PavageDuFlanc => (teintes, ton, [ox, oy], [ux, uy], h) => {
    const n = Math.floor(ox / ux + 1e-6);
    const y = (((oy - n * uy) % h) + h) % h;
    const matrice = matriceDeLaTuile([ox - n * ux, h - y < 1e-3 ? 0 : y], [ux, uy], [0, h]);
    return paver(svg, matrice, matrice, tonsDuMotif(teintes, teintes[0]), '', `<rect width="64" height="64" fill="#000" opacity="${OMBRE_DU_FLANC[ton]}"/>`);
  };
  return {
    defs: () => [...symboles.values(), ...pavages.values()].map(([, element]) => element).join(''),
    couverture: idDe,
    dessus: (terrain) => {
      const svg = motifs[terrain]?.dessus;
      return svg ? (teintes, teinte, [n, e, o]) => paver(svg, 'dessus', matriceDeLaTuile(n, [e[0] - n[0], e[1] - n[1]], [o[0] - n[0], o[1] - n[1]]), tonsDuMotif(teintes, teinte), `<rect width="64" height="64" fill="${teinte}"/>`) : null;
    },
    flanc: (terrain) => {
      const { flanc, 'flanc-haut': haut } = motifs[terrain] ?? {};
      return flanc ? { etage: etage(flanc), haut: haut ? etage(haut) : null } : null;
    },
  };
}

/** La transformation qui pose la tuile de 64 de côté sur le parallélogramme d'origine `o`, de côtés `u` et `v`. */
const matriceDeLaTuile = (o: [number, number], u: [number, number], v: [number, number]) =>
  `matrix(${[u[0] / 64, u[1] / 64, v[0] / 64, v[1] / 64, o[0], o[1]].map((n) => +n.toFixed(4)).join(' ')})`;

/** L'ombre portée floue d'un décor, ellipse de centre (x, y), d'opacité `o`. */
export const ombrePortee = (x: number, y: number, rx: number, ry: number, o = 0.4) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#000" opacity="${o}" filter="url(#${FLOU})"/>`;

/** Une boîte isométrique de centre au sol (cx, cy), de demi-diagonales `a` et `b`, haute de `h` : la face sud-ouest
 *  éclairée, la face sud-est à l'ombre, le dessus, chacun à sa teinte (`dessus`, `so`, `se`), et `assises` lignes de
 *  rangs sur ses flancs. */
export function boiteIsometrique(cx: number, cy: number, a: number, b: number, h: number, [dessus, so, se]: readonly string[], assises = 0): string {
  let s = `<path d="M${cx - a},${cy - h}L${cx},${cy + b - h}L${cx},${cy + b}L${cx - a},${cy}Z" fill="${so}" ${TRAIT}/>`
    + `<path d="M${cx},${cy + b - h}L${cx + a},${cy - h}L${cx + a},${cy}L${cx},${cy + b}Z" fill="${se}" ${TRAIT}/>`
    + `<path d="M${cx},${cy - b - h}L${cx + a},${cy - h}L${cx},${cy + b - h}L${cx - a},${cy - h}Z" fill="${dessus}" ${TRAIT}/>`;
  for (let k = 1; k <= assises; k++) {
    const t = (h * k) / (assises + 1);
    s += `<path d="M${cx - a},${cy - h + t}L${cx},${cy + b - h + t}L${cx + a},${cy - h + t}" fill="none" stroke="#15131a" stroke-width=".8" opacity=".55"/>`;
  }
  return s;
}

/** L'écart des rangs d'assises d'un bloc bâti, en pixels. */
const ASSISE = TH * 0.4;

/** Le flanc dressé de `a` à `b` (de gauche à droite à l'écran), haut de `hauteur` pixels, couvert des pavages `flanc` :
 *  des étages d'un pan d'arête (`HAUTEUR_D_ARETE`), à la demie près, montés de son pied, dont les assises filent sur le
 *  flanc voisin de même pied, celui du sommet au pavage `haut` s'il en est un, au ton de son flanc (`TONS`), sans cerne
 *  (`cerneDuBloc`). */
function flancCouvert(flanc: PavagesDuFlanc, a: [number, number], b: [number, number], hauteur: number, ton: Exclude<Ton, 'dessus'>, teintes: readonly [string, string]): string {
  const h = (2 * hauteur) / Math.max(1, Math.round((2 * hauteur) / HAUTEUR_D_ARETE));
  const u: [number, number] = [b[0] - a[0], b[1] - a[1]];
  const pan = (pavage: PavageDuFlanc, pied: number, haut: number, calage: number) => (haut - pied < 1e-6 ? ''
    : `<path class="flanc" d="${contourDuPan([a[0], a[1] - pied], [b[0], b[1] - pied], haut - pied)}" fill="url(#${pavage(teintes, ton, [a[0], a[1] - calage], u, h)})"/>`);
  if (!flanc.haut) return pan(flanc.etage, 0, hauteur, 0);
  const sommet = Math.max(0, hauteur - h);
  return pan(flanc.etage, 0, sommet, 0) + pan(flanc.haut, sommet, hauteur, hauteur);
}

/** L'axe de la grille que longe un pan dressé : `x` pour le flanc sud-ouest d'une case (éclairé), `y` pour son flanc
 *  sud-est (à l'ombre). */
type AxeDuPan = 'x' | 'y';

/** Les assises de la tuile d'un appareil, et sa largeur en largeurs moyennes de bloc. */
const ASSISES_DE_LA_TUILE = 8;
const BLOCS_DE_LA_TUILE = 8;

/** La tuile de l'appareil `a`, en centimètres : `ASSISES_DE_LA_TUILE` assises hautes de `hM`, chacune partagée en blocs
 *  larges de `blockWM`, décalés d'un rang sur l'autre de `stagger`, teints de sa face variée de `paletteVar`, sous ses
 *  joints larges de `jointW`, tremblés de `edgeWobble` ; une assise sans `blockWM` est continue. Raccord sans couture
 *  d'un bord à l'autre ; tirée de `graine`. */
function tuileDeLAppareil(a: AppareilEnVue, graine: number): { largeur: number; hauteur: number; svg: string } {
  const r = hasard(graine);
  const cm = (m: number) => +(m * 100).toFixed(1);
  const [min, max] = a.blockWM ?? [0, 0];
  const moyenne = (min + max) / 2;
  const largeur = a.blockWM ? moyenne * BLOCS_DE_LA_TUILE : a.hauteurM * ASSISES_DE_LA_TUILE;
  const [L, H] = [cm(largeur), cm(a.hauteurM * ASSISES_DE_LA_TUILE)];
  const tremble = () => (r() - 0.5) * 2 * (a.edgeWobble ?? 0);
  let blocs = '', joints = '';
  for (let rang = 0; rang < ASSISES_DE_LA_TUILE; rang++) {
    const [haut, bas] = [rang * a.hauteurM, (rang + 1) * a.hauteurM];
    const bords: number[] = [];
    if (a.blockWM) {
      const largeurs = Array.from({ length: BLOCS_DE_LA_TUILE }, () => min + r() * (max - min));
      const somme = largeurs.reduce((t, l) => t + l, 0);
      let x = (rang % 2) * (a.stagger ?? 0) * moyenne;
      for (const l of largeurs) { bords.push(x); x += (l * largeur) / somme; }
    }
    bords.forEach((x, i) => {
      const fin = bords[i + 1] ?? bords[0] + largeur;
      const teinte = melange(a.face, r() < 0.5 ? '#000000' : '#ffffff', r() * (a.paletteVar ?? 0));
      for (const dx of fin > largeur ? [0, -largeur] : [0]) blocs += `<rect x="${cm(x + dx)}" y="${cm(haut)}" width="${cm(fin - x)}" height="${cm(a.hauteurM)}" fill="${teinte}"/>`;
      joints += `M${cm(x % largeur)},${cm(haut)}V${cm(bas)}`;
    });
    const lit = [0, ...bords.map((x) => x % largeur).sort((p, q) => p - q).filter((x) => x > 0), largeur];
    const depart = tremble();
    joints += lit.map((x, i) => `${i ? 'L' : 'M'}${cm(x)},${cm(bas + (i === 0 || i === lit.length - 1 ? depart : tremble()))}`).join('');
  }
  return { largeur: L, hauteur: H, svg: `<rect class="face" width="${L}" height="${H}" fill="${a.face}"/>${blocs}<path class="joints" d="${joints}" fill="none" stroke="${a.joint}" stroke-width="${cm(a.jointW)}" stroke-linecap="round" stroke-linejoin="round"/>` };
}

/** Le motif (`<pattern>`) qui couvre de son appareil un pan dressé le long d'un axe de la grille, ou le dessus d'un
 *  bloc (`dessus`, ses assises couchées en dallage), `null` sans appareil. */
type MotifDeLAppareil = (appareil: string | null, face: AxeDuPan | 'dessus') => string | null;

/** Les appareils d'un plateau (`TerrainEnVue.appareils`) : le motif de chacun le long de chaque axe et sur un dessus
 *  (`MotifDeLAppareil`), sa tuile (`tuileDeLAppareil`) posée au réseau des cases et montée du sol à l'échelle
 *  `pixelsParMetre`, ou couchée au plan des cases, les assises d'une case filant sur celles de sa voisine, la tuile
 *  d'un pan dressé assombrie au ton de son axe (`TONS` : le flanc sud-ouest, le long de x, éclairé ; celui le long de y à
 *  l'ombre), et les définitions des motifs servis (`defs`, lues le plateau dessiné). */
function appareilsDuPlateau(appareils: TerrainEnVue['appareils'], [ox, oy]: [number, number], pixelsParMetre: number, metresParCase: number): { defs: () => string; motif: MotifDeLAppareil } {
  const motifs = new Map<string, { id: string; def: string }>();
  return {
    defs: () => [...new Set([...motifs.values()].map((m) => m.def))].join(''),
    motif: (appareil, face) => {
      const a = appareil === null ? undefined : appareils[appareil];
      if (!a) return null;
      const servi = motifs.get(`${face} ${appareil}`);
      if (servi) return servi.id;
      const { largeur, hauteur, svg } = tuileDeLAppareil(a, hash32('appareil', appareil!));
      const k = 1 / (100 * metresParCase);
      const matrice = [(TW / 2) * k, (face === 'y' ? -TH / 2 : TH / 2) * k, ...(face === 'dessus' ? [(-TW / 2) * k, (TH / 2) * k] : [0, pixelsParMetre / 100]), ox, oy].map((n) => +n.toFixed(5)).join(' ');
      const tuile = svg + (face === 'dessus' ? '' : `<rect class="ombre" width="${largeur}" height="${hauteur}" fill="#000" opacity="${OMBRE_DU_FLANC[face === 'x' ? 'clair' : 'ombre']}"/>`);
      const [id, def] = definition('appareil', 'pattern', ` class="appareil" data-axe="${face}" patternUnits="userSpaceOnUse" width="${largeur}" height="${hauteur}" patternTransform="matrix(${matrice})">${tuile}`);
      motifs.set(`${face} ${appareil}`, { id, def });
      return id;
    },
  };
}

/** Le contour `d` couvert du motif d'appareil `motif` (à l'ombre de son axe, `appareilsDuPlateau`), à la classe
 *  `classe`, sans cerne et bordé de son propre motif : ses assises filent sur le pan voisin du même mur sans couture. */
const appareille = (classe: string, motif: string, d: string) =>
  `<path class="${classe}" d="${d}" fill="url(#${motif})" stroke="url(#${motif})" stroke-width=".6" stroke-linejoin="round"/>`;

/** Les variables CSS des tuiles de motif d'une case : ses deux tons et sa `teinte`. */
const tonsDuMotif = ([clair, sombre]: readonly [string, string], teinte: string) => ` style="--clair:${clair};--sombre:${sombre};--teinte:${teinte}"`;

/** Les flancs du bloc de la case (x, y), hauts de `hauteur` pixels depuis leur pied, à `pied` pixels du sol, teints de
 *  `teintes[0]` : ses deux flancs tournés vers le regard (les côtés +x et +y), couverts de son appareil (`appareil`, son
 *  motif par axe) s'il en porte un, sinon des pavages de flanc `flanc` de son terrain s'il en porte, sinon de rangs
 *  d'assises s'il est `bati` ; un flanc qui surplombe (`pied` au-dessus du sol) se ferme de son linteau. Son dessus est
 *  la case levée (`dessinerLePlateau`). */
function flancs(point: (x: number, y: number) => [number, number], x: number, y: number, pied: number, hauteur: number, angle: number, teintes: readonly [string, string], bati: boolean, flanc: PavagesDuFlanc | null, appareil: (axe: AxeDuPan) => string | null): string {
  const leveDuPied = (px: number, py: number): [number, number] => { const [qx, qy] = point(px, py); return [qx, qy - pied]; };
  const [e, sud, o] = [leveDuPied(x + 0.5, y - 0.5), leveDuPied(x + 0.5, y + 0.5), leveDuPied(x - 0.5, y + 0.5)];
  return pansDuBloc(e, sud, o, hauteur, angle, teintes, bati, flanc, appareil) + (pied > 0 ? `<path class="linteau" d="M${pt(o)}L${pt(sud)}L${pt(e)}" fill="none" stroke="#15131a" stroke-width="2.2" stroke-linejoin="round"/>` : '');
}

/** Les flancs du dessus en pente `pente` de la case (x, y), tournés vers le regard (ses côtés `E` et `S`), dressés du
 *  pied `piedM` (en mètres) jusqu'au bord de son dessus : leur contour `d` à l'écran (`projete`), qui découpe les pans
 *  de son bloc dressés jusqu'à leur `sommet` (`flancs`), le plus haut de ces bords en mètres ; le joint de son dessus
 *  (`solDeLaCase`) les coiffe. */
function flancsDeLaPente(pente: PenteEnVue, x: number, y: number, piedM: number, projete: (x: number, y: number, hM: number) => [number, number]): { d: string; sommet: number } {
  const d = (['E', 'S'] as const).map((cote) => {
    const bord = pente.bords[cote].map(([t, hM]) => pt(projete(...surLeBord(cote, x, y, t), Math.max(piedM, hM))));
    return `M${bord.join('L')}L${pt(projete(...surLeBord(cote, x, y, 1), piedM))}L${pt(projete(...surLeBord(cote, x, y, 0), piedM))}Z`;
  }).join('');
  return { d, sommet: Math.max(...pente.bords.E.map(([, hM]) => hM), ...pente.bords.S.map(([, hM]) => hM)) };
}

/** Les deux pans d'un bloc dressés de ses coins est, sud et ouest (`flancs`). */
function pansDuBloc(e: [number, number], sud: [number, number], o: [number, number], hauteur: number, angle: number, teintes: readonly [string, string], bati: boolean, flanc: PavagesDuFlanc | null, appareil: (axe: AxeDuPan) => string | null): string {
  const [versX, versY] = [appareil('x'), appareil('y')];
  if (versX && versY) return appareille('appareille', versY, contourDuPan(sud, e, hauteur)) + appareille('appareille', versX, contourDuPan(o, sud, hauteur));
  if (flanc) return flancCouvert(flanc, sud, e, hauteur, 'ombre', teintes) + flancCouvert(flanc, o, sud, hauteur, 'clair', teintes) + cerneDuBloc(e, sud, o, hauteur, angle);
  const leve = ([px, py]: [number, number], dh: number) => `${px},${py - dh}`;
  let rangs = '';
  for (let k = 1; bati && k * ASSISE < hauteur - ASSISE / 2; k++) rangs += `M${leve(e, k * ASSISE)}L${leve(sud, k * ASSISE)}L${leve(o, k * ASSISE)}`;
  return pan(e, sud, hauteur, teintes[0], '') + pan(sud, o, hauteur, teintes[0], '')
    + (rangs && `<path d="${rangs}" fill="none" stroke="#15131a" stroke-width=".8" opacity=".55"/>`) + cerneDuBloc(e, sud, o, hauteur, angle);
}

/** Le cerne d'un bloc dressé de ses coins est, sud et ouest (`pansDuBloc`), haut de `hauteur` pixels : son arête de tête,
 *  son pied et son angle au coin sud, de sa tête jusqu'à `angle` pixels au-dessus du pied, où l'un de ses voisins au
 *  coin, à l'est ou au sud, le cache ; sans les arêtes verticales de ses bouts, ni l'angle qu'un voisin au même nu continue sans couture. */
const cerneDuBloc = (e: [number, number], sud: [number, number], o: [number, number], hauteur: number, angle: number) => {
  const leve = ([px, py]: [number, number], dh = hauteur) => `${px},${py - dh}`;
  return `<path class="cerne" d="M${leve(e)}L${leve(sud)}L${leve(o)}${angle < hauteur ? `M${leve(sud)}L${leve(sud, Math.max(0, angle))}` : ''}M${pt(e)}L${pt(sud)}L${pt(o)}" fill="none" ${TRAIT}/>`;
};

/** Le produit vectoriel de `u` par `v`. */
const vectoriel = ([ux, uy, uz]: number[], [vx, vy, vz]: number[]) => [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];

/** Les faces `faces` d'un décor en volume, projetées (`projete`) : son ombre portée au sol, puis chaque face tournée vers
 *  le regard (`FaceEnVue`, faces orientées vers le dehors), de la plus lointaine à la plus proche, au ton de son
 *  orientation (`TONS`) : dessus si elle regarde le ciel, sinon flanc éclairé ou à l'ombre selon qu'elle regarde le
 *  sud-ouest (+y) ou le sud-est (+x). `metresParCase` met les hauteurs à l'échelle des cases. */
function volumeDesFaces(faces: readonly FaceEnVue[], projete: (x: number, y: number, hM: number) => [number, number], metresParCase: number): string {
  const sommets = faces.flatMap((f) => f.sommets.map(([x, y, hM]) => [x, y, hM / metresParCase]));
  const milieu = [0, 1, 2].map((k) => sommets.reduce((s, p) => s + p[k], 0) / sommets.length);
  const vues = faces.map((f) => {
    const ecran = f.sommets.map(([x, y, hM]) => projete(x, y, hM));
    let aire = 0;
    for (let i = 0; i < ecran.length; i++) {
      const [a, b] = [ecran[i], ecran[(i + 1) % ecran.length]];
      aire += a[0] * b[1] - b[0] * a[1];
    }
    const p = f.sommets.map(([x, y, hM]) => [x, y, hM / metresParCase]);
    const centre = [0, 1, 2].map((k) => p.reduce((s, q) => s + q[k], 0) / p.length);
    const brute = vectoriel(p[1].map((v, k) => v - p[0][k]), p[2].map((v, k) => v - p[0][k]));
    const dehors = brute.reduce((s, v, k) => s + v * (centre[k] - milieu[k]), 0) < 0 ? brute.map((v) => -v) : brute;
    const ton: Ton = dehors[2] / (Math.hypot(...dehors) || 1) > 0.7 ? 'dessus' : dehors[1] >= dehors[0] ? 'clair' : 'ombre';
    return { d: `M${ecran.map(pt).join('L')}Z`, aire, profondeur: centre[0] + centre[1], haut: centre[2], ton, couleur: f.couleur };
  }).filter((f) => f.aire * SENS_DES_FACES_VUES > 1e-6)
    .sort((a, b) => a.profondeur - b.profondeur || a.haut - b.haut);
  const pied = Math.min(...sommets.map(([, , h]) => h)) * metresParCase;
  return ombreAuPied(faces.flatMap((f) => f.sommets).filter(([, , hM]) => hM <= pied + 1e-6).map(([x, y, hM]) => projete(x, y, hM)))
    + vues.map((f) => `<path class="face" data-ton="${f.ton}" d="${f.d}" fill="${TONS[f.ton](f.couleur)}" ${TRAIT}/>`).join('');
}

/** Un sommet d'une face de toit : en cases continues dans le plan, en mètres en hauteur. */
type Sommet = FaceEnVue['sommets'][number];

/** Le polygone `poly` découpé par la bande d'une case de large autour de `milieu` le long de l'axe `axe` du plan
 *  (Sutherland–Hodgman), la hauteur prise le long de chaque côté coupé. */
function decoupeParLaBande(poly: readonly Sommet[], axe: 0 | 1, milieu: number): Sommet[] {
  let morceau = [...poly];
  for (const [borne, sens] of [[milieu - 0.5, 1], [milieu + 0.5, -1]] as const) {
    const dedans = (p: Sommet) => (p[axe] - borne) * sens >= 0;
    const entree = morceau;
    morceau = [];
    entree.forEach((p, i) => {
      const q = entree[(i + 1) % entree.length];
      if (dedans(p)) morceau.push(p);
      if (dedans(p) !== dedans(q)) { const t = (borne - p[axe]) / (q[axe] - p[axe]); morceau.push(p.map((v, k) => v + t * (q[k] - v)) as Sommet); }
    });
  }
  return morceau;
}

/** Le polygone `poly` découpé par le carré de la case (x, y), vide s'il n'en couvre rien (sans aire dans le plan). */
function decoupeParLaCase(poly: readonly Sommet[], x: number, y: number): Sommet[] {
  const morceau = decoupeParLaBande(decoupeParLaBande(poly, 0, x), 1, y);
  const aire = morceau.reduce((somme, [ax, ay], i) => { const [bx, by] = morceau[(i + 1) % morceau.length]; return somme + ax * by - bx * ay; }, 0);
  return Math.abs(aire) > 1e-9 ? morceau : [];
}

/** La normale de Newell du polygone `poly`, hauteurs à l'échelle des cases (`metresParCase`), tournée vers le ciel. */
function normaleVersLeCiel(poly: readonly Sommet[], metresParCase: number): [number, number, number] {
  const n: [number, number, number] = [0, 0, 0];
  poly.forEach(([x, y, h], i) => {
    const [x2, y2, h2] = poly[(i + 1) % poly.length];
    const [z, z2] = [h / metresParCase, h2 / metresParCase];
    n[0] += (y - y2) * (z + z2);
    n[1] += (z - z2) * (x + x2);
    n[2] += (x - x2) * (y + y2);
  });
  return n[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
}

/** Ce qui se dresse sur le plateau et qu'un bord de toit peut croiser : son emprise au plan en cases continues, son
 *  sommet en mètres et sa profondeur de tri. */
interface Dresse { emprise: [x0: number, y0: number, x1: number, y1: number]; sommetM: number; profondeur: number }

/** L'emprise au plan et le sommet des faces `faces`. */
function encombrement(faces: readonly Pick<FaceEnVue, 'sommets'>[]): Pick<Dresse, 'emprise' | 'sommetM'> {
  const emprise: Dresse['emprise'] = [Infinity, Infinity, -Infinity, -Infinity];
  let sommetM = -Infinity;
  for (const { sommets } of faces) for (const [x, y, hM] of sommets) {
    emprise[0] = Math.min(emprise[0], x); emprise[1] = Math.min(emprise[1], y);
    emprise[2] = Math.max(emprise[2], x); emprise[3] = Math.max(emprise[3], y);
    sommetM = Math.max(sommetM, hM);
  }
  return { emprise, sommetM };
}

/** L'écart de profondeur entre le dessus d'une case et ce qu'elle porte : un bord de toit que son décor devance se
 *  range entre les deux. */
const RANG_DU_PORTE = 0.01;

/** Une pièce dressée du plateau : sa profondeur de tri, son dessin, ce qu'il couvre à l'écran, et si elle est trop `mince` pour cacher un pion. */
interface Debout { profondeur: number; dessin: string; cadre: Cadre; mince?: true; sommetM?: number }

/** Le cadre des points `points` de l'écran, étendu de `marge` vers le haut. */
function cadreDesPoints(points: readonly (readonly [number, number])[], marge = 0): Cadre {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys) - marge];
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
}

/** Les cases que couvre l'emprise `emprise`, bord exclu. */
const casesDeLEmprise = ([x0, y0, x1, y1]: Dresse['emprise']): string[] => {
  const cases: string[] = [];
  for (let x = Math.ceil(x0 - 0.5 + 1e-6); x <= Math.floor(x1 + 0.5 - 1e-6); x++) for (let y = Math.ceil(y0 - 0.5 + 1e-6); y <= Math.floor(y1 + 0.5 - 1e-6); y++) cases.push(`${x},${y}`);
  return cases;
};

/** La profondeur du premier de `voisins` devant lequel le morceau de toit `morceau` ne passe pas : ce qui se dresse devant
 *  lui, ou l'enferme, et s'élève plus haut que lui ; d'un pignon (`pignon`), tout ce qui est devant lui. */
function devantLeMorceau(morceau: Sommet[], pignon: boolean, voisins: readonly Dresse[], profondeur: (x: number, y: number) => number): number {
  const { emprise: [x0, y0, x1, y1], sommetM: haut } = encombrement([{ sommets: morceau }]);
  const sommet = pignon ? -Infinity : haut + 1e-6;
  const milieu = profondeur((x0 + x1) / 2, (y0 + y1) / 2) + 1e-6;
  return Math.min(...voisins.filter(({ emprise: e, sommetM, profondeur: p }) => sommetM > sommet
    && (p > milieu || (!pignon && e[0] <= x0 + 1e-6 && e[1] <= y0 + 1e-6 && e[2] >= x1 - 1e-6 && e[3] >= y1 - 1e-6))).map((d) => d.profondeur));
}

/** Le bois de la charpente d'un toit : ses chevrons, ses rives et ses fermes. */
const BOIS_DE_CHARPENTE = '#6b5138';
/** La tuile de la sous-face d'un pan, le long de sa pente : son voligeage, ses chevrons et sa panne. */
const CHEVRONS = '<g class="chevrons"><rect width="64" height="64" fill="#2b211a"/><path d="M0 16H64M0 48H64" stroke="#1d1611" stroke-width="2"/><path d="M16 0V64M48 0V64" stroke="#15131a" stroke-width="13"/><path d="M16 0V64M48 0V64" stroke="#6b5138" stroke-width="9"/><path d="M0 32H64" stroke="#15131a" stroke-width="12"/><path d="M0 32H64" stroke="#7d6043" stroke-width="8"/></g>';
/** La classe de l'ombre du comble au bout ouvert d'un toit, qui laisse voir le dedans. */
const OMBRE_DU_COMBLE = 'toit ferme ombre';
/** La largeur d'une pièce de charpente d'une ferme, en mètres. */
const BOIS_DE_FERME_M = 0.24;

/** La pièce de charpente de `a` à `b`, points (le long du bout, hauteur) du plan d'une ferme, large de `largeurM`. */
function pieceDeCharpente(a: [number, number], b: [number, number], metresParCase: number, largeurM: number): [number, number][] {
  const [dt, dh] = [(b[0] - a[0]) * metresParCase, b[1] - a[1]];
  const k = largeurM / 2 / Math.hypot(dt, dh);
  const [ot, oh] = [(-dh * k) / metresParCase, dt * k];
  return [[a[0] + ot, a[1] + oh], [b[0] + ot, b[1] + oh], [b[0] - ot, b[1] - oh], [a[0] - ot, a[1] - oh]];
}

/** La nappe `toit` est-elle un pignon : aucun pan, rien que des faces debout. */
const estUnPignon = ({ faces }: TerrainEnVue['toits'][number]): boolean =>
  faces.every(({ sommets }) => ([0, 1] as const).some((k) => sommets.every((p) => Math.abs(p[k] - sommets[0][k]) < 1e-6)));

/** Les fermes des toits `toits` : au bout ouvert (qu'aucun pignon ne ferme) et tourné vers le regard d'un toit à deux
 *  pans, l'ombre du comble, au travers de laquelle le dedans se voit, puis son entrait, son poinçon, ses contrefiches et ses arbalétriers, dans le plan des
 *  rives des deux pans. */
function fermesDesToits(toits: TerrainEnVue['toits']): { cle: string; vue: 1 | 2; axe: 0 | 1; plan: number; bas: [number, number][]; faite: [number, number] }[] {
  const pignons = toits.filter(estUnPignon).flatMap((t) => t.faces.map((f) => f.sommets));
  const fermes = new Map<string, ReturnType<typeof fermesDesToits>[number]>();
  for (const { cle, faces, vue } of toits.filter((t) => !estUnPignon(t))) {
    const sommets = faces.flatMap((f) => f.sommets);
    for (const axe of [0, 1] as const) {
      const plan = Math.max(...sommets.map((p) => p[axe]));
      for (const { sommets: rive } of faces) {
        if (!rive.every((p) => Math.abs(p[axe] - plan) < 1e-6) || Math.abs(rive[0][2] - rive[1][2]) < 1e-6) continue;
        const [bas, faite] = [rive[0], rive[1]].sort((p, q) => p[2] - q[2]).map((p): [number, number] => [p[1 - axe], p[2]]);
        if (pignons.some((m) => m.every((p) => Math.abs(p[axe] - m[0][axe]) < 1e-6 && Math.abs(p[axe] - plan) < 1) && Math.min(...m.map((p) => p[1 - axe])) < faite[0] + 1e-6 && Math.max(...m.map((p) => p[1 - axe])) > faite[0] - 1e-6)) continue;
        const lieu = [axe, plan, ...faite].map((v) => v.toFixed(3)).join();
        const ferme = fermes.get(lieu);
        if (ferme) ferme.bas.push(bas); else fermes.set(lieu, { cle, vue, axe, plan, bas: [bas], faite });
      }
    }
  }
  return [...fermes.values()].filter(({ bas, faite }) => bas.length === 2 && (bas[0][0] - faite[0]) * (bas[1][0] - faite[0]) < 0);
}

/** Les nappes de toit `toits` (`TerrainEnVue.toits`) en morceaux à trier avec ce qui se dresse sur le plateau, chacun
 *  à sa profondeur : un pan découpé par case (`decoupeParLaCase`), trié après ce que porte sa case, sauf le pan que le
 *  regard voit par-dessous, que les pans tournés vers lui couvrent (MyEdO/game#6515) et qui montre sa charpente
 *  (`CHEVRONS`) ; une face debout (rive, pignon, ferme de `fermesDesToits`)
 *  découpée case par case le long de son plus grand côté (`decoupeParLaBande`), chaque morceau à la profondeur de son
 *  milieu, couverte du dessin du mur qu'elle prolonge s'il en porte un (`appareilDeLaFace`). Un morceau passe derrière
 *  ce qui, de `dresses`, le devance (`devantLeMorceau`). Un pan porte la tuile de couverture de sa nappe, le faîtage
 *  vers le haut de la pente, un motif (`<pattern>`, `defs`) par pan qui la pose sur son plan ; teinte de sa matière,
 *  plus claire tourné vers le regard. Une face debout prend le ton de son flanc (`TONS`), une rive en pente celui du bois
 *  de charpente. Chaque morceau est voilé
 *  s'il n'est qu'exploré et hors de la zone jouable (`voile`, `voilesDuPlateau`). */
function toitsDuPlateau(toits: TerrainEnVue['toits'], dresses: readonly Dresse[], projete: (x: number, y: number, hM: number) => [number, number], metresParCase: number, profondeur: (x: number, y: number) => number,
  tuileDe: (svg: string) => string, voile: (x: number, y: number, vue: 1 | 2) => string, defs: Map<string, string>, dessins: Dessins): Debout[] {
  const morceaux: (Debout & { hautM: number })[] = [];
  const plusBas = toits.reduce((bas, t) => t.faces.reduce((b, f) => f.sommets.reduce((m, p) => Math.min(m, p[2]), b), bas), Infinity);
  const parCase = new Map<string, Dresse[]>();
  for (const d of dresses) if (d.sommetM > plusBas) for (const c of casesDeLEmprise(d.emprise)) {
    const liste = parCase.get(c);
    if (liste) liste.push(d); else parCase.set(c, [d]);
  }
  const chemin = (poly: readonly Sommet[]) => `M${poly.map(([x, y, h]) => pt(projete(x, y, h))).join('L')}Z`;
  const poser = (cle: string, vue: 1 | 2, morceau: Sommet[], [x, y]: [number, number], rang: number, remplissage: string, classe = 'toit', pignon = false) => {
    const voisins = parCase.get(`${x},${y}`);
    morceaux.push({ profondeur: voisins ? Math.min(rang, devantLeMorceau(morceau, pignon, voisins, profondeur) - RANG_DU_PORTE / 2) : rang, hautM: morceau.reduce((s, p) => s + p[2], 0) / morceau.length, cadre: cadreDesPoints(morceau.map((p) => projete(...p))), dessin: `<path class="${classe}" data-cle="${cle}" d="${chemin(morceau)}" fill="${remplissage}" stroke="${classe === OMBRE_DU_COMBLE ? 'none' : remplissage}" stroke-width=".6" stroke-linejoin="round"${voile(x, y, vue)}/>` });
  };
  /** `recul` : le rang d'une pièce derrière la dernière de sa ferme ; leurs morceaux d'une même case se trient alors tous au milieu de cette case. */
  const dresser = (cle: string, vue: 1 | 2, sommets: readonly Sommet[], axe: 0 | 1, remplissage: string, classe?: string, pignon?: boolean, recul?: number) => {
    const etendue = sommets.map((p) => p[axe]);
    for (let c = Math.round(Math.min(...etendue)); c <= Math.round(Math.max(...etendue)); c++) {
      const morceau = decoupeParLaBande(sommets, axe, c);
      if (morceau.length < 3 || Math.max(...morceau.map((p) => p[axe])) - Math.min(...morceau.map((p) => p[axe])) < 1e-6) continue;
      const [cx, cy] = [0, 1].map((k) => (recul !== undefined && k === axe ? c : morceau.reduce((s, p) => s + p[k], 0) / morceau.length));
      poser(cle, vue, morceau, [Math.round(cx), Math.round(cy)], profondeur(cx + 0.375, cy + 0.375) - (recul ?? 0), remplissage, classe, pignon);
    }
  };
  for (const toit of toits) toit.faces.forEach((face) => {
    const { cle, tuile, vue } = toit;
    const [nx, ny, nz] = normaleVersLeCiel(face.sommets, metresParCase);
    const longueur = Math.hypot(nx, ny, nz) || 1;
    if (nz / longueur < 0.3) {
      const ton: Ton = Math.abs(ny) >= Math.abs(nx) ? 'clair' : 'ombre';
      const pignon = estUnPignon(toit);
      const enPente = !pignon && Math.abs(face.sommets[0][2] - face.sommets[1][2]) > 1e-6;
      const remplissage = face.mur ? `url(#${appareilDeLaFace(face.sommets, face.mur, ton === 'ombre', projete, dessins, defs)})` : TONS[ton](enPente ? BOIS_DE_CHARPENTE : face.couleur);
      const [ex, ey] = ([0, 1] as const).map((k) => face.sommets.map((p) => p[k])).map((v) => Math.max(...v) - Math.min(...v));
      dresser(cle, vue, face.sommets, ex >= ey ? 0 : 1, remplissage, 'toit', pignon);
      return;
    }
    const surLePan = (u: number, v: number) => {
      const [x0, y0, h0] = face.sommets[0];
      const pente = Math.hypot(nx, ny);
      const [dx, dy] = pente > 1e-6 ? [nx / pente, ny / pente] : [0, 1];
      const [x, y] = [x0 - dy * u + dx * v, y0 + dx * u + dy * v];
      return projete(x, y, h0 - ((nx * (x - x0) + ny * (y - y0)) / nz) * metresParCase);
    };
    const couvrir = (genre: string, attributs: string, contenu: string) => {
      const [o, a, b] = [surLePan(0, 0), surLePan(1, 0), surLePan(0, 1)];
      const [id, motif] = definition(genre, 'pattern', ` patternUnits="userSpaceOnUse" width="64" height="64" patternTransform="matrix(${[(a[0] - o[0]) / 64, (a[1] - o[1]) / 64, (b[0] - o[0]) / 64, (b[1] - o[1]) / 64, o[0], o[1]].map((n) => +n.toFixed(4)).join(' ')})"${attributs}>${contenu}`);
      defs.set(id, motif);
      return `url(#${id})`;
    };
    const parDessous = nx + ny + (nz * TH) / HAUTEUR_D_ARETE <= 0;
    const teinte = melange(face.couleur, '#000000', Math.max(0, Math.min(0.45, 0.22 - (0.3 * (nx + ny)) / longueur)));
    const remplissage = parDessous ? couvrir('charpente', '', CHEVRONS)
      : tuile ? couvrir('pan', tonsDuMotif([melange(teinte, '#ffffff', 0.25), melange(teinte, '#000000', 0.4)], teinte), `<use href="#${tuileDe(tuile)}" width="64" height="64"/>`) : teinte;
    const xs = face.sommets.map(([x]) => x), ys = face.sommets.map(([, y]) => y);
    for (let x = Math.round(Math.min(...xs)); x <= Math.round(Math.max(...xs)); x++) for (let y = Math.round(Math.min(...ys)); y <= Math.round(Math.max(...ys)); y++) {
      const morceau = decoupeParLaCase(face.sommets, x, y);
      if (!morceau.length) continue;
      const [cx, cy] = [0, 1].map((k) => morceau.reduce((s, p) => s + p[k], 0) / morceau.length);
      poser(cle, vue, morceau, [x, y], parDessous ? profondeur(cx, cy) : profondeur(x + 0.375, y + 0.375), remplissage, parDessous ? 'toit sous-face' : 'toit');
    }
  });
  for (const { cle, vue, axe, plan, bas, faite } of fermesDesToits(toits)) {
    const [g, d] = bas;
    const le = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const [eg, ed] = [le(g, faite, 0.16), le(d, faite, 0.16)];
    const pied: [number, number] = [faite[0], eg[1] + (ed[1] - eg[1]) * ((faite[0] - eg[0]) / (ed[0] - eg[0]))];
    const bois = (a: [number, number], b: [number, number], couleur: string): [[number, number][], string] => [pieceDeCharpente(a, b, metresParCase, BOIS_DE_FERME_M), couleur];
    const ton = TONS[axe === 0 ? 'ombre' : 'clair'];
    const [clair, sombre] = [ton(melange(BOIS_DE_CHARPENTE, '#ffffff', 0.25)), ton(BOIS_DE_CHARPENTE)];
    const pieces: [[number, number][], string][] = [
      [[g, faite, d], '#17120f99'],
      bois(le(faite, pied, 0.6), le(eg, faite, 0.5), sombre), bois(le(faite, pied, 0.6), le(ed, faite, 0.5), sombre),
      bois(faite, pied, sombre), bois(eg, ed, clair), bois(g, faite, clair), bois(d, faite, clair),
    ];
    pieces.forEach(([contour, couleur], i) => dresser(cle, vue, contour.map(([t, h]): Sommet => (axe === 0 ? [plan, t, h] : [t, plan, h])), axe === 0 ? 1 : 0, couleur, i ? 'toit ferme' : OMBRE_DU_COMBLE, false, (pieces.length - i) * 1e-4));
  }
  return morceaux.sort((p, q) => p.profondeur - q.profondeur || p.hautM - q.hautM);
}

type Crete = TerrainEnVue['cretes'][number];

/** Une face de crête tournée vers le regard : son contour à l'écran, son ton et son rang de peintre dans sa crête. */
interface FaceDeCrete { face: Crete['faces'][number]; ecran: [number, number][]; ton: Ton; profondeur: number; haut: number }

/** Les faces de `crete` (`TerrainEnVue.cretes`) que le regard voit : celles dont le contour projeté (`projete`) tourne
 *  dans le sens des faces vues, leur dehors porté par leur parcours ; un dessus garde sa teinte, une face qui regarde le
 *  sud est éclairée, une face qui regarde l'est à l'ombre (`TONS`). Rangées du fond vers le regard, puis du bas vers le
 *  haut. */
function facesVuesDeLaCrete(crete: Crete, projete: (x: number, y: number, hM: number) => [number, number], metresParCase: number): FaceDeCrete[] {
  return crete.faces.flatMap((face): FaceDeCrete[] => {
    const ecran = face.sommets.map(([x, y, hM]) => projete(x, y, hM));
    let aire = 0;
    ecran.forEach((a, i) => { const b = ecran[(i + 1) % ecran.length]; aire += a[0] * b[1] - b[0] * a[1]; });
    if (aire * SENS_DES_FACES_VUES <= 1e-6) return [];
    const p = face.sommets.map(([x, y, hM]) => [x, y, hM / metresParCase]);
    const centre = [0, 1, 2].map((k) => p.reduce((s, q) => s + q[k], 0) / p.length);
    const normale = vectoriel(p[1].map((v, k) => v - p[0][k]), p[2].map((v, k) => v - p[0][k])).map(Math.abs);
    const ton: Ton = normale[2] >= Math.max(normale[0], normale[1]) ? 'dessus' : normale[1] >= normale[0] ? 'clair' : 'ombre';
    return [{ face, ecran, ton, profondeur: centre[0] + centre[1], haut: centre[2] }];
  }).sort((a, b) => a.profondeur - b.profondeur || a.haut - b.haut);
}

/** Les clés des côtés d'une face de crête : sa pièce, son ton et ses deux bouts. Deux faces qui en partagent une sont
 *  les morceaux d'un même pan, coupé à une limite de case ou joint en onglet. */
const cotesDeLaFace = ({ face: { piece, sommets }, ton }: FaceDeCrete): string[] => {
  const bouts = sommets.map((s) => s.map((v) => v.toFixed(4)).join(','));
  return bouts.map((a, i) => `${piece}|${ton}|${[a, bouts[(i + 1) % bouts.length]].sort().join('|')}`);
};

/** La crête d'appareil `appareil` dessinée de ses faces vues `vues` (`facesVuesDeLaCrete`) : chacune à sa teinte et
 *  à son ton, ses faces de parapet et de merlon couvertes de son appareil s'il en porte un (`motif`), cernée sur ses
 *  seuls côtés qui ne sont pas une `couture` avec le morceau voisin du même pan. */
function dessinDeLaCrete(appareil: string | null, vues: readonly FaceDeCrete[], motif: MotifDeLAppareil, couture: (cote: string) => boolean): string {
  return vues.map((vue) => {
    const { face: { piece, couleur }, ecran, ton } = vue;
    const d = `M${ecran.map(pt).join('L')}Z`;
    const assises = ton !== 'dessus' && (piece === 'parapet' || piece === 'merlon') ? motif(appareil, ton === 'clair' ? 'x' : 'y') : null;
    const teinte = TONS[ton](couleur);
    const cerne = cotesDeLaFace(vue).flatMap((cote, i) => (couture(cote) ? [] : [`M${pt(ecran[i])}L${pt(ecran[(i + 1) % ecran.length])}`])).join('');
    return `<g class="${piece}" data-ton="${ton}">`
      + (assises ? appareille('appareille', assises, d) : `<path d="${d}" fill="${teinte}" stroke="${teinte}" stroke-width=".6" stroke-linejoin="round"/>`)
      + (cerne && `<path class="cerne" d="${cerne}" fill="none" ${TRAIT}/>`) + '</g>';
  }).join('');
}

/** Le motif (`<pattern>`, `defs`) qui pose le dessin `mur` d'une face dressée (un pignon) sur son plan, comme sur les
 *  arêtes du mur qu'elle prolonge (`dessinPoseSurLArete`) : le pan d'un étage du repère `arete` (d'un bout à l'autre de
 *  l'arête, haut de 57,5) répété d'une case le long de la face, vers les coordonnées croissantes de la grille, et d'un
 *  étage (`HAUTEUR_D_ARETE`) en hauteur, calé sur le bord de case et l'égout de son sommet le plus bas, mis à l'ombre (`OMBRE`) si `aLOmbre`.
 *  Son id. */
function appareilDeLaFace(sommets: readonly Sommet[], mur: NonNullable<FaceEnVue['mur']>, aLOmbre: boolean,
  projete: (x: number, y: number, hM: number) => [number, number], dessins: Dessins, defs: Map<string, string>): string {
  const [x0, y0, h0] = sommets.reduce((a, b) => (b[2] < a[2] - 1e-6 || (Math.abs(b[2] - a[2]) <= 1e-6 && b[0] + b[1] < a[0] + a[1]) ? b : a));
  const [x1, y1] = sommets.reduce((a, b) => (Math.hypot(b[0] - x0, b[1] - y0) > Math.hypot(a[0] - x0, a[1] - y0) ? b : a));
  const long = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [dx, dy] = [(x1 - x0) / long, (y1 - y0) / long].map((v) => v * Math.sign((x1 - x0) + (y1 - y0) || 1));
  const o = projete(x0, y0, h0), a = projete(x0 + dx, y0 + dy, h0);
  const [id, motif] = definition('mur', 'pattern', ` patternUnits="userSpaceOnUse" width="1" height="1" patternTransform="matrix(${[a[0] - o[0], a[1] - o[1], 0, -HAUTEUR_D_ARETE, o[0], o[1]].map((n) => +n.toFixed(4)).join(' ')})"><g${variables(mur.palette)}${aLOmbre ? ` filter="url(#${OMBRE})"` : ''} transform="matrix(${+(1 / 46).toFixed(6)} ${+(1 / 115).toFixed(6)} 0 ${+(-1 / 57.5).toFixed(6)} 0.5 0)">${renvoiAuDessin(mur.svg, dessins)}</g>`);
  defs.set(id, motif);
  return id;
}

/** Le signe de l'aire à l'écran (repère y vers le bas) d'une face tournée vers le regard. */
const SENS_DES_FACES_VUES = -1;

/** L'ombre portée, couchée vers la droite comme celles des décors dessinés, d’une emprise dont `pied` donne les points au sol. */
function ombreAuPied(pied: readonly [number, number][]): string {
  const xs = pied.map(([x]) => x), ys = pied.map(([, y]) => y);
  const [gauche, droite, haut, bas] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const rx = (droite - gauche) / 2 + 3;
  return ombrePortee((gauche + droite) / 2 + rx * 0.2, (haut + bas) / 2 + 2, rx, Math.max((bas - haut) / 2 + 2, rx / 2.4));
}

/** La teinte du bois d'une caisse sans volume. */
const BOIS = '#9a7a52';

/** Un décor sans volume posé au centre (cx, cy) d'une case : une caisse isométrique. */
const volume = (cx: number, cy: number) => {
  const a = TW * 0.24, b = TH * 0.24;
  return ombrePortee(cx + a * 0.3, cy + 2, a * 1.2, b * 1.2) + boiteIsometrique(cx, cy, a, b, TH * 0.6, [TONS.dessus(BOIS), TONS.clair(BOIS), TONS.ombre(BOIS)]);
};

/** La part dont la taille d'un dessin de décor varie autour de l'échelle des figurines, d'un décor posé à l'autre. */
const VARIATION_DU_DECOR = 0.24;

/** L'échelle du dessin du décor posé `id` : celle des figurines, variée par son id dans `VARIATION_DU_DECOR`. */
const echelleDuDecor = (id: string) => ECHELLE_DES_FIGURINES * (1 + VARIATION_DU_DECOR * (hash32('decor', id) / 0x100000000 - 0.5));

/** Le cadre (`viewBox` : x, y, largeur, hauteur) du document SVG `svg`, dans son repère (`REPERES`,
 *  `src/data/schemas/grammaire/svg.ts`). */
export const cadreDuDessin = (svg: string): [number, number, number, number] => {
  const [x, y, largeur, hauteur] = /\sviewBox\s*=\s*["']([^"']+)["']/.exec(svg)![1].trim().split(/[\s,]+/).map(Number);
  return [x, y, largeur, hauteur];
};

/** Un cadre du plateau : x, y, largeur, hauteur. */
type Cadre = [number, number, number, number];

/** Ce dont les couleurs d'un décor se fondent au gris de leur clarté, puis à l'ombre, pour que les figurines s'en détachent. */
const DECOR_AU_GRIS = 0.35;
const DECOR_A_L_OMBRE = 0.2;

/** Le dessin `svg` d'un décor, ses couleurs en retrait de celles des figurines. */
const enRetrait = (svg: string): string => svg.replace(/#(?:[\da-f]{6}|[\da-f]{3})\b/gi, (couleur) => {
  const plein = couleur.length === 4 ? `#${[...couleur.slice(1)].map((c) => c + c).join('')}` : couleur;
  const [rouge, vert, bleu] = [1, 3, 5].map((k) => parseInt(plein.slice(k, k + 2), 16));
  const gris = Math.round(0.3 * rouge + 0.59 * vert + 0.11 * bleu).toString(16).padStart(2, '0').repeat(3);
  return melange(melange(plein, `#${gris}`, DECOR_AU_GRIS), '#000000', DECOR_A_L_OMBRE);
});

/** Le renvoi (`<use>`) au dessin `svg`, que `dessins` définit une fois par plateau dans le cadre de son repère (`cadreDuDessin`), passé par `teint`. */
function renvoiAuDessin(svg: string, dessins: Dessins, teint: (svg: string) => string = (dessin) => dessin): string {
  if (!dessins.has(svg)) {
    const [x, y, largeur, hauteur] = cadreDuDessin(svg);
    dessins.set(svg, definition('dessin', 'g', `>${teint(svg).replace(/^<svg\b/, `<svg x="${x}" y="${y}" width="${largeur}" height="${hauteur}"`)}`));
  }
  return `<use href="#${dessins.get(svg)![0]}"/>`;
}

/** Le décor d'id `id` (`TerrainEnVue.decors`) au dessin `dessin` posé en (cx, cy), l'ancre de sa recette, à son échelle
 *  (`echelleDuDecor`), retourné s'il le demande, sur son ombre portée à la largeur de son repère : un renvoi au dessin
 *  (`renvoiAuDessin`), ses couleurs en retrait (`enRetrait`) s'il n'est pas `vif`. */
const dessinDuDecor = (id: string, { svg, miroir }: { svg: string; miroir: boolean }, vif: boolean, cx: number, cy: number, dessins: Dessins) => {
  const largeur = cadreDuDessin(svg)[2];
  const k = +echelleDuDecor(id).toFixed(4);
  return `<g transform="translate(${+cx.toFixed(2)},${+cy.toFixed(2)}) scale(${miroir ? -k : k},${k})">${ombrePortee(6, 3, 24 * largeur / 180, 9 * largeur / 180)}${renvoiAuDessin(svg, dessins, vif ? undefined : enRetrait)}</g>`;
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
const COEUR_D_UNE_LUEUR = 0.65;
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

/** La demi-largeur et la demi-hauteur de la case de 92 px pour laquelle se dessinent les marques du sol,
 *  les décors dessinés et les figurines (`ECHELLE_DES_FIGURINES`). */
export const DEMI_CASE_DESSINEE = [46, 23] as const;
const [A, B] = DEMI_CASE_DESSINEE;

/** La part de vert d'une teinte, de 0 à 1 : l'herbe pousse où le sol est vert. */
const verdure = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(0, Math.min(1, (g - Math.max(r, b)) / 40));
};

/** Le tapis des cases à tuile posées au sol : leurs contours de même peinture ne font qu'un tracé, car un navigateur
 *  garde une copie de la tuile pour chaque élément qu'elle peint. */
interface Tapis {
  /** Pose le contour `d` à sa `peinture`, montré à la part `opacite`. */
  poser(d: string, peinture: string, opacite: number): void;
  /** Le tapis dessiné, puis la pénombre où il se perd. */
  dessin(): string;
}

/** Le tapis d'un plateau à la pénombre `penombre`, étendue sous lui. */
function tapisDuSol(penombre: string): Tapis {
  const [contours, perdus] = [new Map<string, string>(), new Map<number, string>()];
  const ajouter = <C>(a: Map<C, string>, cle: C, d: string) => a.set(cle, (a.get(cle) ?? '') + d);
  return {
    poser: (d, peinture, opacite) => {
      ajouter(contours, peinture, d);
      const part = +(1 - opacite).toFixed(2);
      if (part > 0) ajouter(perdus, part, d);
    },
    dessin: () => [...contours].map(([peinture, d]) => `<path class="tapis" d="${d}" ${peinture}/>`).join('')
      + [...perdus].map(([part, d]) => `<path class="perdu" d="${d}" fill="${penombre}" opacity="${part}"/>`).join(''),
  };
}

/** Les pas de teinte d'un sol à tuile entre ses deux tons : les cases d'un même pas partagent leur pavage. */
const PAS_DE_TEINTE = 16;

/** Le sol `c` de la case au centre (cx, cy), tiré de sa place (x, y), son contour `d` aux attributs `attributs`, et son
 *  fond (`fond`, la peinture de son contour, qu'une face de son dessus reprend) : sa
 *  teinte entre les deux tons de son terrain, son joint, et ses marques à l'échelle `k` de la case, le tout dans
 *  `brins` pour les touffes : un sol bâti se fend et se partage en dalles, un sol naturel se marque de traces et de
 *  cailloux, et se couvre d'herbe d'autant plus qu'il est vert, fleuri s'il l'est tout à fait. Un sol à tuile de dessus
 *  (`dessus`, son pavage `PavageDuDessus`) s'en couvre sous son joint, sans autre marque ; au sol, c'est le `tapis` qui
 *  le peint à son `opacite`, et `sol` n'en garde que le contour à presser. */
function solDeLaCase(c: SolDessine, x: number, y: number, cx: number, cy: number, k: number, d: string, attributs: string, opacite: number, dessus: PavageDuDessus | null, tapis: Tapis | null): { sol: string; brins: string; fond: string } {
  const voile = opacite < 1 ? ` opacity="${+opacite.toFixed(3)}"` : '';
  const r = hasard(((x + 1) * 73856093) ^ ((y + 1) * 19349663));
  const [clair, sombre] = c.teintes;
  const joint = melange(sombre, '#000000', 0.45);
  const q = (dx: number, dy: number) => `${(cx + dx * k).toFixed(1)},${(cy + dy * k).toFixed(1)}`;
  const part = r();
  if (dessus) {
    const fond = `url(#${dessus(c.teintes, melange(clair, sombre, Math.round(part * PAS_DE_TEINTE) / PAS_DE_TEINTE), [[cx, cy - TH / 2], [cx + TW / 2, cy], [cx - TW / 2, cy]])})`;
    const peinture = `fill="${fond}" stroke="${joint}" stroke-width="${c.bati ? 1.1 : 0.7}" stroke-linejoin="round"`;
    if (!tapis) return { sol: `<path${attributs} d="${d}" ${peinture}${voile}/>`, brins: '', fond };
    tapis.poser(d, peinture, opacite);
    return { sol: `<path${attributs} d="${d}" fill="transparent"/>`, brins: '', fond };
  }
  const teinte = melange(clair, sombre, part);
  let sol = `<path${attributs} d="${d}" fill="${teinte}" stroke="${joint}" stroke-width="${c.bati ? 1.1 : 0.7}" stroke-linejoin="round"/>`;
  const marque = r(), [dx, dy] = [(r() - 0.5) * 40, (r() - 0.5) * 16], herbe = verdure(clair);
  let brins = '';
  const trace = (chemin: string, o: number) => `<path d="${chemin}" fill="none" stroke="${joint}" stroke-width="${0.9 * k}" opacity="${o}"/>`;
  if (c.bati) {
    if (marque < 0.22) sol += trace(`M${q(-A / 2, -B / 2)}L${q(A / 2, B / 2)}`, 0.8);
    else if (marque < 0.4) sol += trace(`M${q(A / 2, -B / 2)}L${q(-A / 2, B / 2)}`, 0.8);
    else if (marque < 0.5) sol += trace(`M${q(-14, -4)}L${q(-5, 1)}L${q(-8, 7)}L${q(0, 11)}`, 0.7);
    if (r() < 0.1) brins += `M${q(dx, dy)}q${2 * k},${-8 * k} ${4 * k},0q${2 * k},${-6 * k} ${4 * k},0`;
  } else {
    if (marque < 0.3) sol += trace(`M${q(-16, 2)}l${10 * k},${4 * k}M${q(4, -6)}l${9 * k},${4 * k}`, 0.45);
    else if (marque < 0.4) sol += `<ellipse cx="${cx + dx * k}" cy="${cy + dy * k}" rx="${4 * k}" ry="${2 * k}" fill="${melange(sombre, '#8a8a80', 0.5)}" stroke="${joint}" stroke-width="${0.6 * k}"/>`;
    if (r() < 0.12 + 0.43 * herbe) brins += `M${q(dx, dy)}q${1.5 * k},${-9 * k} ${3 * k},0q${2 * k},${-7 * k} ${3.5 * k},0q${k},${-5 * k} ${3 * k},0`;
    if (herbe > 0.5 && marque > 0.9) sol += `<circle cx="${cx + dx * k}" cy="${cy - dy * k}" r="${1.5 * k}" fill="#e9dcc0"/><circle cx="${cx + (dx + 5) * k}" cy="${cy + (3 - dy) * k}" r="${1.2 * k}" fill="#d79a4c"/>`;
  }
  return { sol: `<g${voile}>${sol}</g>`, brins: brins && `<path d="${brins}" fill="none" stroke="${melange(clair, '#c8d48a', 0.3)}" stroke-width="${1.2 * k}" stroke-linecap="round" opacity=".85"${voile}/>`, fond: teinte };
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

/** Un sol à dessiner : ses deux tons et s'il est bâti (`solDuTerrain`). */
type SolDessine = Pick<NonNullable<TerrainEnVue['cases'][number]>, 'teintes' | 'bati'>;

/** La part de `ecart` parcourue de 0 à `fin`, adoucie aux deux bouts (le `smoothstep` des shaders). */
const adoucie = (ecart: number, fin: number) => {
  const t = Math.max(0, Math.min(1, ecart / fin));
  return t * t * (3 - 2 * t);
};

/** La part dont la case (x, y) est perdue dans la pénombre du hors-carte de `terrain` : nulle dans sa zone jouable,
 *  pleine à `horsCarte.fonduCases` cases de son bord. */
const perdueHorsDeLaZone = ({ zoneJouable: z, horsCarte: { fonduCases } }: TerrainEnVue, x: number, y: number) =>
  adoucie(Math.hypot(Math.max(0, z.x - x - 0.5, x - (z.x + z.w - 1) - 0.5), Math.max(0, z.y - y - 0.5, y - (z.y + z.h - 1) - 0.5)), fonduCases);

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
 *  pénombre : s'il a un sol, ses cases autour de la carte, aux tons et aux marques du sol des
 *  cases, chacune voilée comme la case du bord la plus proche (absente si elle est inconnue, voilée si elle n'est
 *  qu'explorée) et perdue dans la pénombre à mesure que son centre s'éloigne de la zone jouable
 *  (`perdueHorsDeLaZone`). */
function dessinDuHorsCarte(terrain: TerrainEnVue, point: (x: number, y: number) => [number, number], dessus: (terrain: string) => PavageDuDessus | null, tapis: Tapis): string {
  const { w, h, cases, horsCarte: { sol, fonduCases } } = terrain;
  if (!sol) return '';
  const dims: Dims = { w, h };
  let s = '', brins = '';
  for (let x = -fonduCases; x < w + fonduCases; x++) for (let y = -fonduCases; y < h + fonduCases; y++) {
    const [bx, by] = [Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y))];
    const bord = cases[by * w + bx];
    const perdu = perdueHorsDeLaZone(terrain, x, y);
    if ((x === bx && y === by) || !bord || perdu >= 1) continue;
    const opacite = (1 - perdu) * (bord.vue === 1 ? VOILE_DE_L_EXPLORE : 1);
    const c = solDeLaCase(sol, x, y, ...point(x, y), ECHELLE_DES_FIGURINES, diamondPath(x, y, dims), ` class="hors-carte" data-cle="${x},${y}"`, opacite, dessus(sol.terrain), tapis);
    s += c.sol;
    brins += c.brins;
  }
  return s + brins;
}

/** Un côté de case : le pas vers sa voisine, et ses deux coins, du centre de la case. */
type CoteDeCase = readonly [dx: number, dy: number, a: [number, number], b: [number, number]];
/** Les quatre côtés d'une case, dans l'ordre de son tour. */
const COTES_DE_CASE: readonly CoteDeCase[] = [
  [0, -1, [-0.5, -0.5], [0.5, -0.5]], [1, 0, [0.5, -0.5], [0.5, 0.5]], [0, 1, [0.5, 0.5], [-0.5, 0.5]], [-1, 0, [-0.5, 0.5], [-0.5, -0.5]],
];

/** Le corps du nom d'un but, couché le long de son bord sud, en pixels. */
const CORPS_DU_NOM = 17;

/** La teinte d'un but au sol, à son camp (`TerrainEnVue.buts`), ou tenu par aucun. */
const TEINTES_DES_BUTS = { groupe: '#6fa8d8', ennemis: '#d4604c', aucun: '#f2bf3f' } as const;
/** Ce dont le bord d'un but se retire de celui de sa case, en cases. */
const RETRAIT_DU_BORD = 0.05;

/** Le plateau du terrain `terrain`, sur son hors-carte. */
export function dessinerLePlateau(terrain: TerrainEnVue): Plateau {
  const { w, h } = terrain;
  const dims: Dims = { w, h };
  const point = (x: number, y: number): [number, number] => { const c = tileCenter(x, y, dims); return [c.cx, c.cy]; };
  const [gauche, droite] = [point(-0.5 - MARGE, h - 0.5 + MARGE)[0], point(w - 0.5 + MARGE, -0.5 - MARGE)[0]];
  const [haut, bas] = [point(-0.5 - MARGE, -0.5 - MARGE)[1] - 160, point(w - 0.5 + MARGE, h - 0.5 + MARGE)[1] + 20];
  const boite = { x: gauche, y: haut, largeur: droite - gauche, hauteur: bas - haut };
  const motifs = tuilesDesMotifs(terrain.motifs, terrain.toits.flatMap(({ tuile }) => (tuile ? [tuile] : [])));
  const tapis = tapisDuSol(terrain.horsCarte.penombre);
  let s = dessinDuHorsCarte(terrain, point, motifs.dessus, tapis);
  const pixelsParMetre = HAUTEUR_D_ARETE / terrain.metresParCase;
  const appareils = appareilsDuPlateau(terrain.appareils, point(0, 0), pixelsParMetre, terrain.metresParCase);
  const projete = (x: number, y: number, hM: number): [number, number] => { const [px, py] = point(x, y); return [px, py - hM * pixelsParMetre]; };
  const voiles = voilesDuPlateau(terrain.horsCarte.penombre);
  const voileDuDresse = (x: number, y: number, vue: 1 | 2) => voiles.voile((vue === 1 ? VOILE_DE_L_EXPLORE : 1) * (1 - perdueHorsDeLaZone(terrain, x, y)));
  const poseeA = (leve: number, x: number, y: number) => `${leve > 0 ? ` transform="translate(0,${-leve})"` : ''}${voileDuDresse(x, y, 2)}`;
  const lueurs = lueursDuPlateau(terrain, point);
  const blocs: Debout[] = [];
  const dresses: Dresse[] = [];
  let brins = '';
  const zone = terrain.zoneJouable;
  /** Le sommet, sous le plafond `hM`, de ce qui se dresse plein en (x, y). */
  const massif = (x: number, y: number, hM: number): number => {
    let v = x < 0 || y < 0 ? null : terrain.cases[y * w + x];
    while (v && v.piedM > hM) v = v.sous;
    return v && !v.pente ? v.hauteurM : -Infinity;
  };
  /** L'ombre que portent sur la case (x, y), à la hauteur `hM`, les masses qui la dominent, et la lumière qu'elle prend de sa hauteur. */
  const jourDeLaCase = (x: number, y: number, hM: number, contour: string): string => {
    const [cx, cy] = point(x, y);
    const [nord, est, sud, ouest]: [number, number][] = [[cx, cy - TH / 2], [cx + TW / 2, cy], [cx, cy + TH / 2], [cx - TW / 2, cy]];
    const bande = (a: [number, number], b: [number, number], c: [number, number], d: [number, number], o: number) => `<path class="ombre-du-massif" d="M${pt(a)}L${pt(b)}L${pt(entre(b, c, LARGEUR_DE_L_OMBRE))}L${pt(entre(a, d, LARGEUR_DE_L_OMBRE))}Z" fill="#000" opacity="${o}" pointer-events="none"/>`;
    const lumiere = Math.min(LUMIERE_MAXIMALE, Math.max(0, hM) * LUMIERE_PAR_METRE);
    return (lumiere > 0 ? `<path class="jour" d="${contour}" fill="#ffe8bf" opacity="${+lumiere.toFixed(3)}" pointer-events="none"/>` : '')
      + (massif(x - 1, y, hM) - hM > DOMINATION_M ? bande(nord, ouest, sud, est, 0.34) : '')
      + (massif(x, y - 1, hM) - hM > DOMINATION_M ? bande(nord, est, sud, ouest, 0.2) : '');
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
  /** Par case d'un but, sa marque au sol : sa teinte hachurée, et son bord en retrait de la case. */
  const buts = new Map<string, string>();
  for (const { cases, camp, nom } of terrain.buts) {
    const du = new Set(cases.map(([x, y]) => `${x},${y}`));
    const teinte = TEINTES_DES_BUTS[camp ?? 'aucun'];
    const [hachure, motif] = definition('hachure', 'pattern', ` patternUnits="userSpaceOnUse" width="16" height="16" patternTransform="skewY(-26.57)"><rect width="16" height="6" fill="${teinte}"/>`);
    hachures.set(hachure, motif);
    for (const [x, y, z] of cases) {
      const borde = COTES_DE_CASE.map(([vx, vy]) => !du.has(`${x + vx},${y + vy}`));
      const bord = COTES_DE_CASE.map(([dx, dy, a, b], k) => {
        if (!borde[k]) return '';
        const [avant, apres] = [COTES_DE_CASE[(k + 3) % 4], COTES_DE_CASE[(k + 1) % 4]];
        const [ra, rb] = [borde[(k + 3) % 4] ? RETRAIT_DU_BORD : 0, borde[(k + 1) % 4] ? RETRAIT_DU_BORD : 0];
        const au = ([cx, cy]: readonly [number, number], [vx, vy]: CoteDeCase, recul: number) => pt(point(x + cx - dx * RETRAIT_DU_BORD - vx * recul, y + cy - dy * RETRAIT_DU_BORD - vy * recul));
        return `M${au(a, avant, ra)}L${au(b, apres, rb)}`;
      }).join('');
      const losange = diamondPath(x, y, dims);
      const cle = cleDeLaCase(x, y, z);
      buts.set(cle, `${buts.get(cle) ?? ''}<g class="but" data-camp="${camp ?? ''}" data-cle="${cle}" pointer-events="none"><path d="${losange}" fill="${teinte}" fill-opacity=".16"/><path d="${losange}" fill="url(#${hachure})" fill-opacity=".3"/>${bord && `<path d="${bord}" fill="none" stroke="#120d08" stroke-width="7" stroke-opacity=".7"/><path d="${bord}" fill="none" stroke="${teinte}" stroke-width="4" stroke-linecap="square"/>`}</g>`);
    }
    if (nom !== null && cases.length) {
      const rive = Math.max(...cases.map(([, y]) => y));
      const bout = cases.filter(([, y]) => y === rive);
      const [bx, , bz] = bout[0];
      const [mx, my] = projete((Math.min(...bout.map(([x]) => x)) + Math.max(...bout.map(([x]) => x))) / 2, rive + 0.5, Math.max(0, terrain.hauteursParCouche[bz][rive * w + bx]));
      noms += `<text class="nom-du-but" transform="matrix(1,${TH / TW},0,1,${mx},${my})" y="${CORPS_DU_NOM}" text-anchor="middle" font-size="${CORPS_DU_NOM}" fill="${teinte}" stroke="#120d08" stroke-width="5" paint-order="stroke" pointer-events="none">${esc(nom)}</text>`;
    }
  }
  const prendre = (cle: string): string => { const but = buts.get(cle) ?? ''; buts.delete(cle); return but; };
  const dessinerLaCase = (c: CaseEnVue, x: number, y: number): void => {
    if (c.sous) dessinerLaCase(c.sous, x, y);
    const genre = x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h ? 'case' : 'hors-zone';
    const cle = cleDeLaCase(x, y, c.z);
    const attributs = ` class="${genre}" data-cle="${cle}"`;
    const [cx, cy] = point(x, y);
    const losange = diamondPath(x, y, dims);
    if (c.hauteurM <= 0 && !c.pente) {
      const opacite = (c.vue === 1 ? VOILE_DE_L_EXPLORE : 1) * (1 - perdueHorsDeLaZone(terrain, x, y));
      const sol = solDeLaCase(c, x, y, cx, cy, ECHELLE_DES_FIGURINES, losange, attributs, opacite, motifs.dessus(c.terrain), c.navire ? null : tapis);
      s += aBord(c.navire, sol.sol + jourDeLaCase(x, y, c.hauteurM, losange));
      brins += sol.brins;
      return;
    }
    const voile = voileDuDresse(x, y, c.vue);
    const dallage = c.dalle === false ? null : appareils.motif(c.appareil, 'dessus');
    const [haut, pied] = [c.hauteurM * pixelsParMetre, Math.max(0, c.piedM) * pixelsParMetre];
    const leve = (px: number, py: number, hM: number): [number, number] => projete(px, py, hM - c.hauteurM);
    const rompus = boutsRompus(c, x, y);
    const dessus = c.pente ? contourDuDessus(c.pente, x, y, leve) : rompus ? `M${rompus.contour.map(pt).join('L')}Z` : losange;
    const sol = solDeLaCase(c, x, y, cx, cy, ECHELLE_DES_FIGURINES, dessus, attributs, 1, dallage ? () => dallage : motifs.dessus(c.terrain), null);
    const ombre = c.sous && c.piedM > c.sous.hauteurM ? `<path class="ombre-du-surplomb" d="${losange}" transform="translate(0,${-Math.max(0, c.sous.hauteurM) * pixelsParMetre})" fill="#000" opacity=".5" pointer-events="none"/>` : '';
    const flancsEnPente = c.pente && flancsDeLaPente(c.pente, x, y, Math.max(0, c.piedM), projete);
    const sommet = flancsEnPente ? flancsEnPente.sommet * pixelsParMetre : haut;
    const auCoin = (v: CaseEnVue | null | undefined, cote: 'N' | 'O', bout: 'debut' | 'fin') => {
      const bord = v?.pente?.bords[cote];
      return v ? (bord ? bord[bout === 'debut' ? 0 : bord.length - 1][1] : v.hauteurM) * pixelsParMetre - pied : 0;
    };
    const angle = Math.max(auCoin(y + 1 < h ? terrain.cases[(y + 1) * w + x] : null, 'N', 'fin'), auCoin(x + 1 < w ? terrain.cases[y * w + x + 1] : null, 'O', 'debut'));
    const [idDeDecoupe, decoupe] = flancsEnPente ? definition('pente', 'clipPath', `><path d="${flancsEnPente.d}"/>`) : ['', ''];
    const pans = sommet > pied ? flancs(point, x, y, pied, sommet - pied, angle, c.teintes, c.bati, motifs.flanc(c.terrain), (axe) => appareils.motif(c.appareil, axe)) : '';
    const dalle = haut - pied;
    const [idDuBout, bout] = rompus ? definition('bout', 'clipPath', `><g transform="translate(0,${-haut})"><path d="${dessus}"/>${rompus.contour.map((p, i, tous) => [p, tous[(i + 1) % tous.length]]).map(([p, q]) => `<path d="M${pt(p)}L${pt(q)}l0,${dalle}L${p[0]},${p[1] + dalle}Z"/>`).join('')}</g>`) : ['', ''];
    const tranches = rompus ? `<g transform="translate(0,${-haut})">${rompus.bouts.map(([p, q]) => `<path class="bout-rompu" d="M${pt(p)}L${pt(q)}l0,${dalle}L${p[0]},${p[1] + dalle}Z" fill="${melange(c.teintes[1], '#000000', 0.35)}" ${TRAIT}/>`).join('')}</g>` : '';
    const dresse = !pans ? '' : rompus
      ? `<g class="bloc" data-cle="${cle}"${voile}>${bout}<g clip-path="url(#${idDuBout})">${pans}</g>${tranches}</g>` : flancsEnPente
      ? `<g class="bloc" data-cle="${cle}"${voile}>${decoupe}<g clip-path="url(#${idDeDecoupe})">${pans}</g></g>`
      : `<g class="bloc" data-cle="${cle}"${voile}>${pans}</g>`;
    const relief = c.pente ? reliefDuDessus(c.pente, sol.fond, leve, terrain.metresParCase) : '';
    dresses.push({ emprise: [x - 0.5, y - 0.5, x + 0.5, y + 0.5], sommetM: c.hauteurM, profondeur: depth(x, y, dims) });
    blocs.push({ profondeur: depth(x, y, dims), sommetM: c.hauteurM, cadre: [cx - TW / 2, cy - TH / 2 - Math.max(haut, sommet), TW, TH + Math.max(haut, sommet) - pied], dessin: aBord(c.navire, `${ombre}${dresse}<g class="levee" transform="translate(0,${-haut})"${voile}>${sol.sol}${relief}${jourDeLaCase(x, y, c.hauteurM, dessus)}${c.pente ? '' : levres(c, x, y)}${sol.brins}${lueurs.surLeDessus(x, y, c.hauteurM, dessus)}${prendre(cle)}</g>`) });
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
  s += brins + [...buts.values()].join('')
    + `<path class="lisere" d="M${[point(x0, y0), point(x1, y0), point(x1, y1), point(x0, y1)].map(pt).join('L')}Z" fill="none" stroke="#efe2bd" stroke-opacity=".22" stroke-width="2"/>`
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
      const { dessin } = a;
      const mur = dessin?.mur ?? null;
      const pans = a.escaladee && a.piece !== 'echelle' ? paroiEscaladee(d, f, a.etages * HAUTEUR_D_ARETE, a.palette.corps ?? PIERRE_DE_LA_PAROI, hash32('paroi', a.cle)) : !dessin ? parPan((di, fi) => dessinDeLArete(a.piece, a.palette, di, fi))
        : mur === null ? dessinPoseSurLArete(dessin.piece, a.palette, d, f, dessins, a.etages)
        : parPan((di, fi, i) => dessinPoseSurLArete(i === 0 ? dessin.piece : mur, a.palette, di, fi, dessins));
      const profondeur = depth(a.milieu.x, a.milieu.y, dims);
      const [ex, ey] = [Math.abs(a.sens.x) / 2 || 1e-3, Math.abs(a.sens.y) / 2 || 1e-3];
      const sommetM = Math.max(0, a.pied) + a.etages * terrain.metresParCase;
      dresses.push({ emprise: [a.milieu.x - ex, a.milieu.y - ey, a.milieu.x + ex, a.milieu.y + ey], sommetM, profondeur });
      const pied = Math.max(0, a.pied) * pixelsParMetre;
      return { profondeur, sommetM, cadre: cadreDesPoints([d, f].map(([x, y]) => [x, y - pied] as const), a.etages * HAUTEUR_D_ARETE), dessin: aBord(a.navire, `<g class="arete" data-cle="${a.cle}" data-piece="${a.piece}"${poseeA(pied, a.milieu.x, a.milieu.y)}>${pans}</g>`) };
    }),
    ...terrain.decors.flatMap((e): Debout[] => {
      const [ax, ay] = e.dessin?.ancre ?? e.pos;
      const dessin = e.dessin ? dessinDuDecor(e.id, e.dessin, !!e.vif, ...point(ax, ay), dessins) : e.faces ? volumeDesFaces(e.faces, projete, terrain.metresParCase) : volume(...point(ax, ay));
      const [x, y] = e.pos;
      const profondeur = (e.piedM > 0 ? depth(2 * ax - x, 2 * ay - y, dims) : depth(ax, ay, dims)) + RANG_DU_PORTE;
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
        const [idDeLaTravee, travee] = definition('travee', 'clipPath', `><rect x="${+g.toFixed(2)}" y="${boite.y}" width="${+(d - g + 0.3).toFixed(2)}" height="${2 * boite.hauteur}"/>`);
        return { profondeur: Math.max(depth(tx, ty, dims), dessus) + RANG_DU_PORTE, cadre: [Math.max(g, cadre[0]), cadre[1], Math.min(d, cadre[0] + cadre[2]) - Math.max(g, cadre[0]), cadre[3]], dessin: aBord(e.navire, `<g ${pose}>${travee}<g clip-path="url(#${idDeLaTravee})">${dessin}</g></g>`) };
      });
    }),
    ...toitsDuPlateau(terrain.toits, dresses, projete, terrain.metresParCase, (x, y) => depth(x, y, dims), motifs.couverture, voileDuDresse, pans, dessins),
  ];
  s = `<rect class="penombre" x="${boite.x}" y="${boite.y}" width="${boite.largeur}" height="${boite.hauteur}" fill="${terrain.horsCarte.penombre}"/>${tapis.dessin()}${s}`;
  for (const { dessin } of debout.sort((a, b) => a.profondeur - b.profondeur)) s += `<g id="${idDuDresse(dessin)}">${dessin}</g>`;
  s += noms;
  s += voileDeLAmbiance(terrain, point(zone.x + (zone.w - 1) / 2, zone.y + (zone.h - 1) / 2), (zone.w + zone.h) * TW * RAYON_DE_L_AMBIANCE, boite);
  const cadre = [point(x0, y0), point(x1, y0), point(x1, y1), point(x0, y1)];
  const dessus = Math.min(cadre[0][1] - TETE, ...terrain.decors.flatMap((e) => {
    if (!e.dessin) return [];
    const [ax, ay] = e.dessin.ancre;
    return ax >= x0 - 1 && ax <= x1 + 1 && ay >= y0 - 1 && ay <= y1 + 1 ? [point(ax, ay)[1] + cadreDuDessin(e.dessin.svg)[1] * echelleDuDecor(e.id)] : [];
  }));
  return {
    terrain, projete, recul: RECUL_DU_PLATEAU, boite,
    svg: `<svg class="plateau-sol" viewBox="${boite.x} ${boite.y} ${boite.largeur} ${boite.hauteur}" width="${boite.largeur}" height="${boite.hauteur}" style="left:${boite.x}px;top:${boite.y}px" aria-hidden="true"><defs><filter id="${FLOU}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2"/></filter><filter id="${OMBRE}"><feComponentTransfer><feFuncR type="linear" slope="${PENTE_DE_L_OMBRE}"/><feFuncG type="linear" slope="${PENTE_DE_L_OMBRE}"/><feFuncB type="linear" slope="${PENTE_DE_L_OMBRE}"/></feComponentTransfer></filter>${motifs.defs()}${appareils.defs()}${voiles.defs()}${[...pans.values()].join('')}${[...hachures.values()].join('')}${[...dessins.values()].map(([, element]) => element).join('')}</defs>${s}</svg>`,
    cadrage: { x: cadre[3][0] - TW / 2, y: dessus, largeur: cadre[1][0] - cadre[3][0] + TW, hauteur: cadre[2][1] + TH - dessus },
    centre: (x, y, n, z) => {
      const [px, py] = point(x + (n - 1) / 2, y + (n - 1) / 2);
      return [px, py - Math.max(0, terrain.hauteursParCouche[z][y * w + x]) * pixelsParMetre];
    },
    pied: (x, y, n) => point(x + (n - 1) / 2, y + (n - 1) / 2),
    devant: (x, y, n, z, { x: bx, y: by, largeur, hauteur }) => {
      const rang = depth(x + n - 1, y + n - 1, dims) + RANG_DU_PORTE;
      const piedM = terrain.hauteursParCouche[z][y * w + x];
      return debout.flatMap(({ dessin, profondeur, mince, sommetM = Infinity, cadre: [cx, cy, l, h] }) => (
        !mince && profondeur > rang && sommetM > piedM && cx < bx + largeur && cx + l > bx && cy < by + hauteur && cy + h > by ? [`<use href="#${idDuDresse(dessin)}"/>`] : [])).join('');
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
/** De combien de mètres une masse domine une case pour y porter son ombre. */
const DOMINATION_M = 1;
/** La part de case que couvre l'ombre au pied d'une masse. */
const LARGEUR_DE_L_OMBRE = 0.4;

/** Ce dont un montant se retire d'un bout rompu, en cases. */
const RETRAIT_DU_MONTANT = 0.5;

/** La demi-largeur à l'écran d'un montant, en pixels. */
const DEMI_MONTANT = 6;

/** Un montant de sa tête `a` à son pied `b`, carré, ses deux flancs vus à leur ton. */
function dessinDuMontant([x, haut]: [number, number], [, bas]: [number, number], couleur: string): string {
  const flanc = (cote: number, ton: Ton) => `<path d="M${x},${haut}L${x + cote},${haut - DEMI_MONTANT / 2}V${bas - DEMI_MONTANT / 2}L${x},${bas}Z" fill="${TONS[ton](couleur)}" ${TRAIT}/>`;
  return flanc(-DEMI_MONTANT, 'clair') + flanc(DEMI_MONTANT, 'ombre');
}

/** L'id, au `<svg>` du plateau, de la pièce dressée que peint `dessin` (`Debout`). */
const idDuDresse = (dessin: string) => `plateau-debout-${hash32(dessin).toString(36)}`;

/** Le rayon du socle d'une figurine (`figurine`), à l'échelle 1. */
const RAYON_DU_SOCLE = 24;
/** Les pixels d'un mètre de la ville vue de haut : ce socle y a le rayon d'un corps de Taille Moyenne (`sizes.json::rayonM`). */
const PIXELS_D_UN_METRE = (RAYON_DU_SOCLE * ECHELLE_DES_FIGURINES) / 0.36;
/** Ce que la fenêtre de la ville déborde les pions qu'elle vient de cadrer, et l'écart au bord qu'elle leur garde ensuite. */
const ABORDS = 12 * PIXELS_D_UN_METRE;
const BORD_GARDE = 4 * PIXELS_D_UN_METRE;

/** Les zones des portées du tour (`porteesDuTour`), de celle du dessous à celle du dessus. */
const ORDRE_DES_ZONES = ['course', 'marche', 'intention'];
/** L'épaisseur du trait (unités du plan) qui joint deux parts voisines d'une portée. */
const JOINT_DES_PARTS = 0.04;
/** Ce que le voile déborde le cadrage : plus que la fenêtre n'en montre au plus loin. */
const DEBORD_DU_VOILE = 100 * PIXELS_D_UN_METRE;
/** Les calques du sol d'un combat sans cases, sous les pions : le voile, les nappes et les portées, puis la visée du curseur ; ses mots au-dessus d'eux. */
export const CALQUES_DU_SOL = '<svg class="sol-libre" aria-hidden="true"><defs><clipPath id="sol-eclaire"><path/></clipPath><mask id="sol-vu" maskUnits="userSpaceOnUse"><rect class="fenetre" fill="#fff"/><path class="vu"/><path class="vu-eclaire" clip-path="url(#sol-eclaire)"/></mask></defs><rect class="voile fenetre" mask="url(#sol-vu)" visibility="hidden"/><g class="nappes"/><g class="portees"/></svg><svg class="visee-au-sol" aria-hidden="true"/><div class="mots-de-la-visee" role="status"></div>';

/** La ville 3D d'un terrain libre (`TerrainEnVue.libre`), vue à la verticale et coupée à l'étage de l'actif, à la rue avant
 *  qu'aucun ne soit en vue. MyEdO/game#7456 */
export function villeVueDeHaut(terrain: TerrainEnVue): SolDuCombat {
  const k = terrain.metresParCase * PIXELS_D_UN_METRE;
  let coupe: PlaceEnVue | null = null;
  let vue: Boite | null = null;
  let racine: HTMLElement | null = null;
  let immersion: ImmersionMontee | null = null;
  const regarder = () => {
    if (!immersion || !vue) return;
    const centre = { x: (vue.x + vue.largeur / 2) / k, y: (vue.y + vue.hauteur / 2) / k };
    const [x, y, z] = coupe ?? [centre.x, centre.y, 0];
    immersion.plonger(centre, vue.hauteur / PIXELS_D_UN_METRE, { x, y, z });
  };
  const auPlan = (z: number) => Math.abs(z - (coupe?.[2] ?? 0)) < 1;
  const trace = (points: readonly { x: number; y: number }[], clos = false) => (points.length ? `M${points.map((p) => `${+(p.x * k).toFixed(1)} ${+(p.y * k).toFixed(1)}`).join('L')}${clos ? 'Z' : ''}` : '');
  const surface = (contours: readonly (readonly { x: number; y: number }[])[]) => contours.map((c) => trace(c, true)).join('');
  const fenetre = () => {
    const { x, y, largeur, hauteur } = sol.cadrage;
    return { x: x - DEBORD_DU_VOILE, y: y - DEBORD_DU_VOILE, width: largeur + 2 * DEBORD_DU_VOILE, height: hauteur + 2 * DEBORD_DU_VOILE };
  };
  /** Le voile dessiné : ce que le groupe voit, et à quel étage. */
  let voile: { sol: TerrainEnVue['sol']; z: number } | null = null;
  const libre: SolSansCase = {
    point: (px, py) => ({ x: px / k, y: py / k }),
    coupe: () => ({ x: coupe?.[0] ?? 0, y: coupe?.[1] ?? 0, z: Math.round(coupe?.[2] ?? 0) }),
    * peindre(calques) {
      const dessin = calques.querySelector('.sol-libre')!, vu = sol.terrain.sol!, { z } = libre.coupe();
      dessin.querySelector('.nappes')!.innerHTML = vu.nappes.filter((n) => auPlan(n.z)).map((n) => `<path class="${n.couleur ? 'nappe' : 'nappe menace'}" d="${trace(n.contour, true)}"${n.couleur ? ` style="color:${n.couleur}"` : ''}/>`).join('');
      for (const rect of dessin.querySelectorAll('.fenetre')) for (const [nom, valeur] of Object.entries(fenetre())) rect.setAttribute(nom, String(valeur));
      if (voile?.sol === vu && voile.z === z) return;
      let [plein, eclaire, lumieres] = ['', '', ''];
      for (const part of vu.vu(z)) {
        if (!part.eclaire) plein += trace(part.contour, true);
        else {
          eclaire += trace(part.contour, true);
          lumieres = surface(part.eclaire);
        }
        yield;
      }
      dessin.querySelector('.vu')!.setAttribute('d', plein);
      dessin.querySelector('.vu-eclaire')!.setAttribute('d', eclaire);
      dessin.querySelector('#sol-eclaire > path')!.setAttribute('d', lumieres);
      const ombre = dessin.querySelector('.voile')!;
      ombre.setAttribute('fill', sol.terrain.horsCarte.penombre);
      ombre.setAttribute('fill-opacity', String(1 - VOILE_DE_L_EXPLORE));
      ombre.removeAttribute('visibility');
      voile = { sol: vu, z };
    },
    * porter(calques, tour) {
      const portees = calques.querySelector('.portees')!;
      portees.innerHTML = '';
      if (!tour) return;
      const zones = new Map<string, string>(), joint = JOINT_DES_PARTS * k;
      const boite = Object.entries(fenetre()).map(([nom, valeur]) => `${nom}="${valeur}"`).join(' ');
      const poser = () => {
        portees.innerHTML = `<defs>${[...zones].map(([zone, d]) => `<mask id="hors-de-${zone}" maskUnits="userSpaceOnUse" ${boite}><rect ${boite} fill="#fff"/><path d="${d}" stroke="#000" stroke-width="${joint}"/></mask>`).join('')}</defs>`
          + `<g class="aires">${ORDRE_DES_ZONES.flatMap((zone) => (zones.has(zone) ? [`<path class="zone-${zone}" d="${zones.get(zone)}" stroke-width="${joint}"/>`] : [])).join('')}</g>`
          + [...zones].map(([zone, d]) => `<path class="bord zone-${zone}" d="${d}" style="--joint:${joint}px" mask="url(#hors-de-${zone})"/>`).join('');
      };
      let [enTrain, d] = ['', ''];
      const clore = () => {
        if (!d) return;
        zones.set(enTrain, d);
        poser();
      };
      for (const { zone, contour } of tour.portees(libre.coupe())) {
        if (enTrain !== zone) {
          clore();
          [enTrain, d] = [zone, ''];
        }
        d += trace(contour, true);
        yield;
      }
      clore();
    },
    viser(calques, visee) {
      const dessin = calques.querySelector('.visee-au-sol')!, texte = calques.querySelector<HTMLElement>('.mots-de-la-visee')!;
      texte.textContent = visee?.genre === 'chemin' ? visee.mots : '';
      if (!visee) return void dessin.replaceChildren();
      if (visee.genre === 'zone') return void (dessin.innerHTML = `<path class="zone-visee${visee.valide ? '' : ' invalide'}" d="${surface(visee.contours)}"/>`);
      const { couru, reste, allure, arret } = visee, chemin = [...couru, ...reste], bout = chemin[chemin.length - 1];
      const ligne = (points: typeof couru, classe: string) => points.slice(1).map((p, i) => `<path class="${classe}${auPlan(((p.z ?? 0) + (points[i].z ?? 0)) / 2) ? '' : ' hors-plan'}" d="${trace([points[i], p])}"/>`).join('');
      dessin.innerHTML = `<g class="chemin ${allure ?? 'hors-de-portee'}">${ligne(couru, 'lisere')}${ligne(couru, 'couru')}${ligne(reste, 'reste')}`
        + (arret ? `<circle class="arret" cx="${arret.x * k}" cy="${arret.y * k}" r="${RAYON_DU_SOCLE * ECHELLE_DES_FIGURINES}"/>` : '')
        + '</g>';
      Object.assign(texte.style, { left: `${bout.x * k}px`, top: `${bout.y * k}px` });
    },
  };
  const sol: SolDuCombat = {
    terrain, recul: RECUL_DE_LA_VILLE, libre, auPlan,
    cadrage: { x: 0, y: 0, largeur: 0, hauteur: 0 },
    centre: (x, y) => [x * k, y * k],
    pied: (x, y) => [x * k, y * k],
    async monter(champ, avancer) {
      racine = document.createElement('div');
      racine.className = 'ville-du-combat';
      champ.before(racine);
      const { ouvrirLaVilleDuCombat } = await import('./immersion');
      const montee = await ouvrirLaVilleDuCombat(racine, terrain.libre!, { x: coupe?.[0] ?? 0, y: coupe?.[1] ?? 0 }, avancer);
      if (!racine) return montee.demonter();
      immersion = montee;
      montee.accorderLesPortes({ flags: sol.terrain.drapeaux! });
      regarder();
      montee.dessiner();
    },
    montrer(fenetre) {
      vue = fenetre;
      regarder();
    },
    suivre(places, actif) {
      if (actif) coupe = actif;
      regarder();
      const { x, y, largeur, hauteur } = sol.cadrage;
      if (places.every(([px, py]) => Math.min(px * k - x, x + largeur - px * k, py * k - y, y + hauteur - py * k) >= BORD_GARDE)) return;
      const bords = largeur ? [[x, y], [x + largeur, y + hauteur]] : [];
      const xs = [...places.flatMap((p) => [p[0] * k - ABORDS, p[0] * k + ABORDS]), ...bords.map((b) => b[0])];
      const ys = [...places.flatMap((p) => [p[1] * k - ABORDS, p[1] * k + ABORDS]), ...bords.map((b) => b[1])];
      const [gauche, haut] = [Math.min(...xs), Math.min(...ys)];
      sol.cadrage = { x: gauche, y: haut, largeur: Math.max(...xs) - gauche, hauteur: Math.max(...ys) - haut };
    },
    reprendre(suivant) {
      if (suivant.libre !== terrain.libre) return false;
      sol.terrain = suivant;
      immersion?.accorderLesPortes({ flags: suivant.drapeaux! });
      return true;
    },
    demonter() {
      immersion?.demonter();
      racine?.remove();
      immersion = racine = null;
    },
  };
  return sol;
}

/** Le recul d'un plateau dessiné et celui de la ville : 720 pixels de haut y montrent 20 m à l'ouverture, 36 au plus loin. */
const RECUL_DU_PLATEAU = { ouverture: 1, auPlusLoin: 0.62 };
const RECUL_DE_LA_VILLE = { ouverture: 0.55, auPlusLoin: 0.3 };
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
