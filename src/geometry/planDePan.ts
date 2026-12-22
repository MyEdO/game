/**
 * PLAN D'UN PAN de toit, au repère local de son emprise : la hauteur relative `t = a + b·u + c·v` de ses sommets
 * `{ u, v, t }`, par leur normale de Newell et leur centroïde. Feuille PURE, sans dépendance, que lisent le schéma qui
 * refuse un pan non plan ou sans aire au sol (`data/schemas/defs-scenes/scene.ts`) et le comble d'une maison marchande
 * (`noyau/monde/bati/comble.ts`). Elle porte la NORMALE DE NEWELL d'un polygone de l'espace (`normaleDeNewell`), que lit
 * aussi la règle d'angle du bâti (`noyau/monde/bati/angles.ts`).
 */

/** Un sommet de pan : sa position au plan (`u`, `v`) et sa hauteur relative `t`. */
interface SommetDePan { readonly u: number; readonly v: number; readonly t: number }

/** La normale de Newell, non normée, du polygone de l'espace `pts` : sa norme vaut deux fois l'aire du polygone, son sens
 *  suit le sens direct de ses sommets. PUR. */
export function normaleDeNewell(pts: readonly (readonly [number, number, number])[]): [number, number, number] {
  const n: [number, number, number] = [0, 0, 0];
  pts.forEach((a, k) => {
    const b = pts[(k + 1) % pts.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  return n;
}

/** Le plan `[a, b, c]`, `t = a + b·u + c·v`, des sommets `s` ; `null` si leur normale de Newell n'a pas de composante
 *  verticale (sous 1e-12) : un pan sans aire au sol, sommets confondus ou alignés au plan. PUR. */
export function planDuPan(s: readonly SommetDePan[]): readonly [number, number, number] | null {
  const n = normaleDeNewell(s.map((a): [number, number, number] => [a.u, a.v, a.t]));
  if (Math.abs(n[2]) < 1e-12) return null;
  const m = [0, 0, 0];
  for (const a of s) {
    m[0] += a.u / s.length;
    m[1] += a.v / s.length;
    m[2] += a.t / s.length;
  }
  const b = -n[0] / n[2], c = -n[1] / n[2];
  return [m[2] - b * m[0] - c * m[1], b, c];
}

/** La hauteur relative `t` du plan `plan` (`planDuPan`) au point (`u`, `v`). PUR. */
export const tDuPlan = (plan: readonly [number, number, number], u: number, v: number): number => plan[0] + plan[1] * u + plan[2] * v;
