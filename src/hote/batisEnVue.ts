/**
 * LES MAISONS D'UNE SCÈNE À CASES (MyEdO/game#5217) : chaque emprise bâtie en mètres (`Scene.emprises`, le format des
 * villes), en faces d'un dessin vu d'un seul regard. Une maison ne dépend que d'elle : deux poses d'une même ont la même
 * emprise à leur ancre près, donc le même dessin. PUR.
 */
import { auMillieme } from '../lib/auMillieme';
import type { CaseEnVue, FaceEnVue } from './formesDeLaProjection';
import {
  decoupeDOffice,
  dehorsDuBati,
  emptyScene,
  heightAt,
  porteeDe,
  sceneMetresPerTile,
  trianglesDeLaFace,
  vantauxDePorte,
  type Scene,
} from '../noyau/index';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { boiteDe } from '../geometry/indexDeBoites';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

type Emprise = NonNullable<Scene['emprises']>[number];

/** Une face de maison, son ancre à l'origine : ses sommets et sa couleur (`FaceEnVue`), et l'id de sa matière à l'atelier
 *  (`FaceDeBati.mat`) ; `pleine`, la face d'une pièce close, qui ne se voit que de son dehors. */
export interface FaceDeBatiEnVue extends Pick<FaceEnVue, 'sommets' | 'couleur'> { matiere: string; pleine: boolean }

/** Une maison : l'id de son emprise, son ancre et son contour au sol en cases continues, la hauteur du sol qui la porte, celles de
 *  ses murs et de son faîte au-dessus de lui en mètres, son emprise, sans nom, ramenée de son ancre au milieu d'une scène vide, ce qui la coupe d'office, et l'échelle de sa scène. */
export interface BatiEnVue { id: string; ancre: { x: number; y: number }; contour: { x: number; y: number }[]; solM: number; mursM: number; faiteM: number; emprise: Emprise; decoupes: Parameters<typeof dehorsDuBati>[1]['decoupes']; metresParCase: number }

/** Ce dont une maison tire son dessin, où qu'elle soit posée. */
export type MaisonSeule = Pick<BatiEnVue, 'emprise' | 'decoupes' | 'metresParCase'>;

/** Le côté (en cases) de la scène vide où une maison se bâtit seule, son ancre au milieu. */
const COTE = 60;

const enHex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
/** Le bois d'une porte qui ne dit pas sa teinte. */
const BOIS_DE_PORTE = 0x5f4029;
/** De combien (m) une porte fermée s'enfonce dans son mur. */
const RETRAIT_DE_PORTE_M = 0.04;

/** La hauteur (m) du sol le plus haut que touche le contour `contour`, son creux tenu pour plat (`hauteursParCouche`). */
const solSous = (scene: Scene, contour: Emprise['contour']) => Math.max(0, ...contour.map(({ x, y }) => heightAt(scene, Math.round(x), Math.round(y))));

/** Les maisons de `scene`. */
export function batisDeLaScene(scene: Scene, cat: Catalogue): BatiEnVue[] {
  const { x: ox, z: oz } = scene.origineDuReleve ?? { x: 0, z: 0 }, mpc = sceneMetresPerTile(scene);
  return (scene.emprises ?? []).flatMap((e): BatiEnVue[] => {
    const b = e.batisseur;
    if (!b) return [];
    const ancre = { x: auMillieme(e.contour[0].x), y: auMillieme(e.contour[0].y) }, { repere } = e;
    const [mursM, rise] = 'h' in b ? [b.h, 'rise' in b ? b.rise : 0] : [0, 0];
    return [{
      id: e.id, ancre, contour: e.contour.map(({ x, y }) => ({ x, y })), solM: solSous(scene, e.contour), mursM, faiteM: mursM + rise, metresParCase: mpc,
      decoupes: b.type === 'maisonMarchande' ? { maison: decoupeDOffice(b, cat) } : {},
      emprise: {
        ...e, id: 'maison', label: '', contour: e.contour.map(({ x, y }) => ({ x: auMillieme(x - ancre.x + COTE / 2), y: auMillieme(y - ancre.y + COTE / 2) })),
        ...(repere && { repere: { ...repere, x: auMillieme(repere.x - ox - (ancre.x - COTE / 2) * mpc), z: auMillieme(repere.z - oz - (ancre.y - COTE / 2) * mpc) } }),
      },
    }];
  });
}

/** Celles de `maisons` dont une case de la carte, large de `w` cases, est montrée : 2 vue, 1 explorée. */
export function batisConnus(maisons: readonly BatiEnVue[], w: number, cases: readonly (CaseEnVue | null)[]): (BatiEnVue & { vue: 1 | 2 })[] {
  return maisons.flatMap((b) => {
    const { x0, y0, x1, y1 } = boiteDe(b.contour);
    const vues = cases.flatMap((c, i) => { const [x, y] = [i % w, Math.floor(i / w)]; return c && x >= x0 - 0.5 && x <= x1 + 0.5 && y >= y0 - 0.5 && y <= y1 + 0.5 ? [c.vue] : []; });
    return vues.length ? [{ ...b, vue: vues.includes(2) ? 2 as const : 1 as const }] : [];
  });
}

/** Les faces de la maison `bati`, sans son dedans ni ce qui ne se voit que
 *  de près, hors les planches qui la rapiècent. */
export function facesDuBati({ emprise, decoupes, metresParCase }: MaisonSeule, cat: Catalogue = catalogueDuProcessus()): FaceDeBatiEnVue[] {
  const scene: Scene = { ...emptyScene('maison', COTE, COTE, cat), metresPerTile: metresParCase, origineDuReleve: { x: 0, z: 0 }, emprises: [emprise] };
  const poser = ([x, h, z]: readonly [number, number, number]): [number, number, number] => [x / metresParCase - COTE / 2, z / metresParCase - COTE / 2, h];
  const { pieces, portes } = dehorsDuBati(scene, { auSol: [], foyers: [], decoupes });
  const faces = pieces.flatMap((p): FaceDeBatiEnVue[] => (porteeDe(p) !== 'loin' && p.prim !== 'panel' && !(p.role === 'habillage' && p.faces[0]?.mat === 'worn') ? []
    : p.faces.map((f) => ({ sommets: f.pts.map(poser), couleur: enHex(f.hex), matiere: f.mat, pleine: p.forme === 'convexe' }))));
  const vantaux = portes.flatMap(vantauxDePorte).map((v): FaceDeBatiEnVue => {
    const [dx, dz, bas] = [v.nz * v.largeur / 2, -v.nx * v.largeur / 2, v.baseM ?? 0], [x, z] = [v.x - v.nx * RETRAIT_DE_PORTE_M, v.z - v.nz * RETRAIT_DE_PORTE_M];
    const coins = [[x - dx, bas, z - dz], [x + dx, bas, z + dz], [x + dx, bas + v.hauteur, z + dz], [x - dx, bas + v.hauteur, z - dz]] as const;
    return { sommets: coins.map(poser), couleur: enHex(v.seuil?.teinte ?? BOIS_DE_PORTE), matiere: 'vantail', pleine: false };
  });
  return [...faces, ...vantaux].flatMap(enConvexes);
}

/** La face `f` telle quelle à quatre sommets au plus, en triangles au-delà. */
const enConvexes = (f: FaceDeBatiEnVue): FaceDeBatiEnVue[] =>
  f.sommets.length <= 4 ? [f] : trianglesDeLaFace(f.sommets).map((t) => ({ ...f, sommets: t.map((k) => f.sommets[k]) }));
