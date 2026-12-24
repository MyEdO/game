/**
 * LA CARTE DU MONDE DES PIONS (MyEdO/game#5584) : le plan mis en page de la carte de la partie (`Projection.monde`,
 * `src/hote/projection.ts`) dessiné en deux `<svg>` superposés, cadrés sur une fenêtre de son emprise. Le sol
 * (`dessinerLeSol`), le même à tous les niveaux de zoom : le décor du plan (`DecorDuPlan`), ses fragments tels que le
 * noyau les compose, son sol d'abord, ses poses à l'échelle de la carte, et chaque route en ligne brisée par son tracé
 * (`RouteDuPlan.trace`).
 * Les lieux (`dessinerLaCarte`), à l'un des niveaux : chaque lieu du plan à sa position, son symbole entier et son nom au
 * coin que le plan pose à partir de son niveau d'apparition, son symbole réduit avant lui, le bout d'une route qui sort
 * du plan en flèche de sortie (`LieuDuPlan.sortie`), le nom dessiné après toutes les marques des lieux. Un lieu ou une pose à symbole cite son dessin, que le projet donne (`DessinsDeLaCarte`), posé
 * une fois ; un lieu à emblème, le sien, en pastille au coin de sa marque (MyEdO/game#5638) ; un lieu tenu, l'écu de son
 * tenant à la teinte de sa faction, à l'autre coin (MyEdO/game#5989). Un nom en cartouche s'écrit sur le ruban que le
 * plan pose, à la largeur qu'il lui donne. MyEdO/game#5628, MyEdO/game#5630, MyEdO/game#5642, MyEdO/game#5651,
 * MyEdO/game#5652, MyEdO/game#5728
 */
import { motifsDesPlans } from '../../src/hote/elements';
import {
  etiquetteAuNiveau,
  HERALDIQUE_DE_LA_CARTE,
  marqueAuNiveau,
  teinteDeLEcu,
  type Projection,
} from '../../src/hote/projection';
import {
  flecheDeSortie, groupeDuDecor, joue, lieuDesigne, pointsAuCadre, poseDuSymbole, refDesMotifs, symbolesDesMotifs, type MotifsDuProjet,
} from '../kit/elements';
import { apercuDe, esc, type Apercu } from '../kit/kit';

/** Le plan mis en page que la projection porte. */
export type MondeAMontrer = NonNullable<Projection['monde']>;
type LieuAMontrer = MondeAMontrer['lieux'][number];

/** L'attribut `style` qui pose la teinte `teinte` d'une faction (`teintesDesFactions`), couleur `#rrggbb` ou jeton du
 *  kit, en `--teinte` sur son écu, son trajet ou sa marque. */
export const styleDeLaTeinte = (teinte: string): string => ` style="--teinte:${teinte.startsWith('#') ? teinte : `var(--${teinte})`}"`;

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

const { armes: ARMES, ecu: ECU } = HERALDIQUE_DE_LA_CARTE;

/** Le tracé d'un écu large de `l`, sa pointe à l'origine (`ECU`). */
export const ecu = (l: number) => {
  const a = l / 2;
  const h = l * ECU.hauteur;
  return `M${-a} ${-h}H${a}V${-h * ECU.flanc}Q${a} ${-h * ECU.courbe} 0 0Q${-a} ${-h * ECU.courbe} ${-a} ${-h * ECU.flanc}Z`;
};

/** Ce que la page montre du plan : l'indice de son niveau de zoom (`MondeAMontrer.niveaux`) et le centre de sa fenêtre,
 *  en fractions du plan ; ou la `boite` qu'elle montre, au repère de son cadre. */
export interface VueDeLaCarte { niveau: number; centre: { x: number; y: number }; boite?: { x: number; y: number; largeur: number; hauteur: number } }

/** La vue d'ensemble du plan : son premier niveau, centrée. */
export const VUE_D_ENSEMBLE: VueDeLaCarte = { niveau: 0, centre: { x: 0.5, y: 0.5 } };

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
  if (vue.boite) return `${vue.boite.x} ${vue.boite.y} ${vue.boite.largeur} ${vue.boite.hauteur}`;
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
 *  pour sa boîte, `Plan.ecran`), le lieu choisi, cerclé (`choisi`), et les lieux dont
 *  l'écran pose lui-même le nom (`tus`). */
export interface OptionsDeLaCarte { apercuDuLieu?: (l: LieuAMontrer) => Apercu; calque?: string; echelle?: number; choisi?: string | null; tus?: ReadonlySet<string> }

/** Le `<svg>` du sol du plan `monde`, au repère de son cadre : son décor, ses symboles dessinés par `motifs`, et chaque
 *  route en ligne brisée par son tracé (`RouteDuPlan.trace`). MyEdO/game#7300 Il ne change pas d'un niveau de zoom à l'autre : sans `vue`, sans `viewBox`
 *  (l'écran qui glisse la pose) ; avec, à la `viewBox` de cette vue, sous la carte figée qu'elle montre. */
export function dessinerLeSol(monde: MondeAMontrer, motifs: MotifsDuProjet, vue?: VueDeLaCarte): string {
  const { w: L, h: H } = monde.cadre;
  const ref = refDesMotifs(monde.decor.poses.map((p) => p.symbole), 'sol-');
  const routes = monde.routes.map((r) => `<polyline class="route" data-route="${esc(r.route)}"${r.voie ? ` data-voie="${r.voie}"` : ''} fill="none" points="${pointsAuCadre(r.trace, L, H)}"/>`);
  return `<svg class="sol-de-la-carte" preserveAspectRatio="xMidYMid slice"${vue ? ` viewBox="${viewBoxDeLaVue(monde, vue)}"` : ''} aria-hidden="true"><defs>${symbolesDesMotifs(ref, motifs)}</defs>${groupeDuDecor(monde.decor, ref, motifs, L, H, monde.symbole * L)}<g class="routes">${routes.join('')}</g></svg>`;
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
  /** Le nœud du lieu `l`, sa classe, son id et ses `attrs`, autour de `contenu` ; choisi quand le lieu qu'il désigne
   *  (`lieuDesigne` : celui où mène une sortie) est `o.choisi`. MyEdO/game#7300 */
  const noeud = (l: LieuAMontrer, contenu: string, attrs = '') => `<g class="lieu${l.ici ? ' ici' : ''}${l.bandeau ? ` ${l.bandeau}` : ''}${lieuDesigne(monde.lieux, l.id) === o.choisi ? ' choisi' : ''}" data-lieu="${esc(l.id)}"${attrs}${l.ville ? ` ${joue({ type: l.ville.verbe, args: l.ville.args })}` : ''}${o.apercuDuLieu ? apercuDe(o.apercuDuLieu(l)) : ''}>${contenu}</g>`;
  /** Chaque lieu à sa position, lisible au survol : son symbole à son échelle au niveau (`marqueAuNiveau`), la flèche
   *  d'une sortie (`flecheDeSortie`) large d'un symbole, son cercle sans l'un ni l'autre, la pastille de son emblème au coin haut droit de sa marque, l'écu de sa marque à sa teinte
   *  (`teinteDeLEcu`) centré sur son coin haut gauche, et sa prise, un disque sans peinture large
   *  d'un symbole qui reçoit le pointeur, cerclée au lieu choisi ; un bouton qui se choisit aussi au clavier
   *  (`cliquerAuClavier`). */
  const marques = monde.lieux.map((l) => {
    const [x, y] = point.get(l.id)!;
    const m = marqueAuNiveau(monde, l, niveau);
    const marque = m
      ? poseDuSymbole(ref.get(m.symbole)!, motifs, x, y, cote * m.echelle)
      : l.sortie ? flecheDeSortie(x, y, l.sortie, cote) : `<circle cx="${x}" cy="${y}" r="${cote / 4}"/>`;
    const large = m ? cote * m.echelle : l.sortie ? cote : cote / 2;
    const p = large * ARMES.pastille;
    const [px, py] = [x + large / 2, y - large / 2];
    const embleme = l.embleme
      ? `<g class="embleme-du-lieu" data-embleme="${esc(l.embleme)}"><circle cx="${px}" cy="${py}" r="${p * ARMES.disque}"/><use href="#${esc(refEmblemes.get(l.embleme)!)}" x="${px - p / 2}" y="${py - p / 2}" width="${p}" height="${p}"/></g>`
      : '';
    const lEcu = large * ARMES.ecu;
    const teinte = teinteDeLEcu(monde, l);
    const tenant = teinte
      ? `<g class="tenant-du-lieu"${styleDeLaTeinte(teinte)} data-tenant="${esc(l.tenant!.id)}" transform="translate(${x - large / 2} ${py + lEcu * ARMES.pointe})"><path class="ecu" d="${ecu(lEcu)}"/></g>`
      : '';
    const anneau = l.id === o.choisi ? `<circle class="anneau-du-lieu" cx="${x}" cy="${y}" r="${cote * 0.62}"/>` : '';
    return noeud(l, `${o.apercuDuLieu ? '' : `<title>${esc(l.nom)}</title>`}${anneau}${marque}${embleme}${tenant}<circle class="prise" cx="${x}" cy="${y}" r="${cote / 2}"/>`, ` role="button" tabindex="0" aria-label="${esc(l.nom)}"`);
  });
  /** Le nom de chaque lieu nommé au niveau (`etiquetteAuNiveau`), au-dessus de toutes les marques. */
  const noms = monde.lieux.flatMap((l) => {
    const e = o.tus?.has(l.id) ? null : etiquetteAuNiveau(l, niveau);
    return e ? [noeud(l, nomPose(l, ...point.get(l.id)!, e))] : [];
  });
  return `<svg class="carte-du-monde" preserveAspectRatio="xMidYMid slice" viewBox="${viewBoxDeLaVue(monde, vue)}" data-niveau="${niveau}" role="group" aria-label="${esc(monde.ville?.nom ?? 'Carte du monde')}">`
    + `<defs>${symbolesDesMotifs(ref, motifs)}${symbolesDesEmblemes(refEmblemes, motifs.emblemes)}</defs><g class="lieux">${marques.join('')}</g>${o.calque ?? ''}<g class="noms">${noms.join('')}</g></svg>`;
}

/** La carte `monde` figée à la vue `vue`, son sol sous ses lieux, le lieu `choisi` cerclé, le nom des lieux
 *  `tus` laissé à l'écran. */
export function carteFigee(monde: MondeAMontrer, vue: VueDeLaCarte, { choisi, tus }: Pick<OptionsDeLaCarte, 'choisi' | 'tus'> = {}): string {
  const motifs = motifsDesPlans();
  return `<div class="plan-de-la-carte">${dessinerLeSol(monde, motifs, vue)}${dessinerLaCarte(monde, motifs, vue, { choisi, tus })}</div>`;
}
