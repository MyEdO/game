/**
 * LA CARTE DU MONDE DES PIONS (MyEdO/game#5584) : le plan mis en page de la carte de la partie (`Projection.monde`,
 * `src/hote/projection.ts`) dessiné en deux `<svg>` superposés, cadrés sur une fenêtre de son emprise. Le sol
 * (`dessinerLeSol`), le même à tous les niveaux de zoom : le décor du plan (`DecorDuPlan`), ses fragments tels que le
 * noyau les compose, son sol d'abord, ses poses à l'échelle de la carte, et chaque route en segment d'un lieu à l'autre.
 * Les lieux (`dessinerLaCarte`), à l'un des niveaux : chaque lieu du plan à sa position, son symbole entier et son nom au
 * coin que le plan pose à partir de son niveau d'apparition, son symbole réduit avant lui, le nom dessiné après toutes
 * les marques des lieux. Un lieu ou une pose à symbole cite son dessin, que le projet donne (`DessinsDeLaCarte`), posé
 * une fois ; un lieu à emblème, le sien, en pastille au coin de sa marque (MyEdO/game#5638) ; un lieu tenu, l'écu de son
 * tenant à la teinte de sa faction, à l'autre coin (MyEdO/game#5989). Un nom en cartouche s'écrit sur le ruban que le
 * plan pose, à la largeur qu'il lui donne. MyEdO/game#5628, MyEdO/game#5630, MyEdO/game#5642, MyEdO/game#5651,
 * MyEdO/game#5652, MyEdO/game#5728
 */
import { etiquetteAuNiveau, marqueAuNiveau, type Projection } from '../../src/hote/projection';
import { groupeDuDecor, poseDuSymbole, refDesMotifs, symbolesDesMotifs, type MotifsDuProjet } from '../kit/elements';
import { apercuDe, esc, type Apercu } from '../kit/kit';

/** Le plan mis en page que la projection porte. */
export type MondeAMontrer = NonNullable<Projection['monde']>;
type LieuAMontrer = MondeAMontrer['lieux'][number];

/** L'ancre SVG (`text-anchor`) de chaque ancre d'étiquette. */
const ANCRE = { debut: 'start', milieu: 'middle', fin: 'end' } as const;

/** Les dessins de la carte du monde que le projet donne : ceux des symboles, et le document SVG de chaque emblème par
 *  son id (entrées `embleme` de la garde-robe). MyEdO/game#5638 */
export interface DessinsDeLaCarte extends MotifsDuProjet { emblemes: Readonly<Record<string, string>> }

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
/** La largeur de l'écu du tenant d'un lieu, en largeurs de sa marque. */
const ECU_DU_TENANT = 0.36;

/** Le nombre de teintes de faction (`--teinte-<n>` de `pions.css`) ; au-delà, elles reviennent. */
const TEINTES = 12;

/** La teinte de chaque faction du plan `monde`, celles de ses compagnies et des tenants de ses lieux : son rang parmi
 *  elles triées par id, que `pions.css` peint (`teinte-<n>`) ; sans faction, `sans-faction`. MyEdO/game#5858,
 *  MyEdO/game#5989 */
export function teintesDesFactions(monde: Pick<MondeAMontrer, 'compagnies' | 'lieux'>): (faction: { id: string } | null) => string {
  const ids = [...new Set([
    ...monde.compagnies.flatMap((c) => (c.faction ? [c.faction.id] : [])),
    ...monde.lieux.flatMap((l) => (l.tenant?.genre === 'faction' ? [l.tenant.id] : [])),
  ])].sort();
  return (f) => (f ? `teinte-${ids.indexOf(f.id) % TEINTES}` : 'sans-faction');
}

/** La faction du tenant du lieu `l` du plan `monde` : la sienne, celle de la compagnie qui le tient ; `null` : aucune. */
export function factionDuTenant(monde: MondeAMontrer, l: LieuAMontrer): { id: string } | null {
  const t = l.tenant;
  if (t?.genre === 'faction') return { id: t.id };
  return t?.genre === 'compagnie' ? monde.compagnies.find((c) => c.id === t.id)?.faction ?? null : null;
}

/** Le tracé d'un écu large de `l`, sa pointe à l'origine. */
export const ecu = (l: number) => {
  const a = l / 2;
  const h = l * 1.2;
  return `M${-a} ${-h}H${a}V${-h * 0.45}Q${a} ${-h * 0.12} 0 0Q${-a} ${-h * 0.12} ${-a} ${-h * 0.45}Z`;
};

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
 *  chaque lieu à sa position, son symbole dessiné par `motifs`, et le nom de chaque lieu nommé au niveau (une compagnie
 *  se dessine en pion, `dessinerLesCompagnies`). */
export function dessinerLaCarte(monde: MondeAMontrer, motifs: DessinsDeLaCarte, vue: VueDeLaCarte, o: OptionsDeLaCarte = {}): string {
  const { w: L, h: H } = monde.cadre;
  const { niveau } = bornerLaVue(monde, vue);
  const z = monde.niveaux[niveau];
  const k = o.echelle ?? 1;
  const cote = (monde.symbole * L) / z;
  const teinte = teintesDesFactions(monde);
  const point = new Map(monde.lieux.map((l) => [l.id, [l.x * L, l.y * H] as const]));
  const ref = refDesMotifs(monde.lieux.flatMap((l) => (l.symbole ? [l.symbole] : [])), '');
  const refEmblemes = refDesMotifs(monde.lieux.flatMap((l) => (l.embleme ? [l.embleme] : [])), 'embleme-');
  /** Le corps `c` et son halo, en style d'un `<tspan>`. */
  const style = (c: number) => `font-size:${c}px;stroke-width:${monde.halo * c}px`;
  /** Le nom posé `e` du lieu `l` à la position `x`, `y` : son ruban s'il est en cartouche, son nom (à la largeur que le
   *  plan lui donne, en cartouche) ; le tout à l'échelle `k` autour de son pivot (`pivot`). */
  const nomPose = (l: LieuAMontrer, x: number, y: number, e: NonNullable<LieuAMontrer['etiquette']>) => {
    const corpsDuNom = (e.corps * L) / z;
    const ex = x + (e.dx * L) / z;
    const ey = y + (e.dy * H) / z;
    const c = 'cartouche' in e ? e.cartouche : null;
    const ruban = c ? `<rect class="cartouche ${l.bandeau}" x="${x + (c.dx * L) / z}" y="${y + (c.dy * H) / z}" width="${(c.largeur * L) / z}" height="${(c.hauteur * H) / z}"/>` : '';
    const largeur = 'cartouche' in e ? ` textLength="${(e.largeur * L) / z}" lengthAdjust="spacing"` : '';
    const nom = `${ruban}<text x="${ex}" y="${ey}" text-anchor="${ANCRE[e.ancre]}"><tspan class="nom" x="${ex}"${largeur} style="${style(corpsDuNom)}">${esc(l.nom)}</tspan>`
      + '</text>';
    const [ox, oy] = [x + (e.pivot.dx * L) / z, y + (e.pivot.dy * H) / z];
    return k === 1 ? nom : `<g transform="matrix(${k} 0 0 ${k} ${ox * (1 - k)} ${oy * (1 - k)})">${nom}</g>`;
  };
  /** Le nœud du lieu `l`, sa classe et son id, autour de `contenu`. */
  const noeud = (l: LieuAMontrer, contenu: string) => `<g class="lieu${l.ici ? ' ici' : ''}${l.bandeau ? ` ${l.bandeau}` : ''}${l.id === o.choisi ? ' choisi' : ''}" data-lieu="${esc(l.id)}"${o.apercuDuLieu ? apercuDe(o.apercuDuLieu(l)) : ''}>${contenu}</g>`;
  /** Chaque lieu à sa position, lisible au survol : son symbole à son échelle au niveau (`marqueAuNiveau`), son cercle
   *  sans symbole, la pastille de son emblème au coin haut droit de sa marque, l'écu de son tenant à la teinte de sa
   *  faction (`factionDuTenant`) centré sur son coin haut gauche, et sa prise, un disque sans peinture large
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
    const lEcu = large * ECU_DU_TENANT;
    const tenant = l.tenant
      ? `<g class="tenant-du-lieu ${teinte(factionDuTenant(monde, l))}" data-tenant="${esc(l.tenant.id)}" transform="translate(${x - large / 2} ${py + lEcu * 0.6})"><path class="ecu" d="${ecu(lEcu)}"/></g>`
      : '';
    const anneau = l.id === o.choisi ? `<circle class="anneau-du-lieu" cx="${x}" cy="${y}" r="${cote * 0.62}"/>` : '';
    return noeud(l, `${o.apercuDuLieu ? '' : `<title>${esc(l.nom)}</title>`}${anneau}${marque}${embleme}${tenant}<circle class="prise" cx="${x}" cy="${y}" r="${cote / 2}"/>`);
  });
  /** Le nom de chaque lieu nommé au niveau (`etiquetteAuNiveau`), au-dessus de toutes les marques. */
  const noms = monde.lieux.flatMap((l) => {
    const e = etiquetteAuNiveau(l, niveau);
    return e ? [noeud(l, nomPose(l, ...point.get(l.id)!, e))] : [];
  });
  return `<svg class="carte-du-monde" viewBox="${viewBoxDeLaVue(monde, vue)}" data-niveau="${niveau}" role="img" aria-label="Carte du monde">`
    + `<defs>${symbolesDesMotifs(ref, motifs)}${symbolesDesEmblemes(refEmblemes, motifs.emblemes)}</defs><g class="lieux">${marques.join('')}</g>${o.calque ?? ''}<g class="noms">${noms.join('')}</g></svg>`;
}
