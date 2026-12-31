/**
 * LE DESSIN D'UNE FIGURINE LU EN PIÈCES : le document SVG que l'hôte dessine, sans DOM, en tracés au repère du pied, chacun
 * sous la pièce qui le porte (`data-piece`, `data-parent`, `data-pivot`), le trait du visage qu'il dessine nommé (`data-visage`),
 * la corde, la crosse, le canon ou les branches d'une arme aussi (`data-arme`). MyEdO/game#7981
 */
import { boiteDe, IDENTITE, lignesDe, parLaMatrice, segmentsDe, transformes, type Boite, type Matrice, type Point, type Segment } from './trace';

/** Les traits d'une tête qui jouent : l'œil et sa paupière, sa pupille, le sourcil, la bouche et les crocs du bas, la plume d'un chapeau. */
const TRAITS_DU_VISAGE = ['oeil', 'pupille', 'sourcil', 'bouche', 'plume'] as const;
export type TraitDuVisage = (typeof TRAITS_DU_VISAGE)[number];

export type Degrade = readonly (readonly [part: number, couleur: string])[];
/** Un tracé et sa peinture. */
export interface Trace {
  segments: readonly Segment[];
  boite: Boite;
  /** L'emplacement de palette dont il est peint, `peau` ou `cheveux`. */
  matiere?: 'peau' | 'cheveux';
  /** Ce qu'il dessine d'un visage (`data-visage`). */
  visage?: TraitDuVisage;
  /** Ce qu'il dessine d'une arme de tir (`data-arme`) : la corde d'un arc, la crosse de ce qui s'épaule, le canon
   *  d'une arme de poing, que son manche ne prolonge pas, les branches d'une arbalète, en travers de son fût, et sa corde `tendue` jusqu'à la noix ; d'un fléau, sa `chaine`, dont le premier point tient au manche, et la `boule` qui y pend. */
  arme?: 'corde' | 'crosse' | 'canon' | 'branches' | 'tendue' | 'carreau' | 'chaine' | 'boule';
  fond?: string;
  /** Le dégradé de son fond, du coin haut gauche de sa boîte au coin bas droit : la part et la couleur de chaque arrêt. */
  degrade?: Degrade;
  opaciteDuFond: number;
  trait?: string;
  opaciteDuTrait: number;
  epaisseur: number;
  /** Les pleins et les vides d'un trait pointillé. */
  tirets?: readonly number[];
}
/** Une pièce : les tracés qui se suivent sous un même nom, la pièce qui la porte et le point où elle tourne. */
export interface Piece { nom: string; parent?: string; pivot: Point; traces: Trace[] }

type Attributs = Readonly<Record<string, string>>;
const attributsDe = (balise: string): Attributs => Object.fromEntries([...balise.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

/** `m` suivie de `n`, la plus proche du dessin. */
const composee = (m: Matrice, n: Matrice): Matrice => {
  const [a, b] = [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1]], [c, d] = [m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3]];
  return [a, b, c, d, ...parLaMatrice(m, n[4], n[5])];
};
const FONCTIONS: Readonly<Record<string, (v: readonly number[]) => Matrice>> = {
  translate: ([x, y = 0]) => [1, 0, 0, 1, x, y],
  scale: ([x, y = x]) => [x, 0, 0, y, 0, 0],
  rotate: ([angle, cx = 0, cy = 0]) => {
    const r = (angle * Math.PI) / 180, [c, s] = [Math.cos(r), Math.sin(r)];
    return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
  },
  matrix: (v) => v as unknown as Matrice,
};
const matriceDe = (transform = ''): Matrice =>
  [...transform.matchAll(/(\w+)\(([^)]*)\)/g)].reduce((m, [, nom, v]) => composee(m, FONCTIONS[nom](v.trim().split(/[ ,]+/).map(Number))), IDENTITE);

/** Le repère d'un `<svg>` imbriqué : son `viewBox` tenu entier et centré dans sa boîte. */
function repereImbrique({ x = '0', y = '0', width, height, viewBox }: Attributs): Matrice {
  if (!viewBox || !width || !height) return IDENTITE;
  const [vx, vy, vl, vh] = viewBox.split(/[ ,]+/).map(Number), k = Math.min(+width / vl, +height / vh);
  return [k, 0, 0, k, +x + (+width - k * vl) / 2 - k * vx, +y + (+height - k * vh) / 2 - k * vy];
}

/** Les segments d'un rectangle, d'un cercle ou d'une ellipse. */
function segmentsDeLaForme(nom: string, a: Attributs): Segment[] {
  if (nom === 'path') return segmentsDe(a.d);
  const v = (cle: string) => +(a[cle] ?? 0);
  if (nom === 'rect') return segmentsDe(`M${v('x')},${v('y')}h${v('width')}v${v('height')}h${-v('width')}Z`);
  const [rx, ry] = nom === 'circle' ? [v('r'), v('r')] : [v('rx'), v('ry')], [x, y] = [v('cx'), v('cy')];
  return segmentsDe(`M${x - rx},${y}A${rx} ${ry} 0 1 0 ${x + rx} ${y}A${rx} ${ry} 0 1 0 ${x - rx} ${y}Z`);
}

/** Ce qu'un élément hérite de ceux qui le contiennent. */
interface Contexte { matrice: Matrice; variables: Attributs; peinture: Attributs; opacite: number; visage?: TraitDuVisage; arme?: Trace['arme']; piece?: { nom: string; parent?: string; pivot: Point } }
const HERITES = ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'stroke-dasharray'];

const enSix = (couleur: string): string => (/^#\w{3}$/.test(couleur) ? couleur.replace(/\w/g, '$&$&') : couleur.replace(/^(#\w{6})\w\w$/, '$1'));
/** L'opacité que porte une couleur à huit chiffres. */
const alphaDe = (couleur = ''): number => (/^#\w{8}$/.test(couleur) ? parseInt(couleur.slice(7), 16) / 255 : 1);

/** La couleur `valeur` : une variable de palette posée, sa couleur de repli sinon ; la première d'un
 *  dégradé, qu'elle rend aussi. */
function couleurDe(valeur: string, variables: Attributs, degrades: Readonly<Record<string, Degrade>>): { couleur?: string; degrade?: Degrade } {
  const variable = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(valeur);
  if (variable) {
    const posee = variables[variable[1]];
    return couleurDe(posee && posee !== 'initial' ? posee : variable[2] ?? 'none', variables, degrades);
  }
  const url = /^url\(#([^)]+)\)$/.exec(valeur), degrade = url ? degrades[url[1]] : undefined, couleur = url ? degrade?.[0][1] : valeur;
  if (!couleur || couleur === 'none') return {};
  return { couleur: enSix(couleur), ...(degrade ? { degrade } : {}) };
}

/** Les pièces du corps (`g.corps`) de la figurine `svg`, de dessous à dessus ; `degrades` : les définitions que la page
 *  partage entre ses figurines. */
export function piecesDuDessin(svg: string, degrades = ''): Piece[] {
  const arrets: Record<string, Degrade> = Object.fromEntries([...(degrades + svg).matchAll(/<linearGradient id="([^"]+)"[^>]*>(.*?)<\/linearGradient>/g)].map(([, id, contenu]) =>
    [id, [...contenu.matchAll(/<stop([^>]*)\/>/g)].map(([, a]) => { const { offset, 'stop-color': couleur } = attributsDe(a); return [+offset, enSix(couleur)] as const; })]));
  const corps = svg.slice(svg.indexOf('<g class="corps">')), pile: Contexte[] = [{ matrice: IDENTITE, variables: {}, peinture: {}, opacite: 1 }];
  const pieces: Piece[] = [];
  let enPlume = false;
  for (const [, ferme, nom, contenu, seul] of corps.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (ferme) { pile.pop(); if (pile.length === 1) break; continue; }
    const dessus = pile[pile.length - 1], a = attributsDe(contenu);
    const matrice = composee(composee(dessus.matrice, matriceDe(a.transform)), nom === 'svg' ? repereImbrique(a) : IDENTITE);
    const contexte: Contexte = {
      matrice,
      variables: { ...dessus.variables, ...Object.fromEntries((a.style ?? '').split(';').filter((r) => r.startsWith('--')).map((r) => r.split(/:(.*)/).slice(0, 2))) },
      peinture: { ...dessus.peinture, ...Object.fromEntries(HERITES.flatMap((cle) => (a[cle] === undefined ? [] : [[cle, a[cle]]]))) },
      opacite: dessus.opacite * +(a.opacity ?? 1),
      visage: TRAITS_DU_VISAGE.find((t) => t === a['data-visage']) ?? dessus.visage,
      arme: (a['data-arme'] as Trace['arme']) ?? dessus.arme,
      piece: a['data-piece'] ? { nom: a['data-piece'], ...(a['data-parent'] ? { parent: a['data-parent'] } : {}), pivot: parLaMatrice(matrice, ...(a['data-pivot'].split(',').map(Number) as [number, number])) } : dessus.piece,
    };
    if (!seul) pile.push(contexte);
    if (!['path', 'rect', 'circle', 'ellipse'].includes(nom)) continue;
    const { variables, peinture, opacite, visage, arme, piece = { nom: 'corps', pivot: [0, 0] as Point } } = contexte;
    const { couleur: fond, degrade } = couleurDe(peinture.fill ?? '#000000', variables, arrets), { couleur: trait } = couleurDe(peinture.stroke ?? 'none', variables, arrets);
    if (!fond && !trait) continue;
    const matiere = fond ? (['peau', 'cheveux'] as const).find((m) => peinture.fill?.startsWith(`var(--${m}`)) : undefined;
    const segments = transformes(segmentsDeLaForme(nom, a), matrice);
    if (!segments.length) continue;
    const grandeur = Math.sqrt(Math.abs(matrice[0] * matrice[3] - matrice[1] * matrice[2])), tirets = trait ? (peinture['stroke-dasharray'] ?? '').split(/[ ,]+/).map(Number).filter((n) => n > 0) : [];
    if (pieces[pieces.length - 1]?.nom !== piece.nom) pieces.push({ ...piece, traces: [] });
    /** Une plume de face se reconnaît à sa teinte ; ses nervures la suivent. */
    if (fond || piece.nom !== 'tete') enPlume = piece.nom === 'tete' && !!peinture.fill?.startsWith('var(--plume');
    pieces[pieces.length - 1].traces.push({
      segments, boite: boiteDe(lignesDe(segments).flatMap((l) => l.points)), ...(visage ?? enPlume ? { visage: visage ?? 'plume' as const } : {}), ...(arme ? { arme } : {}), ...(matiere ? { matiere } : {}),
      ...(fond ? { fond } : {}), ...(degrade ? { degrade } : {}), opaciteDuFond: opacite * +(peinture['fill-opacity'] ?? 1) * alphaDe(peinture.fill),
      ...(trait ? { trait } : {}), opaciteDuTrait: opacite * +(peinture['stroke-opacity'] ?? 1) * alphaDe(peinture.stroke),
      epaisseur: +(peinture['stroke-width'] ?? 1) * grandeur, ...(tirets.length ? { tirets: tirets.map((n) => n * grandeur) } : {}),
    });
  }
  return pieces;
}
