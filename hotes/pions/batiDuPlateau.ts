/** Le bâti du plateau : appareils de maçonnerie, volumes, toits, charpentes et décors. */
import { HAUTEUR_D_ARETE, TH, TW } from '../../src/geometry/iso';
import { hash32 } from '../../src/lib/hash';
import { type AppareilEnVue, type FaceEnVue, type TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { hasard, melange } from '../kit/peinture';
import { contourDuPan, OMBRE_DU_FLANC, pan, pt, TONS, TRAIT, type Ton } from './pansDresses';

/** L'échelle d'une figurine (dessinée pour une case de 92 px de large) sur la case isométrique. */
export const ECHELLE_DES_FIGURINES = TW / 92;
/** Le flou des ombres portées (`ombrePortee`), défini dans le `<svg>` du plateau. */
export const FLOU = 'plateau-flou';

/** Le filtre qui met à l'ombre un dessin d'arête posé sur l'autre axe de la grille, défini dans le `<svg>` du plateau :
 *  ses tons passent de ceux du flanc éclairé à ceux du flanc à l'ombre (`TONS`). */
export const OMBRE = 'plateau-ombre';

/** Les variables CSS d'une palette (`--<emplacement>: <couleur>`), en attribut `style`. */
export const variables = (palette: Record<string, string>) => {
  const v = Object.entries(palette).map(([k, c]) => `--${k}:${c}`).join(';');
  return v && ` style="${v}"`;
};

/** Une définition `<balise>` du plateau, de contenu `contenu` (ses attributs, puis « > » et son corps) : son id et son
 *  élément. L'id se tire de tout ce contenu, puisque deux plateaux d'une même page (le fond d'un lieu sous l'écran de
 *  combat) partagent l'espace des ids : deux définitions de même id y sont identiques. */
export function definition(genre: string, balise: string, contenu: string): [id: string, element: string] {
  const id = `plateau-${genre}-${hash32(genre, contenu).toString(36)}`;
  return [id, `<${balise} id="${id}"${contenu}</${balise}>`];
}

/** Les dessins qu'un plateau renvoie (`renvoiAuDessin`), par leur `svg` : la définition de chacun (`definition`). */
export type Dessins = Map<string, [id: string, element: string]>;

/** Le pavage du dessus d'un terrain : l'id du motif (`<pattern>`) qui couvre de sa tuile, sur sa `teinte` et aux deux
 *  tons `teintes` de son terrain, une case aux coins nord, est et ouest donnés, posée au réseau des cases. */
export type PavageDuDessus = (teintes: readonly [string, string], teinte: string, coins: [n: [number, number], e: [number, number], o: [number, number]]) => string;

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
export function tuilesDesMotifs(motifs: TerrainEnVue['motifs'], couvertures: readonly string[]): {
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
export function appareilsDuPlateau(appareils: TerrainEnVue['appareils'], [ox, oy]: [number, number], pixelsParMetre: number, metresParCase: number): { defs: () => string; motif: MotifDeLAppareil } {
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
export function flancs(point: (x: number, y: number) => [number, number], x: number, y: number, pied: number, hauteur: number, angle: number, teintes: readonly [string, string], bati: boolean, flanc: PavagesDuFlanc | null, appareil: (axe: AxeDuPan) => string | null): string {
  const leveDuPied = (px: number, py: number): [number, number] => { const [qx, qy] = point(px, py); return [qx, qy - pied]; };
  const [e, sud, o] = [leveDuPied(x + 0.5, y - 0.5), leveDuPied(x + 0.5, y + 0.5), leveDuPied(x - 0.5, y + 0.5)];
  return pansDuBloc(e, sud, o, hauteur, angle, teintes, bati, flanc, appareil) + (pied > 0 ? `<path class="linteau" d="M${pt(o)}L${pt(sud)}L${pt(e)}" fill="none" stroke="#15131a" stroke-width="2.2" stroke-linejoin="round"/>` : '');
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
export const vectoriel = ([ux, uy, uz]: number[], [vx, vy, vz]: number[]) => [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];

/** Les faces `faces` d'un décor en volume, projetées (`projete`) : son ombre portée au sol, puis chaque face tournée vers
 *  le regard (`FaceEnVue`, faces orientées vers le dehors), de la plus lointaine à la plus proche, au ton de son
 *  orientation (`TONS`) : dessus si elle regarde le ciel, sinon flanc éclairé ou à l'ombre selon qu'elle regarde le
 *  sud-ouest (+y) ou le sud-est (+x). `metresParCase` met les hauteurs à l'échelle des cases. */
export function volumeDesFaces(faces: readonly FaceEnVue[], projete: (x: number, y: number, hM: number) => [number, number], metresParCase: number): string {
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
export interface Dresse { emprise: [x0: number, y0: number, x1: number, y1: number]; sommetM: number; profondeur: number }

/** L'emprise au plan et le sommet des faces `faces`. */
export function encombrement(faces: readonly Pick<FaceEnVue, 'sommets'>[]): Pick<Dresse, 'emprise' | 'sommetM'> {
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
export const RANG_DU_PORTE = 0.01;

/** Une pièce dressée du plateau : sa profondeur de tri, son dessin, ce qu'il couvre à l'écran, et si elle est trop `mince` pour cacher un pion. */
export interface Debout { profondeur: number; dessin: string; cadre: Cadre; mince?: true; sommetM?: number }

/** Le cadre des points `points` de l'écran, étendu de `marge` vers le haut. */
export function cadreDesPoints(points: readonly (readonly [number, number])[], marge = 0): Cadre {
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
export function toitsDuPlateau(toits: TerrainEnVue['toits'], dresses: readonly Dresse[], projete: (x: number, y: number, hM: number) => [number, number], metresParCase: number, profondeur: (x: number, y: number) => number,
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
export function facesVuesDeLaCrete(crete: Crete, projete: (x: number, y: number, hM: number) => [number, number], metresParCase: number): FaceDeCrete[] {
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
export const cotesDeLaFace = ({ face: { piece, sommets }, ton }: FaceDeCrete): string[] => {
  const bouts = sommets.map((s) => s.map((v) => v.toFixed(4)).join(','));
  return bouts.map((a, i) => `${piece}|${ton}|${[a, bouts[(i + 1) % bouts.length]].sort().join('|')}`);
};

/** La crête d'appareil `appareil` dessinée de ses faces vues `vues` (`facesVuesDeLaCrete`) : chacune à sa teinte et
 *  à son ton, ses faces de parapet et de merlon couvertes de son appareil s'il en porte un (`motif`), cernée sur ses
 *  seuls côtés qui ne sont pas une `couture` avec le morceau voisin du même pan. */
export function dessinDeLaCrete(appareil: string | null, vues: readonly FaceDeCrete[], motif: MotifDeLAppareil, couture: (cote: string) => boolean): string {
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
export const volume = (cx: number, cy: number) => {
  const a = TW * 0.24, b = TH * 0.24;
  return ombrePortee(cx + a * 0.3, cy + 2, a * 1.2, b * 1.2) + boiteIsometrique(cx, cy, a, b, TH * 0.6, [TONS.dessus(BOIS), TONS.clair(BOIS), TONS.ombre(BOIS)]);
};

/** La part dont la taille d'un dessin de décor varie autour de l'échelle des figurines, d'un décor posé à l'autre. */
const VARIATION_DU_DECOR = 0.24;

/** L'échelle du dessin du décor posé `id` : celle des figurines, variée par son id dans `VARIATION_DU_DECOR`. */
export const echelleDuDecor = (id: string) => ECHELLE_DES_FIGURINES * (1 + VARIATION_DU_DECOR * (hash32('decor', id) / 0x100000000 - 0.5));

/** Le cadre (`viewBox` : x, y, largeur, hauteur) du document SVG `svg`, dans son repère (`REPERES`,
 *  `src/data/schemas/grammaire/svg.ts`). */
export const cadreDuDessin = (svg: string): [number, number, number, number] => {
  const [x, y, largeur, hauteur] = /\sviewBox\s*=\s*["']([^"']+)["']/.exec(svg)![1].trim().split(/[\s,]+/).map(Number);
  return [x, y, largeur, hauteur];
};

/** Un cadre du plateau : x, y, largeur, hauteur. */
export type Cadre = [number, number, number, number];

/** Ce dont les couleurs d'un décor se fondent au gris de leur clarté, puis à l'ombre, pour que les figurines s'en détachent. */
const DECOR_AU_GRIS = 0.35;
const DECOR_A_L_OMBRE = 0.2;

/** Le dessin `svg` d'un décor, ses couleurs en retrait de celles des figurines. */
export const enRetrait = (svg: string): string => svg.replace(/#(?:[\da-f]{6}|[\da-f]{3})\b/gi, (couleur) => {
  const plein = couleur.length === 4 ? `#${[...couleur.slice(1)].map((c) => c + c).join('')}` : couleur;
  const [rouge, vert, bleu] = [1, 3, 5].map((k) => parseInt(plein.slice(k, k + 2), 16));
  const gris = Math.round(0.3 * rouge + 0.59 * vert + 0.11 * bleu).toString(16).padStart(2, '0').repeat(3);
  return melange(melange(plein, `#${gris}`, DECOR_AU_GRIS), '#000000', DECOR_A_L_OMBRE);
});

/** Le renvoi (`<use>`) au dessin `svg`, que `dessins` définit une fois par plateau dans le cadre de son repère (`cadreDuDessin`), passé par `teint`. */
export function renvoiAuDessin(svg: string, dessins: Dessins, teint: (svg: string) => string = (dessin) => dessin): string {
  if (!dessins.has(svg)) {
    const [x, y, largeur, hauteur] = cadreDuDessin(svg);
    dessins.set(svg, definition('dessin', 'g', `>${teint(svg).replace(/^<svg\b/, `<svg x="${x}" y="${y}" width="${largeur}" height="${hauteur}"`)}`));
  }
  return `<use href="#${dessins.get(svg)![0]}"/>`;
}
