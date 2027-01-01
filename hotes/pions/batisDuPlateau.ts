/**
 * LES MAISONS DU PLATEAU, À L'ENCRE (MyEdO/game#5217) : chaque maison du format des villes (`TerrainEnVue.batis`) vue du
 * regard isométrique, les seules parts visibles de ses faces (`facesVues`) aux tons du plateau, tuilées, maçonnées ou
 * planchéiées à leur matière, cernées d'un trait d'autant plus fin que la pièce l'est.
 */
import { HAUTEUR_D_ARETE, tileCenter } from '../../src/geometry/iso';
import { facesVues, type FaceDressee, type SommetVu } from '../../src/geometry/facesVues';
import { hash32 } from '../../src/lib/hash';
import { batisDeLaScene, facesDuBati, type BatiEnVue, type FaceDeBatiEnVue } from '../../src/hote/batisEnVue';
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import servies from './maisonsServies.json';
import { melange } from '../kit/peinture';
import { definition, OMBRE_DU_FLANC } from './pansDresses';

type Vecteur = [number, number, number];
type Projection = (x: number, y: number, hM: number) => [number, number];

/** Le dessin d'une maison : ses définitions, son tracé, et le cadre qu'il emplit. */
export interface DessinDeBati { defs: string; trace: string; cadre: [x: number, y: number, largeur: number, hauteur: number] }

const ENCRE = '#15131a';
/** Les plumes, de la pièce la plus large à la plus fine : le côté (px) au-dessus duquel chacune trace, et sa largeur. */
const PLUMES = [[8, 0.9], [3, 0.55], [0, 0.32]] as const;
/** Le côté (px) sous lequel une nappe se peint d'une teinte, sans motif. */
const MOTIF_AU_MOINS = 5;
/** Le motif d'une matière : sa largeur et sa hauteur en mètres, ses joints dans une tuile de 64 de côté, et leur force. */
const MOTIFS: Record<string, readonly [largeurM: number, hauteurM: number, joints: string, force: number]> = (() => {
  const rangs = (n: number, pas: number, decale: number) => Array.from({ length: n }, (_, i) => {
    const [y, h] = [(64 / n) * i, 64 / n];
    return `M0 ${y}H64` + Array.from({ length: Math.ceil(64 / pas) }, (_, k) => `M${(k * pas + (i * decale) % pas) % 64} ${y}V${y + h}`).join('');
  }).join('');
  const pierre = [1.7, 1.2, 'M0 0H64M0 20H64M0 43H64M12 0V20M41 0V20M27 20V43M57 20V43M8 43V64M38 43V64', 0.5] as const;
  const planches = [1.1, 3, 'M0 0V64M21.3 0V64M42.7 0V64M8 12V30M30 40V58M52 6V20', 0.4] as const;
  return {
    roof: [1.3, 1.3, rangs(4, 16, 8), 0.5], brick: [0.9, 0.6, rangs(4, 32, 16), 0.4], stone: pierre, ashlar: pierre, fieldstone: pierre, moellon: [1.5, 1.5, 'M4 6l9 -3l8 5l-3 9l-10 2zM26 4l12 2l2 9l-9 4l-7 -7zM46 8l11 -3l5 8l-7 8l-9 -4zM8 26l10 -2l6 8l-8 8l-10 -5zM30 25l12 0l3 9l-11 5l-7 -6zM50 27l9 1l3 9l-9 5l-6 -8zM5 46l9 -3l8 6l-5 10l-11 -4zM28 45l10 -1l5 8l-9 8l-8 -6zM48 47l11 0l1 9l-8 6l-7 -7z', 0.6],
    mortar: [2.6, 2.6, 'M6 9l5 4l1 7M44 4l3 6l-2 5l4 6M24 38l6 2l3 7M52 48l-4 5M12 54l6 -2', 0.28],
    lattice: [0.3, 0.3, 'M0 0L64 64M64 0L0 64', 0.75], ivy: [0.7, 0.7, 'M4 10q8 -10 16 0q-8 12 -16 0M36 6q10 -8 16 4q-10 10 -16 -4M20 34q8 -10 16 0q-8 12 -16 0M48 40q8 -8 14 2q-8 10 -14 -2M2 54q8 -10 16 0q-8 12 -16 0M32 58q8 -8 14 2q-8 10 -14 -2', 0.8],
    vantail: [0.75, 3, 'M0 0V64M32 0V64M0 12H64M0 15H64M0 46H64M0 49H64', 0.7], worn: planches,
  };
})();

/** Les matières dont le motif se pose aussi à plat. */
const A_PLAT: ReadonlySet<string> = new Set(['worn', 'moellon']);
/** Ce que la matière d'une face change à sa couleur : le verre s'éteint, le lierre verdit. */
const TEINTES: Record<string, readonly [teinte: string, part: number]> = { lattice: ['#1d222b', 0.72], ivy: ['#3f4d2a', 0.85] };

/** La normale unitaire (en mètres) de sommets plans. */
function normaleDe(s: FaceDeBatiEnVue['sommets'], metresParCase: number): Vecteur {
  let [nx, ny, nz] = [0, 0, 0];
  s.forEach(([ax, ay, ah], i) => {
    const [bx, by, bh] = s[(i + 1) % s.length];
    nx -= (ay - by) * metresParCase * (ah + bh);
    ny -= (ah - bh) * (ax + bx) * metresParCase;
    nz -= (ax - bx) * (ay + by) * metresParCase * metresParCase;
  });
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

/** La part de noir d'une face de normale (nx, ny, nz) : nulle au ciel, celle du flanc éclairé au sud, du flanc à l'ombre à l'est. */
const noirDe = ([nx, ny, nz]: Vecteur) => (nz > 0 ? 0 : 0.6 * nz * nz) + ny * ny * (ny > 0 ? OMBRE_DU_FLANC.clair : 0.42) + nx * nx * (nx > 0 ? OMBRE_DU_FLANC.ombre : 0.1);

const arrondi = (v: number, pas: number) => (Math.round(v / pas) * pas).toFixed(2);
const pointe = ([x, y]: readonly [number, number]) => `${+x.toFixed(1)} ${+y.toFixed(1)}`;

/** Le dessin de `faces`, projetées par `projete`. */
function dessiner(faces: readonly FaceDeBatiEnVue[], projete: Projection, metresParCase: number): DessinDeBati {
  const [ox, oy] = projete(0, 0, 0), regard = (oy - projete(0, 0, 1)[1]);
  const ecran = (x: number, y: number, h: number): [number, number] => { const [px, py] = projete(x, y, h); return [px - ox, py - oy]; };
  /** Ce qu'une face montre d'elle : positif, son dehors regarde l'œil. */
  const versLOeil = ([nx, ny, nz]: Vecteur) => nx + ny + nz * 2 * (projete(1, 0, 0)[1] - oy) / regard / metresParCase;
  type Peinte = { cle: string; normale: Vecteur; recul: number; face: FaceDeBatiEnVue; fin: number };
  const peintes: Peinte[] = [], dressees: FaceDressee[] = [];
  for (const face of faces) {
    let normale = normaleDe(face.sommets, metresParCase);
    const vers = versLOeil(normale);
    if (Math.abs(vers) < 1e-3 || (face.pleine && vers < 0)) continue;
    if (vers < 0) normale = normale.map((v) => -v) as Vecteur;
    const sommets = face.sommets.map(([x, y, h]): SommetVu => [...ecran(x, y, h), x + y]);
    const [x, y, h] = face.sommets[0], recul = (normale[0] * x + normale[1] * y) * metresParCase + normale[2] * h;
    const toit = face.matiere === 'roof', tas = face.matiere === 'moellon' && normale[2] > 0.5, nappe = toit || tas || normale[2] > 0.9;
    const cle = [face.matiere, face.couleur, ...(tas ? [] : normale.map((v) => arrondi(v, nappe ? 0.5 : 0.1))), nappe ? '' : recul.toFixed(1)].join('|');
    const etendue = (k: 0 | 1) => Math.max(...sommets.map((s) => s[k])) - Math.min(...sommets.map((s) => s[k]));
    peintes.push({ cle, normale, recul, face, fin: Math.min(etendue(0), etendue(1)) });
    dressees.push({ sommets, corps: nappe ? `${face.matiere}|${face.couleur}` : cle });
  }
  const nappes = new Map<string, { peinte: Peinte; d: string; large: number }>();
  const encre = PLUMES.map(() => '');
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { rang, parts, traits } of facesVues(dressees)) {
    const peinte = peintes[rang];
    const nappe = nappes.get(peinte.cle) ?? { peinte, d: '', large: 0 };
    nappes.set(peinte.cle, nappe);
    nappe.large = Math.max(nappe.large, peinte.fin);
    for (const part of parts) {
      nappe.d += `M${part.map(pointe).join('L')}Z`;
      for (const [x, y] of part) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
    const plume = PLUMES.findIndex(([cote]) => peinte.fin >= cote);
    for (const [a, b] of traits) encre[plume] += `M${pointe(a)}L${pointe(b)}`;
  }
  const motifs = new Map<string, string>();
  const peindre = ({ normale: [nx, ny, nz], recul, face }: Peinte, large: number): string => {
    const [vers, part] = TEINTES[face.matiere] ?? ['#000000', 0];
    const teinte = melange(melange(face.couleur, vers, part), '#000000', Math.min(0.85, noirDe([nx, ny, nz])));
    const motif = MOTIFS[face.matiere], plat = Math.hypot(nx, ny);
    const couche = A_PLAT.has(face.matiere) && nz > 0.5;
    if (!motif || large < MOTIF_AU_MOINS || (plat < 0.2 && !couche)) return teinte;
    const [largeurM, hauteurM, joints, force] = motif;
    const enPlan = (v: Vecteur) => ecran(v[0] / metresParCase, v[1] / metresParCase, v[2]);
    const [u, v]: Vecteur[] = couche ? [[1, 0, 0], [0, 1, 0]] : [[-ny / plat, nx / plat, 0], [-nz * nx / plat, -nz * ny / plat, plat]];
    const [a, b, o] = [enPlan(u), enPlan(v), enPlan([nx * recul, ny * recul, nz * recul])];
    const matrice = [a[0] * largeurM / 64, a[1] * largeurM / 64, -b[0] * hauteurM / 64, -b[1] * hauteurM / 64, ...o].map((n) => +n.toFixed(3)).join(' ');
    const [id, element] = definition('matiere', 'pattern', ` patternUnits="userSpaceOnUse" width="64" height="64" patternTransform="matrix(${matrice})"><rect width="64" height="64" fill="${teinte}"/><path d="${joints}" fill="none" stroke="${ENCRE}" stroke-opacity="${force}" stroke-width="2.2"/>`);
    motifs.set(id, element);
    return `url(#${id})`;
  };
  const trace = [...nappes.values()].map(({ peinte, d, large }) => { const fond = peindre(peinte, large); return `<path d="${d}" fill="${fond}" stroke="${fond}" stroke-width=".4"/>`; }).join('')
    + encre.map((d, i) => d && `<path d="${d}" fill="none" stroke="${ENCRE}" stroke-width="${PLUMES[i][1]}" stroke-linecap="round"/>`).join('');
  return { defs: [...motifs.values()].join(''), trace, cadre: [x0, y0, x1 - x0, y1 - y0] };
}

/** L'id du dessin de `bati` aux définitions du plateau : celui de toute pose de la même maison. */
export const idDuBati = ({ emprise }: Pick<BatiEnVue, 'emprise'>) => `plateau-bati-${['', 'bis'].map((graine) => hash32(graine, jsonCanonique(emprise)).toString(36)).join('')}`;

/** Le regard du plateau autour du point (0, 0), à `metresParCase` : tous les plateaux d'une même échelle ont le même. */
const regardDuPlateau = (metresParCase: number): Projection => {
  const dims = { w: 0, h: 0 }, { cx: ox, cy: oy } = tileCenter(0, 0, dims);
  return (x, y, hM) => { const { cx, cy } = tileCenter(x, y, dims); return [cx - ox, cy - oy - (hM * HAUTEUR_D_ARETE) / metresParCase]; };
};
/** Les maisons déjà dessinées, par clé. */
type MaisonsDessinees = Pick<Map<string, DessinDeBati>, 'get' | 'set'>;
let dessinees: MaisonsDessinees = new Map();
/** Retient les maisons dessinées dans `ou` : les workers d'un lancement de la suite s'y partagent les leurs (`partageSurDisque`). MyEdO/game#8108 @internal */
export function retenirLesMaisons(ou: MaisonsDessinees): void {
  dessinees = ou;
}
/** Le dessin de la maison `bati`, autour de son ancre : celui que la page sert (`maisonsServies.json`, que `maisons-servies.mjs`
 *  emplit à sa construction), sinon fait une fois. */
export function dessinDuBati({ emprise, metresParCase }: Pick<BatiEnVue, 'emprise' | 'metresParCase'>): DessinDeBati {
  const cle = `${idDuBati({ emprise })}@${metresParCase}`, servie = (servies.maisons as Record<string, DessinDeBati | undefined>)[cle] ?? dessinees.get(cle);
  if (servie) return servie;
  const neuf = dessiner(facesDuBati(emprise, metresParCase), regardDuPlateau(metresParCase), metresParCase);
  dessinees.set(cle, neuf);
  return neuf;
}

/** Le dessin de chaque maison des `scenes`, à servir (`maisonsServies.json`). */
export const maisonsDesScenes = (scenes: readonly Parameters<typeof batisDeLaScene>[0][]): Record<string, DessinDeBati> =>
  Object.fromEntries(scenes.flatMap(batisDeLaScene).map((bati) => [`${idDuBati(bati)}@${bati.metresParCase}`, dessinDuBati(bati)]));

/** Les travées de `contour`, larges de `pas` au travers du regard (x - y, en cases) : le milieu (x + y) de son emprise sous chacune. */
export function traveesDuBati(contour: BatiEnVue['contour'], pas: number): { de: number; a: number; milieu: number }[] {
  const travers = contour.map(({ x, y }) => x - y), [g, d] = [Math.min(...travers), Math.max(...travers)];
  const n = Math.max(1, Math.round((d - g) / pas));
  return Array.from({ length: n }, (_, i) => {
    const [de, a] = [g + (d - g) * i / n, g + (d - g) * (i + 1) / n], e = (de + a) / 2;
    const coupes = contour.flatMap((p, k) => {
      const q = contour[(k + 1) % contour.length], [ep, eq] = [p.x - p.y, q.x - q.y];
      return ep > e === eq > e ? [] : [p.x + p.y + (q.x + q.y - p.x - p.y) * (e - ep) / (eq - ep)];
    });
    return { de, a, milieu: (Math.min(...coupes) + Math.max(...coupes)) / 2 };
  });
}
