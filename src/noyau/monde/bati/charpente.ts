/** LA CHARPENTE VISIBLE D'EN BAS : chevrons et pannes sous chaque versant, arêtiers, fermes sous les faîtages, ou le berceau de planches
 *  qui les cache, sur ses cintres. */
import { cordesDuContour, dansLeContour } from '../../../geometry/contour';
import type { AtelierDeBati, PointDeBati } from './atelier';
import type { lotDe, Plan } from './lot';
import { COUVERTURE_M } from './toitRapiece';

/** L'écart visé (m) de deux fermes, de deux pannes et de deux chevrons, et le pas (m) qui cherche le pied d'une ferme. */
const ENTRE_FERMES_M = 2.6, ENTRE_PANNES_M = 2.6, ENTRE_CHEVRONS_M = 0.62, PAS_M = 0.05;
/** Le côté (m) d'une pièce de ferme, d'une panne et d'un chevron. */
const FERME_M = 0.24, PANNE_M = 0.17, CHEVRON_M = 0.09;
/** Un berceau : les douves de son demi-tour, l'écart visé (m) de ses cintres, ce que son mur porteur mange de sa portée (m). */
const DOUVES = 28, ENTRE_CINTRES_M = 2.4, MUR_M = 0.36;
const CHENE = 0x6b4a30, SAPIN = 0x8a6a48, LAMBRIS = [0x9b6242, 0xa66b46, 0x93603c];
/** Ce que l'axe d'une panne, puis d'une ferme, passe sous les chevrons (m). */
const SOUS_PANNE_M = CHEVRON_M + PANNE_M / 2, SOUS_FERME_M = CHEVRON_M + PANNE_M + FERME_M / 2;

const point = ([x, y]: Plan) => ({ x, y });
/** Les abscisses qui partagent `[de, a]` en parts d'environ `pas`, bouts compris. */
const partages = (de: number, a: number, pas: number) => {
  const n = Math.max(1, Math.round((a - de) / pas));
  return Array.from({ length: n + 1 }, (_, i) => de + (i * (a - de)) / n);
};

/** Les bois du toit d'un lot, posés sur ses murs. */
export function batirLaCharpente(a: AtelierDeBati, emprise: string, { repere, ring, comble, maison: { h, charpente } }: ReturnType<typeof lotDe>) {
  const anneau = ring.map(point), entrait = h + FERME_M / 2;
  const bois = (p: PointDeBati, q: PointDeBati, cote: number, teinte = CHENE) => a.rod(p, q, cote, cote, teinte, 'oak');
  a.rattacher(emprise, null, 'habillage');
  a.base(repere.x, repere.z, repere.a);

  if (charpente === 'fermes') for (const { sommets, y } of comble.pans) {
    const contour = sommets.map(point), [u0, v0] = sommets[0], y0 = y(u0, v0), pente: Plan = [y(u0 + 1, v0) - y0, y(u0, v0 + 1) - y0], p = Math.hypot(...pente);
    if (p < 1e-6) continue;
    const monte: Plan = [pente[0] / p, pente[1] / p], long = (s: Plan) => s[0] * monte[0] + s[1] * monte[1], large = (s: Plan) => s[1] * monte[0] - s[0] * monte[1];
    const au = (l: number, w: number): Plan => [l * monte[0] - w * monte[1], l * monte[1] + w * monte[0]];
    const [l0, l1] = [Math.min(...sommets.map(long)), Math.max(...sommets.map(long))], [w0, w1] = [Math.min(...sommets.map(large)), Math.max(...sommets.map(large))];
    const poser = (de: Plan, vers: Plan, sous: number, cote: number, teinte: number) => {
      for (const [t0, t1] of cordesDuContour(contour, point(de), point(vers))) {
        const [A, B] = [t0, t1].map((t): PointDeBati => {
          const u = de[0] + t * (vers[0] - de[0]), v = de[1] + t * (vers[1] - de[1]);
          return [u, y(u, v) - COUVERTURE_M - sous, v];
        });
        bois(A, B, cote, teinte);
      }
    };
    for (const w of partages(w0 + CHEVRON_M, w1 - CHEVRON_M, ENTRE_CHEVRONS_M)) poser(au(l0, w), au(l1, w), CHEVRON_M / 2, CHEVRON_M, SAPIN);
    for (const l of partages(l0, l1, ENTRE_PANNES_M / Math.hypot(1, p)).slice(1, -1)) poser(au(l, w0), au(l, w1), SOUS_PANNE_M, PANNE_M, CHENE);
  }

  for (const { a: A, b: B, sorte } of comble.lignes()) {
    const sous = sorte === 'faitage' ? SOUS_PANNE_M : SOUS_FERME_M, sousLeToit = ([u, y, v]: PointDeBati): PointDeBati => [u, y - COUVERTURE_M - sous, v];
    if (sorte === 'pliFaible' || (charpente === 'berceau' && sorte !== 'faitage')) continue;
    if (charpente === 'fermes') bois(sousLeToit(A), sousLeToit(B), sorte === 'faitage' ? PANNE_M : FERME_M);
    if (sorte === 'noue') continue;
    if (sorte === 'aretier') {
      const [pied, tete] = A[1] < B[1] ? [A, B] : [B, A];
      if (pied[1] < entrait) bois([pied[0], entrait, pied[2]], [tete[0], entrait, tete[2]], FERME_M);
      bois([tete[0], entrait, tete[2]], sousLeToit(tete), FERME_M);
      continue;
    }
    const l = Math.hypot(B[0] - A[0], B[2] - A[2]), dx = (B[0] - A[0]) / l, dz = (B[2] - A[2]) / l;
    /** Ce que le faîtage monte à la distance `s` de `A`. */
    const faite = (s: number) => A[1] + ((B[1] - A[1]) * s) / l;
    /** Les pieds du toit de part et d'autre du faîtage, à la distance `s` de `A` : la course de chaque versant, jusqu'au mur ou à la noue. */
    const pieds = (s: number) => [-1, 1].map((cote): PointDeBati => {
      const [U, V]: Plan = [A[0] + dx * s, A[2] + dz * s];
      for (let r = 0, y = Infinity; ; r += PAS_M) {
        const u = U - dz * cote * (r + PAS_M), v = V + dx * cote * (r + PAS_M), suivante = comble.hauteur(u, v);
        if (suivante > y || !dansLeContour({ x: u, y: v }, anneau)) return [U - dz * cote * r, entrait, V + dx * cote * r];
        y = suivante;
      }
    });
    if (charpente === 'berceau') {
      /** Le cintre à la distance `s` : le plus grand demi-cercle entre les murs, sous les deux versants. */
      const cintre = (s: number) => {
        const [p, q] = pieds(s), w = Math.hypot(q[0] - p[0], q[2] - p[2]) / 2, r = w - MUR_M, centre = faite(s) - COUVERTURE_M - SOUS_FERME_M - r * Math.hypot(1, (faite(s) - h) / w);
        return (k: number, retrait = 0): PointDeBati => {
          const c = (r - retrait) * Math.cos((k * Math.PI) / DOUVES), v = (r - retrait) * Math.sin((k * Math.PI) / DOUVES);
          return [(p[0] + q[0]) / 2 + dz * c, centre + v, (p[2] + q[2]) / 2 - dx * c];
        };
      };
      const cintres = partages(MUR_M, l - MUR_M, ENTRE_CINTRES_M).map(cintre);
      for (let k = 0; k < DOUVES; k++) {
        for (const c of cintres) bois(c(k, 0.09), c(k + 1, 0.09), 0.2);
        for (const [c, d] of cintres.slice(1).map((d, i) => [cintres[i], d] as const)) {
          a.face('worn', LAMBRIS[k % LAMBRIS.length], [c(k), c(k + 1), d(k + 1), d(k)], 0.3, 1.2);
          if (k % 4 === 0) bois(c(k, 0.05), d(k, 0.05), 0.1, SAPIN);
        }
      }
      continue;
    }
    for (const s of partages(0, l, ENTRE_FERMES_M).slice(1, -1)) {
      const [U, V]: Plan = [A[0] + dx * s, A[2] + dz * s], sommet: PointDeBati = [U, faite(s) - COUVERTURE_M - SOUS_FERME_M, V];
      bois([U, entrait, V], sommet, FERME_M);
      const [p, q] = pieds(s);
      bois(p, q, FERME_M);
      for (const pied of [p, q]) {
        const [u, v] = [(U + pied[0]) / 2, (V + pied[2]) / 2];
        bois(pied, sommet, FERME_M);
        bois([U, entrait + 0.3 * (sommet[1] - entrait), V], [u, comble.hauteur(u, v) - COUVERTURE_M - SOUS_FERME_M, v], FERME_M * 0.7);
      }
    }
  }
}
