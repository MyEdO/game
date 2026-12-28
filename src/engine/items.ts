/**
 * Système d'objets / équipement. Les objets portent les stats des `trappings`
 * (Dégâts, PA, qualités, encombrement). Les armes/armures ACTIVES en combat
 * (`Combatant.weapons` / `armour`) sont DÉRIVÉES de l'équipement via
 * recomputeLoadout : équiper une hache ou une armure change donc le combat.
 */
import { avecSigne } from '../lib/avecSigne';
import {
  Combatant,
  ItemInstance,
  ItemKind,
  HitLocation,
  ArmourPoints,
  Weapon,
  WeaponLoadout,
  WeaponDamageSpec,
  QualityInstance,
  type EffectSource,
  type ReachValue,
  type ShipPoste,
  type AuthoredShipPoste,
  type WeaponRangeSpec,
  type RangeBandId,
  type FireArc,
  type CharKey,
  type Main,
  MAINS,
  type ActiveEffect,
  estLigneDeDR,
  type MentionDuPorteur,
  montantDe,
} from './types';
import {
  blessuresReconciliees,
  bonus,
  bonusDeForce,
  caracDeProfil,
  effectiveChar,
} from './characteristics';
import { lectureDuProfil, valeurSansTirage } from './formule';
import { traitEncumbranceFactor } from './combatFeatures/dispatch';
import { talentFormule } from './combatFeatures/talents';
import { applyEnchants, damageWeapon, isImprovised, effectiveWeaponRange } from './weaponDamage';
import { groupeAPoudre, groupeLance, maniementRetenu, type ManiementRetenu } from './weaponGroup';
import type { TriggeredEffect } from './flowCore';
import { caracDuCombattant, evaluer } from './formule';
import type { Formula, GameOp, OpPassive } from './ops';
import { partieDuBrasInutilisable } from './bras';
import { cannotWieldTwoHanded, handAmputated, passiveMods } from './trauma';
import { armureOtee, passifsPosesSur } from './suspension';
import { attachMutation, mutationArmourBonus, nonDeviatableMutationAP, userLePADeMutation, type Mutation } from './corruption';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import {
  collectionDuCatalogue,
  entreeDuCoeurDe,
  entreeDe,
  type Catalogue,
  type EntreeDuDataset,
  ouvertParSaRegle,
  regleActive,
} from '../data/schemas/catalogue/catalogue';
import {
  bandesDe,
  estDotationDObjet,
  groupeDeLArme,
  groupeDeSiege,
  matiereDuGroupe,
  qualitesImprimees,
  stratesDeLaBande,
  qualitesDesPiecesDuLivre,
  avecLaQualite,
  qualityInstance,
  estDotationDArgent,
  estMention,
} from '../data/schemas/catalogue/objets';
import { refLabel } from '../data/schemas/catalogue/libelles';
import {
  coucheDArmureSchema,
  etatDeRecolteSchema,
  type CoucheDArmure,
  type EffetDurableId,
  type EssaiDArmure,
  type MatiereDArmure,
  type MatiereDObjet,
} from '../data/schemas/grammaire/valeurs';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import type { ArmeDerivee, ConsequenceDeManiement, TrappingData, TrappingResolver } from '../data/schemas/trappings.types';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { t, type MsgKey } from '../i18n';
import type { NomDeDonnee } from '../i18n/playerText';
import {
  candidatsDApparenceDObjet,
  apparencesAdmissiblesDObjet,
  messageDApparenceDObjet,
  referenceDApparenceDObjet,
} from '../data/schemas/catalogue/apparences';
import type { EntityAppearance } from './authoringAppearance';
import { SANS_ATOUT } from './atoutsOptionnels';
import { slugId } from '../data/schemas/slug';
import { localisationsDeLoc } from './classementDeTrait';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { critTableKeyFor } from '../data/schemas/catalogue/criticals';
import { dansLaSousListe, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { ObjetDeCatalogue } from '../data/schemas/grammaire/reference';
import { INSTANCIABLE_PAR_ID } from '../data/schemas/grammaire/sousListes';
import { sourceDeLieux } from '../data/schemas/grammaire/sourcesDeSpecs';
import { matieresEmployees, prixDeLaFiche } from './qualities/craftEconomy';
import { effectiveSize, facteurDePrixDeLObjet, possessionASaTaille, tailleALaNaissance, versionnable, type SizeCategory } from './size';
import {
  bouclierQuiAFrappe,
  encDeLObjet,
  bouclierSangle,
  maniementAvecSangle,
  peutSeSangler,
  secondaireAvecSangle,
  hasQuality,
  estMagique,
  estUnObjetMagique,
  isUnbreakable,
  qualityIndice,
  resolveQualities,
  sansMagieEndormie,
  magazineSize,
  qualiteACapacite,
  qualitesDeLArmeEtDeSonObjet,
  type QualityCarrier,
} from './qualities/dispatch';
import { armureUtilisableA, paDeLaPiece, paNette, pieceEtendue, piecesPorteesA, qualitesEnVigueur } from './pieceDArmure';
import { rollDice, type DiceSpec, type RNG } from './dice';
import { reverseRoll } from './tests';
import { compteDeLaDotation, sommeTiree } from './possessionGrants';
import { resolveTrappingChoices, type ChoixDeDotation } from './trappingChoices';
import { estIntacte, valeurDInstance } from './harvest';
import { fromBrass, toBrass, type Money } from './money';
import { refKey } from './careerSlots';
import { garanti } from '../lib/garanti';
import { jsonCanonique, memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { memoParIdentite } from '../lib/memoParIdentite';
import { itemCapability, objetsAuMonde, type CapaciteDObjet } from './capabilities';
import { traitCapability } from './traits/dispatch';
import { sujetDeLObjet } from './remedesDuCommerce';
import {
  loadRegister, objetSourceDeLArme, traitSourceDeLArme, modifierEtatDArmeDuTrait, chambrePleine, isHeld, weaponLoaded, isWeaponActive, type WeaponLoadState,
} from './weaponLoad';
import { ligneDeRegle } from './reglesChiffrees';
import type { RuleId } from './ruleRefs';
import { applyActiveEffect } from './effetsActifs';
import { nextEntityId } from '../lib/entityId';
import { tableTotale } from '../lib/tableTotale';
import type { FabriqueDId } from './fabriqueDId';
import { type TraitInstance, type TraitsDesignes } from './statEntry';
import { armesDuProfil, profilDArmeDuTrait, uidDeLArmeDuTrait } from './creatureEquip';
import { armourPhysiqueAt, sourcesDuTraitA, userLePADuTrait } from './armourBypass';
import { removeGrantedTrait, sameInstance } from './grantedTraits';
import { synchroniserLesTraitsConferes } from './traitsConferes';
import { passifsDesObjetsPortes } from './passifsDObjet';
import { finDEffet, reconcilierLesBlessures, removeActiveEffects } from './conditions';
import type { RaisonDuRefus, SourceDuFait } from './journal';
import {
  entreeDeFait,
  faitDObjet,
  faitDePieceMenacee,
  faitDePossession,
  objetPossede,
  type Applique,
  type DureeDuFait,
  type FaitDObjet,
  type ObjetTenu,
  type OpAppliquee,
} from './faits';
import { dataLabel } from '../data/schemas/dataLabel';
import { campOf } from './relations';
import { arcaneDomainOf } from './combatFeatures/dispatch';
import { classesDeCarriere } from './groups';
import { carriereSansProtection } from './advancement';
import { cocherLaDotation } from './casesDeCarriere';
import type { InventaireDAuteur } from '../data/schemas/defs-scenes/scene';

export type { TrappingResolver } from '../data/schemas/trappings.types';

export const trappingDuCatalogue = (cat: Catalogue): TrappingResolver => (id) => entreeDe('trappings', id, cat);
const trappingDuCoeurDuCatalogue = (cat: Catalogue): TrappingResolver => (id) => entreeDuCoeurDe('trappings', id, cat);

/** Fiche d'un objet déjà né pour les règles qui la consultent à l'usage. #2967 */
export function ficheDObjetPorte(objet: { trappingId?: string }, resolveTrapping: TrappingResolver): TrappingData | undefined {
  return objet.trappingId ? resolveTrapping(objet.trappingId) : undefined;
}

/** L'objet dont `c` tient l'arme `w` : l'objet possédé (`objetSourceDeLArme`), sinon la fiche de son trapping. */
export function objetDeLaTenue(c: Combatant, w: Weapon, resolveTrapping: TrappingResolver): ItemInstance | TrappingData | undefined {
  return objetSourceDeLArme(c, w) ?? ficheDObjetPorte(w, resolveTrapping);
}

/** L'arme tenue `w` est-elle fixée à la main de `c`, qui ne peut en être désarmé (`disarmImmune`). ADE II 02 l.738 ;
 *  CRB 021 l.195 */
export function fixeeALaMain(c: Combatant, w: Weapon, resolveTrapping: TrappingResolver): boolean {
  const objet = objetDeLaTenue(c, w, resolveTrapping);
  return !!objet && itemCapability(objet, 'disarmImmune');
}

/** Contexte explicite de la naissance d’un objet (#2948) : l'espèce, la classe et la Taille du destinataire, le Domaine de
 *  l'objet de sorcier qui naît pour lui (`domaineDeLObjet`), et le trajet où il naît, sa route et le jour de campagne (`dayIndex`), ensemble : sujet et date d'un objet dont le trapping déclare une
 *  source de lieux (`SourceDeLieux`). VDM 12 l.23 ; EDOC 08 l.161 ; MDG 15 l.290 ; ADE II 02 l.751 ; MyEdO/game#7023 ; #4091 */
export interface ContexteDeNaissanceDObjet {
  espece?: string;
  classe?: string;
  taille?: SizeCategory;
  domaine?: string;
  trajet?: { route: string; jour: number };
}

/** Contexte du destinataire au moment de la naissance, sans lecture d’état global : sa Taille de naissance (`size`), jamais
 *  celle qu'une forme du moment lui prête ; son Domaine d'Arcane (`arcaneDomainOf`). */
export function contexteDeNaissanceDObjet(
  porteur: Pick<Combatant, 'species' | 'career' | 'size' | 'talents'>,
  cat: Catalogue = catalogueDuProcessus(),
): ContexteDeNaissanceDObjet {
  const [classe] = classesDeCarriere(porteur, undefined, cat);
  const domaine = arcaneDomainOf(porteur, cat);
  return { espece: porteur.species, classe, ...(porteur.size ? { taille: porteur.size } : {}), ...(domaine ? { domaine } : {}) };
}

/** Le Domaine de Magie auquel l'objet de sorcier `it` est lié (`ItemInstance.spec`), `undefined` sans lien. VDM 12 l.23, l.48 ; CRB 099 l.9 */
export const domaineDeLObjet = (it: Pick<ItemInstance, 'trappingId' | 'spec'>, cat: Catalogue): string | undefined =>
  (estLieAUnDomaine(it, cat) ? it.spec : undefined);

/** Ce que le contexte `contexte` fixe à la naissance de `objet` : son destinataire (`objetDuDestinataire`), puis son apparence. Un grimoire
 *  y naît vierge : son dé l'écrit (`ecrireLeGrimoire`). VDM 12 l.645-653 */
function deciderALaNaissance<T extends GabaritDObjet>(
  objet: T,
  contexte: ContexteDeNaissanceDObjet | undefined,
  resolveTrapping: TrappingResolver | undefined,
  auteur: { id: string } | undefined,
  cat: Catalogue,
): T {
  const resoudre = resolveTrapping ?? trappingDuCoeurDuCatalogue(cat);
  const ne = contexte ? objetDuDestinataire(objet, contexte, resoudre, cat) : objet;
  return deciderApparenceALaNaissance(ne, contexte, resoudre, auteur, cat);
}

/** Ce que son destinataire fixe de l'objet `objet`, à sa naissance chez lui ou à la remise d'un achat né sans propriétaire :
 *  son sujet (`sujetALaNaissance`) et sa Taille (`objetALaTaille`). ADE II 02 l.751 ; VDM 12 l.23 ; #4091 */
export const objetDuDestinataire = <T extends GabaritDObjet>(objet: T, contexte: ContexteDeNaissanceDObjet, resoudre: TrappingResolver, cat: Catalogue): T =>
  objetALaTaille(sujetALaNaissance(objet, contexte, resoudre), contexte.taille, resoudre, cat);

/** L'objet `objet` sans Taille propre, fait pour un porteur de Taille `taille`, prend la Taille de sa version pour lui
 *  (`tailleALaNaissance`). SEULE décision de la Taille d'un objet. ADE II 02 l.649, l.751 ; CRB 087 l.56 ; #4091 */
function objetALaTaille<T extends GabaritDObjet>(objet: T, taille: SizeCategory | undefined, resoudre: TrappingResolver, cat: Catalogue): T {
  const fiche = objet.sizeFor === undefined && objet.trappingId ? resoudre(objet.trappingId) : undefined;
  const sizeFor = fiche && tailleALaNaissance(versionnable(fiche), taille, cat);
  return sizeFor ? { ...objet, sizeFor } : objet;
}

/** L'objet `objet` sans sujet qui naît en route prend pour sujet la route du trajet (`ContexteDeNaissanceDObjet.trajet`)
 *  et pour date son jour (`ItemInstance.jourDuSujet`) quand son trapping déclare une source de lieux ; l'objet de sorcier
 *  prend le Domaine de son destinataire. EDOC 08 l.161 ; MDG 15 l.290 ; VDM 12 l.23, l.48 ; CRB 099 l.9 ; MyEdO/game#7023 */
function sujetALaNaissance<T extends GabaritDObjet>(objet: T, { trajet, domaine }: ContexteDeNaissanceDObjet, resoudre: TrappingResolver): T {
  if (objet.spec !== undefined || !objet.trappingId) return objet;
  const source = resoudre(objet.trappingId)?.specsSource;
  if (domaine && source === 'arcaneDomains') return { ...objet, spec: domaine };
  return trajet && sourceDeLieux(source) ? { ...objet, spec: trajet.route, jourDuSujet: trajet.jour } : objet;
}

function deciderApparenceALaNaissance<T extends GabaritDObjet>(
  objet: T,
  contexte: ContexteDeNaissanceDObjet | undefined,
  resoudre: TrappingResolver,
  auteur: { id: string } | undefined,
  cat: Catalogue,
): T {
  if (auteur) {
    if (!choisirApparenceDObjet(objet, auteur.id, resoudre, cat))
      throw new Error(messageDApparenceDObjet(objet.trappingId, auteur.id, resoudre, cat));
    return objet;
  }
  if (!contexte || !objet.trappingId) return objet;
  const forme = objet.shape?.id;
  const qualites = objet.qualities.map((q) => q.id);
  const candidates = apparencesAdmissiblesDObjet(objet, resoudre, cat).flatMap((a) => {
    if (!a.forme || a.forme.id !== forme) return [];
    const criteres: [string[] | undefined, readonly string[]][] = [
      [a.especes, contexte.espece ? [contexte.espece] : []],
      [a.classes, contexte.classe ? [contexte.classe] : []],
      [a.qualites, qualites],
    ];
    const axes = criteres.filter(([etiquettes]) => etiquettes?.length);
    if (!axes.length || !axes.every(([etiquettes, valeurs]) => etiquettes!.some((id) => valeurs.includes(id)))) return [];
    return [{ id: a.id, specificite: axes.length }];
  });
  candidates.sort((a, b) => b.specificite - a.specificite || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (candidates[0]) choisirApparenceDObjet(objet, candidates[0].id, resoudre, cat);
  return objet;
}

/** Convention d'AFFICHAGE des Dégâts (spec → chaîne) : la SEULE fonction qui décide « +BF » vs « +N »
 *  vs « +BF+N ». DÉRIVE l'affichage de la donnée structurée (`WeaponDamageSpec`, dans `types.ts`). */
export function damageString(d: WeaponDamageSpec): string {
  if ('literal' in d) return d.literal;
  if ('aucun' in d) return '–';
  if (d.plusBF) return d.flat === 0 && d.bare ? '+BF' : `+BF${avecSigne(d.flat)}`;
  return avecSigne(d.flat);
}

/** Axe d'ALLONGE de mêlée : ids STABLES, ordonnés du plus COURT au plus LONG (LDB 62 l.156-164).
 *  Toute logique d'Allonge se keye sur `ReachId` (jamais sur le libellé, qui est de l'affichage). */
export const REACH_IDS = ['personnelle', 'tres-courte', 'courte', 'moyenne', 'longue', 'tres-longue', 'considerable'] as const;
export type ReachId = (typeof REACH_IDS)[number];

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

function copierIntrinseques(source: ProprietesIntrinsequesDObjet, arme: true): ProprietesIntrinsequesDArme;
function copierIntrinseques(source: ProprietesIntrinsequesDObjet, arme?: false): ProprietesIntrinsequesDObjet;
function copierIntrinseques(source: ProprietesIntrinsequesDObjet, arme = false): ProprietesIntrinsequesDObjet {
  const copie: ProprietesIntrinsequesDObjet = {};
  for (const cle of Object.keys(CLES_INTRINSEQUES_D_OBJET) as (keyof typeof CLES_INTRINSEQUES_D_OBJET)[]) {
    const valeur = source[cle];
    if (valeur !== undefined && (!arme || CLES_INTRINSEQUES_D_OBJET[cle])) Object.assign(copie, { [cle]: structuredClone(valeur) });
  }
  return copie;
}

/** La `Weapon` du moteur d'un profil d'arme de DONNÉE (`ArmeDerivee`) : ses Groupes par leur id. */
function armeDeLaDonnee({ subType, weaponGroup, ...arme }: ArmeDerivee): Weapon {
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
  /** Recharge (Indice) — LDB 62 l.333 : DR à cumuler (Test étendu de Projectiles). 0/absent = aucun. */
  reload?: number;
  hands?: 1 | 2;
  /** PROFIL D'ARME propagé TEL QUEL vers `Weapon` (mêmes noms, mêmes sémantiques — cf. les docs de
   *  `Weapon`, types.ts) : le constructeur UNIQUE porte donc TOUT le profil d'une Possession de catalogue,
   *  aucun de ces champs n'étant plus posé après coup par un appelant. */
  trappingId?: string;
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
  /** Taille PRÉVUE pour l'arme (ADE II 2 l.749-753) — propagée vers `Weapon.sizeFor`. */
  sizeFor?: import('./size').SizeCategory;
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

function construireLeProfilDArme(spec: Omit<WeaponSpec, 'uid'> & { uid?: string }): Weapon {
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
  if (spec.damageTaken !== undefined) w.damageTaken = spec.damageTaken;
  if (spec.hand !== undefined) w.hand = spec.hand;
  if (spec.mountSide !== undefined) w.mountSide = spec.mountSide;
  if (spec.resolveChar !== undefined) w.resolveChar = spec.resolveChar;
  return w;
}

/** L'entrée de catalogue `id` est-elle DÉCLARÉE « Bouclier » (`TrappingData.shield`) ? LDB 62 l.33-35 ;
 *  AA 08 l.156 ; ZI 13 l.912. ≠ l'Atout Protectrice (AA 08 l.290 ; ADE II 02 l.660). */
export const isShieldTrapping = (id: string | undefined, resolveTrapping: TrappingResolver | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !!(id && (resolveTrapping ?? trappingDuCatalogue(cat))(id)?.shield);

/** LDB 62 l.33-35 */
export const isShieldItem = (x: { shield?: boolean }): boolean => x.shield === true;

/** CRB 021 l.592 ; CRB 087 l.38 */
function profilDuBouclierSangle(c: Pick<Combatant, 'weapons' | 'items'>, cat: Catalogue): Weapon | undefined {
  const objet = bouclierSangle(c, cat);
  return objet && maniementAvecSangle(c, objet, cat) ? weaponFromItem(objet, undefined, undefined, undefined, cat) : undefined;
}

/** Le bouclier que porte `c`, même celui dont il vient de frapper. CRB 021 l.592 */
export const bouclierPorte = (c: Pick<Combatant, 'weapons' | 'items'>, cat: Catalogue): Weapon | undefined =>
  c.weapons.find(isShieldItem) ?? profilDuBouclierSangle(c, cat);

/** Le bouclier dont `c` peut prêter les PA. CRB 021 l.592 ; CRB 087 l.40 */
export const bouclierUtilisable = (c: Pick<Combatant, 'weapons' | 'items' | 'bouclierAFrappe'>, cat: Catalogue): Weapon | undefined => {
  const tenu = c.weapons.find((w) => isShieldItem(w) && !bouclierQuiAFrappe(c, w));
  if (tenu) return tenu;
  const sangle = profilDuBouclierSangle(c, cat);
  return sangle && !bouclierQuiAFrappe(c, sangle) ? sangle : undefined;
};

/** L'arme ou l'objet `x` porte-t-il une lame, par lui-même ou par sa forme ? LDB 62 l.278 ; EDOC 07 l.182 */
export const porteUneLame = (x: Pick<Weapon, 'bladed' | 'formesALame' | 'shape'>): boolean =>
  !!x.bladed || !!x.formesALame?.some((id) => id === x.shape?.id);

/** #2967 */
export type SourceDeForme = Pick<Weapon, 'shape' | 'apparence' | 'natural' | 'trappingId'>;

/** #2967 */
export function apparencesCandidates(x: SourceDeForme, cat: Catalogue = catalogueDuProcessus()): string[] {
  if (x.natural || !x.shape) return [];
  const apparence = entreeDe('apparences', x.apparence, cat);
  const racine = apparence?.forme?.id ?? apparence?.id;
  return apparence && racine === x.shape.id && apparence.id !== racine
    ? [apparence.id, x.shape.id] : [x.shape.id];
}

/** #2967 */
export function choisirApparenceDObjet<T extends Pick<ItemInstance, 'trappingId' | 'apparence' | 'shape'>>(
  objet: T, apparence: string, resolveTrapping: TrappingResolver,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const candidats = candidatsDApparenceDObjet(objet.trappingId, apparence, resolveTrapping, cat);
  if (candidats[0] !== apparence) return false;
  const racine = racineDesCandidats(candidats);
  if (!racine) return false;
  objet.shape = { id: racine };
  const reference = referenceDApparenceDObjet(objet.trappingId, apparence, resolveTrapping, cat);
  if (reference) objet.apparence = reference.id;
  else delete objet.apparence;
  return true;
}

/** Les apparences d'objet choisies pour un porteur, keyées par trapping : celle de l'auteur (`override`), sinon celle
 *  de sa créature. #2967 */
export const apparencesObjetsDe = (
  override: Pick<EntityAppearance, 'apparencesObjets'> | undefined,
  creatureId: string | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): NonNullable<EntityAppearance['apparencesObjets']> =>
  ({ ...entreeDe('creatures', creatureId, cat)?.appearance?.apparencesObjets, ...override?.apparencesObjets });

/** #2967 */
export function deciderApparencesDesArmes(
  resolveTrapping: TrappingResolver,
  weapons: Weapon[],
  override: Pick<EntityAppearance, 'apparencesObjets'> | undefined,
  creatureId: string | undefined,
  instances: readonly ItemInstance[] = [],
  cat: Catalogue = catalogueDuProcessus(),
): void {
  const choisies = apparencesObjetsDe(override, creatureId, cat);
  const uids = new Set(instances.map((i) => i.uid));
  for (const w of weapons) {
    if (!w.trappingId || (w.uid !== undefined && uids.has(w.uid))) continue;
    const apparence = choisies[w.trappingId]?.id;
    if (apparence !== undefined) choisirApparenceDObjet(w, apparence, resolveTrapping, cat);
  }
}

/** Racine de la forme dessinée : dernière entrée des candidats. */
export const racineDesCandidats = (candidats: readonly string[]): string | undefined => candidats[candidats.length - 1];

/** Forme résolue d'une SourceDeForme : racine de ses apparences candidates. */
export const formeResolue = (
  x: SourceDeForme,
  cat: Catalogue = catalogueDuProcessus(),
): string | undefined => racineDesCandidats(apparencesCandidates(x, cat));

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

/** L'objet tenu d'un fait d'objet (`FaitDObjet`) : l'arme par son identité (`weaponIdentity`), l'objet d'inventaire par
 *  son trapping, sinon son uid ; chacun par son libellé à la naissance du fait. */
export function objetTenu(x: Weapon | ItemInstance): ObjetTenu {
  return 'type' in x ? { id: weaponIdentity(x), nom: dataLabel(x.label) } : { id: x.trappingId ?? x.uid, nom: dataLabel(x.label) };
}

/** L'objet `o` révélé : identifié, ses Particularités soupçonnées tombent. #4880 */
export function revelerLObjet(o: { identified?: false; suspectedQualities?: string[] }): void {
  delete o.identified;
  delete o.suspectedQualities;
}

/** Variante ItemInstance (objet d'inventaire) : RÉUTILISE `buildWeapon` pour le cœur (Dégâts, uid,
 *  qualities copiées, défauts) puis ne fait que la bascule `Weapon`→`ItemInstance` (`type`→`kind` + les
 *  champs propres à l'OBJET : enc/equipped/conjured). Utilisé par l'arme INVOQUÉE (op `grantWeapon`) posée
 *  dans un set d'armes dédié. */
export function weaponItem(spec: WeaponSpec & { conjured?: boolean }): ItemInstance {
  const { type, ...rest } = buildWeapon(spec);
  return {
    ...rest,
    kind: type,
    uid: spec.uid,
    enc: 0,
    equipped: false,
    ...(spec.conjured ? { conjured: true } : {}),
  };
}

/** PONT catalogue → runtime : la CATÉGORIE de catalogue (`TrappingData.categorie`) se TRADUIT en
 *  `ItemKind` (`ItemInstance.kind`). Deux vocabulaires distincts, jamais une recopie. */
export function kindOf(categorie: string): ItemKind {
  if (categorie === 'melee') return 'melee';
  if (categorie === 'distance') return 'distance';
  if (categorie === 'armor') return 'armor';
  if (categorie === 'ammunition') return 'ammo';
  return 'misc';
}

/** Le GABARIT d'un objet : tout ce qu'une instance porte, sauf son identité (`uid`). Ce que prend un site qui
 *  LIT un objet sans le faire entrer dans l'état (qualités d'un butin, profil d'une arme de créature, étal,
 *  galerie) : il n'a pas de quoi forger un id. Seul le site qui fait entrer l'objet dans l'état lui en donne
 *  un (`itemFromTrappingById`, `itemFromGive`, `inventaireDesDotations`). #2907 */
export type GabaritDObjet = Omit<ItemInstance, 'uid'>;

/** Les objets locaux gardent leur fiche. Une fiche globale naît sous le seul cœur de la partie (`entreeDuCoeurDe`),
 *  celle d'une armure sous les règles en vigueur, que l'objet porte en état (`armuresSousLesRegles`). ADE3 26 l.5-33 */
function fichePourLeGabarit(id: string, resolveTrapping: TrappingResolver | undefined, cat: Catalogue): TrappingData | undefined {
  const enVigueur = entreeDe('trappings', id, cat);
  const fiche = resolveTrapping ? resolveTrapping(id) : enVigueur;
  return fiche && fiche === enVigueur && fiche.categorie !== 'armor' ? entreeDuCoeurDe('trappings', id, cat) : fiche;
}

/** Gabarit d'objet depuis le catalogue par son `id` STABLE, PUR. Pose `trappingId` (réf de re-dérivation).
 *  Id inconnu → null (objet hors-base → `customTrapping`). L'entrée RÉSOLUE hors de `INSTANCIABLE_PAR_ID`
 *  lève (`dansLaSousListe`). */
export function gabaritDObjet(
  id: string,
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): GabaritDObjet | null {
  const resolu = fichePourLeGabarit(id, resolveTrapping, cat);
  if (!resolu) return null;
  if (!dansLaSousListe(INSTANCIABLE_PAR_ID, resolu))
    throw new Error(`gabaritDObjet: "${resolu.id}" porte un marqueur hors de INSTANCIABLE_PAR_ID (${INSTANCIABLE_PAR_ID.horsMarqueurs.join(', ')}) : pas un objet possédable.`);
  return deciderALaNaissance(gabaritDuCatalogue(resolu), contexte, resolveTrapping, undefined, cat);
}

/** Les unités que porte un objet né d'un lot de la fiche `t` : son paquet pour une munition, qui naît avec ses unités ; une
 *  sinon, le lot (« Épingles (6) ») étant un seul objet. LDB 62 l.115 ; LDB 65 l.19 */
const unitesDuLot = (t: Pick<TrappingData, 'categorie' | 'packSize'>): number => (kindOf(t.categorie) === 'ammo' ? (t.packSize ?? 1) : 1);

/** Le prix de fiche de l'objet `i` de fiche `t` : celui que sa spécialisation lui fixe (`sujetDeLObjet`), sinon celui
 *  de sa fiche. LECTEUR UNIQUE du prix au sujet. CRB 097 l.15-17 */
export const prixDeFicheDeLObjet = (i: Pick<ItemInstance, 'spec'>, t: Pick<TrappingData, 'price' | 'specsSource'>, cat: Catalogue): TrappingData['price'] =>
  sujetDeLObjet(t, i.spec, cat)?.prix ?? t.price;

/** La part qui reste au lot `i`, son unité entamée comptée à ses doses restantes (`TrappingData.doses`). HEPG 09 l.152 */
export function partRestante(i: Pick<ItemInstance, 'trappingId' | 'dosesPrises' | 'qty'>, cat: Catalogue): number {
  const doses = i.dosesPrises && entreeDe('trappings', i.trappingId, cat)?.doses;
  return doses ? 1 - (i.dosesPrises ?? 0) / doses / unitesDeLObjet(i) : 1;
}

/** Le prix listé de l'objet `i` en sous de cuivre, pour son lot : son prix d'instance (`valeurDInstance`), sinon le prix de
 *  sa fiche `t` sous sa Fabrication et à sa Taille (`prixDeLaFiche`, `facteurDePrixDeLObjet`) et celui de ses matières ; 0 sans prix. LDB 60 l.11,
 *  l.42 ; ADE II 02 l.751 ; CRB 087 l.56 */
export function prixListeDeLObjet(i: Pick<ItemInstance, 'valeurDeMarche' | 'recolte' | 'qualities' | 'trappingId' | 'sizeFor' | 'spec' | 'dosesPrises' | 'qty'> & { enc?: number }, t: Pick<TrappingData, 'price' | 'specsSource'> | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const propre = valeurDInstance(i, cat);
  if (propre) return toBrass(propre);
  const prix = t && prixDeLaFiche({ price: prixDeFicheDeLObjet(i, t, cat), qualities: i.qualities }, partRestante(i, cat) * facteurDePrixDeLObjet(i, cat), cat);
  return prix ? toBrass(prix) + matieresEmployees(i, cat).reduce((n, m) => n + m.prix, 0) : 0;
}

/** Projection commune d’une fiche d’objet ou d’engin vers le gabarit du moteur. */
function gabaritDuCatalogue(fiche: TrappingData): GabaritDObjet {
  const t = structuredClone(fiche); // #2097
  const kind = kindOf(t.categorie);
  const locs = t.loc != null ? localisationsDeLoc(t.loc) : undefined;
  return {
    ...copierIntrinseques({ ...t, range: t.range ?? null }),
    trappingId: t.id,
    label: t.label,
    kind,
    damage: t.damage ?? undefined, // #379 #339
    qualities: (t.qualities ?? []).map(qualityInstance), // QualityRef[] (donnée) → QualityInstance[] runtime (structuré, frais)
    pa: t.pa ?? undefined,
    locs: locs && locs.length ? locs : undefined,
    enc: typeof t.enc === 'number' ? t.enc : 0, // 'ND' (ateliers) / 'Variable' (arme improvisée) → non-encombrant (0), jamais NaN
    equipped: false,
    desc: t.desc,
    subType: t.subType?.id,
    ...(t.weaponGroup ? { weaponGroup: t.weaponGroup.id } : {}),
    ...(t.munitions?.length ? { defaultAmmo: t.munitions[0] } : {}),
    ...(t.derivedWeapon ? { derivedWeapon: armeDeLaDonnee(t.derivedWeapon) } : {}),
    hands: kind === 'melee' || kind === 'distance' ? (t.hands === 2 ? 2 : 1) : undefined, // champ typé (LDB 62)
    qty: kind === 'ammo' ? unitesDuLot(t) : undefined,
  };
}

/** L'objet du gabarit `g` qui ENTRE dans l'état, sous l'uid `uid`. */
const instanceDuGabarit = (g: GabaritDObjet, uid: string): ItemInstance => ({ uid, ...g });

/** Instance d'objet depuis le catalogue par son `id` STABLE : le gabarit (`gabaritDObjet`) qui entre dans
 *  l'état sous un uid neuf. Id inconnu → null. */
export function itemFromTrappingById(
  id: string,
  idNeuf: FabriqueDId,
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | null {
  const g = gabaritDObjet(id, resolveTrapping, contexte, cat);
  return g ? instanceDuGabarit(g, idNeuf('it')) : null;
}

/** Un objet de l'inventaire d'auteur (`InventaireDAuteur`). */
export type ObjetDAuteur = InventaireDAuteur[string];
/** L'objet d'auteur `v` est-il porté ? */
export const estPorte = (v: ObjetDAuteur): boolean => v === true || (typeof v === 'object' && v.porte === true);
/** L'objet d'auteur `v` au port `porte`, son nombre et sa somme gardés. MyEdO/game#5816 */
export function auPort(v: ObjetDAuteur, porte: boolean): ObjetDAuteur {
  if (typeof v !== 'object') return porte;
  const { porte: _p, ...reste } = v;
  return Object.keys(reste).length ? { ...reste, ...(porte ? { porte: true as const } : {}) } : porte;
}

/** Projection des objets possédables de l'inventaire d'auteur, sous `uid(trappingId)`, port et apparence admissible :
 *  la somme qu'il tient sur le premier exemplaire ; son nombre, en unités d'une munition, sinon en exemplaires, chacun
 *  sous `uid(trappingId)-<rang>` après le premier, porté comme lui sans conflit de port (`equipConflicts`), comme une
 *  dotation (`inventaireDesDotations`).
 *  #3684 ; #4257 ; MyEdO/game#5816 */
export function objetsDeLInventaire(
  inventaire: InventaireDAuteur,
  uid: (trappingId: string) => string,
  apparences: EntityAppearance['apparencesObjets'] = {},
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance[] {
  const resoudre = resolveTrapping ?? trappingDuCoeurDuCatalogue(cat);
  return Object.entries(inventaire).flatMap(([id, v]) => {
    const fiche = fichePourLeGabarit(id, resolveTrapping, cat);
    if (!fiche || !dansLaSousListe(INSTANCIABLE_PAR_ID, fiche)) return [];
    const choix = apparences[id];
    const apparence = choix && !messageDApparenceDObjet(id, choix.id, resoudre, cat) ? choix : undefined;
    const gabarit = deciderALaNaissance(gabaritDuCatalogue(fiche), contexte, resoudre, apparence, cat);
    const { nombre, money } = typeof v === 'object' ? v : {};
    if (nombre === 0) return [];
    const premier: ItemInstance = { ...instanceDuGabarit(gabarit, uid(id)), equipped: estPorte(v), ...(money ? { money: { ...money } } : {}) };
    if (premier.kind === 'ammo') return [nombre === undefined ? premier : { ...premier, qty: nombre }];
    const exemplaires = [premier];
    for (let k = 2; k <= (nombre ?? 1); k++) {
      const copie: ItemInstance = { ...instanceDuGabarit(gabarit, `${uid(id)}-${k}`), equipped: false };
      copie.equipped = premier.equipped && !equipConflicts({ items: exemplaires }, copie, cat).length;
      exemplaires.push(copie);
    }
    return exemplaires;
  });
}

/**
 * Matérialise une `TrappingRef` RÉSOLUE (`{id, spec?, count?, qualities?}` — après
 * `resolveTrappingChoices`) en objet de sac. COUTURE UNIQUE ref → objet : le catalogue donne les
 * stats (`itemFromTrappingById`), la REF donne ce que la dotation ajoute par-dessus — la
 * spécialisation imprimée entre parenthèses (`ItemInstance.spec`) et les Atouts ATTACHÉS. Le `count`
 * de la ref se lit à `resoudreLesDotations`.
 */
export function itemFromTrappingRef(
  ref: Extract<TrappingRef, { id: string; type?: never }>,
  idNeuf: FabriqueDId,
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | null {
  const g = gabaritDeLaRef(ref, resolveTrapping, contexte, cat);
  return g ? instanceDuGabarit(g, idNeuf('it')) : null;
}

/** L'objet du trapping `id`, à la spécialisation `spec`, tient-il le rôle `role` pour la Compétence `metier` : son
 *  `outillage` le déclare, pour le seul Métier que nomme `spec` quand elle est du registre du trapping (`specsSource`),
 *  sinon pour ceux qu'il liste, tous sans liste. LDB 23 l.76 ; LDB 69 l.5-30 ; CRB 093 l.5-34 */
export function sertLeMetier(
  { id, spec }: { id: string | undefined; spec?: string }, role: NonNullable<TrappingData['outillage']>['role'], metier: RefDesignee, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const t = entreeDe('trappings', id, cat);
  if (t?.outillage?.role !== role) return false;
  if (spec !== undefined && t.specsSource && poolDeSpecs({ specsSource: t.specsSource }, cat).includes(spec)) return spec === metier.spec;
  return !t.outillage.metiers || t.outillage.metiers.some((x) => x === metier.spec);
}

/** Le gabarit (`GabaritDObjet`) d'une `TrappingRef` résolue : la couture de `itemFromTrappingRef`, sans uid. */
function gabaritDeLaRef(
  ref: Extract<TrappingRef, { id: string; type?: never }>,
  resolveTrapping: TrappingResolver | undefined,
  contexte: ContexteDeNaissanceDObjet | undefined,
  cat: Catalogue,
): GabaritDObjet | null {
  const it = gabaritSpecialise(ref, resolveTrapping, cat);
  return it && deciderALaNaissance(it, contexte, resolveTrapping, ref.apparence, cat);
}

/** Le gabarit du trapping `ref.id` et ce que la ref qui le donne ajoute par-dessus : sa spécialisation
 *  (`ItemInstance.spec`) et ses Atouts ATTACHÉS, avant l'apparence. Tronc de `gabaritDeLaRef` et de `gabaritDuDon`. */
function gabaritSpecialise(
  ref: Pick<Extract<TrappingRef, { id: string; type?: never }>, 'spec' | 'qualities'> & { id: string },
  resolveTrapping: TrappingResolver | undefined,
  cat: Catalogue,
): GabaritDObjet | null {
  const it = gabaritDObjet(ref.id, resolveTrapping, undefined, cat);
  if (!it) return null;
  if (ref.spec) it.spec = ref.spec;
  if (ref.qualities?.length) {
    // #657
    it.qualities = ref.qualities.map(qualityInstance).reduce((base, q) => avecLaQualite(base, q, cat), it.qualities ?? []);
  }
  return it;
}

/** La première instance que `c` porte du trapping `trappingId` (lookup par id STABLE), `undefined` sinon. */
export function objetDuTrapping(c: Pick<Combatant, 'items'>, trappingId: string): ItemInstance | undefined {
  return objetsDuTrapping(c, trappingId)[0];
}

/** Les instances de `c` que l'entrée de catalogue `trappingId` décrit, dans l'ordre de ses objets. */
export const objetsDuTrapping = (c: Pick<Combatant, 'items'>, trappingId: string): ItemInstance[] =>
  (c.items ?? []).filter((i) => i.trappingId === trappingId);

/** L'objet `it` se lie-t-il à un Domaine, que porte sa Spécialisation (`trappings.specsSource`) ; sans Spécialisation, il n'est
 *  encore lié à aucun. VDM 12 l.9-11, l.23, l.48 ; CRB 099 l.9 */
export function estLieAUnDomaine(it: Pick<ItemInstance, 'trappingId'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return entreeDe('trappings', it.trappingId, cat)?.specsSource === 'arcaneDomains';
}

/** Les Vents, en Spécialisations de Focalisation, qui canalisent le Domaine `domaine` (`domains.focalisation`), le sien à
 *  défaut ; aucun sans Domaine. LDB 09 l.44 ; LDB 50 l.43 */
export function canauxDuDomaine(domaine: string | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  return domaine === undefined ? [] : entreeDe('domains', domaine, cat)?.focalisation ?? [domaine];
}

/** L'objet lié au Domaine `lie` sert-il le Domaine `domaine` : le sien, ou un que son Vent canalise. VDM 12 l.23, l.48 ;
 *  LDB 50 l.43 */
export const sertLeDomaine = (lie: string, domaine: string | undefined, cat: Catalogue): boolean =>
  lie === domaine || canauxDuDomaine(domaine, cat).includes(lie);

/** Unités que compte l'objet `it` : la quantité d'un paquet, sinon une. */
export const unitesDeLObjet = (it: Pick<ItemInstance, 'qty'>): number => it.qty ?? 1;

/** Unités intactes du trapping `trappingId` dans les inventaires de `porteurs`. */
export function unitesDuTrapping(porteurs: readonly { items?: readonly Pick<ItemInstance, 'trappingId' | 'qty' | 'destroyed' | 'horsDuMonde'>[] }[], trappingId: string | undefined): number {
  return porteurs.reduce((n, c) => n + objetsAuMonde(c).filter((i) => (trappingId === undefined || i.trappingId === trappingId) && !i.destroyed).reduce((u, i) => u + unitesDeLObjet(i), 0), 0);
}

/** Unités prises à chaque porteur, par uid d'objet. */
export type PrisesDObjets = Record<string, Record<string, number>>;

/** Jusqu'à `n` unités intactes des objets que retient `convient`, tirées des inventaires de `porteurs`, dans leur ordre, chacun
 *  jusqu'à son stock. */
export function prisesDesObjets(porteurs: readonly Pick<Combatant, 'id' | 'items'>[], convient: (i: ItemInstance) => boolean, n: number): PrisesDObjets {
  let reste = n;
  const prises: PrisesDObjets = {};
  for (const c of porteurs) {
    for (const i of objetsAuMonde(c)) {
      if (reste <= 0) return prises;
      if (i.destroyed || !convient(i)) continue;
      const m = Math.min(reste, unitesDeLObjet(i));
      (prises[c.id] ??= {})[i.uid] = m;
      reste -= m;
    }
  }
  return prises;
}

/** La valeur d'un objet en sous de cuivre : son prix listé (`prixListeDeLObjet`) par unité de son lot, fois ses unités ;
 *  0 sans prix. LDB 62 l.115 */
export const valeurDeLObjet = (i: ItemInstance, cat: Catalogue): number => {
  const fiche = entreeDe('trappings', i.trappingId, cat);
  if (i.valeurDeMarche || !fiche) return prixListeDeLObjet(i, fiche, cat);
  return (prixListeDeLObjet(i, fiche, cat) / unitesDuLot(fiche)) * unitesDeLObjet(i);
};

/** Les uids des objets de `c`, et les ids des décors, que nul ne perçoit : ceux des ops `inapercu` d'un effet qu'il porte, ou d'un `tantQue` tenu. LDB 42 l.203 ; VDM 08 l.534 */
export const objetsInapercus = (c: Combatant): Set<string> => new Set(passifsPosesSur(c).flatMap((o) => (o.op === 'inapercu' && o.objet !== undefined ? [o.objet] : [])));

/** L'objet `i` a-t-il un prix ? Faux pour celui qui porte la monnaie de son porteur (`money`). CRB 047 l.69 */
const aUnPrix = (i: ItemInstance, cat: Catalogue): boolean => !i.destroyed && i.money === undefined && !refusDOter(i, cat) && valeurDeLObjet(i, cat) > 0;

/** Les objets de `c` qui ont un prix (`aUnPrix`), hors celui que nul ne perçoit (`objetsInapercus`). LDB 42 l.203 */
export function objetsAPrix(c: Combatant, cat: Catalogue, encMax = Infinity): ItemInstance[] {
  const caches = objetsInapercus(c);
  return (c.items ?? []).filter((i) => i.enc <= encMax && !caches.has(i.uid) && aUnPrix(i, cat));
}

/** La valeur de l'équipement de `c` en sous de cuivre (`aUnPrix`, `valeurDeLObjet`). */
export const valeurDeLEquipement = (c: Pick<Combatant, 'items'>, cat: Catalogue): number =>
  (c.items ?? []).filter((i) => aUnPrix(i, cat)).reduce((somme, i) => somme + valeurDeLObjet(i, cat), 0);

/** Les objets de `c` qui portent une magie (`estMagique`). HEPG 42 l.31, l.95 */
export const objetsMagiques = (c: Combatant, cat: Catalogue): ItemInstance[] => {
  const caches = objetsInapercus(c);
  return (c.items ?? []).filter((i) => !i.destroyed && !caches.has(i.uid) && estMagique(i, cat));
};

/** Les objets que `c` a sur lui sans les tenir ni les revêtir, sa bourse comprise : ce qu'une main lui prend sans l'ôter. TT 11 l.248 */
export const objetsDesPoches = (c: Combatant): ItemInstance[] =>
  (c.items ?? []).filter((i) => !i.destroyed && !i.equipped && !i.conjured && !(c.weapons ?? []).some((w) => w.uid === i.uid));

/** Les objets de `c` entre lesquels tire l'op `objetPerdu` `o` : ceux de ses poches (`aLaTire`), ceux de prix qu'un sort garde hors du monde pour les lui rendre (`gardes`), ses objets magiques, sinon ceux qui ont un prix ; sous
 *  `valeurMin`, ceux de ces derniers qui la valent et qu'il ne porte pas. HEPG 45 l.55 ; DSLF 018 l.51 */
export const objetsAPerdre = (c: Combatant, o: { magiques?: true; gardes?: true; aLaTire?: true; encMax?: number; valeurMin?: number }, cat: Catalogue): ItemInstance[] => {
  if (o.aLaTire) return objetsDesPoches(c);
  if (o.gardes) return (c.items ?? []).filter((i) => i.horsDuMonde?.rendu && !i.inside && valeurDeLObjet(i, cat) > 0);
  if (o.magiques) return objetsMagiques(c, cat).filter((i) => !refusDOter(i, cat));
  const { valeurMin } = o;
  const aPrix = objetsAPrix(c, cat, o.encMax);
  return valeurMin === undefined ? aPrix : aPrix.filter((i) => !i.equipped && valeurDeLObjet(i, cat) >= valeurMin);
};

/** L'objet le plus précieux de `c` parmi `parmi`, ceux qui ont un prix par défaut (le premier à valeur égale), ou `undefined`. LDB 22 l.107 */
export function objetLePlusPrecieux(c: Combatant, cat: Catalogue = catalogueDuProcessus(), parmi: readonly ItemInstance[] = objetsAPrix(c, cat)): ItemInstance | undefined {
  return parmi.reduce<ItemInstance | undefined>((m, i) => (!m || valeurDeLObjet(i, cat) > valeurDeLObjet(m, cat) ? i : m), undefined);
}

/** L'objet est-il une ration de voyage : capacité `isRations` de l'objet, non gatée sur le port, lue par id au catalogue, que rien n'a
 *  gâtée ni épicée ; altérée, elle ne se mange que d'elle-même (`usageDeLObjet`). LDB 66 l.20 ; RM 48 l.179 ; VDM 10 l.465 */
export const isRation = (it: Pick<ItemInstance, 'capabilities' | 'horsDuMonde' | 'etat'>, cat: Catalogue = catalogueDuProcessus()): boolean =>
  itemCapability(it, 'isRations') && !(it.etat && entreeDe('etatsDObjet', it.etat.id, cat)?.repas);

/** Les objets que `c` abandonne pour ne garder que `encGarde` d'Encombrement (`totalEncumbrance`) : les plus lourds
 *  d'abord, ceux qu'il ne porte pas équipés avant les autres, un contenant avec ce qu'il contient. Lustria 83 l.120 */
export function objetsADelester(c: Combatant, encGarde: number, cat: Catalogue): ItemInstance[] {
  let gardes = c.items ?? [];
  const quittables = gardes
    .filter((i) => encombrementPorte(i, c, cat) > 0 && !refusDOter(i, cat))
    .sort((a, b) => Number(!!a.equipped) - Number(!!b.equipped) || encombrementPorte(b, c, cat) - encombrementPorte(a, c, cat));
  for (const { uid } of quittables) {
    if (totalEncumbrance({ ...c, items: gardes }, cat) <= encGarde) break;
    gardes = gardes.filter((i) => i.uid !== uid && i.inside !== uid);
  }
  return (c.items ?? []).filter((i) => !gardes.includes(i));
}

/** Les unités de chacun des `objets` de `c` et de ce qu'ils contiennent, à prendre en entier (`retirerLesUnites`). LDB 64 l.5 */
export const prisesEntieres = (c: Combatant, objets: readonly ItemInstance[]): Record<string, number> => {
  const uids = new Set(objets.map((i) => i.uid));
  return Object.fromEntries((c.items ?? []).filter((i) => uids.has(i.uid) || (i.inside !== undefined && uids.has(i.inside))).map((i) => [i.uid, unitesDeLObjet(i)]));
};

/** `n` unités du lot `i`, à leur part de sa valeur de marché. */
const partDuLot = (i: ItemInstance, n: number): ItemInstance =>
  ({ ...i, qty: n, ...(i.valeurDeMarche ? { valeurDeMarche: fromBrass(Math.round((toBrass(i.valeurDeMarche) * n) / unitesDeLObjet(i))) } : {}) });

/** `items`, le paquet `uid` partagé en deux : `n` de ses unités à part, libres, sous l'uid `neuf`. */
export const partagerLeLot = (items: readonly ItemInstance[], uid: string, n: number, neuf: string): ItemInstance[] =>
  items.flatMap((i) => (i.uid === uid ? [partDuLot(i, unitesDeLObjet(i) - n), { ...partDuLot(i, n), uid: neuf, equipped: false }] : [i]));

/** Maintient à jamais des pièces récoltées de `c` encore intactes (`estIntacte`), les plus précieuses d'abord, jusqu'à ce
 *  qu'il en garde `enc` unités ainsi ; un lot qui les dépasse se partage. Rend les unités nouvellement maintenues ; leur état suit
 *  (`synchroniserLesPiecesRecoltees`). ZI 13 l.408 */
export function maintenirLesPieces(c: Combatant, enc: number, idNeuf: FabriqueDId, cat: Catalogue): number {
  const parUnite = (i: ItemInstance): number => (i.valeurDeMarche ? toBrass(i.valeurDeMarche) / unitesDeLObjet(i) : 0);
  const libre = enc - (c.items ?? []).filter((i) => i.recolte?.maintenue).reduce((n, i) => n + unitesDeLObjet(i), 0);
  let reste = libre;
  const lots = (c.items ?? []).filter((i) => i.recolte && !i.recolte.maintenue && !i.destroyed && estIntacte(i.recolte.etat, cat)).sort((a, b) => parUnite(b) - parUnite(a));
  for (const lot of lots) {
    if (reste <= 0) break;
    const n = Math.min(reste, unitesDeLObjet(lot));
    const garde = partDuLot(lot, n);
    garde.recolte = { ...lot.recolte!, maintenue: true };
    const laisse = unitesDeLObjet(lot) - n;
    c.items = c.items!.flatMap((i) => (i !== lot ? [i] : laisse > 0 ? [partDuLot(lot, laisse), { ...garde, uid: idNeuf('it') }] : [garde]));
    reste -= n;
  }
  recomputeLoadout(c, cat);
  return Math.max(0, libre - reste);
}

/** Retire de `c` les unités `prises` (uid → unités) : un paquet décroît, et la valeur de marché de son lot avec lui, un objet épuisé sort, ce qu'il contenait et que
 *  `prises` laisse n'est plus rangé, l'armure qui exigeait la doublure sortie s'ôte (`armuresSansLeurDoublure`), puis l'équipement se re-dérive ; dit dans `a`, sous `source`, un fait `possession` par bien retiré (son trapping et sa spécialisation, sinon son instance), ses
 *  unités sommées. Mute `c`. */
export function retirerLesUnites(
  c: Combatant, prises: Readonly<Record<string, number>>, a: Applique, source: SourceDuFait | undefined, cat: Catalogue,
): void {
  const sorties = new Map<string, { it: ItemInstance; n: number }>();
  const avant = c.items ?? [];
  c.items = avant.flatMap((i) => {
    const m = prises[i.uid];
    if (!m) return [i];
    const cle = i.trappingId ? refKey(i.trappingId, i.spec) : i.uid;
    sorties.set(cle, { it: sorties.get(cle)?.it ?? i, n: (sorties.get(cle)?.n ?? 0) + m });
    const reste = unitesDeLObjet(i) - m;
    return reste > 0 ? [partDuLot(i, reste)] : [];
  });
  const restants = new Set(c.items.map((i) => i.uid));
  for (const i of c.items) if (i.inside !== undefined && i.inside in prises && !restants.has(i.inside)) i.inside = undefined;
  for (const i of armuresSansLeurDoublure(avant, c.items, cat)) i.equipped = false;
  recomputeLoadout(c, cat);
  for (const { it, n } of sorties.values()) a.push(entreeDeFait(c, faitDePossession(c, objetPossede(it, cat), -n), source));
}

/** `n` unités de l'objet `uid` de `c` seules de leur lot : d'un paquet plus gros, elles sortent, déposées, sous un `uid` neuf. Mute `c`.
 *  DPG 33 l.7 ; LDB 47 l.97 */
export function isolerDuLot(c: Combatant, uid: string, idNeuf: FabriqueDId, cat: Catalogue, n = 1): ItemInstance {
  const lot = garanti(c.items?.find((i) => i.uid === uid), uid, 'objet du lot');
  if (unitesDeLObjet(lot) <= n) return lot;
  const part = { ...partDuLot(lot, n), uid: idNeuf('it'), equipped: false };
  retirerLesUnites(c, { [uid]: n }, [], undefined, cat);
  return recevoirLObjet(c, part, cat);
}

/** Pose l'état `etat` (`ItemInstance.etat`) sur `nombre` unités au plus des objets `uids` de `c`, isolées de leur lot, hors celles qui le
 *  portent à demeure ou dont l'état l'`empeche`. Rend les objets touchés. Mute `c`. LDB 47 l.97 ; ISS 14 l.19 ; RM 48 l.179 */
export function poserLEtatDeLObjet(c: Combatant, uids: readonly string[], etat: NonNullable<ItemInstance['etat']>, nombre: number, idNeuf: FabriqueDId, cat: Catalogue): ItemInstance[] {
  let reste = nombre;
  return uids.flatMap((uid) => {
    const lot = c.items?.find((i) => i.uid === uid);
    const porte = lot?.etat;
    if (!lot || reste <= 0 || (porte?.id === etat.id && porte.jusquA === undefined)
      || (porte && entreeDe('etatsDObjet', porte.id, cat)?.empeche?.some((id) => id === etat.id))) return [];
    const objet = isolerDuLot(c, uid, idNeuf, cat, reste);
    reste -= unitesDeLObjet(objet);
    objet.etat = { ...etat };
    return [objet];
  });
}

/** Multiplie par `facteur` le lot `uid` de `c`, un vivre compté à la pièce par autant de pièces. Mute `c`. ADE3 64 l.11 */
export function multiplierLeLot(c: Combatant, uid: string, facteur: number, idNeuf: FabriqueDId, cat: Catalogue): void {
  const lot = garanti(c.items?.find((i) => i.uid === uid), uid, 'objet du lot');
  if (lot.qty !== undefined) Object.assign(lot, partDuLot(lot, Math.floor(lot.qty * facteur)));
  else for (let i = 1; i < facteur; i++) recevoirLObjet(c, { ...structuredClone(lot), uid: idNeuf('it'), equipped: false }, cat);
}

/** Objet « custom » minimal (trinket / objet de quête) quand le nom n'est PAS un vrai trapping de la
 *  base : permet de donner un objet au groupe via `giveTrapping` sans entrée de données (cf. retrait de
 *  l'inventaire de groupe — « donner un objet = un trapping custom OU réel »). kind `misc`, sans stats. */
export function customTrapping(name: string, idNeuf: FabriqueDId): ItemInstance {
  return instanceDuGabarit(gabaritCustom(name), idNeuf('it'));
}

/** Le gabarit d'un objet custom (`customTrapping`). */
const gabaritCustom = (name: string): GabaritDObjet => ({ label: name, kind: 'misc', qualities: [], enc: 0, equipped: false });

/** Résout l'ItemInstance d'un don : objet du catalogue (`trappingId`) ou objet personnalisé
 *  (`custom`, nom libre hors-base). SOURCE UNIQUE (applyEffects + ramassage de prop). `source` (optionnel) =
 *  entité déclenchante (sort/talent/…) — stampée sur l'instance pour l'ancrage de règle (`ItemInstance.source`). */
export function itemFromGive(
  give: DonDObjet,
  idNeuf: FabriqueDId,
  source: EffectSource | undefined = undefined,
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance {
  return instanceDuGabarit(gabaritDuDon(give, source, resolveTrapping, contexte, cat), idNeuf('it'));
}

/** Paramètres de construction d'une instance d'objet. */
type DonDObjet = { trappingId?: string; spec?: string; sortsEcrits?: string[]; custom?: string; langue?: string; qty?: number; teinte?: { id: string }; apparence?: { id: string }; qualities?: string[]; price?: Money };

/** Le gabarit de l'objet d'un Effet `giveTrapping` : la couture de `itemFromGive`, sans uid. */
function gabaritDuDon(
  give: DonDObjet,
  source: EffectSource | undefined,
  resolveTrapping: TrappingResolver | undefined,
  contexte: ContexteDeNaissanceDObjet | undefined,
  cat: Catalogue,
): GabaritDObjet {
  const it = (give.trappingId ? gabaritSpecialise({ id: give.trappingId, spec: give.spec }, resolveTrapping, cat) : null) ?? gabaritCustom(give.custom ?? give.trappingId ?? 'Objet');
  if (source) it.source = source;
  if (give.langue) it.langue = give.langue;
  if (give.teinte) it.teinte = give.teinte.id;
  if (give.sortsEcrits) it.sortsEcrits = [...give.sortsEcrits];
  if (give.price) it.valeurDeMarche = give.price;
  if (give.qty !== undefined) it.qty = give.qty;
  it.qualities = withGiveQualities(it.qualities, give, cat);
  return deciderALaNaissance(it, contexte, resolveTrapping, give.apparence, cat);
}

/** Fusionne les qualités MAGIQUES ajoutées d'un `giveTrapping` (`give.qualities` = ids de scène) aux
 *  qualités de base d'un objet — SOURCE UNIQUE du merge (apply giveTrapping + affichage du butin). */
export function withGiveQualities(base: QualityInstance[], give: { qualities?: string[] }, cat: Catalogue): QualityInstance[] {
  return (give.qualities ?? []).reduce((lues, id) => avecLaQualite(lues, { id }, cat), base);
}

/** Qualités RÉSOLUES d'un `giveTrapping` = qualités de la def du catalogue (`itemFromGive`) + qualités
 *  magiques ajoutées. Même liste que l'objet effectivement reçu (apply) → sert l'AFFICHAGE des chips de
 *  butin, qu'elles vivent dans la def (objet catalogué) ou sur l'Effet (magique). */
export function giveTrappingQualities(
  give: { objet?: { id: string; spec?: string }; custom?: string; qualities?: string[] },
  resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): QualityInstance[] {
  const gabarit = gabaritDuDon({ ...give, trappingId: give.objet?.id, spec: give.objet?.spec }, undefined, resolveTrapping ?? trappingDuCatalogue(cat), undefined, cat);
  return resolveQualities(objetAuProfilEffectif(gabarit, cat), cat).map((r) => r.instance);
}

/** Libellé d'affichage d'un Effet `giveTrapping` (catalogue → label et sa spécialisation, sinon nom custom), et les unités de son lot. */
export function giveTrappingLabel(
  give: { objet?: { id: string; spec?: string }; custom?: string; qty?: number },
  resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): string {
  const id = give.objet?.id;
  const base = id ? (resolveTrapping ?? trappingDuCatalogue(cat))(id)?.label ?? id : give.custom ?? 'Objet';
  const nom = id && give.objet?.spec ? refLabel('trappings', { id, spec: give.objet.spec }, base, cat) : base;
  return give.qty !== undefined && give.qty > 1 ? t('eff.lotDonne', { objet: nom, unites: give.qty }) : nom;
}

/** Libellé D'AFFICHAGE d'une instance d'objet, DÉRIVÉ de son id STABLE (`trappingId` → libellé FR du
 *  catalogue via `refLabel`) — id = logique, label = affichage. Le repli est le libellé de l’instance
 *  pour les objets du narratif et les objets personnalisés. SOURCE UNIQUE de l'affichage
 *  du nom d'un objet catalogué (fiche/sac/pickers) : un objet CATALOGUÉ ne rend jamais son id brut, même si
 *  son champ `label` a dérivé (save ancienne, donnée fautive). Une pièce récoltée dit son état. */
export function itemLabel(it: Pick<ItemInstance, 'trappingId' | 'label' | 'spec' | 'subType' | 'ebauche' | 'recolte' | 'dosesPrises'>, cat: Catalogue = catalogueDuProcessus()): string {
  if (!it.trappingId) return it.label;
  const categorie = groupeDeSiege(it.subType, cat) ? 'siegeEngines' : 'trappings';
  const nom = refLabel(categorie, { id: it.trappingId, spec: it.spec }, it.label, cat);
  if (it.recolte) return t('objet.recolte', { objet: nom, etat: libelleDeValeur(etatDeRecolteSchema, it.recolte.etat) });
  const doses = it.dosesPrises && entreeDe('trappings', it.trappingId, cat)?.doses;
  if (doses) return t('objet.entame', { objet: nom, reste: doses - (it.dosesPrises ?? 0), doses });
  return it.ebauche ? t('objet.ebauche', { objet: nom }) : nom;
}

/** LDB 61 l.5 · LDB 10 l.271 · ADE II 02 l.751 · CRB 021 l.644, l.660 */
export function maxEncumbrance(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const factor = traitEncumbranceFactor(c, cat);
  const profil = lectureDuProfil((k) => caracDeProfil(c, k, cat));
  return (profil.bonusDe('force') + profil.bonusDe('endurance')) * factor + talentFormule(c, 'encumbranceBonus', cat, profil);
}

/** La table d'essayage de l'armure `it` (`weaponGroups.essayage`), hors barde ; sans la règle `armure-recuperee`, aucune.
 *  ADE3 22 l.11-19 */
export function tableDEssayage(it: GabaritDObjet, cat: Catalogue): string | undefined {
  if (it.kind !== 'armor' || itemCapability(it, 'armureDeMonture') || !regleActive('armure-recuperee', cat)) return undefined;
  return entreeDe('weaponGroups', it.subType, cat)?.essayage?.id;
}

/** Comment l'armure `it` va au héros `porteur`, `undefined` tant qu'il doit l'essayer : une armure faite pour lui, ou dont
 *  la Taille de naissance joue sa propre pénalité (`possessionASaTaille`), lui va ; faite pour quelqu'un d'une autre
 *  Taille, elle ne lui va pas. ADE3 22 l.11-33 ; ADE II 02 l.753 */
export function essaiPour(it: GabaritDObjet, porteur: Pick<Combatant, 'id' | 'size'>, cat: Catalogue): EssaiDArmure | undefined {
  const { mesures } = it;
  if (!mesures || mesures.pour?.id === porteur.id || !tableDEssayage(it, cat) || !possessionASaTaille(it.sizeFor, porteur.size)) return 'bien';
  if (mesures.pour && mesures.pour.taille !== effectiveSize(porteur.size)) return 'non';
  return mesures.essais[porteur.id];
}

/** L'objet `it` quand il quitte `pour`, à défaut un porteur inconnu : son armure reste faite pour le premier qu'elle a quitté
 *  (`ItemInstance.mesures`), l'ouvrage de son ajustement perdu. Sans ouvrage, même référence hors de la règle (`tableDEssayage`).
 *  ADE3 22 l.11, l.27 */
export function quitterSonPorteur(it: ItemInstance, pour: Pick<Combatant, 'id' | 'size'> | undefined, cat: Catalogue): ItemInstance {
  if (it.mesures?.ouvrage !== undefined) {
    const { ouvrage: _, ...mesures } = it.mesures;
    return { ...it, mesures };
  }
  if (it.mesures || !tableDEssayage(it, cat)) return it;
  return { ...it, mesures: { ...(pour ? { pour: { id: pour.id, taille: effectiveSize(pour.size) } } : {}), essais: {} } };
}

/** Qui porte des objets : son id, sa Taille et ses Traits. */
type PorteurDeCharge = Pick<Combatant, 'id' | 'size'> & { traits?: TraitsDesignes };

/** L'Encombrement des objets `items` de `porteur`, ou sans personne qui les porte (gabarits, possession sans corps).
 *  LDB 60 l.18, l.62 · LDB 61 l.21, l.29 · LDB 64 l.5 · ADE II 02 l.751 · CRB 084 l.39 · HEPG 09 l.74 · #616 */
export function itemsEncumbrance(items: readonly GabaritDObjet[], cat: Catalogue = catalogueDuProcessus(), porteur: PorteurDeCharge | undefined = undefined): number {
  return items.reduce((s, i) => s + encombrementPorte(i, porteur, cat), 0);
}

/** Ce que l'objet `i` compte dans l'Encombrement de son porteur, ses pièces comprises ; l'armure mal ajustée à `porteur`
 *  (`essaiPour`), en entier même portée ; le double chez qui tout objet pèse double (`encombrementDouble`), sauf magique ou
 *  de son propre départ (`possessionDeDepart`). ADE3 22 l.27 ; VDM 13 l.501 */
export function encombrementPorte(i: GabaritDObjet, porteur: PorteurDeCharge | undefined, cat: Catalogue): number {
  if (i.inside || i.horsDuMonde) return 0; // VDM 08 l.482
  if (!!i.equipped && i.subType === 'protheses') return 0; // LDB 73
  const enc = encDeLObjet(i, cat);
  const worn = !!i.equipped && isWearable(i, cat) && !(porteur && essaiPour(i, porteur, cat) === 'mal');
  const eff = worn ? (qualiteACapacite(i, 'encPorteeUn', cat) ? 1 : enc - 1) : Math.max(enc, qualiteACapacite(i, 'encTransporteMin', cat)?.qualite.caps?.encTransporteMin ?? 0);
  const moneyEnc = i.money ? Math.floor((i.money.gold + i.money.silver + i.money.brass) / 200) : 0;
  const double = traitCapability(porteur?.traits, 'encombrementDouble', cat) && i.possessionDeDepart !== porteur?.id && !estMagique(i, cat);
  return (Math.max(0, eff) + moneyEnc) * (double ? 2 : 1);
}

/** Encombrement transporté par le héros `c` (`encombrementPorte`). #616 */
export function totalEncumbrance(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return itemsEncumbrance(c.items ?? [], cat, c);
}

/** Armure vide : PA uniforme `ap` sur toutes les localisations (0 par défaut). */
export function emptyArmour(ap = 0): ArmourPoints {
  return { tete: ap, brasG: ap, brasD: ap, corps: ap, jambeG: ap, jambeD: ap };
}

/** Contexte de MANIEMENT d'une arme : son porteur est-il monté (LDB 62 l.143), et le maniement alternatif
 *  retenu (`maniementRetenu`), qui peut la tenir à une main (AA 08 l.343) — lus par `weaponHands`. */
export interface ContexteDeManiement { mounted?: boolean; maniement?: ManiementRetenu }

/** Mains qu'occupe une arme : une à un porteur monté pour une arme à deux mains d'un Groupe `uneMainMonte`, celles du
 *  maniement retenu, sinon sa latéralité typée (`hands`, née de `TrappingData.hands` sur l'instance), sinon son Groupe
 *  (`groupeDeLArme`) « Deux-mains » pour une arme sans `hands` (statbloc, arme synthétique). LDB 62 ; LDB 62 l.143 ;
 *  CRB 086 l.23 ; AA 08 l.343 */
export function weaponHands(
  it: Pick<Weapon, 'hands' | 'subType' | 'weaponGroup'>, ctx: ContexteDeManiement | undefined, cat: Catalogue,
): 1 | 2 {
  const groupe = groupeDeLArme(it, cat);
  if (ctx?.mounted && it.hands === 2 && !!groupe && porteLeMarqueur('weaponGroup', 'uneMainMonte', groupe, cat)) return 1;
  if (ctx?.maniement?.mains) return ctx.maniement.mains; // AA 08 l.343
  if (it.hands === 1 || it.hands === 2) return it.hands;
  return groupe === 'deux-mains' ? 2 : 1;
}

/** Arme portée par `c` : ses mains (`hands`), ses Groupes (`manieAussi`, `weaponGroup`, `subType`), ses Atouts et
 *  Défauts (`qualities`). */
type ArmePortee = Pick<ItemInstance, 'trappingId' | 'hands' | 'subType' | 'manieAussi' | 'weaponGroup' | 'qualities'>;

/** Contexte de maniement de l'arme `it` tenue par `c` : son fait monté (`c.mountId`) et le maniement
 *  retenu ; `uneSeuleMain` : une seule main peut la tenir (l'autre occupée ou perdue). */
function contexteDuPorteur(c: Combatant, it: ArmePortee, uneSeuleMain: boolean, cat: Catalogue): ContexteDeManiement {
  const duCoeur = entreeDuCoeurDe('trappings', it.trappingId, cat);
  const arme = { ...it, manieAussi: maniementDuProfil(it, duCoeur, entreeDe('trappings', duCoeur?.id, cat)) };
  return { mounted: !!c.mountId, maniement: maniementRetenu(c, arme, uneSeuleMain ? 1 : undefined, cat) };
}

/** Mains qu'occupe l'arme `it` tenue par `c` (`contexteDuPorteur`). LDB 62 l.143 ; AA 08 l.343 */
export function mainsDuPorteur(c: Combatant, it: ArmePortee, uneSeuleMain = false, cat: Catalogue = catalogueDuProcessus()): 1 | 2 {
  return weaponHands(it, contexteDuPorteur(c, it, uneSeuleMain, cat), cat);
}

/** La main principale du set `lo` tient, pour son porteur `c`, une arme qu'aucun maniement ne tient à une
 *  main (plus de main secondaire). */
export function setADeuxMains(c: Combatant, lo: WeaponLoadout, cat: Catalogue = catalogueDuProcessus()): boolean {
  const main = lo.main ? (c.items ?? []).find((i) => i.uid === lo.main) : undefined;
  return !!main && mainsDuPorteur(c, main, true, cat) === 2;
}

/** LDB 14 l.138 */
export function isOffHandEligible(it: ItemInstance, cat: Catalogue = catalogueDuProcessus(), sangle?: ItemInstance): boolean {
  if (it.kind !== 'melee' && it.kind !== 'distance') return false;
  if (weaponHands(it, undefined, cat) !== 1) return false;
  if (sangle) return secondaireAvecSangle(sangle, it, cat);
  if (it.kind === 'melee') return true;
  return qualiteACapacite(it, 'canFireWhileEngaged', cat) !== undefined;
}

/** Les couches d'armure, la table de la fiche dans cet ordre. LDB 63 l.60, l.74 */
export const COUCHES_D_ARMURE = coucheDArmureSchema.options;

/** Le type de l'armure `it` tel qu'il règle son port : sous les règles en vigueur, sous le seul cœur pour une armure
 *  d'une pièce. LDB 63 l.97 ; ADE3 25 l.52-64 */
function typeDePort(it: PieceAPorter, cat: Catalogue) {
  return (entreeDe('trappings', it.trappingId, cat)?.remplace ? entreeDuCoeurDe : entreeDe)('weaponGroups', it.subType, cat);
}

type PieceAPorter = QualityCarrier & Pick<GabaritDObjet, 'trappingId'>;

/** LDB 63 l.60, l.74 ; CRB 087 l.26, l.83 ; ADE3 25 l.56-64 */
export function armourLayer(it: PieceAPorter, cat: Catalogue = catalogueDuProcessus()): CoucheDArmure {
  return typeDePort(it, cat)?.rangDePort ?? (qualiteACapacite(it, 'layerable', cat) ? 'flexible' : 'rigide');
}

/** L'armure `dessus` se porte-t-elle sur `dessous`, d'une couche inférieure ? LDB 63 l.60, l.74 ; ADE3 25 l.26, l.52-64 */
function seSuperpose(dessus: PieceAPorter, dessous: PieceAPorter, cat: Catalogue): boolean {
  const couche = armourLayer(dessous, cat);
  if (COUCHES_D_ARMURE.indexOf(armourLayer(dessus, cat)) <= COUCHES_D_ARMURE.indexOf(couche)) return false;
  const admises = typeDePort(dessus, cat)?.dessousAdmis;
  return !admises || admises.includes(couche) || qualiteACapacite(dessus, 'pardessus', cat) !== undefined;
}

/** Les types d'armure que l'armure `it` représente : ceux qu'elle remplace (armure d'une pièce), sinon le sien. */
function typesDArmure(it: GabaritDObjet, cat: Catalogue): readonly string[] {
  return (it.trappingId && entreeDe('trappings', it.trappingId, cat)?.remplace) || (it.subType ? [it.subType] : []);
}

/** L'armure d'une pièce `a` remplace-t-elle tous les types de l'armure `b` ? LDB 63 l.97 ; CRB 087 l.89 */
function remplaceLArmure(a: GabaritDObjet, b: GabaritDObjet, cat: Catalogue): boolean {
  const remplace: readonly string[] | undefined = a.trappingId ? entreeDe('trappings', a.trappingId, cat)?.remplace : undefined;
  const types = typesDArmure(b, cat);
  return !!remplace && types.length > 0 && types.every((t) => remplace.includes(t));
}

/** Cape/manteau (« Vêtements et Accessoires », sans stats) : PORTABLE dans l'emplacement Cape de la
 *  fiche — purement cosmétique, une seule à la fois. Détecté par la capacité
 *  par-OBJET `weatherProtection` (catalogue, ≠ nom — un objet `misc` qui protège des intempéries =
 *  un vêtement de dos). */
export function isCapeItem(it: GabaritDObjet): boolean {
  return it.kind === 'misc' && itemCapability(it, 'weatherProtection');
}

/** Le port sanglé se choisit sur la fiche. CRB 087 l.38 ; AA 08 l.234 */
export function isWearable(it: GabaritDObjet, cat: Catalogue = catalogueDuProcessus()): boolean {
  return sePorteAReception(it) || peutSeSangler(it, cat);
}

/** L'objet se met en usage sur la fiche : il se porte (`isWearable`), ou il sert à son porteur tant qu'il l'emploie, par ses
 *  passifs ou ses effets déclenchés. ADE II 04 l.494-505 */
export function seMetEnUsage(it: GabaritDObjet, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): boolean {
  return isWearable(it, cat) || (it.kind === 'misc' && (!!it.passive?.length || !!ficheDObjetPorte(it, resolveTrapping)?.effects?.some((e) => !e.memeRange)));
}

/** L'objet `it` de `c` lui sert-il : ce qui se porte ne vaut que porté, le reste vaut possédé. DSLF 125 l.16 ; MDG 14 l.275 */
export function sertAuPorteur(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !isWearable(it, cat) || isHeld(c, it);
}

/** Les objets portés dès la remise. LDB 61 l.21 ; AA 08 l.234 */
export function sePorteAReception(it: GabaritDObjet): boolean {
  if (it.kind === 'armor' || estUnGanteletVerrouille(it)) return true;
  // misc porté sur le corps : Vêtements et Accessoires (LDB 61 l.21) + prothèses (LDB 73) ; le reste se transporte.
  return it.kind === 'misc' && (it.subType === 'vetements-et-accessoires' || it.subType === 'protheses');
}

/** Remplissage actuel d'un contenant (LDB 64) : somme de l'Enc des objets rangés DEDANS (`inside === containerUid`). PUR. */
export function containerFillEnc(c: Pick<Combatant, 'items'>, containerUid: string, cat: Catalogue = catalogueDuProcessus()): number {
  return (c.items ?? [])
    .filter((i) => i.inside === containerUid)
    .reduce((s, i) => s + encDeLObjet(i, cat), 0);
}

/** Peut-on ranger `it` dans le contenant `containerUid` (LDB 64) ? Le contenant existe et a une capacité ;
 *  `it` n'est ni le contenant lui-même ni un contenant (pas d'imbrication) ; le Contenu restant suffit. PUR. */
export function canStow(c: Pick<Combatant, 'items'>, it: ItemInstance, containerUid: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const container = (c.items ?? []).find((i) => i.uid === containerUid);
  const capacity = container?.container?.capacity;
  if (capacity == null || container?.horsDuMonde) return false;
  if (it.uid === containerUid || it.container) return false; // pas d'auto-rangement ni d'imbrication de sacs
  return containerFillEnc(c, containerUid, cat) + encDeLObjet(it, cat) <= capacity;
}

/** Ce que l'auteur fait d'un objet de l'inventaire d'un personnage de scène : porter ou ôter l'objet posé, le retirer,
 *  ajouter un objet du catalogue. #3684 */
export type IntentionDObjet = { porter: string } | { retirer: string } | { ajouter: string };

/** L'inventaire d'auteur `inventaire` après l'intention `objet` : l'objet ajouté, non porté ; retiré ; ou porté s'il ne
 *  l'était pas, en ôtant ceux qui sont en conflit de port avec lui (`equipConflicts`), ôté sinon. #3684 */
export function inventaireApres(
  inventaire: InventaireDAuteur,
  objet: IntentionDObjet,
  resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): InventaireDAuteur {
  if ('ajouter' in objet) return { ...inventaire, [objet.ajouter]: false };
  if ('retirer' in objet) return Object.fromEntries(Object.entries(inventaire).filter(([id]) => id !== objet.retirer));
  const instances = objetsDeLInventaire(inventaire, String, undefined, resolveTrapping ?? trappingDuCatalogue(cat), undefined, cat);
  const porte = instances.find((o) => o.uid === objet.porter);
  if (!porte) return inventaire;
  const otes = new Set(porte.equipped ? [] : equipConflicts({ items: instances }, porte, cat).map((o) => o.uid));
  return Object.fromEntries(Object.entries(inventaire).map(([id, p]) => [id, auPort(p, id === objet.porter ? !estPorte(p) : estPorte(p) && !otes.has(id))]));
}

/** Rangement PAR DÉFAUT d'un objet nouvellement acquis (#204, retour playtest) : uid du contenant avec le
 *  PLUS de place LIBRE (capacité − `containerFillEnc`) parmi ceux où `canStow(c, it, uid)` l'autorise —
 *  `canStow` écarte déjà l'auto-rangement/l'imbrication, donc un objet qui EST lui-même un contenant ne
 *  reçoit jamais de cible. `null` = aucun contenant compatible → `it` reste porté/en vrac. Départage
 *  déterministe : premier contenant rencontré (ordre de `c.items`) à égalité de place libre. PUR. */
export function defaultContainerFor(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): string | null {
  let best: string | null = null;
  let bestFree = -Infinity;
  for (const cand of c.items ?? []) {
    if (!cand.container) continue;
    if (!canStow(c, it, cand.uid, cat)) continue;
    const free = cand.container.capacity - containerFillEnc(c, cand.uid, cat);
    if (free > bestFree) { bestFree = free; best = cand.uid; }
  }
  return best;
}

/** Manque-t-il à l'armure `it`, à l'une de ses Localisations, une armure portée de `items` de la couche qu'elle exige
 *  dessous (`dessousRequis`) ? ADE3 25 l.46 */
export function manqueDeDoublure(items: readonly ItemInstance[], it: ItemInstance, cat: Catalogue): boolean {
  const couche = qualiteACapacite(it, 'dessousRequis', cat)?.qualite.caps?.dessousRequis;
  return !!couche && (it.locs ?? []).some((l) =>
    !items.some((d) => d.equipped && d.kind === 'armor' && !!d.locs?.includes(l) && armourLayer(d, cat) === couche));
}

/** Les armures portées de `apres` qui n'ont plus la couche qu'elles exigent dessous (`manqueDeDoublure`) et l'avaient dans
 *  `avant` : la doublure qui sort du port les emporte. PUR. ADE3 25 l.46 */
export function armuresSansLeurDoublure(avant: readonly ItemInstance[], apres: readonly ItemInstance[], cat: Catalogue): ItemInstance[] {
  return apres.filter((i) => i.equipped && !refusDOter(i, cat) && manqueDeDoublure(apres, i, cat)
    && avant.some((x) => x.uid === i.uid && x.equipped && !manqueDeDoublure(avant, x, cat)));
}

/** Le casque à visière que porte `c`. ADE3 25 l.34 */
export const casqueAVisiere = (c: Pick<Combatant, 'items'>, cat: Catalogue): ItemInstance | undefined =>
  c.items?.find((i) => i.equipped && qualiteACapacite(i, 'visiere', cat) !== undefined);

/** La visière de `it` est-elle ouverte ? ADE3 25 l.34 */
export const visiereEstOuverte = (it: GabaritDObjet, cat: Catalogue): boolean =>
  it.visiereOuverte === true && qualiteACapacite(it, 'visiere', cat) !== undefined;

/** Les avantages de la fiche de `it`, éteints sans sa règle (`gatedByRule`). ADE3 27 l.5-34 */
function avantagesDeLaFiche(it: GabaritDObjet, cat: Catalogue): TrappingData['avantagesDuModele'] {
  const fiche = entreeDe('trappings', it.trappingId, cat);
  return fiche && ouvertParSaRegle(fiche, cat) ? fiche.avantagesDuModele : undefined;
}

/** Les avantages que son modèle donne à `it`, éteints sans la règle de sa fiche et visière ouverte.
 *  ADE3 25 l.34 ; ADE3 27 l.5-34 */
export const avantagesDuModele = (it: GabaritDObjet, cat: Catalogue): TrappingData['avantagesDuModele'] =>
  (visiereEstOuverte(it, cat) ? undefined : avantagesDeLaFiche(it, cat));

/** Le déblocage du mécanisme de `it`, visière ouverte ou non ; absent sans la règle de sa fiche. ADE3 27 l.28 */
export const deblocageDuModele = (it: GabaritDObjet, cat: Catalogue) => avantagesDeLaFiche(it, cat)?.usure?.deblocage;

/** Refus de porter `it` et d'en bouger la visière, son mécanisme bloqué, porté ou non. ADE3 27 l.28 */
export const refusDuMecanisme = (it: ItemInstance, cat: Catalogue): RaisonDuRefus | null =>
  (it.mecanismeBloque && deblocageDuModele(it, cat) ? { motif: 'mecanismeBloque', objet: dataLabel(itemLabel(it, cat)) } : null);

/** Refus de tout geste sur `it` rangé hors du monde, sauf l'en retirer. VDM 08 l.482 ; ISS 11 l.29 */
export const refusHorsDuMonde = (it: ItemInstance, cat: Catalogue): RaisonDuRefus | null =>
  (it.horsDuMonde ? { motif: 'objetHorsDuMonde', objet: dataLabel(itemLabel(it, cat)) } : null);

/** Refus d'ôter `it` : rangé hors du monde (`refusHorsDuMonde`), ou que son mécanisme bloqué retient sur qui le porte
 *  (`refusDuMecanisme`). Lu par toute porte par où un objet quitte le port ou son porteur. ADE3 27 l.28 */
export const refusDOter = (it: ItemInstance, cat: Catalogue): RaisonDuRefus | null =>
  refusHorsDuMonde(it, cat) ?? (it.equipped ? refusDuMecanisme(it, cat) : null);

/** Objets ÉQUIPÉS en conflit de port avec `it` : armure qui ne s'y superpose pas (`seSuperpose`), ou qu'une armure d'une
 *  pièce de l'un remplace chez l'autre, sur ≥1 localisation commune (pas deux justaucorps de cuir l'un sur l'autre), ou autre cape déjà portée. Équiper `it` doit
 *  d'abord les retirer (échange façon jeu vidéo). */
export function equipConflicts(
  c: Pick<Combatant, 'items'> & Partial<Pick<Combatant, 'loadouts'>>,
  it: GabaritDObjet & { uid?: string },
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance[] {
  const others = (c.items ?? []).filter((o) => o.uid !== it.uid && o.equipped);
  if (it.kind === 'armor' && it.locs?.length) {
    return others.filter(
      (o) => o.kind === 'armor' && (!(seSuperpose(it, o, cat) || seSuperpose(o, it, cat)) || remplaceLArmure(it, o, cat) || remplaceLArmure(o, it, cat)) && (o.locs ?? []).some((l) => it.locs!.includes(l)),
    );
  }
  if (isCapeItem(it)) return others.filter(isCapeItem);
  if (peutSeSangler(it, cat)) return others.filter((o) => peutSeSangler(o, cat));
  if (estUnGanteletVerrouille(it)) {
    const { tenus, portes } = ganteletsAuxMains(c, it, cat);
    return portes.slice(0, Math.max(0, tenus + portes.length + 1 - MAINS.length));
  }
  return [];
}

/** La règle chiffrée de la retenue. AA 08 l.236 */
const RETENUE = 'retenue-du-gantelet-verrouille' satisfies RuleId;

/** La retenue d'un gantelet verrouillé, reconnue à sa source : un objet qui empêche le lâcher forcé. AA 08 l.236 */
function estUneRetenue(e: ActiveEffect, cat: Catalogue): boolean {
  const objet = e.source?.kind === 'objet' ? gabaritDObjet(e.source.id, undefined, undefined, cat) : null;
  return !!objet && estUnGanteletVerrouille(objet);
}

/** AA 08 l.236, l.238 */
const ROUNDS_DE_RETENUE = 2;

/** Gantelet verrouillé, lu par sa capacité `preventForcedDrop`. AA 08 l.234 */
export function estUnGanteletVerrouille(it: GabaritDObjet): boolean {
  return itemCapability(it, 'preventForcedDrop');
}

/** Les gantelets verrouillés aux mains de `c`, `sauf` excepté : les portés, et le plus de gantelets que tient l'un de ses
 *  sets (`peutEtreTenu` rend porté et tenu exclusifs). Chacun couvre une main, quel que soit le set pris. AA 08 l.234 */
export function ganteletsAuxMains(
  c: Pick<Combatant, 'items'> & Partial<Pick<Combatant, 'loadouts'>>,
  sauf: { uid?: string } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { tenus: number; portes: ItemInstance[] } {
  const gantelets = (c.items ?? []).filter((g) => g.uid !== sauf?.uid && estUnGanteletVerrouille(g));
  const tenus = (c.loadouts ?? []).map((lo) => MAINS.filter((m) => gantelets.some((g) => g.uid === lo[m] && peutEtreTenu(g, cat))).length);
  return { tenus: Math.max(0, ...tenus), portes: gantelets.filter((g) => g.equipped) };
}

/** Le gantelet verrouillé qui couvre chaque main de `c` : un gantelet tenu couvre sa main, les portés couvrent les mains
 *  restantes, main d'arme d'abord (convention droitier de l'op `disarm`). AA 08 l.234 */
function mainsGantelees(c: Combatant, cat: Catalogue): Map<Main, ItemInstance> {
  const couvertes = new Map<Main, ItemInstance>();
  for (const w of c.weapons) {
    const tenu = (c.items ?? []).find((g) => g.uid === w.uid && estUnGanteletVerrouille(g));
    if (tenu) couvertes.set(w.hand ?? 'main', tenu);
  }
  const { portes } = ganteletsAuxMains(c, undefined, cat);
  let suivant = 0;
  for (const main of MAINS) if (!couvertes.has(main) && suivant < portes.length) couvertes.set(main, portes[suivant++]);
  return couvertes;
}

/** Le gantelet verrouillé de `c` retient-il `tenue` ? Sur retenue, `a` reçoit le fait `effet` de l'op posée (`testMod`, ou `charDRBonus` en DR),
 *  sans durée : `lierLaRetenue` la fixe après coup. Un second évènement pendant la retenue la lève, sa fin dite à `a`, et rend
 *  `false`.
 *  AA 08 l.236 */
export function ganteletRetient(c: Combatant, tenue: Weapon, a: Applique, cat: Catalogue = catalogueDuProcessus()): boolean {
  const couvertes = mainsGantelees(c, cat);
  const gantelet = (tenue.hands === 2 ? MAINS : [tenue.hand ?? 'main']).map((m) => couvertes.get(m)).find((g) => g != null);
  if (!gantelet) return false;
  const main = tenue.hand ?? 'main';
  const source: EffectSource = { kind: 'objet', id: garanti(gantelet.trappingId, gantelet.uid, 'gantelet verrouillé sans trapping') };
  const courante = (c.activeEffects ?? []).find((e) => estUneRetenue(e, cat) && e.testModHand === main);
  if (courante) {
    const portes: Applique = [];
    const echus = removeActiveEffects(c, (e) => e === courante, portes, cat);
    a.push(...echus.map((e) => finDEffet(c, e)), ...portes);
    return false;
  }
  const testModChar = tenue.type === 'distance' ? 'capacite-de-tir' : 'capacite-de-combat';
  const ligne = garanti(ligneDeRegle(RETENUE, 'retenue', undefined, cat), RETENUE, 'rangée en vigueur de la retenue');
  const retenue: ActiveEffect = {
    label: gantelet.label, bonus: 0, duration: { scale: 'rounds', left: ROUNDS_DE_RETENUE },
    ...(estLigneDeDR(ligne) ? { testModDR: ligne.dr } : { testMod: montantDe(ligne) }),
    testModChar, testModHand: main, source,
  };
  applyActiveEffect(c, retenue, a, cat);
  const op: OpAppliquee = estLigneDeDR(ligne)
    ? { op: 'charDRBonus', characteristic: testModChar, bonus: ligne.dr }
    : { op: 'testMod', amount: montantDe(ligne), characteristic: testModChar, weaponHand: main };
  a.push(entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op, valeur: 1 }, { entite: source }));
  return true;
}

/** `c` lâche la vraie arme tenue `w` (`estUneVraieArme`) : l'objet qui en tombe passe à `onLacher` (dépôt au sol), sans
 *  lui l'arme reste à son porteur, mains nues. Rend le fait du lâcher ; ce que dit la chute de l'objet
 *  (`laisserTomber`) va dans `recueil`. LDB 62 l.280 ; LDB 18 l.107 ; ZI 13 l.193 */
export function lacherLaTenue(
  c: Combatant, w: Weapon, idNeuf: FabriqueDId, onLacher: ((c: Combatant, it: ItemInstance) => void) | undefined, recueil: Applique, cat: Catalogue = catalogueDuProcessus(),
): FaitDObjet {
  const fait = faitDObjet(c, objetTenu(w), 'lachee');
  if (!onLacher) lacherLArme(c, w, cat);
  else {
    const tombe = laisserTomber(c, w, idNeuf, recueil, cat);
    if (tombe) onLacher(c, tombe);
  }
  return fait;
}

/** La retenue que `c` vient de recevoir (absente d'`avant`) dure tant que dure sa `cause`, et au moins autant que les
 *  effets en Rounds posés avec elle (`applyOps`, `OpsCtx.causeDeRetenue`). AA 08 l.236 */
export function lierLaRetenue(
  c: Combatant,
  avant: ReadonlySet<ActiveEffect>,
  cause: NonNullable<ActiveEffect['tantQue']>,
  cat: Catalogue,
): void {
  const neufs = (c.activeEffects ?? []).filter((e) => !avant.has(e));
  const retenue = neufs.find((e) => estUneRetenue(e, cat));
  if (retenue?.duration.scale !== 'rounds') return;
  if (!('sequelles' in cause) || cause.sequelles.length) retenue.tantQue = cause;
  retenue.duration = { scale: 'rounds', left: Math.max(retenue.duration.left, ...neufs.map((e) => (e.duration.scale === 'rounds' ? e.duration.left : 0))) };
}

/** Id de catalogue des Mains nues, qui est aussi l'uid de leur arme (`unarmedWeapon`). LDB 62 l.28 */
const MAINS_NUES = 'mains-nues';

function construireMainsNues(resolveTrapping: TrappingResolver | undefined, cat: Catalogue): Weapon {
  const it = gabaritDObjet(MAINS_NUES, resolveTrapping, undefined, cat);
  if (!it?.damage) throw new Error('unarmedWeapon : entrée de catalogue « mains-nues » absente ou sans profil d’arme (src/data/trappings.json).');
  return buildWeapon({
    ...copierIntrinseques(it, true), label: it.label, damage: it.damage, qualities: it.qualities,
    subType: it.subType, weaponGroup: it.weaponGroup, defaultAmmo: it.defaultAmmo, builtinId: MAINS_NUES, uid: MAINS_NUES,
  });
}

const mainsNuesDuCatalogue = memoParIdentite((cat: Catalogue) => construireMainsNues(undefined, cat));

/** LDB 62 l.28 */
export function unarmedWeapon(resolveTrapping: TrappingResolver | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const arme = resolveTrapping ? construireMainsNues(resolveTrapping, cat) : mainsNuesDuCatalogue(cat);
  return { ...arme, hand: 'main' };
}

/** L'arme NATURELLE (`Weapon.natural`) d'un op `grantNaturalWeapon`, pour ses deux sources : passive
 *  (trait, mutation : `recomputeLoadout`) et Sort (`ops.ts`, effet actif). Les attaques naturelles des
 *  Traits de créature ont leur propre construction (`creatureEquip.weaponFromTrait`, `LDB 85 l.35`). */
export function armeNaturelleAccordee(
  op: { label: string; attackKind?: string; subType?: { id: string }; plusBF?: boolean; bare?: boolean; qualities?: string[]; valeur?: number },
  flat: number,
  extra: Pick<WeaponSpec, 'uid' | 'source'>,
): Weapon {
  const arme = buildWeapon({
    label: op.label, attackKind: op.attackKind, subType: op.subType?.id, natural: true,
    damage: { plusBF: op.plusBF !== false, flat, bare: op.bare ? true : undefined },
    qualities: (op.qualities ?? []).map((id) => ({ id })), ...extra,
  });
  if (op.valeur !== undefined) arme.valeurAuMoins = op.valeur;
  return arme;
}

/** La clé d'une INSTANCE de trait : son id, sa provenance (`TraitInstance.src`) et son argument. Deux instances d'un
 *  même trait ne la partagent que si rien ne les distingue. #2907 */
export function cleDInstanceDeTrait(t: Pick<TraitInstance, 'id' | 'src' | 'arg'>): string {
  return [t.id, t.src ? `${t.src.kind}:${t.src.id}` : null, t.arg ?? null].filter((x) => x != null).join('@');
}

/** L'uid qu'une arme dérivée de la source de clé `cle` prend dans la liste d'armes `armes` d'un porteur : `cle`,
 *  départagée par `nextEntityId` sur les uids déjà pris. Le même d'une dérivation à l'autre tant que sa source
 *  demeure. PUR. #2907 */
export function uidDArme(cle: string, armes: readonly Pick<Weapon, 'uid'>[]): string {
  const pris = new Set(armes.flatMap((w) => (w.uid == null ? [] : [w.uid])));
  return pris.has(cle) ? nextEntityId(cle, pris) : cle;
}

/** Une VRAIE arme tenue : ni attaque NATURELLE (`Weapon.natural`), ni Mains nues (`isUnarmed`). */
export function estUneVraieArme(w: Weapon): boolean {
  return !w.natural && !isUnarmed(w);
}

/** La vraie arme que `c` tient de la main `main`, une arme à deux mains comprise. */
export const armeDeLaMain = (c: Pick<Combatant, 'weapons'>, main: Main): Weapon | undefined =>
  (c.weapons ?? []).find((w) => estUneVraieArme(w) && w.derivedFromItem == null && (w.hands === 2 || (w.hand === 'secondaire') === (main === 'secondaire')));

/** Le combattant tient-il une VRAIE arme (`estUneVraieArme`) ? */
export function tientUneArme(weapons: Weapon[]): boolean {
  return weapons.some(estUneVraieArme);
}

/** Mains nues (`LDB 62 l.28`) du combattant qui PERD son arme (`lacherLArme`) ou dont le set n'en tient
 *  aucune (`recomputeLoadout`). `tenue` : le prédicat, évalué par l'appelant sur les armes TENUES. */
export function mainsNuesSiDesarme(c: Combatant, weapons: Weapon[], tenue: boolean = tientUneArme(weapons), cat: Catalogue = catalogueDuProcessus()): void {
  if (!tenue && !weapons.some(isUnarmed)) weapons.push(mainsNuesDe(c, cat));
}

/** Les Mains nues de `c`, sous les altérations qu'il porte (`armesAlterees`). LDB 62 l.28 ; HEPG 29 l.11 */
export const mainsNuesDe = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon => armesAlterees(c, [unarmedWeapon(undefined, cat)], cat)[0];

/** Une de ces ops passives altère-t-elle les armes du porteur (`armesAlterees`) ? */
const altereLesArmes = (ops: readonly OpPassive[] | undefined): boolean => !!ops?.some((o) => o.op === 'augmentWeapon');

/** Le Talent `talentId` altère-t-il les armes de qui le possède ? */
export const talentAltereLesArmes = (talentId: string, cat: Catalogue): boolean => altereLesArmes(entreeDe('talents', talentId, cat)?.passive);

/** Poser ou retirer l'effet `e` change-t-il les armes du porteur, à re-dériver (`recomputeLoadout`) ? */
export const effetChangeLesArmes = (e: Pick<ActiveEffect, 'naturalWeapon' | 'passive' | 'grantedTalent'>, cat: Catalogue): boolean =>
  !!e.naturalWeapon || altereLesArmes(e.passive) || (!!e.grantedTalent && talentAltereLesArmes(e.grantedTalent.talentId, cat));

/** Les armes `armes` de `c` sous les `augmentWeapon` passifs qu'il porte (`passiveMods`) : chacun altère l'arme qu'il
 *  nomme (`arme`) ou de la forme qu'il exige (`requiresWeapon`), toute arme sans l'un ni l'autre. HEPG 29 l.11 */
function armesAlterees(c: Combatant, armes: Weapon[], cat: Catalogue): Weapon[] {
  const ops = passiveMods(c, cat).flatMap(({ op }) => (op.op === 'augmentWeapon' ? [op] : []));
  if (!ops.length) return armes;
  const valeur = (f: Formula): number => evaluer<unknown>(f, caracDuCombattant(c, cat), () => 0, undefined, undefined, undefined, undefined, cat);
  return armes.map((w) => applyEnchants(w, ops
    .filter((o) => (!o.arme || o.arme.id === weaponIdentity(w)) && (!o.requiresWeapon || o.requiresWeapon.some((id) => id === w.shape?.id)))
    .map(({ damage, damageBonus, severiteDesCritiques, ...o }) => ({ ...o, ...(damage != null ? { damage: valeur(damage) } : {}), ...(damageBonus != null ? { damageBonus: valeur(damageBonus) } : {}), ...(severiteDesCritiques != null ? { severiteDesCritiques: valeur(severiteDesCritiques) } : {}) }))));
}

/** RE-DÉRIVE l'arme TENUE depuis son OBJET SOURCE (`objetSourceDeLArme`) après une mutation de cet objet —
 *  chemin UNIQUE : objet détruit → `lacherLArme` ; objet de l'inventaire → `recomputeLoadout` ; pièce du
 *  poste servi → `mannedPosteWeapon` remplace la SEULE arme de la pièce, jamais un recalcul qui écraserait
 *  les armes d'un statbloc. Arme sans objet : rien à re-dériver. */
export function rederiverLArmeTenue(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): void {
  const it = objetSourceDeLArme(c, weapon);
  if (!it) return;
  if (it.destroyed) { lacherLArme(c, weapon, cat); return; }
  if ((c.items ?? []).includes(it)) { recomputeLoadout(c, cat); return; }
  const w = c.mannedPoste ? mannedPosteWeapon(c, c.mannedPoste, cat) : undefined;
  if (!w) { lacherLArme(c, weapon, cat); return; }
  c.weapons = c.weapons.map((x) => (x.uid === w.uid ? w : x));
}

/** L'objet `it` de `c`, et chaque objet qu'il contient. */
export const objetEtContenu = (c: Combatant, it: ItemInstance): ItemInstance[] => [it, ...(c.items ?? []).filter((i) => i.inside === it.uid)];

/** `it` quitte les mains et le corps de `c`, qui le garde. */
export function quitterLePort(c: Combatant, it: ItemInstance): void {
  it.equipped = false;
  for (const lo of c.loadouts ?? []) {
    if (lo.main === it.uid) lo.main = undefined;
    if (lo.secondaire === it.uid) lo.secondaire = undefined;
  }
}

/** L'arme tenue `weapon` de `c` est détruite, avec l'objet dont elle se projette. LDB 62 l.135 ; DPG 34 l.85 */
export function detruireLArmeTenue(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): void {
  const it = objetSourceDeLArme(c, weapon);
  if (it) it.destroyed = true;
  lacherLArme(c, weapon, cat);
}

/** La coque `coque` perd le poste `poste` : ses servants, parmi `equipage`, ne servent plus rien ; un engin sans autre poste
 *  sort du combat. MDG 13 l.765 ; DPG 34 l.431 */
export function retirerLePoste(coque: Combatant, poste: ShipPoste, equipage: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): void {
  coque.postes = coque.postes?.filter((p) => p !== poste);
  for (const servant of equipage.filter((c) => c.mannedPoste?.item.uid === poste.item.uid)) {
    servant.mannedPoste = undefined;
    const piece = (servant.weapons ?? []).find((w) => w.uid === poste.item.uid);
    if (piece) lacherLArme(servant, piece, cat);
  }
  if (coque.inert && !coque.postes?.length) coque.dead = true;
}

/** LDB 60 l.50 ; LDB 14 l.34 ; LDB 62 l.280 ; AA 10 l.274-276 */
export function lacherLArme(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): void {
  if (weapon.natural) return;
  const it = objetSourceDeLArme(c, weapon);
  if (it && (c.items ?? []).includes(it)) {
    for (const lo of c.loadouts ?? []) {
      if (lo.main === it.uid) lo.main = undefined;
      if (lo.secondaire === it.uid) lo.secondaire = undefined;
    }
    recomputeLoadout(c, cat);
    return;
  }
  const trait = !it ? traitSourceDeLArme(c, weapon) : undefined;
  if (trait) modifierEtatDArmeDuTrait(c, trait).lachee = true;
  c.weapons = c.weapons.filter((w) => w !== weapon && (weapon.uid == null || w.uid !== weapon.uid));
  mainsNuesSiDesarme(c, c.weapons, undefined, cat);
}

/**
 * Rend l'objet abandonné, marqué de qui le lâche (`ItemInstance.lachePar`) et de qui il vient (`ItemInstance.provenance`), avec son état de charge et son usure, à déposer au sol par l'appelant ; ce que le retrait de
 * l'effet qui accordait l'arme dit va dans `recueil`.
 * LDB 60 l.50 ; LDB 62 l.280 ; CRB 036 l.80 ; LDB 14 l.142 ; LDB 85 l.31 ; #4330
 */
export function laisserTomber(c: Combatant, weapon: Weapon, idNeuf: FabriqueDId, recueil: Applique, cat: Catalogue = catalogueDuProcessus()): ItemInstance | undefined {
  if (weapon.natural) return undefined;
  const it = objetSourceDeLArme(c, weapon);
  if (it && (c.items ?? []).includes(it)) {
    lacherLArme(c, weapon, cat);
    c.items = c.items!.filter((i) => i !== it);
    recomputeLoadout(c, cat);
    return { provenance: c.id, ...it, lachePar: c.id };
  }
  const trait = !it ? traitSourceDeLArme(c, weapon) : undefined;
  const catalogue = trait && !trait.etatDArme?.lachee && weapon.trappingId
    ? itemFromTrappingById(weapon.trappingId, idNeuf, undefined, contexteDeNaissanceDObjet(c, cat), cat)
    : undefined;
  if (!trait || !catalogue) {
    lacherLArme(c, weapon, cat);
    return undefined;
  }
  const apparence = apparencesObjetsDe(c.appearanceOverride, c.creatureId, cat)[weapon.trappingId!]?.id;
  if (apparence !== undefined) choisirApparenceDObjet(catalogue, apparence, trappingDuCatalogue(cat), cat);
  Object.assign(catalogue, trait.etatDArme);
  const efface = removeActiveEffects(c, (effet) => !!effet.grantedTrait && sameInstance(effet.grantedTrait, trait), recueil, cat);
  if (!efface.length) removeGrantedTrait(c, trait, cat);
  return { ...catalogue, provenance: c.id, lachePar: c.id };
}

/** Libellé AUTO d'un set d'armes, DÉRIVÉ de son CONTENU (façon Dragon Age / Pillars) : nom de l'arme
 *  `main` (+ « + » nom de l'`secondaire` quand il y en a une), ou « Mains nues » si le set est vide. Les noms sont
 *  lus dans l'inventaire du combattant (`c.items`). Remplace l'affichage du champ `name` (« Set I/II »). PUR. */
export function loadoutLabel(lo: WeaponLoadout, c: Combatant, cat: Catalogue = catalogueDuProcessus()): string {
  const items = c.items ?? [];
  const nameOf = (uid?: string) => {
    const it = uid ? items.find((i) => i.uid === uid) : undefined;
    return it ? itemLabel(it, cat) : undefined;
  };
  const main = nameOf(lo.main);
  const off = nameOf(lo.secondaire);
  if (main && off) return `${main} + ${off}`;
  return main ?? off ?? 'Mains nues';
}

/** Loadout actif d'un combattant, ou null si le combattant n'a aucun set (cas traité par ensureDefaultLoadout dans recomputeLoadout). */
export function activeLoadout(c: Combatant): WeaponLoadout | null {
  if (!c.loadouts?.length) return null;
  return c.loadouts.find((l) => l.id === c.activeLoadoutId) ?? c.loadouts[0];
}

/** Résolution ALTERNATIVE d'attaque DÉRIVÉE (ADE II 8 l.233 : « Toutes les machines de guerre...
 *  utilisent... Projectiles [Machine de guerre], à l'exception du bélier, qui utilise Force ») — la SEULE
 *  arme de MÊLÉE du Groupe `machine-de-guerre` est le bélier : aucun id en dur, dérivé du Groupe + du type
 *  (comme le décompte d'équipage dérive du Groupe). Lu par `combatValue` (`Weapon.resolveChar`). */
function warMachineResolveChar(it: Pick<ItemInstance, 'kind' | 'weaponGroup'>): 'force' | undefined {
  return it.weaponGroup === 'machine-de-guerre' && it.kind === 'melee' ? 'force' : undefined;
}

/** Machine de guerre nécessitant une ÉQUIPE (ADE II 8 l.233, Qualité `equipe` ; Groupe d'engins de siège) :
 *  n'occupe aucun slot de set (`objetDeSlot`) ; elle se sert en poste (`mannedPosteWeapon`/`serveAtPoste`). */
function requiresCrewedPoste(it: Pick<ItemInstance, 'subType' | 'qualities'>, cat: Catalogue): boolean {
  return groupeDeSiege(it.subType, cat) || hasQuality(it, 'equipe', cat);
}

type ChampsDuProfilDObjet = Pick<GabaritDObjet, 'trappingId' | 'qualities' | 'damage' | 'reach' | 'manieAussi'>;

function maniementDuProfil(
  it: Pick<ChampsDuProfilDObjet, 'manieAussi'>,
  duCoeur: TrappingData | undefined,
  effectif: TrappingData | undefined,
): GabaritDObjet['manieAussi'] {
  return duCoeur?.variants?.some((v) => v.manieAussi !== undefined) ? effectif?.manieAussi : it.manieAussi;
}

function qualitesHorsGabarit(qualites: QualityInstance[], imprimees: TrappingData['qualities']): QualityInstance[] {
  const reste = [...qualites];
  for (const ref of imprimees) {
    const q = qualityInstance(ref);
    const i = reste.findIndex((e) => e.id === q.id && e.arg === q.arg && e.value === q.value && e.majoration === q.majoration);
    if (i >= 0) reste.splice(i, 1);
  }
  return reste;
}

/** Profil à la lecture d'une instance dont le gabarit du cœur est porté en état ; une armure porte en état celui des règles
 *  en vigueur (`armuresSousLesRegles`). AA 02 l.17, l.21 ; AA 08 l.65 */
export function objetAuProfilEffectif<T extends ChampsDuProfilDObjet>(it: T, cat: Catalogue = catalogueDuProcessus()): T {
  const duCoeur = entreeDuCoeurDe('trappings', it.trappingId, cat);
  if (!duCoeur?.variants?.length || duCoeur.categorie === 'armor') return it;
  const effectif = entreeDe('trappings', duCoeur.id, cat) ?? duCoeur;
  const manieAussi = maniementDuProfil(it, duCoeur, effectif);
  if (effectif === duCoeur && manieAussi === it.manieAussi) return it;
  return {
    ...it,
    damage: effectif.damage === duCoeur.damage ? it.damage : structuredClone(effectif.damage) ?? undefined,
    reach: effectif.reach === duCoeur.reach ? it.reach : effectif.reach,
    qualities: effectif.qualities === duCoeur.qualities ? it.qualities : [
      ...effectif.qualities.map(qualityInstance),
      ...qualitesHorsGabarit(it.qualities, duCoeur.qualities),
    ],
    manieAussi,
  };
}

export type ProfilDArmePorte = Pick<Weapon, 'damage' | 'range' | 'traitsConferes'> & {
  ajustements?: TraitInstance['profilDArme'];
};

/** Les Dégâts du `profil` de fiche que porte `arme`, projetée d'`objet` : d'un total imprimé (`bfInclus`), ce que les Qualités
 *  de la fiche ajoutent à plat à tout coup (`weaponDamageMod.flat`) se retire, elles le rendent au coup. Ni une Qualité posée
 *  pour un temps, ni une rune gravée en jeu ne sont de la fiche. LDB 85 l.35 ; LSS 23 l.23-29 ; DPG 34 l.15 */
function degatsDuProfil({ damage, ajustements }: ProfilDArmePorte, arme: Weapon, objet: QualityCarrier | undefined, cat: Catalogue): Weapon['damage'] {
  if (!('bfInclus' in damage) || !damage.bfInclus) return damage;
  const deLaFiche = <T extends QualityCarrier>(w: T): T => ({ ...w, qualities: w.qualities.filter((q) => q.jusquA === undefined && !q.rune) });
  const imprimees = ajustements?.qualites ?? [];
  const portee = deLaFiche({ ...arme, qualities: [...arme.qualities.filter((q) => !imprimees.some((i) => i.id === q.id)), ...imprimees.map((q) => qualityInstance(q))] });
  const aPlat = qualitesDeLArmeEtDeSonObjet(portee, objet && deLaFiche(objet), cat)
    .reduce((n, r) => r.passive.reduce((m, op) => m + (op.op === 'weaponDamageMod' && !op.envers && !op.enversTraits ? op.flat ?? 0 : 0), n), 0);
  return aPlat ? { ...damage, flat: damage.flat - aPlat } : damage;
}

/** LDB 85 l.9, l.31 ; ADE II 02 l.753 ; ZI 13 l.224, l.240, l.242 ; Guide de Frenchy, chap. 26, ligne 882 */
export function appliquerProfilDuTrait(arme: Weapon, profil: ProfilDArmePorte | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), objet: QualityCarrier | undefined = undefined): Weapon {
  if (!profil) return arme;
  const damage = degatsDuProfil(profil, arme, objet, cat);
  const { range, traitsConferes, ajustements } = profil;
  const w: Weapon = {
    ...arme,
    damage,
    ...(range != null ? { range } : {}),
    ...(traitsConferes?.length ? { traitsConferes } : {}),
  };
  if (!ajustements) return w;
  const { allonge, ajusteeAuPorteur, groupesDeManiement, qualites, removeQualities, sansSpecialisation, valeur } = ajustements;
  if (allonge !== undefined) w.reach = allonge;
  if (ajusteeAuPorteur) w.sizeless = true;
  if (groupesDeManiement) {
    const maniements = tableTotale(groupesDeManiement, () => ({}));
    w.manieAussi = { ...maniements, ...w.manieAussi };
  }
  if (sansSpecialisation) w.sansSpecialisation = true;
  if (valeur !== undefined) w.valeurDeTest = valeur;
  if (qualites === undefined && removeQualities === undefined) return w;
  const ajoutees = new Map<string, QualityInstance>(qualites?.map((q) => [q.id, qualityInstance(q)]));
  const retirees = new Set<string>(removeQualities);
  w.qualities = [
    ...w.qualities.filter((q) => !ajoutees.has(q.id) && !retirees.has(q.id)),
    ...[...ajoutees.values()].filter((q) => !retirees.has(q.id)),
  ];
  if (retirees.size) w.removedQualities = [...new Set([...(w.removedQualities ?? []), ...retirees])];
  w.reload = qualityIndice(w, 'recharge', cat) ?? 0;
  return w;
}

/**
 * PROJECTION UNIQUE `ItemInstance` → `Weapon` : la SEULE dérivation d'une arme jouable depuis une
 * Possession, quel qu'en soit le canal — loadout de héros (`recomputeLoadout`), poste d'artillerie servi
 * (`mannedPosteWeapon`), armement d'entité de scène (`creatureEquip`). Le constructeur partagé avec
 * `buildWeapon` couvre le profil complet (identité, Portée `{bf}`, effets à la touche, portée minimale, Taille
 * prévue) puis replie les altérations PORTÉES PAR L'OBJET (`applyEnchants`) → l'arme rendue est déjà
 * Magique/+Dégâts/onHit, visible partout ET appliquée à la résolution.
 * `hand` = main qui la tient (absent hors loadout) ; `ctx.mounted` alimente `weaponHands` (LDB 62 l.142-143).
 * Les VETOS de port restent chez l'appelant : arme détruite et machine à Équipe (`objetDeSlot`),
 * amputation (`recomputeLoadout`, `mannedPosteWeapon`).
 */
export function weaponFromItem(
  objet: ItemInstance,
  hand: Main | undefined = undefined,
  ctx: ContexteDeManiement | undefined = undefined,
  profil: ProfilDArmePorte | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Weapon {
  return projeterLArmeDeLObjet(objet, objet.uid, hand, ctx, profil, cat);
}

/** Profil de lecture d'un gabarit du catalogue, sans identité d'instance. */
export function profilDArmeDuGabarit(objet: GabaritDObjet, cat: Catalogue = catalogueDuProcessus()): Weapon {
  return projeterLArmeDeLObjet(objet, undefined, undefined, undefined, undefined, cat);
}

function projeterLArmeDeLObjet(
  objet: GabaritDObjet, uid: string | undefined, hand: Main | undefined,
  ctx: ContexteDeManiement | undefined, profil: ProfilDArmePorte | undefined, cat: Catalogue,
): Weapon {
  const it = sansMagieEndormie(objetAuProfilEffectif(objet, cat), cat);
  const arme = construireLeProfilDArme({
    ...copierIntrinseques(it, true),
    label: itemLabel(it, cat), trappingId: it.trappingId, type: it.kind as 'melee' | 'distance',
    // Possession de catalogue SANS profil de Dégâts (munitions de trait) : Dégâts « – ».
    // Convention UNIQUE du profil d'arme — elle vit ICI, aucun appelant ne la redéclare.
    damage: it.damage ?? { aucun: true },
    qualities: it.qualities, subType: it.subType, weaponGroup: it.weaponGroup, defaultAmmo: it.defaultAmmo,
    reload: qualityIndice(it, 'recharge', cat) ?? 0, damageTaken: it.damageTaken,
    ...(it.teinte ? { teinte: it.teinte } : {}), apparence: it.apparence, hands: weaponHands(it, ctx, cat), hand, uid,
    mountSide: it.mountSide, resolveChar: warMachineResolveChar(it),
  });
  return applyEnchants(appliquerProfilDuTrait(arme, profil, cat, objet), it.enchants ?? []);
}

/** Objet qu'un slot `main`/`secondaire` d'un set désigne par `uid`, s'il peut y être : présent dans l'inventaire,
 *  non DÉTRUIT (LDB 14/62), hors contenant (`inside`), arme de mêlée ou à distance, sans Équipe
 *  (`requiresCrewedPoste`, ADE II 8 l.233). Lu par l'amorce des sets (`ensureDefaultLoadout`), leur auto-élagage,
 *  les mains du set actif (`recomputeLoadout`) et les armes RANGÉES d'un combattant (`armesRangees`). */
export function objetDeSlot(c: Combatant, uid: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): ItemInstance | undefined {
  return uid == null ? undefined : (c.items ?? []).find((i) => i.uid === uid && peutEtreTenu(i, cat) && !protectionInterdite(c, i, cat));
}

/** La Carrière qui interdit à `c` de porter ou de tenir `it`, armure ou bouclier (`carriereSansProtection`). DPG 20 l.231-237 */
export const protectionInterdite = (c: Combatant, it: ItemInstance, cat: Catalogue): string | undefined =>
  (estUneArmureDuPorteur(it) || isShieldItem(it) ? carriereSansProtection(c, cat) : undefined);

/** Les armes RANGÉES de `c` : les objets de ses sets (`objetDeSlot`) qu'il ne tient pas (`isWeaponActive`). Un objet
 *  porté au fourreau n'est pas manié : aucun veto de maniement. */
export function armesRangees(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon[] {
  const maniement: ContexteDeManiement = { mounted: !!c.mountId };
  const uids = new Set((c.loadouts ?? []).flatMap((lo) => [lo.main, lo.secondaire]));
  return [...uids].filter((uid) => !isWeaponActive(c, uid)).flatMap((uid) => {
    const it = objetDeSlot(c, uid, cat);
    return it ? [weaponFromItem(it, undefined, maniement, undefined, cat)] : [];
  });
}

/** L'objet peut-il occuper un slot de set (`objetDeSlot`) : non détruit, hors contenant, dans le monde, non porté sur le corps, arme de
 *  mêlée ou à distance, sans Équipe. LDB 14 ; LDB 62 ; ADE II 8 l.233 ; AA 08 l.234 */
export const peutEtreTenu = (i: GabaritDObjet, cat: Catalogue = catalogueDuProcessus()): boolean =>
  !i.destroyed && !i.inside && !i.horsDuMonde && !(i.equipped && isWearable(i, cat)) && (i.kind === 'melee' || i.kind === 'distance') && !requiresCrewedPoste(i, cat);

/** Ajoute à `weapons` les armes de `c` qu'aucun de ses objets ne porte : `profil`, celles de ses Traits
 *  (`armesDuProfil`), puis les armes naturelles de ses mutations et de ses effets actifs, et la pièce du poste qu'il sert
 *  en chef. */
function ajouterLesArmesSansObjet(c: Combatant, weapons: Weapon[], profil: readonly Weapon[], cat: Catalogue): void {
  weapons.push(...profil);
  for (const mutation of c.mutations ?? []) for (const op of mutation.passive ?? []) {
    if (op.op !== 'grantNaturalWeapon') continue;
    const flat = typeof op.damage === 'number' ? op.damage : 0;
    weapons.push({
      hand: 'main',
      ...armeNaturelleAccordee(op, flat, {
        uid: uidDArme(`nat-${mutation.id}`, weapons),
        source: { kind: 'mutation', id: mutation.id },
      }),
    });
  }
  // LDB 43 l.164 ; LDB 48 l.29
  for (const e of c.activeEffects ?? []) {
    if (e.naturalWeapon) weapons.push({ ...e.naturalWeapon, hand: 'main' });
  }
  // MDG 12-13
  if (c.mannedPoste && c.mannedPoste.crewIds?.[0] === c.id) {
    const w = mannedPosteWeapon(c, c.mannedPoste, cat);
    if (w) weapons.push(w);
  }
}

/** `changer` attache ou détache des mutations de `c`, qui se rapproche ensuite de ce qu'elles dérivent : son loadout
 *  s'il porte des objets (`recomputeLoadout`), sinon ses armes sans objet (`ajouterLesArmesSansObjet`, les mains nues
 *  s'il n'en a aucune) et son armure plate à l'écart de PA de mutation (`mutationArmourBonus`) ; puis ses Blessures :
 *  en jeu, une baisse est une perte, dite dans `a` (`reconcilierLesBlessures`) ; `a` nul, la fiche se dérive hors du jeu, et ses
 *  Blessures se recalent sans perte (`blessuresReconciliees`). Rend ce que rend `changer`. LDB 85 l.245 */
export function rapprocherDesMutations<T>(c: Combatant, changer: () => T, a: Applique | null, cat: Catalogue = catalogueDuProcessus()): T {
  const paAvant = LOCALISATIONS_DE_COUP.map((loc) => mutationArmourBonus(c, loc));
  const change = changer();
  if (c.items?.length || armureDerivee(c)) recomputeLoadout(c, cat);
  else {
    const armes: Weapon[] = [];
    ajouterLesArmesSansObjet(c, armes, armesDuProfil(c.traits ?? [], c.size, cat), cat);
    c.weapons = armes.length ? armesAlterees(c, armes, cat) : [mainsNuesDe(c, cat)];
    LOCALISATIONS_DE_COUP.forEach((loc, i) => {
      c.armour[loc] = Math.max(0, (c.armour[loc] ?? 0) + mutationArmourBonus(c, loc) - paAvant[i]);
    });
  }
  if (a) reconcilierLesBlessures(c, a, cat);
  else c.wounds = blessuresReconciliees(c, cat);
  return change;
}

/** `c` porte la mutation `m` aux Cibles tirées `cibles`, une par table de `tablesDeCiblesDe` (`attachMutation`), le dit dans `a`
 *  par le fait `mutation` (de durée `duree` si elle est temporaire), sauf si la fiche se dérive (`a` nul), puis s'y rapproche (`rapprocherDesMutations`). Rend l'instance attachée. LDB 85 l.245 ; LDB 19 l.76 */
export function attacherLaMutation(
  c: Combatant, m: Mutation, cibles: readonly string[], a: Applique | null, cat: Catalogue = catalogueDuProcessus(), duree?: DureeDuFait,
): Mutation {
  return rapprocherDesMutations(c, () => {
    const inst = attachMutation(c, m, cibles, cat);
    a?.push(entreeDeFait(c, { genre: 'mutation', cible: c.id, camp: campOf(c), id: inst.id, valeur: 1, ...(duree ? { duree } : {}) }));
    return inst;
  }, a, cat);
}

/** Traits d'arme de fiche de `c` dont l'objet est porté, par uid d'objet. PUR. */
function armesDeFicheDe(c: Combatant): Map<string, TraitInstance> {
  const portees = new Set((c.items ?? []).map((i) => i.uid));
  const armes = new Map<string, TraitInstance>();
  for (const t of c.traits ?? []) {
    const uid = uidDeLArmeDuTrait(t);
    if (uid && portees.has(uid)) armes.set(uid, t);
  }
  return armes;
}

/** Le set attribue sa case principale à la seule main restante. LDB 18 l.263 */
export function casesDeMain(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Record<Main, boolean> {
  // En cas de perte localisée, l'autre emplacement garde sa main réelle. CRB 038 l.260+280
  const main = partieDuBrasInutilisable(c, 'main');
  const secondairePerdue = partieDuBrasInutilisable(c, 'secondaire');
  if (main || secondairePerdue) return { main: !main, secondaire: !secondairePerdue };
  const principale = !handAmputated(c, 'main', cat);
  const secondaire = !handAmputated(c, 'secondaire', cat);
  return { main: principale || secondaire, secondaire: principale && secondaire };
}

/** `c` a l'usage de ses deux mains à la fois. LDB 18 l.263 */
export function deuxMainsUtilisables(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return casesDeMain(c, cat).main && !partieDuBrasInutilisable(c, 'secondaire') && !cannotWieldTwoHanded(c, cat);
}

/** Armes que le set `lo` donne à son porteur `c`, actif ou non : main d'abord, puis secondaire. PUR. LDB 18 l.263 */
export function armesDuSet(c: Combatant, lo: WeaponLoadout, cat: Catalogue = catalogueDuProcessus()): Weapon[] {
  const armesDeFiche = armesDeFicheDe(c);
  // `uneSeuleMain` : l'autre main tient un objet ; l'amputation (LDB 18 l.263) en laisse une seule aussi.
  const toWeapon = (it: ItemInstance, hand: Main, uneSeuleMain = false): Weapon | null => {
    const ctx = contexteDuPorteur(c, it, uneSeuleMain || cannotWieldTwoHanded(c, cat), cat);
    if (weaponHands(it, ctx, cat) === 2 && !deuxMainsUtilisables(c, cat)) return null;
    const t = armesDeFiche.get(it.uid);
    return weaponFromItem(it, hand, ctx, t && profilDArmeDuTrait(t, cat), cat);
  };
  const cases = casesDeMain(c, cat);
  const mainIt = cases.main ? objetDeSlot(c, lo.main, cat) : undefined;
  const offIt = cases.secondaire ? objetDeSlot(c, lo.secondaire, cat) : undefined;
  const mainW = mainIt ? toWeapon(mainIt, 'main', !!offIt) : null;
  const offW = mainW?.hands !== 2 && offIt ? toWeapon(offIt, 'secondaire') : null;
  return [mainW, offW].filter((w): w is Weapon => w != null);
}

/** Les mains du set après une éventuelle prise en main, y compris d'un objet hors inventaire ou rangé.
 *  `loadoutSetSlot` travaille sur une copie de la panoplie et de l'objet. CRB 087 l.38 */
export function setCompatibleAvecSangle(
  c: Combatant, lo: WeaponLoadout, cat: Catalogue, prise?: { main: Main; objet: ItemInstance },
): boolean {
  const sangle = bouclierSangle(c, cat);
  if (!sangle) return true;
  const futur = { ...lo };
  const porteur = { ...c, loadouts: [futur] };
  if (prise) {
    porteur.items = [...(c.items ?? []).filter((i) => i.uid !== prise.objet.uid), { ...prise.objet }];
    loadoutSetSlot(porteur, futur.id, prise.main, prise.objet.uid, cat);
  }
  return maniementAvecSangle({ ...porteur, weapons: armesDuSet(porteur, futur, cat) }, sangle, cat);
}

/** `w` est-elle le second profil d'une arme de `armes` (`profilsAjoutes`) ? */
export const estUnProfilAjoute = (w: Weapon, armes: readonly Weapon[]): boolean =>
  w.derivedFromItem !== undefined && armes.some((a) => a.uid === w.derivedFromItem);

/** Les profils que les Qualités de l'arme tenue `w` lui ajoutent : l'arme lancée, puis le tir sans Dégâts. DPG 34 l.39, l.91 */
function profilsAjoutes(w: Weapon, cat: Catalogue): Weapon[] {
  return resolveQualities(w, cat).flatMap(({ id, def, caps }): Weapon[] => {
    const { armeDeJet, projection } = caps ?? {};
    const commun = { type: 'distance' as const, reload: 0, derivedFromItem: w.uid, source: { kind: 'qualite' as const, id } };
    return [
      ...(armeDeJet ? [{
        ...w, ...commun, uid: `${w.uid}-${id}-lancee`, label: `${w.label} (${def.key})`, subType: armeDeJet.groupe.id, weaponGroup: undefined, manieAussi: undefined, reach: undefined, range: structuredClone(armeDeJet.portee),
        qualities: [...w.qualities, ...armeDeJet.qualites.map(qualityInstance)], ...(armeDeJet.revient ? { revientEnMain: true as const } : {}),
      }] : []),
      ...(projection ? [{
        ...commun, uid: `${w.uid}-${id}-tir`, label: `${w.label} (${def.key})`, hands: w.hands, hand: w.hand, damage: { aucun: true as const }, resolveChar: projection.jet, porteeDuBonus: projection.porteeDuBonus,
        qualities: projection.qualites.map(qualityInstance), onHitEffects: structuredClone(projection.effects),
      }] : []),
    ];
  });
}

/** Recalcule armes actives, PA des pièces et des mutations, et encombrement depuis leurs sources. #3684, #3693 */
export function recomputeLoadout(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const items = c.items ?? [];
  if (c.traits) {
    const portees = new Set(items.map((i) => i.uid));
    c.traits = c.traits.filter((t) => {
      const uid = uidDeLArmeDuTrait(t);
      return !uid || portees.has(uid);
    });
  }
  for (const i of items) if (i.equipped && protectionInterdite(c, i, cat)) i.equipped = false;
  const armesDeFiche = armesDeFicheDe(c);
  const profilDe = (it: ItemInstance): ProfilDArmePorte | undefined => {
    const t = armesDeFiche.get(it.uid);
    return t && profilDArmeDuTrait(t, cat);
  };
  // Auto-prune : un slot dont l'objet ne peut plus y être (`objetDeSlot`) est vidé, sur TOUS les loadouts.
  const slotDead = (uid?: string) => uid != null && !objetDeSlot(c, uid, cat);
  for (const lo of c.loadouts ?? []) {
    if (slotDead(lo.main)) lo.main = undefined;
    if (slotDead(lo.secondaire)) lo.secondaire = undefined;
  }

  // UN SEUL modèle : tout combattant porteur d'armes passe par un loadout (auto-généré si absent).
  if (!activeLoadout(c)) ensureDefaultLoadout(c, cat);
  const lo = activeLoadout(c);
  // Pas de resync `it.equipped` sur les ARMES : « équipé » d'une arme = « tenue dans ce set actif », ce que
  // `c.weapons` (dérivé ici) exprime déjà → les lecteurs passent par `isWeaponActive`. `it.equipped` ne sert
  // qu'au port (`isWearable`).
  const weapons: Weapon[] = lo ? armesDuSet(c, lo, cat) : [];
  // Le SET ACTIF tient-il une arme ? (mesuré ICI : seules les armes issues des slots main/secondaire comptent —
  // les armes naturelles/dérivées/de poste ajoutées plus bas ne « désarment » ni n'« arment » un set.)
  const setHoldsWeapon = tientUneArme(weapons);
  for (const w of [...weapons]) weapons.push(...profilsAjoutes(w, cat));

  // LDB 73 l.19
  for (const i of items) {
    const dw = i.equipped && !i.destroyed ? i.derivedWeapon : undefined;
    if (dw) weapons.push({
      hand: 'main',
      ...appliquerProfilDuTrait(dw, profilDe(i), cat),
      ...(i.shape ? { shape: i.shape } : {}), // #5409
      uid: uidDArme(`${i.uid}-arme`, weapons), // #2907
      derivedFromItem: i.uid,
      ...(i.trappingId ? { source: { kind: 'objet' as const, id: i.trappingId } } : {}),
    });
  }
  const profil = armesDuProfil(c.traits ?? [], c.size, cat);
  deciderApparencesDesArmes(trappingDuCatalogue(cat), profil, c.appearanceOverride, c.creatureId, undefined, cat);
  ajouterLesArmesSansObjet(c, weapons, profil, cat);

  weapons.splice(0, weapons.length, ...armesAlterees(c, weapons, cat));
  // LDB 62 l.28 · LDB 85 l.31 · #1348
  mainsNuesSiDesarme(c, weapons, setHoldsWeapon || tientUneArme(profil), cat);

  const armour = wornArmourPoints(items, undefined, cat);
  // LDB 19
  for (const loc of LOCALISATIONS_DE_COUP) armour[loc] += mutationArmourBonus(c, loc);

  c.weapons = weapons;
  c.armour = armour;
  synchroniserLesTraitsConferes(c, cat);
  c.encumbrance = totalEncumbrance(c, cat);
}

/** AA 02 l.17, l.21 ; AA 08 l.65 */
export function armementDuPorteurVariable(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const set = activeLoadout(c);
  return (c.items ?? []).some((it) => {
    if (it.kind !== 'melee' && it.kind !== 'distance') return false;
    if (set && set.main !== it.uid && set.secondaire !== it.uid) return false;
    const variante = entreeDuCoeurDe('trappings', it.trappingId, cat)?.variants?.some((v) =>
      v.when.rule === 'combat-aa-armement' && (v.qualities !== undefined || v.damage !== undefined || v.manieAussi !== undefined));
    return variante || entreeDuCoeurDe('weaponGroups', groupeDeLArme(it, cat), cat)?.variants?.some((v) =>
      v.when.rule === 'combat-aa-armement' && v.manieAussi !== undefined);
  });
}

/** Le porteur reprojeté `c`, ses Traits conférés rapprochés de ce qu'il porte et tient. Mute et rend `c`. */
function avecLesTraitsConferes(c: Combatant, cat: Catalogue): Combatant {
  synchroniserLesTraitsConferes(c, cat);
  return c;
}

/** Rejoue les mains du set sans recréer les instances que le porteur détient. AA 02 l.17, l.21 ; AA 08 l.65 */
export function porteurAvecArmementEffectif(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant {
  if (!armementDuPorteurVariable(c, cat)) return c;
  const calcul = { ...c, loadouts: c.loadouts?.map((set) => ({ ...set })) };
  recomputeLoadout(calcul, cat);
  const objetsPortes = new Set((c.items ?? []).map((it) => it.uid));
  const enMain = calcul.weapons.filter((w) => (w.uid != null && objetsPortes.has(w.uid)) || estUnProfilAjoute(w, calcul.weapons));
  const synthetiques = c.weapons.filter((w) => (w.uid == null || !objetsPortes.has(w.uid)) && !isUnarmed(w) && !estUnProfilAjoute(w, c.weapons));
  const mainsNues = calcul.weapons.find(isUnarmed);
  return avecLesTraitsConferes({
    ...c,
    weapons: [...enMain, ...synthetiques, ...(mainsNues ? [c.weapons.find(isUnarmed) ?? mainsNues] : [])],
    ...(!c.loadouts?.length ? { loadouts: calcul.loadouts, activeLoadoutId: calcul.activeLoadoutId } : {}),
  }, cat);
}

/** Le porteur `c` sous les règles optionnelles d'équipement : ses armures (`armuresSousLesRegles`), ses PA
 *  re-dérivés, puis son armement (`porteurAvecArmementEffectif`) ; `c` quand rien ne change. #4208 ; AA 02 l.17 */
export function porteurALEquipementEffectif(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const avant = c.items ?? [];
  const items = armuresSousLesRegles(avant, cat);
  if (items === avant) return porteurAvecArmementEffectif(c, cat);
  const calcul: Combatant = { ...c, items, loadouts: c.loadouts?.map((set) => ({ ...set })) };
  recomputeLoadout(calcul, cat);
  return porteurAvecArmementEffectif(avecLesTraitsConferes({ ...c, items, armour: calcul.armour, encumbrance: calcul.encumbrance }, cat), cat);
}

/**
 * Arme dérivée d'un poste d'artillerie SERVI (`mannedPoste`, MDG 12-13) — taguée `mountSide = poste.side`,
 * profil et altérations de l'instance repliés par la projection UNIQUE `weaponFromItem`. Builder PARTAGÉ par
 * `recomputeLoadout` (chefs héros) ET `applyShipPostes` (octroi DIRECT aux chefs à statbloc qui ne recomputent
 * pas) → le canon apparaît de la MÊME façon quel que soit le `kind`. PUR.
 */
export function mannedPosteWeapon(c: Combatant, poste: ShipPoste, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  const it: ItemInstance = { ...poste.item, mountSide: poste.side };
  if (it.destroyed) return undefined;
  if (weaponHands(it, undefined, cat) === 2 && cannotWieldTwoHanded(c, cat)) return undefined;
  return weaponFromItem(it, 'main', undefined, undefined, cat);
}

/**
 * Hydrate un poste de scène au spawn (#222) : profil du catalogue des engins et munitions du catalogue des objets.
 * La pièce reçoit `uidDeLaPlace` et chaque munition `<uidDeLaPlace>-<id>` (#2907).
 */
export function hydratePoste(a: AuthoredShipPoste, uidDeLaPlace: string, cat: Catalogue = catalogueDuProcessus()): ShipPoste {
  const { engin: { id: trappingId }, ammo, selectedAmmo, ...etat } = a;
  const fiche = entreeDe('siegeEngines', trappingId, cat);
  if (!fiche) throw new Error(`[poste] Engin de siège inconnu « ${trappingId} » (#222)`);
  const poste: ShipPoste = { ...etat, item: instanceDuGabarit(gabaritDuCatalogue(fiche), uidDeLaPlace) };
  const uidDeLaMunition = (id: string) => `${uidDeLaPlace}-${id}`;
  if (ammo) {
    poste.ammo = Object.entries(ammo).map(([id, qty]) => {
      const munition = itemFromTrappingById(id, () => uidDeLaMunition(id), undefined, undefined, cat);
      if (!munition) throw new Error(`[poste] munition inconnue « ${id} » au coffre de « ${trappingId} » (#222)`);
      return { ...munition, qty };
    });
  }
  if (selectedAmmo) poste.ammoUid = uidDeLaMunition(selectedAmmo.id);
  return poste;
}

/** Les `pieces` de la coque `idDeLaCoque`, chacune hydratée à son rang (`hydratePoste`). #222 */
export const hydraterLesPostes = (pieces: readonly AuthoredShipPoste[], idDeLaCoque: string, cat: Catalogue): ShipPoste[] =>
  pieces.map((a, i) => hydratePoste(a, `${idDeLaCoque}-poste-${i}`, cat));

/** Génère les DEUX sets d'armes par défaut d'un héros qui n'en a pas, parmi ses objets qui peuvent occuper
 *  un slot (`objetDeSlot`, seul filtre) : le 1er = meilleure arme de mêlée, et sous une arme à 1 main un
 *  bouclier en secondaire, sinon une 2e arme éligible (`isOffHandEligible`) ; le 2nd = 1re arme à distance
 *  (sinon vide) et, sous elle éligible à la paire et tenue à 1 main, une autre arme à distance éligible en
 *  secondaire (LDB 14 l.138). Sans aucune arme, un seul set, vide.
 *  Chaque arme restante nommée par le profil reçoit son propre set. Idempotent.
 *  Le libellé d'un set est DÉRIVÉ de son contenu à l'affichage (`loadoutLabel`). */
export function ensureDefaultLoadout(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  if (c.loadouts?.length) return;
  const set1: WeaponLoadout = { id: newLoadoutId(c) };
  const sangle = bouclierSangle(c, cat);
  const items = (c.items ?? []).filter((i) => objetDeSlot(c, i.uid, cat) === i
    && (!sangle || setCompatibleAvecSangle(c, { ...set1, main: i.uid }, cat)));
  const melee = items.filter((i) => i.kind === 'melee');
  const ranged = items.filter((i) => i.kind === 'distance');

  if (melee.length) {
    const main = [...melee].sort((a, b) => damageScore(objetAuProfilEffectif(b, cat).damage) - damageScore(objetAuProfilEffectif(a, cat).damage))[0];
    set1.main = main.uid;
    if (mainsDuPorteur(c, main, undefined, cat) === 1) {
      const secondaires = items.filter((i) => i.uid !== main.uid && isOffHandEligible(i, cat, sangle));
      set1.secondaire = (secondaires.find(isShieldItem) ?? secondaires[0])?.uid;
    }
  }
  const tir = ranged[0];
  const set2: WeaponLoadout = { id: nextEntityId(PREFIXE_DE_SET, [set1.id]), main: tir?.uid };
  if (tir && mainsDuPorteur(c, tir, undefined, cat) === 1 && isOffHandEligible(tir, cat)) {
    const secondaire = ranged.find((i) => i.uid !== tir.uid && isOffHandEligible(i, cat, sangle));
    if (secondaire) set2.secondaire = secondaire.uid;
  }
  c.loadouts = set1.main || set2.main ? [set1, set2] : [set1];
  c.activeLoadoutId = (set1.main ? set1 : set2.main ? set2 : set1).id;

  const armesDeFiche = new Set(c.traits?.map(uidDeLArmeDuTrait));
  const dejaEnSet = new Set([set1.main, set1.secondaire, set2.main, set2.secondaire]);
  for (const arme of items) {
    if (armesDeFiche.has(arme.uid) && !dejaEnSet.has(arme.uid)) {
      c.loadouts.push({ id: newLoadoutId(c), main: arme.uid });
    }
  }
}

const PREFIXE_DE_SET = 'lo';

/** Id d'un set d'armes neuf de `c` : libre parmi les ids de SES sets (`nextEntityId`). PUR. */
export function newLoadoutId(c: Combatant): string {
  return nextEntityId(PREFIXE_DE_SET, (c.loadouts ?? []).map((l) => l.id));
}

/** Le set sans arme de `c`, créé s'il n'en a pas. LDB 13 l.106 */
export function loadoutVide(c: Combatant): WeaponLoadout {
  const connu = c.loadouts?.find((l) => !l.main && !l.secondaire);
  if (connu) return connu;
  const neuf: WeaponLoadout = { id: newLoadoutId(c) };
  c.loadouts = [...(c.loadouts ?? []), neuf];
  return neuf;
}

/** Crée un loadout vide, le rend actif, et renvoie son id. */
export function loadoutCreate(c: Combatant): string {
  const id = newLoadoutId(c);
  c.loadouts = [...(c.loadouts ?? []), { id }];
  c.activeLoadoutId = id;
  return id;
}

/** Supprime un loadout ; si c'était l'actif, bascule sur le 1ᵉʳ restant (ou undefined). */
export function loadoutDelete(c: Combatant, id: string): void {
  c.loadouts = (c.loadouts ?? []).filter((l) => l.id !== id);
  if (c.activeLoadoutId === id) c.activeLoadoutId = c.loadouts[0]?.id;
}

export function loadoutSetActive(c: Combatant, id: string): void {
  if (c.loadouts?.some((l) => l.id === id)) c.activeLoadoutId = id;
}

/** Assigne (ou retire si `uid` null) une arme à un slot. Une arme à 2 mains en `main` vide le slot `secondaire` ;
 *  une même arme ne peut occuper les DEUX mains (l'assigner à une main la retire de l'autre). L'objet mis
 *  en main sort de son contenant (`inside`), comme à l'équipement (`partyFlow.applyEquip`) : un objet
 *  rangé n'est pas en main (`recomputeLoadout`, `slotDead`). */
export function loadoutSetSlot(c: Combatant, id: string, slot: Main, uid: string | null, cat: Catalogue = catalogueDuProcessus()): void {
  const lo = c.loadouts?.find((l) => l.id === id);
  if (!lo) return;
  lo[slot] = uid ?? undefined;
  if (uid) {
    const it = (c.items ?? []).find((i) => i.uid === uid);
    if (it) it.inside = undefined;
    const other = slot === 'main' ? 'secondaire' : 'main';
    if (lo[other] === uid) lo[other] = undefined; // une arme ne peut pas être tenue des deux mains à la fois
    if (slot === 'main' && setADeuxMains(c, lo, cat)) lo.secondaire = undefined; // 2 mains → pas de secondaire
  }
}

/** Auto-rangement (#204) : à l'ACQUISITION d'un objet, pose `it.inside` sur son contenant par défaut
 *  (`defaultContainerFor`) s'il y en a un — sinon `it` reste porté/en vrac. JAMAIS pour un objet ÉQUIPÉ
 *  explicitement par l'appelant (le port choisi prime). SOURCE UNIQUE : à appeler juste après avoir
 *  poussé `it` dans `c.items`, avant `recomputeLoadout`. */
export function autoStowNewItem(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): void {
  if (it.equipped) return;
  const uid = defaultContainerFor(c, it, cat);
  if (uid) it.inside = uid;
}

/**
 * SOURCE UNIQUE du « donner un objet à un combattant » : `it` rejoint son inventaire PERSONNEL, rangé
 * (`autoStowNewItem`), ses armures sous les règles en vigueur (`armuresSousLesRegles`), son équipement actif
 * re-dérivé, et la case de carrière d'une dotation du niveau suivant cochée (`cocherLesDotationsRecues`). Mute `c` ; l'appelant crée l'instance UNE fois
 * (`itemFromTrappingById`, `itemFromGive`). Rend l'objet où `it` se trouve : lui-même, ou l'armure d'une pièce qui l'a
 * fondu. CRB 018 l.25 ; #4208
 */
export function recevoirLObjet(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): ItemInstance {
  c.items = [...(c.items ?? []), it];
  autoStowNewItem(c, it, cat);
  c.items = armuresSousLesRegles(c.items, cat);
  recomputeLoadout(c, cat);
  cocherLesDotationsRecues(c, [it], cat);
  const recu = c.items.find((i) => i.uid === it.uid) ?? c.items.find((i) => i.trappingId === armureQuiAFondu(c, it.trappingId, cat)?.id);
  return garanti(recu, it.uid, 'objet reçu');
}

/** La plus grande armure d'une pièce que possède `c` et qui peut absorber la pièce `id` (`bandesDe`). #4208 */
const armureQuiAFondu = (c: Pick<Combatant, 'items'>, id: string | undefined, cat: Catalogue): TrappingData | undefined =>
  (id ? bandesDe(id, cat) : []).filter((b) => c.items?.some((i) => i.trappingId === b.id)).pop();

/** Coche la dotation de carrière de chaque objet de `recus` (`cocherLaDotation`), lu dans la plus grande armure d'une
 *  pièce possédée qui peut l'absorber (`bandesDe`), celle où la fonte l'a rangé. CRB 018 l.25 ; #4208 */
export function cocherLesDotationsRecues(c: Combatant, recus: readonly ItemInstance[], cat: Catalogue = catalogueDuProcessus()): void {
  for (const it of recus) cocherLaDotation(c, armureQuiAFondu(c, it.trappingId, cat)?.id ?? it.trappingId, cat);
}

/** La main libre du set actif de `c` qui peut tenir `it`, la principale d'abord ; `undefined` sans set ni main libre.
 *  CRB 021 l.195 ; LDB 10 l.306 ; LDB 14 l.138 */
export function mainLibrePour(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): Main | undefined {
  const lo = activeLoadout(c);
  if (!lo) return undefined;
  const uneMain = mainsDuPorteur(c, it, true, cat) === 1;
  const cases = casesDeMain(c, cat);
  if (!uneMain && !deuxMainsUtilisables(c, cat)) return undefined;
  const main = cases.main && !lo.main && (uneMain || !lo.secondaire) ? 'main'
    : cases.secondaire && uneMain && !lo.secondaire && !setADeuxMains(c, lo, cat) && isOffHandEligible(it, cat, bouclierSangle(c, cat)) ? 'secondaire' : undefined;
  return main && setCompatibleAvecSangle(c, lo, cat, { main, objet: it }) ? main : undefined;
}

/** `c` reçoit `it` (`recevoirLObjet`) et le prend dans sa main libre qui peut le tenir (`mainLibrePour`), sinon le garde
 *  dans son inventaire. CRB 021 l.195 ; LDB 14 l.138 */
export function recevoirEnMainLibre(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): void {
  recevoirLObjet(c, it, cat);
  tenirEnMainLibre(c, it.uid, cat);
}

/** `c` prend l'objet `uid` de son inventaire dans sa main libre qui peut le tenir (`mainLibrePour`), sinon l'y garde.
 *  CRB 036 l.80 */
export function tenirEnMainLibre(c: Combatant, uid: string, cat: Catalogue = catalogueDuProcessus()): void {
  const it = objetDeSlot(c, uid, cat);
  if (it) prendreEnMain(c, it, mainLibrePour(c, it, cat), cat);
}

/** `c` prend dans sa main `libre` l'objet `it` de ses possessions, sorti de son contenant ; sans set ni main, il l'a sous la main, hors de
 *  tout contenant. LDB 47 l.146 */
export function prendreEnMain(c: Combatant, it: ItemInstance, libre: Main | undefined, cat: Catalogue): void {
  const lo = activeLoadout(c);
  if (!lo || !libre) return;
  loadoutSetSlot(c, lo.id, libre, it.uid, cat);
  recomputeLoadout(c, cat);
}

/** À combien de mètres la main de `c` atteint un objet d'Encombrement `enc`, 0 sans op `prendreEnMain` de `sol`. DSLF 018 l.23 */
export const allongeDeLaPrise = (c: Combatant, enc: number, cat: Catalogue): number =>
  Math.max(0, ...passifsPosesSur(c).flatMap((o) => (o.op === 'prendreEnMain' && o.de === 'sol' && enc <= valeurSansTirage(o.encMax!, c, cat) ? [valeurSansTirage(o.porteeM!, c, cat)] : [])));

/** `recevoirLObjet` sur un CLONE du héros et une COPIE de `it` : la même instance s'écrit sur chaque copie de l'acteur
 *  (`ecrireActeur`, #2312). */
export function avecObjet(hero: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const clone: Combatant = structuredClone(hero);
  recevoirLObjet(clone, structuredClone(it), cat);
  return clone;
}

/** Enc des objets portant la capacité `cap` dans les inventaires de `porteurs`, à l'Enc du catalogue de chaque objet. */
export function encDeLaCapacite(porteurs: readonly Pick<Combatant, 'items'>[], cap: CapaciteDObjet): number {
  return porteurs.reduce((s, c) => s + (c.items ?? []).filter((i) => itemCapability(i, cap)).reduce((e, i) => e + i.enc, 0), 0);
}

/** Retire des inventaires de `porteurs`, dans leur ordre, des objets entiers portant la capacité `cap` jusqu'à `enc` Enc
 *  au moins (`retirerLesUnites`), dits dans `a` sous `source`. Mute les porteurs. */
export function consommerLaCapacite(
  porteurs: readonly Combatant[],
  cap: CapaciteDObjet,
  enc: number,
  a: Applique,
  source: SourceDuFait,
  cat: Catalogue,
): void {
  let reste = enc;
  for (const c of porteurs) {
    if (reste <= 0) return;
    const pris: Record<string, number> = {};
    for (const i of c.items ?? []) {
      if (reste <= 0) break;
      if (!itemCapability(i, cap)) continue;
      pris[i.uid] = unitesDeLObjet(i);
      reste -= i.enc;
    }
    if (Object.keys(pris).length) retirerLesUnites(c, pris, a, source, cat);
  }
}

/** Les PA nets de la pièce `it` à `loc` par matière : par strate d'une armure d'une pièce (`stratesDeLaBande`), de
 *  l'intérieure à l'extérieure, les Dégâts pris d'abord à l'extérieure ; sinon la matière de son type. Une strate de
 *  matières mêlées n'en a aucune. CRB 070 l.143 ; CRB 087 l.89 ; LDB 63 l.19 ; #6986 */
export function paParMatiereA(
  it: QualityCarrier & Pick<ItemInstance, 'pa' | 'usure' | 'trappingId' | 'subType'>,
  loc: HitLocation,
  cat: Catalogue = catalogueDuProcessus(),
): { matiere: MatiereDArmure | undefined; pa: number }[] {
  const strates = it.trappingId ? stratesDeLaBande(it.trappingId, cat) : [];
  let reste = paNette(it, loc, cat);
  if (strates.length < 2) return [{ matiere: matiereDuGroupe(it.subType, cat), pa: reste }];
  return strates.map((s, i) => {
    const pa = i === strates.length - 1 ? reste : Math.min(s.pa, reste);
    reste -= pa;
    const [premiere, ...autres] = s.types.map((t) => matiereDuGroupe(t, cat));
    return { matiere: autres.every((m) => m === premiere) ? premiere : undefined, pa };
  });
}

/** L'objet est-il fragilisé par un enchantement ? VDM 05 l.411 */
const estFragile = (it: ItemInstance): boolean => !!it.enchants?.some((e) => e.fragile);

/** 1 Dégât à la pièce d'armure `it` de `c`, à l'Emplacement `loc`, et son fait ; brisée, son mécanisme ne la retient plus.
 *  L'appelant re-dérive. LDB 63 l.19, l.21 ; ADE3 27 l.28 */
export function userLaPieceA(c: Combatant, it: ItemInstance, loc: HitLocation, cat: Catalogue): FaitDObjet {
  return faitDObjet(c, { armure: loc }, degatALaPiece(c.items, it, loc, cat));
}

/** 1 Dégât à la pièce d'armure `it`, portée parmi `items`, à l'Emplacement `loc`. */
function degatALaPiece(items: readonly ItemInstance[] | undefined, it: ItemInstance, loc: HitLocation, cat: Catalogue): 'usee' | 'brisee' {
  if (estFragile(it)) it.destroyed = true;
  it.usure = { ...it.usure, [loc]: (it.usure?.[loc] ?? 0) + 1 };
  const tient = armureUtilisableA(pieceEtendue(items, it, cat), loc, cat);
  if (!tient) delete it.mecanismeBloque;
  return tient ? 'usee' : 'brisee';
}

/** 1 Dégât que ni l'Incassable ni une autre parade n'évite, à l'objet `it` porté parmi `items` : une armure à son premier
 *  Emplacement encore protégé, une arme comme au combat (`degatALArme`), tout autre objet comme une pièce à 1 PA (*maison*).
 *  L'appelant re-dérive. DPG 33 l.60 ; DPG 34 l.167 */
export function degatSansRempart(items: readonly ItemInstance[], it: ItemInstance, cat: Catalogue): 'usee' | 'brisee' {
  if (it.kind === 'melee' || it.kind === 'distance') return degatALArme(it, cat);
  const locs = it.kind === 'armor' && it.pa ? it.locs ?? [] : [];
  const loc = locs.find((l) => armureUtilisableA(pieceEtendue(items, it, cat), l, cat));
  if (loc) {
    degatALaPiece(items, it, loc, cat);
    return locs.some((l) => armureUtilisableA(pieceEtendue(items, it, cat), l, cat)) ? 'usee' : 'brisee';
  }
  it.damageTaken = (it.damageTaken ?? 0) + 1;
  if (it.damageTaken > 1) it.destroyed = true;
  return it.destroyed ? 'brisee' : 'usee';
}

/** Le premier Dégât du jour de `it` s'ignore-t-il ? L'use alors (`premierDegatDuJour`). ADE II 04 l.349, l.376 */
function ignorerLePremierDegat(it: ItemInstance, cat: Catalogue): boolean {
  if (it.premierDegatDuJour || !resolveQualities(it, cat).some((q) => q.caps?.premierDegatDuJourIgnore)) return false;
  it.premierDegatDuJour = true;
  return true;
}

/** 1 Dégât qui menace la pièce d'armure `it` de `c` à `loc` : `userLaPieceA`, sauf le premier du jour qu'elle ignore
 *  (`ignorerLePremierDegat`), et une pièce dont le modèle tire son usure (`avantagesDuModele`), que son fait `menacee` laisse
 *  intacte ; le noyau en ouvre le dé. ADE3 27 l.21 ; ADE II 04 l.349 */
function endommagerLaPieceA(c: Combatant, it: ItemInstance, loc: HitLocation, cat: Catalogue): FaitDObjet {
  if (ignorerLePremierDegat(it, cat)) return faitDObjet(c, { armure: loc }, 'epargnee');
  return avantagesDuModele(it, cat)?.usure ? faitDePieceMenacee(c, { ...objetTenu(it), uid: it.uid }, loc) : userLaPieceA(c, it, loc, cat);
}

/** Brise la pièce d'armure `it` des `items` de son porteur à tous ses Emplacements ; son mécanisme ne la retient plus. L'appelant re-dérive.
 *  LDB 60 l.50 ; LDB 63 l.21 ; ADE3 27 l.28 */
export function briserLaPiece(items: Combatant['items'], it: ItemInstance, cat: Catalogue): void {
  it.usure = tableTotale(it.locs ?? [], () => paDeLaPiece(pieceEtendue(items, it, cat), cat) + 1);
  delete it.mecanismeBloque;
}

/** Un emplacement de la fiche : la pièce qui l'occupe, et celles qui peuvent l'occuper. */
export interface EmplacementPorte {
  porte?: ItemInstance;
  candidats: ItemInstance[];
}

const emplacementDe = (pieces: ItemInstance[]): EmplacementPorte =>
  ({ porte: pieces.find((i) => i.equipped), candidats: pieces.filter((i) => !i.equipped) });

/** L'emplacement d'armure de la couche `couche` sur les localisations `locs` : les armures de `items`
 *  qui couvrent l'une d'elles dans cette couche. LDB 63 l.60, l.74 */
export function emplacementDArmure(
  items: ItemInstance[],
  locs: readonly HitLocation[],
  couche: CoucheDArmure,
  cat: Catalogue = catalogueDuProcessus(),
): EmplacementPorte {
  return emplacementDe(items.filter((i) => i.kind === 'armor' && (i.locs ?? []).some((l) => locs.includes(l)) && armourLayer(i, cat) === couche));
}

/** L'emplacement Cape : une seule cape portée à la fois (`isCapeItem`). */
export function emplacementDeCape(items: ItemInstance[]): EmplacementPorte {
  return emplacementDe(items.filter(isCapeItem));
}

/** Les PA portés par `items`, ceux que `retenus` garde de chaque pièce à chaque Localisation (`paNette` par défaut).
 *  LDB 63 l.60, l.74 ; DPG 34 l.119 ; #4820 */
export function wornArmourPoints<I extends GabaritDObjet>(
  items: readonly I[],
  retenus: ((it: I, loc: HitLocation) => number) | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ArmourPoints {
  const pa = retenus ?? ((it: I, loc: HitLocation) => paNette(it, loc, cat));
  const couches = tableTotale(COUCHES_D_ARMURE, () => emptyArmour());
  for (const it of items) {
    if (!it.equipped || it.kind !== 'armor' || !it.pa || !it.locs || it.destroyed) continue;
    const couche = couches[armourLayer(it, cat)];
    const piece = pieceEtendue(items, it, cat);
    for (const l of it.locs) couche[l] = Math.max(couche[l], pa(piece, l));
  }
  const armour = emptyArmour();
  for (const l of Object.keys(armour) as HitLocation[]) armour[l] = COUCHES_D_ARMURE.reduce((n, c) => n + couches[c][l], 0);
  return armour;
}

/** Le jet pour toucher d'une touche, tel que l'armure le lit. LDB 63 l.86, l.90 ; CRB 087 l.48, l.52 */
export interface JetPourToucher {
  roll: number;
  critical: boolean;
  /** Le numéro de la Localisation : celui du dé qui l'a tirée, `null` quand la règle la désigne ; absent, le jet inversé.
   *  CRB 036 l.19 ; AA 10 l.275-276 ; LDB 14 l.34 */
  numeroDeLocalisation?: number | null;
  /** Les Défauts d'armure que l'attaquant ignore (`defautsIgnoresDe`). CRB 021 l.676 */
  defautsIgnores?: readonly string[];
  tirDeFace?: boolean;
}

/** Les PA de `c` à `loc` qu'ignore une touche de `arme` au jet `jet` (`ignoredArmourAP`). */
export const paIgnoresParLaTouche = (c: Combatant, loc: HitLocation, arme: Weapon | undefined, jet: JetPourToucher, cat: Catalogue): number =>
  ignoredArmourAP(c, loc, { ...jet, empaleuse: !!arme && hasQuality(arme, 'empaleuse', cat) }, cat);

/**
 * PA portés à `loc` IGNORÉS par cette touche, selon les capacités des qualités de chaque pièce ; une pièce utilisable à
 * `loc` y comble les points faibles des types qu'elle nomme (`combleLesPointsFaibles`). Différence entre les PA dérivés
 * avec et sans les pièces ignorées ; négatif quand le modèle d'une pièce utilisable ajoute des PA à un tir venu de face
 * (`avantagesDuModele`). LDB 63 l.86, l.90 ; CRB 087 l.48, l.52 ; CRB 036 l.19 ; CRB 021 l.676 ; ADE3 25 l.30 ; ADE3 27 l.15 ; DPG 34 l.167
 */
export function ignoredArmourAP(
  c: Combatant,
  loc: HitLocation,
  hit: JetPourToucher & { empaleuse: boolean },
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const items = c.items ?? [];
  if (!items.length) return 0;
  const even = hit.roll % 2 === 0;
  const numero = hit.numeroDeLocalisation === undefined ? reverseRoll(hit.roll) : hit.numeroDeLocalisation;
  const localisationPaire = numero !== null && numero % 2 === 0;
  const combles = new Set<string>(items.filter((d) => d.equipped && d.kind === 'armor' && d.locs?.includes(loc) && armureUtilisableA(pieceEtendue(items, d, cat), loc, cat))
    .flatMap((d) => resolveQualities(d, cat).flatMap(({ caps }) => caps?.combleLesPointsFaibles ?? [])));
  const ignored = (it: ItemInstance): boolean => !qualitesEnVigueur(c, it, cat).some(({ caps }) => caps?.paIrreductibles) && qualitesEnVigueur(c, it, cat).some(({ id, caps }) => !!hit.defautsIgnores?.includes(id) || (!!caps && (
    (caps.apIgnoredOnEven && even) || (caps.apIgnoredOnEvenLocation && localisationPaire) || (caps.apIgnoredOnCrit && hit.critical)
    || (caps.apIgnoredOnImpaleCrit && hit.critical && hit.empaleuse && !typesDArmure(it, cat).some((t) => combles.has(t))))));
  const ajoutes = (it: ItemInstance): number => (hit.tirDeFace && armureUtilisableA(pieceEtendue(items, it, cat), loc, cat) ? avantagesDuModele(it, cat)?.paDeFaceAuTir ?? 0 : 0);
  if (!items.some((it) => it.equipped && it.kind === 'armor' && it.locs?.includes(loc) && (ignored(it) || ajoutes(it)))) return 0;
  return wornArmourPoints(items, undefined, cat)[loc] - wornArmourPoints(items, (it, l) => (ignored(it) ? 0 : paNette(it, l, cat) + ajoutes(it)), cat)[loc];
}

/** Les Blessures d'une Blessure critique à `loc` que l'armure de `c` retranche (`avantagesDuModele`). ADE3 27 l.34 */
export const blessuresDeCritiqueEnMoins = (c: Combatant, loc: HitLocation, cat: Catalogue): number =>
  Math.max(0, ...piecesPorteesA(c, loc, cat).map((i) => avantagesDuModele(i, cat)?.blessuresDeCritiqueEnMoins ?? 0));

/** Le dommage `endommager` subi par la pièce portée `piece`, sauf si un objet porté se brise à sa place
 *  (`briseALaPlaceDeLArmure`) : rend le fait de ce qui l'a pris. ADE II 04 l.480 */
function subirLeDommage(c: Combatant, piece: ItemInstance, endommager: () => FaitDObjet, cat: Catalogue): FaitDObjet {
  const protecteur = passifsDesObjetsPortes(c, cat).find(({ objet, ops }) => objet !== piece && ops.some((o) => o.op === 'briseALaPlaceDeLArmure'))?.objet;
  if (!protecteur) return endommager();
  protecteur.destroyed = true;
  protecteur.equipped = false;
  return faitDObjet(c, objetTenu(protecteur), 'brisee');
}

/** Les pièces portées à `loc` qu'un dommage peut user : toutes, hors les Incassables. LDB 63 l.19 ; DPG 34 l.167 */
const piecesUsablesA = (c: Combatant, loc: HitLocation, cat: Catalogue): ItemInstance[] =>
  piecesPorteesA(c, loc, cat).filter((i) => !isUnbreakable(pieceEtendue(c.items, i, cat), cat));

/** Les pièces d'armure de `c` à `loc` que `sorte` désigne, métalliques ou sans magie, hors les Incassables. TOS 28 l.57 */
export const piecesADetruire = (c: Combatant, loc: HitLocation, sorte: 'metal' | 'nonMagic', cat: Catalogue): ItemInstance[] =>
  piecesUsablesA(c, loc, cat).filter((i) => (sorte === 'nonMagic' ? !estUnObjetMagique(i, cat) : matiereDuGroupe(i.subType, cat) === 'metal'));

/** Détruit ces pièces, un fait chacune. TOS 28 l.57 */
export function detruireLesPieces(c: Combatant, loc: HitLocation, sorte: 'metal' | 'nonMagic', cat: Catalogue): FaitDObjet[] {
  const faits = piecesADetruire(c, loc, sorte, cat).map((piece) => subirLeDommage(c, piece, () => { briserLaPiece(c.items, piece, cat); return faitDObjet(c, { armure: loc }, 'brisee'); }, cat));
  if (faits.length) recomputeLoadout(c, cat);
  return faits;
}

/** Rend le fait de la pièce Bâclée brisée à `loc`. LDB 60 l.50 ; LDB 63 l.21. */
export function casserLaPieceBaclee(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): FaitDObjet | null {
  const piece = piecesUsablesA(c, loc, cat).find((i) => hasQuality(i, 'bacle', cat));
  if (!piece) return null;
  const fait = subirLeDommage(c, piece, () => { briserLaPiece(c.items, piece, cat); return faitDObjet(c, { armure: loc }, 'brisee'); }, cat);
  recomputeLoadout(c, cat);
  return fait;
}

/** LDB 63 l.19, l.21, l.30 · EDO App.2 l.196 ; DPG 34 l.167 */
export function deviatableArmourAt(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus()): boolean {
  return piecesUsablesA(c, loc, cat).length > 0 || armourPhysiqueAt(c, loc, cat) - nonDeviatableMutationAP(c, loc) - wornArmourPoints(armureOtee(c) ? [] : c.items ?? [], undefined, cat)[loc] > 0;
}

/** 1 Dégât à l'armure de `c` à `loc`, à sa pièce la plus protectrice ; `usee` : au 1-5 du dé d'une pièce menacée
 *  (`endommagerLaPieceA`). LDB 63 l.19-21 ; ADE3 27 l.25 */
export function damageArmour(c: Combatant, loc: HitLocation, cat: Catalogue = catalogueDuProcessus(), usee = false): FaitDObjet | null {
  const pieces = piecesUsablesA(c, loc, cat);
  if (pieces.length) {
    const pa = (i: ItemInstance): number => paNette(pieceEtendue(c.items, i, cat), loc, cat);
    const piece = pieces.sort((a, b) => pa(b) - pa(a))[0];
    const fait = usee ? userLaPieceA(c, piece, loc, cat) : subirLeDommage(c, piece, () => endommagerLaPieceA(c, piece, loc, cat), cat);
    recomputeLoadout(c, cat);
    return fait;
  }
  return userLArmureSansPiece(c, loc, cat) ? faitDObjet(c, { armure: loc }, 'usee') : null;
}

/** `c.armour` est-elle re-dérivée par `recomputeLoadout` (pièces portées + PA de mutation) ? Vrai dès que `c` a
 *  un set d'armes : `recomputeLoadout` en pose toujours un (`ensureDefaultLoadout`). */
function armureDerivee(c: Combatant): boolean {
  return !!c.loadouts?.length;
}

function userLArmurePlate(c: Combatant, loc: HitLocation, cat: Catalogue): boolean {
  if ((c.armour?.[loc] ?? 0) <= wornArmourPoints(c.items ?? [], undefined, cat)[loc]) return false;
  c.armour[loc] -= 1;
  return true;
}

/** LDB 63 l.19-21, l.30 ; LDB 85 l.39 ; EDO App.2 l.196 */
function userLArmureSansPiece(c: Combatant, loc: HitLocation, cat: Catalogue): boolean {
  const derivee = armureDerivee(c);
  if (derivee && userLePADeMutation(c, loc, 'deviable')) {
    recomputeLoadout(c, cat);
    return true;
  }
  if (userLePADuTrait(c, loc, cat)) return true;
  if (!derivee) return userLArmurePlate(c, loc, cat);
  if (!userLePADeMutation(c, loc)) return false;
  recomputeLoadout(c, cat);
  return true;
}

/** Rend un fait par pièce d'armure et par Localisation endommagées, par objet brisé à leur place, par Localisation usée d'une mutation ou d'un Trait,
 *  par arme portée entamée ou brisée, et les `uids` des objets usés. LDB 85 l.325, l.447 ; TOS 27 l.42 */
export function endommagerLEquipementPorte(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { faits: FaitDObjet[]; uids: string[] } {
  const faits: FaitDObjet[] = [];
  const uids = new Set<string>();
  const locs = LOCALISATIONS_DE_COUP;
  const portees = locs.map((loc) => ({ loc, pieces: piecesPorteesA(c, loc, cat) }));
  for (const { loc } of portees) {
    for (const piece of piecesUsablesA(c, loc, cat)) {
      const fait = subirLeDommage(c, piece, () => endommagerLaPieceA(c, piece, loc, cat), cat);
      faits.push(fait);
      if (fait.issue === 'usee') uids.add(piece.uid);
    }
  }
  const pieces = new Set(portees.flatMap((x) => x.pieces));
  const enSet = new Set((c.loadouts ?? []).flatMap((lo) => [lo.main, lo.secondaire]));
  const objets = objetsAuMonde(c).filter((i) => (i.kind === 'melee' || i.kind === 'distance') && !i.inside && !i.destroyed && (i.equipped || enSet.has(i.uid)));
  for (const it of objets) {
    const issue = endommagerLObjetArme(it, cat);
    if (issue !== 'intacte') faits.push(faitDObjet(c, objetTenu(it), issue));
    if (issue === 'usee') uids.add(it.uid);
  }
  for (const arme of c.weapons.filter((x) => estUneVraieArme(x) && !objetSourceDeLArme(c, x))) {
    const objet = objetTenu(arme);
    const issue = endommagerLArmeTenue(c, arme, cat);
    if (issue !== 'intacte') faits.push(faitDObjet(c, objet, issue));
  }

  const derivee = armureDerivee(c);
  let mutationUsee = false;
  for (const { loc, pieces: aCetteLoc } of portees) {
    const traitPorteUse = sourcesDuTraitA(c, loc, cat).some((s) => s.portee && s.pa > 0) && userLePADuTrait(c, loc, cat);
    if (traitPorteUse) faits.push(faitDObjet(c, { armure: loc }, 'usee'));
    else if (aCetteLoc.length) continue;
    else if (derivee && userLePADeMutation(c, loc)) {
      mutationUsee = true;
      faits.push(faitDObjet(c, { armure: loc }, 'usee'));
    } else if (userLePADuTrait(c, loc, cat) || (!derivee && userLArmurePlate(c, loc, cat))) {
      faits.push(faitDObjet(c, { armure: loc }, 'usee'));
    }
  }
  if (pieces.size || objets.length || mutationUsee) recomputeLoadout(c, cat);
  return { faits, uids: [...uids] };
}

/** 1 Dégât à l'objet d'arme `it` (LDB 62 l.135, l.262). L'appelant re-dérive les armes tenues. */
function endommagerLObjetArme(it: ItemInstance, cat: Catalogue): 'intacte' | 'epargnee' | 'usee' | 'brisee' {
  if (isUnbreakable(it, cat)) return 'intacte';
  if (ignorerLePremierDegat(it, cat)) return 'epargnee';
  return degatALArme(it, cat);
}

/** 1 Dégât à l'arme `it`, qui se brise en dessous d'une arme improvisée. LDB 62 l.135, l.262 */
function degatALArme(it: ItemInstance, cat: Catalogue): 'usee' | 'brisee' {
  const deja = !!it.destroyed;
  if (estFragile(it) || it.improvised || isImprovised({ ...weaponFromItem(it, undefined, undefined, undefined, cat), damageTaken: it.damageTaken ?? 0 }, cat)) it.destroyed = true;
  it.damageTaken = (it.damageTaken ?? 0) + 1;
  return !deja && it.destroyed ? 'brisee' : 'usee';
}

/** LDB 62 l.135, l.262 ; LDB 14 l.155 */
export function endommagerLArmeTenue(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): 'intacte' | 'epargnee' | 'usee' | 'brisee' {
  if (weapon.natural || isUnarmed(weapon)) return 'intacte';
  const it = objetSourceDeLArme(c, weapon);
  if (it) {
    const issue = endommagerLObjetArme(it, cat);
    if (issue !== 'intacte') rederiverLArmeTenue(c, weapon, cat);
    return issue;
  }
  const actif = weapon.uid === undefined ? weapon : (c.weapons ?? []).find((w) => w.uid === weapon.uid) ?? weapon;
  const trait = traitSourceDeLArme(c, weapon);
  if (!trait) return damageWeapon(actif, cat) ? 'usee' : 'intacte';
  if (trait.etatDArme?.lachee) return 'intacte';
  const usee = { ...actif, damageTaken: trait.etatDArme?.damageTaken };
  if (!damageWeapon(usee, cat)) return 'intacte';
  modifierEtatDArmeDuTrait(c, trait).damageTaken = usee.damageTaken;
  actif.damageTaken = usee.damageTaken;
  return 'usee';
}

type UsureDArmure = Extract<GameOp, { op: 'damageArmour' }>;

/** Les Localisations où l'op `visee` userait l'armure de `c` (`armureAUser`). VDM 11 l.507 */
export const armuresAUser = (c: Combatant, visee: UsureDArmure, cat: Catalogue): HitLocation[] => LOCALISATIONS_DE_COUP.filter((loc) => armureAUser(c, visee, cat, undefined, loc));

/** L'armure que l'op `visee` userait chez `c` : l'exemplaire porteur de l'effet, même rangé, sinon la première pièce portée, qui protège
 *  encore une Localisation, sinon, pour le cuir, la Localisation de son armure de Trait , à la seule `lieu` si elle est dite ; `undefined` sans rien à user.
 *  LDB 47 l.238 ; TOS 20 l.9 ; VDM 11 l.507 */
export function armureAUser(c: Combatant, visee: UsureDArmure, cat: Catalogue = catalogueDuProcessus(), exemplaire?: string, lieu?: HitLocation): { loc: HitLocation; piece?: ItemInstance } | undefined {
  for (const piece of c.items ?? []) {
    if (piece.kind !== 'armor' || (exemplaire === undefined || !visee.objet ? !piece.equipped : piece.uid !== exemplaire)) continue;
    if ((visee.objet ? piece.trappingId !== visee.objet.id : matiereDuGroupe(piece.subType, cat) !== 'leather') || isUnbreakable(pieceEtendue(c.items, piece, cat), cat)) continue;
    const loc = (piece.locs ?? []).find((l) => (lieu === undefined || l === lieu) && armureUtilisableA(piece, l, cat) && paNette(piece, l, cat) > 0);
    if (loc) return { loc, piece };
  }
  if (visee.objet) return undefined;
  const loc = LOCALISATIONS_DE_COUP.find((l) => (lieu === undefined || l === lieu) && sourcesDuTraitA(c, l, cat).some((s) => s.matiere === 'leather' && s.pa > 0));
  return loc ? { loc } : undefined;
}

/** Un objet qu'un sort peut viser, et où il est : l'arme tenue, la pièce d'armure portée, le reste de ses
 *  possessions, au sol, ou un décor de la scène. CRB 071 l.444 ; LDB 47 l.53 */
export interface ObjetVise {
  uid: string;
  label: NomDeDonnee;
  lieu: 'tenu' | 'surLui' | 'sac' | 'auSol' | 'decor';
}
type FiltreDObjet = NonNullable<EntreeDuDataset<'spells'>['cibleObjet']>;

/** L'objet `it` est-il de la nature `visee` : ce que dit sa fiche, ou, `sauvage`, un aliment cueilli ou chassé (`ItemInstance.sauvage`) ? DSLF 079 l.25 */
export const deLaNatureVisee = (it: Pick<ItemInstance, 'trappingId' | 'sauvage'>, visee: NonNullable<FiltreDObjet['nature']>, cat: Catalogue): boolean =>
  !!entreeDe('trappings', it.trappingId, cat)?.[visee === 'sauvage' ? 'aliment' : visee] && (visee !== 'sauvage' || !!it.sauvage);

/** L'objet ou l'arme `it` est-il de la matière que vise un sort, `undefined` les admettant toutes ? Le cuir et la peau sont organiques.
 *  LDB 47 l.238 ; VDM 05 l.326, l.409 */
export function deLaMatiereVisee(it: { matiere?: MatiereDObjet; subType?: ItemInstance['subType'] }, visee: FiltreDObjet['matiere'], cat: Catalogue): boolean {
  const m = it.matiere ?? matiereDuGroupe(it.subType, cat);
  return visee === undefined || (visee === 'nonMetal' ? m !== 'metal' : m === visee || (visee === 'organique' && (m === 'leather' || m === 'peau')));
}

/** Ce qu'un objet tient de sa matière, que change sa version métallique (`enVersionMetallique`). ISS 10 l.31-33 */
export const CHAMPS_DE_LA_MATIERE = ['matiere', 'kind', 'subType', 'pa', 'damage', 'reach', 'hands', 'bladed', 'qualities', 'enc'] as const satisfies readonly (keyof ItemInstance)[];
export type ChampDeLaMatiere = (typeof CHAMPS_DE_LA_MATIERE)[number];
export const champsDeLaMatiere = (it: Pick<ItemInstance, ChampDeLaMatiere>): Pick<ItemInstance, ChampDeLaMatiere> =>
  Object.fromEntries(CHAMPS_DE_LA_MATIERE.map((k) => [k, it[k]])) as Pick<ItemInstance, ChampDeLaMatiere>;

/** Ce que l'objet `it` tient de sa version métallique : celle d'une armure est la pièce de sa couverture, de plate si elle avait une matière, sinon de
 *  mailles, la plus proche par ses Qualités ; hors armure, l'objet que sa fiche nomme (`enMetal`), sinon sa matière seule. ISS 10 l.31-33 */
export function enVersionMetallique(it: ItemInstance, resolveTrapping: TrappingResolver | undefined, cat: Catalogue): Partial<Pick<ItemInstance, ChampDeLaMatiere>> {
  if (it.kind !== 'armor') {
    const enMetal = entreeDe('trappings', it.trappingId, cat)?.enMetal;
    const version = enMetal && gabaritDObjet(enMetal.id, resolveTrapping, undefined, cat);
    return { ...(version ? champsDeLaMatiere(version) : {}), matiere: 'metal' };
  }
  const groupes = collectionDuCatalogue('weaponGroups', cat).flatMap((g) => (g.kind === 'armour' && g.matiere === 'metal' ? [{ id: g.id as string, couche: g.couche ?? 0 }] : [])).sort((a, b) => a.couche - b.couche);
  const groupe = garanti(matiereDuGroupe(it.subType, cat) === undefined ? groupes[0] : groupes[groupes.length - 1], it.uid, 'Groupe d’armure métallique');
  const couvre = new Set(it.locs);
  const note = (p: GabaritDObjet): number[] => {
    const communs = (p.locs ?? []).filter((l) => couvre.has(l)).length;
    return [communs ? 1 : 0, communs - (p.locs ?? []).length, communs, (p.qualities ?? []).filter((q) => it.qualities?.some((x) => x.id === q.id)).length - Math.abs((p.qualities?.length ?? 0) - (it.qualities?.length ?? 0))];
  };
  const [piece] = collectionDuCatalogue('trappings', cat)
    .flatMap((f) => (f.subType && 'id' in f.subType && f.subType.id === groupe.id ? [gabaritDObjet(f.id, resolveTrapping, undefined, cat)].flatMap((g) => (g ? [{ g, rang: note(g) }] : [])) : []))
    .sort((a, b) => a.rang.reduce((d, n, i) => d || b.rang[i] - n, 0));
  return { matiere: 'metal', subType: groupe.id, ...(piece ? { pa: piece.g.pa, qualities: piece.g.qualities, enc: piece.g.enc } : {}) };
}

/** Les objets de `c` qu'admet le filtre `vise` d'un sort : tenus, puis portés, puis ses autres possessions, les plus
 *  précieuses d'abord ; les deux bras, ou les deux jambes, sont une seule partie du corps. `encMax` : l'Encombrement que le
 *  lanceur atteint, sans limite avant son jet ; `brises` : les objets détruits aussi. Un contenant pèse ce qu'il pèse vide,
 *  comme un seul objet. La Bourse pleine est de valeur (DSLF 018 l.49). LDB 48 l.423 ; VDM 05 l.314, l.409 ; VDM 08 l.482 ; CRB 071 l.444 */
export function objetsVisables(c: Combatant, vise: FiltreDObjet, cat: Catalogue, { encMax = Infinity, brises = false }: { encMax?: number; brises?: boolean } = {}): ObjetVise[] {
  const parties = (it: ItemInstance): number => new Set((it.locs ?? []).map(critTableKeyFor)).size;
  const duGroupe = (it: { subType?: string }): boolean => vise.groupe === undefined || it.subType === vise.groupe.id;
  const admis = (it: ItemInstance): boolean => duGroupe(it) && (brises || !it.destroyed) && (it.money === undefined || (!!vise.deValeur && toBrass(it.money) > 0)) && !it.horsDuMonde
    && deLaMatiereVisee(it, vise.matiere, cat) && (vise.nature === undefined || deLaNatureVisee(it, vise.nature, cat))
    && (!vise.deValeur || it.money !== undefined || valeurDeLObjet(it, cat) > 0) && (vise.magique === undefined || estMagique(it, cat) === vise.magique)
    && (!vise.unePartie || parties(it) <= 1) && encDeLObjet(it, cat) <= encMax;
  const tenus = c.weapons.filter((w) => {
    if (!estUneVraieArme(w) || w.uid === undefined || w.derivedFromItem != null) return false;
    const it = objetSourceDeLArme(c, w);
    return it ? admis(it) : vise.nature === undefined && duGroupe(w) && !vise.deValeur && deLaMatiereVisee({ matiere: w.matiere }, vise.matiere, cat) && (vise.magique === undefined || estMagique(w, cat) === vise.magique);
  }).map((w): ObjetVise => ({ uid: w.uid!, label: dataLabel(w.label), lieu: 'tenu' }));
  const vus = new Set(tenus.map((o) => o.uid));
  const dOu = (lieu: 'surLui' | 'sac') => (it: ItemInstance): ObjetVise => ({ uid: it.uid, label: dataLabel(it.label), lieu });
  const portees = LOCALISATIONS_DE_COUP.flatMap((loc) => piecesPorteesA(c, loc));
  const portes = [...new Set([...portees, ...(brises ? (c.items ?? []).filter((it) => it.kind === 'armor' && it.equipped) : [])])].filter((it) => admis(it) && !vus.has(it.uid));
  for (const it of portes) vus.add(it.uid);
  const autres = vise.dans === 'tenus' ? [] : (c.items ?? []).filter((it) => admis(it) && !vus.has(it.uid)).sort((a, b) => valeurDeLObjet(b, cat) - valeurDeLObjet(a, cat));
  return [...tenus, ...portes.map(dOu('surLui')), ...autres.map(dOu('sac'))];
}

/** L'objet visé d'office parmi `objets` : l'armure dont la frappe `abat` la cible, sinon le premier. CRB 071 l.444 */
export const objetViseDOffice = (objets: readonly ObjetVise[], abat: boolean): ObjetVise | undefined =>
  (abat ? objets.find((o) => o.lieu === 'surLui') : undefined) ?? objets[0];

/** Détruit l'objet `uid` de `c` : une arme tenue tombe, une pièce d'armure ne protège plus. L'objet reste à l'inventaire,
 *  détruit. CRB 071 l.444 */
export function detruireLObjetVise(c: Combatant, uid: string, cat: Catalogue = catalogueDuProcessus()): FaitDObjet | null {
  const arme = c.weapons.find((w) => w.uid === uid);
  const it = arme ? objetSourceDeLArme(c, arme) : (c.items ?? []).find((i) => i.uid === uid);
  if (!arme && !it) return null;
  const objet = objetTenu(garanti(arme ?? it, uid, 'objet visé'));
  if (it) it.destroyed = true;
  if (arme) lacherLArme(c, arme, cat);
  else recomputeLoadout(c, cat);
  return faitDObjet(c, objet, 'brisee');
}

/** Les uids de tous les objets de `c` que retient `vise`, hors l'armure portée. VDM 11 l.507 */
export const objetsDissous = (c: Combatant, vise: FiltreDObjet, cat: Catalogue): string[] =>
  objetsVisables(c, vise, cat).flatMap((o) => (o.lieu === 'surLui' ? [] : [o.uid]));

/** Vide les contenants `uids` de `c` de ce qui n'est pas détruit : il tombe (`tombe`), quitte `c` et se rend, ou reste à `c`, en vrac.
 *  VDM 11 l.507 */
export function viderLesContenants(c: Combatant, uids: readonly string[], tombe: boolean, cat: Catalogue): ItemInstance[] {
  const contenu = (c.items ?? []).filter((it) => it.inside !== undefined && uids.includes(it.inside) && !uids.includes(it.uid));
  for (const it of contenu) it.inside = undefined;
  if (!tombe || !contenu.length) return [];
  c.items = c.items!.filter((it) => !contenu.includes(it));
  recomputeLoadout(c, cat);
  return contenu;
}

/** À la seule `lieu` si elle est dite : VDM 11 l.507. LDB 47 l.238 ; TOS 20 l.9 */
export function userLArmure(c: Combatant, visee: UsureDArmure, cat: Catalogue = catalogueDuProcessus(), exemplaire?: string, lieu?: HitLocation): FaitDObjet | null {
  const armure = armureAUser(c, visee, cat, exemplaire, lieu);
  if (!armure) return null;
  const { piece, loc } = armure;
  if (!piece) {
    userLePADuTrait(c, loc, cat, 'leather');
    return faitDObjet(c, { armure: loc }, 'usee');
  }
  const fait = subirLeDommage(c, piece, () => {
    if (!visee.entiere) return endommagerLaPieceA(c, piece, loc, cat);
    piece.usure = tableTotale(piece.locs ?? [], () => paDeLaPiece(piece, cat)); // CCF 06 l.21
    return faitDObjet(c, { armure: loc }, 'usee');
  }, cat);
  recomputeLoadout(c, cat);
  return fait;
}

/** L'exemplaire de `c` où poser l'effet durable `effet` de l'objet `id` : le premier porté, sinon le premier rangé, qui ne l'a
 *  pas encore. TOS 20 l.9 */
export function exemplaireSansEffet(c: Combatant, id: string, effet: EffetDurableId): ItemInstance | undefined {
  const libres = (c.items ?? []).filter((i) => i.trappingId === id && !i.destroyed && !i.effetsDurables?.includes(effet));
  return libres.find((i) => i.equipped) ?? libres[0];
}

/** Lève l'effet durable `effet` de l'exemplaire `it` ; l'avait-il ? TOS 20 l.9 */
export function leverDeLExemplaire(it: ItemInstance, effet: EffetDurableId): boolean {
  if (!it.effetsDurables?.includes(effet)) return false;
  const restants = it.effetsDurables.filter((e) => e !== effet);
  if (restants.length) it.effetsDurables = restants;
  else delete it.effetsDurables;
  return true;
}

/** Score de dégâts approximatif pour le tri (composante fixe ; « Spécial » → 0). */
export function damageScore(d?: WeaponDamageSpec): number {
  return d && 'flat' in d ? d.flat : 0;
}

/** Prépare les choix, quantités et valeurs des objets du profil avant leur remise. */
export function preparerLesObjetsDuCatalogue(
  dotations: readonly TrappingRef[],
  choix: ChoixDeDotation,
  rng: RNG,
  cat: Catalogue = catalogueDuProcessus(),
): DotationResolue[] {
  return resoudreLesDotations(resolveTrappingChoices(dotations, choix, cat).map(({ ref }) => ref).filter(estDotationDObjet), (de) => rollDice(de, rng)).objets;
}

/** Les dotations RÉSOLUES de `refs` (`resolveTrappingChoices`), `jet` rendant le total des dés d'une ref, dans cet ordre : le
 *  nombre de chaque objet, puis sa valeur ; les sommes d'argent ; le nombre de chaque mention, avec sa sorte
 *  d'établissement. LDB 05 l.572 ; EDO 11 l.19, l.44 */
export function resoudreLesDotations(refs: readonly TrappingRef[], jet: (de: DiceSpec, ref: TrappingRef) => number): { objets: DotationResolue[]; sommes: Money[]; mentions: MentionDuPorteur[] } {
  // Une spécialisation au choix laissée sans choix ne fait naître aucun objet. CRB 018 l.1385
  const comptes = refs.filter(estDotationDObjet).filter((dotation) => !dotation.choix).map((dotation) => ({
    dotation,
    ...(dotation.count === undefined ? {} : { n: compteDeLaDotation(dotation, (de) => jet(de, dotation)) }),
  }));
  const objets = comptes.map(({ dotation, ...compte }) => {
    const { id, spec, qualities, valeur, apparence } = dotation;
    return {
      ref: { id, ...(spec === undefined ? {} : { spec }), ...(qualities === undefined ? {} : { qualities }), ...(apparence === undefined ? {} : { apparence }) },
      ...compte,
      ...(valeur === undefined ? {} : { valeur: sommeTiree(valeur, (de) => jet(de, dotation)) }),
    };
  });
  const sommes = refs.filter(estDotationDArgent).map((s) => sommeTiree(s, (de) => jet(de, s)));
  const mentions = refs.filter(estMention).map((m): MentionDuPorteur => ({ nature: m.nature, label: m.label, ...(m.sorte ? { sorte: { id: m.sorte.id } } : {}), ...(m.contact ? { contact: { id: m.contact.id } } : {}), nombre: compteDeLaDotation(m, (de) => jet(de, m)) }));
  return { objets, sommes, mentions };
}

/** Une dotation d'objet à compte RÉSOLU : `n` absent, un objet, la munition à la taille de son paquet ; `valeur`, la
 *  valeur tirée de chaque objet (`ItemInstance.valeurDeMarche`). */
export interface DotationResolue {
  ref: Pick<ObjetDeCatalogue, 'id' | 'spec' | 'qualities' | 'apparence'>;
  n?: number;
  valeur?: Money;
}

/** L'inventaire de dotations à compte résolu, sans tirage : une ref `{id}` à stats devient un objet ; son `n`
 *  donne la quantité d'une munition, sinon autant d'objets, comme l'achat (`merchantFlow`). `idNeuf` forge
 *  l'uid de chaque objet (#2907). */
export function inventaireDesDotations(
  dotations: readonly DotationResolue[],
  idNeuf: FabriqueDId,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance[] {
  const items: ItemInstance[] = [];
  for (const { ref, n, valeur } of dotations) {
    const objet = (): ItemInstance | null => {
      const g = gabaritDeLaRef(ref, resolveTrapping, contexte, cat);
      return g ? { ...instanceDuGabarit(g, idNeuf('it')), ...(valeur ? { valeurDeMarche: { ...valeur } } : {}) } : null;
    };
    const it = objet();
    if (!it) continue;
    if (it.kind === 'ammo') {
      if (n != null) it.qty = n;
      items.push(it);
      continue;
    }
    items.push(it);
    for (let i = 1; i < (n ?? 1); i++) items.push(garanti(objet(), ref.id, 'unité de dotation'));
  }
  // LDB 63 l.60, l.74
  const holder = { items } as Combatant; // equipConflicts lit c.items (équipés au fil de l'eau)
  porterLesArmures(holder, items.filter(estUneArmureDuPorteur), cat);
  // LDB 61 l.21
  for (const it of items) if (it.kind !== 'armor' && sePorteAReception(it) && !equipConflicts(holder, it, cat).length) it.equipped = true;
  return items;
}

/** Armure portée sur soi, hors armure de monture. */
export const estUneArmureDuPorteur = (i: ItemInstance): boolean => i.kind === 'armor' && !itemCapability(i, 'armureDeMonture');

/** Porte chaque armure de `candidates` sans conflit de port chez `tenant` (`equipConflicts`), meilleure PA d'abord.
 *  LDB 63 l.60, l.74 */
function porterLesArmures(tenant: Pick<Combatant, 'items'>, candidates: readonly ItemInstance[], cat: Catalogue): void {
  for (const a of [...candidates].sort((x, y) => paDeLaPiece(y, cat) - paDeLaPiece(x, cat))) if (!equipConflicts(tenant, a, cat).length) a.equipped = true;
}

/** Dégâts de l'armure d'une pièce de PA `pa` née de la fonte de `pieces`. #4208 */
function usureDeLaFonte(pa: number, pieces: readonly ItemInstance[], cat: Catalogue): ItemInstance['usure'] {
  const usure: Partial<Record<HitLocation, number>> = {};
  for (const loc of LOCALISATIONS_DE_COUP) {
    const la = pieces.filter((p) => p.locs?.includes(loc));
    const perdus = la.some((p) => !armureUtilisableA(p, loc, cat)) ? pa + 1 : Math.min(pa, Math.max(0, ...la.map((p) => p.usure?.[loc] ?? 0)));
    if (perdus) usure[loc] = perdus;
  }
  return Object.keys(usure).length ? usure : undefined;
}

/** L'armure d'une pièce `id` qui fond `fondues` sous l'uid de `reprise` (`fondues[0]`) : les qualités qu'aucune pièce
 *  de son livre ne porte à leur type (`qualitesDesPiecesDuLivre`), ni la fiche d'une pièce propre à une règle,
 *  l'état d'identification d'une pièce non identifiée. LDB 63 l.97 ; ADE3 26 l.8-33 ; #4208 */
function armureDeLaFonte(id: string, fondues: readonly [ItemInstance, ...ItemInstance[]], cat: Catalogue): ItemInstance {
  const [reprise] = fondues;
  const bande = instanceDuGabarit(garanti(gabaritDObjet(id, undefined, undefined, cat), id, 'armure d’une pièce'), reprise.uid);
  const livre = garanti(entreeDe('trappings', id, cat), id, 'armure d’une pièce').source.book;
  const qualites = new Set(bande.qualities.map((q) => q.id));
  for (const p of fondues) {
    const communes = qualitesDesPiecesDuLivre(livre, p.subType, cat);
    const fiche = entreeDuCoeurDe('trappings', p.trappingId, cat);
    const imprimees = fiche?.gatedByRule ? qualitesImprimees(fiche) : undefined;
    for (const q of p.qualities) if (!qualites.has(q.id) && !communes.has(q.id) && !imprimees?.has(q.id)) {
      qualites.add(q.id);
      bande.qualities.push({ ...q });
    }
  }
  const usure = usureDeLaFonte(paDeLaPiece(bande, cat), fondues, cat);
  const { sizeFor } = reprise;
  const inconnue = fondues.find((p) => p.identified === false);
  const resultat: ItemInstance = {
    ...bande,
    equipped: fondues.some((p) => p.equipped),
    ...(reprise.inside ? { inside: reprise.inside } : {}),
    ...(reprise.source ? { source: reprise.source } : {}),
    ...(reprise.possessionDeDepart && fondues.every((p) => p.possessionDeDepart === reprise.possessionDeDepart) ? { possessionDeDepart: reprise.possessionDeDepart } : {}),
    ...(reprise.teinte ? { teinte: reprise.teinte } : {}),
    ...(sizeFor ? { sizeFor } : {}),
    ...(reprise.mesures ? { mesures: reprise.mesures } : {}),
    ...(usure ? { usure } : {}),
    ...(inconnue ? { identified: false } : {}),
    ...(inconnue?.magicKnown ? { magicKnown: true } : {}),
    ...(inconnue?.detectTriedBy ? { detectTriedBy: [...inconnue.detectTriedBy] } : {}),
    ...(inconnue?.appraiseTriedDay != null ? { appraiseTriedDay: inconnue.appraiseTriedDay } : {}),
    ...(inconnue?.suspectedQualities ? { suspectedQualities: [...inconnue.suspectedQualities] } : {}),
  };
  if (reprise.apparence) choisirApparenceDObjet(resultat, reprise.apparence, trappingDuCoeurDuCatalogue(cat), cat);
  return resultat;
}

/** Les objets `items`, chaque pièce d'armure fondue dans une armure d'une pièce de sa Taille qui peut l'absorber (`bandesDe`) : pour
 *  chaque objet, celle qui remplace le plus des types d'armure du porteur, à égalité la plus petite. Le kit compte la
 *  première armure d'une pièce de chaque id, portée d'abord, qui reste la reprise de sa fonte et peut fondre dans une plus
 *  grande ; les autres restent à part. Même référence sans pièce à fondre. LDB 63 l.95-103 ; CRB 087 l.89 ;
 *  CRB 087 l.56 ; #4208 ; #4091 */
function fondreLesArmures(items: ItemInstance[], cat: Catalogue): ItemInstance[] {
  const premiere = (l: readonly ItemInstance[]): ItemInstance => l.find((i) => i.equipped) ?? l[0];
  const estUneBande = (i: ItemInstance): boolean => !!i.trappingId && !!entreeDe('trappings', i.trappingId, cat)?.remplace;
  // Seules des pièces d'une même Taille et des mêmes mesures fondent ensemble. ADE II 02 l.751 ; CRB 087 l.56 ; #4091 ;
  // ADE3 22 l.11-33
  const cle = (id: string, i: ItemInstance): string =>
    `${id}|${i.sizeFor ?? ''}|${i.mesures && tableDEssayage(i, cat) ? jsonCanonique(i.mesures) : ''}`;
  const bandesDuKit = new Map<string, ItemInstance>();
  for (const i of items) if (estUneBande(i) && !bandesDuKit.has(cle(i.trappingId!, i))) bandesDuKit.set(cle(i.trappingId!, i), premiere(items.filter((x) => !!x.trappingId && cle(x.trappingId, x) === cle(i.trappingId!, i))));
  const membres = items.flatMap((it) => {
    const bandes = it.trappingId ? bandesDe(it.trappingId, cat) : [];
    return bandes.length && (!estUneBande(it) || bandesDuKit.get(cle(it.trappingId!, it)) === it) ? [{ it, bandes }] : [];
  });
  const types = new Set(membres.flatMap(({ it }) => typesDArmure(it, cat)));
  const couverts = (b: TrappingData): number => (b.remplace as readonly string[]).filter((t) => types.has(t)).length;
  const pieces = new Map<string, ItemInstance[]>();
  for (const { it, bandes } of membres) {
    const meilleure = bandes.reduce((m, b) => (couverts(b) > couverts(m) ? b : m));
    if (meilleure.id !== it.trappingId) pieces.set(cle(meilleure.id, it), [...(pieces.get(cle(meilleure.id, it)) ?? []), it]);
  }
  if (!pieces.size) return items;
  const remplacees = new Map<string, ItemInstance>();
  const fondues = new Set<string>();
  for (const [cleDeFonte, liste] of pieces) {
    const reprise = bandesDuKit.get(cleDeFonte) ?? premiere(liste);
    const id = cleDeFonte.slice(0, cleDeFonte.indexOf('|'));
    const fonte: [ItemInstance, ...ItemInstance[]] = [reprise, ...liste.filter((p) => p !== reprise)];
    remplacees.set(reprise.uid, armureDeLaFonte(id, fonte, cat));
    for (const p of fonte) fondues.add(p.uid);
  }
  return items.flatMap((i) => remplacees.get(i.uid) ?? (fondues.has(i.uid) ? [] : [i]));
}

/** La pièce d'armure `it` sous la fiche en vigueur : PA, Encombrement, pénalités de port et Qualités imprimées, celles que
 *  la fiche n'imprime sous aucune règle gardées, et ses Dégâts sous ces PA (`usureDeLaFonte`). Même référence quand rien ne
 *  change. LDB 63 l.21 ; ADE3 26 l.5-33 */
function armureEnVigueur(it: ItemInstance, cat: Catalogue): ItemInstance {
  const fiche = it.kind === 'armor' ? entreeDuCoeurDe('trappings', it.trappingId, cat) : undefined;
  if (!fiche?.variants?.some((v) => v.when.rule)) return it;
  const { pa, enc, penalitesDePort, qualities } = gabaritDuCatalogue(garanti(entreeDe('trappings', fiche.id, cat), fiche.id, 'fiche d’armure'));
  const imprimees = qualitesImprimees(fiche);
  const portees = new Set(it.qualities.filter((q) => imprimees.has(q.id)).map((q) => q.id));
  const memesQualites = portees.size === qualities.length && qualities.every((q) => portees.has(q.id));
  if (it.pa === pa && it.enc === enc && memesQualites && memeJsonCanonique(it.penalitesDePort ?? [], penalitesDePort ?? [])) return it;
  const neuve: ItemInstance = {
    ...it, pa, enc, penalitesDePort,
    ...(memesQualites ? {} : { qualities: [...qualities, ...it.qualities.filter((q) => !imprimees.has(q.id))] }),
  };
  const paNeuve = paDeLaPiece(neuve, cat);
  return paDeLaPiece(it, cat) === paNeuve ? neuve : { ...neuve, usure: usureDeLaFonte(paNeuve, [{ ...it, destroyed: undefined }], cat) };
}

/** Les objets `items`, leurs armures sous les règles en vigueur : chaque pièce sous sa fiche (`armureEnVigueur`), les pièces
 *  fondues dans leur armure d'une pièce (`fondreLesArmures`), et les armures portées reportées (`porterLesArmures`) quand
 *  deux ne se superposent plus. Idempotente ; même référence quand rien ne change. LDB 63 l.60, l.74, l.95-103 ;
 *  ADE3 25 l.52-64 ; ADE3 26 l.5-33 */
export function armuresSousLesRegles(items: ItemInstance[], cat: Catalogue = catalogueDuProcessus()): ItemInstance[] {
  const auMonde = objetsAuMonde({ items });
  if (auMonde.length < items.length) {
    const sous = armuresSousLesRegles(auMonde, cat);
    return sous === auMonde ? items : [...sous, ...items.filter((i) => i.horsDuMonde)];
  }
  const enVigueur = items.map((i) => armureEnVigueur(i, cat));
  const fondues = fondreLesArmures(enVigueur.some((it, k) => it !== items[k]) ? enVigueur : items, cat);
  const portees = new Set(fondues.filter((i) => i.equipped && estUneArmureDuPorteur(i)));
  if (![...portees].some((p) => equipConflicts({ items: fondues }, p, cat).length)) return fondues;
  const resultat = fondues.map((i) => (portees.has(i) && !refusDOter(i, cat) ? { ...i, equipped: false } : i));
  porterLesArmures({ items: resultat }, resultat.filter((_, k) => portees.has(fondues[k])), cat);
  return resultat;
}

/** Famille générique de munitions. LDB 14 l.142 ; LDB 62 l.74-76, l.99, l.101, l.106-131. */
export function ammoFamily(subType: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string {
  const s = subType ?? ''; // `subType` = id de Groupe
  if (groupeLance(s, cat) || s === 'entraves') return '';
  if (groupeAPoudre(s, cat)) return 'poudre-ingenierie';
  // AA 10 l.150 ; MDG 12 l.412-426
  if (groupeDeSiege(s, cat) || s === 'munition-de-siege') return 'artillerie';
  return s;
}

/** Libellé JOUEUR de la munition attendue par une arme à distance (hint d'achat/chargement quand le
 *  carquois du tireur ET le coffre du poste sont vides) : la munition REPRÉSENTATIVE de l'ARME
 *  (`defaultAmmo`, résolu par id) si connue, sinon celle de la famille générique (`ammoFamily`) —
 *  `armes-de-siege` seul ne discrimine pas pierrier/canon/baliste/mortier (MDG 12 l.412-426), d'où le
 *  besoin du `defaultAmmo` par arme. Affichage FR pur (aide de saisie), jamais un id de logique. */
export function ammoFamilyLabel(
  resolveTrapping: TrappingResolver,
  subType: string | undefined = undefined,
  defaultAmmo: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): NomDeDonnee {
  if (defaultAmmo) {
    const label = resolveTrapping(defaultAmmo)?.label;
    if (label) return dataLabel(label);
  }
  let cle: MsgKey;
  switch (ammoFamily(subType, cat)) {
    case 'artillerie': cle = 'ammo.artillerie'; break;
    case 'poudre-ingenierie': cle = 'ammo.poudreIngenierie'; break;
    case 'arc': cle = 'ammo.arc'; break;
    case 'arbalete': cle = 'ammo.arbalete'; break;
    case 'fronde': cle = 'ammo.fronde'; break;
    default: cle = 'ammo.generic';
  }
  // eslint-disable-next-line murs/marques -- #6853 : minteur de `NomDeDonnee` — le libellé de la famille de munition.
  return t(cle) as NomDeDonnee;
}

type ArmePourMunitions = Pick<Weapon, 'trappingId' | 'subType' | 'defaultAmmo'>;

function munitionsDeLArme(resolveTrapping: TrappingResolver, arme: ArmePourMunitions, cat: Catalogue): readonly string[] | string {
  const fiche = groupeDeSiege(arme.subType, cat)
    ? entreeDe('siegeEngines', arme.trappingId, cat)
    : ficheDObjetPorte(arme, resolveTrapping);
  return fiche?.munitions ?? ammoFamily(arme.subType, cat);
}

/** Libellé du projectile requis au tir, ou `undefined` pour une arme qui s'utilise seule. */
export function libelleMunitionRequise(
  resolveTrapping: TrappingResolver,
  arme: ArmePourMunitions,
  cat: Catalogue = catalogueDuProcessus(),
): NomDeDonnee | undefined {
  const munitions = munitionsDeLArme(resolveTrapping, arme, cat);
  if (!munitions.length) return undefined;
  return ammoFamilyLabel(resolveTrapping, arme.subType, typeof munitions === 'string' ? arme.defaultAmmo : munitions[0], cat);
}

/** LDB 62 l.129-131 ; AA 10 l.150, l.198-221 ; #4360 */
const munitionsReservees = memoParIdentite((cat: Catalogue) =>
  new Set<string>([...collectionDuCatalogue('trappings', cat), ...collectionDuCatalogue('siegeEngines', cat)]
    .flatMap((arme) => arme.munitions ?? [])),
);

/** LDB 62 l.131 · AA 08 l.517, l.521, l.534 · AA 10 l.150 · MDG 12 l.412-426 · ADE II 02 l.686-687, l.712, l.720 · #4360 */
export function chargeLArme(
  resolveTrapping: TrappingResolver,
  munition: { trappingId?: string; subType?: string },
  arme: ArmePourMunitions,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const munitions = munitionsDeLArme(resolveTrapping, arme, cat);
  if (typeof munitions !== 'string' && (!munitions.length || munitions.some((id) => id === munition.trappingId))) return munitions.length > 0;
  const famille = ammoFamily(arme.subType, cat);
  if (!famille || ammoFamily(munition.subType, cat) !== famille) return false;
  if (entreeDe('trappings', munition.trappingId, cat)?.qualitesHorsArme) return true; // ADE I 08 l.99
  return typeof munitions === 'string' && !munitionsReservees(cat).has(munition.trappingId ?? '');
}

/** Les munitions du coffre d'une pièce montée qu'elle ne charge pas. MDG 12 l.412-426 */
export function munitionsRefusees(piece: Pick<AuthoredShipPoste, 'engin' | 'ammo'>, cat: Catalogue): string[] {
  const objetDe = (id: string) => entreeDe('trappings', id, cat);
  const arme = { trappingId: piece.engin.id, subType: entreeDe('siegeEngines', piece.engin.id, cat)?.subType?.id };
  return Object.keys(piece.ammo ?? {}).filter((id) => !chargeLArme(objetDe, { trappingId: id, subType: objetDe(id)?.subType?.id }, arme, cat));
}

/** Ce que la munition donne à une arme de sa famille qui ne la nomme pas (`TrappingData.qualitesHorsArme`). ADE I 08 l.99 */
function qualitesHorsArme(munition: { trappingId?: string }, arme: ArmePourMunitions, cat: Catalogue): QualityInstance[] {
  const qualites = entreeDe('trappings', munition.trappingId, cat)?.qualitesHorsArme;
  if (!qualites || arme.defaultAmmo === munition.trappingId) return [];
  return entreeDe('trappings', arme.trappingId, cat)?.munitions?.some((id) => id === munition.trappingId) ? [] : qualites.map(qualityInstance);
}

/** Munitions disponibles : le coffre de la pièce servie, puis l'inventaire du porteur. MDG 12 l.412-426 */
function munitionsDisponibles(c: Combatant, weapon: Weapon): ItemInstance[] {
  if (weapon.type !== 'distance') return [];
  const poste = c.mannedPoste;
  const coffre = poste?.item.uid === weapon.uid ? poste?.ammo ?? [] : [];
  return [...coffre, ...(c.items ?? [])].filter((i) => i.kind === 'ammo' && (i.qty ?? 0) > 0);
}

/** Munitions disponibles qui chargent cette arme (`chargeLArme`). */
export function compatibleAmmo(resolveTrapping: TrappingResolver, c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): ItemInstance[] {
  return munitionsDisponibles(c, weapon).filter((i) => chargeLArme(resolveTrapping, i, weapon, cat));
}

// Les LECTEURS du cycle de charge (`loadRegister`/`weaponLoaded`/`reloadProgressOf`) vivent dans le module
// FEUILLE `engine/weaponLoad` (aucune dépendance) ; ce fichier porte les ÉCRIVAINS ci-dessous.

/** Munition CHOISIE pour le PROCHAIN chargement de CETTE arme : le choix porté par l'arme (`weapon.ammoUid`,
 *  hotbar) s'il est compatible, sinon la sélection PERSISTANTE du poste servi (`poste.ammoUid`, fiche du
 *  navire — MDG 12 : boulet/mitraille), sinon la 1re compatible qui ne lui donne rien d'étranger (`qualitesHorsArme`). PUR (inventaire/famille). Ce qui part au
 *  coup suivant, ce n'est PAS ce choix mais la munition CAPTURÉE (`loadedAmmo`). `undefined` = pas de munition. */
export function selectedAmmo(
  resolveTrapping: TrappingResolver,
  c: Combatant,
  weapon: Weapon,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | undefined {
  const compat = compatibleAmmo(resolveTrapping, c, weapon, cat);
  const reg = loadRegister(c, weapon);
  const poste = c.mannedPoste;
  const posteUid = poste && poste.item.uid === weapon.uid ? poste.ammoUid : undefined;
  return compat.find((a) => a.uid === reg.ammoUid) ?? compat.find((a) => a.uid === posteUid) ?? compat.find((a) => !qualitesHorsArme(a, weapon, cat).length);
}

/** Munition RÉELLEMENT dans l'arme — celle que le tir consomme et qui augmente le coup (`weaponWithAmmo`,
 *  bandes de portée). Capturée au chargement par `loadWeapon` (PROPRIÉTAIRE UNIQUE de `loadedAmmoUid`).
 *  `docs/plans/2026-08-16-hud-combat.md` §1.
 *  La capture reste le coup courant tant que sa pile est disponible. La compatibilité gouverne le prochain
 *  chargement. Sans cycle de chargement, sans capture ou si sa pile a disparu, le choix courant vaut coup. */
export function loadedAmmo(
  resolveTrapping: TrappingResolver,
  c: Combatant,
  weapon: Weapon,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | undefined {
  const uid = (weapon.reload ?? 0) > 0 ? loadRegister(c, weapon).loadedAmmoUid : undefined;
  const capture = uid !== undefined ? munitionsDisponibles(c, weapon).find((munition) => munition.uid === uid) : undefined;
  return capture ?? selectedAmmo(resolveTrapping, c, weapon, cat);
}

/** Portée de TIR de l'arme `w` aux mains de `c` (mètres) : sa munition chargée (`loadedAmmo`) et le BF
 *  courant du tireur (paresseux). SOURCE UNIQUE des sites de combat (bandes, gates, IA, rendu). LDB 62. */
export function porteeDeTir(resolveTrapping: TrappingResolver, c: Combatant, w: Weapon, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (w.porteeDuBonus) return bonus(effectiveChar(c, w.porteeDuBonus, cat));
  return effectiveWeaponRange(w, loadedAmmo(resolveTrapping, c, w, cat)?.ammoRangeMod, () => bonusDeForce(c, cat));
}

/** CHARGE une arme : pose ENSEMBLE, DANS SON REGISTRE, l'état de charge (`loaded`, `reloadProgress`,
 *  `chambered`) et la munition CAPTURÉE (`loadedAmmoUid`). PROPRIÉTAIRE UNIQUE de la pose : fin de rechargement
 *  (joueur ET IA), début de combat, spawn, prise d'une pièce. Mute en place. LDB 62 l.229, l.231, l.335 ; CRB 086 l.264-266 */
export function loadWeapon(
  resolveTrapping: TrappingResolver,
  c: Combatant,
  weapon: Weapon | undefined = undefined,
  poste: ShipPoste | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): void {
  if (!weapon && !poste) return;
  // Munition capturée : celle choisie pour CETTE arme ; pour une pièce dont l'arme n'est pas résolue
  // (équipage sans arme dérivée), la sélection persistante de la pièce fait foi (MDG 12).
  const munition = weapon && selectedAmmo(resolveTrapping, c, weapon, cat);
  const captured = weapon ? munition?.uid : poste?.ammoUid;
  const reg: WeaponLoadState = poste ?? loadRegister(c, weapon!, 'ecriture');
  reg.loaded = true;
  reg.reloadProgress = 0;
  reg.degagement = undefined;
  reg.atoutEntame = undefined;
  reg.minuterie = undefined;
  reg.loadedAmmoUid = captured;
  if (weapon) reg.chambered = magazineSize(munition ? weaponWithAmmo(weapon, munition, cat) : weapon, cat); // LDB 62 l.229, l.231 ; TOS 19 l.50
}

/** La Recharge atteinte de `weapon` de `c` : un tir de plus au chargeur d'une Salve, le plein de toute autre (`loadWeapon`).
 *  Mute en place. AA 10 l.195 ; DPG 24 l.17 ; EW 19 l.34 */
export function acheverLaRecharge(resolveTrapping: TrappingResolver, c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): void {
  const restants = weaponLoaded(c, weapon) ? loadRegister(c, weapon).chambered ?? 0 : 0;
  loadWeapon(resolveTrapping, c, weapon, undefined, cat);
  const reg = loadRegister(c, weapon, 'ecriture');
  if (reg.chambered !== undefined && qualiteACapacite(weapon, 'salvo', cat)) reg.chambered = Math.min(reg.chambered, restants + 1);
}

/** Un coup resté en chambre : `weapon` de `c` garde sa charge, un tir de plus que son chargeur entamé, et la `munition` qu'il
 *  a décomptée revient là où elle vivait, tirée au coup suivant. Mute en place. DPG 27 l.17 */
export function garderLeCoup(
  resolveTrapping: TrappingResolver, c: Combatant, weapon: Weapon, munition: ItemInstance | undefined, cat: Catalogue = catalogueDuProcessus(),
): void {
  const restants = loadRegister(c, weapon).chambered ?? 0;
  if (munition) {
    const pile = munitionsDisponibles(c, weapon).find((i) => i.uid === munition.uid);
    if (pile) pile.qty = (pile.qty ?? 0) + (munition.qty ?? 1);
    else if (c.mannedPoste?.item.uid === weapon.uid) c.mannedPoste!.ammo = [...(c.mannedPoste!.ammo ?? []), { ...munition }];
    else c.items = [...(c.items ?? []), { ...munition }];
  }
  loadWeapon(resolveTrapping, c, weapon, undefined, cat);
  const reg = loadRegister(c, weapon, 'ecriture');
  if (munition) reg.loadedAmmoUid = munition.uid;
  if (reg.chambered !== undefined) reg.chambered = restants + 1;
}

/** Entrée en rencontre : CHARGE chaque arme à distance de `c`, tenue ou rangée (`armesRangees`). Une arme servie en
 *  poste n'en est pas : sa pièce suit `serveChef`. Mute en place. #6095 */
export function chargerLesArmesDuCombattant(
  resolveTrapping: TrappingResolver,
  c: Combatant,
  cat: Catalogue = catalogueDuProcessus(),
): void {
  for (const arme of [...c.weapons, ...armesRangees(c, cat)]) {
    if (arme.type === 'distance') loadWeapon(resolveTrapping, c, arme, undefined, cat);
  }
}

/** DÉCHARGE une arme : efface ENSEMBLE, DANS SON REGISTRE, l'état de charge et la munition capturée.
 *  PROPRIÉTAIRE UNIQUE de l'effacement : coup parti, bordée, bascule de munition sur une arme chargée
 *  (`docs/plans/2026-08-16-hud-combat.md` §1). `poste` fourni SANS arme = décharge de la seule pièce (bordée).
 *  Aucune munition n'est détruite : le décompte du stock n'a lieu qu'au tir (`consumeAmmo`). `degagement` : les Actions qui
 *  la rechargent à la place de sa Recharge (DPG 27 l.16). Mute en place. */
export function unloadWeapon(c?: Combatant, weapon?: Weapon, poste?: ShipPoste, degagement?: number): void {
  const regs: WeaponLoadState[] = [];
  if (poste) regs.push(poste);
  if (c && weapon) {
    const reg = loadRegister(c, weapon, 'ecriture');
    if (reg !== poste) regs.push(reg);
  }
  for (const reg of regs) {
    reg.loaded = false;
    reg.reloadProgress = 0;
    reg.degagement = degagement;
    reg.loadedAmmoUid = undefined;
    reg.chambered = undefined; // LDB 62 l.229, l.231
    reg.atoutEntame = undefined;
    reg.minuterie = undefined;
  }
}

/** Écrivain UNIQUE du cumul du rechargement de CETTE arme (`reloadProgressOf`), DANS son registre (pièce servie, objet
 *  possédé ou instance d'arme) ; `poste` = pièce visée explicitement, seule écrite sans arme résolue. Mute en place.
 *  LDB 62 l.335 ; CRB 086 l.296 */
export function setReloadProgress(c: Combatant | undefined, weapon: Weapon | undefined, dr: number, poste?: ShipPoste): void {
  const reg: WeaponLoadState | undefined = poste ?? (c && weapon ? loadRegister(c, weapon, 'ecriture') : undefined);
  if (reg) reg.reloadProgress = Math.max(0, dr);
}

/** Choisit `uid` pour munition de `weapon` (ou de la pièce `poste`) ; rend vrai quand le coup chargé n'est plus celui
 *  choisi, l'arme à décharger par l'appelant. LDB 62 l.335 ; MDG 12 l.412-426 ; `docs/plans/2026-08-16-hud-combat.md` §1. */
export function choisirLaMunition(
  resolveTrapping: TrappingResolver,
  c: Combatant | undefined,
  weapon: Weapon | undefined,
  uid: string | undefined,
  poste: ShipPoste | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const arme = c && weapon ? { c, weapon } : undefined;
  const reg: WeaponLoadState | undefined = poste ?? (arme ? loadRegister(arme.c, arme.weapon, 'ecriture') : undefined);
  if (!reg) return false;
  const chargee = !reg.minuterie && (arme ? chambrePleine(arme.c, arme.weapon) : reg.loaded !== false);
  const coup = arme ? loadedAmmo(resolveTrapping, arme.c, arme.weapon, cat)?.uid : reg.loadedAmmoUid ?? reg.ammoUid;
  reg.ammoUid = uid;
  return chargee && coup !== uid;
}

/** LDB 62 l.229, l.231 */
export function spendChamberedRound(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  const mag = magazineSize(weapon, cat);
  if (mag == null) return false; // pas de chargeur : un coup = l'arme est vide
  const reg = loadRegister(c, weapon, 'ecriture');
  reg.chambered = (reg.chambered ?? mag) - 1;
  const entame = reg.chambered > 0;
  reg.atoutEntame = entame && !weapon.atoutsPayants ? weapon.atoutOptionnel : undefined;
  return entame;
}

/** CONSOMME les `unites` tirées d'une munition LÀ OÙ ELLE VIT : le stock du poste servi (`mannedPoste.ammo`), décrémenté et vidé à 0, ou
 *  l'inventaire du tireur, par `retirerLesUnites`, son fait dit dans `a` sous `source` — source unique du décrément (tir
 *  individuel ET bordée). */
export function consumeAmmo(c: Combatant, used: ItemInstance, a: Applique, source: SourceDuFait, cat: Catalogue, unites = 1): void {
  if ((used.qty ?? 0) <= 0) return;
  const poste = c.mannedPoste;
  if (!poste?.ammo?.some((i) => i.uid === used.uid)) return void retirerLesUnites(c, { [used.uid]: unites }, a, source, cat);
  used.qty = (used.qty ?? 0) - unites;
  if (used.qty <= 0) poste.ammo = poste.ammo.filter((i) => i.uid !== used.uid);
}

/** Arme à distance « augmentée » par la munition tirée : Dégâts combinés (flats additionnés, BF si l'un
 *  l'utilise ; arme à Dégâts « – » : ceux de la munition, AA 10 l.192) et Atouts fusionnés (ex. Empaleuse
 *  de la Flèche). Qualité de la munition : majorée, l'Indice de l'arme + `majoration`, 1 au moins (`majoration` si l'arme ne
 *  l'a pas, rien d'une négative : VDM 03 l.718) ; à Indice, il remplace celui de l'arme ; sans Indice, ajoutée si l'arme ne l'a pas. #4346 ; #4361 ;
 *  `reload` se redérive de la Recharge fusionnée. Les retraits de la munition (`removedQualities`) s'ajoutent à ceux de
 *  l'arme ; un Atout payant ne vaut que choisi (`atoutChoisi`). LDB 62 l.123, l.335 ; AA 08 l.496-497 ; ADE I 08 l.80,
 *  l.99 ; DPG 25 l.64 */
export function weaponWithAmmo(weapon: Weapon, munition: ItemInstance, cat: Catalogue = catalogueDuProcessus(), atoutChoisi: string | undefined = undefined): Weapon {
  const ammo = sansMagieEndormie(objetAuProfilEffectif(munition, cat), cat);
  const payants = ammo.qualities.filter((q) => entreeDe('trappings', munition.trappingId, cat)?.atoutsPayants?.some((id) => id === q.id));
  const retenu = payants.find((q) => q.id === atoutChoisi);
  const w = weapon.damage;
  const a = ammo.damage;
  const qualities: QualityInstance[] = weapon.qualities.map((q) => ({ ...q }));
  for (const q of [...ammo.qualities, ...qualitesHorsArme(munition, weapon, cat)]) {
    if (payants.includes(q) && q !== retenu) continue;
    const i = qualities.findIndex((x) => x.id === q.id && x.arg === q.arg);
    const deLArme = i < 0 ? undefined : qualities[i];
    if (q.majoration != null && q.majoration < 0 && !deLArme) continue;
    const fusionnee: QualityInstance = q.majoration != null ? { id: q.id, value: Math.max(1, (deLArme?.value ?? 0) + q.majoration) }
      : q.value != null ? { ...q }
        : deLArme ?? { ...q };
    if (i < 0) qualities.push(fusionnee);
    else qualities[i] = fusionnee;
  }
  const damage: WeaponDamageSpec = 'flat' in w
    ? { plusBF: w.plusBF || (a != null && 'plusBF' in a && a.plusBF), flat: w.flat + (a != null && 'flat' in a ? a.flat : 0), ...(w.talentsInclus ? { talentsInclus: w.talentsInclus } : {}) }
    : 'aucun' in w ? (a ?? w) : w; // arme « Spécial » (literal) → inchangée
  const fusionnee: Weapon = {
    ...weapon, damage, qualities,
    ...(munition.trappingId !== undefined ? { munition: munition.trappingId } : {}),
    ...(ammo.removedQualities ? { removedQualities: [...new Set([...(weapon.removedQualities ?? []), ...ammo.removedQualities])] } : {}),
    ...(ammo.onHitEffects ? { onHitEffects: [...(weapon.onHitEffects ?? []), ...ammo.onHitEffects] } : {}),
    ...(payants.length ? { atoutsPayants: payants, atoutOptionnel: retenu?.id ?? SANS_ATOUT } : {}),
  };
  return { ...fusionnee, reload: qualityIndice(fusionnee, 'recharge', cat) ?? 0 };
}
