/**
 * LE TOIT À PENTE ÉGALE (MyEdO/game#7264) : le squelette droit d'un contour. Chaque mur porte un versant, tous ont la même
 * pente : une avancée étroite reste donc plus basse que le corps qu'elle prolonge.
 */
import type { PointTrace } from './tracerEmprise';
import { aireOrientee } from '../../../geometry/contour';

export type SommetDeToit = PointTrace & { t: number };
/** Un nœud du front : les deux murs qui s'y joignent, et le point du squelette d'où il part. */
interface Noeud { g: number; d: number; de: SommetDeToit }

const EPS = 1e-7;
const egal = (a: PointTrace, b: PointTrace) => Math.hypot(a.x - b.x, a.y - b.y) < EPS;

/** Les versants d'un contour simple, `t` en unités du contour ; `pignons` dresse un mur sous chaque bout de faîte qui le permet. */
export function versantsAPenteEgale(contour: PointTrace[], pignons: boolean): SommetDeToit[][] {
  const c = aireOrientee(contour) > 0 ? contour : [...contour].reverse(), n = c.length;
  const murs = c.map((a, i) => {
    const b = c[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y), x = (b.x - a.x) / l, y = (b.y - a.y) / l;
    return { a, x, y, c: -y * a.x + x * a.y };
  });
  const aretes: { g: number; d: number; p: SommetDeToit; q: SommetDeToit }[] = [];
  const croix = (i: number, j: number) => murs[i].x * murs[j].y - murs[i].y * murs[j].x;
  /** Où sont, à la distance `t`, les murs `g` et `d` d'un nœud. */
  function lieu({ g, d, de }: Noeud, t: number): SommetDeToit {
    const u = murs[g], v = murs[d], k = croix(g, d);
    if (Math.abs(k) < EPS) return { x: de.x - u.y * (t - de.t), y: de.y + u.x * (t - de.t), t };
    const p = u.c + t, q = v.c + t;
    return { x: (v.x * p - u.x * q) / k, y: (v.y * p - u.y * q) / k, t };
  }
  const relier = (m: Noeud, q: SommetDeToit) => { if (!egal(m.de, q)) aretes.push({ g: m.g, d: m.d, p: m.de, q }); };
  const oppose = ({ g, d }: Noeud) => Math.abs(croix(g, d)) < EPS && murs[g].x * murs[d].x + murs[g].y * murs[d].y < 0;

  /** Referme ce qui s'est aplati au temps `t` : les murs de longueur nulle, puis les faîtes entre deux murs opposés. */
  function refermer(front: Noeud[], t: number): Noeud[] {
    let f = front;
    for (;;) {
      if (f.length < 2) return [];
      if (f.length === 2) {
        const [p, q] = f.map((m) => (oppose(m) ? m.de : lieu(m, t)));
        for (const [m, r] of [[f[0], p], [f[1], q]] as const) relier(m, r);
        if (!egal(p, q)) aretes.push({ g: f[0].g, d: f[0].d, p, q });
        return [];
      }
      const plat = f.findIndex((m, i) => !oppose(m) && !oppose(f[(i + 1) % f.length]) && egal(lieu(m, t), lieu(f[(i + 1) % f.length], t)));
      if (plat >= 0) {
        const m = f[plat], s = f[(plat + 1) % f.length], p = lieu(m, t);
        relier(m, p);
        relier(s, p);
        const neuf = { g: m.g, d: s.d, de: p };
        f = f.map((q) => (q === m ? neuf : q)).filter((q) => q !== s);
        continue;
      }
      const k = f.findIndex(oppose);
      if (k < 0) return f;
      const m = f[k], avant = f[(k + f.length - 1) % f.length], apres = f[(k + 1) % f.length];
      const [pa, pb] = [lieu(avant, t), lieu(apres, t)], proche = Math.hypot(pa.x - m.de.x, pa.y - m.de.y) <= Math.hypot(pb.x - m.de.x, pb.y - m.de.y) ? avant : apres;
      const q = proche === avant ? pa : pb;
      relier(m, q);
      relier(proche, q);
      const neuf = proche === avant ? { g: avant.g, d: m.d, de: q } : { g: m.g, d: apres.d, de: q };
      f = f.map((r) => (r === m ? neuf : r)).filter((r) => r !== proche);
    }
  }

  let fronts: Noeud[][] = [refermer(murs.map((_, i) => ({ g: (i + n - 1) % n, d: i, de: { ...c[i], t: 0 } })), 0)];
  let t = 0;
  for (let garde = 0; fronts.some((f) => f.length); garde++) {
    if (garde > 20 * n) throw new Error('Ce contour ne donne pas de toit à pente égale.');
    let temps = Infinity, fendu: { f: number; i: number; j: number } | undefined;
    fronts.forEach((f, rang) => f.forEach((m, i) => {
      const s = f[(i + 1) % f.length], mur = murs[m.d];
      const longueur = (h: number) => { const [p, q] = [lieu(m, h), lieu(s, h)]; return (q.x - p.x) * mur.x + (q.y - p.y) * mur.y; };
      const l = longueur(t), v = longueur(t + 1) - l;
      if (v < -EPS && t - l / v < temps - EPS) { temps = Math.max(t, t - l / v); fendu = undefined; }
      if (croix(m.g, m.d) > -EPS) return;
      const p = lieu(m, t), q = lieu(m, t + 1);
      f.forEach((e, j) => {
        const w = f[(j + 1) % f.length], u = murs[e.d];
        if (e === m || w === m) return;
        const ecart = (r: PointTrace, h: number) => -u.y * r.x + u.x * r.y - u.c - h, e0 = ecart(p, t), e1 = ecart(q, t + 1);
        if (e1 - e0 > -EPS || e0 < -EPS) return;
        const h = Math.max(t, t + e0 / (e0 - e1));
        if (h >= temps - EPS) return;
        const r = lieu(m, h), [a, b] = [lieu(e, h), lieu(w, h)], sur = (z: PointTrace) => (z.x - a.x) * u.x + (z.y - a.y) * u.y;
        if (sur(r) > -EPS && sur(r) < sur(b) + EPS) { temps = h; fendu = { f: rang, i, j }; }
      });
    }));
    if (!Number.isFinite(temps)) throw new Error('Ce contour ne donne pas de toit à pente égale.');
    t = temps;
    if (fendu) {
      const { f: rang, i, j } = fendu as { f: number; i: number; j: number }, f = fronts[rang], m = f[i], p = lieu(m, t), mur = f[j].d;
      relier(m, p);
      const tour = (de: number, a: number) => { const r: Noeud[] = []; for (let k = de; ; k = (k + 1) % f.length) { r.push(f[k]); if (k === a) return r; } };
      const l = f.length;
      fronts.splice(rang, 1, [{ g: m.g, d: mur, de: p }, ...tour((j + 1) % l, (i + l - 1) % l)], [{ g: mur, d: m.d, de: p }, ...tour((i + 1) % l, j)]);
    }
    fronts = fronts.map((f) => refermer(f, t));
  }

  const versants = murs.map((_, i) => {
    const reste = aretes.filter((r) => r.g === i || r.d === i), pan: SommetDeToit[] = [{ ...c[i], t: 0 }, { ...c[(i + 1) % n], t: 0 }];
    while (reste.length) {
      const bout = pan[pan.length - 1], k = reste.findIndex(({ p, q }) => egal(p, bout) || egal(q, bout));
      if (k < 0) throw new Error('Ce contour ne donne pas de toit à pente égale.');
      const [{ p, q }] = reste.splice(k, 1);
      pan.push(egal(p, bout) ? q : p);
    }
    return pan.slice(0, -1);
  });
  return pignons ? dresser(versants) : versants;
}

/** Ce que le faîte prolongé jusqu'à un pignon peut gagner au plus sur le sommet de la croupe. */
const MONTEE_DU_FAITE = 1.25;

/** Un versant en triangle entre deux versants opposés devient un pignon : son sommet recule à l'aplomb du mur, au bout du faîte prolongé selon sa pente. */
function dresser(versants: SommetDeToit[][]): SommetDeToit[][] {
  const n = versants.length, garde = [...versants];
  versants.forEach((v, i) => {
    if (v.length !== 3) return;
    const [a, b, q] = v, avant = (i + n - 1) % n, apres = (i + 1) % n;
    const faite = garde[avant].flatMap((p, k, l) => (egal(p, q) ? [l[(k + 1) % l.length], l[(k + l.length - 1) % l.length]] : []))
      .find((p) => p.t > EPS && garde[apres].some((r) => egal(r, p)));
    if (!faite || garde[i].length !== 3) return;
    const [ux, uy] = [q.x - faite.x, q.y - faite.y], [vx, vy] = [b.x - a.x, b.y - a.y], k = vx * uy - vy * ux;
    if (Math.abs(k) < EPS) return;
    const s = ((q.x - a.x) * uy - (q.y - a.y) * ux) / k, [x, y] = [a.x + vx * s, a.y + vy * s];
    const haut = { x, y, t: q.t + ((q.t - faite.t) * Math.hypot(x - q.x, y - q.y)) / Math.hypot(ux, uy) };
    if (s <= 0.05 || s >= 0.95 || haut.t < EPS || haut.t > MONTEE_DU_FAITE * q.t) return;
    for (const j of [avant, apres]) garde[j] = garde[j].map((p) => (egal(p, q) ? haut : p));
    garde[i] = [];
  });
  return garde.filter((v) => v.length);
}
