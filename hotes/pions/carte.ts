/**
 * LA CARTE DU MONDE DES PIONS (MyEdO/game#5584) : le plan mis en page de la carte de la partie (`Projection.monde`,
 * `src/hote/projection.ts`) dessiné en deux `<svg>` superposés, cadrés sur une fenêtre de son emprise. Le sol
 * (`dessinerLeSol`), le même à tous les niveaux de zoom : le décor du plan (`DecorDuPlan`), ses fragments tels que le
 * noyau les compose, son sol d'abord, ses poses à l'échelle de la carte, et chaque route en segment d'un lieu à l'autre.
 * Les lieux (`dessinerLaCarte`), à l'un des niveaux : chaque lieu du plan à sa position, son symbole entier et son nom au
 * coin que le plan pose à partir de son niveau d'apparition, son symbole réduit avant lui, le nom suivi de ses lignes et
 * dessiné après toutes les marques des lieux. Un lieu ou une pose à symbole cite son dessin, que le projet donne
 * (`DessinsDeLaCarte`), posé une fois ; un lieu à emblème, le sien, en pastille au coin de sa marque (MyEdO/game#5638). Un nom en cartouche s'écrit sur le ruban que le plan pose, à la largeur qu'il lui
 * donne. MyEdO/game#5628, MyEdO/game#5630, MyEdO/game#5642, MyEdO/game#5651, MyEdO/game#5652, MyEdO/game#5728
 */
import { etiquetteAuNiveau, marqueAuNiveau, type Projection } from '../../src/hote/projection';
import { apercuDe, esc, type Apercu } from '../kit/kit';

/** Le plan mis en page que la projection porte. */
export type MondeAMontrer = NonNullable<Projection['monde']>;
type LieuAMontrer = MondeAMontrer['lieux'][number];

/** L'ancre SVG (`text-anchor`) de chaque ancre d'étiquette. */
const ANCRE = { debut: 'start', milieu: 'middle', fin: 'end' } as const;

/** Les dessins des symboles que le projet donne : le cadre de chaque dessin et chaque dessin par sa clé `<motif>/<n>`
 *  (`CADRE_DES_MOTIFS`, `DESSINS_DES_MOTIFS`). */
export interface MotifsDuProjet { largeur: number; hauteur: number; dessins: Readonly<Record<string, string>> }

/** Les dessins de la carte du monde que le projet donne : ceux des symboles, et le document SVG de chaque emblème par
 *  son id (entrées `embleme` de la garde-robe). MyEdO/game#5638 */
export interface DessinsDeLaCarte extends MotifsDuProjet { emblemes: Readonly<Record<string, string>> }

/** Le `<use>` du dessin d'id `id`, large de `l` au cadre des motifs `motifs`, centré sur `x`, `y`, retourné autour de
 *  son axe en `miroir`. */
export const poseDuSymbole = (id: string, motifs: MotifsDuProjet, x: number, y: number, l: number, miroir = false): string => {
  const h = (l * motifs.hauteur) / motifs.largeur;
  return `<use class="symbole" href="#${esc(id)}" x="${x - l / 2}" y="${y - h / 2}" width="${l}" height="${h}"${miroir ? ` transform="matrix(-1 0 0 1 ${2 * x} 0)"` : ''}/>`;
};

/** L'id de chaque dessin que citent les clés `cles` (`<motif>/<n>`), posé une fois : `<prefixe>motif-<rang>`. */
export const refDesMotifs = (cles: readonly string[], prefixe: string): ReadonlyMap<string, string> =>
  new Map([...new Set(cles)].map((cle, n) => [cle, `${prefixe}motif-${n}`]));

/** Le `<symbol>` de chaque dessin de `ref` (sa clé `<motif>/<n>` vers son id), au cadre des motifs `motifs`. */
export const symbolesDesMotifs = (ref: ReadonlyMap<string, string>, motifs: MotifsDuProjet): string =>
  [...ref].map(([cle, id]) => `<symbol id="${esc(id)}" viewBox="0 0 ${motifs.largeur} ${motifs.hauteur}">${motifs.dessins[cle]}</symbol>`).join('');

/** Le document SVG d'emblème `svg`, étiré à la boîte qui le reçoit. */
const emblemeEtire = (svg: string): string => `<svg width="100%" height="100%"${svg.slice(svg.indexOf('<svg') + '<svg'.length)}`;

/** Le `<symbol>` de chaque emblème de `ref` (son id vers celui de son symbole), dessiné par `emblemes`. MyEdO/game#5638 */
export const symbolesDesEmblemes = (ref: ReadonlyMap<string, string>, emblemes: DessinsDeLaCarte['emblemes']): string =>
  [...ref].map(([embleme, id]) => `<symbol id="${esc(id)}">${emblemeEtire(emblemes[embleme])}</symbol>`).join('');

/** L'emblème de document SVG `svg`, dans le carré de côté `l` centré sur `x`, `y`. MyEdO/game#5638 */
export const poseDeLEmbleme = (svg: string, x: number, y: number, l: number): string =>
  `<svg class="embleme" x="${x - l / 2}" y="${y - l / 2}" width="${l}" height="${l}">${emblemeEtire(svg)}</svg>`;

/** La largeur de la pastille de l'emblème d'un lieu, en largeurs de sa marque. */
const PASTILLE_DE_L_EMBLEME = 0.5;

/** Le groupe du décor `decor` d'un plan au cadre `L` × `H` : ses fragments tels quels, puis chaque pose à la largeur
 *  `cote` d'un symbole à son échelle, citant son dessin par `ref`. */
export const groupeDuDecor = (decor: MondeAMontrer['decor'], ref: ReadonlyMap<string, string>, motifs: MotifsDuProjet, L: number, H: number, cote: number): string =>
  `<g class="decor">${decor.fragments.join('')}${decor.poses.map((p) => poseDuSymbole(ref.get(p.symbole)!, motifs, p.x * L, p.y * H, cote * p.echelle, p.miroir)).join('')}</g>`;

/** Ce que la page montre du plan : l'indice de son niveau de zoom (`MondeAMontrer.niveaux`) et le centre de sa fenêtre,
 *  en fractions du plan. */
export interface VueDeLaCarte { niveau: number; centre: { x: number; y: number } }

/** La vue `vue` du plan `monde` bornée : son niveau parmi ceux du plan, son centre tel que sa fenêtre (l'emprise réduite
 *  du zoom du niveau) reste dans l'emprise. */
export function bornerLaVue(monde: MondeAMontrer, vue: VueDeLaCarte): VueDeLaCarte {
  const niveau = Math.max(0, Math.min(monde.niveaux.length - 1, vue.niveau));
  const { x, y, largeur, hauteur } = monde.emprise;
  const z = monde.niveaux[niveau];
  const dans = (v: number, debut: number, etendue: number) => Math.max(debut + etendue / z / 2, Math.min(debut + etendue - etendue / z / 2, v));
  return { niveau, centre: { x: dans(vue.centre.x, x, largeur), y: dans(vue.centre.y, y, hauteur) } };
}

/** La `viewBox` de la vue `vue` du plan `monde` (`bornerLaVue`), au repère de son cadre. */
export function viewBoxDeLaVue(monde: MondeAMontrer, vue: VueDeLaCarte): string {
  const { niveau, centre } = bornerLaVue(monde, vue);
  const { w: L, h: H } = monde.cadre;
  const z = monde.niveaux[niveau];
  const l = (monde.emprise.largeur * L) / z;
  const h = (monde.emprise.hauteur * H) / z;
  return `${centre.x * L - l / 2} ${centre.y * H - h / 2} ${l} ${h}`;
}

/** Ce qu'un écran pose sur la carte : l'aperçu de chaque lieu au survol (`apercuDe` du kit ; sans lui, son nom en
 *  `<title>`), son calque entre les marques des lieux et leurs noms (`calque`, au repère du cadre : un nom reste lisible
 *  sur un pion), l'échelle de chaque nom autour de son ancre (`echelle`, 1 par défaut : le corps que le plan lui donne
 *  pour sa boîte, `Plan.ecran`), et le lieu choisi, cerclé (`choisi`). */
export interface OptionsDeLaCarte { apercuDuLieu?: (l: LieuAMontrer) => Apercu; calque?: string; echelle?: number; choisi?: string | null }

/** Le `<svg>` du sol du plan `monde`, au repère de son cadre, sans `viewBox` (l'écran la pose) : son décor, ses symboles
 *  dessinés par `motifs`, et chaque route en segment d'un lieu à l'autre. Il ne change pas d'un niveau de zoom à l'autre. */
export function dessinerLeSol(monde: MondeAMontrer, motifs: MotifsDuProjet): string {
  const { w: L, h: H } = monde.cadre;
  const point = new Map(monde.lieux.map((l) => [l.id, [l.x * L, l.y * H] as const]));
  const ref = refDesMotifs(monde.decor.poses.map((p) => p.symbole), 'sol-');
  const routes = monde.routes.map((r) => {
    const [x1, y1] = point.get(r.de)!;
    const [x2, y2] = point.get(r.vers)!;
    return `<line class="route" data-route="${esc(r.route)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  });
  return `<svg class="sol-de-la-carte" aria-hidden="true"><defs>${symbolesDesMotifs(ref, motifs)}</defs>${groupeDuDecor(monde.decor, ref, motifs, L, H, monde.symbole * L)}<g class="routes">${routes.join('')}</g></svg>`;
}

/** Le `<svg>` des lieux du plan `monde` à la vue `vue`, au repère de son cadre, par-dessus son sol (`dessinerLeSol`) :
 *  chaque lieu à sa position, son symbole dessiné par `motifs`, et le nom de chaque lieu nommé au niveau, suivi des
 *  lignes de tenant (une compagnie se dessine en pion, `dessinerLesCompagnies`). */
export function dessinerLaCarte(monde: MondeAMontrer, motifs: DessinsDeLaCarte, vue: VueDeLaCarte, o: OptionsDeLaCarte = {}): string {
  const { w: L, h: H } = monde.cadre;
  const { niveau } = bornerLaVue(monde, vue);
  const z = monde.niveaux[niveau];
  const k = o.echelle ?? 1;
  const cote = (monde.symbole * L) / z;
  const corps = (monde.corps * L) / z;
  const point = new Map(monde.lieux.map((l) => [l.id, [l.x * L, l.y * H] as const]));
  const ref = refDesMotifs(monde.lieux.flatMap((l) => (l.symbole ? [l.symbole] : [])), '');
  const refEmblemes = refDesMotifs(monde.lieux.flatMap((l) => (l.embleme ? [l.embleme] : [])), 'embleme-');
  /** Le corps `c` et son halo, en style d'un `<tspan>`. */
  const style = (c: number) => `font-size:${c}px;stroke-width:${monde.halo * c}px`;
  /** Le nom posé `e` du lieu `l` à la position `x`, `y` : son ruban s'il est en cartouche, son nom (à la largeur que le
   *  plan lui donne, en cartouche), puis ses lignes, la première sous le ruban ou à une interligne du nom ; le tout à
   *  l'échelle `k` autour de son ancre. */
  const nomPose = (l: LieuAMontrer, x: number, y: number, e: NonNullable<LieuAMontrer['etiquette']>) => {
    const corpsDuNom = (e.corps * L) / z;
    const ex = x + (e.dx * L) / z;
    const ey = y + (e.dy * H) / z;
    const c = 'cartouche' in e ? e.cartouche : null;
    const ruban = c ? `<rect class="cartouche ${l.bandeau}" x="${x + (c.dx * L) / z}" y="${y + (c.dy * H) / z}" width="${(c.largeur * L) / z}" height="${(c.hauteur * H) / z}"/>` : '';
    const largeur = 'cartouche' in e ? ` textLength="${(e.largeur * L) / z}" lengthAdjust="spacing"` : '';
    const sousLeNom = c ? ((c.dy + c.hauteur - e.dy) * H) / z : corpsDuNom * monde.interligne;
    const nom = `${ruban}<text x="${ex}" y="${ey}" text-anchor="${ANCRE[e.ancre]}"><tspan class="nom" x="${ex}"${largeur} style="${style(corpsDuNom)}">${esc(l.nom)}</tspan>`
      + l.lignes.filter((g) => g.genre === 'tenant').map((g, i) => `<tspan class="${g.genre}" x="${ex}" dy="${i ? corps * monde.interligne : sousLeNom}" style="${style(corps)}">${esc(g.nom)}</tspan>`).join('')
      + '</text>';
    return k === 1 ? nom : `<g transform="matrix(${k} 0 0 ${k} ${ex * (1 - k)} ${ey * (1 - k)})">${nom}</g>`;
  };
  /** Le nœud du lieu `l`, sa classe et son id, autour de `contenu`. */
  const noeud = (l: LieuAMontrer, contenu: string) => `<g class="lieu${l.ici ? ' ici' : ''}${l.bandeau ? ` ${l.bandeau}` : ''}${l.id === o.choisi ? ' choisi' : ''}" data-lieu="${esc(l.id)}"${o.apercuDuLieu ? apercuDe(o.apercuDuLieu(l)) : ''}>${contenu}</g>`;
  /** Chaque lieu à sa position, lisible au survol : son symbole à son échelle au niveau (`marqueAuNiveau`), son cercle
   *  sans symbole, la pastille de son emblème au coin haut droit de sa marque, et sa prise, un disque sans peinture large
   *  d'un symbole qui reçoit le pointeur, cerclée au lieu choisi. */
  const marques = monde.lieux.map((l) => {
    const [x, y] = point.get(l.id)!;
    const m = marqueAuNiveau(monde, l, niveau);
    const marque = m
      ? poseDuSymbole(ref.get(m.symbole)!, motifs, x, y, cote * m.echelle)
      : `<circle cx="${x}" cy="${y}" r="${cote / 4}"/>`;
    const large = m ? cote * m.echelle : cote / 2;
    const p = large * PASTILLE_DE_L_EMBLEME;
    const [px, py] = [x + large / 2, y - large / 2];
    const embleme = l.embleme
      ? `<g class="embleme-du-lieu" data-embleme="${esc(l.embleme)}"><circle cx="${px}" cy="${py}" r="${p * 0.62}"/><use href="#${esc(refEmblemes.get(l.embleme)!)}" x="${px - p / 2}" y="${py - p / 2}" width="${p}" height="${p}"/></g>`
      : '';
    const anneau = l.id === o.choisi ? `<circle class="anneau-du-lieu" cx="${x}" cy="${y}" r="${cote * 0.62}"/>` : '';
    return noeud(l, `${o.apercuDuLieu ? '' : `<title>${esc(l.nom)}</title>`}${anneau}${marque}${embleme}<circle class="prise" cx="${x}" cy="${y}" r="${cote / 2}"/>`);
  });
  /** Le nom de chaque lieu nommé au niveau (`etiquetteAuNiveau`), au-dessus de toutes les marques. */
  const noms = monde.lieux.flatMap((l) => {
    const e = etiquetteAuNiveau(l, niveau);
    return e ? [noeud(l, nomPose(l, ...point.get(l.id)!, e))] : [];
  });
  return `<svg class="carte-du-monde" viewBox="${viewBoxDeLaVue(monde, vue)}" data-niveau="${niveau}" role="img" aria-label="Carte du monde">`
    + `<defs>${symbolesDesMotifs(ref, motifs)}${symbolesDesEmblemes(refEmblemes, motifs.emblemes)}</defs><g class="lieux">${marques.join('')}</g>${o.calque ?? ''}<g class="noms">${noms.join('')}</g></svg>`;
}
