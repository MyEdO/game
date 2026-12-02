/**
 * LA CARTE DU MONDE DES PIONS (MyEdO/game#5584) : le plan mis en page de la carte de la partie (`Projection.monde`,
 * `src/hote/projection.ts`) dessiné en `<svg>` cadré sur son emprise : chaque lieu du plan à sa position, son nom au coin
 * que le plan pose (masqué sans lui) suivi de ses lignes, chaque route en segment d'un lieu à l'autre. Un lieu à symbole
 * (`LieuDuPlan.symbole`) pose son dessin, que le projet donne (`MotifsDuProjet`). MyEdO/game#5628, MyEdO/game#5642
 */
import type { Projection } from '../../src/hote/projection';
import { esc } from '../kit/kit';

/** Le plan mis en page que la projection porte. */
export type MondeAMontrer = NonNullable<Projection['monde']>;

/** L'ancre SVG (`text-anchor`) de chaque ancre d'étiquette. */
const ANCRE = { debut: 'start', milieu: 'middle', fin: 'end' } as const;

/** Les dessins des symboles que le projet donne : le cadre de chaque dessin et chaque dessin par sa clé `<motif>/<n>`
 *  (`CADRE_DES_MOTIFS`, `DESSINS_DES_MOTIFS`). */
export interface MotifsDuProjet { largeur: number; hauteur: number; dessins: Readonly<Record<string, string>> }

/** Le `<svg>` du plan `monde`, au repère de son cadre, ses symboles dessinés par `motifs`. */
export function dessinerLaCarte(monde: MondeAMontrer, motifs: MotifsDuProjet): string {
  const { w: L, h: H } = monde.cadre;
  const cote = monde.symbole * L;
  const haut = (cote * motifs.hauteur) / motifs.largeur;
  const corps = monde.corps * L;
  const point = new Map(monde.lieux.map((l) => [l.id, [l.x * L, l.y * H] as const]));
  /** Le corps `c` et son halo, en style d'un `<tspan>`. */
  const style = (c: number) => `font-size:${c}px;stroke-width:${monde.halo * c}px`;
  const routes = monde.routes.map((r) => {
    const [x1, y1] = point.get(r.de)!;
    const [x2, y2] = point.get(r.vers)!;
    return `<line class="route" data-route="${esc(r.route)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  });
  const lieux = monde.lieux.map((l) => {
    const [x, y] = point.get(l.id)!;
    const marque = l.symbole
      ? `<svg class="symbole" x="${x - cote / 2}" y="${y - haut / 2}" width="${cote}" height="${haut}" viewBox="0 0 ${motifs.largeur} ${motifs.hauteur}">${motifs.dessins[l.symbole]}</svg>`
      : `<circle cx="${x}" cy="${y}" r="${cote / 4}"/>`;
    const e = l.etiquette;
    const corpsDuNom = (l.bandeau ? monde.corpsDuBandeau : monde.corps) * L;
    const nom = e
      ? `<text x="${e.x * L}" y="${e.y * H}" text-anchor="${ANCRE[e.ancre]}"><tspan class="nom" x="${e.x * L}" style="${style(corpsDuNom)}">${esc(l.nom)}</tspan>`
        + l.lignes.map((g, i) => `<tspan class="${g.genre}" x="${e.x * L}" dy="${(i ? corps : corpsDuNom) * monde.interligne}" style="${style(corps)}">${esc(g.nom)}</tspan>`).join('')
        + '</text>'
      : '';
    return `<g class="lieu${l.ici ? ' ici' : ''}${l.bandeau ? ' capitale' : ''}" data-lieu="${esc(l.id)}"><title>${esc(l.nom)}</title>${marque}${nom}</g>`;
  });
  const { emprise: e } = monde;
  return `<svg class="carte-du-monde" viewBox="${e.x * L} ${e.y * H} ${e.largeur * L} ${e.hauteur * H}" role="img" aria-label="Carte du monde">`
    + `<g class="routes">${routes.join('')}</g><g class="lieux">${lieux.join('')}</g></svg>`;
}
