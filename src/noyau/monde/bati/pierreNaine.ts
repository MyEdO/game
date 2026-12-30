/** La maçonnerie des maisons du genre `dawi`, au repère d'un côté, la rue en +z : sa pierre, sa frise à losanges et les couvre-murs de ses
 *  pignons (étude de Dawihafen). MyEdO/game#7949 */
import { patine, teinteFiltree, type AtelierDeBati, type FaceDeBati, type PieceDeBati, type PointDeBati } from './atelier';
import { hash32, seedStream } from '../../../lib/hash';
import type { Plan } from './lot';
import { poserUnePierre } from './moellons';
import type { Scene } from '../scene';

/** La pierre que prend chaque maçonnerie d'une maison naine. */
const TAILLE: Readonly<Record<string, string>> = { stone: 'pierreNaine', fieldstone: 'pierreNaine', brick: 'ashlar' };
/** Ce que chaque pierre garde de sa teinte, rouge, vert et bleu, dans le granit des nains. */
const GRANIT: Readonly<Record<string, readonly [number, number, number]>> = { ashlar: [0.5, 0.54, 0.6], pierreNaine: [0.56, 0.59, 0.64] };
const enGranit = (f: FaceDeBati): FaceDeBati => (GRANIT[f.mat] ? { ...f, ...teinteFiltree(f.lin, [...GRANIT[f.mat]]) } : f);
/** Les `pieces` de `scene`, celles des maisons naines dans leur pierre. */
export function enPierreNaine(pieces: readonly PieceDeBati[], scene: Pick<Scene, 'emprises'>): readonly PieceDeBati[] {
  const naines = new Set(scene.emprises?.flatMap(({ id, batisseur: b }) => (b?.type === 'maisonMarchande' && b.genre === 'dawi' ? [id] : [])));
  return naines.size ? pieces.map((p) => (naines.has(p.emprise) ? { ...p, faces: p.faces.map((f) => enGranit(TAILLE[f.mat] ? { ...f, mat: TAILLE[f.mat] } : f)) } : p)) : pieces;
}

const FRISE = { hauteurM: 0.44, sousLEgoutM: 0.12, saillieM: 0.07, pasM: 0.56, losangeM: 0.24, reliefM: 0.04, brinM: 0.036 } as const;
const FRISE_DU_DEDANS = { hauteurM: 0.4, listelM: 0.05, saillieM: 0.035 } as const;
const COUVRE_MUR = { epaisseurM: 0.2, largeurM: 0.52, saillieM: 0.17, deM: 0.5, pasM: 1.1 } as const;
/** Un contrefort d'angle : ce qu'il couvre du mur et ce qu'il avance, à son pied puis à sa tête, l'épaisseur de son chaperon et la hauteur de ses assises (m). */
const CONTREFORT = { pied: [0.92, 0.42], tete: [0.56, 0.24], chaperonM: 0.2, assiseM: 0.46 } as const;
/** Un pignon à pans : la largeur de ses piédroits, ce qu'il avance à son pied et à sa tête, la part de sa hauteur où naissent ses rampants, celle de sa largeur que garde sa cime. */
const PIGNON = { largeurM: 0.78, avancePiedM: 0.66, avanceTeteM: 0.46, epauleT: 0.66, cimeT: 0.3, assiseM: 0.44 } as const;
/** Un bloc de maçonnerie naine : sa longueur, la moitié de son joint, son arête rabattue et le jeu de son nez (m). */
const BLOC = { moindreM: 0.5, plusM: 1.3, joint: 0.008, chanfrein: 0.035, jeu: 0.03 } as const;
/** Les assises du pied d'un mur, chacune avancée de `saillie` (m). */
const ASSISES_DU_PIED = [{ bas: -0.4, haut: 0.42, saillie: 0.3 }, { bas: 0.42, haut: 0.82, saillie: 0.18 }, { bas: 0.82, haut: 1.12, saillie: 0.09 }] as const;
/** La pente sous laquelle le haut d'un côté est un égout, sans couvre-mur. */
const PENTE_D_EGOUT = 0.08;

/** Un losange taillé en pointe, haut de `l`, relevé de `relief` sur le nu `z` tourné vers `s`. */
export function losangeTaille(face: AtelierDeBati['face'], x: number, y: number, z: number, s: number, l: number, relief: number, teinte: number) {
  const a = l / 2 + 0.05, b = l / 2, coins = [[x, y - b], [x + s * a, y], [x, y + b], [x - s * a, y]] as const;
  coins.forEach(([u, v], k) => {
    const [U, V] = coins[(k + 1) % 4];
    face('ashlar', teinte, [[u, v, z], [U, V, z], [x, y, z + s * relief]], 0.1, 0.1);
  });
}

/** Une chaîne de losanges gravés de `g` à `d`, à la cote `y`, sur le nu `z` tourné vers `s` : deux brins qui se croisent, une pointe taillée au cœur de chaque maille. */
function losanges(atelier: Pick<AtelierDeBati, 'face' | 'rod'>, [g, d]: Plan, y: number, z: number, s: number, teinte: number, taille = 1) {
  const [pasM, losangeM, reliefM, brinM] = [FRISE.pasM, FRISE.losangeM, FRISE.reliefM, FRISE.brinM].map((m) => m * taille), n = Math.max(1, Math.round((d - g) / pasM)), pas = (d - g) / n, haut = losangeM * 0.62;
  for (let i = 0; i < n; i++) {
    const x = g + (i + 0.5) * pas, coins = [[x - pas / 2, y], [x, y + haut], [x + pas / 2, y], [x, y - haut]] as const;
    coins.forEach(([u, v], k) => { const [U, V] = coins[(k + 1) % 4]; atelier.rod([u, v, z + s * 0.012], [U, V, z + s * 0.012], brinM, 0.03, patine(teinte, k % 2 ? 0.96 : 1.06), 'ashlar'); });
    losangeTaille(atelier.face, x, y, z, s, losangeM * 0.62, reliefM, teinte);
  }
}

/** La frise d'un mur du dedans de `g` à `d`, sous le plafond `haut`, sur le nu `z` tourné vers `s`. */
export function friseDuDedans(atelier: AtelierDeBati, [g, d]: Plan, haut: number, z: number, s: number, pierre: number) {
  const { box } = atelier, { hauteurM, listelM, saillieM } = FRISE_DU_DEDANS, l = d - g, x = (g + d) / 2, y = haut - hauteurM / 2;
  if (l < 0.3) return;
  box(x, y, z, l, hauteurM, 2 * saillieM, 'pierreNaine', patine(pierre, 0.88));
  for (const v of [-1, 1]) box(x, y + v * (hauteurM - listelM) / 2, z, l, listelM, 2 * saillieM + 0.05, 'ashlar', patine(pierre, 0.98));
  losanges(atelier, [g, d], y, z + s * saillieM, s, patine(pierre, 1.04));
}

/** Les deux flancs gravés d'une nervure large de `large`, de `g` à `d` sous un plafond, son axe à la cote `y` au fil du repère courant. */
export function graverUneNervure(atelier: AtelierDeBati, pan: Plan, y: number, large: number, teinte: number) {
  if (pan[1] - pan[0] > 0.3) for (const s of [-1, 1]) losanges(atelier, pan, y, (s * large) / 2, s, patine(teinte, 1.12), 0.72);
}

/** Le bas ou le haut d'un pan de blocs : de `g` à `d`, à la cote `y`, avancé de `z` devant le mur. */
interface Quatre { g: number; d: number; y: number; z: number }

export function maconnerieNaine(atelier: AtelierDeBati) {
  const { box, face, rod } = atelier;
  /** Un bloc équarri à la masse, de la part `t0` à la part `t1` du pan qui monte de `pied` à `tete` : arêtes rabattues, nez inégal. */
  const bloc = (pied: Quatre, tete: Quatre, [t0, t1]: Plan, teinte: number, de: () => number) => {
    const { joint, chanfrein, jeu } = BLOC, au = ({ g, d, y, z }: Quatre, t: number, dx: number, dy: number, dz: number): PointDeBati => [g + (d - g) * t + dx, y + dy, z + dz];
    const coins = (retrait: number, avance: () => number) => [au(pied, t0, retrait, retrait, avance()), au(pied, t1, -retrait, retrait, avance()), au(tete, t1, -retrait, -retrait, avance()), au(tete, t0, retrait, -retrait, avance())];
    const nez = coins(joint + chanfrein, () => jeu * (de() - 0.5)), arete = coins(joint, () => -chanfrein), fond = arete.map(([x, y]): PointDeBati => [x, y, 0]);
    poserUnePierre(atelier, arete, nez, teinte, [de(), de()]);
    for (let c = 0; c < 4; c++) if (c !== 0) { const e = (c + 1) % 4; face('moellon', patine(teinte, 0.8), [fond[c], fond[e], arete[e], arete[c]], 0.5, 0.2); }
  };
  return {
    /** La frise d'un côté long de `len`, sous l'égout `h`. */
    frise(len: number, h: number, pierre: number) {
      const { hauteurM, sousLEgoutM, saillieM } = FRISE, y = h - sousLEgoutM - hauteurM / 2, clair = patine(pierre, 1.02);
      box(0, y, 0, len + 2 * saillieM, hauteurM, 2 * saillieM, 'stone', pierre);
      for (const s of [-1, 1]) box(0, y + s * (hauteurM / 2 - 0.035), 0, len + 2 * saillieM + 0.06, 0.07, 2 * saillieM + 0.07, 'ashlar', clair);
      losanges(atelier, [-len / 2, len / 2], y, saillieM, 1, clair);
    },
    /** Un contrefort taluté haut de `haut`, contre le bout `s` d'un côté de `len`, monté de blocs ; son pied entre en terre. */
    contrefort(len: number, s: -1 | 1, haut: number, pierre: number, graine: number) {
      const { pied: [L, D], tete: [l, d], chaperonM, assiseM } = CONTREFORT, bout = s * (len / 2 + 0.03), bas = -0.4, n = Math.max(2, Math.round((haut - bas) / assiseM)), de = seedStream(hash32('contrefort-nain', graine, s));
      const quatre = (y: number, retrait = 0): Quatre => {
        const t = (y - bas) / (haut - bas), large = L + (l - L) * t, [g, r] = [bout, bout - s * large].sort((p, q) => p - q);
        return { g: g + retrait, d: r - retrait, y, z: D + (d - D) * t - retrait };
      };
      for (let k = 0; k < n; k++) {
        const [y, Y] = [k, k + 1].map((i) => bas + (i * (haut - bas)) / n), coupe = s > 0 ? 0.32 + 0.1 * de() : 0.58 + 0.1 * de();
        for (const part of k % 2 ? [[0, 1]] as const : [[0, coupe], [coupe, 1]] as const) bloc(quatre(y), quatre(Y), [...part], patine(pierre, 0.86 + 0.2 * de()), de);
      }
      const [m, c] = [quatre(haut), quatre(haut)], u = [m.g - 0.05, m.d + 0.05];
      bloc({ ...m, g: u[0], d: u[1], z: m.z + 0.07 }, { ...c, g: u[0], d: u[1], y: haut + 0.12, z: c.z + 0.07 }, [0, 1], patine(pierre, 1.04), de);
      face('moellon', patine(pierre, 1.08), [[u[0], haut + 0.1, m.z + 0.05], [u[1], haut + 0.1, m.z + 0.05], [m.d, haut + 0.1 + chaperonM, 0.05], [m.g, haut + 0.1 + chaperonM, 0.05]], l, 0.3);
      for (const [x, X] of [[u[0], m.g], [u[1], m.d]]) face('moellon', patine(pierre, 0.98), [[x, haut + 0.1, 0], [x, haut + 0.1, m.z + 0.05], [X, haut + 0.1 + chaperonM, 0.05]], 0.3, 0.3);
    },
    /** Le pied d'un côté long de `len` : des assises de gros blocs inégaux, de moins en moins saillantes, qui s'ouvrent devant ce que tient `pris`. */
    pied(len: number, pris: readonly { x: number; demi: number; bas: number; haut: number }[], pierre: number, graine: number) {
      const de = seedStream(hash32('pied-nain', graine, Math.round(len * 100)));
      for (const { bas, haut, saillie } of ASSISES_DU_PIED) {
        const trous = pris.filter((p) => p.bas < haut && p.haut > bas).map((p): Plan => [p.x - p.demi, p.x + p.demi]).sort((p, q) => p[0] - q[0]);
        let depuis = -len / 2;
        for (const [g, d] of [...trous, [len / 2, len / 2] as Plan]) {
          for (let x = depuis; g - x > BLOC.moindreM;) {
            const reste = g - x, large = BLOC.moindreM + (BLOC.plusM - BLOC.moindreM) * de(), l = reste - large < BLOC.moindreM ? reste : large, z = saillie * (0.88 + 0.24 * de());
            bloc({ g: x, d: x + l, y: bas, z: z + 0.03 }, { g: x, d: x + l, y: haut, z }, [0, 1], patine(pierre, 0.84 + 0.26 * de()), de);
            x += l;
          }
          depuis = Math.max(depuis, d);
        }
      }
    },
    /** Un pignon à pans monté devant un mur, de `bas` à `haut` sur une largeur `l` : deux piédroits talutés, l'arase qui les joint à la cote `naissance`,
     *  ses rampants sous leurs dalles et le dé de sa cime. */
    pignon(x: number, z: number, l: number, [bas, haut]: Plan, naissance: number, pierre: number, graine: number) {
      const { largeurM, avancePiedM, avanceTeteM, epauleT, cimeT, assiseM } = PIGNON, de = seedStream(hash32('pignon-nain', graine)), epaule = bas + (haut - bas) * epauleT, cime = (l * cimeT) / 2;
      const nu = z + avanceTeteM, demi = (y: number) => (y <= epaule ? l / 2 : l / 2 + (cime - l / 2) * ((y - epaule) / (haut - epaule)));
      const assises = (de0: number, a: number) => { const n = Math.max(1, Math.round((a - de0) / assiseM)); return Array.from({ length: n }, (_, k): Plan => [de0 + (k * (a - de0)) / n, de0 + ((k + 1) * (a - de0)) / n]); };
      for (const [k, [y, Y]] of assises(bas - 0.3, naissance).entries()) for (const s of [-1, 1]) {
        const au = (v: number): Quatre => { const t = (v - bas + 0.3) / (naissance - bas + 0.3), [g, d] = [x + s * (l / 2 + 0.12 * (1 - t)), x + s * (l / 2 - largeurM - 0.1 * (1 - t))].sort((p, q) => p - q); return { g, d, y: v, z: z + avancePiedM + (avanceTeteM - avancePiedM) * t }; };
        for (const part of k % 2 ? [[0, 1]] as const : [[0, 0.45], [0.45, 1]] as const) bloc(au(y), au(Y), [...part], patine(pierre, 0.86 + 0.2 * de()), de);
      }
      for (const [k, [y, Y]] of [...assises(naissance, epaule), ...assises(epaule, haut)].entries()) {
        const n = Math.max(1, Math.round(demi(y) / 0.42)), decale = k % 2 ? 0.5 / n : 0, coupes = [0, ...Array.from({ length: n }, (_, i) => (i + 0.5) / n + decale).filter((t) => t > 0.08 && t < 0.92), 1];
        for (let i = 1; i < coupes.length; i++) bloc({ g: x - demi(y), d: x + demi(y), y, z: nu }, { g: x - demi(Y), d: x + demi(Y), y: Y, z: nu }, [coupes[i - 1], coupes[i]], patine(pierre, 0.86 + 0.2 * de()), de);
      }
      const tour: Plan[] = [[x - l / 2, naissance], [x - l / 2, epaule], [x - cime, haut], [x + cime, haut], [x + l / 2, epaule], [x + l / 2, naissance]];
      face('stone', patine(pierre, 0.8), tour.map(([u, v]): PointDeBati => [u, v, z - 0.02]), l, haut - naissance);
      tour.forEach(([u, v], i) => { const [U, V] = tour[(i + 1) % tour.length]; face('stone', patine(pierre, 0.8), [[u, v, z - 0.02], [U, V, z - 0.02], [U, V, nu - 0.03], [u, v, nu - 0.03]].reverse() as PointDeBati[], Math.hypot(U - u, V - v), avanceTeteM); });
      for (let i = 1; i < 4; i++) {
        const [[u, v], [U, V]] = [tour[i], tour[i + 1]], n = Math.max(1, Math.round(Math.hypot(U - u, V - v) / COUVRE_MUR.pasM)), au = (t: number): PointDeBati => [u + (U - u) * t, v + (V - v) * t + 0.07, z + avanceTeteM / 2 + 0.085];
        for (let k = 0; k < n; k++) rod(au(k / n), au((k + 0.985) / n), COUVRE_MUR.epaisseurM, avanceTeteM + 0.17, patine(pierre, 0.98 + 0.12 * de()), 'stone');
      }
      for (const [u, v, h] of [[x - l / 2, epaule, 0.44], [x + l / 2, epaule, 0.44], [x, haut, 0.36]] as const) {
        const large = u === x ? 2 * cime * 0.8 : COUVRE_MUR.deM, dx = u === x ? 0 : Math.sign(x - u) * 0.12;
        box(u + dx, v + h / 2, z + avanceTeteM / 2 + 0.1, large, h, avanceTeteM + 0.2, 'stone', patine(pierre, 1.02));
        box(u + dx, v + h + 0.04, z + avanceTeteM / 2 + 0.13, large + 0.14, 0.12, avanceTeteM + 0.26, 'ashlar', patine(pierre, 1.02));
      }
    },
    /** Les dalles qui couvrent les rampants du profil `points`, son dé à chaque pied et celui de chaque cime ; `false` si le côté n'a que son égout. */
    couvreMur(points: readonly Plan[], pierre: number): boolean {
      const { epaisseurM: e, largeurM, saillieM, deM, pasM } = COUVRE_MUR, axe = saillieM - largeurM / 2;
      const rampe = (i: number) => Math.abs(points[i][1] - points[i - 1][1]) > PENTE_D_EGOUT * (points[i][0] - points[i - 1][0]);
      if (!points.some((_, i) => i > 0 && rampe(i))) return false;
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i - 1], [X, Y] = points[i], l = Math.hypot(X - x, Y - y), n = Math.max(1, Math.round(l / pasM));
        for (let k = 0; k < n; k++) {
          const au = (t: number): [number, number, number] => [x + (X - x) * t, y + (Y - y) * t + 0.09, axe];
          rod(au(k / n), au((k + 0.985) / n), e, largeurM, patine(pierre, 0.94 + 0.12 * ((k * 7 + i * 3) % 5) / 5), 'stone');
        }
      }
      points.forEach(([x, y], i) => {
        const pied = i === 0 || i === points.length - 1, cime = !pied && points[i - 1][1] < y && points[i + 1][1] < y;
        if (!pied && !cime) return;
        const haut = cime ? 0.42 : 0.52, dx = i === 0 ? deM / 2 - 0.1 : pied ? 0.1 - deM / 2 : 0;
        box(x + dx, y + haut / 2 - 0.12, axe, deM, haut, largeurM + 0.1, 'stone', patine(pierre, 1.05));
        box(x + dx, y + haut - 0.07, axe, deM + 0.12, 0.12, largeurM + 0.22, 'ashlar', patine(pierre, 1.02));
      });
      return true;
    },
  };
}
