/**
 * LES COMPAGNIES SUR LA CARTE DU MONDE DES PIONS (MyEdO/game#5858) : chaque compagnie du plan (`PlanMisEnPage.compagnies`)
 * en pion, un écu à la teinte de sa faction marqué de son effectif, et de l'emblème de sa faction quand elle en a un
 * (MyEdO/game#5638), planté à son lieu (les compagnies d'un même lieu
 * côte à côte au-dessus de son symbole) ou au point de sa marche sur sa route, à côté quand il y couvrirait un nom ; le trajet qui lui reste, en pointillés
 * jusqu'au lieu qu'elle vise, fléché ; les rencontres marquées à leur lieu ou au milieu de leur route. Chaque marque
 * garde sa taille à l'écran : sa taille au plan divisée par le zoom du niveau, comme le symbole d'un lieu.
 */
import { ecu, poseDeLEmbleme, styleDeLaTeinte, type DessinsDeLaCarte, type MondeAMontrer } from './carte';
import { HERALDIQUE_DE_LA_CARTE, LARGEUR_DU_PION, piedsDesPions, pointDuLieuDuPlan, teintesDesFactions } from '../../src/hote/projection';
import { pointeDeFleche } from '../kit/elements';
import { apercuDe, esc, type Apercu } from '../kit/kit';

const { pion: PION } = HERALDIQUE_DE_LA_CARTE;

/** Une compagnie du plan. */
export type CompagnieAMontrer = MondeAMontrer['compagnies'][number];

/** Le contenu d'un écu large de `l`, sa pointe à l'origine : l'écu, et son effectif ; sous l'emblème `embleme` (document
 *  SVG), sur son disque, quand la faction en a un, l'effectif plus petit vers la pointe. */
const contenuDeLEcu = (l: number, effectif: number, embleme: string | undefined): string =>
  `<path class="ecu" d="${ecu(l)}"/>`
  + (embleme
    ? `<circle class="fond-d-embleme" cx="0" cy="${-l * PION.disque.haut}" r="${l * PION.disque.rayon}"/>${poseDeLEmbleme(embleme, 0, -l * PION.disque.haut, l * PION.disque.embleme)}<text class="effectif" x="0" y="${-l * PION.sousLEmbleme.haut}" style="font-size:${l * PION.sousLEmbleme.corps}px">${effectif}</text>`
    : `<text class="effectif" x="0" y="${-l * PION.effectif.haut}" style="font-size:${l * PION.effectif.corps}px">${effectif}</text>`);

/** L'emblème de la faction de `c`, son document SVG parmi `emblemes`, `undefined` sans lui. */
export const emblemeDeLaCompagnie = (c: CompagnieAMontrer, emblemes: DessinsDeLaCarte['emblemes']): string | undefined =>
  c.faction?.embleme === undefined ? undefined : emblemes[c.faction.embleme];

/** L'écu seul, en `<svg>` complet de `taille` pixels, à la teinte `teinte`, marqué de l'emblème `embleme` (document SVG,
 *  absent sans lui) : le portrait d'une compagnie. */
export const ecuDeLaCompagnie = (teinte: string, effectif: number, taille = 56, embleme?: string): string =>
  `<svg class="ecu-de-compagnie"${styleDeLaTeinte(teinte)} width="${taille}" height="${taille}" viewBox="-12 -26 24 28" aria-hidden="true">${contenuDeLEcu(20, effectif, embleme)}</svg>`;

/** Ce que les marques des compagnies disent d'elles et des rencontres : l'aperçu de chaque compagnie et la compagnie
 *  choisie, les rencontres et l'aperçu de chacune, et le document SVG de chaque emblème par son id
 *  (`DessinsDeLaCarte.emblemes`). */
export interface MarquesDesCompagnies {
  apercu: (c: CompagnieAMontrer) => Apercu;
  emblemes: DessinsDeLaCarte['emblemes'];
  choisie: string | null;
  rencontres: readonly RencontreAMarquer[];
}

/** Une rencontre à marquer : à un lieu, ou sur la route entre deux lieux du plan ; son aperçu, et les attributs et le
 *  libellé de son bouton quand un geste du projet la revoit. */
export interface RencontreAMarquer { ou: { lieu: string } | { entre: readonly [string, string] }; apercu: Apercu; revoir?: { attrs: string; geste: string } }

/** Le point de la rencontre `r` du plan `monde`, en fractions du plan : son lieu, ou le milieu de sa route. */
export function pointDeLaRencontre(monde: MondeAMontrer, r: RencontreAMarquer): { x: number; y: number } {
  if ('lieu' in r.ou) return pointDuLieuDuPlan(monde, r.ou.lieu);
  const [a, b] = r.ou.entre.map((id) => pointDuLieuDuPlan(monde, id));
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Le groupe des compagnies du plan `monde` au niveau d'indice `niveau`, ses noms à l'échelle `echelle`, au repère du
 *  cadre : les marques des rencontres, puis le trajet qui reste à chaque compagnie en marche (pointillés à sa teinte,
 *  fléchés au lieu visé ; plus épais pour la choisie), puis chaque pion (`data-compagnie`, son aperçu au survol, la choisie sur son anneau). */
export function dessinerLesCompagnies(monde: MondeAMontrer, niveau: number, echelle: number, m: MarquesDesCompagnies): string {
  const { w: L, h: H } = monde.cadre;
  const cote = (monde.symbole * L) / monde.niveaux[niveau];
  const teinte = teintesDesFactions(monde);
  const pieds = piedsDesPions(monde, niveau, echelle);
  const rencontres = m.rencontres.map((r) => {
    const p = pointDeLaRencontre(monde, r);
    const rayon = cote * 0.22;
    const [x, y] = [p.x * L, p.y * H];
    return `<g class="rencontre"${r.revoir ? ` role="button" tabindex="-1" ${r.revoir.attrs}` : ''}${apercuDe(r.apercu)}><circle cx="${x}" cy="${y}" r="${rayon}"/><circle class="lueur" cx="${x}" cy="${y}" r="${rayon}"/>`
      + `<path d="M${x - rayon * 0.55} ${y - rayon * 0.55}L${x + rayon * 0.55} ${y + rayon * 0.55}M${x + rayon * 0.55} ${y - rayon * 0.55}L${x - rayon * 0.55} ${y + rayon * 0.55}"/></g>`;
  });
  const trajets = monde.compagnies.flatMap((c) => {
    if (!('marche' in c.ou)) return [];
    const a = pieds.get(c.id)!;
    const v = pointDuLieuDuPlan(monde, c.ou.marche.vers);
    const [bx, by] = [v.x * L, v.y * H];
    const long = Math.hypot(bx - a.x, by - a.y) || 1;
    const [ux, uy] = [(bx - a.x) / long, (by - a.y) / long];
    const f = cote * 0.16;
    const pointe = pointeDeFleche(bx, by, ux, uy, f);
    const choisie = c.id === m.choisie ? ' choisie' : '';
    const trait = `x1="${a.x}" y1="${a.y}" x2="${bx}" y2="${by}"`;
    return [`<g class="trajet${choisie}"${styleDeLaTeinte(teinte(c.faction))} data-trajet="${esc(c.id)}"><line class="sous-trait" ${trait}/><line ${trait} stroke-dasharray="${cote * 0.11} ${cote * 0.07}"/><path d="${pointe}"/></g>`];
  });
  const largeur = cote * LARGEUR_DU_PION;
  const pions = monde.compagnies.map((c) => {
    const p = pieds.get(c.id)!;
    const choisie = c.id === m.choisie;
    const anneau = `cx="0" cy="0" rx="${largeur * 0.75}" ry="${largeur * 0.3}"`;
    return `<g class="pion-de-compagnie${choisie ? ' choisie' : ''}"${styleDeLaTeinte(teinte(c.faction))} data-compagnie="${esc(c.id)}" transform="translate(${p.x} ${p.y})" role="button" tabindex="-1"${apercuDe(m.apercu(c))}>`
      + (choisie ? `<ellipse class="lueur" ${anneau}/><ellipse class="anneau" ${anneau}/>` : '')
      + `${contenuDeLEcu(largeur, c.membres.length, emblemeDeLaCompagnie(c, m.emblemes))}</g>`;
  });
  return `<g class="compagnies"><g class="rencontres">${rencontres.join('')}</g><g class="trajets">${trajets.join('')}</g><g class="pions">${pions.join('')}</g></g>`;
}
