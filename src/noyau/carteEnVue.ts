/**
 * LA CARTE DU MONDE EN VUE (#3328) — ce qu'un hôte montre de la carte qui tient la main : son plan, et chaque trajet
 * que la carte trace depuis le lieu du groupe (`routesCliquables`), sa destination, sa longueur et chacun de ses modes
 * de voyage, écrit en verbe du noyau (`partirEnVoyage`, sous les ordres par défaut, `DEFAULT_VOYAGE_ORDERS`) avec ce qui le ferme maintenant (`refusDeDepart`) et la durée que
 * son devis prévoit (`devisDeTrajet`) ; un voyage interrompu se reprend (`reprendreLeVoyage`). Le monde de la carte (`mondeEnVue`,
 * #5583), hors de toute fenêtre, que le groupe soit à un lieu, en route ou hors de la carte : son plan mis en page, le nom de
 * chaque lieu montré posé sans chevauchement à chaque niveau de zoom (`placerLesEtiquettes`, #5651) et le plan cadré sur
 * les lieux qu'il montre (#5642, #5644). Lecteurs PURS, lus par la projection des hôtes (`hote/projection.ts`).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import type { Id } from '../data/schemas/grammaire/ref';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { GesteDuNoyau } from './actionsDuNoyau';
import {
  CADRE,
  LARGEUR_DU_SYMBOLE,
  UNITES_DU_PLAN_DE_CARTE,
  auCadre,
  lieuDuGroupe,
  otherEnd,
  placeById,
  routesCliquables,
  tailleDuLieu,
  visiblePlaces,
  type MapPlace,
  type WorldMap,
} from './worldMap';
import { CADRE_DES_MOTIFS, type IdDeMotif, type IdDeMotifDe } from '../data/schemas/motifs';
import { decorDuPlan, symboleDuMotif, type DecorDuPlan } from './decorDeCarte';
import { hash32 } from '../lib/hash';
import { devisDeTrajet, refusDeDepart } from './travelFlow';
import { condCtx } from './bourseFlow';
import { partyFullyMounted } from '../engine/mountTravel';
import { distanceDeRoute, travelModeLabels, type Distance, type TravelMode } from '../engine/travel';
import { rule } from '../engine/policy';
import { fenetreDuJeu } from './combatAuto';
import { garanti } from '../lib/garanti';
import { factionsPresentes, tenantDe } from '../engine/factions';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';

/** Un mode de voyage par son id et son nom. */
export interface ModeEnVue { id: TravelMode; nom: string }

/** Le mode `mode` en vue. PUR. */
export function modeEnVue(mode: TravelMode): ModeEnVue {
  return { id: mode, nom: garanti(travelModeLabels()[mode], mode, 'mode de voyage') };
}

/** Un mode de voyage d'un trajet : son id et son nom, le verbe qui part (`geste`, sans cadence : la traversée prend les ordres
 *  par défaut et se règle en route, `fixerLaCadence`), pourquoi il ne part pas maintenant (`refus`, `null` s'il part)
 *  et les jours de route que son devis prévoit (`null` : aucun plan, en mer). */
export interface ModeDuTrajet { mode: ModeEnVue; geste: GesteDuNoyau; refus: string | null; jours: number | null }

/** Un trajet depuis le lieu du groupe : sa route, sa destination (`destination`, son id ; `vers`, son nom), sa
 *  longueur (`distanceDeRoute`), et chacun de ses modes. */
export interface TrajetEnVue { route: string; destination: IdDeLieu; vers: string; distance: Distance; modes: ModeDuTrajet[] }

/** Le rang du cartouche d'un nom : celui d'une ville, ou celui, plus riche, d'une capitale. */
type RangDuCartouche = 'ville' | 'capitale';

/** Un lieu sur le plan : son nom, sa position dans le cadre de la carte (0..1 sur chaque axe), s'il est celui où se
 *  tient le groupe ; son symbole (`symbole`, clé `<motif>/<n>` de
 *  `DESSINS_DES_MOTIFS`, absent : le lieu reste un point) et le rang du cartouche de son nom (`bandeau`, absent : un
 *  nom sans cartouche). */
export interface LieuDuPlan { id: string; nom: string; x: number; y: number; ici: boolean; symbole?: string; bandeau?: RangDuCartouche }

/** Une route sur le plan, de l'un de ses lieux à l'autre ; `depuisIci` : un trajet ouvert depuis le lieu du groupe. */
export interface RouteDuPlan { route: string; de: string; vers: string; depuisIci: boolean }

/** Le plan de la carte : chaque lieu (`lieuDuPlan`), chaque route qui en relie deux, la largeur d'un symbole en
 *  fraction de la largeur du plan (`LARGEUR_DU_SYMBOLE`), et son décor (`decorDuPlan`). */
export interface PlanDeLaCarte { lieux: LieuDuPlan[]; routes: RouteDuPlan[]; symbole: number; decor: DecorDuPlan }

/** Une ligne sous le nom d'un lieu : le nom de son tenant, ou d'une compagnie qui s'y tient. */
export interface LigneSousLeNom { genre: 'tenant' | 'compagnie'; nom: string }

/** Le ruban d'un nom en cartouche, en décalage de la position du lieu au premier niveau, en fractions du plan : `dx`,
 *  `dy` son coin haut gauche, `largeur` et `hauteur` ; au niveau de zoom `z`, chacun divisé par `z`. */
interface Ruban { dx: number; dy: number; largeur: number; hauteur: number }

/** Le nom posé d'un lieu, en décalage de sa position au premier niveau, en fractions du plan : `dx` son ancre, côté
 *  symbole (`ancre`), `dy` le haut du nom, `corps` son corps (fraction de la largeur) ; en cartouche, son ruban
 *  (`cartouche`) et la largeur du nom dans le ruban (`largeur`, fraction de la largeur). Au niveau de zoom `z`, chaque
 *  longueur vaut la sienne divisée par `z`. */
interface NomPose { dx: number; dy: number; ancre: 'debut' | 'milieu' | 'fin'; corps: number }
export type Etiquette = NomPose | (NomPose & { cartouche: Ruban; largeur: number });

/** Un lieu du plan mis en page : son nom posé (`etiquette`), montré à partir du niveau d'indice `apparition` de
 *  `PlanMisEnPage.niveaux` (`null` tous deux : masqué à tous les niveaux, ou hors de ce que le plan montre), et les
 *  lignes sous lui. */
export interface LieuMisEnPage extends LieuDuPlan { etiquette: Etiquette | null; apparition: number | null; lignes: LigneSousLeNom[] }

/** Le plan de la carte mis en page (`planDepuis`), en fractions de sa largeur et de sa hauteur : son cadre (`CADRE`), ses
 *  niveaux de zoom (`NIVEAUX_DE_ZOOM`), le corps d'une ligne sous un nom au premier niveau (fraction de la largeur ; au
 *  niveau `z`, divisé par `z` comme le symbole), l'interligne (en corps), le halo du texte (fraction du corps), et
 *  l'emprise de ce qu'il montre à tous ses niveaux, aux proportions du cadre quand il montre chaque lieu. */
export interface PlanMisEnPage extends PlanDeLaCarte {
  lieux: LieuMisEnPage[];
  cadre: { w: number; h: number };
  niveaux: readonly number[];
  corps: number;
  interligne: number;
  halo: number;
  emprise: { x: number; y: number; largeur: number; hauteur: number };
}

/** Le symbole de chaque Taille de lieu (`LIBELLES_DE_TAILLE`), MSRC 13 l.44-50. */
const MOTIF_DE_LA_TAILLE: Readonly<Record<number, IdDeMotifDe<'symbole'>>> = { 1: 'lieu/hameau', 2: 'lieu/village', 3: 'lieu/ville', 4: 'lieu/grande-ville' };

/** Le symbole du lieu `p` : le sien (`MapPlace.motif`), sinon celui de sa Taille (`tailleDuLieu`) ; `undefined` sans
 *  l'un ni l'autre. PUR. */
export function motifDuLieu(p: Pick<MapPlace, 'motif' | 'port' | 'taille'>): IdDeMotifDe<'seme' | 'symbole'> | undefined {
  const taille = tailleDuLieu(p);
  return p.motif ?? (taille === undefined ? undefined : MOTIF_DE_LA_TAILLE[taille]);
}

/** Le rang du cartouche du nom d'un lieu à chaque symbole qui en donne un. MyEdO/game#5652 */
const RANG_DU_MOTIF: Readonly<Partial<Record<IdDeMotif, RangDuCartouche>>> = { 'lieu/capitale': 'capitale', 'lieu/ville': 'ville', 'lieu/grande-ville': 'ville' };

/** Le lieu `p` sur le plan, à sa position exacte dans le cadre (`MapPlace.pos` ÷ `UNITES_DU_PLAN_DE_CARTE`), `ici` ou
 *  non ; son symbole (`motifDuLieu`) à la variante que son id tire (`symboleDuMotif`), et le rang du
 *  cartouche que ce symbole donne (`RANG_DU_MOTIF`). PUR. */
export function lieuDuPlan(p: MapPlace, ici: boolean): LieuDuPlan {
  const motif = motifDuLieu(p);
  const bandeau = motif && RANG_DU_MOTIF[motif];
  return {
    id: p.id, nom: p.label, x: p.pos.x / UNITES_DU_PLAN_DE_CARTE, y: p.pos.y / UNITES_DU_PLAN_DE_CARTE, ici,
    ...(motif && { symbole: symboleDuMotif(motif, hash32(p.id)) }),
    ...(bandeau && { bandeau }),
  };
}

/** Le tenant d'un lieu en vue : sa sorte, son id et, d'une faction, son libellé au catalogue de la partie. */
export interface TenantEnVue { genre: 'faction' | 'compagnie' | 'pnj' | 'heros'; id: string; nom: string | null }

/** La tenue d'un lieu : son tenant, et les factions qui y sont présentes (`factionsPresentes`). */
export interface TenueEnVue { tenant: TenantEnVue | null; presentes: { id: Id<'faction'>; nom: string | null }[] }

/** La carte ouverte : son plan, chaque trajet qui part du lieu du groupe (`trajetsDepuis`), et le geste qui reprend un
 *  voyage interrompu. */
export interface CarteEnVue { plan: PlanMisEnPage; trajets: TrajetEnVue[]; reprendre: GesteDuNoyau | null }

/** Les modes qu'un trajet offre : les siens, et en selle quand il se fait à pied et que tout le groupe est monté
 *  (EDOC 07 l.140). */
export function modesDuTrajet(modes: readonly TravelMode[], groupeMonte: boolean): readonly TravelMode[] {
  const montureImplicite = groupeMonte && modes.includes('pied') && !modes.includes('monture');
  return montureImplicite ? [...modes, 'monture'] : modes;
}

/** Chaque trajet que la carte trace depuis le lieu `ici` (`routesCliquables`), dans l'ordre de ses routes, et ses modes, chacun refusé par la raison
 *  de son départ (`refusDeDepart`). PUR. */
export function trajetsDepuis(s: Jeu, map: WorldMap, ici: MapPlace): TrajetEnVue[] {
  const groupeMonte = !!rule('voyage-allures') && partyFullyMounted(s.party, s.possessions);
  return routesCliquables(map, ici.id, condCtx(() => s)).map(({ route }): TrajetEnVue => ({
    route: route.id,
    destination: otherEnd(route, ici.id),
    vers: garanti(placeById(map, otherEnd(route, ici.id)), route.id, 'destination du trajet').label,
    distance: distanceDeRoute(route.km, route.sea),
    modes: modesDuTrajet(route.modes, groupeMonte).map((mode) => ({
      mode: modeEnVue(mode),
      geste: { verbe: 'partirEnVoyage', args: [route.id, mode] },
      refus: refusDeDepart(s, route.id, mode),
      jours: devisDeTrajet(s, route, ici.id, mode).plan?.days ?? null,
    })),
  }));
}

/** Le corps d'une ligne sous un nom, en fraction de la largeur du plan. */
const CORPS = 0.014;
/** L'interligne, en corps ; le halo du texte, et le rembourrage du ruban d'un cartouche autour de son nom, en fraction
 *  du corps. */
const INTERLIGNE = 1.3;
const HALO = 0.2;
const RUBAN = 0.3;
/** Le corps (en fraction de la largeur du plan) et la chasse d'un caractère (en corps) d'un nom à chaque rang : sans
 *  cartouche en Fell, en cartouche en capitales Fell SC, celui d'une capitale plus grand. */
const MESURE_DU_NOM: Readonly<Record<RangDuCartouche | 'sans', { corps: number; chasse: number }>> = {
  sans: { corps: CORPS, chasse: 0.6 },
  ville: { corps: CORPS, chasse: 0.85 },
  capitale: { corps: (CORPS * 18) / 14, chasse: 0.85 },
};
/** L'ordre de chaque rang de cartouche au placement, avant le nom sans cartouche. */
const ORDRE_DU_RANG: Readonly<Record<RangDuCartouche, number>> = { capitale: 0, ville: 1 };
/** La chasse d'un caractère de chaque ligne sous le nom, en corps. */
const CHASSE_DES_LIGNES: Readonly<Record<LigneSousLeNom['genre'], number>> = { tenant: 0.85, compagnie: 0.6 };
/** La marge de l'emprise autour de ce qu'elle montre, en unités du cadre. */
const MARGE_DE_L_EMPRISE = 2;
/** Les zooms de la carte : le premier la cadre sur son emprise, chaque autre la rapproche de son facteur. */
const NIVEAUX_DE_ZOOM: readonly number[] = [1, 2, 4];

/** Une boîte en unités du cadre (`CADRE`). */
interface Boite { x: number; y: number; l: number; h: number }
/** La boîte `b`, donnée en décalage du centre `c` au premier niveau, au niveau de zoom `z`. */
const aLEchelle = (c: { x: number; y: number }, b: Boite, z: number): Boite => ({ x: c.x + b.x / z, y: c.y + b.y / z, l: b.l / z, h: b.h / z });
const coupe = (a: Boite, b: Boite) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
const dansLeCadre = (b: Boite) => b.x >= 0 && b.y >= 0 && b.x + b.l <= CADRE.w && b.y + b.h <= CADRE.h;

/** Les lignes sous le nom du lieu `lieu` : son tenant quand la vue le nomme (`tenueDuLieu`), puis chaque compagnie qui
 *  s'y tient (`Compagnie.position`). PUR. */
function lignesDuLieu(s: Jeu, lieu: IdDeLieu): LigneSousLeNom[] {
  const tenant = tenueDuLieu(s, lieu).tenant?.nom;
  return [
    ...(tenant ? [{ genre: 'tenant' as const, nom: tenant }] : []),
    ...s.compagnies.filter((c) => c.position?.lieu === lieu).map((c) => ({ genre: 'compagnie' as const, nom: c.label })),
  ];
}

/** Le nom de chaque lieu montré (`montre`) des `lieux` de la carte `map` posé sous, à droite, à gauche puis au-dessus de
 *  son symbole, au plus petit niveau de zoom (`NIVEAUX_DE_ZOOM`) et au premier coin qui, à ce niveau et à chaque niveau
 *  plus fort, ne coupe ni un nom déjà posé à ce niveau ni un symbole, et reste dans le cadre à chaque niveau qui
 *  rapproche la carte (le premier montre l'emprise, qui s'étend à ce qu'elle montre) ; symboles et noms gardent leur taille à l'écran,
 *  leur taille au plan divisée par le zoom. Un nom en cartouche se pose dans son ruban, rembourré de `RUBAN` corps, et le
 *  coin se prend sur le bord du ruban. Masqué (`null`) quand aucun coin ne tient au niveau le plus fort. Le rang d'un
 *  lieu se lit de l'état : le lieu du groupe (`lieuDuGroupe`), les bouts des routes ouvertes depuis lui, le rang du
 *  cartouche (`ORDRE_DU_RANG`), la Taille décroissante, sans Taille, l'ordre des lieux. Le décor n'arrête aucun nom.
 *  Un lieu non montré garde son symbole, qui arrête les noms, sans nom. Rend aussi l'emprise des symboles des lieux
 *  montrés, des noms posés à tous les niveaux et des boîtes du `decor`, aux proportions du cadre quand il montre chaque
 *  lieu, aux siennes sinon. PUR. */
function placerLesEtiquettes(s: Jeu, map: WorldMap, lieux: readonly { p: MapPlace; l: LieuDuPlan; lignes: LigneSousLeNom[]; montre: boolean }[], ctx: ReturnType<typeof condCtx>, decor: readonly Boite[]) {
  const groupe = lieuDuGroupe(s);
  const bouts = new Set(groupe ? routesCliquables(map, groupe.id, ctx).filter((e) => e.ouverte).map((e) => otherEnd(e.route, groupe.id)) : []);
  const demiL = (LARGEUR_DU_SYMBOLE * CADRE.w) / 2;
  const demiH = (demiL * CADRE_DES_MOTIFS.hauteur) / CADRE_DES_MOTIFS.largeur;
  const centres = lieux.map(({ p }) => auCadre(p.pos));
  const symbole: Boite = { x: -demiL, y: -demiH, l: 2 * demiL, h: 2 * demiH };
  const symboles = NIVEAUX_DE_ZOOM.map((z) => centres.map((c) => aLEchelle(c, symbole, z)));
  const rang = ({ p, l }: (typeof lieux)[number]) => {
    const taille = tailleDuLieu(p);
    return [p.id === groupe?.id ? 0 : 1, bouts.has(p.id) ? 0 : 1, l.bandeau ? ORDRE_DU_RANG[l.bandeau] : 2, taille === undefined ? 1 : 0, -(taille ?? 0)];
  };
  const rangs = lieux.map(rang);
  const ordre = lieux.map((_, i) => i).sort((a, b) => rangs[a].reduce((d, v, k) => d || v - rangs[b][k], 0) || a - b);
  const posees: Boite[][] = NIVEAUX_DE_ZOOM.map(() => []);
  const places: { etiquette: Etiquette | null; apparition: number | null }[] = lieux.map(() => ({ etiquette: null, apparition: null }));
  for (const i of ordre.filter((j) => lieux[j].montre)) {
    const { l, lignes } = lieux[i];
    const c = centres[i];
    const mesure = MESURE_DU_NOM[l.bandeau ?? 'sans'];
    const corpsDuNom = mesure.corps * CADRE.w;
    const corps = CORPS * CADRE.w;
    const lNom = l.nom.length * mesure.chasse * corpsDuNom;
    const r = l.bandeau ? RUBAN * corpsDuNom : 0;
    const hNom = corpsDuNom * INTERLIGNE + 2 * r;
    const larg = Math.max(lNom + 2 * r, ...lignes.map((g) => g.nom.length * CHASSE_DES_LIGNES[g.genre] * corps + 2 * r));
    const haut = hNom + lignes.length * corps * INTERLIGNE;
    const m = HALO * corpsDuNom;
    const coins: { gauche: number; haut: number; ancre: NomPose['ancre']; x: number; ruban: number }[] = [
      { gauche: -larg / 2, haut: demiH + m, ancre: 'milieu', x: 0, ruban: -(lNom + 2 * r) / 2 },
      { gauche: demiL + m, haut: -hNom / 2, ancre: 'debut', x: demiL + m + r, ruban: demiL + m },
      { gauche: -demiL - m - larg, haut: -hNom / 2, ancre: 'fin', x: -demiL - m - r, ruban: -demiL - m - lNom - 2 * r },
      { gauche: -larg / 2, haut: -demiH - m - haut, ancre: 'milieu', x: 0, ruban: -(lNom + 2 * r) / 2 },
    ];
    const tient = (b: Boite, n: number) => {
      const ici = aLEchelle(c, b, NIVEAUX_DE_ZOOM[n]);
      return (n === 0 || dansLeCadre(ici)) && !posees[n].some((o) => coupe(o, ici)) && !symboles[n].some((o, j) => j !== i && coupe(o, ici));
    };
    const pris = NIVEAUX_DE_ZOOM.flatMap((_, k) => coins.map((coin) => ({ k, coin, b: { x: coin.gauche - m, y: coin.haut - m, l: larg + 2 * m, h: haut + 2 * m } })))
      .find(({ k, b }) => NIVEAUX_DE_ZOOM.every((_, n) => n < k || tient(b, n)));
    if (!pris) continue;
    NIVEAUX_DE_ZOOM.forEach((z, n) => { if (n >= pris.k) posees[n].push(aLEchelle(c, pris.b, z)); });
    const { coin } = pris;
    const nom: NomPose = { dx: coin.x / CADRE.w, dy: (coin.haut + r) / CADRE.h, ancre: coin.ancre, corps: mesure.corps };
    const etiquette: Etiquette = l.bandeau
      ? { ...nom, cartouche: { dx: coin.ruban / CADRE.w, dy: coin.haut / CADRE.h, largeur: (lNom + 2 * r) / CADRE.w, hauteur: hNom / CADRE.h }, largeur: lNom / CADRE.w }
      : nom;
    places[i] = { etiquette, apparition: pris.k };
  }
  const tous = lieux.every((l) => l.montre);
  return { places, emprise: emprise([...symboles.flatMap((niveau) => niveau.filter((_, i) => lieux[i].montre)), ...posees.flat(), ...decor], tous) };
}

/** Les boîtes du décor de la carte `map` au cadre : chaque pose (`decor`) à la largeur d'un symbole à son échelle,
 *  chaque contour de zone et chaque tracé à son enveloppe. PUR. */
function boitesDuDecor(map: WorldMap, decor: DecorDuPlan): Boite[] {
  const enveloppe = (points: readonly { x: number; y: number }[]): Boite => {
    const p = points.map(auCadre);
    const [x, y] = [Math.min(...p.map((q) => q.x)), Math.min(...p.map((q) => q.y))];
    return { x, y, l: Math.max(...p.map((q) => q.x)) - x, h: Math.max(...p.map((q) => q.y)) - y };
  };
  return [
    ...decor.poses.map((p) => {
      const l = LARGEUR_DU_SYMBOLE * CADRE.w * p.echelle;
      const h = (l * CADRE_DES_MOTIFS.hauteur) / CADRE_DES_MOTIFS.largeur;
      return { x: p.x * CADRE.w - l / 2, y: p.y * CADRE.h - h / 2, l, h };
    }),
    ...(map.decor?.zones ?? []).map((z) => enveloppe(z.contour)),
    ...(map.decor?.traces ?? []).map((t) => enveloppe(t.points)),
  ];
}

/** L'emprise du cadre entier. */
export const EMPRISE_ENTIERE: Readonly<PlanMisEnPage['emprise']> = { x: 0, y: 0, largeur: 1, hauteur: 1 };

/** L'emprise des boîtes `boites` plus `MARGE_DE_L_EMPRISE`, élargie aux proportions du cadre quand `auxProportions`, en
 *  fractions du plan ; le cadre entier sans boîte. PUR. */
function emprise(boites: readonly Boite[], auxProportions: boolean): PlanMisEnPage['emprise'] {
  if (!boites.length) return { ...EMPRISE_ENTIERE };
  const x0 = Math.min(...boites.map((b) => b.x)) - MARGE_DE_L_EMPRISE;
  const y0 = Math.min(...boites.map((b) => b.y)) - MARGE_DE_L_EMPRISE;
  const x1 = Math.max(...boites.map((b) => b.x + b.l)) + MARGE_DE_L_EMPRISE;
  const y1 = Math.max(...boites.map((b) => b.y + b.h)) + MARGE_DE_L_EMPRISE;
  if (!auxProportions) return { x: x0 / CADRE.w, y: y0 / CADRE.h, largeur: (x1 - x0) / CADRE.w, hauteur: (y1 - y0) / CADRE.h };
  const echelle = Math.max((x1 - x0) / CADRE.w, (y1 - y0) / CADRE.h);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { x: (cx - (echelle * CADRE.w) / 2) / CADRE.w, y: (cy - (echelle * CADRE.h) / 2) / CADRE.h, largeur: echelle, hauteur: echelle };
}

/** Le plan de la carte `map` vu du lieu `ici` (`null` : de nulle part, en route ou hors de la carte), son décor
 *  (`decorDuPlan`), mis en page sur ce qu'il montre : chaque lieu visible, ou les seuls lieux `montres` et sans le décor ;
 *  les lignes sous chaque nom (`lignesDuLieu`), chaque nom posé (`placerLesEtiquettes`) et l'emprise. PUR. */
export function planDepuis(s: Jeu, map: WorldMap, ici: MapPlace | null, montres?: readonly IdDeLieu[]): PlanMisEnPage {
  const ctx = condCtx(() => s);
  const visibles = visiblePlaces(map, ctx);
  const existe = new Set(visibles.map((p) => p.id));
  const ouvertes = new Set(ici ? routesCliquables(map, ici.id, ctx).filter((e) => e.ouverte).map((e) => e.route.id) : []);
  const lieux = visibles.map((p) => ({ p, l: lieuDuPlan(p, p.id === ici?.id), lignes: lignesDuLieu(s, p.id), montre: !montres || montres.includes(p.id) }));
  const decor = decorDuPlan(map);
  const { places, emprise } = placerLesEtiquettes(s, map, lieux, ctx, montres ? [] : boitesDuDecor(map, decor));
  return {
    lieux: lieux.map(({ l, lignes }, i) => ({ ...l, ...places[i], lignes })),
    routes: map.routes.filter((r) => existe.has(r.a.id) && existe.has(r.b.id)).map((r) => ({ route: r.id, de: r.a.id, vers: r.b.id, depuisIci: ouvertes.has(r.id) })),
    symbole: LARGEUR_DU_SYMBOLE,
    decor,
    cadre: { w: CADRE.w, h: CADRE.h }, niveaux: NIVEAUX_DE_ZOOM, corps: CORPS, interligne: INTERLIGNE, halo: HALO, emprise,
  };
}

/** La tenue du lieu `lieu`, lue par `tenantDe` et `factionsPresentes` et le catalogue de la partie (`catalogueDu`). PUR.
 *  #5473 */
export function tenueDuLieu(s: Pick<Jeu, 'worldMap' | 'tenants' | 'compagnies'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): TenueEnVue {
  const nomDeLaFaction = (id: Id<'faction'>): string | null => entreeDe('factions', id, catalogueDu(s))?.label ?? null;
  const tenant = tenantDe(s, { lieu });
  const enVue = (): TenantEnVue | null => {
    if (!tenant) return null;
    if ('faction' in tenant) return { genre: 'faction', id: tenant.faction.id, nom: nomDeLaFaction(tenant.faction.id) };
    if ('compagnie' in tenant) return { genre: 'compagnie', id: tenant.compagnie.id, nom: null };
    if ('pnj' in tenant) return { genre: 'pnj', id: tenant.pnj.id, nom: null };
    return { genre: 'heros', id: tenant.heros.id, nom: null };
  };
  return { tenant: enVue(), presentes: factionsPresentes(s, { lieu }).map((id) => ({ id, nom: nomDeLaFaction(id) })) };
}

/** Le plan mis en page de la carte de la partie, vu du lieu du groupe ; `null` : la partie n'a pas de carte. PUR. */
export function mondeEnVue(s: Jeu): PlanMisEnPage | null {
  if (!s.worldMap) return null;
  return planDepuis(s, s.worldMap, lieuDuGroupe(s) ?? null);
}

/** La carte du monde qui tient la main (`fenetreDuJeu`), vue du lieu du groupe quand il se tient à l'un d'eux, et les
 *  trajets qui en partent ; `null` :
 *  elle ne tient pas la main, ou la partie n'a pas de carte. PUR. */
export function carteEnVue(s: Jeu): CarteEnVue | null {
  if (fenetreDuJeu(s)?.cle !== 'carteDuMonde' || !s.worldMap) return null;
  const ici = lieuDuGroupe(s) ?? null;
  return { plan: planDepuis(s, s.worldMap, ici), trajets: ici ? trajetsDepuis(s, s.worldMap, ici) : [], reprendre: s.travelPlan?.interrupted ? { verbe: 'reprendreLeVoyage', args: [] } : null };
}
