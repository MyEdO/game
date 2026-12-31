/** Les toits d'un secteur tracé dont l'égout monte de biais le long d'un mur : refaits à pente égale, l'égout de niveau sur chaque mur. PUR. MyEdO/game#7949 */
import { contourAuRepere } from '../monde/bati/lot';
import { type RepereTrace, toitAPenteEgale } from '../monde/bati/tracerEmprise';
import type { Emprise } from '../monde/scene';

/** Ce qu'un égout monte au plus le long d'un mur (m), et la part de la hauteur du toit où un angle touche le faîte : la rive est alors celle d'un pignon. */
const MONTEE_M = 0.3, AU_FAITE = 0.97;
/** L'écart d'un sommet de pan à l'angle du contour qu'il tient (m). */
const ANGLE_M = 0.02;

/** Le toit tracé de `e` a un égout de biais : un pan couvre un mur d'un angle à l'autre, plus haut à l'un qu'à l'autre. Un appentis, d'un seul pan, et une maison délabrée gardent leur pente. */
function deBiais(e: Emprise, rep: RepereTrace): boolean {
  const b = e.batisseur;
  if (b?.type !== 'maisonMarchande' || b.delabrement || b.aile || b.gabarit || !b.toit || b.toit.pans.length < 2) return false;
  const angles = contourAuRepere(e, rep), n = angles?.length ?? 0;
  const angleDe = ({ u, v }: { u: number; v: number }) => angles?.findIndex(([x, z]) => Math.hypot(x - u, z - v) < ANGLE_M) ?? -1;
  return b.toit.pans.some(({ sommets }) => sommets.some((p, i) => {
    const q = sommets[(i + 1) % sommets.length], [g, d] = [angleDe(p), angleDe(q)];
    return g >= 0 && d >= 0 && [1, n - 1].includes((d - g + n) % n) && Math.max(p.t, q.t) < AU_FAITE && Math.abs(p.t - q.t) * b.rise > MONTEE_M;
  }));
}

/** `emprises`, leurs toits de biais remis de niveau, et les maisons dont le contour n'en admet pas, laissées. */
export function mettreLesToitsDeNiveau(emprises: readonly Emprise[], rep: RepereTrace): { emprises: Emprise[]; laissees: string[] } {
  const laissees: string[] = [];
  const suite = emprises.map((e) => {
    if (!deBiais(e, rep)) return e;
    try {
      return toitAPenteEgale(e, rep, 'pignon');
    } catch {
      laissees.push(e.id);
      return e;
    }
  });
  return { emprises: suite, laissees };
}
