/**
 * LA CARTE DU MONDE DES PIONS (MyEdO/game#5584) : le monde de la carte de la partie (`Projection.monde`,
 * `src/hote/projection.ts`) dessiné en `<svg>` : chaque lieu du plan à sa position, avec son nom, chaque route en segment
 * d'un lieu à l'autre, et sous chaque lieu tenu ou occupé le nom de son tenant, quand la vue le nomme, et ses compagnies.
 * Un lieu à symbole (`LieuDuPlan.symbole`) pose son dessin, que le projet donne (`MotifsDuProjet`). MyEdO/game#5628
 */
import type { Projection } from '../../src/hote/projection';
import { esc } from '../kit/kit';

/** Le monde de la carte que la projection porte. */
export type MondeAMontrer = NonNullable<Projection['monde']>;

/** Le cadre du dessin, en unités du `viewBox`, aux proportions du plan de la carte. */
const LARGEUR = 1000;
const HAUTEUR = 640;
/** L'interligne des noms sous un lieu. */
const INTERLIGNE = 15;

/** Les dessins des symboles que le projet donne : le cadre de chaque dessin et chaque dessin par sa clé `<motif>/<n>`
 *  (`CADRE_DES_MOTIFS`, `DESSINS_DES_MOTIFS`). */
export interface MotifsDuProjet { largeur: number; hauteur: number; dessins: Readonly<Record<string, string>> }

/** Le `<svg>` du monde `monde`, ses symboles dessinés par `motifs`. */
export function dessinerLaCarte(monde: MondeAMontrer, motifs: MotifsDuProjet): string {
  const cote = monde.plan.symbole * LARGEUR;
  const haut = (cote * motifs.hauteur) / motifs.largeur;
  const point = new Map(monde.plan.lieux.map((l) => [l.id, [l.x * LARGEUR, l.y * HAUTEUR] as const]));
  const occupe = new Map(monde.lieux.map((l) => [l.lieu as string, l]));
  const routes = monde.plan.routes.map((r) => {
    const [x1, y1] = point.get(r.de)!;
    const [x2, y2] = point.get(r.vers)!;
    return `<line class="route" data-route="${esc(r.route)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  });
  const lieux = monde.plan.lieux.map((l) => {
    const [x, y] = point.get(l.id)!;
    const o = occupe.get(l.id);
    const dessous = o ? [
      ...(o.tenue.tenant?.nom ? [`<tspan class="tenant" x="${x}" dy="${INTERLIGNE}">${esc(o.tenue.tenant.nom)}</tspan>`] : []),
      ...o.compagnies.map((c) => `<tspan class="compagnie" x="${x}" dy="${INTERLIGNE}">${esc(c.nom)}</tspan>`),
    ].join('') : '';
    const marque = l.symbole
      ? `<svg class="symbole" x="${x - cote / 2}" y="${y - haut / 2}" width="${cote}" height="${haut}" viewBox="0 0 ${motifs.largeur} ${motifs.hauteur}">${motifs.dessins[l.symbole]}</svg>`
      : `<circle cx="${x}" cy="${y}" r="6"/>`;
    const nom = l.symbole ? y + haut / 2 + INTERLIGNE : y + 20;
    return `<g class="lieu${l.ici ? ' ici' : ''}${l.bandeau ? ' capitale' : ''}" data-lieu="${esc(l.id)}">${marque}`
      + `<text x="${x}" y="${nom}"><tspan class="nom" x="${x}">${esc(l.nom)}</tspan>${dessous}</text></g>`;
  });
  return `<svg class="carte-du-monde" viewBox="0 0 ${LARGEUR} ${HAUTEUR}" role="img" aria-label="Carte du monde">`
    + `<g class="routes">${routes.join('')}</g><g class="lieux">${lieux.join('')}</g></svg>`;
}
