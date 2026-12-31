import { avecSigne } from '../../lib/avecSigne';
import type { Weapon, WeaponDamageSpec, QualityInstance, EffectSource, ReachValue, WeaponRangeSpec, RangeBandId, FireArc, CharKey, Main } from '../types';
import type { TriggeredEffect } from '../flowCore';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { ArmeDerivee, ConsequenceDeManiement, TrappingData, TrappingResolver } from '../../data/schemas/trappings.types';
import { slugId } from '../../data/schemas/slug';
import { trappingDuCatalogue } from './naissance';
import { tuSi } from '../ruleRefs';

/** Convention d'AFFICHAGE des Dégâts (spec → chaîne) : la SEULE fonction qui décide « +BF » vs « +N »
 *  vs « +BF+N ». DÉRIVE l'affichage de la donnée structurée (`WeaponDamageSpec`, dans `types.ts`). */
export function damageString(d: WeaponDamageSpec): string {
  if ('literal' in d) return d.literal;
  if ('aucun' in d) return '–';
  if (d.plusBF) return d.flat === 0 && d.bare ? '+BF' : `+BF${avecSigne(d.flat)}`;
  return avecSigne(d.flat);
}

/** Axe d'ALLONGE de mêlée : ids STABLES, ordonnés du plus COURT au plus LONG (LDB 62 l.154-162).
 *  Toute logique d'Allonge se keye sur `ReachId` (jamais sur le libellé, qui est de l'affichage). */
export const REACH_IDS = ['personnelle', 'tres-courte', 'courte', 'moyenne', 'longue', 'tres-longue', 'considerable'] as const;
/** L'id d'une Allonge, parmi `REACH_IDS`. */
export type ReachId = (typeof REACH_IDS)[number];

/** Le contact de chaque Allonge, en mètres. LDB 62 l.161-162 ; CRB 086 l.42-43 ; LDB 15 l.12 */
export const CONTACT_DE_L_ALLONGE: Readonly<Record<ReachId, number>> = {
  personnelle: 2, 'tres-courte': 2, courte: 2, moyenne: 2, longue: 2, 'tres-longue': 4, considerable: 6,
};

/** Id d'axe porté par le champ d'authoring `Weapon.reach` (`ReachValue`) — dérivation mécanique du
 *  texte par la primitive `slugId` (couture texte→id du CHARGEMENT), aucune table de correspondance.
 *  `null` = Allonge absente OU hors de l'axe : « Variable » de l'Arme improvisée (LDB 62 l.31) n'a pas
 *  de rang RAW, elle n'en reçoit donc aucun. */
export function reachIdOf(reach: string | null | undefined): ReachId | null {
  const slug = slugId(reach ?? '');
  return (REACH_IDS as readonly string[]).includes(slug) ? (slug as ReachId) : null;
}

/** Rang sur l'axe d'Allonge (index dans `REACH_IDS`) ; `null` = non ordonnable (cf. `reachIdOf`) —
 *  un appelant qui compare deux Allonges ne conclut alors RIEN. */
export function reachRankOf(reach: string | null | undefined): number | null {
  const id = reachIdOf(reach);
  return id ? REACH_IDS.indexOf(id) : null;
}

/** #2967 */
export const CLES_INTRINSEQUES_D_OBJET = {
  shape: true,
  reach: true,
  range: true,
  perteSansEquipe: true,
  bouclierDEquipe: true,
  indirect: true,
  bladed: true,
  formesALame: true,
  typesDeDegats: true,
  organicProjectile: true,
  matiere: true,
  onHitEffects: true,
  passifDArme: true,
  removedQualities: true,
  minRangeBand: true,
  minRangeM: true,
  munitionOrdinaire: true,
  sizeFor: true,
  requiresMastery: true,
  manieAussi: true,
  contre: true,
  shield: true,
  unarmed: true,
  niPerGram: false,
  niConsumedPerDR: false,
  passive: false,
  enMainPrincipale: false,
  prosthesisTraining: false,
  capabilities: true,
  improvised: false,
  container: false,
  consumableDuration: false,
  ammoRangeMod: false,
  penalitesDePort: false,
  artefact: false,
} as const satisfies Partial<Record<keyof TrappingData, boolean>>;

type ClesIntrinsequesDArme = { [K in keyof typeof CLES_INTRINSEQUES_D_OBJET]: typeof CLES_INTRINSEQUES_D_OBJET[K] extends true ? K : never }[keyof typeof CLES_INTRINSEQUES_D_OBJET];
/** #2967 */
export type ProprietesIntrinsequesDObjet = Partial<Pick<TrappingData, keyof typeof CLES_INTRINSEQUES_D_OBJET>>;
/** #2967 */
export type ProprietesIntrinsequesDArme = Pick<ProprietesIntrinsequesDObjet, ClesIntrinsequesDArme>;

/** Une copie indépendante des propriétés intrinsèques d'une arme. */
export function copierIntrinseques(source: ProprietesIntrinsequesDObjet, arme: true): ProprietesIntrinsequesDArme;
export function copierIntrinseques(source: ProprietesIntrinsequesDObjet, arme?: false): ProprietesIntrinsequesDObjet;
export function copierIntrinseques(source: ProprietesIntrinsequesDObjet, arme = false): ProprietesIntrinsequesDObjet {
  const copie: ProprietesIntrinsequesDObjet = {};
  for (const cle of Object.keys(CLES_INTRINSEQUES_D_OBJET) as (keyof typeof CLES_INTRINSEQUES_D_OBJET)[]) {
    const valeur = source[cle];
    if (valeur !== undefined && (!arme || CLES_INTRINSEQUES_D_OBJET[cle])) Object.assign(copie, { [cle]: valeur });
  }
  return structuredClone(copie);
}

/** La `Weapon` du moteur d'un profil d'arme de DONNÉE (`ArmeDerivee`) : ses Groupes par leur id. */
export function armeDeLaDonnee({ subType, weaponGroup, ...arme }: ArmeDerivee): Weapon {
  return { ...arme, ...(subType ? { subType: subType.id } : {}), ...(weaponGroup ? { weaponGroup: weaponGroup.id } : {}) };
}

/** Spécification d'une arme SYNTHÉTIQUE (≠ catalogue) : sert `buildWeapon` (→ Weapon) ET `weaponItem`
 *  (→ ItemInstance). `uid` REQUIS, dérivé de la SOURCE de l'arme par l'appelant (uid de l'objet, clé
 *  d'instance du trait, `cle` de l'attaque gratuite, `mains-nues`) : le constructeur n'en forge aucun, une
 *  arme re-dérivée garde donc le sien (les Pendings d'arme — rechargement/renversement/piège-lame — la
 *  retrouvent par uid). #2907 */
export interface WeaponSpec extends ProprietesIntrinsequesDArme {
  label: string;
  type?: 'melee' | 'distance';
  damage: WeaponDamageSpec;
  qualities?: QualityInstance[];
  subType?: string;
  reach?: ReachValue | null;
  /** Portée de tir — SPEC non résolue (`WeaponRangeSpec`) : mètres fixes OU `{bf}` des armes de JET,
   *  résolue au BF du porteur par `effectiveRange`. `null` = arme sans Portée, comme `ItemInstance.range`. */
  range?: WeaponRangeSpec | null;
  /** Recharge (Indice) — LDB 62 l.331 : DR à cumuler (Test étendu de Projectiles). 0/absent = aucun. */
  reload?: number;
  hands?: 1 | 2;
  /** PROFIL D'ARME propagé TEL QUEL vers `Weapon` (mêmes noms, mêmes sémantiques — cf. les docs de
   *  `Weapon`, types.ts) : le constructeur UNIQUE porte donc TOUT le profil d'une Possession de catalogue,
   *  aucun de ces champs n'étant plus posé après coup par un appelant. */
  trappingId?: string;
  nomTu?: string;
  weaponGroup?: string;
  defaultAmmo?: string;
  perteSansEquipe?: ConsequenceDeManiement;
  indirect?: boolean;
  bladed?: boolean;
  formesALame?: string[];
  typesDeDegats?: readonly string[];
  organicProjectile?: boolean;
  onHitEffects?: TriggeredEffect[];
  minRangeBand?: RangeBandId;
  damageTaken?: number;
  hand?: Main;
  mountSide?: FireArc;
  resolveChar?: CharKey;
  uid: string;
  teinte?: string;
  /** Id du catalogue d’apparences choisi sur l’instance, propagé vers `Weapon.apparence`. */
  apparence?: string;
  /** Attaque naturelle de corps (aucune arme dessinée) — propagé vers `Weapon.natural`. */
  natural?: boolean;
  /** Nature d'attaque naturelle STAMPÉE (morsure/cornes/caudale/tentacules/pietinement…) — pour la
   *  pose/anim et la Condition `attackKind` ; le constructeur la connaît. Cf. `Weapon.attackKind`. */
  attackKind?: string;
  /** id de trapping source d'une arme built-in (Mains nues) — porté sur `Weapon.builtinId`. */
  builtinId?: string;
  /** Taille PRÉVUE pour l'arme (ADE II 12 l.104-108) — propagée vers `Weapon.sizeFor`. */
  sizeFor?: import('../size').SizeCategory;
  /** Propagé vers `Weapon.sizeless` (exemption du mismatch de Taille, ≠ `natural`/rendu). */
  sizeless?: boolean;
  /** Entité SOURCE de cette arme (sort, talent, trait, objet, maladie…) — propagée vers `Weapon.source`/
   *  `ItemInstance.source`, cf. doctrine `EffectSource` (types.ts). Absent = source non propagée. */
  source?: EffectSource;
}

/** CONSTRUCTEUR D'ARME UNIQUE. Toute arme synthétique (naturelle, invoquée, gratuite, de trait de créature,
 *  mains nues, Tentacule) passe par ici — fin des re-déclarations éparpillées de la forme `Weapon`. Porte la
 *  convention de Dégâts (`damageString`), l'uid, la COPIE de `qualities` et les défauts (mêlée, 1 main). Le
 *  PROFIL COMPLET d'une Possession (identité `trappingId`, Portée `{bf}`, effets à la touche, Groupe de
 *  Projectiles, bande de portée minimale, main qui la tient) : aucun champ d'arme ne se pose après coup. */
export function buildWeapon(spec: WeaponSpec): Weapon {
  return construireLeProfilDArme(spec);
}

/** Le profil d'arme en jeu que décrit `spec`. */
export function construireLeProfilDArme(spec: Omit<WeaponSpec, 'uid'> & { uid?: string }): Weapon {
  const w: Weapon = {
    ...copierIntrinseques(spec, true),
    label: spec.label,
    type: spec.type ?? 'melee',
    damage: spec.damage, // spec STRUCTURÉE stockée telle quelle (affichage dérivé par damageString)
    qualities: [...(spec.qualities ?? [])],
    hands: spec.hands ?? 1,
  };
  if (spec.reload !== undefined) w.reload = spec.reload;
  if (spec.subType !== undefined) w.subType = spec.subType;
  if (spec.weaponGroup !== undefined) w.weaponGroup = spec.weaponGroup;
  if (spec.defaultAmmo !== undefined) w.defaultAmmo = spec.defaultAmmo;
  if (spec.uid !== undefined) w.uid = spec.uid;
  if (spec.teinte !== undefined) w.teinte = spec.teinte;
  if (spec.apparence !== undefined) w.apparence = spec.apparence;
  if (spec.natural !== undefined) w.natural = spec.natural;
  if (spec.attackKind !== undefined) w.attackKind = spec.attackKind;
  if (spec.builtinId !== undefined) w.builtinId = spec.builtinId;
  if (spec.sizeless !== undefined) w.sizeless = spec.sizeless;
  if (spec.source !== undefined) w.source = spec.source;
  if (spec.trappingId !== undefined) w.trappingId = spec.trappingId;
  if (spec.nomTu !== undefined) w.nomTu = spec.nomTu;
  if (spec.damageTaken !== undefined) w.damageTaken = spec.damageTaken;
  if (spec.hand !== undefined) w.hand = spec.hand;
  if (spec.mountSide !== undefined) w.mountSide = spec.mountSide;
  if (spec.resolveChar !== undefined) w.resolveChar = spec.resolveChar;
  return w;
}

/** L'entrée de catalogue `id` est-elle DÉCLARÉE « Bouclier » (`TrappingData.shield`) ? LDB 62 l.33-35 ;
 *  AA 52 l.3 ; ZI 49 l.49. ≠ l'Atout Protectrice (AA 57 l.23 ; ADE II 12 l.16). */
export const isShieldTrapping = (id: string | undefined, resolveTrapping: TrappingResolver | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !!(id && (resolveTrapping ?? trappingDuCatalogue(cat))(id)?.shield);

/** LDB 62 l.33-35 */
export const isShieldItem = (x: { shield?: boolean }): boolean => x.shield === true;

/** L'arme ou l'objet `x` porte-t-il une lame, par lui-même ou par sa forme ? LDB 62 l.276 ; EDOC 043 l.47 */
export const porteUneLame = (x: Pick<Weapon, 'bladed' | 'formesALame' | 'shape'>): boolean =>
  !!x.bladed || !!x.formesALame?.some((id) => id === x.shape?.id);

/** LDB 62 l.28 */
export const isUnarmed = (w: { unarmed?: boolean }): boolean => w.unarmed === true;

/** IDENTITÉ STABLE d'une arme — SOURCE UNIQUE pour tout keying d'arme (#598). Ordre : id de catalogue
 *  (`trappingId`, partagé par toutes les instances d'un même modèle) → marqueur built-in (`builtinId`)
 *  → `uid` d'instance (toujours défini par `buildWeapon`). JAMAIS `name`, qui est un LIBELLÉ d'affichage.
 *  Stabilité vérifiée pour tout porteur d'`onHitEffects` : ces effets ne viennent que du catalogue
 *  (l'instance a un `trappingId`), d'un enchantement, d'une arme invoquée ou d'un poste servi — dans
 *  les trois derniers cas l'`uid` est celui d'un `ItemInstance` persisté, donc stable d'un
 *  `recomputeLoadout` à l'autre. */
export const weaponIdentity = (w: Weapon): string => w.trappingId ?? w.builtinId ?? w.uid ?? '';

/** L'arme `w`, source d'un effet, quand le catalogue porte sa fiche ; une arme du récit ou née d'un sort n'en a pas. */
export function sourceDeLArme(w: Weapon): EffectSource | undefined {
  const id = w.trappingId ?? w.builtinId;
  return id === undefined ? undefined : tuSi(w.nomTu !== undefined, { kind: 'objet' as const, id });
}

/** Score de dégâts approximatif pour le tri (composante fixe ; « Spécial » → 0). */
export function damageScore(d?: WeaponDamageSpec): number {
  return d && 'flat' in d ? d.flat : 0;
}
