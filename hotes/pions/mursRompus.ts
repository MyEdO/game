/**
 * LES MURS ROMPUS DU PLATEAU (MyEdO/game#5217) : une arête abattue garde le dessin de son mur sous une crête en dents, haute à
 * l'angle d'un mur debout, basse en son milieu, par où l'on passe ; le mur debout qu'elle touche s'écrête vers elle ; ses
 * pierres, ses briques et ses bois jonchent les cases qui la bordent, et les planchers y perdent des lames.
 */
import type { CaseEnVue, TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { hash32 } from '../../src/lib/hash';
import { carreDeLaDistanceAuSegment } from '../../src/geometry/contour';
import { hasard, melange } from '../kit/peinture';
import { definition, PIERRE_DE_LA_PAROI, pt, TRAIT } from './pansDresses';

type Arete = TerrainEnVue['aretes'][number];
type Point = [number, number];

/** Le pied d'un pan au repère des dessins d'arête, de son début à sa fin, et ce dont l'épaisseur du mur recule sa tête. */
const DEBUT: Point = [-23, -11.5], FIN: Point = [23, 11.5], EPAISSEUR: Point = [4.7, -2.35];
/** Comment casse un mur, à sa famille : ses pans par côté de case, leur largeur au tirage, l'écart de leur tête en part de la hauteur du mur ;
 *  par `assises`, la pierre se déchausse d'un rang entier ; sinon chaque pan casse en biais ; un `poteau` dépasse alors de l'un sur l'autre. */
const PIERRE = { pans: 4, largeur: [0.6, 1.4], dent: 0.09, assises: 8 }, PLANCHES = { pans: 7, largeur: [0.85, 1.15], dent: 0.13 };
const COLOMBAGE = { pans: 4, largeur: [0.6, 1.4], dent: 0.09, poteau: [0.08, 0.3] }, ENDUIT = { pans: 5, largeur: [0.35, 1.65], dent: 0.08 };
type Cassure = { pans: number; largeur: number[]; dent: number; assises?: number; poteau?: number[] };
const CASSURES: Partial<Record<NonNullable<Arete['famille']>, Cassure>> = { moellons: PIERRE, 'pierres-seches': PIERRE, colombage: COLOMBAGE, cloture: PLANCHES };
/** La largeur d'un poteau rompu, en part du côté. */
const POTEAU = 0.055;
/** La part du mur qui reste à un bout : contre un mur debout, à un angle libre, au milieu d'une brèche, et ce dont un mur debout s'écrête. */
const RESTE = { debout: [0.68, 0.97], libre: [0.1, 0.62], creux: [0.03, 0.15] } as const;
/** Les débris d'une case par brèche qui la borde, au sol et sur un plancher haut où l'on se bat, la part des cases d'un plancher haut qui y perdent des lames, celle qu'y tache la suie, et les débris d'une case au plus. */
const DEBRIS = 8, DEBRIS_A_L_ETAGE = 2.2, LAMES_PERDUES = 0.34, SUIES = 0.6, DEBRIS_AU_PLUS = 18;
/** Le poids de brèches d'où une case du sol porte un tas, et la hauteur de ce tas à l'écran. */
const TAS = 0.9, HAUTEUR_DU_TAS = [6, 13] as const;
/** La part des cases que la poussière et la terre des ruines salissent, et leur force. */
const CRASSES = 0.7, CRASSE = 0.34;
/** Ce que les maisons en ruine sèment par toute la scène, et jusqu'où, en cases, elles s'éboulent. */
const EPARS = 0.16, PORTEE_DES_MAISONS = 3.2;
/** Les gravats tombés des maisons se tassent par places : la part du terrain qui n'en a presque pas, ce qu'il y reste, et jusqu'où ils se tassent. */
const BALAYE = 0.5, RESTE_BALAYE = 0.15, TASSE = [1.2, 2.6] as const;
/** Le vide d'une fenêtre sans vitre, et ce qui tient encore de verre à ses angles, au repère du mur. */
const VIDE = '#120e0f', ECLATS_DE_VERRE = 'M-9,-28.7L-4,-26.2L-8.4,-34Z M9,-39.3L9,-30L3.4,-42Z M-9,-48.3L-5,-46.3L-9,-41Z';
/** Un décor qui commence à cette hauteur (m) au-dessus de son étage repose sur les murs. */
const SUR_LES_MURS_M = 1.6;

const tirage = (...cle: (string | number)[]) => hash32(...cle) / 0x100000000;
const entre = ([a, b]: readonly number[], t: number) => a! + (b! - a!) * t;
const rond = (v: number) => +v.toFixed(1);

/** La teinte de l'épaisseur d'un mur à la palette `palette`. */
const coeurDuMur = (palette: Arete['palette']) => melange(palette.corps ?? PIERRE_DE_LA_PAROI, '#2a221b', 0.3);

/** La hauteur du mur `svg` au-dessus de son pied, lue au bord de son dessin ; 0 s'il n'y a pas de bord. */
const hauteurs = new Map<string, number>();
function hauteurDuMur(svg: string): number {
  let h = hauteurs.get(svg);
  if (h === undefined) hauteurs.set(svg, (h = Math.max(0, ...[...svg.matchAll(/-23,(-[\d.]+)/g)].map(([, y]) => DEBUT[1] - Number(y)))));
  return h;
}

export interface MursRompus {
  /** L'arête `a` est-elle abattue, ou debout contre une qui l'est ? */
  entame(a: Arete): boolean;
  /** Ce qui reste du mur de l'arête `a` au repère de son dessin, le mur entier tracé par `mur` , quand elle est entamée. */
  dresser(a: Arete, mur: string): string;
  /** La palette de l'arête `a`, ses fenêtres sans leurs vitres quand elle est entamée ou parmi des ruines. */
  palette(a: Arete): Arete['palette'];
  /** La tranche de l'arête `a` montée de `d` à `f` sur plusieurs étages, haute de `h` à l'écran, si aucune autre ne la prolonge en `f`. */
  tranche(a: Arete, d: Point, f: Point, h: number): string;
  /** Ce qui jonche la case `c` de (x, y), `point` donnant l'écran d'un point du plan. */
  surLaCase(c: CaseEnVue, x: number, y: number, point: (x: number, y: number) => Point): string;
}

export function mursRompus({ aretes, batis, cases, decors, w }: Pick<TerrainEnVue, 'aretes' | 'batis' | 'cases' | 'decors' | 'w'>): MursRompus {
  const bouts = ({ milieu: m, sens: s, pied }: Arete) => [-1, 1].map((k) => `${rond(m.x + (k * s.x) / 2)},${rond(m.y + (k * s.y) / 2)},${rond(pied)}`);
  const estRompu = (a: Arete) => a.piece === 'breche' && !!a.dessin?.mur && hauteurDuMur(a.dessin.mur) > 0;
  const estDebout = (a: Arete) => a.piece !== 'breche' && a.piece !== 'echelle' && !a.escaladee;
  const [rompus, debout] = [estRompu, estDebout].map((dit) => new Set(aretes.filter(dit).flatMap(bouts)));
  const prolongees = new Set(aretes.filter((a) => estDebout(a) && a.etages > 1).map((a) => bouts(a)[0]!));
  const jonchees = new Map<string, { poids: number; corps: Set<string> }>();
  const joncher = (x: number, y: number, z: number, poids: number, corps: string) => {
    const cle = `${x},${y},${z}`, la = jonchees.get(cle) ?? { poids: 0, corps: new Set<string>() };
    la.poids += poids;
    la.corps.add(corps);
    jonchees.set(cle, la);
  };
  for (const a of aretes) if (estRompu(a)) for (const { x, y, z } of a.cases) for (const [dx, dy, poids] of [[0, 0, 1], [1, 0, 0.3], [-1, 0, 0.3], [0, 1, 0.3], [0, -1, 0.3]])
    joncher(x + dx, y + dy, z, poids, a.palette.corps ?? PIERRE_DE_LA_PAROI);
  const ecroulees = batis.filter(({ emprise: { batisseur: b } }) => b && 'ruine' in b && b.ruine).map((b) => b.contour);
  /** Ce qu'il tombe des maisons en ruine sur le sol `c` de (x, y). */
  const desMaisons = ({ sous }: CaseEnVue, x: number, y: number) => {
    if (!ecroulees.length || sous) return 0;
    const loin = Math.sqrt(Math.min(...ecroulees.flatMap((c) => c.map((p, i) => carreDeLaDistanceAuSegment({ x, y }, p, c[(i + 1) % c.length])))));
    return EPARS + Math.max(0, 1 - loin / PORTEE_DES_MAISONS);
  };
  const pignons = decors.flatMap(({ faces, piedM }) => {
    const sommets = (faces ?? []).flatMap((f) => f.sommets);
    if (!sommets.length || Math.min(...sommets.map((s) => s[2])) < piedM + SUR_LES_MURS_M) return [];
    const [xs, ys] = [0, 1].map((k) => sommets.map((s) => s[k]!));
    return [{ x0: Math.min(...xs) - 0.3, x1: Math.max(...xs) + 0.3, y0: Math.min(...ys) - 0.3, y1: Math.max(...ys) + 0.3, piedM }];
  });
  /** Un pignon repose-t-il sur le mur de l'arête `a` ? */
  const portePignon = ({ milieu: { x, y }, pied }: Arete) => pignons.some((p) => Math.abs(p.piedM - pied) < 0.5 && x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1);
  /** Le mur de l'arête `a` porte-t-il un plancher haut ? */
  const porteUnEtage = (a: Arete) => a.cases.some(({ x, y, z }) => { const la = cases[y * w + x]; return !!la?.sous && la.z > z; });
  const reste = (bout: string) => entre(debout.has(bout) ? RESTE.debout : RESTE.libre, tirage('bout', bout) ** (debout.has(bout) ? 1 : 1.8));
  const entame = (a: Arete) => estRompu(a) || (estDebout(a) && !portePignon(a) && a.etages === 1 && !a.piece.startsWith('porte') && !!a.dessin?.mur && hauteurDuMur(a.dessin.mur) > 0 && (bouts(a).some((b) => rompus.has(b)) || (ecroulees.length > 0 && !porteUnEtage(a))));
  return {
    entame,
    palette: (a) => (a.piece.startsWith('fenetre') && (ecroulees.length > 0 || entame(a)) ? { ...a.palette, vitre: VIDE } : a.palette),
    dresser(a, mur) {
      const [d, f] = bouts(a), h = hauteurDuMur(a.dessin!.mur!), breche = estRompu(a);
      const r = hasard(hash32('crete', a.cle)), creux = breche ? entre(RESTE.creux, r()) : 1;
      const [hd, hf] = [d, f].map((bout) => (breche || rompus.has(bout) || !porteUnEtage(a) ? reste(bout) : 1));
      const vers = (t: number, portee: number) => Math.max(0, 1 - t / portee) ** 1.4, [pd, pf] = [0.45 + r() * 0.2, 0.45 + r() * 0.2];
      const { pans, largeur, dent, assises, poteau }: Cassure = CASSURES[a.famille!] ?? ENDUIT;
      const largeurs = Array.from({ length: pans }, () => entre(largeur, r())), large = largeurs.reduce((s, l) => s + l, 0);
      const joints = largeurs.reduce<number[]>((s, l) => [...s, s[s.length - 1]! + l / large], [0]);
      const part = (t: number, ecart = (r() - 0.5) * 2 * dent) => {
        const p = creux + (hd - creux) * vers(t, pd) + (hf - creux) * vers(1 - t, pf), haut = p < 0.99 ? p + ecart : 1;
        return Math.min(1, Math.max(0.02, assises ? Math.round(haut * assises) / assises : haut));
      };
      const au = (t: number, part: number): Point => [rond(entre([DEBUT[0], FIN[0]], t)), rond(entre([DEBUT[1], FIN[1]], t) - part * h)];
      const crete = largeurs.flatMap((_, i): Point[] => {
        const [de, a] = [joints[i]!, joints[i + 1]!];
        if (assises) { const tete = part((de + a) / 2); return [au(de, tete), au(a, tete)]; }
        if (!poteau || i === 0) return [au(de, part(de)), au(a, part(a))];
        const tete = part(de, entre(poteau, r()));
        return [au(de, tete), au(de + POTEAU, tete - 0.03), au(de + POTEAU, part(de)), au(a, part(a))];
      });
      const recule = ([x, y]: Point): Point => [rond(x + EPAISSEUR[0]), rond(y + EPAISSEUR[1])];
      const [id, decoupe] = definition('crete', 'clipPath', `><path d="M${pt(au(0, -0.2))}L${crete.map(pt).join('L')}L${pt(au(1, -0.2))}Z"/>`);
      return `<path class="coeur-du-mur" d="M${crete.map(pt).join('L')}L${pt(FIN)}L${pt(recule(FIN))}L${crete.map(recule).reverse().map(pt).join('L')}Z" fill="${coeurDuMur(a.palette)}" ${TRAIT}/>${decoupe}<g clip-path="url(#${id})">${mur}${a.piece.startsWith('fenetre') ? `<path class="eclats-de-verre" d="${ECLATS_DE_VERRE}" fill="${a.palette.vitre ?? '#7d95a1'}" ${TRAIT}/>` : ''}</g>`
        + `<path d="M${crete.map(pt).join('L')}" fill="none" stroke="#15131a" stroke-width="1.1" stroke-linejoin="round"/>`;
    },
    tranche(a, d, f, h) {
      if (a.etages === 1 || prolongees.has(bouts(a)[1]!)) return '';
      const k = (f[0] - d[0]) / (FIN[0] - DEBUT[0]), [ex, ey] = [EPAISSEUR[0] * k, EPAISSEUR[1] * Math.abs(k)];
      return `<path class="coeur-du-mur" d="M${pt(f)}l${rond(ex)},${rond(ey)}v${rond(-h)}l${rond(-ex)},${rond(-ey)}Z" fill="${coeurDuMur(a.palette)}" ${TRAIT}/>`;
    },
    surLaCase(c, x, y, point) {
      if (c.priorite <= 0) return '';
      const { poids, corps: teintes } = jonchees.get(`${x},${y},${c.z}`) ?? { poids: 0, corps: [] }, tombe = desMaisons(c, x, y);
      if (!poids && !tombe) return '';
      const r = hasard(hash32('jonchee', x, y, c.z)), corps = [...teintes, ...(tombe ? [PIERRE_DE_LA_PAROI] : [])];
      const ecran = (u: number, v: number): Point => point(x + u, y + v).map(rond) as Point;
      const tache = (rayon: number) => {
        const [u, v, q] = [(r() - 0.5) * 0.4, (r() - 0.5) * 0.4, rayon * (1 + r())];
        return `M${Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 2 * Math.PI, l = q * (0.6 + r() * 0.6); return pt(ecran(u + Math.cos(a) * l, v + Math.sin(a) * l)); }).join('L')}Z`;
      };
      let trous = '';
      const suies = (c.sous || c.bati) && r() < SUIES ? tache(0.15) + tache(0.15) : '', crasse = r() < CRASSES ? tache(0.2) : '';
      if (c.sous && poids && r() < LAMES_PERDUES) {
        const v0 = -0.4 + r() * 0.35, n = 2 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
          const [v, g, d] = [v0 + i * 0.125, -0.42 + r() * 0.3, 0.12 + r() * 0.3];
          trous += `M${pt(ecran(g, v))}L${pt(ecran(d, v))}L${pt(ecran(d - 0.05 + r() * 0.1, v + 0.115))}L${pt(ecran(g - 0.05 + r() * 0.1, v + 0.115))}Z`;
        }
      }
      let tas = '';
      if (!c.sous && poids >= TAS) {
        const [cx, cy] = ecran((r() - 0.5) * 0.3, (r() - 0.5) * 0.3), l = 17 + r() * 9, haut = entre(HAUTEUR_DU_TAS, r()), pas = 7;
        const dos = Array.from({ length: pas }, (_, i): Point => { const k = (i + 0.5) / pas; return [rond(cx - l + 2 * l * k), rond(cy - haut * Math.sin(Math.PI * k) * (0.7 + r() * 0.5))]; });
        const pied = Array.from({ length: pas }, (_, i): Point => { const k = 1 - (i + 0.5) / pas; return [rond(cx - l + 2 * l * k), rond(cy + l * 0.42 * Math.sin(Math.PI * k) * (0.7 + r() * 0.5))]; });
        const teinte = melange(corps[0], '#3a3026', 0.7);
        tas = `<path class="tas" d="M${rond(cx - l)},${rond(cy)}L${dos.map(pt).join('L')}L${rond(cx + l)},${rond(cy)}L${pied.map(pt).join('L')}Z" fill="${teinte}" ${TRAIT}/>`
          + `<path d="M${dos.map(pt).join('L')}L${dos.map(([x, y]) => pt([x, rond(y + haut * 0.45)])).reverse().join('L')}Z" fill="${melange(teinte, '#c9b592', 0.25)}" opacity=".5"/>`;
      }
      const tons = new Map<string, string>();
      let ombres = '';
      const lieu = tirage('paquet', Math.floor((x + (y % 3)) / 2), Math.floor((y + (x % 2)) / 2)), paquet = lieu < BALAYE ? RESTE_BALAYE : entre(TASSE, (lieu - BALAYE) / (1 - BALAYE));
      const [foyer, etale] = lieu < BALAYE || poids ? [[0, 0], 0.86] : [[(r() - 0.5) * 0.3, (r() - 0.5) * 0.3], 0.6];
      const n = Math.min(DEBRIS_AU_PLUS, Math.round((poids + tombe * paquet) * (c.sous ? DEBRIS_A_L_ETAGE : DEBRIS) * (0.4 + r() * 0.9)));
      const poses = Array.from({ length: n }, () => ecran(foyer[0]! + (r() - 0.5) * etale, foyer[1]! + (r() - 0.5) * etale)).sort((a, b) => a[1] - b[1]);
      for (const [px, py] of poses) {
        const matiere = corps[Math.floor(r() * corps.length)], bois = r() < 0.16, t = 2 + r() ** 2 * (c.sous ? 6 : 9);
        const [clair, flanc] = bois ? ['#5a432e', '#2c2018'] : [melange(matiere, '#4a4138', r() < 0.5 ? 0.62 : 0.46), melange(matiere, '#17120e', 0.72)];
        const pose = (teinte: string, d: string) => tons.set(teinte, (tons.get(teinte) ?? '') + d);
        if (bois) {
          const [l, p] = [9 + r() * 13, (r() - 0.5) * 9];
          pose(clair, `M${px},${py}l${rond(l)},${rond(p)}l1.6,-2.4l${rond(-l)},${rond(-p)}Z`);
          pose(flanc, `M${px},${py}l${rond(l)},${rond(p)}v2l${rond(-l)},${rond(-p)}Z`);
          continue;
        }
        // Un bloc à trois faces, ses quatre coins tirés chacun à sa distance, tourné au hasard.
        const tour = r() * Math.PI, b = rond(t * (0.35 + r() * 0.5));
        const coins = [0, 1, 2, 3].map((i): Point => { const angle = tour + (i * Math.PI) / 2 + (r() - 0.5) * 0.7, d = t * (0.7 + r() * 0.6); return [rond(px + Math.cos(angle) * d), rond(py - b + Math.sin(angle) * d * 0.52)]; });
        const [ouest, est] = [0, 1].map((k) => coins.indexOf(coins.reduce((m, c) => ((k ? c[0] > m[0] : c[0] < m[0]) ? c : m))));
        const devant = [0, 1, 2, 3].map((i) => coins[(est + i) % 4]!).slice(0, ((ouest - est + 4) % 4) + 1);
        ombres += `M${devant.map(([x, y]) => pt([rond(x - t * 0.35), rond(y + b * 1.15)])).join('L')}L${pt(coins[ouest]!)}Z`;
        pose(flanc, `M${devant.map(pt).join('L')}L${[...devant].reverse().map(([x, y]) => pt([x, rond(y + b)])).join('L')}Z`);
        pose(clair, `M${coins.map(pt).join('L')}Z`);
      }
      return (crasse && `<path class="crasse" d="${crasse}" fill="#3a2c1c" opacity="${CRASSE}"/>`) + (suies && `<path class="suie" d="${suies}" fill="#120c08" opacity=".3"/>`) + (trous && `<path class="lames-perdues" d="${trous}" fill="#0d0907" stroke="#2c2018" stroke-width="1.2"/>`)
        + tas + (ombres && `<path d="${ombres}" fill="#0d0907" opacity=".35"/>`)
        + [...tons].sort(([a], [b]) => (a < b ? -1 : 1)).map(([teinte, d]) => `<path class="debris" d="${d}" fill="${teinte}" stroke="#15131a" stroke-width=".7" stroke-linejoin="round"/>`).join('');
    },
  };
}
