/**
 * LES COMPAGNIES SUR LA CARTE DU MONDE DES PIONS (MyEdO/game#5858) : chaque compagnie du plan (`PlanMisEnPage.compagnies`)
 * en pion, un écu à la teinte de sa faction marqué de son effectif, et de l'emblème de sa faction quand elle en a un
 * (MyEdO/game#5638), planté à son lieu (les compagnies d'un même lieu
 * côte à côte au-dessus de son symbole) ou au point de sa marche sur sa route, à côté quand il y couvrirait un nom ; le trajet qui lui reste, en pointillés
 * jusqu'au lieu qu'elle vise, fléché ; les rencontres marquées à leur lieu ou au milieu de leur route. Chaque marque
 * garde sa taille à l'écran : sa taille au plan divisée par le zoom du niveau, comme le symbole d'un lieu.
 */
import { poseDeLEmbleme, type DessinsDeLaCarte, type MondeAMontrer } from './carte';
import { horsDesNoms } from '../../src/hote/projection';
import { apercuDe, esc, type Apercu } from '../kit/kit';

/** Une compagnie du plan. */
export type CompagnieAMontrer = MondeAMontrer['compagnies'][number];

/** Le nombre de teintes de faction (`--teinte-<n>` de `pions.css`) ; au-delà, elles reviennent. */
const TEINTES = 12;

/** La teinte de chaque faction des compagnies `compagnies` : son rang parmi leurs factions triées par id, que
 *  `pions.css` peint (`teinte-<n>`) ; une compagnie sans faction est `sans-faction`. */
export function teintesDesFactions(compagnies: readonly CompagnieAMontrer[]): (c: CompagnieAMontrer) => string {
  const ids = [...new Set(compagnies.flatMap((c) => (c.faction ? [c.faction.id] : [])))].sort();
  return (c) => (c.faction ? `teinte-${ids.indexOf(c.faction.id) % TEINTES}` : 'sans-faction');
}

/** Le point du lieu `id` du plan `monde`, en fractions du plan. */
const pointDuLieu = (monde: MondeAMontrer, id: string) => {
  const l = monde.lieux.find((x) => x.id === id)!;
  return { x: l.x, y: l.y };
};

/** Le point de la compagnie `c` du plan `monde`, en fractions du plan : son lieu, ou le point de sa marche, à la part
 *  faite de sa route en ligne droite d'un lieu à l'autre. */
export function pointDeLaCompagnie(monde: MondeAMontrer, c: CompagnieAMontrer): { x: number; y: number } {
  if ('lieu' in c.ou) return pointDuLieu(monde, c.ou.lieu);
  const { de, vers, part } = c.ou.marche;
  const a = pointDuLieu(monde, de);
  const b = pointDuLieu(monde, vers);
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
}

/** La largeur d'un pion, en symboles de lieu. */
const LARGEUR_DU_PION = 0.62;

/** Où se plante le pion de chaque compagnie du plan `monde` au niveau d'indice `niveau`, ses noms à l'échelle `echelle`,
 *  au repère du cadre : la pointe de son écu. Les compagnies d'un même lieu côte à côte, au-dessus du milieu de son
 *  symbole, une compagnie en marche à son point ; sinon dessous, à droite puis à gauche de lui : à la première place où
 *  la rangée ne couvre aucun nom montré (`horsDesNoms`), la première quand toutes en couvrent un. */
export function piedsDesPions(monde: MondeAMontrer, niveau: number, echelle: number): ReadonlyMap<string, { x: number; y: number }> {
  const { w: L, h: H } = monde.cadre;
  const cote = (monde.symbole * L) / monde.niveaux[niveau];
  const largeur = cote * LARGEUR_DU_PION;
  const pas = largeur * 1.1;
  const haut = largeur * 1.2;
  const libre = horsDesNoms(monde, niveau, echelle);
  const rangees = new Map<string, CompagnieAMontrer[]>();
  for (const c of monde.compagnies) {
    const cle = 'lieu' in c.ou ? c.ou.lieu : c.id;
    rangees.set(cle, [...(rangees.get(cle) ?? []), c]);
  }
  return new Map([...rangees.values()].flatMap((rangee) => {
    const p = pointDeLaCompagnie(monde, rangee[0]);
    const [x, y] = [p.x * L, p.y * H];
    const long = largeur + pas * (rangee.length - 1);
    const places = [
      [0, 'lieu' in rangee[0].ou ? -cote * 0.15 : 0], [0, cote / 2 + haut], [cote / 2 + long / 2, haut / 2], [-cote / 2 - long / 2, haut / 2],
    ];
    const [dx, dy] = places.find(([dx, dy]) => libre({ x: x + dx - long / 2, y: y + dy - haut, l: long, h: haut })) ?? places[0];
    return rangee.map((c, i) => [c.id, { x: x + dx + (i - (rangee.length - 1) / 2) * pas, y: y + dy }] as const);
  }));
}

/** L'écu d'un pion large de `l`, sa pointe à l'origine. */
const ecu = (l: number) => {
  const a = l / 2;
  const h = l * 1.2;
  return `M${-a} ${-h}H${a}V${-h * 0.45}Q${a} ${-h * 0.12} 0 0Q${-a} ${-h * 0.12} ${-a} ${-h * 0.45}Z`;
};

/** Le contenu d'un écu large de `l`, sa pointe à l'origine : l'écu, et son effectif ; sous l'emblème `embleme` (document
 *  SVG), sur son disque, quand la faction en a un, l'effectif plus petit vers la pointe. */
const contenuDeLEcu = (l: number, effectif: number, embleme: string | undefined): string =>
  `<path class="ecu" d="${ecu(l)}"/>`
  + (embleme
    ? `<circle class="fond-d-embleme" cx="0" cy="${-l * 0.78}" r="${l * 0.3}"/>${poseDeLEmbleme(embleme, 0, -l * 0.78, l * 0.46)}<text class="effectif" x="0" y="${-l * 0.32}" style="font-size:${l * 0.34}px">${effectif}</text>`
    : `<text class="effectif" x="0" y="${-l * 0.68}" style="font-size:${l * 0.62}px">${effectif}</text>`);

/** L'emblème de la faction de `c`, son document SVG parmi `emblemes`, `undefined` sans lui. */
export const emblemeDeLaCompagnie = (c: CompagnieAMontrer, emblemes: DessinsDeLaCarte['emblemes']): string | undefined =>
  c.faction?.embleme === undefined ? undefined : emblemes[c.faction.embleme];

/** L'écu seul, en `<svg>` complet de `taille` pixels, à la teinte `teinte`, marqué de l'emblème `embleme` (document SVG,
 *  absent sans lui) : le portrait d'une compagnie. */
export const ecuDeLaCompagnie = (teinte: string, effectif: number, taille = 56, embleme?: string): string =>
  `<svg class="ecu-de-compagnie ${teinte}" width="${taille}" height="${taille}" viewBox="-12 -26 24 28" aria-hidden="true">${contenuDeLEcu(20, effectif, embleme)}</svg>`;

/** Ce que les marques des compagnies disent d'elles et des rencontres : l'aperçu de chaque compagnie et la compagnie
 *  choisie, les rencontres et l'aperçu de chacune, et le document SVG de chaque emblème par son id
 *  (`DessinsDeLaCarte.emblemes`). */
export interface MarquesDesCompagnies {
  apercu: (c: CompagnieAMontrer) => Apercu;
  emblemes: DessinsDeLaCarte['emblemes'];
  choisie: string | null;
  rencontres: readonly RencontreAMarquer[];
}

/** Une rencontre à marquer : à un lieu, ou sur la route entre deux lieux du plan ; son aperçu et les attributs de son
 *  bouton (le geste du projet qui la revoit). */
export interface RencontreAMarquer { ou: { lieu: string } | { entre: readonly [string, string] }; apercu: Apercu; attrs: string }

/** Le point de la rencontre `r` du plan `monde`, en fractions du plan : son lieu, ou le milieu de sa route. */
export function pointDeLaRencontre(monde: MondeAMontrer, r: RencontreAMarquer): { x: number; y: number } {
  if ('lieu' in r.ou) return pointDuLieu(monde, r.ou.lieu);
  const [a, b] = r.ou.entre.map((id) => pointDuLieu(monde, id));
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Le groupe des compagnies du plan `monde` au niveau d'indice `niveau`, ses noms à l'échelle `echelle`, au repère du
 *  cadre : les marques des rencontres, puis le trajet qui reste à chaque compagnie en marche (pointillés à sa teinte,
 *  fléchés au lieu visé ; plus épais pour la choisie), puis chaque pion (`data-compagnie`, son aperçu au survol, la choisie sur son anneau). */
export function dessinerLesCompagnies(monde: MondeAMontrer, niveau: number, echelle: number, m: MarquesDesCompagnies): string {
  const { w: L, h: H } = monde.cadre;
  const cote = (monde.symbole * L) / monde.niveaux[niveau];
  const teinte = teintesDesFactions(monde.compagnies);
  const pieds = piedsDesPions(monde, niveau, echelle);
  const rencontres = m.rencontres.map((r) => {
    const p = pointDeLaRencontre(monde, r);
    const rayon = cote * 0.22;
    const [x, y] = [p.x * L, p.y * H];
    return `<g class="rencontre" role="button" tabindex="-1" ${r.attrs}${apercuDe(r.apercu)}><circle cx="${x}" cy="${y}" r="${rayon}"/>`
      + `<path d="M${x - rayon * 0.55} ${y - rayon * 0.55}L${x + rayon * 0.55} ${y + rayon * 0.55}M${x + rayon * 0.55} ${y - rayon * 0.55}L${x - rayon * 0.55} ${y + rayon * 0.55}"/></g>`;
  });
  const trajets = monde.compagnies.flatMap((c) => {
    if (!('marche' in c.ou)) return [];
    const a = pieds.get(c.id)!;
    const v = pointDuLieu(monde, c.ou.marche.vers);
    const [bx, by] = [v.x * L, v.y * H];
    const long = Math.hypot(bx - a.x, by - a.y) || 1;
    const [ux, uy] = [(bx - a.x) / long, (by - a.y) / long];
    const f = cote * 0.16;
    const pointe = `M${bx} ${by}L${bx - ux * f * 1.6 - uy * f} ${by - uy * f * 1.6 + ux * f}L${bx - ux * f * 1.6 + uy * f} ${by - uy * f * 1.6 - ux * f}Z`;
    const choisie = c.id === m.choisie ? ' choisie' : '';
    const trait = `x1="${a.x}" y1="${a.y}" x2="${bx}" y2="${by}"`;
    return [`<g class="trajet ${teinte(c)}${choisie}" data-trajet="${esc(c.id)}"><line class="sous-trait" ${trait}/><line ${trait} stroke-dasharray="${cote * 0.11} ${cote * 0.07}"/><path d="${pointe}"/></g>`];
  });
  const largeur = cote * LARGEUR_DU_PION;
  const pions = monde.compagnies.map((c) => {
    const p = pieds.get(c.id)!;
    const choisie = c.id === m.choisie;
    return `<g class="pion-de-compagnie ${teinte(c)}${choisie ? ' choisie' : ''}" data-compagnie="${esc(c.id)}" transform="translate(${p.x} ${p.y})" role="button" tabindex="-1"${apercuDe(m.apercu(c))}>`
      + (choisie ? `<ellipse class="anneau" cx="0" cy="0" rx="${largeur * 0.75}" ry="${largeur * 0.3}"/>` : '')
      + `${contenuDeLEcu(largeur, c.membres.length, emblemeDeLaCompagnie(c, m.emblemes))}</g>`;
  });
  return `<g class="compagnies"><g class="rencontres">${rencontres.join('')}</g><g class="trajets">${trajets.join('')}</g><g class="pions">${pions.join('')}</g></g>`;
}
