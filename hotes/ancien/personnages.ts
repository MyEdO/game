import type { DessinsDeLHote, RoleDuDecor } from '../kit/elements';

/** Dans le repère du décor, le point d'ancrage est le pied du pion. */
export function pionDuDecor(d: DessinsDeLHote, x: number, y: number, hauteur: number, role: RoleDuDecor, combattant?: string, vers = 1): string {
  const pion = combattant ? d.figurine?.(combattant) : d.pnj?.(role, true);
  if (!pion) return '';
  const k = hauteur / 115;
  const dessin = pion.replace('<svg ', '<svg x="-50" y="-130" width="100" height="150" ');
  return `<g transform="translate(${x} ${y}) scale(${vers * k} ${k})">${dessin}</g>`;
}
