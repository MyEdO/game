/**
 * LES VUES D'UN CORPS À EMPREINTE (MyEdO/game#6491, MyEdO/game#6522) : le dessin entier d'un véhicule ou d'un engin de
 * siège, par cap (`capDuDessin`), dans le cadre de son empreinte (`cadreDeLEmpreinte`), et le sommet de ces dessins, que
 * l'hôte 2D pose sur le plateau ; les champs, leur meta et leur refus que compose tout schéma qui en porte.
 */
import { z } from 'zod';
import { enumNomme } from './valeurs/enums';
import { cadreDeLEmpreinte, refusDeSvg } from './svg';

/** Le cap auquel se dessine un corps ou la coque d'un navire à ponts : `S`, l'avant vers le spectateur, retourné au cap
 *  E ; `N`, l'avant au loin, retourné au cap O. */
export const capDuDessin = enumNomme({ S: 'L’avant vers le spectateur (cap S, retourné au cap E)', N: 'L’avant au loin (cap N, retourné au cap O)' });

/** Les champs des vues : `vues`, le dessin du corps entier par cap (`capDuDessin`), dans le cadre de son empreinte
 *  (`cadreDeLEmpreinte`), et `sommetDesVues`, le haut du plus haut de ces dessins au-dessus de leur origine, où se
 *  posent sa jauge et ses marques. */
export const champsDesVues = {
  vues: z.partialRecord(capDuDessin, z.string()).optional(),
  sommetDesVues: z.number().max(0).optional(),
};

/** La meta des champs des vues (`champsDesVues`). */
export const metaDesVues = {
  vues: {
    label: 'Dessins entiers',
    hint: 'Le dessin vectoriel du corps entier (un véhicule : caisse, roues, coque, mâts, voiles, rames ; un engin de siège : affût, roues, fût, bras, contrepoids), vu de trois quarts, nu (sans métadonnées, sans nom posé sur ses formes), sur fond transparent, sans attelage, porteurs ni servants, symétrique bord à bord : au cap S (l’avant vers le spectateur, retourné au cap E) et au cap N (l’avant au loin, retourné au cap O). Son cadre est celui d’un décor multiplié par l’empreinte du corps (viewBox « -90 -200 180 220 » pour une case, « -180 -400 360 440 » pour deux…), l’origine au centre de l’empreinte, au sol ou à la flottaison. Le plateau le pose où ni des ponts ni une coque ne le montrent.',
  },
  sommetDesVues: { label: 'Sommet des dessins entiers', hint: 'L’ordonnée du haut du plus haut de ses dessins, au repère de leur cadre (négative : au-dessus du sol)' },
};

/** Les refus des vues `vues` et de leur sommet de l'entrée `id`, d'empreinte `empreinte` cases de côté : l'un ne va pas
 *  sans l'autre, et chaque cap porte un dessin au cadre de l'empreinte (`refusDeSvg`). */
export function refuserLesVues(
  { id, vues, sommetDesVues }: { id: string; vues?: Partial<Record<'S' | 'N', string>>; sommetDesVues?: number },
  empreinte: number,
  ctx: z.RefinementCtx,
): void {
  if (!vues !== (sommetDesVues === undefined)) ctx.addIssue({ code: 'custom', path: ['sommetDesVues'], message: `${id} : des dessins entiers et leur sommet vont ensemble` });
  if (vues) for (const cap of capDuDessin.options) {
    const svg = vues[cap];
    const refus = svg === undefined ? 'manque' : refusDeSvg(svg, cadreDeLEmpreinte(empreinte));
    if (refus) ctx.addIssue({ code: 'custom', path: ['vues', cap], message: `${id} : le dessin entier au cap ${cap} ${refus}` });
  }
}
