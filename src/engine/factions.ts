/**
 * LECTURES DE LA TENUE ET DES FACTIONS (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2, § 3.4,
 * § 3.6) : le tenant et les factions présentes d'un nœud de la carte, ce qu'une faction pense d'une autre, et le tenant
 * que désigne une op du monde ou une Condition de campagne. PURES : le noyau leur passe la vue du monde (`MondeEnLecture`).
 */
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Attitude, Tenant, TenantDAuteur } from '../data/schemas/grammaire/faction';
import type { TenantDesigne } from '../data/schemas/grammaire/mecanique';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDEtablissement, IdDeLieu } from '../lib/idDeLieu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { EtablissementCompte, LieuQuiCroit, VueDuRavitaillement } from './croissances';
import type { VueDesFaveurs } from './favor';

/** Ce que porte un nœud de la carte de l'état : son tenant d'auteur et les factions déclarées présentes. */
export interface NoeudTenu {
  readonly tenant?: TenantDAuteur;
  readonly presences?: readonly Id<'faction'>[];
}

/** Ce qu'une lecture de la tenue ou de la croissance lit de la carte : ses lieux (`LieuQuiCroit`) et leurs établissements. */
export interface CarteTenue {
  readonly places: readonly (NoeudTenu & Omit<LieuQuiCroit, 'services'> & { readonly services?: readonly (NoeudTenu & EtablissementCompte & { readonly id: IdDEtablissement })[] })[];
}

/** Les tenants que les ops `changerDeTenant` ont posés en partie, par clé de nœud (`cleDuNoeud`) ; `null` : personne. */
export type TenantsPoses = Readonly<Partial<Record<string, Tenant | null>>>;

/** Les attitudes que les ops `poserAttitude` ont posées en partie : par faction, puis par faction envers qui. */
export type AttitudesPosees = Readonly<Partial<Record<Id<'faction'>, Readonly<Partial<Record<Id<'faction'>, Attitude>>>>>>;

/** Ce qu'une lecture des factions présentes lit d'une compagnie : sa position (`null` en route ou hors carte) et sa
 *  faction. */
interface CompagniePosee { readonly id: string; readonly position: RefDeLieu | null; readonly faction?: Id<'faction'> }

/** La vue du monde que lisent les Conditions de campagne : la carte de l'état, les compagnies, les tenants et les
 *  attitudes posés, le catalogue de la partie, la compagnie du groupe et sa position (`null` en route ou hors carte), et
 *  le lieu évalué, que lisent les Conditions de lieu sans `lieu` (`etablissements`, `croissance`) : celui de la position
 *  du groupe (`conditionCtxDe`), ou le lieu dont se lit la valeur en jeu (`tailleDuLieu`) ; l'échange de ravitaillement
 *  les mécènes, les blocus et la jungle de chaque lieu, l'interlude ouvert, l'Encombrement libre des coques au lieu du groupe
 *  (`contenanceAFlot`), les Faveurs dues avec le continent d'un lieu (`VueDesFaveurs`), et les investisseurs des Entreprises
 *  par clé de nœud (`entreprises`). MyEdO/game#5480 ; MyEdO/game#5481 */
export interface MondeEnLecture extends VueDuRavitaillement, VueDesFaveurs {
  readonly worldMap: CarteTenue | null;
  readonly compagnies: readonly CompagniePosee[];
  readonly tenants: TenantsPoses;
  readonly attitudes: AttitudesPosees;
  readonly compagnieDuGroupe: string;
  readonly positionDuGroupe: RefDeLieu | null;
  readonly lieuEvalue?: IdDeLieu;
  readonly mecenes: Readonly<Partial<Record<IdDeLieu, MeceneDuLieu>>>;
  readonly blocus: Readonly<Partial<Record<IdDeLieu, true>>>;
  readonly jungle: Readonly<Partial<Record<IdDeLieu, number>>>;
  readonly enInterlude: boolean;
  readonly contenanceAFlot: number;
  readonly entreprises: Readonly<Partial<Record<string, { readonly investi: Readonly<Record<string, number>> }>>>;
}

/** Le niveau atteint et la sorte de l'établissement dont l'un des héros `heroIds` est investisseur (`entreprises`) ;
 *  `undefined` : aucun ne gère d'Entreprise. ADE3 06 l.22 ; ADE3 12 l.53 */
export function entrepriseGeree(monde: Pick<MondeEnLecture, 'worldMap' | 'entreprises'>, heroIds: readonly string[]): { niveau: number; sorte: string } | undefined {
  for (const p of monde.worldMap?.places ?? []) {
    for (const sv of p.services ?? []) {
      const e = monde.entreprises[cleDuNoeud({ lieu: p.id, etablissement: sv.id })];
      if (e && heroIds.some((id) => e.investi[id] !== undefined)) return { niveau: sv.niveau ?? 0, sorte: sv.kind.id };
    }
  }
  return undefined;
}

/** Le mécène d'une colonie : la Faveur due que lui doit le héros qui l'a courtisé. Lustria 86 l.38 */
export interface MeceneDuLieu { readonly faveur: string }

/** Le nœud que désigne `ref` sur la carte `carte` (le lieu, ou l'un de ses établissements) ; `undefined` : il n'y est pas. */
export function noeudDe(carte: CarteTenue | null, ref: RefDeLieu): NoeudTenu | undefined {
  const lieu = carte?.places.find((p) => p.id === ref.lieu);
  return ref.etablissement === undefined ? lieu : lieu?.services?.find((s) => s.id === ref.etablissement);
}

/** Les factions présentes au nœud `ref`, le nœud seul : celles qu'il déclare (`presences`), puis celles des compagnies
 *  posées à ce nœud (`Compagnie.faction`), chacune une fois. Plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2 */
export function factionsPresentes(etat: Pick<MondeEnLecture, 'worldMap' | 'compagnies'>, ref: RefDeLieu): readonly Id<'faction'>[] {
  const cle = cleDuNoeud(ref);
  const posees = etat.compagnies.flatMap((c) => (c.faction !== undefined && c.position && cleDuNoeud(c.position) === cle ? [c.faction] : []));
  return [...new Set([...(noeudDe(etat.worldMap, ref)?.presences ?? []), ...posees])];
}

/** Le tenant du nœud `ref` : celui que l'état a posé (`tenants`), sinon le tenant d'auteur du nœud dans la carte de
 *  l'état ; `null` : personne. */
export function tenantDe(etat: Pick<MondeEnLecture, 'worldMap' | 'tenants'>, ref: RefDeLieu): Tenant | null {
  const cle = cleDuNoeud(ref);
  return cle in etat.tenants ? etat.tenants[cle] ?? null : noeudDe(etat.worldMap, ref)?.tenant ?? null;
}

/** Ce que la faction `de` pense de la faction `envers` : l'attitude posée en partie, sinon la relation que `de` déclare
 *  au catalogue, sinon `neutre`. Lue dans un seul sens. */
export function attitudeEnvers(monde: Pick<MondeEnLecture, 'attitudes' | 'cat'>, de: Id<'faction'>, envers: Id<'faction'>): Attitude {
  return monde.attitudes[de]?.[envers]
    ?? entreeDe('factions', de, monde.cat)?.relations?.find((r) => r.faction.id === envers)?.attitude
    ?? 'neutre';
}

/** Le lieu `lieu` est-il un lieu de la faction `faction` sur la carte du monde `monde` : elle le tient (`tenantDe`), une
 *  faction qui la tient pour alliée le tient (`attitudeEnvers`, `allie`), ou il la déclare présente (`presences`, le lieu
 *  seul). Les compagnies posées n'y entrent pas : une compagnie ne fait pas un lieu de sa faction en s'y tenant.
 *  MyEdO/game#5959 */
export function lieuDeLaFaction(monde: Pick<MondeEnLecture, 'worldMap' | 'tenants' | 'attitudes' | 'cat'>, faction: Id<'faction'>, lieu: IdDeLieu): boolean {
  const tenant = tenantDe(monde, { lieu });
  if (tenant !== null && 'faction' in tenant && (tenant.faction.id === faction || attitudeEnvers(monde, tenant.faction.id, faction) === 'allie')) return true;
  return noeudDe(monde.worldMap, { lieu })?.presences?.includes(faction) ?? false;
}

/** Le tenant `tenant` est-il le groupe : la compagnie du groupe (`compagnieDuGroupe`), sa faction, ou une faction qui la
 *  tient pour alliée (`attitudeEnvers`, `allie`) ? Sans faction du groupe, seule sa compagnie l'est.
 *  Lustria 86 l.100 ; Lustria 87 l.139 */
export function tenuParLeGroupe(monde: Pick<MondeEnLecture, 'compagnies' | 'compagnieDuGroupe' | 'attitudes' | 'cat'>, tenant: Tenant | null): boolean {
  if (tenant !== null && 'compagnie' in tenant) return tenant.compagnie.id === monde.compagnieDuGroupe;
  const groupe = monde.compagnies.find((c) => c.id === monde.compagnieDuGroupe)?.faction;
  return groupe !== undefined && tenant !== null && 'faction' in tenant && (tenant.faction.id === groupe || attitudeEnvers(monde, tenant.faction.id, groupe) === 'allie');
}

/** Le tenant `a` (`null` : personne) est-il le tenant `b` ? */
export function memeTenant(a: Tenant | null, b: Tenant): boolean {
  if (a === null) return false;
  if ('faction' in a) return 'faction' in b && a.faction.id === b.faction.id;
  if ('compagnie' in a) return 'compagnie' in b && a.compagnie.id === b.compagnie.id;
  if ('pnj' in a) return 'pnj' in b && a.pnj.id === b.pnj.id;
  return 'heros' in b && a.heros.id === b.heros.id;
}

/** Le tenant que désigne `d` : la faction, le héros posé à son état de campagne (`etats`), la compagnie du groupe
 *  (`compagnieDuGroupe`), le PNJ ; `undefined` : l'état n'est pas posé. */
export function tenantDesigne(d: TenantDesigne, ctx: { readonly etats?: Readonly<Record<string, string>>; readonly compagnieDuGroupe: string }): Tenant | undefined {
  if ('faction' in d) return { faction: { id: d.faction.id } };
  if ('pnj' in d) return { pnj: { id: d.pnj.id } };
  if ('heros' in d) {
    const id = ctx.etats?.[d.heros.etat];
    return id === undefined ? undefined : { heros: { id } };
  }
  return { compagnie: { id: ctx.compagnieDuGroupe } };
}
