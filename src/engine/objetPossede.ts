/** L’objet possédé, son enchantement et l’arme qu’il porte. */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { HitLocation } from './localisations';
import type { WeaponLoadState } from './weaponLoad';
import type { ConsumableDuration } from './consumables';
import type { ProprietesIntrinsequesDObjet, ProprietesIntrinsequesDArme } from './items/arme';
import type { RangeeDe } from './ruleRefs';
import type { ArmourBypass } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Id } from '../data/schemas/grammaire/ref';
import type { EssaiDArmure } from '../data/schemas/grammaire/valeurs/armure';
import type { EffetDurableId } from '../data/schemas/grammaire/valeurs/enums';
import type { Conservation, EtatDeRecolte } from './harvest';
import type { CharKey, CirconstanceDuTest } from './difficultes';
import type { EffectSource } from './lignesDeModificateur';

/** Spécification STRUCTURÉE des Dégâts d'arme (LDB 62). La présence du token `BF` (Bonus de Force) est
 *  PORTEUSE de sens — exprimée explicitement par `plusBF`, jamais par accident de chaîne. `flat` DÉJÀ
 *  résolu (négatif autorisé : Indice −2). `bare` : « +BF » NU (Tentacule/Piétinement) ≠ « +BF+0 ». `bfInclus` : `flat` est un Indice qui
 *  inclut déjà le BF du porteur (`TraitData.bfInclus`), sa part passive s'y ajoute (`effectiveWeaponDamage`). `talentsInclus` :
 *  ce que `flat` compte déjà des Dégâts en plus des Talents (`TraitInstance.talentsInclus`), lu par `talentDamageBonus`.
 *  `literal` = escape hatch pour les Dégâts non chiffrables (« Spécial »). Affichage dérivé par
 *  `damageString` ; remplace la chaîne « +BF+4 » re-parsée par regex au runtime. */
export type WeaponDamageSpec =
  | { literal: string }
  /** Dégâts « – » imprimés : une touche sans prise (`SansPrise` 'sans-degats'). LDB 62 l.76 ; AA 78 l.56 ; #4202. */
  | { aucun: true }
  | { plusBF: boolean; flat: number; bare?: true; bfInclus?: true; talentsInclus?: number };

/** Portée d'arme à distance (LDB 62) : `number` = mètres FIXES (arc/arbalète/arme à feu) ; `{ bf }` =
 *  Bonus de Force × `bf` mètres (armes de JET — javelot/couteau de lancer/bombe…). Résolue À L'USAGE
 *  avec le BF du porteur (`effectiveRange`, MIROIR de `effectiveWeaponDamage` pour les Dégâts) : stockée
 *  telle quelle sur `Weapon`/`ItemInstance`/`TrappingData`, JAMAIS pré-résolue — un changement de Force
 *  en combat met la Portée à jour, exactement comme les Dégâts `+BF`. */
export type WeaponRangeSpec = number | { bf: number };

/** Modificateur de Portée d'une MUNITION sur la Portée de l'arme de tir (LDB 62, colonne « Portée ») :
 *  `{ facteur }` = fraction de la Portée de l'arme (« Moitié de l'arme » → `{facteur:0.5}`, « Quart » → `0.25`) ;
 *  `{ add }` = ± mètres (« +50 »/« -10 »). Appliqué à l'usage par `applyAmmoMod` quand la munition est
 *  SÉLECTIONNÉE pour le tir. « Comme l'arme » = AUCUN modificateur (absent/null → Portée de l'arme inchangée). */
export type AmmoRangeMod = { facteur: number } | { add: number };

/** Bande de portée d'un tir — id STABLE d'une rangée de la règle `portee-d-une-arme`, du plus proche au plus
 *  loin ; plafonds et modificateurs vivent dans sa fiche (`engine/reglesChiffrees.ts`). Réutilisé par
 *  `Weapon.minRangeBand` (PORTÉE MINIMALE d'une machine de guerre, ADE II 29 l.142/144). */
export type RangeBandId = RangeeDe<'portee-d-une-arme'>;

type CreationDuRituel = NonNullable<Extract<GameOp, { op: 'naitreLeFamilier' }>['creation']>;

/** Ce que les choix d'un Rituel fixent de ses effets, que retient l'écrit où il s'inscrit : sa sorte, le Domaine et les Traits de ce qu'il crée, la
 *  créature qu'il nomme (`creatures.json`) et son NI, la fiche de son familier. VDM 12 l.86-133, l.147-173, l.207, l.260 ; VDM 74 l.52-56 */
export interface RituelEcrit {
  sorte?: string;
  domaine?: CreationDuRituel['domain']['id'];
  traits?: CreationDuRituel['traits'];
  creature?: string;
  cn?: number;
  familier?: { creature?: CreationDuRituel['creature']['id'] };
}

/** L'issue d'un défaut de rune. DPG 33 l.57-60 */
export type IssueDeDefaut = import('zod').z.output<typeof import('../data/schemas/grammaire/fabrication').issueDeDefautSchema>;

/** Le défaut d'une rune. DPG 33 l.49-60 */
export type DefautDeRune = import('zod').z.output<typeof import('../data/schemas/grammaire/fabrication').defautDeRuneSchema>;

/** Pourquoi une rune dort : la règle, puis l'objet plus ancien qui l'éteint et son porteur, par leurs noms ; ou son défaut
 *  (`capricieuse`), `aUsage` quand son porteur n'a plus la Chance de l'user. DPG 33 l.37, l.43, l.60 */
export type SommeilDeRune = { motif: 'orgueil' | 'jalousie'; objet: string; porteur?: string } | { motif: 'capricieuse'; aUsage?: true };

/** Le graveur d'une rune (id), et la phrase qu'il lui a fait retenir. DPG 34 l.271 */
export interface GravureDeRune { par: string; phrase?: string }

/** Atout/Défaut d'arme ou d'armure PORTÉ par un objet/arme au runtime. Forme STRUCTURÉE (id stable du
 *  registre + Indice et argument éventuels) — miroir runtime de `QualityRef` de la donnée, sans l'aplatissement en
 *  chaîne « id value » re-parsée par regex. `value` = Indice (Solide N, Recharge N, Protectrice N).
 *  Affichage dérivé par `qualityRefLabel`. */
export type QualityInstance = {
  /** id STABLE du registre de qualités (`QualityData.id` / `QualityRef.id`) — jamais un libellé FR. */
  id: string;
  /** Indice / magnitude éventuelle (Solide 3, Recharge 2, Taillade 1A — `AA 49 l.11` —, « -10% en
   *  Discrétion » → −10). L'UNITÉ d'affichage vit dans le registre (`QualityData.indice.unite`). */
  value?: number;
  /** L'argument de la Qualité, un id de sa source (`QualityData.specsSource`), comme `TraitInstance.arg` : ses gabarits
   *  `$arg` le lisent. ADE II 21 l.118-133, l.159, l.167 */
  arg?: string;
  /** La minute d'horloge où s'éteint une Qualité posée pour un temps (`poserDesQualites`) ; absente, elle dure. Lue par
   *  `synchroniserLaMagieDesObjets`. ADE II 21 l.163, l.291 */
  jusquA?: number;
  /** Une rune gravée : la minute d'horloge où elle s'acheva, absente d'une rune plus ancienne que la partie, le défaut pris contre
   *  des DR (`defautDeRune.ts`), ce qui l'endort, écrit par le seul `jugerLesRunesVoisines`, et sa gravure. DPG 33 l.37, l.43, l.49-60 */
  rune?: { le?: number; defaut?: DefautDeRune; dort?: SommeilDeRune } & Partial<GravureDeRune>;
  /** Le groupe ignore que l'objet a cette Qualité (`engine/items/connaissance.ts`). ADE II 21 l.41-52 */
  tue?: true;
  majoration?: never;
} | {
  id: string;
  /** Qualité MAJORÉE d'une munition (« Explosion +1 ») : s'ajoute à l'Indice de la même qualité de l'arme à la fusion
   *  `weaponWithAmmo`, qui ne la transmet jamais. #4346 */
  majoration: number;
  value?: never;
  arg?: never;
  jusquA?: never;
  rune?: never;
  tue?: true;
};

/** Les côtés de montage d'une pièce d'artillerie sur un navire (`FireArc`), dans l'ordre horaire depuis la proue. */
export const FIRE_ARCS = ['proue', 'tribord', 'poupe', 'babord'] as const;
/** Côté de montage d'une pièce d'artillerie sur un navire (MDG 54-70), relatif au cap du bateau —
 *  pilote l'arc de tir. La LOGIQUE d'arc vit en `noyau/monde/fireArc.ts` (elle dépend du cap Dir8) ; ce TYPE pur
 *  vit ici pour que `Weapon`/`ItemInstance` le portent sans dépendance engine→state. */
export type FireArc = (typeof FIRE_ARCS)[number];

/** Les deux mains du porteur, directrice d'abord. */
export const MAINS = ['main', 'secondaire'] as const;

/** Une main du porteur : la directrice ou la secondaire. */
export type Main = (typeof MAINS)[number];
/** Une main gatée (op `handGate`) et l'État dont la sortie lève le gate. AA 46 l.49 */
export interface GateDeMain { main: Main; tantQue: string }

/** Le profil d'arme en jeu, dérivé d'un objet porté ou d'une attaque naturelle. */
export interface Weapon extends ProprietesIntrinsequesDArme, Omit<WeaponLoadState, 'minuterie'> {
  label: string;
  /** Celui de l'artefact dont elle se projette (`ItemInstance.nomTu`). */
  nomTu?: string;
  type: 'melee' | 'distance';
  /** Dégâts d'arme STRUCTURÉS (cf. `WeaponDamageSpec`) — ex. `{plusBF:true,flat:4}` (« +BF+4 »). */
  damage: WeaponDamageSpec;
  qualities: QualityInstance[];
  /** AA 48 l.57-65 ; ADE I 41 l.82 */
  atoutOptionnel?: string;
  /** Une touche de l'arme est un Coup Critique à la Localisation qu'elle vise, sans pénalité de visée. DPG 34 l.437 */
  critiqueChoisi?: true;
  /** L'attaque frappe des deux armes : le Test compte la ligne « Tests » du Talent (`desDeuxArmes`). LDB 10 l.761 ; DPG 34 l.45 */
  desDeuxArmes?: true;
  /** Le coup que porte l'arme : une attaque supplémentaire, ou un Tir rapide. LDB 10 l.76-78 ; LDB 11 l.97-103 */
  horsDeLAction?: Extract<CirconstanceDuTest, 'attaqueSupplementaire' | 'tirRapide'>;
  /** Ses servants lui ôtent le Défaut d'arme d'équipe (`crewedFireWeapon`). MDG 58 l.13-25 */
  servieEnEquipe?: true;
  /** L'arme lancée revient en main après une touche. DPG 34 l.91 */
  revientEnMain?: true;
  /** La Portée de tir est le Bonus de cette Caractéristique du porteur, en mètres (`porteeDeTir`). DPG 34 l.39 */
  porteeDuBonus?: CharKey;
  /** Les Atouts de la munition du coup que paie une munition de plus par cible. ADE I 41 l.82 */
  atoutsPayants?: QualityInstance[];
  /** Le coup que porte cette arme n'est jamais un Coup Critique (`attackWeaponOf`). DPG 21 l.203 */
  sansCritique?: true;
  /** La manœuvre que déclare le coup de cette arme (`attackWeaponOf`). AA 85 l.7-30 */
  manoeuvre?: import('./manoeuvreDuCoup').ManoeuvreDuCoup;
  /** `id` du Groupe d'arme/famille de munition (`WeaponGroupData.id`) — réf, ≠ libellé. Pilote la
   *  Spécialisation de combat (`combatValue`), la famille de munition (`ammoFamily`). */
  subType?: string;
  /** Groupe de Projectiles qui OPÈRE une arme de siège (`WeaponGroupData.id` : arbalete/catapulte/ingenierie/
   *  poudre-noire, AA 78 l.42-57) quand `subType` porte la catégorie de catalogue (« armes-de-siege »).
   *  Résolu par `acceptableSpecs` (`groupeDeLArme`) → Spé de tir du chef ET décompte d'équipage
   *  (servants à la bonne Projectiles, AA 79 l.5). Absent = `subType` EST le Groupe (armes normales). */
  weaponGroup?: string;
  /** Bloque la fusion des qualités de FAMILLE du Groupe (`resolveQualities`, `WeaponGroupData.qualities`)
   *  SANS effacer `subType`/`weaponGroup` — la compétence/talent (`combatValue`/`talentDamageBonus`, lus
   *  par `subType`) restent NET-IDENTIQUES. Posé par les profils EXHAUSTIFS (improvisée, Retenir ses coups) qui remplacent la liste de qualités par un ensemble volontairement
   *  clos — sans ce drapeau, une qualité de FAMILLE réapparaîtrait (absente de la liste propre). */
  noFamilyQualities?: boolean;
  /** Sévérité que ses altérations ajoutent aux Blessures critiques qu'elle inflige (`WeaponEnchant.severiteDesCritiques`,
   *  lue par `severiteDesCritiquesDe`). HEPG 30 l.45 */
  severiteDesCritiques?: number;
  /** Les PA qu'ignore `bypass` s'ajoutent à ses Dégâts (`WeaponEnchant.paEnDegats`). ADE3 84 l.15 */
  paEnDegats?: true;
  /** Rangs d'Allonge que ses altérations lui donnent au bénéfice du porteur, et la primauté à Allonge égale (`armePlusLongue`). EDOC 084 l.34, l.56 */
  allongeEnPlus?: number;
  allongeAEgalite?: true;
  /** La frappe portée avec cette arme compte comme en Charge, elle seule (`grantFreeAttack.enCharge`). SWC 05 */
  enCharge?: true;
  /** Passifs d'ARME conférés par une ALTÉRATION (op `augmentWeapon.passive`, repliés par `applyEnchants`) —
   *  MÊME vocabulaire que le `passive` d'un Atout/Défaut du registre, lus au MÊME point (`weaponPassiveOps`,
   *  engine/qualities/dispatch). VDM 33 Défaut : « −1 DR à tous les Tests pour attaquer avec elle ». */
  passive?: import('../data/schemas/grammaire/mecanique/typesDesOps').OpPassive[];
  /** Passifs d'ARME portés en DONNÉE par le catalogue (`TrappingData.passifDArme`), lus au MÊME point
   *  (`weaponPassiveOps`). ZI 44 l.59 */
  passifDArme?: import('../data/schemas/grammaire/mecanique/typesDesOps').OpPassive[];
  /** Qualités NEUTRALISÉES sur cette arme par id (altération `augmentWeapon.removeQualities`) — retirées
   *  APRÈS la fusion des qualités de FAMILLE (`resolveQualities`), qui sont sur le même plan RAW. */
  removedQualities?: string[];
  /** POLARITÉS de qualité neutralisées (altération `augmentWeapon.removeType`) : la polarité de chaque
   *  qualité est résolue par le REGISTRE (`qualities.json` champ `polarite`) à la fusion — jamais une
   *  liste d'ids en dur. VDM 33 *Défaut* : « Tous les Atouts de l'arme disparaissent ».
   *  La charge `augmentWeapon` porte l'énumération de polarité dans `removeType`. */
  removedTypes?: ('atout' | 'defaut')[];
  /** Les Défauts de cette arme empirent (altération `augmentWeapon.empirerLesDefauts`). VDM 33 l.96 */
  defautsEmpires?: true;
  /** `id` de munition REPRÉSENTATIVE de l'arme (la première de `TrappingData.munitions`), là où `subType` seul ne
   *  la nomme pas. Lu par `ammoFamilyLabel` pour le hint joueur. */
  defaultAmmo?: string;
  /** Nombre de mains requises (1 ou 2). Dérivé de `(2M)` / arc / arbalète. */
  hands?: 1 | 2;
  /** Main qui tient l'arme dans le loadout actif ('secondaire' → pénalité de main secondaire). */
  hand?: Main;
  /** uid de l'ItemInstance source (loadout) — pour matcher un choix d'arme. Absent : Mains nues/Crochet. */
  uid?: string;
  /** id de trapping SOURCE d'une arme « built-in » (Mains nues = 'mains-nues') — marqueur STABLE,
   *  multilangue (≠ test par nom `w.name === 'Mains nues'`). Absent pour les armes manufacturées. */
  builtinId?: string;
  /** `id` du trapping de catalogue dont l'ARME dérive (`TrappingData.id`) — MÊME champ, MÊME sémantique
   *  que `ItemInstance.trappingId`, propagé par `toWeapon`/`mannedPosteWeapon` (engine/items). Identité
   *  STABLE de l'arme, là où `name` n'est qu'un LIBELLÉ d'affichage (#598).
   *  ABSENT = arme sans def de catalogue (invoquée, naturelle, custom/forgée) : la règle est de le
   *  laisser ABSENT et de retomber sur `weaponIdentity` (uid d'instance) — JAMAIS un id re-slugifié
   *  depuis le libellé, qui ré-introduirait la logique-par-label que ce champ existe pour supprimer. */
  trappingId?: string;
  /** Le trapping de la munition fusionnée à l'arme (`weaponWithAmmo`), dont la fiche dit les ratés et l'emplacement frappé. DPG 30 l.151-167 */
  munition?: string;
  /** Rechargement : Indice DR à cumuler (Test étendu de Projectiles) ; 0 = aucun, tire chaque Round. */
  reload?: number;
  /** Ignorance de PA de l'arme (Épée de justice → 'all', etc.) — fusionnée par `enchantedWeapon`,
   *  lue par `woundsFromHit` (engine/armourBypass). */
  bypass?: ArmourBypass;
  /** Ce que ses Dégâts portent déjà de la bande de son tir (`armeALaBandeDuTir`). AA 49 l.15, l.19 */
  degatsDeBande?: number;
  /** Dégâts subis par l'arme (LDB 62 l.133) : réduit les Dégâts de 1/point ; à +0 → improvisée. */
  damageTaken?: number;
  /** Id de matière du domaine objet. */
  teinte?: string;
  /** #2967 */
  apparence?: string;
  /** Attaque NATURELLE de corps (morsure/griffes/cornes…) : aucune arme tenue : ce que porte
   *  un combattant l'écarte (`porteeDuCombattant`). Stampé au spawn depuis `TraitInstance.natural` / la capacité `naturalWeapon`. */
  natural?: boolean;
  /** Trait « Arme +N » générique SANS objet de catalogue identifié (`creatureEquip.weaponFromTrait`) :
   *  ≠ `natural` — exempte SEULEMENT du
   *  mismatch de Taille (`attackModifiers`), n'étant pas une POSSESSION manufacturée réelle. */
  sizeless?: boolean;
  /** Guide de Frenchy, chap. 26, lignes 827, 832 ; Guide de Frenchy, chap. 51, lignes 350, 354 */
  sansSpecialisation?: true;
  /** La valeur imprimée du Test d'attaque de cette arme (`TraitInstance.profilDArme.valeur`). TOS 15 l.57, l.157-159 */
  valeurDeTest?: number;
  /** La valeur que le porteur compte au moins au Test d'attaque de cette arme (`grantNaturalWeapon.valeur`). TT 11 l.382 */
  valeurAuMoins?: number;
  /** Uid de l'objet porté ou tenu dont l'arme est DÉRIVÉE (`TrappingData.derivedWeapon`, `profilsAjoutes`),
   *  posé par `recomputeLoadout` : une arme dérivée n'est pas une arme tenue que l'on lâche. */
  derivedFromItem?: string;
  /** Traits CONFÉRÉS aux touches de l'attaque par le Trait d'attaque dont l'arme naît (`TraitInstance.confere`,
   *  `weaponFromTrait`, `freeAttackWeapon`) → leurs effets ne tirent qu'à ses touches (`effectSourcesOf`).
   *  ZI 15 l.19 ; ZI 31 l.31 */
  traitsConferes?: import('./statEntry').TraitInstance[];
  /** Nature d'attaque NATURELLE (morsure/cornes/caudale/tentacules/pietinement…) STAMPÉE à la
   *  construction de l'arme (depuis le `kind` de la manœuvre/attaque gratuite qui la connaît). Clé de
   *  POSE (même domaine que le retour de `creatureAttackKind`) lue pour l'anim et la Condition Flow
   *  `attackKind` — ≠ name-parse (multilangue-safe). Absent = arme manufacturée (pose générique). */
  attackKind?: string;
  /** Pièce d'artillerie MONTÉE sur un navire : côté de montage (proue/poupe/bâbord/tribord) relatif au
   *  cap → restreint l'arc de tir (lu par la validation de visée via `inFireArc`). Absent = arme non montée. */
  mountSide?: FireArc;
  /** Pénalité PLATE au Test de tir bakée par le sous-effectif d'une Arme d'équipe quand le Défaut ajouté
   *  était DÉJÀ porté (MDG 58 l.25), lue sur la qualité `crewedTeam`. Posée par `crewedFireWeapon`, ajoutée
   *  aux modificateurs de touche par `attackModifiers` (comme Précise, mais négative). Absent = aucune. */
  crewedTohitPenalty?: number;
  /** Caractéristique de résolution ALTERNATIVE du Test d'attaque, à la place de CC (mêlée)/CT (distance)
   *  par défaut (ADE II 29 l.124 : « Toutes les machines de guerre... utilisent... Projectiles [Machine
   *  de guerre], à l'exception du bélier, qui utilise Force »). DÉRIVÉ (jamais un id en dur) de la SEULE arme
   *  de mêlée d'un Groupe `meleeParLaForce` (`warMachineResolveChar`, engine/items/lots.ts) — absent = résolution
   *  normale par `kind` (`combatValue`). Runtime-only : aucun champ JSON correspondant (schéma figé). */
  resolveChar?: CharKey;
  /** Machine de guerre ADE II tirée en Équipe INCOMPLÈTE (ADE II 29 l.124) — 3ᵉ courbe de sous-effectif,
   *  DISTINCTE de `crewedTohitPenalty` (AA, Défaut redoublé). Posé par `warMachineFireWeapon`
   *  (engine/warMachineCrew.ts) ; `attackModifiers` en lit la pénalité dans la fiche de la règle. */
  crewTeamIncomplete?: true;
  /** Servants qui manquent à une pièce `malusParServant`, ou sans sa Compétence (`firedWeapon`). DPG 27 l.7 */
  servantsManquants?: number;
  /** Pièce tirée d'une nacelle instable (`firedWeapon`). DPG 29 l.38 */
  nacelleInstable?: true;
  /** Entité SOURCE de cette arme (sort, talent, trait, objet, maladie…) — ancrage de règle GÉNÉRAL,
   *  au-delà du seul cas des sorts (`sourceSpellId`). Absent = source non propagée par le déclencheur :
   *  la pastille s'affiche alors nue (cf. `chipCodex`), régime RÉSIDUEL gardé par
   *  `src/engine/effect-rule-anchor.test.ts`. */
  source?: EffectSource;
}

/** Enchantement d'ARME (op `augmentWeapon` — B. de Droiture, Marteau ardent, Épée de justice ;
 *  arme invoquée — Épée ardente de Rhuin). PORTÉ PAR L'OBJET (`ItemInstance.enchants`, source de
 *  vérité) et replié dans l'arme dérivée par `recomputeLoadout` (`applyEnchants`). `id` : identité
 *  pour le retrait ciblé à l'expiration (un `ActiveEffect.enchantRef` le temporise). */
export interface WeaponEnchant {
  id: string;
  /** Atouts ajoutés en ids STABLES de qualité (`QualityRef.id` — « magique » → touche l'Éthéré ;
   *  « percutante »…). Repliés tels quels dans `Weapon.qualities` (eux-mêmes des ids) par `applyEnchants`. */
  addQualities?: string[];
  /** Dégâts de l'arme, Bonus de Force en plus, à la place des siens — déjà résolus. CRB 071 l.195 */
  damage?: number;
  /** Dégâts supplémentaires (Marteau ardent : +BSoc) — déjà résolu. */
  damageBonus?: number;
  /** Ce que le jet du Tableau des Critiques ajoute aux Blessures critiques de l'arme, déjà résolu. HEPG 30 l.45 */
  severiteDesCritiques?: number;
  /** Rangs d'Allonge en plus au bénéfice du porteur, et la primauté à Allonge égale. EDOC 084 l.34, l.56 */
  allongeEnPlus?: number;
  allongeAEgalite?: true;
  /** Ignorance de PA conférée (Épée de justice → 'all') — descripteur général ArmourBypass. */
  bypass?: ArmourBypass;
  /** Les PA qu'il ignore s'ajoutent aux Dégâts. ADE3 84 l.15 */
  paEnDegats?: true;
  /** Effets DÉCLENCHÉS « à la touche » — forme `TriggeredEffect` (Marteau ardent → En flammes/À Terre). */
  onHitEffects?: import('./flowCore').TriggeredEffect[];
  /** Qualités RETIRÉES par id STABLE (VDM 33 — Arme enchantée « retirer 1 Défaut »). */
  removeQualities?: string[];
  /** Retire toutes les qualités de ce TYPE, lu dans le registre (VDM 33 Défaut « Tous les Atouts […] disparaissent »). */
  removeType?: 'atout' | 'defaut';
  /** VDM 33 l.96 */
  empirerLesDefauts?: true;
  /** Neutralise les AUTRES enchantements de l'arme (VDM 33 Défaut, clause gatée à +4 DR). */
  suppressEnchants?: boolean;
  /** Son premier Dégât détruit l'objet. VDM 33 l.179 */
  fragile?: true;
  /** Il ne dure que l'effet qui le tient (`ActiveEffect.enchantRef`) : l'arme passée à un autre le perd (`rangerLesObjets`). LRCC 23 l.447 */
  passager?: true;
  /** Passifs d'ARME conférés — MÊME vocabulaire que le `passive` d'un Atout/Défaut du registre, lu au MÊME
   *  point (`weaponPassiveOps`). VDM 33 Défaut : « −1 DR à tous les Tests pour attaquer avec elle ». */
  passive?: import('../data/schemas/grammaire/mecanique/typesDesOps').OpPassive[];
  /** Ce qu'était l'objet dont l'altération a changé la matière (`CHAMPS_DE_LA_MATIERE`), rendu à son retrait
   *  (`dropExpiredGrantedWeapons`). ISS 10 l.31-35 */
  origine?: Pick<ItemInstance, import('./items/usure').ChampDeLaMatiere>;
}

/** La sorte d'un objet porté. */
export type ItemKind = 'melee' | 'distance' | 'armor' | 'ammo' | 'misc';

/** Le grief d'un objet pris à un site : la puissance lésée (`lese`, absente : aucune, le monde ne répond pas), l'activité de
 *  poursuite qu'il appelle (`poursuite`), le lieu du site (`site`, absent pour un site sans lieu), la minute de la prise
 *  (`depuis`), sa sortie du site pour une poursuite d'expédition (`parti`), ses réponses déjà venues, Test de poursuite
 *  ou levée (`levees`, absent : aucune), et la compagnie du héros qui l'a pris (`auteur`, l'id d'une compagnie,
 *  `IdDeCompagnie` du noyau ; absente : un preneur hors de toute compagnie). Lustria 85 l.23-51 ; MyEdO/game#6501 ;
 *  MyEdO/game#7023 */
export interface GriefDeLObjet {
  lese?: Id<'faction'>;
  poursuite: Id<'activity'>;
  site?: IdDeLieu;
  depuis: number;
  parti?: true;
  levees?: number;
  auteur?: string;
}

/** Instance d'objet portée par un personnage (dérivée d'un trapping à stats). */
export interface ItemInstance extends ProprietesIntrinsequesDObjet, Omit<WeaponLoadState, 'minuterie'> {
  uid: string;
  /** L'Entreprise dont cet objet est le bien. ADE3 06 l.42 */
  bien?: import('./possession').BienDEntreprise;
  /** `id` du trapping de catalogue dont l'objet dérive (`TrappingData.id`) — réf STABLE posée par
   *  `itemFromTrappingById`. ABSENT = objet CUSTOM (hors-base : `customTrapping`).
   *  Source de re-dérivation (arme dérivée de prothèse, prix de revente, réparation) — ≠ name-match. */
  trappingId?: string;
  /** Spécialisation de CETTE possession : la précision imprimée entre parenthèses d'une dotation — `LDB 08 l.1154
   *  « outils de la profession (Maréchal-ferrant) » —, ou, d'un objet donné par `giveTrapping`, une entrée du pool que son
   *  trapping déclare (`specsSource`), jugée au parse de l'op (`objetDonneSpecialisableSchema`), ou le Domaine d'un objet
   *  de sorcier (`domaineDeLObjet`, VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9). DONNÉE, pas affichage :
   *  elle vit sur l'OBJET parce que deux objets du même trapping doivent rester DISCERNABLES. Posée par la ref qui donne
   *  l'objet (`gabaritSpecialise`) ; rendue par `itemLabel` via `refLabel`. VDM 75 l.255 */
  spec?: string;
  /** Spécialisation de Langue dans laquelle CET exemplaire est écrit ; absente : celle de sa fiche (`TrappingData.lecture`).
   *  ADE II 21 l.418 ; VDM 74 l.11-13 */
  langue?: string;
  /** Écrit dont le Sort (`spec`) reste à lancer pour s’y inscrire : il ne se lit pas encore. VDM 74 l.27 */
  ebauche?: true;
  /** Ce que l'écriture du Rituel qu'il porte (`spec`) a fixé. VDM 74 l.52-56 */
  rituel?: RituelEcrit;
  label: string;
  kind: ItemKind;
  damage?: WeaponDamageSpec; // armes
  /** MUNITION : modificateur de la Portée de l'arme de tir (cf. `AmmoRangeMod`) — lu par `porteeDeTir`
   *  quand cette munition est sélectionnée. Copié du trapping ; absent sur une arme/objet non-munition. */
  ammoRangeMod?: AmmoRangeMod | null;
  qualities: QualityInstance[];
  /** Enchantements actifs portés par l'ARME (op `augmentWeapon` / arme invoquée) — SOURCE DE VÉRITÉ,
   *  repliés dans l'arme dérivée par `recomputeLoadout` (`applyEnchants`). Temporisés via `ActiveEffect.enchantRef`. */
  enchants?: WeaponEnchant[];
  /** Pièce d'artillerie MONTÉE sur un navire : côté de montage (FireArc) — propagé à `Weapon.mountSide`
   *  par `recomputeLoadout` (restreint l'arc de tir). Posé au spawn depuis le poste (`ShipPoste.side`). */
  mountSide?: FireArc;
  pa?: number; // armures : Points d'Armure
  locs?: HitLocation[]; // armures : localisations couvertes
  enc: number; // encombrement
  /** Monnaie PERSONNELLE portée par cette instance (LDB 05/61 — la Bourse, `trappingId==='bourse'`) :
   *  la bourse de groupe devient une bourse PAR HÉROS (SOCLE POSSESSIONS §8, #531). Absent sur tout
   *  objet non-bourse. Compte de pièces (pas la valeur en sous) : `totalEncumbrance` en dérive l'Enc
   *  (1 Enc / 200 pièces, LDB 61 l.29). Manipulé par les primitives `noyau/bourseFlow.ts`. */
  money?: import('./money').Money;
  equipped: boolean;
  desc?: string;
  /** Durée d'HORLOGE des effets durables du consommable (LDB 71/72 « Durée : … ») — copiée du trapping,
   *  liée à la prise (`dureeDeLUsage`) → `ctx.defaultUntilTime` des ops appliquées. */
  consumableDuration?: ConsumableDuration;
  /** `id` du Groupe/famille (`WeaponGroupData.id`) — munition : famille compatible (arc/arbalete/
   *  poudre-noire) ; armure : type (plate/mailles/cuir-souple…). Correspond à `Weapon.subType`. */
  subType?: string;
  /** Groupe de Projectiles d'une arme de siège (cf. `Weapon.weaponGroup`) — propagé à l'arme dérivée. */
  weaponGroup?: string;
  /** Munition REPRÉSENTATIVE de l'arme (cf. `Weapon.defaultAmmo`) — propagé à l'arme dérivée. */
  defaultAmmo?: string;
  /** L'arme que l'objet est aussi (`TrappingData.derivedWeapon`, son profil propre armé à la naissance par
   *  `armeDeLaDonnee`) : lue par `armeDeriveeDe`. */
  derivedWeapon?: Weapon | { id: string };
  /** #2967 */
  apparence?: string;
  /** L'emplacement de la garde-robe où son porteur le range hors des mains ; absent, celui de son trapping. #3441 */
  rangement?: string;
  /** Composant d'incantation (`isSpellComponent`) : id du Sort qu'il favorise ; absent, le composant reste à lier. LDB 46 l.116 */
  sortLie?: string;
  /** Grimoire (`isGrimoire`) : ids des Sorts, ou du Rituel, qu'il contient ; absent, le contenu reste à écrire. VDM 76 l.21-29 */
  sortsEcrits?: string[];
  /** Les Sorts de ce grimoire fermé que son Test étendu a ouverts pour de bon (`sortsLisibles`). VDM 76 l.92, l.94 */
  sortsDechiffres?: string[];
  /** La serrure de ce grimoire a déjà subi son seul essai de Dextérité (`ouvertureDuLivre`). LDB 09 l.168 */
  serrureTentee?: true;
  /** Ceux de ses Sorts qui sont des pièges (`contenuDuGrimoire.piegesAuPlus`), tirés à sa naissance. VDM 76 l.76 */
  sortsPieges?: string[];
  /** Les heures de jeu d'où court la recharge de chaque pouvoir usé de CET exemplaire (`decharger`, `engine/recharge.ts`).
   *  ADE II 21 l.463-466, l.479 */
  usagesDePouvoir?: Record<string, number[]>;
  /** CET exemplaire a donné ses Points de Chance depuis le début de la séance (`synchroniserLaChanceDesObjets`). DPG 34 l.207 */
  chanceDonnee?: boolean;
  /** Les doses prises sur l'unité entamée de CET exemplaire (`TrappingData.doses`). HEPG 09 l.150 */
  dosesPrises?: number;
  /** Les effets durables que porte CET exemplaire (`effetDurable.objet`, `objetVise`). TOS 20 l.9 ; VDM 12 l.340 */
  effetsDurables?: EffetDurableId[];
  /** Le grief que porte CET objet pris à un site (`GriefDeLObjet`) : posé à la fouille (`resoudreLaFouille`), effacé par le
   *  transfert qui le rend à sa puissance lésée (`patchDuTransfert`). Lustria 85 l.23-51 ; MyEdO/game#6501 */
  grief?: GriefDeLObjet;
  /** L'équipement propre d'un franc-tireur, posé à sa naissance (`herosDeLEngagement`) : il ne se vend ni ne se troque, et
   *  ne quitte pas son maître (`estIncessible`, `engine/gages.ts`). MyEdO/game#5215 */
  propreAuFranc?: true;
  /** L'id de qui a lâché CET objet, tant qu'il gît au sol (`laisserTomber`, `ramasserDuSol`). MyEdO/game#7875 */
  lachePar?: string;
  /** Nombre de mains requises (1 ou 2), posé à la création par itemFromTrapping (marqueur `(2M)`). */
  hands?: 1 | 2;
  /** Quantité (paquet de munitions, ex. « (12) » → 12). */
  qty?: number;
  /** L'id du combattant dont l'objet est une Possession de départ, née avec lui : le familier né en Personnage
   *  (`naitreEnPersonnage`), la créature à la fiche qui la lui donne (`equiperDeLInventaire`). VDM 83 l.138-142 */
  possessionDeDepart?: string;
  /** Dégâts subis par l'arme (LDB 62 l.133), persistés sur le trapping ; propagé au Weapon actif. */
  damageTaken?: number;
  /** PA perdus par une pièce d'ARMURE, par Emplacement endommagé. LDB 63 l.19, l.21 */
  usure?: Partial<Record<HitLocation, number>>;
  /** Pour qui cette ARMURE est faite, quand un autre l'a portée : `pour`, le porteur qu'elle a quitté le premier et sa
   *  Taille, absent d'un butin sans porteur connu ; `essais`, l'issue de l'essayage de chaque héros, par son id ;
   *  `ouvrage`, les PA déjà gagnés sur son ajustement à son porteur (`paARendre`), perdus quand elle le quitte. Absent :
   *  elle est faite pour son porteur. ADE3 22 l.11-33 */
  mesures?: { pour?: { id: string; taille: import('./size').SizeCategory }; essais: Record<string, EssaiDArmure>; ouvrage?: number };
  /** La visière de ce casque est ouverte (capacité `visiere` de ses Qualités). ADE3 25 l.34 */
  visiereOuverte?: true;
  /** Ce que ses obturateurs font de cette lampe (op `light`, `faisceau`) ; absent : ouverts. LDB 74 l.56 ; CRB 100 l.60 */
  reglageDeLampe?: Exclude<import('../data/schemas/grammaire/valeurs/objets').ReglageDeLampe, 'ouverte'>;
  /** Le mécanisme de fermeture de cette pièce est bloqué. ADE3 27 l.28 */
  mecanismeBloque?: true;
  /** Le Talent dont vient cet objet fait à la hâte, qui se perd à l'ouverture de l'intermède suivant. CRB 021 l.149 */
  concoction?: string;
  /** L'objet a déjà ignoré son premier Dégât du jour (`premierDegatDuJourIgnore`) ; effacé au jour suivant
   *  (`purgeClockEffects`). ADE II 21 l.347 */
  premierDegatDuJour?: true;
  /** L'arme a perdu ses effets à la touche : sa prochaine attaque la brise (`epuisement` de sa fiche). ZI 48 l.29 */
  epuisee?: true;
  /** Arme détruite (Incident de Tir) : non équipable. */
  destroyed?: boolean;
  /** Réserve de NI d'énergie magique RESTANTE sur CET objet (`VDM 10 l.165` : « garder une trace du
   *  nombre de NI qu'un morceau de malepierre peut apporter avant qu'il ne soit entièrement consommé »).
   *  Grandeur INDÉPENDANTE de `qty` (nombre d'exemplaires) — jamais confondue avec un compte d'objets.
   *  ABSENT tant que la réserve reste INTACTE (lue à défaut sur `ItemInstance.niPerGram`,
   *  `engine/magic.ts:malepierreReserveOf`) ;
   *  décrémentée AU CONFIRM par `consumeMalepierre` (`engine/magic.ts`, seul point d'ÉCRITURE du
   *  delta — jamais au Test lui-même). Absent = objet sans réserve entamée (tout objet hors malepierre,
   *  ou malepierre encore à sa réserve pleine).
   */
  niReserve?: number;
  /** Id de matière du domaine objet. */
  teinte?: string;
  /** Présent : l'objet n'est pas identifié ; absent : identifié. ADE II 21 l.43-52 ; LDB 59 l.41 ; #4880 */
  identified?: false;
  /** Présent : l'objet est identifié, mais des Particularités ont pu échapper au groupe, qu'il en cache ou non. ADE II 21 l.47-48 */
  particularitesTues?: true;
  /** Le nom de l'artefact, que `label` tait tant qu'il n'est pas identifié ; écrit, comme les deux champs au-dessus et
   *  `QualityInstance.tue`, par le seul `engine/items/connaissance.ts`. */
  nomTu?: string;
  /** Aura connue du groupe. LDB 10 l.334 ; ACE 93 l.29-42 */
  magicKnown?: boolean;
  /** Les héros qui ont tenté la Détection d'artefact sur cet objet. LDB 10 l.334 */
  detectTriedBy?: string[];
  /** Jour de jeu de la dernière Évaluation ratée à DR négatif, d'où court le délai de la règle maison
   *  `marche-evaluation-delai-jours`. */
  appraiseTriedDay?: number;
  /** Jour de campagne (`dayIndex`) où l'objet a pris son sujet de lieu (`spec`) à sa naissance (`sujetALaNaissance`) :
   *  la date du savoir qu'il porte. EDOC 053 l.37 ; MyEdO/game#7023 */
  jourDuSujet?: number;
  /** Ce qui endort la magie de l'objet, sa Particularité ou l'effet qui tait tous ceux du porteur, écrit par le seul
   *  `synchroniserLaMagieDesObjets` ; absent, elle est éveillée. ADE II 21 l.159-172 ; ADE3 47 l.67 */
  magieEndormie?: import('./ruleRefs').CodexTarget;
  /** Qui a l'objet, et depuis quel jour de jeu, pour un objet dont l'éveil dépend de son porteur (`magieSi`). ADE II 21 l.159 */
  tenuDepuis?: { porteur: string; jour: number };
  /** Le porteur nourrit l'objet chaque matin (`nourrirLObjet`). ADE II 21 l.172 */
  aNourrir?: true;
  /** Le dernier matin où l'objet a eu son dû (`matinDe`). ADE II 21 l.172 */
  nourriLe?: number;
  /** L'occupant de l'objet a la main jusqu'à la minute `jusquA`, et `sorts` Sorts à essayer. ADE II 21 l.177 */
  emprise?: { jusquA: number; sorts: number };
  /** Ids des Particularités (`qualities.json`) que le groupe soupçonne à tort. ADE II 21 l.51-52 */
  suspectedQualities?: string[];
  /** Prothèse ENTRAÎNÉE par dépense de PX (LDB 73) : une Fausse jambe « réapprise » (200 PX, second palier
   *  après `prosthesisMoveTrained`) annule AUSSI l'Esquive (sa séquelle passe de `'movement'` à `'all'`),
   *  pas seulement le déplacement. */
  prosthesisTrained?: boolean;
  /** Fausse jambe entraînée au MOUVEMENT (100 PX, LDB 73 : « pour 100 PX, vous pouvez récupérer le dernier
   *  Point de Mouvement perdu ») — premier palier, lève le ÷2 de la séquelle de jambe (`prosthesisCancels`,
   *  trauma.ts) SANS lever l'Esquive (second palier, `prosthesisTrained`). Le simple PORT (gratuit, sans
   *  aucun des deux paliers) n'ignore que 1 PM, restauré POST-halving par `effectiveMovement`. */
  prosthesisMoveTrained?: boolean;
  /** Points de pénalité RACHETÉS sur cette prothèse par les paliers gradués déjà achetés (LDB 73 l.19,
   *  Crochet : « 100 PX pour chaque tranche de 5, soustraite de la pénalité ») — cumul des `reduces`
   *  des paliers acquis (`TrappingData.prosthesisTraining`), lu par `rachatDeLaProthese` ; en DR sous des
   *  paliers `reduitDR` (CRB 098 l.26). */
  prosthesisReduced?: number;
  /** Arme INVOQUÉE temporaire (op `grantWeapon`) : objet ordinaire mais TENU d'office (injecté en
   *  tête de `c.weapons` par recomputeLoadout) et retiré à l'expiration du Sort. */
  conjured?: boolean;
  /** Une pièce récoltée sur une dépouille : la minute de sa récolte, si elle fut conservée ou se maintient à jamais (`maintenirLesPieces`), et son état, écrit par le seul
   *  `synchroniserLesPiecesRecoltees`. ZI 46 l.121-133 */
  recolte?: { le: number; conservee?: true; maintenue?: true; etat: EtatDeRecolte };
  /** Une préparation : la minute où elle fut faite, l'état du composant dont elle le fut (ZI 47 l.15-33), l'issue du Test qui l'a
   *  faite, que lit son usage (`flowDUsage`, CRB 031 l.50, l.54, l.72-83), et d'une cuvée brassée ses DR et sa voie
   *  (VDM 75 l.48-94) ; des ingrédients de potion, la minute où ils furent réunis (VDM 75 l.259) */
  preparee?: { le: number; etat?: Conservation; issue?: import('./issueDeTest').IssueDeTest; dr?: number; voie?: string };
  /** Valeur de marché PRÉ-CALCULÉE (butin récolté : pièces de monstre, Précieuses Entrailles ZI) —
   *  rareté × dangerosité × Taille, que l'état de la pièce module à la lecture (`valeurDInstance`). Revendu en DIRECT (sans le taux de
   *  revente catalogue), cf. `merchantFlow.sellGain`. Absent pour un objet ordinaire (prix = catalogue). */
  valeurDeMarche?: import('./money').Money;
  /** Ce que l'objet paraît valoir à un acheteur, jusqu'à la minute `jusquA` ou à jamais : `facteur` fois sa valeur, qui ne change pas ;
   *  `reperage` : le Test du marchand qui s'y soustrait, et `inspecte`, par marchand, s'il l'a reconnu. ISS 13 l.37-39 */
  prixFeint?: { facteur: number; jusquA?: number; reperage?: Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'prixFeint' }>['reperage']; inspecte?: Record<string, boolean> };
  /** Une copie, que refuse le marchand dont c'est la marchandise. VDM 33 l.270-276 */
  replique?: true;
  /** L'objet est rangé hors du monde par le sort `sort`, comme chaque objet qu'il contient : ni poids, ni prise, ni usage tant qu'on ne
   *  l'en retire pas ; perdu passé la minute `jusquA`, ou `rendu` ; sous `parLeSort`, ce sort seul le rend. VDM 51 l.246 ; ISS 11 l.25 ; DSLF 018 l.49 */
  horsDuMonde?: { sort: string; jusquA?: number; rendu?: true; parLeSort?: true };
  /** Nul ne perçoit l'objet, jusqu'à la minute `jusquA` ou à demeure (`inapercu.cibleObjet`). LDB 42 l.201 */
  inapercu?: { jusquA?: number };
  /** L'état d'un vivre ou d'un objet (`etats-d-objet.json`), jusqu'à la minute `jusquA` ou à demeure (`poserLEtatDeLObjet`). `esprit` : la créature qui y est liée ; `vieDeLEsprit` : ce qu'il lui restait à vivre quand on l'a liée. LDB 47 l.97 ; RM 48 l.179 ; VDM 63 l.214 ; HEPG 37 l.13 ; VDM 12 l.105 */
  etat?: { id: string; jusquA?: number; esprit?: string; vieDeLEsprit?: { minutes: number; dureeDouble?: import('./flowCore').Condition } };
  /** Qui a lié à l'objet l'esprit de son `etat`. VDM 77 l.29 */
  lieurDeLEsprit?: string;
  /** Le Sort que retient l'esprit de l'objet, jusqu'à ce qu'il se libère. VDM 77 l.28 */
  sortRetenu?: string;
  /** Le combattant (`Combatant.id`) de qui vient l'objet : pris à son corps, volé, reçu de lui (`patchDuTransfert`), lâché par lui (`laisserTomber`). EDOC 103 l.102, EDOC 104 l.102 */
  provenance?: string;
  /** Un vivre cueilli ou chassé dans la nature. DSLF 079 l.25 */
  sauvage?: true;
  /** Contenant (sac/sac à dos, LDB 64) : capacité de rangement en Enc (« Contenu »). Propagé de TrappingData.container. */
  container?: import('../data/schemas/trappings.types').TrappingData['container'];
  /** Rangé DANS un contenant (uid de l'ItemInstance porteur d'un `container`) : son Enc est absorbé par le
   *  contenant (LDB 64 l.5) → ne compte pas au total porté. Absent = en vrac / porté / tenu. */
  inside?: string;
  /** Entité SOURCE de cet objet (sort, talent, trait, objet, maladie…) — ancrage de règle GÉNÉRAL,
   *  au-delà du seul cas des sorts (`sourceSpellId`). Absent = source non propagée par le déclencheur :
   *  la pastille s'affiche alors nue (cf. `chipCodex`), régime RÉSIDUEL gardé par
   *  `src/engine/effect-rule-anchor.test.ts`. */
  source?: EffectSource;
}

/** Niveau de COUVERT gradué d'un poste de pont (Sabord/Plat-bord/Murs blindés) — les classes de couvert
 *  du combat AU-DESSUS de `none` : `moyenne` (−20, tir Difficile, Plat-bord) < `totale` (−30, tir Très
 *  Difficile, Sabord/Murs blindés). L'inclusion `DeckCoverClass ⊂ CoverClass` est STRUCTURELLE (ci-dessous). */
export type DeckCoverClass = 'imparfaite' | 'moyenne' | 'totale';

/** Classe de COUVERT d'une cible de tir — les trois étalons que la table de difficulté du combat imprime
 *  (`LDB 14 l.72/81/86`) plus l'absence de couvert. Barème et fusion : `engine/cover.ts`. */
export type CoverClass = 'none' | DeckCoverClass;

/** Pièce d'artillerie MONTÉE — forme AUTHORÉE/STOCKÉE (donnée de scène, #222) : l'entrée de son schéma
 *  (`authoredShipPosteSchema`). La pièce et le coffre désignent les catalogues des engins et des munitions ;
 *  `hydratePoste` les matérialise au spawn, chaque uid d'instance dérivé de la place (#2907). */
export type AuthoredShipPoste = import('zod').z.input<typeof import('../data/schemas/defs-scenes/scene').authoredShipPosteSchema>;

/** Pièce d'artillerie MONTÉE — forme VIVANTE (runtime, sur le Combattant-coque). Étend `AuthoredShipPoste`
 *  avec l'arme HYDRATÉE (`item`, base résolue de `engin.id` au spawn par `hydratePoste`). Au spawn, le chef
 *  de pièce (`crewIds[0]`) la SERT via `Combatant.mannedPoste`. La LOGIQUE (arc, placement, support) vit en
 *  `noyau/monde/shipPostes.ts` ; ce TYPE pur vit ici pour que `Combatant` le porte sans dépendance engine→state. */
export interface ShipPoste extends Omit<AuthoredShipPoste, 'engin' | 'munitions' | 'selectedAmmo' | 'servants'> {
  /** Les ids de ses servants en jeu, le chef de pièce en tête. */
  crewIds?: string[];
  /** L'arme HYDRATÉE (instance complète, profil d’engin via `trappingId`). Re-résolue à chaque spawn
   *  depuis la réf, cf. `hydratePoste`. */
  item: ItemInstance;
  /** Le coffre MATÉRIALISÉ de la pièce : des `ItemInstance` `kind:'ammo'` avec leur `qty`, fondues au pool du chef
   *  par `compatibleAmmo` (source unique), consommées au tir (individuel comme bordée). MDG 57 l.45-59 */
  ammo?: ItemInstance[];
  /** Munition SÉLECTIONNÉE du poste (uid dans `ammo`) : le choix PERSISTANT de la pièce, sous le choix ponctuel du
   *  héros-chef (`Combatant.ammoUid`, hotbar). MDG 57 l.45-59 */
  ammoUid?: string;
  /** Munition CAPTURÉE dans le coup chargé de la pièce (uid dans `ammo`) : posée à l'achèvement du Test étendu de
   *  recharge, consommée au tir. La munition se fixe AU CHARGEMENT : changer la sélection d'une pièce chargée la
   *  DÉCHARGE (`docs/plans/2026-08-16-hud-combat.md`, §1). */
  loadedAmmoUid?: string;
  /** La pièce ne tire plus (`refusDeLaPiece`). EW 17 l.32 */
  horsService?: true;
  /** La nacelle qui la porte est instable (`nacelleInstable`). DPG 29 l.38 */
  instable?: true;
  /** Le coup coincé dans la pièce, qui ne tire ni ne se recharge tant qu'il y reste (`refusDeLaPiece`). DPG 30 l.165-167 */
  minuterie?: MinuterieDePiece;
}

/** Les Rounds où un coup reste coincé dans sa pièce ; à leur terme il repart, ou il y éclate à ce DR. DPG 30 l.165-167 */
export interface MinuterieDePiece { rounds: number; explosion?: { dr: number } }

/** Set d'armes nommé (les 2 mains). `secondaire` ignoré si l'arme `main` est à 2 mains. uids → ItemInstance. */
export interface WeaponLoadout {
  id: string;
  main?: string;
  secondaire?: string;
}
