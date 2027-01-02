/** Les noms et les dessins d’une carte, placés sans se recouvrir. */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { IdDeCompagnie, IdDeRoute } from './designations';
import { CADRE, LARGEUR_DU_SYMBOLE, auCadre } from './routesDuPlan';
import { type WorldMap } from './worldMap';
import { type ProcedureDeVoie } from '../engine/coque';
import { CADRE_DES_MOTIFS } from '../data/schemas/motifs';
import { type DecorDuPlan } from './decorDeCarte';
import { type RangDuMembre } from './lieutenants';
import type { TailleDeMenace } from './profilsDeCompagnie';

/** Un ordre offert sous un tour de campagne : le verbe qui l'ordonne ou le retire (`geste`), pourquoi il ne se donne pas maintenant (`refus`),
 *  l'ordre déjà reçu (`donne`). */
export interface OffreDOrdre { geste: GesteDuNoyau; refus: RaisonDuRefus | null; donne: boolean }

/** Le rang du cartouche d'un nom : celui d'une ville, ou celui, plus riche, d'une capitale. */
export type RangDuCartouche = 'ville' | 'capitale';

/** Un lieu sur le plan : son nom, sa position dans le cadre de la carte (0..1 sur chaque axe), s'il est celui où se
 *  tient le groupe ; son symbole (`symbole`, clé `<motif>/<n>` de
 *  `DESSINS_DES_MOTIFS`, absent : le lieu reste un point), le rang du cartouche de son nom (`bandeau`, absent : un
 *  nom sans cartouche), le libellé de sa Taille (`LIBELLES_DE_TAILLE`, absent hors agglomération) et l'id de son
 *  emblème (`MapPlace.embleme`, une entrée `embleme` de la garde-robe ; absent : aucun) ; `ville` : le symbole d'une
 *  ville (`Region.plan`), son id celui de sa région, et le geste qui y entre, la carte montrée à son plan
 *  (`changerDeCadre`) ; `sortie` : le bout, posé au bord du plan, d'une route qui en sort (`planDuCadre`), la direction
 *  unitaire où il sort et l'id du lieu où elle mène (`lieu`) ; ce bout porte la Taille de sa destination, sans symbole,
 *  emblème ni cartouche. MyEdO/game#5638, MyEdO/game#4277, MyEdO/game#7024, MyEdO/game#7300 */
export interface LieuDuPlan { id: string; nom: string; x: number; y: number; ici: boolean; symbole?: string; bandeau?: RangDuCartouche; taille?: string; embleme?: string; ville?: GesteDuNoyau; sortie?: { dx: number; dy: number; lieu: IdDeLieu } }

/** Une route sur le plan, de l'un de ses lieux à l'autre, et son tracé (`trace`), ses sommets de `de` à `vers` en
 *  fractions du plan comme la position d'un lieu (`planDuCadre`) ; `voie` : la procédure de sa voie, absente sans voie ;
 *  `depuisIci` : un trajet ouvert depuis le lieu du groupe. MyEdO/game#7300 */
export interface RouteDuPlan { route: string; de: string; vers: string; trace: { x: number; y: number }[]; voie?: ProcedureDeVoie; depuisIci: boolean }

/** Le plan de la carte : chaque lieu (`lieuDuPlan`), chaque route qui en relie deux, la largeur d'un symbole en
 *  fraction de la largeur du plan (`LARGEUR_DU_SYMBOLE`), et son décor (`decorDuPlan`). */
export interface PlanDeLaCarte { lieux: LieuDuPlan[]; routes: RouteDuPlan[]; symbole: number; decor: DecorDuPlan }

/** Le ruban d'un nom en cartouche, en décalage de la position du lieu au premier niveau, en fractions du plan : `dx`,
 *  `dy` son coin haut gauche, `largeur` et `hauteur` ; au niveau de zoom `z`, chacun divisé par `z`. */
interface Ruban { dx: number; dy: number; largeur: number; hauteur: number }

/** Le nom posé d'un lieu, en décalage de sa position au premier niveau, en fractions du plan : `dx` son ancre, côté
 *  symbole (`ancre`), `dy` le haut du nom, `corps` son corps et `largeur` la largeur qu'il occupe au plus (fractions de
 *  la largeur) ; en cartouche, son ruban (`cartouche`) ; `pivot`, le point autour duquel l'hôte le réduit, celui de son
 *  bloc qui touche le lieu pour que le nom réduit y reste collé : son ancre pour un nom de côté ou sous le lieu, l'aplomb
 *  du lieu pour un nom centré qu'un coin décale, le haut du symbole pour un nom au-dessus (MyEdO/game#5994). Au niveau de
 *  zoom `z`, chaque longueur vaut la sienne divisée par `z`. */
interface NomPose { dx: number; dy: number; ancre: 'debut' | 'milieu' | 'fin'; corps: number; largeur: number; pivot: { dx: number; dy: number } }
export type Etiquette = NomPose | (NomPose & { cartouche: Ruban });

/** Un lieu du plan mis en page : son nom posé (`etiquette`), montré avec son symbole entier à partir du niveau d'indice
 *  `apparition` de `PlanMisEnPage.niveaux`, son symbole réduit (`ECHELLE_DU_LIEU_SANS_NOM`) avant lui, ou son point
 *  s'il n'a pas de symbole (`null` tous deux : ainsi à tous les niveaux), son tenant (`tenueDuLieu`, `null` : aucun),
 *  que l'hôte marque sur son symbole (`tenantDeLaMarque`) et dont l'écu arrête les noms (`boiteDeLaMarque`), et le nom de chacun de ses établissements
 *  (`placeServices`), le dessin du premier (`icone`, `null` sans établissement). MyEdO/game#5728, MyEdO/game#5906, MyEdO/game#5958, MyEdO/game#5989 */
export interface LieuMisEnPage extends LieuDuPlan { etiquette: Etiquette | null; apparition: number | null; tenant: TenantEnVue | null; etablissements: string[]; icone: string | null }

/** Le plan de la carte mis en page (`planDepuis`), en fractions de sa largeur et de sa hauteur : son cadre (`CADRE`), ses
 *  niveaux de zoom (`NIVEAUX_DE_ZOOM`, `SANS_ZOOM`), le corps d'une ligne sous un nom au premier niveau (fraction de la largeur ; au
 *  niveau `z`, divisé par `z` comme le symbole), l'interligne (en corps), le halo du texte (fraction du corps), et
 *  l'emprise de ce qu'il montre à tous ses niveaux, aux proportions du cadre quand il montre chaque lieu ; la boîte où
 *  un hôte le montre au moins (`ecran`), sur laquelle il mesure ce corps ; l'échelle du symbole d'un lieu aux niveaux qui
 *  précèdent son apparition (`echelleSansNom`, `ECHELLE_DU_LIEU_SANS_NOM`), celle de `symbole` à partir de là. */
export interface PlanMisEnPage extends PlanDeLaCarte {
  lieux: LieuMisEnPage[];
  /** La ville dont il montre le plan (`Region.plan`) : son id, son nom, et le geste qui en sort (`sortie`,
   *  `changerDeCadre`), la carte montrée au cadre qui la contient, la ville de sa lignée ou le monde ; `null` : il montre
   *  la carte du monde. MyEdO/game#4277 */
  ville: { id: IdDeRegion; nom: string; sortie: GesteDuNoyau } | null;
  compagnies: CompagnieDuPlan[];
  cadre: { w: number; h: number };
  niveaux: readonly number[];
  corps: number;
  interligne: number;
  halo: number;
  emprise: { x: number; y: number; largeur: number; hauteur: number };
  ecran: EcranDuPlan;
  echelleSansNom: number;
}

/** Les procédures de voie qu'aucun chemin ne porte : leur trait est celui du voyage lui-même. MyEdO/game#5629 */
const SANS_CHEMIN: ReadonlySet<ProcedureDeVoie> = new Set(['mer', 'air']);

/** La route projetée `r` a-t-elle son trait à la carte : le chemin qu'elle suit (`MapRoute.points`), ou une voie sans chemin
 *  (`SANS_CHEMIN`). Les deux bouts seuls n'en font pas un. PUR. MyEdO/game#5629 */
export const aSonTrait = ({ trace, voie }: Pick<RouteDuPlan, 'trace' | 'voie'>): boolean => trace.length > 2 || (voie !== undefined && SANS_CHEMIN.has(voie));

/** La marche d'une compagnie sur le plan (`TourDeCampagne.trajets`) : sa route, le lieu du plan qu'elle quitte (`de`) et
 *  celui qu'elle vise (`vers`), chacun l'id d'un lieu ou du symbole de sa ville (`LieuDuPlan.ville`), ses minutes de jeu de départ et d'arrivée, et la part de la route faite à l'heure de la
 *  partie (0..1). */
export interface MarcheDuPlan { route: IdDeRoute; de: string; vers: string; depart: number; arrivee: number; part: number }

/** Un membre d'une compagnie : son id, son nom et le nom de sa carrière (`null` sans carrière) ; `rang` : chef ou lieutenant de sa bande
 *  (`rangsDeLaBande`), absent sans rang. */
export interface MembreDuPlan { id: string; nom: string; carriere: string | null; rang?: RangDuMembre }

/** Une compagnie sur le plan : son id, son nom, sa faction (son nom au catalogue, `null` s'il n'y est pas, l'id de
 *  son emblème et sa couleur au catalogue, absents sans eux ; `null` sans faction), ses membres vivants (`effectifDeLaCompagnie`), et où elle se tient : à un lieu du plan (l'id d'un lieu ou du
 *  symbole de sa ville), ou en marche entre deux. Une compagnie que celle du groupe voit sans qu'elle soit à son joueur (`regardDe`) n'a que son
 *  effectif ; une qu'elle ne voit plus se tient où elle l'a vue, à la minute `vueLe`,
 *  avec ce que sont ses membres, un nom chacun, quand un éclaireur en a fait rapport (`composition`) ; `menace` : sa taille (`menaceDe`) et qui la mène ; `tresors` : les artefacts d'une bande que mène l'ordinateur (`artefactsDe`) ; `piste` : l'ordre de la suivre, absent quand elle ne se suit pas. MyEdO/game#7875 */
export interface CompagnieDuPlan {
  id: IdDeCompagnie;
  nom: string;
  faction: { id: Id<'faction'>; nom: string | null; embleme?: string; couleur?: string } | null;
  membres: MembreDuPlan[];
  effectif: number;
  ou: { lieu: string } | { marche: MarcheDuPlan };
  vueLe?: number;
  composition?: string[];
  menace?: { taille: TailleDeMenace; chef?: string };
  tresors?: { icone: string; id: string; nom: string }[];
  piste?: OffreDOrdre;
}

/** Le tenant d'un lieu en vue : sa sorte, son id et, d'une faction, son libellé et sa couleur
 *  (absente sans elle) au catalogue de la partie, d'une compagnie, le
 *  libellé de la compagnie (`compagnieParId`) ; `null` : une compagnie hors de l'état. */
export interface TenantEnVue { genre: 'faction' | 'compagnie' | 'pnj' | 'heros'; id: string; nom: string | null; couleur?: string }

/** La boîte, en pixels, où un hôte montre un plan au moins : la taille la plus petite de son panneau, que l'hôte lui
 *  donne (`Plan.ecran`), et le corps d'une ligne sous un nom à l'écran, en pixels, au moins (`corps`). */
export interface EcranDuPlan { largeur: number; hauteur: number; corps: number }
/** Le corps d'une ligne sous un nom à l'écran, celui du thème. */
const CORPS_A_L_ECRAN = 14;
/** La boîte de chaque plan de la carte : la carte du monde, au panneau qu'elle remplit à la vue `bureau` de
 *  `scripts/recette/vues-recette.json` ; le plan du lieu ; la carte du voyage, la plus large que sa colonne
 *  lui laisse, à un corps sous celui du thème pour que l'emprise reste serrée sur ses deux bouts.
 *  #5644 */
export const ECRAN_DE_LA_CARTE_DU_MONDE: EcranDuPlan = { largeur: 793, hauteur: 463, corps: CORPS_A_L_ECRAN };
export const ECRAN_DU_PLAN_DU_LIEU: EcranDuPlan = { largeur: 380, hauteur: 264, corps: CORPS_A_L_ECRAN };
export const ECRAN_DE_LA_CARTE_DU_VOYAGE: EcranDuPlan = { largeur: 460, hauteur: 110, corps: 13 };
/** Les essais au plus de la mise en page d'un plan au corps qui tient à l'écran (`planDepuis`), et le surplus de corps
 *  de chacun sur le précédent manquant. */
export const ESSAIS_DU_CORPS = 8;
export const SURPLUS_DU_CORPS = 1.05;
/** L'interligne, en corps ; le halo du texte, et le rembourrage du ruban d'un cartouche autour de son nom, en fraction
 *  du corps. */
export const INTERLIGNE = 1.3;
export const HALO = 0.2;
const RUBAN = 0.3;
/** Le corps (en corps d'une ligne) et la chasse moyenne d'un caractère (en corps du nom) d'un nom à chaque rang : sans
 *  cartouche à la police de carte (`NomDeCarte`), en cartouche en capitales à celle des rubriques, celui d'une capitale
 *  plus grand. La chasse est celle que la police rendue (`art/noms_de_carte.tres`) donne à 95 % des noms des cartes du
 *  paquet Chroniques et de `commerce-fluvial` au moins. #5644 */
const MESURE_DU_NOM: Readonly<Record<RangDuCartouche | 'sans', { corps: number; chasse: number }>> = {
  sans: { corps: 1, chasse: 0.52 },
  ville: { corps: 1, chasse: 0.86 },
  capitale: { corps: 18 / 14, chasse: 0.86 },
};
/** Les lignes dont un nom s'écarte au plus de sa marque, une à une, au niveau le plus fort, pour ne pas couper une route. */
const LIGNES_D_ECART = 2;
/** L'ordre de chaque rang de cartouche au placement, avant le nom sans cartouche. */
const ORDRE_DU_RANG: Readonly<Record<RangDuCartouche, number>> = { capitale: 0, ville: 1 };
/** La marge de l'emprise autour de ce qu'elle montre, en unités du cadre. */
const MARGE_DE_L_EMPRISE = 2;
/** Les zooms de la carte : le premier la cadre sur son emprise, chaque autre la rapproche de son facteur ; un plan des
 *  seuls bouts d'un trajet n'a que le premier. */
export const NIVEAUX_DE_ZOOM: readonly number[] = [1, 2, 4];
export const SANS_ZOOM: readonly number[] = [1];

/** Une boîte en unités du cadre (`CADRE`). */
export interface Boite { x: number; y: number; l: number; h: number }
/** La boîte `b`, donnée en décalage du centre `c` au premier niveau, au niveau de zoom `z`. */
const aLEchelle = (c: { x: number; y: number }, b: Boite, z: number): Boite => ({ x: c.x + b.x / z, y: c.y + b.y / z, l: b.l / z, h: b.h / z });
/** Les boîtes `a` et `b` se coupent-elles. */
export const coupe = (a: Boite, b: Boite) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
const dansLeCadre = (b: Boite) => b.x >= 0 && b.y >= 0 && b.x + b.l <= CADRE.w && b.y + b.h <= CADRE.h;
/** Le trait d'une route tracée, d'un bout à l'autre, en unités du cadre (`CADRE`). */
export interface Trait { x1: number; y1: number; x2: number; y2: number }
/** Les traits de chaque tronçon de la ligne brisée `points` du cadre, de son premier à son dernier point. MyEdO/game#7300 */
export const tronconsDe = (points: readonly { x: number; y: number }[]): Trait[] =>
  points.slice(1).map((b, i) => ({ x1: points[i].x, y1: points[i].y, x2: b.x, y2: b.y }));
/** La boîte `b` et le trait `t` se coupent-ils : la part du trait que la boîte retient (découpe de Liang-Barsky) n'est
 *  pas vide. PUR. */
export function coupeLeTrait({ x, y, l, h }: Boite, { x1, y1, x2, y2 }: Trait): boolean {
  if (Math.max(x1, x2) <= x || Math.min(x1, x2) >= x + l || Math.max(y1, y2) <= y || Math.min(y1, y2) >= y + h) return false;
  const dx = x2 - x1, dy = y2 - y1;
  if (dx === 0 || dy === 0) return true;
  const gauche = (x - x1) / dx, droite = (x + l - x1) / dx, haut = (y - y1) / dy, bas = (y + h - y1) / dy;
  return Math.max(0, Math.min(gauche, droite), Math.min(haut, bas)) < Math.min(1, Math.max(gauche, droite), Math.max(haut, bas));
}

/** Les armes d'un lieu sur sa marque, en largeurs de sa marque : la pastille de son emblème, de côté `pastille`, sur un
 *  disque de rayon `disque` pastilles, centrée sur son coin haut droit ; l'écu de son tenant, large de `ecu`, centré sur
 *  son bord gauche, sa pointe `pointe` largeurs d'écu sous son bord haut. MyEdO/game#5638, MyEdO/game#5989 */
export const ARMES_DU_LIEU = { pastille: 0.5, disque: 0.62, ecu: 0.36, pointe: 0.6 } as const;
/** Le contour d'un écu, en largeurs d'écu : haut de `hauteur`, ses flancs droits jusqu'à `flanc` de sa hauteur, puis
 *  deux courbes jusqu'à sa pointe, leur contrôle sur chaque flanc à `courbe` de sa hauteur au-dessus d'elle. */
export const ECU = { hauteur: 1.2, flanc: 0.45, courbe: 0.12 } as const;

/** Le tenant que la marque du lieu `l` porte en écu : le sien ; aucun sur une sortie (`LieuDuPlan.sortie`), dont la
 *  flèche n'a pas d'armes. MyEdO/game#7024 PUR. */
export const tenantDeLaMarque = (l: Pick<LieuMisEnPage, 'tenant' | 'sortie'>): TenantEnVue | null => (l.sortie ? null : l.tenant);

/** La boîte de la marque d'un lieu large de `cote` et de ses armes (`ARMES_DU_LIEU`) : celle de son emblème quand
 *  `embleme`, celle de l'écu de son tenant quand `tenant`, en décalage de sa position. Un nom ne la coupe pas. PUR. */
export function boiteDeLaMarque(cote: number, { embleme, tenant }: { embleme: boolean; tenant: boolean }): Boite {
  const haut = (cote * CADRE_DES_MOTIFS.hauteur) / CADRE_DES_MOTIFS.largeur;
  const boites: Boite[] = [{ x: -cote / 2, y: -haut / 2, l: cote, h: haut }];
  if (embleme) {
    const r = cote * ARMES_DU_LIEU.pastille * ARMES_DU_LIEU.disque;
    boites.push({ x: cote / 2 - r, y: -haut / 2 - r, l: 2 * r, h: 2 * r });
  }
  if (tenant) {
    const l = cote * ARMES_DU_LIEU.ecu;
    const pointe = -haut / 2 + l * ARMES_DU_LIEU.pointe;
    boites.push({ x: -cote / 2 - l / 2, y: pointe - l * ECU.hauteur, l, h: l * ECU.hauteur });
  }
  const [x, y] = [Math.min(...boites.map((b) => b.x)), Math.min(...boites.map((b) => b.y))];
  return { x, y, l: Math.max(...boites.map((b) => b.x + b.l)) - x, h: Math.max(...boites.map((b) => b.y + b.h)) - y };
}

/** Le nom de chaque lieu des `lieux` de la carte `map` posé sous, à droite, à gauche puis au-dessus de
 *  sa marque et de ses armes (`boiteDeLaMarque`), puis sous et au-dessus calé à droite puis à gauche de son centre, puis en diagonale de ses coins, au plus petit des `niveaux` de zoom et
 *  au premier coin qui, à ce niveau et à chaque niveau plus fort, reste dans le cadre quand le niveau rapproche la carte
 *  (le premier montre l'emprise, qui s'étend à ce qu'elle montre), ne coupe ni un nom déjà posé à ce niveau, ni le
 *  symbole d'un lieu déjà nommé à ce niveau (`marques`), ni le trait d'une route tracée (`traits`, `coupeLeTrait`,
 *  MyEdO/game#5708), ni au plus fort, où chaque lieu se nomme, aucun autre symbole,
 *  quand le symbole du lieu lui-même ne coupe ni ces noms ni ces symboles ; à chaque niveau, un coin qui ne coupe aucun
 *  autre symbole passe avant les autres. Sans un tel coin, au seul niveau le plus fort, le nom s'écarte de la marque
 *  d'une ligne de plus, puis passe sur une route plutôt que de manquer ; le nom d'une sortie, que rien d'autre ne dit, fait
 *  de même dès le premier niveau, sa flèche fût-elle contre une autre. Avant ce niveau, le lieu se montre en symbole réduit (`ECHELLE_DU_LIEU_SANS_NOM`) ou en point, et son symbole n'y
 *  arrête rien.
 *  Symboles et noms gardent leur taille à l'écran, leur taille au plan divisée par le zoom. Un nom en cartouche se pose dans son ruban, rembourré de `RUBAN` corps, et le
 *  coin se prend sur le bord du ruban. Quand aucun coin ne tient au niveau le plus fort,
 *  la pose se rejoue, ce nom posé d'abord à ce seul niveau ; masqué (`null`) quand la reprise n'en nomme pas plus. Le rang d'un
 *  lieu se lit de l'état : le lieu du plan où se tient le groupe (`groupe`), les bouts des routes ouvertes depuis lui
 *  (`bouts`), le rang du cartouche (`ORDRE_DU_RANG`), la Taille décroissante, sans Taille, l'ordre des lieux. Le décor
 *  n'arrête aucun nom.
 *  Rend aussi l'emprise des symboles, des noms posés à tous les niveaux et des boîtes du `decor`, aux proportions du
 *  cadre quand `auxProportions`, aux siennes sinon. MyEdO/game#5728 PUR. */
export function placerLesEtiquettes(lieux: readonly NoeudDuPlan[], groupe: string | undefined, bouts: ReadonlySet<string>, decor: readonly Boite[], traits: readonly Trait[], auxProportions: boolean, niveaux: readonly number[], corpsDesLignes: number) {
  const centres = lieux.map(({ pos }) => auCadre(pos));
  const boites = lieux.map(({ l, tenant }) => boiteDeLaMarque(LARGEUR_DU_SYMBOLE * CADRE.w, { embleme: !!l.embleme, tenant: !!tenantDeLaMarque({ sortie: l.sortie, tenant }) }));
  const symboles = niveaux.map((z) => centres.map((c, i) => aLEchelle(c, boites[i], z)));
  const rang = ({ id, l, taille }: NoeudDuPlan) => {
    return [id === groupe ? 0 : 1, bouts.has(id) ? 0 : 1, l.bandeau ? ORDRE_DU_RANG[l.bandeau] : 2, taille === undefined ? 1 : 0, -(taille ?? 0)];
  };
  const rangs = lieux.map(rang);
  const ordre = lieux.map((_, i) => i).sort((a, b) => rangs[a].reduce((d, v, k) => d || v - rangs[b][k], 0) || a - b);
  /** Les noms posés dans l'ordre des lieux, ceux des `reserves` d'abord, au seul niveau le plus fort. */
  const poser = (reserves: readonly number[]) => {
    const posees: Boite[][] = niveaux.map(() => []);
    const marques: Boite[][] = niveaux.map(() => []);
    const places: { etiquette: Etiquette | null; apparition: number | null }[] = lieux.map(() => ({ etiquette: null, apparition: null }));
    for (const i of [...reserves, ...ordre.filter((k) => !reserves.includes(k))]) {
      const { l } = lieux[i];
      const c = centres[i];
      const marque = boites[i];
      const mesure = MESURE_DU_NOM[l.bandeau ?? 'sans'];
      const corpsDuNom = mesure.corps * corpsDesLignes * CADRE.w;
      const lNom = l.nom.length * mesure.chasse * corpsDuNom;
      const r = l.bandeau ? RUBAN * corpsDuNom : 0;
      const hNom = corpsDuNom * INTERLIGNE + 2 * r;
      const larg = lNom + 2 * r;
      const m = HALO * corpsDuNom;
      const coins = (e: number): { gauche: number; haut: number; ancre: NomPose['ancre']; x: number }[] => {
        const [droite, gauche, dessous, dessus] = [marque.x + marque.l + e, marque.x - e, marque.y + marque.h + e, marque.y - e - hNom];
        return [
          { gauche: -larg / 2, haut: dessous, ancre: 'milieu', x: 0 },
          { gauche: droite, haut: -hNom / 2, ancre: 'debut', x: droite + r },
          { gauche: gauche - larg, haut: -hNom / 2, ancre: 'fin', x: gauche - r },
          { gauche: -larg / 2, haut: dessus, ancre: 'milieu', x: 0 },
          ...[dessous, dessus].flatMap((h) => [larg / 2, -larg / 2].map((f) => ({ gauche: -larg / 2 + f, haut: h, ancre: 'milieu' as const, x: f }))),
          ...[dessus, dessous].flatMap((h) => [
            { gauche: droite, haut: h, ancre: 'debut' as const, x: droite + r },
            { gauche: gauche - larg, haut: h, ancre: 'fin' as const, x: gauche - r },
          ]),
        ];
      };
      const sansNom = (b: Boite, n: number) => !posees[n].some((o) => coupe(o, b));
      const libre = (b: Boite, n: number) => sansNom(b, n) && !marques[n].some((o) => coupe(o, b));
      const tient = (b: Boite, n: number, egard: boolean, surLesRoutes: boolean) => {
        const ici = aLEchelle(c, b, niveaux[n]);
        const surUnSymbole = (egard || n === niveaux.length - 1) && symboles[n].some((o, j) => j !== i && coupe(o, ici));
        return (n === 0 || dansLeCadre(ici)) && libre(ici, n) && !surUnSymbole && (l.sortie ? sansNom : libre)(symboles[n][i], n) && (surLesRoutes || !traits.some((t) => coupeLeTrait(ici, t)));
      };
      const enDernier = l.sortie ? 0 : niveaux.length - 1;
      const essais = (ecart: number, surLesRoutes: boolean, depuis: number) => niveaux.flatMap((_, k) => (k < (reserves.includes(i) ? niveaux.length - 1 : depuis) ? [] : [true, false].flatMap((egard) => coins(ecart).map((coin) => ({ k, egard, surLesRoutes, coin, b: { x: coin.gauche - m, y: coin.haut - m, l: larg + 2 * m, h: hNom + 2 * m } })))));
      const ecartes = Array.from({ length: LIGNES_D_ECART }, (_, j) => essais(m + (j + 1) * hNom, false, enDernier)).flat();
      const candidats = [...essais(m, false, 0), ...ecartes, ...essais(m, true, enDernier)];
      const pris = (l.sortie ? candidats.sort((a, b) => a.k - b.k) : candidats)
        .find(({ k, egard, surLesRoutes, b }) => niveaux.every((_, n) => n < k || tient(b, n, egard, surLesRoutes)));
      if (!pris) continue;
      niveaux.forEach((z, n) => {
        if (n < pris.k) return;
        posees[n].push(aLEchelle(c, pris.b, z));
        marques[n].push(symboles[n][i]);
      });
      const { coin } = pris;
      const dy = (coin.haut + r) / CADRE.h;
      const pivot = coin.ancre === 'milieu' ? { dx: 0, dy: coin.haut < 0 ? marque.y / CADRE.h : dy } : { dx: coin.x / CADRE.w, dy };
      const nom: NomPose = { dx: coin.x / CADRE.w, dy, ancre: coin.ancre, corps: corpsDuNom / CADRE.w, largeur: lNom / CADRE.w, pivot };
      const etiquette: Etiquette = l.bandeau
        ? { ...nom, cartouche: { dx: coin.gauche / CADRE.w, dy: coin.haut / CADRE.h, largeur: (lNom + 2 * r) / CADRE.w, hauteur: hNom / CADRE.h } }
        : nom;
      places[i] = { etiquette, apparition: pris.k };
    }
    return { places, posees, manquent: lieux.flatMap((_, i) => (places[i].etiquette ? [] : [i])) };
  };
  let pose = poser([]);
  for (let reserves = pose.manquent; pose.manquent.length;) {
    const essai = poser(reserves);
    if (essai.manquent.length >= pose.manquent.length) break;
    pose = essai;
    reserves = [...reserves, ...essai.manquent];
  }
  return { places: pose.places, emprise: emprise([...symboles.flat(), ...pose.posees.flat(), ...decor], auxProportions) };
}

/** Les boîtes du décor de la carte `map` au cadre : chaque pose (`decor`) à la largeur d'un symbole à son échelle,
 *  chaque contour de zone ou de région et chaque tracé à son enveloppe. PUR. */
export function boitesDuDecor(map: Pick<WorldMap, 'decor' | 'regions'>, decor: DecorDuPlan): Boite[] {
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
    ...(map.regions ?? []).flatMap((r) => (r.contour ? [enveloppe(r.contour)] : [])),
  ];
}

/** L'emprise du cadre entier. */
export const EMPRISE_ENTIERE: Readonly<PlanMisEnPage['emprise']> = { x: 0, y: 0, largeur: 1, hauteur: 1 };

/** L'emprise des boîtes `boites` plus `MARGE_DE_L_EMPRISE`, élargie aux proportions du cadre quand `auxProportions`, en
 *  fractions du plan ; le cadre entier sans boîte. PUR. */
export function emprise(boites: readonly Boite[], auxProportions: boolean): PlanMisEnPage['emprise'] {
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

/** Les pixels d'une unité du cadre (`CADRE`) quand l'emprise `e` se montre entière dans la boîte `ecran` à l'échelle
 *  uniforme. PUR. */
export const pixelsDUneUnite = (ecran: EcranDuPlan, e: PlanMisEnPage['emprise']) => Math.min(ecran.largeur / (e.largeur * CADRE.w), ecran.hauteur / (e.hauteur * CADRE.h));

/** Un lieu du plan avant sa mise en page : son id, sa position dans le cadre du plan (unités de `MapPlace.pos`), sa
 *  Taille, ce qu'il montre (`LieuDuPlan`), son tenant, les noms de ses établissements et le dessin du premier. */
export interface NoeudDuPlan { id: string; pos: { x: number; y: number }; taille: number | undefined; l: LieuDuPlan; tenant: TenantEnVue | null; etablissements: string[]; icone: string | null }
