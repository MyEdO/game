/**
 * CE QUE MIMENT LES ACTIONS D'UN COMBAT : le geste que joue le pion de qui soigne, rompt, harangue ou rugit, tourné vers qui il vise,
 * et la réponse de celui-ci. L'écran (`ecranDeCombat.ts`) dit quand. MyEdO/game#7981
 */
import { RUGIT_MS } from '../kit/animation/assauts';
import { haranguer, mainLibre, mettreEnJoue, repondre, rompre, rouler, rugir, soigner } from './figurants';
import { coeurDe, ecartDe, echelleDe, piedDe } from './mesuresDesPions';
import { CRENEAU_MS, ROULADE_MS, rompt, roule, soigne, type DuGeste, type ReponseAuCri } from './tempsDesEffets';
import { type Dessin } from '../kit/encre';

/** Ce que met un cri à secouer qui l'entend, la vue venue jusqu'à lui. */
const PORTE_MS = 260;
/** Quand il sort son linge, quand il le lâche, et ce que le linge met à tomber. */
const SORT_MS = 130, LACHE_MS = 900, TOMBE_MS = 260;
/** Le linge que presse sur la plaie qui soigne : blanc d'abord, taché ensuite. */
function linge(de: HTMLElement): Dessin {
  let ou: readonly [number, number] | null = null;
  return { dureeMs: LACHE_MS + TOMBE_MS, peindre(ctx, ms) {
    if (ms < SORT_MS) return;
    if (ms < LACHE_MS || !ou) ou = mainLibre(de) ?? ou;
    if (!ou) return;
    const [px, py] = piedDe(de), s = echelleDe(de), u = Math.max(0, (ms - LACHE_MS) / TOMBE_MS);
    ctx.save(); ctx.translate(px + ou[0] * s, py + (ou[1] * (1 - u * u)) * s); ctx.scale(s * 0.85, s * 0.85); ctx.rotate(0.3 * Math.sin(ms / 90) + u); ctx.globalAlpha = 1 - Math.max(0, u - 0.6) / 0.4;
    ctx.beginPath(); ctx.moveTo(-8, -5); ctx.quadraticCurveTo(0, -9, 8, -5); ctx.lineTo(9, 4); ctx.quadraticCurveTo(5, 10, 2, 5); ctx.quadraticCurveTo(-3, 11, -8, 5); ctx.closePath();
    ctx.fillStyle = '#efe6d2'; ctx.strokeStyle = '#17120e'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke();
    if (ms > 330) { ctx.beginPath(); ctx.ellipse(3, 1, Math.min(4, (ms - 330) / 60), Math.min(2.4, (ms - 330) / 100), 0.5, 0, 7); ctx.fillStyle = '#a3281f'; ctx.fill(); }
    ctx.restore();
  } };
}
/** Le pion `de` mime à `t0` l'action `e` vers le pion `cible`, qui donne sa `reponse` à son cri ; rend ce qu'il tient pour le faire. */
export function mimer(e: DuGeste, de: HTMLElement, cible: HTMLElement | null, reponse: ReponseAuCri | null, t0: number, vitesse: number): Dessin | null {
  const cote = cible ? piedDe(cible)[0] - piedDe(de)[0] : 0;
  if (e.entite.kind === 'action' && e.entite.id === 'visee') {
    const [dx, dy] = cible ? ecartDe(de, cible) : [0, 0];
    mettreEnJoue(de, cible ? [dx, dy - coeurDe(cible) * echelleDe(cible) / echelleDe(de)] : null, t0, vitesse, CRENEAU_MS);
  }
  if (soigne(e)) soigner(de, cible ? cote : null, t0, vitesse);
  if (roule(e)) {
    rouler(de, t0, vitesse, ROULADE_MS);
    de.animate?.([{ zIndex: 3000 }, { zIndex: 3000 }], { delay: t0 / vitesse, duration: ROULADE_MS / vitesse });
  }
  if (rompt(e)) rompre(de, cote, t0, vitesse);
  if (e.rendu?.visuel === 'harangue') haranguer(de, t0, vitesse);
  if (e.rendu?.visuel === 'fureur') rugir(de, t0, vitesse, Math.abs(cote) > 1 ? cote < 0 ? -1 : 1 : undefined);
  if (cible && reponse) repondre(cible, reponse.brave, -cote, t0 + RUGIT_MS[0] + PORTE_MS, vitesse);
  return soigne(e) && !de.matches('.couche') ? linge(de) : null;
}
