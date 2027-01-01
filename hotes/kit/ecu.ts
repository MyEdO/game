/** L'écu d'une faction (MyEdO/game#5215) : son champ, son emblème à sa place, son bord à la teinte `--bord`. */
import type { Blason } from '../../src/hote/elements';
import type { DessinsDeLHote } from './elements';
import { esc, picto } from './kit';

/** Le document SVG d'emblème `svg`, étiré à la boîte qui le reçoit. */
export const emblemeEtire = (svg: string): string => `<svg width="100%" height="100%"${svg.slice(svg.indexOf('<svg') + '<svg'.length)}`;

const TRACE = 'M9 9H91V62Q91 90 50 108Q9 90 9 62Z';
const PLACE_COMMUNE = { x: 17, y: 15, cote: 66 };

/** L'écu `blason`, sur 100 de large et 116 de haut, son emblème parmi ceux des dessins `d`, ou son icône. */
export function ecu({ champ, embleme, place: { x, y, cote } = PLACE_COMMUNE, icone }: Blason, d: Pick<DessinsDeLHote, 'icone'> & { motifs: Pick<DessinsDeLHote['motifs'], 'emblemes'> }): string {
  const dessin = embleme === undefined ? undefined : d.motifs.emblemes?.[embleme];
  return `<svg class="ecu" viewBox="0 0 100 116" aria-hidden="true" data-primitive="ecu"><path class="contour" d="M5 5H95V62Q95 94 50 113Q5 94 5 62Z"/><path class="champ-de-l-ecu" d="${TRACE}"${champ ? ` style="fill:${esc(champ)}"` : ''}/><path class="parti" d="M9 9H50V108Q9 90 9 62Z"/>${
    icone ? `<svg class="meuble" x="21" y="20" width="58" height="58">${picto(d.icone(icone), 58)}</svg>` : dessin ? `<svg x="${x}" y="${y}" width="${cote}" height="${cote}">${emblemeEtire(dessin)}</svg>` : ''}<path class="bord" d="${TRACE}"/></svg>`;
}
