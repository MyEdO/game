/**
 * LECTURES DE LA TENUE ET DES FACTIONS (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2, § 3.4,
 * § 3.6) : le tenant et les factions présentes d'un nœud de la carte, ce qu'une faction pense d'une autre, et le tenant
 * que désigne une op du monde ou une Condition de campagne. PURES : le noyau leur passe la vue du monde (`MondeEnLecture`).
 */
import type { ConditionCtx } from './conditionsDuFlux';
import type { EnvironnementDeScene } from '../data/schemas/grammaire/valeurs/enums';
import type { Sexe } from '../data/schemas/grammaire/valeurs/apparence';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Attitude, Tenant, TenantDAuteur } from '../data/schemas/grammaire/faction';
import type { TenantDesigne } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { Id } from '../data/schemas/grammaire/ref';
import type { EffetsDuPays } from '../data/schemas/grammaire/palierDeJauge';
import type { StatusTier } from './money';
import type { IdDEtablissement, IdDeLieu } from '../lib/idDeLieu';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { francTireur } from './gages';
import type { RaisonDuRefus } from './raisonsDuRefus';
import type { Combatant } from './types';
import { catalogueDu } from './catalogueDu';
import { attitudeSousAccord, type AccordConclu, type PartieDAccord } from './accords';
import { attitudeDuScore, gravite } from './entente';
import type { EtatDeJauge, JaugesPortees } from './jauges';
import { etablissementsBatis, type EtablissementCompte, type LieuQuiCroit, type VueDuRavitaillement } from './croissances';
import type { LieuAGuet } from './effectifs';
import type { VueDesFaveurs } from './favor';
import type { RefDeContact } from './contacts';
import type { IntrigueEnLecture } from './intrigues';
import { parId } from '../lib/memoParIdentite';
import type { MagicEnvironment } from './magicEnvironment';

/** Ce que porte un nœud de la carte de l'état : son tenant d'auteur et les factions déclarées présentes. */
export interface NoeudTenu {
  readonly tenant?: TenantDAuteur;
  readonly presences?: readonly Id<'faction'>[];
}

/** Ce qu'une lecture de la tenue ou de la croissance lit de la carte : ses lieux (`LieuQuiCroit`) et leurs établissements. */
export interface CarteTenue {
  readonly places: readonly (NoeudTenu & Omit<LieuQuiCroit, 'services'> & LieuAGuet & { readonly services?: readonly (NoeudTenu & EtablissementCompte & { readonly id: IdDEtablissement })[] })[];
}

/** Les tenants que les ops `changerDeTenant` ont posés en partie, par clé de nœud (`cleDuNoeud`) ; `null` : personne. */
export type TenantsPoses = Readonly<Partial<Record<string, Tenant | null>>>;

/** L'entente de chaque faction qui a bougé en partie : par faction, puis par faction envers qui, l'état de sa jauge (`engine/entente.ts`). MyEdO/game#7194 */
export type EntentesPosees = Readonly<Partial<Record<Id<'faction'>, Readonly<Partial<Record<Id<'faction'>, EtatDeJauge>>>>>>;
/** Ce que chaque faction pense d'une compagnie de la partie, que ses actes ont fait bouger : par id de compagnie, puis par faction. MyEdO/game#7712 */
export type ReputationsPosees = Readonly<Partial<Record<string, Readonly<Partial<Record<Id<'faction'>, EtatDeJauge>>>>>>;
/** Une partie d'une relation : une compagnie, la garde d'un lieu de la compagnie `sert`, ou une faction seule. */
export interface Partie { readonly id?: string; readonly sert?: string; readonly faction?: Id<'faction'> }
/** Ce que les relations lisent du monde. */
export type MondeDesRelations = Pick<MondeEnLecture, 'ententes' | 'reputations' | 'accords' | 'cat'>;

/** Ce qu'une lecture des factions présentes lit d'une compagnie : sa position (`null` en route ou hors carte), sa
 *  faction, si elle se cache, et si elle ne fait que garder son lieu (`gardienne`, un profil sans `ordres`). */
interface CompagniePosee { readonly id: string; readonly position: RefDeLieu | null; readonly faction?: Id<'faction'>; readonly cachee?: true; readonly gardienne?: boolean }

/** La vue du monde que lisent les Conditions de campagne : la carte de l'état, les compagnies, les tenants et les
 *  ententes posés, le catalogue de la partie, la compagnie du groupe et sa position (`null` en route ou hors carte), et
 *  le lieu évalué, que lisent les Conditions de lieu sans `lieu` (`etablissements`, `croissance`) : celui de la position
 *  du groupe (`conditionCtxDe`), ou le lieu dont se lit la valeur en jeu (`tailleDuLieu`) ; l'échange de ravitaillement
 *  les mécènes, les blocus et la jungle de chaque lieu, l'interlude ouvert, l'Encombrement libre des coques au lieu du groupe
 *  (`contenanceAFlot`), les Faveurs dues avec le continent d'un lieu (`VueDesFaveurs`), le trajet du groupe en route,
 *  les investisseurs des Entreprises par clé de nœud (`entreprises`), et les compagnies qui détiennent un objet grevé au
 *  profit d'une faction (`detenteursDuGrief`), les membres vivants d'une faction (`membresVivants`) et la valeur de leur
 *  bande (`valeurDeLaFaction`), et la ville d'un lieu (`villeDuLieu`). MyEdO/game#5480 ; MyEdO/game#5481 ;
 *  MyEdO/game#7115 ; MyEdO/game#7430 */
export interface MondeEnLecture extends VueDuRavitaillement, VueDesFaveurs {
  readonly worldMap: CarteTenue | null;
  readonly compagnies: readonly CompagniePosee[];
  readonly tenants: TenantsPoses;
  readonly ententes: EntentesPosees;
  readonly reputations: ReputationsPosees;
  readonly accords: readonly AccordConclu[];
  readonly compagnieDuGroupe: string;
  readonly positionDuGroupe: RefDeLieu | null;
  readonly lieuEvalue?: IdDeLieu;
  /** L'environnement que déclare la scène où se tient le groupe ; absent : elle n'en déclare aucun, ou aucune n'est ouverte. */
  readonly environnement?: EnvironnementDeScene;
  /** L'Échelon de l'établissement dont la scène est ouverte ; absent : il n'en déclare aucun, ou nul établissement n'y mène. */
  readonly echelonDuLieu?: StatusTier;
  readonly mecenes: Readonly<Partial<Record<IdDeLieu, MeceneDuLieu>>>;
  readonly blocus: Readonly<Partial<Record<IdDeLieu, true>>>;
  readonly ruinesAnnoncees: Readonly<Partial<Record<IdDeLieu, true>>>;
  readonly jungle: Readonly<Partial<Record<IdDeLieu, number>>>;
  /** Ce que la guerre a fait de chaque lieu (`paysDuLieu`). MyEdO/game#7713 */
  readonly pays: (lieu: IdDeLieu) => EffetsDuPays;
  /** L'état magique du lieu où se tient `c` (`magieDuLieu`, noyau). EDO 21 l.25 */
  readonly magieDuLieu: (c: Combatant) => MagicEnvironment;
  readonly enInterlude: boolean;
  /** Les ids des rangées d'Événement que les héros ont tirées cet interlude. LSS 41 l.9 */
  readonly rangeesTirees: readonly string[];
  readonly contenanceAFlot: number;
  readonly entreprises: Readonly<Partial<Record<string, { readonly investi: Readonly<Record<string, number>>; readonly dette?: { readonly niveauSuspendu?: true }; readonly dernieresPrises?: readonly { readonly heroId: string; readonly source: string }[] }>>>;
  readonly detenteursDuGrief: (faction: Id<'faction'>) => readonly string[];
  /** Le nombre des membres vivants de toutes les compagnies de la faction, groupe engagé et réserves compris. */
  readonly membresVivants: (faction: Id<'faction'>) => number;
  /** Les exemplaires d'un objet au coffre de toutes les compagnies de la faction ; sans elle, de la compagnie évaluée. MyEdO/game#5215 */
  readonly auCoffre: (objet: Id<'trapping'>, faction?: Id<'faction'>) => number;
  /** La valeur de la bande que forment toutes les compagnies de la faction (`valeurDeLaBande`, noyau). */
  readonly valeurDeLaFaction: (faction: Id<'faction'>) => number;
  /** Les natures dont répondent les lots que le groupe transporte (`lotsIllicites`, `noyau/carriers.ts`) ; aucune pour une
   *  autre compagnie. Salzenmund 69 l.35-46 */
  readonly naturesIllicites: () => readonly string[];
  /** La terre de ce lieu est-elle tenue par des lignées nobles (`Region.terreTenue`) ? ADE3 17 l.49-53 */
  readonly terreTenue: (lieu: IdDeLieu) => boolean;
  /** Les lots illicites du groupe sont-ils cachés sous des licites (`cargaisonCouverte`, `noyau/carriers.ts`). Salzenmund 71 l.49 */
  readonly cargaisonCouverte: () => boolean;
  /** La région à plan la plus proche du lieu (`villeDuLieu`, `noyau/worldMap.ts`) ; `undefined` : il n'est dans aucune ville. */
  readonly villeDuLieu: (lieu: IdDeLieu) => string | undefined;
  /** Le Contact dont l'évolution se joue (`InterludeState.contactEnJeu`), lu par la Condition `contact`. DSLF 053 l.9 */
  readonly contactEnJeu?: RefDeContact;
  /** Les intrigues ouvertes de la compagnie évaluée. HEPG 51 */
  readonly intrigues: readonly IntrigueEnLecture[];
  /** Les jauges de campagne de la compagnie évaluée. MyEdO/game#7486 */
  readonly jauges: JaugesPortees;
  /** La compagnie évaluée, pour les Conditions qui la déclarent (`ConditionCtx.compagnie`). MyEdO/game#5251 */
  readonly evaluee: NonNullable<ConditionCtx['compagnie']>;
  /** Le trajet du groupe en route ; absent hors trajet. */
  readonly trajet?: TrajetEnLecture;
  /** Les spécialisations de Savoir que déclarent les régions où se tient la compagnie évaluée, à un lieu ou en route
   *  (`savoirsDuLieu`, `noyau/worldMap.ts`). LDB 08 l.140 ; EDOC 050 l.9, EDOC 053 l.37, EDOC 055 l.15 */
  readonly savoirs: () => readonly string[];
}

/** L'établissement dont l'un des héros `heroIds` est investisseur (`entreprises`) ; `undefined` : aucun ne gère
 *  d'Entreprise. Un héros n'en gère qu'une. ADE3 06 l.22 ; ADE3 12 l.53 */
export function entrepriseGeree(monde: Pick<MondeEnLecture, 'worldMap' | 'entreprises'>, heroIds: readonly string[]): RefDeLieu | undefined {
  return (monde.worldMap?.places ?? []).flatMap(noeudsDuLieu)
    .find((ref) => ref.etablissement !== undefined && heroIds.some((id) => monde.entreprises[cleDuNoeud(ref)]?.investi[id] !== undefined));
}

/** Les lieux `a` et `b` sont-ils un même lieu, ou deux lieux d'une même ville (`villeDuLieu`) ? DSLF 059 l.5, l.29 */
export function memeVille(monde: Pick<MondeEnLecture, 'villeDuLieu'>, a: IdDeLieu, b: IdDeLieu): boolean {
  const ville = monde.villeDuLieu(a);
  return a === b || (ville !== undefined && ville === monde.villeDuLieu(b));
}

/** Ce qui dit si un tenant est la compagnie évaluée (`tenuParLeGroupe`). */
type VueDuGroupe = Pick<MondeEnLecture, 'compagnies' | 'compagnieDuGroupe'> & MondeDesRelations;
type VilleEnLecture = Pick<MondeEnLecture, 'worldMap' | 'tenants' | 'cat' | 'villeDuLieu'>;

/** Les établissements bâtis de l'une des `sortes`, sur toute la carte ou dans la ville du lieu `lieu` (`memeVille`). */
const batisDeLaCarte = (monde: VilleEnLecture, sortes: readonly string[], lieu?: IdDeLieu): { ref: RefDeLieu; service: EtablissementCompte }[] =>
  (monde.worldMap?.places ?? []).filter((p) => lieu === undefined || memeVille(monde, p.id, lieu))
    .flatMap((p) => etablissementsBatis(p, sortes, monde.cat).map((service) => ({ ref: { lieu: p.id, etablissement: service.id }, service })));

/** Le premier concurrent de l'Entreprise de l'établissement `ref` : un établissement bâti de sa sorte, dans sa ville
 *  (`memeVille`), qui n'est l'Entreprise de personne, et que ni un héros ni le groupe (`tenuParLeGroupe`) ne tient ;
 *  `undefined` : aucun. PUR. ADE3 09 l.31 */
export function rivalDe(monde: VilleEnLecture & VueDuGroupe & Pick<MondeEnLecture, 'entreprises'>, ref: RefDeLieu): RefDeLieu | undefined {
  const sorte = etablissementDe(monde.worldMap, ref)?.kind.id;
  return sorte === undefined ? undefined : batisDeLaCarte(monde, [sorte], ref.lieu).map((b) => b.ref)
    .find((x) => {
      const tenant = tenantDe(monde, x);
      return cleDuNoeud(x) !== cleDuNoeud(ref) && monde.entreprises[cleDuNoeud(x)] === undefined && !(tenant && 'heros' in tenant) && !tenuParLeGroupe(monde, tenant);
    });
}

/** L'un des héros `heroIds` tient-il l'établissement `ref` ? */
const tenuParUnHeros = (monde: VilleEnLecture, ref: RefDeLieu, heroIds: readonly string[]): boolean => {
  const tenant = tenantDe(monde, ref);
  return tenant !== null && 'heros' in tenant && heroIds.includes(tenant.heros.id);
};

/** Les établissements bâtis de l'une des `sortes` que tient l'un des héros `heroIds` dans la ville du lieu `lieu`
 *  (`memeVille`), ou sur toute la carte sans lui. DSLF 059 l.5, l.29 ; DSLF 099 l.43 */
export const etablissementsDesHeros = (monde: VilleEnLecture, heroIds: readonly string[], sortes: readonly string[], lieu?: IdDeLieu): RefDeLieu[] =>
  batisDeLaCarte(monde, sortes, lieu).map(({ ref }) => ref).filter((ref) => tenuParUnHeros(monde, ref, heroIds));

/** Les établissements bâtis, dans la ville du lieu `lieu`, ou sur toute la carte sans lui, que le héros `heroId` tient, ou
 *  dont il est membre sans devoir le quota au mois `mois` (`rangDuMois`) : ceux dont il a les avantages. PUR. DSLF 061 l.5,
 *  l.11 ; DSLF 066 l.27-35 */
export const etablissementsDesSiens = (monde: VilleEnLecture, heroId: string, mois: number, lieu?: IdDeLieu): { ref: RefDeLieu; service: EtablissementCompte }[] =>
  batisDeLaCarte(monde, collectionDuCatalogue('lieuxServices', monde.cat).filter((s) => s.niveaux).map((s) => s.id), lieu)
    .filter(({ ref, service }) => tenuParUnHeros(monde, ref, [heroId]) || !!service.membres?.some((m) => m.id === heroId && m.quota >= mois));

/** Ce que l'adhésion d'un héros à un établissement lui ouvre : le rejoindre, y travailler pour un quota resté dû, ou les
 *  droits d'un membre. */
export type Adhesion = 'aRejoindre' | 'enDette' | 'membre';

/** Les établissements bâtis de l'une des `sortes`, dans la ville du lieu `lieu`, que le héros `heroId` peut rejoindre, sans
 *  en tenir aucun de ces sortes ni en être membre, dont il est membre et doit le quota au mois `mois` (`rangDuMois`), ou
 *  dont il est : des siens (`etablissementsDesSiens`), ou tenus par la faction de sa compagnie (`tenuParLeGroupe`).
 *  PUR. DSLF 061 l.11 ; MCLB 45 l.88 ; DSLF 104 l.39 */
export function etablissementsDeLAdhesion(monde: VilleEnLecture & VueDuGroupe, heroId: string, sortes: readonly string[], lieu: IdDeLieu, adhesion: Adhesion, mois: number): RefDeLieu[] {
  const enVille = batisDeLaCarte(monde, sortes, lieu);
  const quota = ({ membres }: EtablissementCompte) => membres?.find((m) => m.id === heroId)?.quota;
  if (adhesion === 'membre') {
    const siens = etablissementsDesSiens(monde, heroId, mois, lieu).map(({ ref }) => cleDuNoeud(ref));
    return enVille.map(({ ref }) => ref).filter((ref) => siens.includes(cleDuNoeud(ref)) || tenuParLeGroupe(monde, tenantDe(monde, ref)));
  }
  if (adhesion === 'enDette') return enVille.filter(({ service }) => (quota(service) ?? mois) < mois).map(({ ref }) => ref);
  if (batisDeLaCarte(monde, sortes).some(({ ref }) => tenuParUnHeros(monde, ref, [heroId]))) return [];
  return enVille.filter(({ service }) => quota(service) === undefined).map(({ ref }) => ref);
}

/** Le trajet en cours que lisent les Conditions et les Tests : sa route, les ids des régions de sa lignée, de la plus
 *  interne à la plus large (`regionDe`, `lignee`, `noyau/worldMap.ts`). EDOC 050 l.9, EDOC 053 l.37 */
export interface TrajetEnLecture {
  readonly route: string;
  readonly regions: readonly string[];
}

/** Le mécène d'une colonie : la Faveur due que lui doit le héros qui l'a courtisé. Lustria 86 l.38 */
export interface MeceneDuLieu { readonly faveur: string }

/** Le nœud que désigne `ref` sur la carte `carte` (le lieu, ou l'un de ses établissements) ; `undefined` : il n'y est pas. */
export function noeudDe(carte: CarteTenue | null, ref: RefDeLieu): NoeudTenu | undefined {
  return ref.etablissement === undefined ? carte ? parId(carte.places, ref.lieu) : undefined : etablissementDe(carte, ref);
}

/** Les nœuds du lieu `lieu` : le lieu, puis chacun de ses établissements. MyEdO/game#7129 */
export function noeudsDuLieu(lieu: { readonly id: IdDeLieu; readonly services?: readonly { readonly id: IdDEtablissement }[] }): RefDeLieu[] {
  return [{ lieu: lieu.id }, ...(lieu.services ?? []).map((sv) => ({ lieu: lieu.id, etablissement: sv.id }))];
}

/** L'établissement que désigne `ref` sur la carte `carte` ; `undefined` : `ref` ne désigne aucun établissement. */
export function etablissementDe<E extends { readonly id: IdDEtablissement }>(
  carte: { readonly places: readonly { readonly id: IdDeLieu; readonly services?: readonly E[] }[] } | null, ref: RefDeLieu,
): E | undefined {
  const services = ref.etablissement === undefined || !carte ? undefined : parId(carte.places, ref.lieu)?.services;
  return services && parId(services, ref.etablissement!);
}

/** Les factions présentes au nœud `ref`, le nœud seul : celles qu'il déclare (`presences`), puis celles des compagnies
 *  posées à ce nœud (`Compagnie.faction`) sans s'y cacher (`Compagnie.cachee`), chacune une fois. Plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2 */
export function factionsPresentes(etat: Pick<MondeEnLecture, 'worldMap' | 'compagnies'>, ref: RefDeLieu): readonly Id<'faction'>[] {
  const cle = cleDuNoeud(ref);
  const posees = etat.compagnies.flatMap((c) => (c.faction !== undefined && !c.cachee && c.position && cleDuNoeud(c.position) === cle ? [c.faction] : []));
  return [...new Set([...(noeudDe(etat.worldMap, ref)?.presences ?? []), ...posees])];
}

/** Le tenant du nœud `ref` : celui que l'état a posé (`tenants`), sinon le tenant d'auteur du nœud dans la carte de
 *  l'état ; `null` : personne. */
export function tenantDe(etat: Pick<MondeEnLecture, 'worldMap' | 'tenants'>, ref: RefDeLieu): Tenant | null {
  const cle = cleDuNoeud(ref);
  return cle in etat.tenants ? etat.tenants[cle] ?? null : noeudDe(etat.worldMap, ref)?.tenant ?? null;
}

/** L'établissement `etablissement` du lieu `lieu` est-il tenu par le groupe (`tenuParLeGroupe`) : qui n'a pas de tenant à lui suit son lieu. */
export const etablissementDuGroupe = (monde: Pick<MondeEnLecture, 'worldMap' | 'tenants'> & VueDuGroupe, lieu: IdDeLieu, etablissement: EtablissementCompte['id']): boolean =>
  tenuParLeGroupe(monde, tenantDe(monde, { lieu, etablissement }) ?? tenantDe(monde, { lieu }));

/** Le nombre de lieux que tient chaque faction tenante sur la carte du monde `monde` (`tenantDe`, le lieu seul, jamais ses
 *  établissements) ; une alliée n'y compte pas pour elle. MyEdO/game#7430 */
export function lieuxTenusParFaction(monde: Pick<MondeEnLecture, 'worldMap' | 'tenants'>): ReadonlyMap<Id<'faction'>, number> {
  const comptes = new Map<Id<'faction'>, number>();
  for (const { id: lieu } of monde.worldMap?.places ?? []) {
    const tenant = tenantDe(monde, { lieu });
    if (tenant !== null && 'faction' in tenant) comptes.set(tenant.faction.id, (comptes.get(tenant.faction.id) ?? 0) + 1);
  }
  return comptes;
}

/** La faction `faction` est-elle en tête : tenante, elle tient plus de lieux que toute autre (`lieuxTenusParFaction`) ; à
 *  égalité, sa bande a la plus haute valeur (`MondeEnLecture.valeurDeLaFaction`, lue à la seule égalité) ; à égalité de
 *  valeur, aucune ne l'est. MyEdO/game#7430 */
export function enTeteDesLieux(monde: Pick<MondeEnLecture, 'worldMap' | 'tenants' | 'valeurDeLaFaction'>, faction: Id<'faction'>): boolean {
  const comptes = lieuxTenusParFaction(monde);
  const tenus = comptes.get(faction);
  if (tenus === undefined || [...comptes.values()].some((n) => n > tenus)) return false;
  const egales = [...comptes].flatMap(([f, n]) => (f !== faction && n === tenus ? [f] : []));
  if (!egales.length) return true;
  const valeur = monde.valeurDeLaFaction(faction);
  return egales.every((f) => monde.valeurDeLaFaction(f) < valeur);
}

/** L'attitude que la faction `de` déclare au catalogue envers la faction `envers`, sinon `neutre`. */
export const attitudeDeclaree = (cat: Catalogue, de: Id<'faction'>, envers: Id<'faction'>): Attitude =>
  entreeDe('factions', de, cat)?.relations?.find((r) => r.faction.id === envers)?.attitude ?? 'neutre';

/** Ce que la faction `de` pense de la faction `envers` : le palier de son entente posée en partie, sinon la relation que `de` déclare
 *  au catalogue. Lue dans un seul sens. */
export function attitudeEnvers(monde: Pick<MondeEnLecture, 'ententes' | 'cat'>, de: Id<'faction'>, envers: Id<'faction'>): Attitude {
  const posee = monde.ententes[de]?.[envers];
  return posee ? attitudeDuScore(posee.score, monde.cat) : attitudeDeclaree(monde.cat, de, envers);
}

/** Ce que la partie `de` pense de la partie `envers` : sans faction, neutre ; de la compagnie, ce que ses actes lui valent, sinon ce que
 *  vaut sa faction ; des siens, neutre ; jamais moins que ne le tient un accord entre elles, ou entre leurs factions. MyEdO/game#7712 */
export const attitudeEntre = (monde: MondeDesRelations, de: Partie, envers: Partie): Attitude =>
  attitudeSousAccord(attitudeSansAccord(monde, de, envers), monde.accords, ({ entre: [a, b] }) => (enEst(a, de) && enEst(b, envers)) || (enEst(b, de) && enEst(a, envers)), monde.cat);

/** La partie `x` est-elle celle d'un accord, ou de sa faction. */
const enEst = (p: PartieDAccord, x: Partie): boolean => ('compagnie' in p ? p.compagnie.id === (x.sert ?? x.id) : p.faction.id === x.faction);

function attitudeSansAccord(monde: MondeDesRelations, de: Partie, envers: Partie): Attitude {
  if (de.faction === undefined) return 'neutre';
  const reputation = monde.reputations[envers.sert ?? envers.id ?? '']?.[de.faction];
  if (reputation) return attitudeDuScore(reputation.score, monde.cat);
  return envers.faction === undefined ? 'neutre' : attitudeEnvers(monde, de.faction, envers.faction);
}

/** La partie `a` tient-elle la partie `b` pour alliée (`attitudeEntre`), dans ce seul sens. */
export const estAllieDe = (monde: MondeDesRelations, a: Partie, b: Partie): boolean => attitudeEntre(monde, a, b) === 'allie';

/** Les relations du monde `s`, au catalogue de la partie. */
export const relationsDe = (s: Pick<MondeEnLecture, 'ententes' | 'reputations' | 'accords'> & Parameters<typeof catalogueDu>[0]): MondeDesRelations =>
  ({ ententes: s.ententes, reputations: s.reputations, accords: s.accords, cat: catalogueDu(s) });

/** Le cran entre les parties `a` et `b` : le plus grave des deux sens (`attitudeEntre`), dans l'ordre de `attitudeSchema`. MyEdO/game#7191 */
export function cranEntre(monde: MondeDesRelations, a: Partie, b: Partie): Attitude {
  const [ab, ba] = [attitudeEntre(monde, a, b), attitudeEntre(monde, b, a)];
  return gravite(ab) >= gravite(ba) ? ab : ba;
}

/** Les parties `a` et `b` sont-elles ennemies dans le monde `monde`, quel que soit l'endroit : leur cran (`cranEntre`)
 *  est `hostile` ou plus grave. PUR. MyEdO/game#5958 ; MyEdO/game#7191 */
export const ennemies = (monde: MondeDesRelations, a: Partie, b: Partie): boolean =>
  gravite(cranEntre(monde, a, b)) >= gravite('hostile');

/** Le lieu `lieu` est-il un lieu de la faction `faction` sur la carte du monde `monde` : elle tient le lieu ou l'un de
 *  ses établissements (`tenantDe`, tenant posé ou d'auteur), une faction qui la tient pour alliée (`attitudeEnvers`,
 *  `allie`) les tient, ou le lieu la déclare présente (`presences`, le lieu seul). Les compagnies posées n'y entrent pas :
 *  une compagnie ne fait pas un lieu de sa faction en s'y tenant. Répond au repli et à la levée, alliées comprises ; la
 *  place d'une compagnie, sans alliée, est `estUnePlaceDeLaCompagnie` (`src/noyau/compagnies.ts`). MyEdO/game#5959 ;
 *  MyEdO/game#7016 ; MyEdO/game#7129 */
export function lieuDeLaFaction(monde: Pick<MondeEnLecture, 'worldMap' | 'tenants'> & MondeDesRelations, partie: Partie, lieu: IdDeLieu): boolean {
  const { faction } = partie;
  const noeud = monde.worldMap?.places.find((p) => p.id === lieu);
  const noeuds = noeud ? noeudsDuLieu(noeud) : [];
  const tenuParElle = (tenant: Tenant | null) => tenant !== null && 'faction' in tenant
    && (tenant.faction.id === faction || estAllieDe(monde, { faction: tenant.faction.id }, partie));
  return noeuds.some((ref) => tenuParElle(tenantDe(monde, ref))) || (faction !== undefined && (noeud?.presences?.includes(faction) ?? false));
}

/** Le tenant `tenant` est-il le groupe : la compagnie du groupe (`compagnieDuGroupe`), sa faction, ou une faction qui la
 *  tient pour alliée (`attitudeEnvers`, `allie`) ? Sans faction du groupe, seule sa compagnie l'est.
 *  Lustria 86 l.100 ; Lustria 87 l.139 */
export function tenuParLeGroupe(monde: VueDuGroupe, tenant: Tenant | null): boolean {
  if (tenant !== null && 'compagnie' in tenant) return tenant.compagnie.id === monde.compagnieDuGroupe;
  const groupe = monde.compagnies.find((c) => c.id === monde.compagnieDuGroupe);
  return groupe !== undefined && tenant !== null && 'faction' in tenant && (tenant.faction.id === groupe.faction || estAllieDe(monde, { faction: tenant.faction.id }, groupe));
}

/** Le tenant `a` (`null` : personne) est-il le tenant `b` ? */
export function memeTenant(a: Tenant | null, b: Tenant): boolean {
  if (a === null) return false;
  if ('faction' in a) return 'faction' in b && a.faction.id === b.faction.id;
  if ('compagnie' in a) return 'compagnie' in b && a.compagnie.id === b.compagnie.id;
  if ('pnj' in a) return 'pnj' in b && a.pnj.id === b.pnj.id;
  return 'heros' in b && a.heros.id === b.heros.id;
}

/** La faction de la compagnie du groupe, celle dont le monde `monde` se lit (`compagnieDuGroupe`) ; `undefined` : aucune. */
export const factionDuGroupe = (monde: Pick<MondeEnLecture, 'compagnies' | 'compagnieDuGroupe'>): Id<'faction'> | undefined =>
  monde.compagnies.find((c) => c.id === monde.compagnieDuGroupe)?.faction;

/** Les factions des compagnies du monde `monde` autres que celle de la compagnie du groupe, hors gardiennes, chacune une
 *  fois. MyEdO/game#5325 ; MyEdO/game#5215 */
export const factionsRivales = (monde: Pick<MondeEnLecture, 'compagnies' | 'compagnieDuGroupe'>): readonly Id<'faction'>[] => {
  const sienne = factionDuGroupe(monde);
  return [...new Set(monde.compagnies.flatMap((c) => (c.faction !== undefined && c.faction !== sienne && !c.gardienne ? [c.faction] : [])))];
};

/** Le tenant que désigne `d` : la faction, le héros posé à son état de campagne (`etats`), la compagnie du groupe
 *  (`compagnieDuGroupe`) ou sa faction (`factionDuGroupe`), le PNJ ; `undefined` : l'état n'est pas posé, ou le groupe
 *  n'a pas de faction. */
export function tenantDesigne(d: TenantDesigne, ctx: { readonly etats?: Readonly<Record<string, string>> } & Pick<MondeEnLecture, 'compagnies' | 'compagnieDuGroupe'>): Tenant | undefined {
  if ('faction' in d) return { faction: { id: d.faction.id } };
  if ('pnj' in d) return { pnj: { id: d.pnj.id } };
  if ('heros' in d) {
    const id = ctx.etats?.[d.heros.etat];
    return id === undefined ? undefined : { heros: { id } };
  }
  if ('factionDuGroupe' in d) {
    const id = factionDuGroupe(ctx);
    return id === undefined ? undefined : { faction: { id } };
  }
  return { compagnie: { id: ctx.compagnieDuGroupe } };
}

/** La faction `faction` admet-elle l'espèce `espece` (`species` ou `especesCrb`, lue à sa race) : sans faction, sans
 *  `races` déclarées ou sans espèce de création (une créature du bestiaire porte sa race), oui. MyEdO/game#5215 */
export function admetLEspece(faction: string | undefined, espece: string | undefined, cat: Catalogue): boolean {
  const admises: readonly string[] | undefined = faction === undefined ? undefined : entreeDe('factions', faction, cat)?.races;
  const race = espece === undefined ? undefined : entreeDe('species', espece, cat)?.refChar.id;
  return admises === undefined || race === undefined || admises.includes(race);
}

/** La carrière `carriere` s'ouvre-t-elle à un membre de la faction `faction` : sans `factions` déclarées, à tous.
 *  MyEdO/game#5215 */
export const carriereDeLaFaction = (carriere: EntreeDuDataset<'careers'>, faction: string | undefined): boolean =>
  carriere.factions?.some((f) => f === faction) ?? true;

/** La faction `faction` engage-t-elle un héros du sexe `sexe` : sans faction ou sans `sexe` déclaré, oui. MyEdO/game#5215 */
export function admetLeSexe(faction: string | undefined, sexe: Sexe, cat: Catalogue): boolean {
  return (entreeDe('factions', faction, cat)?.sex ?? sexe) === sexe;
}

/** Le refus du franc-tireur né de la créature `creature` de servir la faction `faction` ; `null` : il la sert, ou n'est pas un
 *  franc-tireur (`francTireur`). MyEdO/game#5215 */
export function refusDuFrancTireur(faction: string, creature: string | undefined, cat: Catalogue): RaisonDuRefus | null {
  return francTireur({ creatureId: creature }, cat)?.refuse.some((f) => f === faction)
    ? { motif: 'francTireurRefuse', faction: { id: faction }, creature: { id: creature! } }
    : null;
}

/** Le refus de la faction `faction` d'une compagnie faite des membres `membres` : le premier franc-tireur qui ne la sert pas
 *  (`refusDuFrancTireur`), le premier autre membre d'une espèce qu'elle n'admet pas (`admetLEspece`), puis ses vivants au-delà
 *  de l'effectif maximal de la faction, les francs-tireurs hors du compte ; `null` : elle les admet. MyEdO/game#5215 */
export function refusDeLaBande(faction: string | undefined, membres: readonly Pick<Combatant, 'species' | 'dead' | 'creatureId'>[], cat: Catalogue): RaisonDuRefus | null {
  if (faction === undefined) return null;
  const refus = membres.map((h) => refusDuFrancTireur(faction, h.creatureId, cat)).find((r) => r !== null);
  if (refus) return refus;
  const siens = membres.filter((h) => !francTireur(h, cat));
  const etranger = siens.find((h) => !admetLEspece(faction, h.species, cat));
  if (etranger) return { motif: 'especeRefusee', faction: { id: faction }, espece: { id: etranger.species! } };
  const max = entreeDe('factions', faction, cat)?.effectifMax;
  return max !== undefined && siens.filter((h) => !h.dead).length > max ? { motif: 'effectifComplet', faction: { id: faction }, max } : null;
}
