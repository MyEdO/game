import type { Ecart } from '../ecart.ts';
import type { AppuisDuClip, PoseDuPied } from './appuis.ts';
import { SOL_TOLERANCE_M as marge } from './piedsAuSol.ts';
import { raccordDeSurface } from './trajectoire.ts';

/** La souche repose au sol pendant la détente de l’extrémité. La vitesse nulle ne dispense
 *  d’aucun contrôle de mouvement sur la peau, de contact ou de retour à la posture initiale. */
export function mesurerAncrage(poses: readonly PoseDuPied[]): { mesures: AppuisDuClip[]; ecarts: Ecart[] } {
  const ecarts: Ecart[] = [];
  if (!poses.length) return { mesures: [], ecarts };
  const { clip, pied: os } = poses[0];
  const souche = poses.filter(p => p.pied === os), libre = poses.filter(p => p.pied !== os);
  const refuser = (code: string, valeur: number, seuil: number, detail: string) =>
    ecarts.push({ garde: 'appuis', clip, code, valeur, seuil, detail });
  if (souche.length < 2 || souche.length !== libre.length ||
      [souche, libre].some(s => s.some((p, i) => p.pied !== s[0].pied || p.t !== souche[i].t ||
        !p.sommets.length || p.sommets.length !== s[0].sommets.length))) {
    refuser('ancrage-sans-surface', poses.length, souche.length * 2, 'surfaces de la souche et de l’extrémité attendues à chaque instant');
    return { mesures: [], ecarts };
  }
  const ecart = (a: PoseDuPied['os'], b: PoseDuPied['os']) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const contactMax = Math.max(...souche.map(p => Math.abs(Math.min(...p.sommets.map(point => point[1])))));
  const derive = Math.max(...souche.map(p => Math.max(ecart(p.racine, souche[0].racine),
    ecart(p.os, souche[0].os), raccordDeSurface(souche[0], p, 0, 0))));
  const course = Math.max(...libre.map(p => Math.min(ecart(p.os, libre[0].os), raccordDeSurface(libre[0], p, 0, 0))));
  const fin = libre[libre.length - 1];
  const raccord = Math.max(ecart(libre[0].os, fin.os), raccordDeSurface(libre[0], fin, 0, 0));
  if (!(contactMax <= marge)) refuser('souche-hors-sol', contactMax, marge, 'écart maximal de la souche au sol, en m');
  if (!(derive <= marge)) refuser('ancrage-mobile', derive, marge, 'déplacement de la racine ou de la souche, en m');
  if (!(course > marge)) refuser('extremite-immobile', course, marge, 'course commune de l’os et de la peau, en m');
  if (!(raccord <= marge)) refuser('ancrage-discontinu', raccord, marge, 'écart de l’extrémité au bouclage, en m');
  return {
    mesures: [{ clip, vitesseDeclaree: 0, vitesseAuSol: 0, direction: [0, 0], pieds: [],
      ancrage: { os, extremite: libre[0].pied, contactMax, derive, course, raccord } }],
    ecarts,
  };
}
