/** Types partagés du moteur de règles WFRP v4. */
import type { CibleDesignee, CibleNommee } from '../data/schemas/grammaire/cibleDesignee';
import type { IdDeHerosDuRoster } from '../lib/idDeHerosDuRoster';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import type { HitLocation } from './localisations';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import type { EntreeDe } from '../data/schemas/datasets';
import type * as structuresDef from '../data/schemas/defs/combat/structures';
import type * as vehiclesDef from '../data/schemas/defs/voyage/vehicles';
import type { WeaponLoadState } from './weaponLoad';
import type { NonAffichable, PlayerText } from '../i18n/playerText';
import type { DiceSpec } from './dice';
import type { Duration } from './duration';
import type { ExposureLevel } from './corruption';
import type { ConsumableDuration } from './consumables';
import type { CritTestNode } from '../data/criticals';
import type { ReachId, ProprietesIntrinsequesDObjet, ProprietesIntrinsequesDArme } from './items/arme';
import type { CibleEnVue, CodexTarget, ModProvenance, RangeeDe } from './ruleRefs';
import type { WallSide as WallSideCanon } from '../data/schemas/grammaire/arete';
import type { ArmourBypass, ParadeDeCorruption, SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import type { CibleEtendue } from '../data/schemas/grammaire/valeurs/plages';
import type { EssaiDArmure } from '../data/schemas/grammaire/valeurs/armure';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs/combat';
import type { EffetDurableId, PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import type { NatureDeMention } from '../data/schemas/grammaire/valeurs/monnaie';
import type { GenreDeDeuxJets } from './combatFeatures/types';
import type { DotationDeMention } from '../data/schemas/grammaire/reference';
import type { StagePosting } from './postesDEtape';
import type { ChoixDeDotation } from './trappingChoices';
import type { RegimeDeBord } from './disease';
import type { DiseaseExposure } from './expositionDeMaladie';
import type { ActionId, NightStakeId } from '../data/index';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { MenaceId } from './menace';
import type { Coeur } from './modeleDeProgression';
import { POLITIQUES_DU_COEUR, type PolitiqueDuCoeur } from './politiqueDuCoeur';
import type { Elan } from './elan';
import type { DrsDuCtx } from './formule';
import type { Conservation, EtatDeRecolte } from './harvest';
import type { RaisonDuRetrait } from './raisonsDePresence';

declare const MAXIMUM_DES_BLESSURES: unique symbol;
/**
 * Le maximum de Blessures DÉRIVÉ d'un porteur (#1463) : `blessuresPosees` et `blessuresReconciliees`
 * (`engine/characteristics.ts`) le forgent. Le type refuse un nombre posé à la main (littéral, spread
 * sans cast) et l'affectation (`readonly`) ; le lint `murs/marques` (`oxlint.config.mjs`) refuse le cast
 * qui NOMME la marque (`x as MaximumDesBlessures`, `<MaximumDesBlessures>x`, alias de type).
 *
 * TROIS LIMITES ASSUMÉES — ce que NI le type NI le lint ne couvrent, le sélecteur filtrant par NOM :
 *  1. `Object.assign(c.wounds, { max })` : la cible n'est pas lue au type de la marque ;
 *  2. le cast de l'objet par type INDEXÉ, `{ ...c.wounds, max } as Combatant['wounds']` ;
 *  3. le cast du champ par type INDEXÉ, `n as Combatant['wounds']['max']`.
 * Dans ces cas c'est la relecture du site qui couvre, pas le compilateur. Sonde `built-brand-lint.test.ts`.
 */
export type MaximumDesBlessures = number & { readonly [MAXIMUM_DES_BLESSURES]: true };

/** Libellés d'AFFICHAGE de l'axe d'Allonge, PAR id d'axe (`ReachId`, `engine/items/arme.ts` —
 *  LDB 62 l.154-162). Toute LOGIQUE d'Allonge passe par `reachIdOf`/`reachRankOf`, jamais par ce libellé. */
export const REACH_LABELS = {
  personnelle: 'Personnelle',
  'tres-courte': 'Très courte',
  courte: 'Courte',
  moyenne: 'Moyenne',
  longue: 'Longue',
  'tres-longue': 'Très longue',
  considerable: 'Considérable',
} as const satisfies Record<ReachId, string>;

/** Allonge de l'Arme improvisée (LDB 62 l.31) : HORS de l'échelle des sept longueurs (l.154-162),
 *  donc sans rang — aucune comparaison de longueur ne peut s'y conclure. */
export const REACH_VARIABLE = 'Variable';

/** Vocabulaire FERMÉ de l'Allonge de mêlée en donnée : un libellé de l'axe, ou « Variable ». */
export type ReachValue = (typeof REACH_LABELS)[ReachId] | typeof REACH_VARIABLE;

/** Les 10 Caractéristiques. id STABLE = slug plein (convention du repo — #311, `CC`/`CT`/… était
 *  l'exception qui invitait l'imitation) : l'affichage (abréviation/libellé) vient de
 *  `characteristics.json`/`CHAR_LABELS`, jamais du littéral de la clé — une clé ne se rend JAMAIS
 *  telle quelle à l'écran. */
export const CHAR_KEYS = [
  'capacite-de-combat',
  'capacite-de-tir',
  'force',
  'endurance',
  'initiative',
  'agilite',
  'dexterite',
  'intelligence',
  'force-mentale',
  'sociabilite',
] as const satisfies readonly IdsParEspace['characteristics.json'][];
export type CharKey = (typeof CHAR_KEYS)[number];
/** `k` est-il l'une des 10 Caractéristiques (`CHAR_KEYS`) ? */
export const estCharKey = (k: string): k is CharKey => (CHAR_KEYS as readonly string[]).includes(k);

// Libellés FR dérivés du catalogue i18n (source unique des textes — plan évacué → #320).
export const CHAR_LABELS: Record<CharKey, string> = {
  'capacite-de-combat': t('char.capacite-de-combat'),
  'capacite-de-tir': t('char.capacite-de-tir'),
  force: t('char.force'),
  endurance: t('char.endurance'),
  initiative: t('char.initiative'),
  agilite: t('char.agilite'),
  dexterite: t('char.dexterite'),
  intelligence: t('char.intelligence'),
  'force-mentale': t('char.force-mentale'),
  sociabilite: t('char.sociabilite'),
};

export type Characteristics = Record<CharKey, number>;

export { LOCALISATIONS_DE_COUP, type HitLocation } from './localisations';

export const HIT_LOCATION_LABELS: Record<HitLocation, PlayerText> = {
  tete: t('hitloc.tete'),
  brasG: t('hitloc.brasG'),
  brasD: t('hitloc.brasD'),
  corps: t('hitloc.corps'),
  jambeG: t('hitloc.jambeG'),
  jambeD: t('hitloc.jambeD'),
};

/**
 * Forme du corps d'une créature, pour la LOCALISATION d'impact (LDB « Point d'Impact des Créatures »
 * p.312). Humanoïde/quadrupède/oiseau partagent le Tableau humanoïde (p.159) — seules les ÉTIQUETTES
 * changent (quadrupède : membres antérieurs/postérieurs ; oiseau : ailes) et les Tableaux de Critiques
 * sont les mêmes. Serpent & araignée utilisent les « Localisations Alternatives » (p.312) ; centaure et tentacules, les
 * tables de BNO p.8. `bipede` : deux jambes, aucun bras ; `apode` : deux bras, aucune jambe. #6450
 */
export const FORMES_DE_PERSONNAGE = ['humanoide', 'quadrupede', 'oiseau', 'serpent', 'araignee', 'centaure', 'tentacules', 'bipede', 'apode'] as const;
/** La table de Localisation d'une espèce, que son plan de bestiaire déclare (`planDeBestiaire.localisations`). LDB 76 l.15-29 */
export type FormeDePersonnage = (typeof FORMES_DE_PERSONNAGE)[number];
export type BodyShape = FormeDePersonnage | 'vehicule' | 'structure' | 'engin' | 'objet' | 'army';

/** Côté d'arête de mur — DÉRIVÉ du canon `wallSideSchema` (`data/schemas/grammaire/arete.ts`),
 *  import de TYPE seul : le moteur PUR ne dépend ni de l'état ni d'un module zod à l'exécution
 *  (cf. `Combatant.structureEdge`). */
export type WallEdgeSide = WallSideCanon;

/** Étiquettes de localisation propres à une forme (surchargent HIT_LOCATION_LABELS ; LDB 76 l.17-29).
 *  `vehicule` (véhicule/embarcation à coque — EDOC 040-047, MoR ch.5, MDG 13) : ses localisations
 *  (coque/gréement/roues/avirons…) sont PILOTÉES PAR DONNÉES (table par véhicule) : aucune étiquette en
 *  dur ici, et aucun chemin de résolution ne lit encore ces tables (#673 volet localisations, bloqué
 *  par l'extraction #678). */
export const BODY_SHAPE_LOC_LABELS: Record<BodyShape, Partial<Record<HitLocation, PlayerText>>> = {
  humanoide: {},
  quadrupede: { brasG: t('hitloc.quadrupede.brasG'), brasD: t('hitloc.quadrupede.brasD'), jambeG: t('hitloc.quadrupede.jambeG'), jambeD: t('hitloc.quadrupede.jambeD') },
  oiseau: { brasG: t('hitloc.oiseau.brasG'), brasD: t('hitloc.oiseau.brasD'), jambeG: t('hitloc.oiseau.jambeG'), jambeD: t('hitloc.oiseau.jambeD') },
  serpent: {}, // n'expose que Tête / Corps
  araignee: { jambeD: t('hitloc.araignee.jambeD'), corps: t('hitloc.araignee.corps') }, // n'expose que Tête / Pattes / Abdomen
  centaure: {},
  tentacules: { tete: t('hitloc.tentacules.tete'), brasD: t('hitloc.tentacules.brasD') }, // LDB 76 l.21
  bipede: {}, // n'expose que Tête / Corps / Jambes
  apode: {}, // n'expose que Tête / Bras / Corps
  vehicule: {}, // localisations data-driven (coque/gréement/…)
  structure: {}, // structure de siège (porte/mur/tour, ADE II 29) — pas de Tableau de Localisation propre
  engin: {}, // engin de siège (affût servi, AA 78 l.3-59) — INERTE, jamais de Localisation (isInanimate)
  objet: {}, // objet noté BE et B (EDO 80 l.13), jamais de Localisation (isInanimate)
  army: {}, // armée abstraite (Combat de masse, ADE II 26-29) : porte-Puissance inerte (wounds), jamais rendue ni localisée
};

/** Étiquette FR d'une localisation pour une forme de corps (LDB 76 l.17-29). Forme inconnue/absente de
 *  la table → libellés humanoïdes (`HIT_LOCATION_LABELS`), comme `hitLocationByShape` retombe sur
 *  `humanoide` — les deux jumeaux tolèrent une forme hors table. Posée ICI (module FEUILLE) et
 *  ré-exportée par `combat.ts` : `trauma.ts` en a besoin, et `combat.ts` importe déjà `trauma.ts`. */
export function locationLabel(loc: HitLocation, shape: BodyShape = 'humanoide'): PlayerText {
  return BODY_SHAPE_LOC_LABELS[shape]?.[loc] ?? HIT_LOCATION_LABELS[loc];
}

/** Paliers de Disponibilité, dans l'ordre IMPRIMÉ par le tableau (LDB 59 « Disponibilité »). Tuple
 *  RUNTIME : les schémas zod le consomment tel quel (`availabilitySchema`, `src/data/schemas/grammaire/valeurs/enums.ts`),
 *  donc la donnée et le type ne peuvent plus diverger d'un palier. L'ORDRE porte l'échelle de rareté
 *  (indice 0 = le plus courant) : le Troc (`LDB 59 l.66-76`) et la « Baisse des prix » (`l.60`) s'y
 *  indexent, l'artisanat y décale d'un cran (`craftEconomy`) — aucune échelle recopiée à côté. */
export const AVAILABILITIES = ['commune', 'limitee', 'rare', 'exotique'] as const;
/** Disponibilité d'un objet/équipement (LDB 59 « Disponibilité ») — FOYER UNIQUE du concept :
 *  Test de Disponibilité au marché (`disponibilite`), Difficulté d'Artisanat (`activities`),
 *  décalage par qualité (`craftEconomy`). */
export type Availability = (typeof AVAILABILITIES)[number];
/** L'objet d'un ouvrage : un Équipement du catalogue, ou un engin de siège. LDB 23 l.74 ; DPG 33 l.29 */
export interface ObjetOuvre { type: 'trapping' | 'engin'; id: string }
/** Un ouvrage qu'un héros mène d'un interlude à l'autre (`Combatant.ouvrages`) : l'Activité qui l'a engagé, ses DR réunis
 *  (`fait`) sur ceux à réunir (`cible`), et ce qu'il fait — un objet du catalogue (`objet`), une Qualité sur un objet possédé
 *  (`pose`), ou un travail à DR fixe aux `options` prises, par groupe. LDB 23 l.74-100 ; LSS 42 l.15-106 ; DPG 33 l.7 */
export interface OuvrageEnCours {
  uid: string;
  activite: string;
  fait: number;
  cible: number;
  /** Les degrés d'échec de ses Tests manqués, d'un travail qui les compte (`ouvrage.degresDEchec`). DSLF 041 l.99 */
  echecs?: number;
  /** `spec`, le Sort ou le Groupe qu'il portera ; `composant`, l'état des pièces versées et si l'une fut prise sur une
   *  dépouille (ZI 47 l.15-33, ZI 48 l.51) ; une invention y vit aussi, son Plan réussi : `aConstruire` jusqu'à
   *  l'engagement de sa Construction, `drDuPlan` les DR du Plan ajoutés à chacun de ses Tests (CRB 048 l.163-170) ;
   *  `concoction`, le Talent qui le mène sans atelier (`ItemInstance.concoction`) ; `brassage`, la voie d'une potion (VDM 75 l.238-245) ; `sort`, `enc` et `sansAleas`, ce qu'y laisse
   *  l'op `ouvrageEnCours`. CRB 021 l.149 ; HEPG 45 l.87-215 */
  objet?: { id: Id<'trapping'>; spec?: string; atouts: string[]; defauts: string[]; difficulty: Difficulty; composant?: { etat: Conservation; prisDeForce?: true }; aConstruire?: true; drDuPlan?: number; concoction?: string; brassage?: { voie: string }; sort?: 'pris' | 'rouvert'; enc?: number; sansAleas?: true };
  /** La rune ou l'Atout de Fabrication, sur l'exemplaire `objet` ; d'une rune, son argument, la phrase qu'elle retient et le défaut
   *  pris contre des DR. DPG 33 l.7, l.49 ; DPG 34 l.53, l.271 ; LSS 42 l.95 */
  pose?: { id: Id<'quality'>; objet: ObjetOuvre & { uid: string }; spec?: string; phrase?: string; defaut?: true };
  options?: Record<string, string[]>;
  /** Le Test qui précède ses DR (`ouvrage.prealable`) reste à réussir. VDM 21 l.113 */
  aPreparer?: true;
  /** Le lieu où il se mène, quand il ne se poursuit que là. LSS 42 l.15 */
  lieu?: IdDeLieu;
  /** Une séance s'y est faite cet interlude. LSS 42 l.44 */
  oeuvre?: true;
  /** Ceux qui l'ont poursuivi, et celui d'entre eux qui tient le Test de l'équipe (`equipe.voie`). LSS 42 l.17 */
  equipiers?: string[];
  specialiste?: string;
}
/** Les Disponibilités qui se TESTENT au d100 (LDB 59 l.25-30) : Commune est toujours en stock,
 *  Exotique jamais — seules ces deux-là portent un %. Sous-ensemble NOMMÉ dérivé du canon : c'est le
 *  SEUL site qui nomme ce couple, et `unions-canon.test.ts` verrouille son égalité avec le schéma zod
 *  qui le nomme (`dispoPctAvailabilitySchema`). */
export type TestedAvailability = Extract<Availability, 'limitee' | 'rare'>;
/** Les Disponibilités dont l'Évaluation ne rend qu'une FOURCHETTE (LDB 59 l.41) — 2ᵉ et dernier
 *  sous-ensemble MÉTIER du canon, nommé ICI comme le premier : `satisfies` le tuple, donc un palier
 *  renommé ou retiré ne compile pas. Consommé par `engine/appraisal`. */
export const APPRAISED_AVAILABILITIES = ['rare', 'exotique'] as const satisfies readonly Availability[];

/** Référence à un Trait/Amélioration naval du catalogue (`naval-traits.json`) par id STABLE (slug) — JAMAIS
 *  le libellé (principe : référencer par id, pas par nom). `value` = Indice d'un Trait `ranked` (« Renforcé 2 »
 *  → `{ id: 'renforce', value: 2 }`) ; absent = Indice 1. Le libellé verbatim reste dans le catalogue
 *  (résolu pour l'affichage via `findNavalTrait(id)?.label`). Même esprit que `TraitInstance`, registre distinct. */
export type NavalTraitRef = import('zod').z.input<typeof import('../data/schemas/grammaire/reference').navalTraitRefSchema>;

/**
 * Véhicule / embarcation à coque — FOYER UNIQUE de la donnée (`src/data/vehicles.json`), data-driven.
 * Le même enregistrement porte TROIS facettes indépendantes :
 *  - `purchase` : achat (prix + disponibilité), lu par le marché ;
 *  - `travel` : passage payant (Déplacement km/h + classes), lu par `engine/travel` ;
 *  - `hull` : profil type-créature (Endurance + Blessures + forme + propulsion), permettant au véhicule
 *    de devenir un `Combatant` qui encaisse des dégâts (incidents EDOC, Critiques MoR/MDG).
 * Une monture, elle, reste une CRÉATURE (`creatures.json` → `Combatant`) ; ce type ne couvre que les
 * coques inertes (chariots, barges, navires).
 */
export type VehicleData = EntreeDe<typeof vehiclesDef>;

/**
 * Structure DESTRUCTIBLE de siège (ADE II 26-29 « Le théâtre de la guerre », table « Barricades et
 * protections typiques ») — porte / mur / tour visé par les armes de siège. Même patron type-créature à
 * PV que la facette `hull` de `VehicleData` : la structure devient un `Combatant` qui encaisse les Dégâts
 * via la langue UNIQUE `GameOp`/`woundsFromHit` (cf. `engine/structures.ts`). RAW dit lui-même que
 * Structure / Véhicule / Navire suivent le MÊME modèle Endurance/Blessures + table de Critiques (AA 76 l.7, AA 77 l.24).
 */
export type StructureData = EntreeDe<typeof structuresDef>;

export interface SkillInstance {
  /** id STABLE de la Compétence (langue-indépendant) ; l'affichage résout en libellé via `skillInstanceLabel`. */
  id: string;
  spec?: string;
  characteristic: CharKey;
  advances: number;
}

export interface TalentInstance {
  /** id STABLE du Talent (langue-indépendant) ; la spec est séparée (plus de libellé concret stocké). */
  talentId: string;
  spec?: string;
  times: number;
  /** Le nombre de Sorts qu'il offre, fixé à son acquisition quand son barème le tire d'un Bonus (`fixerLesSortsOfferts`). LDB 10 l.711 */
  sortsOfferts?: number;
  /** Le seul contexte de Test où il sert ; absent : partout. VDM 31 l.27 */
  contexte?: ContexteDeTest;
}

export interface ReferenceDeCouleur {
  id: string;
  colonne: string;
}

export type CouleurDePersonnage = ReferenceDeCouleur | { label: string };

export type CouleursDesYeux = readonly [CouleurDePersonnage] | readonly [ReferenceDeCouleur, ReferenceDeCouleur];

/** Détails supplémentaires d'un héros (LDB 05 étape 6 — cosmétique, aucune règle). */
export interface HeroDetails {
  age?: number;
  /** Taille en cm. */
  height?: number;
  yeux?: CouleursDesYeux;
  cheveux?: CouleurDePersonnage;
  /** L'`id` de la rangée imprimée de l'ascendant et celle de chaque demeure céleste (`house`, id de `celestialHouses`) ;
   *  le signe astral vit sur `Combatant.star`. ADE II 20 l.84-108 */
  ascendant?: string;
  dwellings?: { house: string; sign: string }[];
}

/** Ignorance de PA : vocabulaire déclaré par `armourBypassSchema` (`data/schemas/grammaire/mecanique/valeursDOp.ts`).
 *  Calcul : `engine/armourBypass.bypassedAP`. */
export type { ArmourBypass };

/** Spécification STRUCTURÉE des Dégâts d'arme (LDB 62). La présence du token `BF` (Bonus de Force) est
 *  PORTEUSE de sens — exprimée explicitement par `plusBF`, jamais par accident de chaîne. `flat` DÉJÀ
 *  résolu (négatif autorisé : Indice −2). `bare` : « +BF » NU (Tentacule/Piétinement) ≠ « +BF+0 ». `bfInclus` : `flat` est un Indice qui
 *  inclut déjà le BF du porteur (`TraitData.bfInclus`), sa part passive s'y ajoute (`effectiveWeaponDamage`). `talentsInclus` :
 *  ce que `flat` compte déjà des Dégâts en plus des Talents (`TraitInstance.talentsInclus`), lu par `talentDamageBonus`.
 *  `literal` = escape hatch pour les Dégâts non chiffrables (« Spécial »). Affichage dérivé par
 *  `damageString` ; remplace la chaîne « +BF+4 » re-parsée par regex au runtime. */
export type WeaponDamageSpec =
  | { literal: string }
  /** Dégâts « – » imprimés : une touche sans prise (`SansPrise` 'sans-degats'). LDB 62 l.76 ; AA 78 l.58 ; #4202. */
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

export interface Weapon extends ProprietesIntrinsequesDArme, Omit<WeaponLoadState, 'minuterie'> {
  label: string;
  /** Celui de l'artefact dont elle se projette (`ItemInstance.nomTu`). */
  nomTu?: string;
  type: 'melee' | 'distance';
  /** Dégâts d'arme STRUCTURÉS (cf. `WeaponDamageSpec`) — ex. `{plusBF:true,flat:4}` (« +BF+4 »). */
  damage: WeaponDamageSpec;
  qualities: QualityInstance[];
  /** AA 48 l.59-67 ; ADE I 41 l.82 */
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
   *  poudre-noire, AA 78 l.44-59) quand `subType` porte la catégorie de catalogue (« armes-de-siege »).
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
   *  (`weaponPassiveOps`). ZI 44 l.61 */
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
  /** Il ne dure que l'effet qui le tient (`ActiveEffect.enchantRef`) : l'arme passée à un autre le perd (`recevoirLObjet`). LRCC 23 l.449 */
  passager?: true;
  /** Passifs d'ARME conférés — MÊME vocabulaire que le `passive` d'un Atout/Défaut du registre, lu au MÊME
   *  point (`weaponPassiveOps`). VDM 33 Défaut : « −1 DR à tous les Tests pour attaquer avec elle ». */
  passive?: import('../data/schemas/grammaire/mecanique/typesDesOps').OpPassive[];
  /** Ce qu'était l'objet dont l'altération a changé la matière (`CHAMPS_DE_LA_MATIERE`), rendu à son retrait
   *  (`dropExpiredGrantedWeapons`). ISS 10 l.31-35 */
  origine?: Pick<ItemInstance, import('./items/usure').ChampDeLaMatiere>;
}

/** Points d'Armure par localisation. */
export type ArmourPoints = Record<HitLocation, number>;

/** id d'un État — slug d'`etats.json`. OUVERT (string) : les États sont de la DONNÉE éditable au Codex,
 *  on peut en CRÉER. Les 12 États canoniques (LDB 16) à comportement moteur sont référencés par le moteur
 *  via la constante `COND` (engine/conditions) — pas d'union fermée qui interdirait la création. Le libellé
 *  affiché se résout via `conditionLabel`/`findConditionById`. */
export type ConditionId = string;

/** Ce que la source d'un pion oppose à qui s'en libère (`recover.opposedBy`). LDB 16 l.66 ; CRB 042 l.77-79 */
export interface Entrave {
  /** Le combattant qui entrave : sa Force s'oppose, s'il est en état d'agir, à défaut de valeur figée. LDB 16 l.66 */
  sourceId?: string;
  /** Force figée à la pose (op `condition.escapeStrength`), opposée même source absente. LDB 16 l.66 */
  escapeStrength?: number;
  /** DR exigés d'un Test non opposé (op `condition.escapeThreshold`), prioritaires sur toute Force. ZI 13 l.51 */
  escapeThreshold?: number;
  /** L'échec ajoute un pion de la même entrave (op `condition.entangleOnFail`). ZI 13 l.51 */
  entangleOnFail?: boolean;
  /** Dégâts de toute tentative, valeur de donnée (op `condition.struggleDamage`). ZI 13 l.53 */
  struggleDamage?: number;
}

export interface ConditionInstance {
  /** Le dernier saignement retient seul ce pion Inconscient. CRB 042 l.55+135 */
  reveilALArretDuSaignement?: true;
  /** Tous les critiques partageant ce pion non cumulable. CRB 038 l.202 */
  critiquesLies?: string[];
  /** Rangs des seuls pions natifs qui ont leur propre suite. CRB 038 l.111+114+117+132 */
  pionsLies?: (ConditionLocks & {
    rang: number; jusquA?: number; minutesADater?: number; roundsLeft?: number; main?: Main; critiqueId?: string; deverrouillerSeulement?: true;
    /** L'occurrence de la Blessure critique qui l'a posé (`OpsCtx.regenerable`) ; sans suite propre. */
    regenerable?: string;
    /** Uid de l'arme qui tient ce pion : elle ne frappe pas tant qu'il dure (`refusDeLArmeSansCible`). LDB 62 l.256 ; CRB 086 l.238 ; CRB 042 l.79 */
    armeQuiEntrave?: string;
    /** L'objet, le sort ou la Prière, avec son `lancer`, ou le symptôme, qui a posé ce pion, que son antidote ou `leverLEffetDurable` retire, ou la règle, dont la suspension tait ses
     *  pénalités aux Tests (`passiveMods`) ; sans suite propre. CRB 040 l.5-7 ; EDOC 104 l.52 ;
     *  Lustria 83 l.72 ; LSS 38 l.15 ; LDB 46 l.163 ; AU2 24 l.90 */
    source?: EffectSource;
    /** Ce qui a posé ce pion est magique : ses Dégâts blessent l'Éthéré (`pionsQuiBlessent`) ; sans suite propre. LDB 85 l.134 */
    magique?: true;
    /** Ce que la source de ce pion oppose à qui s'en libère ; sans suite propre. LDB 16 l.66 */
    entrave?: Entrave;
    /** Difficulté des Tests qui éliminent ce pion, dictée par sa pose (op `condition.difficulty`), lue par
     *  `difficulteDeLEtat` ; sans suite propre. LDB 16 l.70 ; MDG 88 l.56 */
    difficulty?: Difficulty;
    /** Ce pion inflige ses Dégâts au porteur que l'État ne blesse pas (`etatSansDegats`) : sa source est magique, hors du
     *  Domaine admis. VDM 83 l.151 */
    blesse?: true;
    /** La partie de la coque que ce pion touche. MDG 68 l.24 */
    emplacement?: string;
  })[];
  /** id de l'État (slug d'etats.json) — ≠ libellé (résolu à l'affichage via `conditionLabel`). */
  id: ConditionId;
  value: number; // certains États s'empilent (ex. Hémorragique)
  /** Auteur de la dernière pose qui en nomme un (`sourceDeLEtat`) ; un État qui s'oppose à sa source le porte par pion
   *  (`Entrave.sourceId`). #5347 */
  sourceId?: string;
  /** DR déjà réunis du Test étendu qui retire l'État (`EtatData.recover.drCible`). MDG 67 l.27 */
  drCumule?: number;
  /** Le cavalier que cet État retient s'est accroché à sa monture (`corpsQuiForce`). AA 69 l.29 */
  tenuEnSelle?: true;
  /** Durée en Rounds d'un État non cumulable, décrémentée en fin de Round : l'État se dissipe à 0. Une pose de plus garde la
   *  durée la plus longue (`garderLaPlusLongue`) ; un État cumulable porte la sienne par pion (`pionsLies`). LDB 16 l.115 */
  roundsLeft?: number;
  /** Fins de Round écoulées depuis la pose, posé à 0 sur l'État dont un effet `onRoundEnd` porte une période (`tousLes`) et compté par
   *  `tickDurations` ; remis à 0 à la pose de l'État qu'exige la porte de cet effet ; lu par `sourcesDEtats`. LDB 16 l.74 ;
   *  CRB 042 l.73, l.103 */
  roundsDepuisLaPose?: number;
  /** Le prochain retrait de cet État ne joue pas : posé au gain chez un porteur dont un Trait le diffère
   *  (op `retraitDiffere`), consommé par la porte de retrait (`retirerLEtat`). CRB 115 l.62 */
  retraitDiffere?: true;
  /** Échéance d'HORLOGE (minute `gameTime`) d'un État non cumulable à durée en heures/minutes, posée par `poserLEtat` (op
   *  `condition.durationHours`), purgée par `purgeClockEffects`. Exclusif de `roundsLeft`. LDB 72 l.18 */
  untilTime?: number;
  /** Minutes d'horloge posées sans l'heure, comme sur un pion lié ; `daterLesDurees` les date. CRB 042 l.95 */
  minutesADater?: number;
  /** Durée de RENCONTRE : l'État tombe à la clôture du combat (`carryOverState`) ou à l'Aide médicale
   *  (`releaseConditionLocks`), et ne se retire pas autrement ; une pose sans durée l'efface. Exclusif de `roundsLeft`
   *  et `untilTime`. LDB 18 l.53 ; arbitrage #4948 */
  finDeRencontre?: true;
  /** VERROU conditionnel (LDB 18 : Blessures critiques) : un État posé par un Critique ne peut être RETIRÉ
   *  que lorsque cette Condition (algèbre flowCore) est VRAIE. Ex. « Aveuglé qui ne peut pas être retiré
   *  tant que tous les États Hémorragique n'ont pas été éliminés » (Tête 46-50) ⇒ `compare {etat:
   *  'hemorragique'} == 0`. Tant que le verrou tient, `retirerLEtat` (dont l'auto-dissipation) est INERTE
   *  sur cet État. Évalué par `isConditionLocked`. */
  lockedUntil?: import('./flowCore').Condition;
  /** VERROU d'ACTE de soin (LDB 18) : un État posé par un Critique « ne peut être retiré que par [acte] »
   *  (Aveuglé/Sonné/Inconscient « par Aide Médicale », Hémorragique « par Chirurgie »). Porté sur l'INSTANCE
   *  (aucun trauma porteur), levé par l'acte NOMMÉ via `releaseConditionLocks` (qui RETIRE alors l'État —
   *  l'acte est ce qui le « soigne »). Tant qu'il est posé, `retirerLEtat` (récupération naturelle,
   *  auto-dissipation) est INERTE sur cet État. Évalué par `isConditionLocked`. */
  unlockBy?: ConditionUnlock;
  /** MARQUAGE d'un État DÉRIVÉ d'un canal PASSIF (op `condition` dans `passive`/`passiveBySeverity` —
   *  LDB 20 l.164 Fièvre (Grave) → Inconscient, l.182 Malaise → Exténué) : combien des `value` pions de
   *  cette instance ont été posés par la réconciliation (`stacks`), et QUI les porte (`src`, l'entité
   *  émettrice en ids stables — elle NOMME la ligne de journal). Écrit et lu par `syncDerivedConditions`
   *  (engine/conditions), SEUL propriétaire : ces pions-là partent quand le fait source cesse, et une
   *  instance SANS ce champ (KO natif à 0 PB, Sonné d'un coup) n'est jamais touchée par la réconciliation. */
  derivedFrom?: { stacks: number; src?: CodexTarget; sansSuite?: true };
}

/** Les DEUX verrous de retrait d'un `ConditionInstance`, groupés — champ `pose` de `poserLEtat`
 *  (prédicat d'état `LDB 18`, acte de soin `LDB 18`). */
export interface ConditionLocks {
  lockedUntil?: import('./flowCore').Condition;
  unlockBy?: ConditionUnlock;
}

/** Acte de soin qui LÈVE un verrou d'État de Critique (LDB 18). `medicalAid` = une des 3 formes d'Aide
 *  Médicale (Guérison réussie / bandage-cataplasme / sort-prière de soin) ; `surgery` = acte de Chirurgie ;
 *  `magic` = soin magique (qui compte AUSSI comme Aide Médicale, LDB 18 l.309 → lève aussi `medicalAid`) ;
 *  `priere` = Test de Prière, que la donnée de l'effet joue (`removeCondition.verrouCompris`). CRB 065 l.46, l.56 ;
 *  `toilette` = se laver et se changer, au repos ou par un Sort (`faireLaToilette`). LDB 46 l.68 ; VDM 10 l.238 */
export type ConditionUnlock = 'medicalAid' | 'surgery' | 'magic' | 'priere' | 'toilette';

/** SENTINELLE de portée d'une `CastPenalty` RUNTIME : toute magie (Prière + Langue + Focalisation).
 *  C'est la projection de l'op `castPenalty` SANS référence de Compétence (`src/engine/ops/jets.ts`). */
export const ALL_MAGIC = 'all';

/** Pénalité/blocage d'incantation temporisé (contrecoups des tables d'Imparfaites /
 *  Colère des dieux — LDB 46 l.34-83, LDB 40 l.52-86). Une seule des deux durées :
 *  `roundsLeft` (échelle tactique) ou `untilTime` (minutes d'horloge `gameTime`). */
export interface CastPenalty {
  label: string;
  /** Entité SOURCE de la pénalité (`OpsCtx.source`) : sa fiche Codex (`effectRef`). */
  source?: EffectSource;
  /** Compétence visée (id stable skills.json), ou `ALL_MAGIC`. */
  skill: string;
  /** Modificateur (négatif) à la valeur de Test (« Langue maladroite −10 »). */
  mod?: number;
  /** Tests interdits (« Vous abusez de ma patience », « Propos ésotériques »…). */
  blocked?: boolean;
  /** Avec `blocked` : ni Contre-sort ni dissipation. ADE3 56 l.137 */
  dissipation?: boolean;
  /** « Pensez à vos actes » : tout Test de Prière réussi est plafonné à 0 DR. */
  maxZeroDR?: boolean;
  /** `ouvert` : ne vaut qu'au Test de lancement d'un sort qu'un effet `sortOuvert` ouvre au porteur. Lustria 87 l.143 ;
   *  `id` : ne vaut qu'à ce sort, que l'auteur vient de dissiper. DPG 34 l.225 */
  sort?: 'ouvert' | { id: string };
  /** Ne vaut qu'au Test de lancement de ces sorts. DPG 34 l.301 */
  sorts?: string[];
  /** L'Imparfaite que tire tout double de ses Tests de magie, et ses Tests qu'un double fait échouer. HEPG 42 l.123-125 */
  doublesImparfaits?: 'mineure' | 'majeure';
  doublesRates?: 'dissipation' | 'horsMagie';
  /** Domaine dont se sert le Test que `mod` vise. LDB 48 l.195 */
  domaine?: string;
  /** Vaut pour la prochaine aventure, purgée à l'ouverture de l'intermède suivant (`purgeAdventureEffects`). */
  aventure?: true;
  roundsLeft?: number;
  untilTime?: number;
}

/** Nature de l'ENTITÉ qui a produit un effet — vocabulaire fermé, chaque valeur adossée à une
 *  catégorie du Codex (table `CATEGORY_BY_SOURCE_KIND` ci-dessous). */
export type EffectSourceKind =
  | 'sort' | 'priere' | 'talent' | 'trait' | 'objet' | 'qualite' | 'maladie' | 'symptome'
  | 'mutation' | 'etat' | 'psychologie' | 'manoeuvre' | 'creature' | 'activite' | 'regle' | 'regleOptionnelle'
  | 'jeuDeTaverne' | 'action' | 'domaine' | 'station' | 'dieu' | 'motivation' | 'ambition' | 'jauge' | 'optionDeCreation' | 'voieDeDeplacement' | 'phenomene'
  // Un facteur environnemental d'une bataille de masse. ADE II 29 l.202-213
  | 'aleaDeBataille' | 'chansonDeMarin'
  // Ce qu'un plan de carrière donne à l'engagement (`aLEngagement`). MyEdO/game#5215 ; un secret de prétiré (`secrets`). EDOC 145 l.508
  | 'planDeCarriere' | 'pretire' | 'petitProdige' | 'competence'
  // Une rangée à `id` d'une table d'effets, gardée par son porteur (`rollTable.memoriser`). VDM 10 l.239
  | 'rangee'
  // Une RANGÉE tirée d'une table d'Incantation Imparfaite ou de Colère des dieux (`miscastRowSource`). LDB 46 ; LDB 40
  | 'imparfaite';

/** Catégorie Codex de CHAQUE nature de source — table TOTALE, SOURCE UNIQUE des deux consommateurs :
 *  le routage d'affichage d'une pastille (`chipCodex`) ET la descente de l'ENJEU d'un jet à l'entité qui
 *  l'exige (#1117). Elle vit ICI, à côté du vocabulaire qu'elle indexe : une copie chez l'un des deux
 *  aurait fait DEUX vérités pour une seule question. */
export const CATEGORY_BY_SOURCE_KIND = {
  sort: 'spells', priere: 'spells', talent: 'talents', trait: 'traits', objet: 'trappings',
  qualite: 'qualities', maladie: 'maladies', symptome: 'symptoms', mutation: 'mutations',
  etat: 'etats', psychologie: 'psychologies', manoeuvre: 'maneuvers', creature: 'creatures',
  activite: 'activities', regle: 'regles', regleOptionnelle: 'reglesOptionnelles', jeuDeTaverne: 'tavernGames', action: 'actions', domaine: 'domains', station: 'stations', dieu: 'gods', motivation: 'motivations', ambition: 'sortesDAmbition', jauge: 'jauges', optionDeCreation: 'optionsDeCreation', voieDeDeplacement: 'voiesDeDeplacement', phenomene: 'arcanePhenomena',
  rangee: 'effectTableRows', imparfaite: 'imparfaiteRows', aleaDeBataille: 'massBattleHazards', planDeCarriere: 'plansDeCarriere', pretire: 'pregens', chansonDeMarin: 'seaShanties', petitProdige: 'petitsProdiges', competence: 'skills',
} as const satisfies Record<EffectSourceKind, string>;

/**
 * Famille d'un modificateur de jet (`ModLine.famille`) — la taxonomie du contrat d'affichage,
 * #1153 L3b. Elle vit ICI, avec `effectRef`, pour être lisible des collecteurs (`conditions`,
 * `trauma`) comme du moteur de combat sans cycle d'import.
 *  - `circonstance` : modificateur SITUATIONNEL du Test (terrain, position, geste, état ou trait de
 *    l'adversaire) — `LDB 14` (chapeau ADE II 27 l.34, exemple plafonné l.94).
 *  - `jet` : ressource ou état PROPRE du jeteur (Avantage, SES États, Soutien) — `LDB 12 l.189`,
 *    `LDB 16 l.11`.
 * POSÉE À L'ÉMISSION, jamais dérivée à l'affichage.
 */
export type ModFamille = 'circonstance' | 'jet';

/**
 * UN modificateur ÉTIQUETÉ d'un jet (« Courte portée +20 », « −30 Brisé ») — FORME UNIQUE de tout
 * modificateur nommé du jeu : composantes de pénalité d'État, bonus à l'attaquant, lignes montées
 * par le seam, pénalité d'un Test d'entretien différé. Définie ICI (module socle) pour que les
 * collecteurs l'émettent sans dépendre du moteur de combat, qui la ré-exporte pour ses lecteurs.
 */
export interface ModLine {
  label: string;
  /** Famille du modificateur, posée à l'ÉMISSION (jamais dérivée à l'affichage) — `LDB 14 l.48`. */
  famille: ModFamille;
  value: number;
  /** La RÈGLE qui octroie ce modificateur, en ids STABLES (`RULE_REF`, ou une entité : État,
   *  Domaine, qualité d'arme). L'affichage en fait une chip liée au Codex ;
   *  le moteur ne la lit jamais. */
  ref?: CibleEnVue;
  /** Qui octroie ce modificateur, en STRUCTURE (les soutiens d'un Test de groupe) — jamais du
   *  texte composé dans `label`. Rendu en micro-chips à côté de la chip de la règle. */
  by?: ModProvenance[];
}

/** L'ouvrage entamé sur un Critique de navire : les DR réunis, l'avarie trouvée, le jour du dernier repérage manqué.
 *  MDG 70 l.41, l.57, l.74 ; LDB 12 l.170-174 */
export interface OuvrageDeCoque { dr?: number; repere?: true; essaiLe?: number }

/** UN modificateur ÉTIQUETÉ du DR d'un Test (« Visée +1 DR ») : le pendant de `ModLine`, compté au DR du jet, jamais à
 *  sa valeur. CRB 024 l.58-75 */
export interface LigneDeDR extends Omit<ModLine, 'value'> {
  dr: number;
  /** Ajoutée au jet par l'échange de coups (`departagerLeCoup`), qu'une re-dérivation compte à neuf. LDB 12 l.160 */
  echange?: true;
}

/** Ce que l'op `issueDuTest` fait de l'issue d'un dé. */
export type IssueImposee = Pick<Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'issueDuTest' }>, 'plancher' | 'reussite' | 'echec' | 'rate'>;

/** UNE source d'Avantage ou de Désavantage d'un Test, sans montant : le pendant de `ModLine` que la porte des jets
 *  compte (`avantageDuTest`). `cause` dit qui la pose, la règle et sa rangée (`regles/<règle>/<rangée>`) ou l'entrée
 *  (`<catégorie>/<id>`) : une cause ne compte qu'une source. CRB 024 l.50-54, l.144 ; `unites` CRB 021 l.680 ; `sansMalus`,
 *  et `modificateur`, un bonus joué au choix de son porteur (`modificateurAuChoix`), avec ce qui se retire de la cible qui la reçoit
 *  (`leve`, négatif ou nul : un malus levé, un bonus ajouté), CRB 021 l.652 ; PDTC 27 l.363 ; `issue`, ce que devient
 *  l'issue du dé (`evaluateTest`), LDB 43 l.162 ; `apport`, les DR qu'elle
 *  ajoute à la cible, HEPG 48 l.29 */
export interface LigneDeSource extends Omit<ModLine, 'value'> {
  sens: SensDuJeton | 'unites' | 'sansMalus' | 'modificateur' | 'issue' | 'apport';
  cause: string;
  issue?: IssueImposee;
  leve?: { valeur: number; dr: number };
  apport?: number;
}

/** Un modificateur de Test, de valeur, de DR ou de source selon la rangée qui l'émet. */
export type LigneDeModificateur = ModLine | LigneDeDR | LigneDeSource;

export const estLigneDeDR = (l: LigneDeModificateur): l is LigneDeDR => 'dr' in l;

/** Le nombre que porte une ligne, dans sa colonne ; une source n'en porte aucun, et LÈVE. */
export function montantDe(l: LigneDeModificateur): number {
  if ('sens' in l) throw new Error(`Ligne « ${l.label} » : une source (${l.sens}) ne porte aucun montant.`);
  if ('dr' in l) return l.dr;
  if ('value' in l) return l.value;
  const jamais: never = l;
  return jamais;
}

/** Le montant d'une ligne tel qu'il s'affiche : signé, suivi de « DR » dans la colonne du DR, le sens d'une source. */
export function montantAffiche(l: Pick<LigneDeDR, 'dr'> | Pick<ModLine, 'value'> | Pick<LigneDeSource, 'sens' | 'apport'>): string {
  if ('sens' in l) return l.sens === 'apport' ? t('difficulty.montantDR', { mod: avecSigne(l.apport ?? 0) }) : t(`ecran.jet.${l.sens}`);
  if ('dr' in l) return t('difficulty.montantDR', { mod: avecSigne(l.dr) });
  if ('value' in l) return avecSigne(l.value);
  const jamais: never = l;
  return jamais;
}

/** Les modificateurs d'un Test rangés par colonne : la valeur (`mods`), le DR (`modsDR`) et les sources (`sources`). */
export interface ModificateursDuTest {
  mods: ModLine[];
  modsDR: LigneDeDR[];
  sources: LigneDeSource[];
}

/** `m` augmenté des lignes de DR `dr`. */
export const avecDR = (m: ModificateursDuTest, dr: readonly LigneDeDR[]): ModificateursDuTest => ({ mods: m.mods, modsDR: [...m.modsDR, ...dr], sources: m.sources });

/** La somme des modificateurs de DR `mods`. CRB 024 l.58-63 */
export function sommeDesModificateursDR(mods: readonly LigneDeDR[] | undefined): number {
  return mods?.reduce((somme, mod) => somme + mod.dr, 0) ?? 0;
}

/** Range chaque ligne présente de `lignes` dans sa colonne de `m`. */
export function verser(m: ModificateursDuTest, ...lignes: (LigneDeModificateur | null | undefined)[]): void {
  for (const l of lignes) {
    if (!l) continue;
    if ('sens' in l) m.sources.push(l);
    else if ('dr' in l) m.modsDR.push(l);
    else if ('value' in l) m.mods.push(l);
    else { const jamais: never = l; return jamais; }
  }
}

/** Renvoi Codex d'un effet actif : son entité SOURCE (`EffectSource`, table TOTALE
 *  `CATEGORY_BY_SOURCE_KIND` ci-dessus), sinon le sort qui l'a posé. Absent = effet dont le
 *  déclencheur n'a pas propagé la source (seul cas structurellement non liable, cf.
 *  `test-value-parts.test.ts`). COUTURE UNIQUE effet→fiche pour les `ModLine` : elle vit ICI, à côté
 *  de la table qu'elle indexe, pour être lisible des DEUX collecteurs (`conditions`, `trauma`) sans
 *  cycle d'import entre eux. */
export function effectRef(e: Pick<ActiveEffect, 'source' | 'sourceSpellId'>): CodexTarget | undefined {
  if (e.source) return { category: CATEGORY_BY_SOURCE_KIND[e.source.kind], id: e.source.id, ...(e.source.tue ? { tue: true } : {}) };
  return e.sourceSpellId ? { category: 'spells', id: e.sourceSpellId } : undefined;
}

/** La source d'effet que désigne la fiche `cible` du Codex, inverse de `CATEGORY_BY_SOURCE_KIND` ; un Sort pour ses deux natures. */
export function sourceDuCodex({ category, id, tue }: CodexTarget): EffectSource | undefined {
  const kind = (Object.keys(CATEGORY_BY_SOURCE_KIND) as EffectSourceKind[]).find((k) => CATEGORY_BY_SOURCE_KIND[k] === category);
  return kind && { kind, id, ...(tue ? { tue } : {}) };
}

/** IDENTITÉ de ce qui a produit un effet (#492).
 *  Portée par l'`OpsCtx` du déclencheur et stampée par `applyOps` sur tout
 *  `ActiveEffect` posé : c'est ELLE qui relie une pastille à sa règle, par id STABLE (jamais le label). */
export interface EffectSource {
  kind: EffectSourceKind;
  /** id STABLE de l'entité source, tel qu'il vit dans son catalogue (`src/data/*.json`). */
  id: string;
  /** La préparation de l'objet qui l'a produit, absente pour son usage par défaut (`UsageDeConsommable`). MSRC 09 l.7-23 */
  preparation?: PreparationId;
  /** Le lancer du sort qu'elle est : l'id de son lanceur, le DR de son Test d'Incantation et ceux alloués à son option. EDOC 104 l.52 ; VDM 63 l.267 */
  lancer?: { parId: string; dr: number; drDOption?: number };
  /** Le groupe ignore que c'est elle qui joue (`CodexTarget.tue`). */
  tue?: true;
  /** L'uid de l'exemplaire porteur de l'effet déclenché (`sourceDeFiche`, `noyau/triggeredEffects.ts`). */
  exemplaire?: string;
}

/** Le Test que l'op `testDAgir` exige, son échec, et l'auteur contre qui (`contre`), que `reciproque` y soumet aussi. */
export interface TestDAgir {
  test: import('../data/schemas/grammaire/mecanique/tests').TestAuChoix;
  contre?: string;
  reciproque?: true;
  avantUnTest?: Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'testDAgir' }>['avantUnTest'];
  echec?: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[];
}

/** L'échec d'un `TestDAgir`, et l'entité qui l'exige. */
export interface EchecDuTestDAgir { ops: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[]; source?: EffectSource }

/** `a` et `b` sont-ils le même sort, lancé par le même lanceur ? EDOC 104 l.52 */
export const memeLancer = (a: EffectSource | undefined, b: EffectSource | undefined): boolean =>
  !!a?.lancer && !!b?.lancer && a.kind === b.kind && a.id === b.id && a.lancer.parId === b.lancer.parId;

/**
 * Effet magique actif et temporisé (Bénédiction, Sort de bonus…).
 * LDB 46 l.122, LDB 40 l.19, LDB 14 l.93.
 */
export interface ActiveEffect {
  /** Le côté est résolu lors de la pose. CRB 038 l.130+135+160 */
  membreInutilisable?: { main: Main; partie: 'main' | 'bras' };
  critiqueId?: string;
  /** L'occurrence de la Blessure critique qui l'a posé (`OpsCtx.regenerable`). */
  regenerable?: string;
  label: string;
  /** Entité SOURCE de cet effet (sort, talent, trait, objet, maladie…) — ancrage de règle GÉNÉRAL,
   *  au-delà du seul cas des sorts (`sourceSpellId`). Absent = source non propagée par le déclencheur :
   *  la pastille s'affiche alors nue (cf. `chipCodex`), régime RÉSIDUEL gardé par
   *  `src/engine/effect-rule-anchor.test.ts`. */
  source?: EffectSource;
  /** id STABLE de l'effet (langue-indépendant) pour les effets que le moteur reconnaît par identité
   *  (« Exposition (froid) » → 'exposition-froid') plutôt que par libellé. Le `label` reste l'affichage. */
  effectId?: string;
  /** L'id du Sort que l'effet durable désigne (op `effetDurable.surLeSort`). HEPG 47 l.59 */
  surLeSort?: string;
  /** La Localisation que l'effet durable désigne (op `effetDurable.localisation`). CRB 072 l.114-120 */
  localisation?: HitLocation;
  /** Le Groupe que l'effet durable désigne (op `effetDurable.groupe`). ADE II 08 l.168 */
  groupe?: string;
  /** La cible contre qui vaut l'effet durable `effectId`. LDB 23 l.242 ; CRB 048 l.133 */
  cible?: CibleNommee;
  /** L'effet échu en Rounds reste porté, Round après Round, tant que dure l'une de ces causes (`causeDure`) : une séquelle
   *  encore à soigner (`Trauma.uid`), ou le Test de Main ensanglantée de la main `mainGatee` (`handGates`). AA 55 l.15 */
  tantQue?: { sequelles: readonly string[] } | { mainGatee: Main };
  /** La morsure de `par` ne se sent pas : l'effet ne compte pas ses Rounds tant que le porteur est Empoigné par lui, et sa fin
   *  réveille le dormeur (`reveiller`). MSRC 52 l.45 */
  morsureIndolore?: { par: string };
  /** L'effet ne sort pas de la rencontre : la fin du combat le retire (`carryOverState`). CRB 021 l.63 ; CRB 021 l.199 */
  finDeRencontre?: true;
  /** L'effet ne sort pas de la scène : la quitter le retire (`horsDeLaScene`). HEPG 44 l.195 */
  finDeScene?: true;
  /** Caractéristique modifiée, le cas échéant. */
  characteristic?: CharKey;
  /** Posé par un `charMod` dont la liste d'ops porte un `attrMod` de Blessures `auTotal` (#3060) : `characteristic`
   *  compte partout, sauf dans le recalcul des Blessures max (`effectiveMaxWounds`). */
  blessuresAuTotal?: true;
  /** Valeur du bonus (ex. +10). */
  bonus: number;
  /** Durée de l'effet (échelle Rounds, horloge `gameTime`, ou permanent) — représentation UNIQUE
   *  (cf. `engine/duration.ts`), sans compteur ni sentinelle parallèles : un buff en Rounds =
   *  `{scale:'rounds'}`, en heures = `{scale:'clock'}` (purgé
   *  par l'horloge), sans durée = `{scale:'permanent'}`. */
  duration: Duration;
  /** POLITIQUE DE DURÉE déclarée à la pose : chaque Test de la cause fixe l'ÉCHÉANCE d'horloge de cet effet et de
   *  ses pareils sur le porteur (pénalités d'Exposition, `fixerLEcheanceDExposition`, qui lit la règle éditable
   *  `exposition-dissipation-heures`). Absent = l'effet ne connaît pas cette dissipation. */
  expiresOnRespite?: true;
  /** SORT ou PRIÈRE SOURCE de cet effet actif (posé à l'incantation via `OpsCtx.sourceSpell`) : son identité, son lanceur,
   *  le NI à atteindre pour le dissiper, qu'une Prière n'a pas, et le Domaine où il fut lancé (`domaineDuLancement`).
   *  LDB 46 l.122, l.161-165 ; LDB 40 l.16-19 ; HEPG 35 l.29 */
  spell?: { spellId: string; ni?: number; casterId: string; label: string; domaine?: string };
  /** id STABLE du sort ou de la Prière dont le Flow a posé cet effet actif (`OpsCtx.sourceSpellId`), sans son lanceur. */
  sourceSpellId?: string;
  /** Identité du LANCER qui a posé cet effet (`OpsCtx.lancement`), lue par `parLancement`. LDB 47 l.17 */
  lancement?: string;
  /** GELÉ en attente de l'offre de prolongation : posé à l'échéance par `echoirLesEffets` (décompte en Rounds ou
   *  purge d'horloge) pour un effet dont le SORT source porte `plus:true`, levé par `resolvePlusExtension`. Absent =
   *  pas d'offre en cours. LDB 47 l.309 ; LRCC 23 l.107 */
  awaitingExtension?: true;
  /** L'op d'un Sort l'a posé pour une durée à elle : le « + » du Sort ne le prolonge pas. LRCC 23 l.497 ; LDB 47 l.309 */
  dureePropre?: true;
  /** CRANS d'atténuation d'Influence corruptrice conférés par cet effet (op `corruptionExposure`
   *  `easeSteps` — VDM 33 Bouclier en acier doré : « réduit de 2 crans une Influence corruptrice »).
   *  Sommés par `corruptionEaseSteps`, consommés à la POSE de toute exposition. */
  corruptionEase?: number;
  /** La parade des gains de Corruption (op `corruptionExposure.parade`), lue par `paradeDeLaCorruption`. HEPG 48 l.33 */
  corruptionParade?: ParadeDeCorruption;
  /** Les décors que CET effet contient et la Difficulté du Test qu'engendre leur exposition (op `corruptionExposure.contenue`). VDM 27 l.254 */
  corruptionContenue?: { cibles: readonly string[]; difficulty: Difficulty };
  /** Ops RÉCURRENTES re-jouées à CHAQUE fin de Round tant que l'effet dure (op `perRound` — sorts
   *  multi-Rounds : 1 État X par Round, 1 Ration par Round de « Récolte de Rhya », etc.). `endOfRound`
   *  les ré-applique via `applyOps`, sans le lanceur, avec l'`origineDuCoup` et le `drDIncantation` de l'effet. La durée (donc le nombre de répétitions) suit `duration`, qui
   *  intègre la Surincantation de Durée (LDB 47). */
  opsPerRound?: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[];
  /** Origine des ops différées portée jusqu'à leur exécution. CRB 038 l.92 */
  origineDuCoup?: 'attaque' | 'critique';
  /** DR du Test d'Incantation qui a posé l'effet, lu par ses `opsPerRound` et ses `effects`. VDM 63 l.267 */
  drDIncantation?: import('./formule').DrsDuCtx['drDIncantation'];
  /** Flow joué sur le porteur quand CET effet s'achève (op `atExpiry`) : fin de Rounds (`tickDurations`), purge
   *  d'horloge (`purgeClockEffects`), Dissipation (`dissipateSpell`) ou levée (`leverLEffetDurable`). LDB 71 l.20 ; VDM 27 l.88 ; LDB 46 l.163 */
  flowAtExpiry?: import('./flowCore').Flow;
  /** L'objet en jeu à la pose, que le `flowAtExpiry` retrouve (`OpsCtx.objet`) et que rejoint qui en est tenté (`tourImpose`). ISS 10 l.35 ;
   *  PDTC 27 l.15 */
  objetUid?: string;
  /** Fins de Round écoulées depuis la pose, d'un effet dont un effet déclenché à `onRoundEnd` porte une période (`tousLes`), comptées par
   *  `tickDurations` et lues par `sourcesDesEffetsActifs`. LDB 48 l.294 */
  roundsDepuisLaPose?: number;
  /** Les cases du Sort à la pose, que retrouvent ses `effects` qui agissent sur elles (`OpsCtx.casesDeZone`). LDB 48 l.294 */
  casesDeZone?: import('./ops/contexte').OpsCtx['casesDeZone'];
  /** Le `flowAtExpiry` ne se joue qu'à la Dissipation du Sort. LDB 48 l.647 */
  surDissipation?: true;
  /** Le geste que CET effet offre à son porteur tant qu'il dure (op `gesteOffert`, verbe `jouerLeGesteOffert`) ; `rouvre` : la
   *  minute de jeu avant laquelle, résolu, il ne se rejoue pas ; `joueAuRound` : le Round où il s'est joué gratuitement ;
   *  `prix` : les DR que celui d'un petit prodige prend à la réserve de Focalisation (`payerLeProdige`, ADE3 79 l.7) ;
   *  `cumul` : son Test étendu, sa cible tirée et le DR déjà cumulé. MSRC 10 l.113 ; ZI 49 l.109 ; LDB 13 l.106 ; RM 48 l.83 */
  gesteOffert?: Omit<Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'gesteOffert' }>, 'op' | 'sansEcheance' | 'cumul'>
    & { prix?: number; rouvre?: number; joueAuRound?: number; cibles?: readonly string[]; cumul?: { cible: number; total: number; atteint: import('./flowCore').Flow } };
  /** CET effet tient son porteur hors du jeu tant qu'il dure (op `retirerDuJeu`), jusqu'à l'incantation suivante du même Sort
   *  (`prochaineIncantation`), la mort du lanceur jouant alors `siLanceurMort`. VDM 45 l.25 ; VDM 57 l.148-154 */
  retireDuJeu?: { prochaineIncantation?: true; siLanceurMort?: import('./flowCore').Flow };
  /** La manœuvre que le porteur joue une fois sans dépenser d'Avantage, et le Flow qui la suit (op `manoeuvreOfferte`), lus
   *  par `freeAttackCost` et `jouerLaManoeuvre`. ZI 47 l.183 */
  manoeuvreOfferte?: { manoeuvre: string; flow: import('./flowCore').Flow };
  /** Le Test que le porteur passe avant tout geste qui trahit un commandement de `dieu` (op `gardeDesCommandements`), lu par
   *  `gardesDesCommandements`. LDB 41 l.76 ; CRB 066 l.77 */
  gardeDesCommandements?: { dieu: string; flow: import('./flowCore').Flow };
  /** Effets déclenchés que le porteur porte tant que CET effet dure (op `effetsDeclenches`), énumérés par `effectSourcesOf`
   *  comme ceux d'un Trait. LRCC 23 l.245 */
  effects?: import('./flowCore').TriggeredEffect[];
  /** La minute d'où se comptent ses `effects` `onHorloge` à période en minutes, posée au premier pas d'horloge qui le voit
   *  (`releverLesCadences`, `noyau/clockHooks.ts`). */
  cadenceDepuis?: number;
  /** Ops PASSIVES PORTÉES par cet effet, émises par `passiveMods` tant qu'il dure (#1695) — une op
   *  `condition` y devient un pion DÉRIVÉ (`derivedFrom`, réconcilié par `syncDerivedConditions`) :
   *  LDB 48 l.493, « qui persistent tous pour la durée du Sort ». L'effet EST la durée et le verrou du
   *  pion ; il part avec lui (expiration, Dissipation, purge). Canal UNIQUE des passifs d'effet : tout
   *  ce qu'un effet émet passe par ici, avec sa source (`effectRef`) et son libellé. */
  passive?: import('../data/schemas/grammaire/mecanique/typesDesOps').OpPassive[];
  /** Ids des observateurs qui ont repéré le porteur sous CET effet (op `inapercu`), lus par `apercoit`. VDM 75 l.447 */
  repereePar?: string[];
  /** La minute jusqu'où cet effet, qui suspend le temps du porteur (op `tempsSuspendu`), a repoussé ses autres échéances
   *  (`suivreLaSuspension`). ADE3 47 l.57 */
  suspenduJusqua?: number;
  /** PA temporisés à TOUTES les localisations (Armure Aethyrique : « +1 PA à toutes les
   *  Localisations ») — lus par effectiveArmourAt à la mitigation des Dégâts. */
  apAll?: number;
  /** PA temporisés à une Localisation précise (op `ap` avec `loc`) — lus par effectiveArmourAt. */
  apAt?: Partial<Record<HitLocation, number>>;
  /** Les PA `apAll`/`apAt` de cet effet ne valent que contre une arme de ce type et de cette matière (op `ap`). LDB 48 l.134 ; CRB 071 l.229 */
  apContre?: Partial<Pick<Weapon, 'type' | 'matiere'>>;
  /** Ces PA ne s'ajoutent pas à ceux portés : le plus haut des deux vaut à chaque Localisation. HEPG 42 l.49 */
  apNonCumules?: true;
  /** Ce que le porteur doit encore, en sous de cuivre (op `dette`), réclamé à la clôture de chaque intermède (`devisDeCloture`). DSLF 040 l.19 */
  dette?: number;
  /** Le prêt du porteur (op `dette` à `pret`), dont l'intérêt se réclame à chaque échéance. ADE3 07 l.13-29 */
  pret?: import('./dettes').Pret;
  /** L'identité d'emprunt du porteur (op `identiteDEmprunt`) : son Statut, et la région où elle s'est établie, lus par
   *  `identitesDEmprunt` (engine/social.ts). DSLF 040 l.29 ; LDB 10 l.566-568 */
  identite?: { statut: import('./money').Status; region?: IdDeRegion };
  /** Échelons de Statut perdus (négatif), le Standing gardé, jusqu'au plus bas. CRB 048 l.206 */
  echelonMod?: number;
  /** Jeton d'INVERSION de Test CONSOMMABLE « pour votre prochaine aventure » (op `grantReverseToken` —
   *  LDB 23 l.207 « Entraînement au Combat »/l.216 « Observer une cible ») : une UTILISATION, retirée à
   *  la consommation (`applyReverse`) — sinon expire à l'interlude suivant comme `statusMod`
   *  (MÊME canal `duration:{scale:'adventure'}`, `purgeAdventureEffects`). `skill` absent = tout Test. `contexte`
   *  présent : le jeton ne vaut que sur un Test de ce contexte (ADE II 34 l.11) ; `cible` présente, que sur un Test qui la
   *  concerne (LDB 23 l.216). */
  reverseToken?: JetonDInversion;
  /** Ce PA (apAll/apAt) ne peut pas servir à la Déviation Critique (op ap avec noDeviation — LDB 63 l.30 + EDO 82 l.27). Le PA de sort (couche magique) n'entre de toute façon pas dans le PA déviatable. */
  noDeviation?: boolean;
  /** Trait de créature ACCORDÉ par cet effet (op `grantTrait` — Envol, Effrayant…) : le
   *  `TraitInstance` exact posé dans `c.traits`, retiré (une instance) à l'expiration (engine/grantedTraits). */
  grantedTrait?: import('./statEntry').TraitInstance;
  /** Les autres instances du Trait accordé se taisent (op `grantTrait.remplace`, `traitTu`). TT 11 l.176 */
  traitRemplace?: true;
  /** Indice du Trait `trait` changé par cet effet (op `indiceMod`) : le montant tiré à la pose, ses bornes, et l'écart que
   *  chaque instance portée a reçu, rendu par `surLesIndicesPropres` (engine/grantedTraits). LDB 85 l.98 */
  indiceMod?: { trait: string; amount: number; max?: number; min?: number; ecarts?: { instance: import('./statEntry').TraitInstance; ecart: number }[] };
  /** Trait PSYCHOLOGIQUE accordé par cet effet (op `grantPsychTrait` à durée, VDM 63 l.78-81) : l'instance
   *  exacte posée dans `c.psychTraits`, retirée à l'expiration (`dropExpiredGrantedPsych`). */
  grantedPsychTrait?: import('./psychology').PsychTrait;
  /** Mutation TEMPORISÉE accordée par cet effet (op `rollMutation` à durée — Allure démoniaque,
   *  EDOC 103 l.15) : la `Mutation` exacte posée dans `c.mutations`, DÉTACHÉE à l'expiration
   *  (`dropExpiredGrantedMutations`, engine/corruption). Une mutation de CORRUPTION (permanente) n'a pas
   *  d'effet porteur — elle vit seule dans `c.mutations`, jamais détachée. */
  grantedMutation?: import('./corruption').Mutation;
  /** Les séquelles (`Trauma.uid`) que l'effet porte, retirées avec lui (`leverLesSequellesPassageres`). RM 48 l.405 ; CRB 070 l.198 */
  sequelles?: string[];
  /** Le combattant `de` que le porteur n'attaque plus (op `detourneDeLAuteur`), et celui `vers` qui il s'est reporté quand
   *  l'op prend fin avec lui (`jusquALaChute`), `averti` : l'avertissement donné, `manoeuvre` : la seule dont il ne le vise plus. Lu par `detourneDe`. LDB 09 l.219 ; RM 48 l.257-259, l.373 ; ZI 47 l.225 */
  detournement?: { de: string; vers?: string; averti?: true; manoeuvre?: string; permises?: number };
  /** L'adversaire que l'invocateur désigne au porteur (op `tourImpose` `designee`). LDB 49 l.85 */
  cibleDesignee?: string;
  /** L'allégeance que cet effet impose au porteur (op `allegeance`, `effectId` `allegeance`) : le camp du lanceur, figé à la
   *  pose (`bandeDe`), son `bloc` quand il porte un autre nom (`projeterLesBlocs`), et l'id de celui qui conduit le porteur, absent quand il agit de lui-même (`aiDriven`, `siegeDe`).
   *  La dernière posée est en tête de `activeEffects`. `portage` : l'Encombrement que porte une bête emmenée (`encDePortage`) ; `contre` : le porteur attaque le lanceur. ADE3 34 l.29 ; VDM 12 l.360 */
  allegeance?: { camp: import('./relations').Camp; bloc?: import('./relations').Camp; conducteur?: string; prudent?: 'danger' | 'blessure'; portage?: number; contre?: true };
  /** Forme de REMPLACEMENT le temps de l'effet (op `polymorph`/`transform`) : id de créature, lu par
   *  `liveMorphRef` ; auto-restitué à l'expiration (effet retiré → plus de morphRef). */
  morphRef?: string;
  /** La forme remplace le profil entier (op `polymorph` à `entiere`) : ses Compétences tiennent lieu de celles du porteur
   *  (`competencesTenues`), dont les Talents propres sont suspendus (`effectiveTalents`). VDM 69 l.221 */
  formeEntiere?: { competences: SkillInstance[] };
  /** La prochaine Blessure critique subie est la rangée du « 00 » (op `critiqueFatal`), consommée par elle. VDM 45 l.133 */
  critiqueFatal?: boolean;
  /** Les mètres dont le porteur est tenu au-dessus du sol (op `soulever`). VDM 27 l.65 */
  souleveDe?: number;
  /** Le porteur est attiré au début du Round suivant (`attirerLesSuspendus`), puis tenu à `metres` au-dessus du combattant `parId`, qu'il suit
   *  (`corpsEntraines`). VDM 27 l.65 */
  suspendu?: { parId: string; metres: number; attire?: true };
  /** L'effet s'achève quand son porteur n'a plus cet État : à sa sortie, ou par `acheverLesEffetsSansEtat` s'il a une fin à jouer
   *  (`flowAtExpiry`). VDM 27 l.65 ; CRB 070 l.448 */
  tantQueEtat?: Id<'etat'>;
  /** L'effet s'achève quand cet état psychologique n'emporte plus son porteur (`acheverLesEffetsSansEtat`). EDOC 084 l.84 */
  tantQuePsych?: Id<'psychology'>;
  /** Arme INVOQUÉE temporaire (op `grantWeapon` — Arme aethyrique, Faux de Shyish, Épée ardente) :
   *  l'objet `conjured` est posé dans un SET d'armes DÉDIÉ (réutilise le système de loadouts) rendu
   *  actif. À l'expiration, `dropExpiredGrantedWeapons` retire l'objet ET le set, et réactive le set
   *  d'origine (`restoreLoadoutId`). Pas d'arme synthétique ni d'injection parallèle. */
  conjuredSet?: { itemUid: string; loadoutId: string; restoreLoadoutId?: string };
  /** Arme NATURELLE accordée par un Sort (Dent et griffe : Morsure/Arme ; Incarnation de Wyssan) —
   *  attaque ADDITIONNELLE injectée dans `c.weapons` par recomputeLoadout (même patron que Tentacule/
   *  Cornes), retirée à l'expiration. Dégâts SB-relatifs (« +BF+N ») et Atouts portés par l'arme. */
  naturalWeapon?: Weapon;
  /** Talent ACCORDÉ TEMPORAIREMENT par cet effet (op `grantTalent` à durée — Flambeau de Vertu : Sans
   *  peur…) : réf par `talentId` STABLE (+ `spec` éventuel), lu tant que l'effet dure par la porte de
   *  POSSESSION `effectiveTalents` (via `effectGrantedTalents`). JAMAIS posé dans `c.talents` :
   *  l'acquisition et l'avancement restent hors de portée d'un octroi qui expire. Un octroi SANS
   *  échéance ne passe pas par ici — il est structurel (`engine/ops/fiche.ts`, op `grantTalent`) —, sauf `enPlus`, les
   *  niveaux gagnés, et `contexte`, le seul où il sert, sans échéance ou non. LDB 42 l.136 ; LSS 50 l.47 ; VDM 31 l.27. Rendu à
   *  l'affichage par `talentConcrete`. */
  grantedTalent?: { talentId: string; spec?: string; enPlus?: number; contexte?: ContexteDeTest };
  /** Instance de symptôme OCTROYÉE sans maladie par cet effet (op `grantSymptom` sans `disease`), lue tant que l'effet
   *  dure par la porte des symptômes actifs `activeSymptoms`, comme `grantedTalent` par `effectiveTalents`. CRB 040 l.7 ;
   *  CRB 031 l.92-94 */
  grantedSymptom?: import('../data/schemas/defs/sante/maladies').DiseaseSymptom;
  /** DURÉE d'un enchantement d'arme (op `augmentWeapon`) : l'enchant vit sur l'OBJET
   *  (`ItemInstance.enchants`, replié dans l'arme par `recomputeLoadout`) ; cet effet ne porte que sa
   *  durée + la réf de l'enchant à retirer à l'expiration (`dropExpiredGrantedWeapons`). Calqué sur
   *  `conjuredSet`. (L'arme invoquée n'en a pas : son objet est retiré en bloc.) */
  enchantRef?: { itemUid: string; enchantId: string };
  /** Relance gratuite, consommée à l'usage au point de relance des flux de jet (engine/activeFlags).
   *  LDB 41 ; CRB 048 l.76, l.96 */
  freeReroll?: boolean;
  /** La relance gratuite (`freeReroll`) ne vaut que pour un Test de ces Compétences (ids). CRB 048 l.76, l.96 */
  competencesDeRelance?: string[];
  /** Ce que chaque Round ajoute aux Blessures de ses `effects`. HEPG 42 l.111 */
  degatsParRound?: number;
  /** La relance s'offre à qui attaque le porteur à distance et le manque, sans se consommer. HEPG 42 l.65 */
  relanceContreLui?: 'distance';
  /** La relance gratuite (`freeReroll`) ne vaut que pour un jet du lancer d'un Sort de ces Domaines (ids). HEPG 40 */
  domainesDeRelance?: string[];
  /** L'effet tombe quand son porteur se pose hors de portée de bras de cette case (`placeCombatant`). HEPG 40 */
  aPorteeDeBras?: { x: number; y: number; z?: number };
  /** La relance gratuite (`freeReroll`) ne vaut qu'après un échec. LDB 41 l.64 ; CRB 066 l.101 */
  relanceSurEchecSeulement?: true;
  /** La relance gratuite (`freeReroll`) ne vaut qu'au Test qui résiste à l'un de ces Traits Psychologiques (ids). HEPG 09 l.158 */
  psychologiesDeRelance?: string[];
  /** La relance gratuite (`freeReroll`) garde le pire de deux dés, sans que rien ne le montre. LDB 23 l.116 ; CRB 048 l.90 */
  relanceTrompeuse?: true;
  /** Ce qui borne la relance gratuite (`freeReroll`) aux attaques, la rouvre au lieu de l'éteindre et la fait payer ; `tables` : elle vaut
   *  pour ces tirages (`relanceDeTable`), DSLF 022 l.11 ; `restantes` : celles de sa réserve, DSLF 079 l.69, DSLF 115 l.32 ;
   *  `jouee` : elle l'est à ce Round, jusqu'à sa frontière (`tickDurations`). PDTC 35 l.13 ; EDOC 104 l.90 */
  regimeDeRelance?: Pick<Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'freeReroll' }>, 'attaque' | 'cadence' | 'cout' | 'tables' | 'enVoyage'> & { jouee?: true; restantes?: number };
  /** Les dés que le porteur lance deux fois pour garder l'un tant que l'effet dure (op `critTwice`), lus par
   *  `effetDeDeuxJets`. LDB 41 l.170 */
  deuxJets?: GenreDeDeuxJets[];
  /** Les `deuxJets` ne valent qu'à la prochaine Blessure critique que le porteur inflige, dont le tirage les consomme
   *  (`combat/critique.pushDeviationStep`). CRB 066 l.175 */
  deuxJetsUneFois?: true;
  /** « Ne subit aucune pénalité causée par les États » (Endurance de l'anachorète, LDB 42) —
   *  lu par combatTestPenalty/testStatePenalty. */
  ignoreStatePenalties?: boolean;
  /** Aucun État ni aucune Maladie n'agit sur le porteur (op `ignoreStatePenalties.toutEffet`). TT 11 l.310 */
  sansEffetDEtat?: true;
  /** N'ignore que les N PIRES pénalités d'État (op `ignoreStatePenalties{count}` — « Les dames de
   *  L'Anguille » : « peut ignorer un État », MDG 41 l.97). Lu par combatTestPenalty/testStatePenalty. */
  ignoreStatesCount?: number;
  /** +DR temporisés (ops `skillDRBonus`/`charDRBonus` exécutées — chansons de marin, MDG 39-47) : par
   *  Compétence (`skill`, Spécialisation comprise) OU par Caractéristique (`characteristic`), `bonus` déjà résolu numérique.
   *  Lus par `skillDRBonusLines`/`charDRBonusOf` (engine/ops), `surReussite` sur un Test réussi ; `testBrut` par
   *  `drDesTestsBruts`. MDG 41 l.81, l.85 ; CRB 038 l.159 */
  drBonus?: ({ skill?: RefDesignee; domaine?: string; chaosMagic?: true; milieux?: readonly string[]; contexte?: ContexteDeTest; bonus: number; surReussite?: true } | { characteristic: CharKey; bonus: number; testBrut?: true; surReussite?: true })[];
  /** Aucun point de Chance (`toute`), ou aucun aux Tests de cette Caractéristique, sa Compétence comprise (op
   *  `chanceInterdite`). Lu par `chanceInterdite` (engine/skills). Lustria 83 l.126 ; CRB 047 l.77 */
  chanceInterdite?: CharKey | 'toute';
  /** Au plus `plafond` points de Chance regagnés à la fois (op `regainDeFortune`), lu par `varierLaReserve` et
   *  `restoreFortune` ; levé par la trahison (`leverParLaTrahison`, noyau/combat/coup) ou consommé au regain, selon `jusqua`. Sans
   *  plafond, une tentation : la première trahison rend tous les points (`rendTout`, alors effacé), et chaque Point de Destin que le
   *  porteur fait perdre à un autre Personnage lui en vaut un (`destinDeLaTrahison`). CRB 070 l.206 ; CRB 065 l.67 ; LDB 46 l.79 */
  regainDeFortune?: { plafond?: number; jusqua: 'intermedeOuTrahison' | 'prochainRegain'; rendTout?: true };
  /** Chaque point de Chance que dépense le porteur lui donne 1 Point de Corruption (op `fortuneCorruptrice`), ceux de
   *  `grantedFortune` seuls quand l'effet en accorde ; lu par `corrompreParLaChance` (noyau/corruptionFlow), levé en fin de
   *  séance. CRB 070 l.203 ; LDB 46 l.75 */
  fortuneCorruptrice?: true;
  /** L'aire hors de laquelle l'effet prend fin (op marquée `dansLAire`). CRB 070 l.173 */
  aire?: AireDEffet;
  /** La première Maladresse du porteur est ignorée, et l'effet consommé (op `maladresseIgnoree`). Consommé à la
   *  Maladresse d'arme et à l'Incantation imparfaite mineure (`maladresseIgnoree`, noyau/combat/passive). CRB 047 l.21 */
  maladresseIgnoree?: true;
  /** Le premier coup qui touche le porteur compte deux fois son Bonus d'Endurance, et l'effet est consommé (op
   *  `premierCoupAmorti`). LSS 42 l.65 */
  premierCoupAmorti?: true;
  /** Sort (id) que le porteur lance sans le Talent de sa famille (op `sortOuvert`), lu par `sortsDisponibles` et
   *  `prayerTalentMissing` ; `mod` à ses Tests de lancement s'il le connaît hors de cet effet (`castPenaltyMod`) ; `dieu`,
   *  la divinité sous laquelle il le prie (`diviniteDeLaPriere`) ; `canal`, un Vent de plus pour le focaliser
   *  (`canauxOuverts`) ; `sansTest`, ce que son lancement coûte au lieu d'un Test (`sortSansTest`). Lustria 86 l.82 ; #6733 ; EDOC 104 l.25 ;
   *  EDOC 084 l.36 */
  sortOuvert?: { spell: string; mod?: number; dieu?: string; canal?: string; sansTest?: { fortune: number; imparfaite: 'mineure' } };
  /** Sort (id) que le porteur a perdu jusqu'au terme (op `oublierLeSort` à durée), lu par `sortsConnus`, `sortsDisponibles` et
   *  la lecture au grimoire. EDOC 104 l.116 */
  sortOublie?: string;
  /** État (id) dont une dépense de Détermination retire tous les pions (op `retraitParDetermination`), lu par
   *  `retireEtatParDetermination` (noyau/combat/determination). Lustria 86 l.90 */
  retraitParDetermination?: string;
  /** Le porteur ne prononce aucun mot (op `sansVoix`), lu par `sansVoix` (engine/voix). ZI 49 l.43 */
  sansVoix?: true;
  /** État (id) dont aucun pion ne se retire tant que CET effet dure (op `etatRetenu`), lu par `raisonVerrouEtat`. ZI 47 l.193, ZI 49 l.109 */
  etatRetenu?: string;
  /** Instance NATIVE d'un État qu'une dépense de réserve a retirée (`EtatData.revientSiSaCauseTient`), reposée telle
   *  quelle à l'échéance de l'effet si son verrou tient encore (`raisonVerrouEtat`, `removeActiveEffects`) ; un acte de
   *  soin la voit (`releaseConditionLocks`). CRB 042 l.137 */
  etatMisDeCote?: ConditionInstance;
  /** Le groupe du porteur se nourrit et s'abreuve sans entamer ses vivres (op `vivresAssures`), lu par l'entretien
   *  quotidien (`noyau/upkeep.ts`) ; `etapes` : celles qu'ils couvrent encore en expédition (`entamerLesVivresAssures`).
   *  Lustria 88 l.68 */
  vivresAssures?: { etapes?: number };
  /** Le groupe du porteur s'abreuve (op `vivresAssures`, `eauSeule`), lu par l'entretien quotidien (`noyau/upkeep.ts`).
   *  LSS 36 l.15 */
  eauAssuree?: true;
  /** Une ligne de Statut négative d'un Test du porteur tombe à 0 (op `penalitesDeStatutIgnorees`), lue par `modificateursDeStatut`
   *  (engine/skills). ADE3 17 l.33 */
  penalitesDeStatutIgnorees?: true;
  /** Modificateur aux Tests INDIVIDUELS d'un Test d'équipage (op `crewTestMod` — « Naviguons tous
   *  ensemble », MDG 41 l.77 : +10). Lu par `crewRoleValue` (engine/crewMorale). */
  crewTestMod?: number;
  /** Détermination (LDB 17 l.59) : immunité PSYCHOLOGIQUE temporaire (la source est IGNORÉE, pas vaincue).
   *  Durée portée par `duration` (Rounds) → décrémentée/expirée par le système de Durée unifié. */
  psychImmune?: boolean;
  /** Détermination (LDB 17 l.60) : ignore les modificateurs de Blessure critique (traumatismes), 1 Round.
   *  Durée portée par `duration` → expirée par le système de Durée unifié (jamais un flag round-scopé). */
  ignoreCritMods?: boolean;
  /** Traits psychologiques SUSPENDUS par l'effet (Baume pour un esprit blessé, LDB 43 l.70 : « Tous les
   *  Traits Psychologiques sont retirés pour la durée ») — restitués à l'expiration (rounds OU horloge). */
  suppressedPsych?: import('./psychology').PsychTrait[];
  /** Aura anti-Sort (op `castWard`, LDB 43 l.145) : tout SORT (Langue (Magick)) ciblant quelqu'un à
   *  `radiusM` du porteur subit `mod` au Test d'incantation ; `sorts` : ceux-là seuls. HEPG 37 l.71 */
  castWard?: { radiusM: number; mod: number; sorts?: readonly string[] };
  /** Ce que l'op `phenomene` pose ou neutralise, lu par `magieDuLieu`. HEPG 42 l.51-53, l.71, l.81 */
  phenomene?: { pose?: NonNullable<import('./magicEnvironment').MagicEnvironment['poses']>[number]; neutralise?: readonly string[]; fluxSansMaitre?: true; circonstance?: import('./domainAttributes').CirconstanceDuVent; auLieu?: true };
  /** Aura de combat posée par l'op `aura` (LRCC 23 l.411), projetée par `aurasDuCombat` comme celle d'un Trait. */
  aura?: Omit<Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'aura' }>, 'op'>;
  /** Le porteur SUFFOQUE (Noyade et Suffocation, LDB 18 l.344 — Ombres étrangleuses,
   *  Transmutation de Chamon) : −1 PB/Round, 0 PB → Inconscient, mort après BE Rounds. */
  suffocates?: boolean;
  /** « N'a pas besoin de respirer et ignore les règles de suffocation » (B. de Souffle, LDB 41). */
  noBreath?: boolean;
  /** « N'a pas besoin de manger ou de boire » (Graisse de la terre, LDB 48) : exempte de la Faim —
   *  `dailyFoodUpkeep` saute la consommation de ration et l'aggravation tant que l'effet dure. */
  noHunger?: boolean;
  /** « Vous êtes mon meilleur ami ! » (Ivresse 3-4, LDB 09 l.478) : ignore Préjugés et Animosités
   *  existants tant que l'effet dure ; une liste nomme d'autres psychologies. HEPG 09 l.154-160 */
  ignoreAnimosity?: true | string[];
  /** L'effet d'ivresse (`effectId` `ivresse`, op `intoxicate`) : les Tests d'alcool ratés (`echecs`, LDB 09 l.473) et la
   *  rangée du Tableau d'Ivresse tirée (`rangee`), dont les ops vivent sous la même échéance ; les échecs qu'une boisson à
   *  particularité compte en plus ou en moins à une Caractéristique (`ecarts`), et les Qualités de ces boissons bues
   *  (`boissons`). CRB 028 l.212-214 ; LSS 42 l.52-73 */
  ivre?: { echecs: number; rangee?: string; ecarts?: Partial<Record<CharKey, number>>; boissons?: Id<'quality'>[] };
  /** Le tour du porteur n'admet qu'un Mouvement ou une Action (op `mouvementOuAction`), lu par `resolveActGates`.
   *  LDB 09 l.479 ; CRB 028 l.222 */
  mouvementOuAction?: true;
  /** Modificateur GLOBAL à TOUS les Tests du porteur (Malédiction de malchance : −10 ; bénédictions
   *  futures : +N) — STACKE par-dessus la pénalité d'État (≠ État, donc non soumis au non-cumul ni à
   *  `ignoreStatePenalties`). Lu par `combatTestPenalty`/`testStatePenalty` (engine/conditions). */
  testMod?: number;
  /** Le pendant de DR de `testMod`, sous les mêmes restrictions (`testModChar`, `testModHand`, `testModMovementOnly`) :
   *  compté au DR du Test (`activeCharTestDRParts`). CRB 024 l.58-75 */
  testModDR?: number;
  /** QUALIFIE `testMod` par Caractéristique (op `testMod{characteristic}` exécutée — Mystracine « +10 aux Tests
   *  d'Endurance et de FM, −10 Ag/I/Int », LDB 71 l.33) : le mod ne s'applique qu'aux Tests de cette
   *  carac, lu par `testValue` (engine/skills) ; EXCLU des `testMod` GLOBAUX (`effectGlobalTestMod`). */
  testModChar?: CharKey;
  /** RESTREINT un `testModChar:'capacite-de-combat'` à l'arme tenue dans CETTE main (op `testMod.weaponHand`, #193 —
   *  Épaule luxée « Tests effectués avec ce bras », LDB 18/AA) : lu par `combatValue`/`defenseValue`
   *  (parade), jamais l'autre main. Absent = les deux mains (comportement historique). */
  testModHand?: Main;
  /** RESTREINT `testMod`/`testModChar` aux Tests classés « déplacement » (op `testMod.movementOnly`,
   *  #193 — Genou démis « Tests impliquant cette jambe », LDB 18/AA) — MÊME catégorie `SkillData.movement`
   *  que l'État À Terre/Empêtré (engine/conditions `isMovementSkill`). Lu par `testValue`/`defenseValue`
   *  (Esquive). Absent = tous les Tests de la carac visée. */
  testModMovementOnly?: boolean;
  /** RESTREINT `testMod`/`testModDR` aux Tests de ces Compétences (op `testMod.skills`, `porteeDuTestMod`). HEPG 30 l.57 ;
   *  TOS 29 l.21, l.49 */
  testModSkills?: readonly RefDesignee[];
  /** La case où l'effet agit, celle où il fut posé (op `effetDurable.surPlace`) : ailleurs, il ne donne rien. DPG 26 l.31 */
  surPlace?: { x: number; y: number; z?: number };
  /** RESTREINT `testMod` aux Tests de ce contexte (op `testMod.contexte`), lu par `lignesGlobalesDeTest` contre le contexte
   *  du Test (`EtatTestCtx.contexte`). LDB 09 l.126 */
  testModContexte?: ContexteDeTest;
  /** RESTREINT un `testModContexte:'psych'` aux Tests contre ces Traits Psychologiques (op `testMod.psych`), lu par
   *  `lignesGlobalesDeTest` et `drDesEffets`. CRB 028 l.220 */
  testModPsych?: readonly string[];
  /** RESTREINT `testMod`/`testModDR` aux Tests envers un membre de l'un de ces Groupes (op `testMod.groupes`,
   *  `porteeDuTestMod`). DSLF 060 l.49 ; GMB 23 l.23 */
  testModGroupes?: readonly string[];
  /** RESTREINT `testMod`/`testModDR` aux Tests qui résistent à cette menace (op `testMod.menace`). MSRC 10 l.35 ; RM 48 l.183 */
  testModMenace?: import('./menace').MenaceId;
  /** RESTREINT un `testModContexte:'incantation'` aux lancements dans l'un de ces Domaines (op `testMod.domains`). HEPG 16 l.42 */
  testModDomains?: readonly string[];
  /** EXCLUT de `testMod`/`testModDR` les Tests de ce contexte (op `testMod.saufContexte`). HEPG 16 l.42 */
  testModSaufContexte?: ContexteDeTest;
  /** Le `testMod` ne joue que contre un Sort qui vise le porteur (`drContreLeSortQuiVise`). VDM 33 l.39 */
  testModSiVise?: true;
  /** Modif. d'ATTRIBUT SECONDAIRE posé par l'op `attrMod` exécutée (Bonnet de fou « +4 Blessures »,
   *  LDB 71 l.20) — résolu numérique à l'application. `wounds` lu par `effectiveMaxWounds` ;
   *  `fortune`/`resolve` par `fortuneMax`/`resolveMax` (talentEffects). */
  attrMods?: Partial<Record<'wounds' | 'fortune' | 'resolve', number>>;
  /** Bonus aux Tests LIÉS À UNE MALADIE (op `diseaseTestMod` — Fleur de lune +30 vs Peste noire,
   *  Tonique digestif +20…) : sommé par `activeDiseaseTestMod` (engine/disease) aux Tests de
   *  contraction/cycle quotidien/fin de maladie. `diseases` absent = toutes ; `transmise` : celle qu'une créature de ce
   *  Groupe, portant ce Trait, a transmise. MSRC 10 l.127 */
  diseaseTestMod?: { diseases?: string[]; transmise?: { groupe?: { id: string }; trait?: { id: string } }; amount: number };
  /** SOURCE passive SUSPENDUE (identité Codex) : tout ce qu'elle émet est ignoré tant que l'effet dure
   *  — mécanisme général `engine/suspension.ts` (`sourceSuspended`/`suspendSource`), lu par le
   *  collecteur `passiveMods`, par les cycles de maladie (`symptomSuppressed`) et, pour un Talent, par la
   *  porte de possession `effectiveTalents`. Porteurs : ops `suppressSymptom` (Racine de terre,
   *  LDB 72 l.28) et `suppressTalents` (LDB 40 l.77, l.79), fenêtre de Détermination (LDB 17 l.61). Sans `id`, toutes les
   *  sources de la catégorie (`suppressTalents` de `tous`, LDB 51 l.49). */
  suppressedSource?: Omit<CodexTarget, 'id'> & Partial<Pick<CodexTarget, 'id'>>;
  /** Les objets que retient l'effet (op `confisquer`), rendus un par un à chaque Pénitence achevée, tous quand l'op
   *  `leverLEffetDurable` le lève. LDB 40 l.78 */
  objetsRetenus?: ItemInstance[];
  /** RESTREINT la suspension ci-dessus au SEUL État nommé (#1695) : « Retirez un État » (LDB 17 l.61)
   *  n'écarte qu'UN pion, même quand la source en porte plusieurs (Transmutation de Chamon : Aveuglé,
   *  Assourdi, Sonné). Absent = la source entière est suspendue (Racine de terre, LDB 72 l.28). */
  suppressedCondition?: string;
  /** Le porteur n'use ni de ses Talents ni de ses Augmentations de Compétence (`acquisSuspendus`). AA 85 l.30 */
  acquisSuspendus?: true;
  /** Symptôme ATTÉNUÉ d'un échelon (op `attenuateSymptom` — LDB 20 l.153, « pendant une journée ») :
   *  sa sévérité EFFECTIVE redescend tant que l'effet dure (`severiteEffective`), l'instance de
   *  symptôme n'est jamais mutée. Miroir de `suppressedSource`, nommé par instance de MALADIE. */
  attenuatedSymptom?: { disease: string; symptom: string };
  /** Le Test qui ouvre au porteur son tour (`resolveActGates`), ou avec `contre` son acte hostile (`testAvantLHostilite`), op
   *  `testDAgir`. LDB 71 l.35 ; TOS 28 l.13, l.89, l.190 */
  testDAgir?: TestDAgir;
  /** Le porteur doit effectuer des Tests de Prière pour son Action (op `prayerForAction`, lu par
   *  `prayerForActionBy`). LDB 40 l.71 */
  prayerForAction?: true;
  /** Divinité (id de `gods.json`) dont les Bénédictions et Miracles échouent sur le porteur (op `deityBan`,
   *  lu par `prayerBannedOn`). LDB 40 l.64 */
  deityBan?: string;
  /** Immunité à l'EXPOSITION météo (froid/pluie/neige/tempête — Peau de loup d'hiver d'Ulric,
   *  Protection contre la pluie) : aucun Test d'Exposition tant que l'effet dure (`isWeatherWarded`). */
  weatherImmune?: boolean;
  /** Le volet de l'Exposition qui menace de mort. L'abri lève cette échéance, indépendamment des pénalités. CRB 037 l.57-59 */
  perilDExposition?: import('./exposure').ExposureKind;
  /** Mort suspendue (op `deathWard`, drapeau `mortSuspendue` de `activeFlags`). ISS 14 l.31 */
  mortSuspendue?: true;
  /** La Disponibilité décalée au Troc du porteur (op `disponibiliteAuTroc`) ; `article` : celui qu'elle vise, inscrit au premier
   *  Troc qui l'emploie. ADE3 34 l.47 */
  disponibiliteAuTroc?: { crans: -1 | 1; article?: string };
  /** Par id d'adversaire, les Blessures que le prochain coup du porteur qui le blesse lui rend (op `reportDesBlessures`,
   *  `engine/reportDesBlessures.ts`). DSLF 024 l.11 */
  reportDesBlessures?: Record<string, number>;
  /** Frappe en dernier, ses adversaires se défendant à `drAdverse` DR de plus, tant qu'il porte l'État `tantQueEtat` (op
   *  `frappeEnDernier`). CRB 070 l.448 ; CRB 115 l.46 */
  frappeEnDernier?: { drAdverse: number };
  /** Bouclier anti-flèches (LDB 47 — L11) : les projectiles ORGANIQUES (flèches, carreaux,
   *  javelots) entrant dans la zone de `radiusM` autour du porteur sont détruits. */
  arrowWard?: { radiusM: number; saufGroupes?: string[] };
  /** Dôme (LDB 47 l.408) : quiconque dans la zone gagne le TRAIT `ward` contre les attaques magiques
   *  ou à distance provenant de l'EXTÉRIEUR du dôme. Le Trait et son Indice viennent de la DONNÉE du
   *  sort (op `domeWard`) — aucun seuil n'est écrit dans le code. */
  domeWard?: { radiusM: number; ward: import('./statEntry').TraitInstance };
  /** L'id du prêtre qui reçoit les Dégâts à la place du porteur, et ce qu'il ajoute à son Bonus d'Endurance contre eux.
   *  LDB 43 l.107 ; CRB 067 l.288 */
  martyrGuard?: { pretre: string; ajoutAuBE: import('./ops/formules').Formula };
  /** Ce que le prêtre ajoute à son Bonus d'Endurance pour ces Dégâts ; absent, il le double. CRB 067 l.288 */
  martyrBE?: number;
  /** Points de Chance ACCORDÉS temporairement par un Sort (op `gainResource` — Signes d'Amul,
   *  Maître du Destin) : les points NON dépensés sont retirés à l'expiration de l'effet (rounds OU
   *  horloge), via `dropExpiredGrantedResources` (engine/grantedResources). */
  grantedFortune?: number;
  /** Points de Destin ACCORDÉS temporairement par un Sort (op `gainResource` — Troisième Signe d'Amul) :
   *  retirés à l'expiration s'ils n'ont pas été dépensés (cf. `grantedFortune`). */
  grantedFate?: number;
  /** Points de Détermination accordés de même. HEPG 49 l.45 */
  grantedDetermination?: number;
  /** Lumière émise par un SORT pendant sa durée (op `light` — Lumière, LDB 241) : `radiusM` = le rayon
   *  en MÈTRES, recopié de l'op, lu par `combatantLights` (vision) au MÊME point que la lumière d'un
   *  objet porté — c'est là qu'il devient des cases (`rayonEnCases`). `tone` (#1245, L4) : id
   *  d'un `lightTones`, APPARENCE seule, recopié de l'op et résolu au bord du rendu ; absent = `flamme`. `feu` : ISS 12 l.10-28 ;
   *  `perceLesTenebres` : VDM 45 l.106-119. */
  light?: { radiusM: number; tone?: string; feu?: true; perceLesTenebres?: true };
}

/** Un disque de `rayon` cases autour d'un point de la scène. */
export interface AireDEffet { x: number; y: number; z?: number; altitude?: number; rayon: number }

/** Traumatisme (LDB 18-Traumatisme) — conséquence persistante d'une Blessure critique ou d'une
 *  Maladresse. Seuls les effets EN-COMBAT quantifiés sont modélisés (movementHalved, charPenalty) ;
 *  le reste (−10 Tests de Localisation, membre inutilisable, amputation, guérison) est journalisé
 *  dans `note` (→ Jalon 5). Persisté entre combats (cf. engine/persistence.ts). */
export interface Trauma {
  /** Jambe inutilisable jusqu’à réduction. CRB 038 l.192 */
  membreInutilisable?: 'jambe';
  /** Perte permanente déjà réglée sur la base avant les Avances. CRB 038 l.210 */
  perteDejaSubie?: number;
  /** Les points que `perteDejaSubie` a pris à chaque Caractéristique, rendus au membre qui repousse. CRB 115 l.202 */
  pertesDeBase?: Partial<Record<CharKey, number>>;
  /** Régime de la blessure à la pose, y compris si le livre change pendant la convalescence. CRB 038 l.218-246 */
  crb?: true;
  atteinte?: import('zod').z.input<typeof import('../data/schemas/grammaire/traumatisme').atteinteSchema>;
  fractureMalRessoudee?: 'mineur' | 'majeur';
  /** Une main perdue laisse le bras disponible pour une sangle. CRB 038 l.146-147+260+280 */
  partieDuBras?: 'main' | 'bras';
  /** Identité STABLE de la séquelle portée, posée par son porteur (`avecSequelles`, `engine/trauma.ts`) : c'est elle
   *  qu'un verbe désigne, jamais son rang dans `Combatant.traumas`. */
  uid: string;
  critiqueId?: string;
  label: string;
  /** id STABLE d'une séquelle SYNTHÉTIQUE agrégée que le moteur reconnaît par identité
   *  (Dents perdues → 'dents-perdues', Cécité → 'cecite', Surdité → 'surdite') — ≠ libellé d'affichage.
   *  Posé par `consolidateAmputations` pour la déduplication langue-indépendante. */
  traumaId?: string;
  /** Le feu l'a causée : elle ne se régénère pas. LDB 85 l.298 ; CRB 115 l.202 */
  deFeu?: true;
  /** L'occurrence de la Blessure critique d'où elle vient, que le feu n'a pas causée (`OpsCtx.regenerable`). */
  regenerable?: string;
  /** Les pertes que réunit une séquelle cumulative, ou celle que le cumul de la fiche `cumulDe` a posée, chacune à l'occurrence
   *  qui la rend (`regenerable`). LDB 18 l.249 ; CRB 038 l.144, l.272 */
  parts?: { unites: number; regenerable?: string }[];
  /** La fiche cumulative dont le seuil a posé cette séquelle. LDB 18 l.249 */
  cumulDe?: string;
  location: HitLocation;
  /** Effets PASSIFS de la séquelle — vocabulaire PARTAGÉ `GameOp`. Lus EN DIRECT par les helpers de
   *  trauma (`traumaCharPenalties`/`skillModParts`/`echelleDeMouvement`/
   *  `cannotWieldTwoHanded`) avec annulation par prothèse : `charMod` (carac), `skillMod` (Esquive,
   *  Langue/Chevaucher/Perception…), `moveScale` (Mouvement), `maxWeaponHands` (mains d'arme),
   *  `senseLoss` (sens perdu). Éditables dans le Codex (GameOpEditor). */
  ops?: import('../data/schemas/grammaire/mecanique/typesDesOps').OpPassive[];
  /** Texte canon LDB 18 VERBATIM (DISPLAY-ONLY) — jamais parsé pour de la mécanique (≠ `ops`). Provient
   *  de la fiche `traumas.json` ou d'une séquelle synthétique (fracture mal ressoudée). */
  desc?: string;
  /** Jours de convalescence restants (LDB 18 : déchirure 30−BE, fracture 30+1d10…). Décompté au repos ;
   *  à 0 le trauma (et ses pénalités) disparaît. Absent = trauma permanent (pas de décompte). */
  recoveryDays?: number;
  /** Le dé de jours que la porte doit à la séquelle, et l'échéance qu'il écrit (`echeanceTombee`) : sa convalescence, ou la
   *  perte de son membre. LDB 18 l.180, l.200 */
  joursDus?: { echeance: 'convalescence' | 'perteDuMembre'; de: import('./dice').DiceSpec };
  /** Durée totale de convalescence (à la création) — seuils : mi-durée d'une déchirure majeure (downgrade
   *  −20→−10, l.229), fenêtre de pose d'une semaine d'une fracture (l.202). */
  recoveryTotal?: number;
  /** Type / sévérité, pour la convalescence à étapes (déchirure : Guérison accélère ; fracture : Test de fin). */
  kind?: 'dechirure' | 'fracture';
  severity?: 'mineur' | 'majeur';
  /** La Compétence Guérison a déjà été EMPLOYÉE sur ce trauma — succès (l.220 : −1 j −1/DR, une
   *  seule fois) comme échec : le jet est consommé, on ne relance pas jusqu'au succès. */
  healAccelerated?: boolean;
  /** Séquelle que porte un effet actif (`ActiveEffect.sequelles`) : elle part avec lui. RM 48 l.405 */
  passagere?: true;
  /** Fracture dont un Sort a déjà abrégé la convalescence. RM 48 l.35 */
  abregee?: boolean;
  /** Fracture « réduite » : bandée par un Test de Guérison dans la semaine (l.204) → pas de Test de Résistance de fin. */
  fractureSet?: boolean;
  /** Trauma exigeant de la CHIRURGIE pour guérir (amputation, fracture majeure « fort peu probable qu'il se soigne correctement sans
   *  intervention médicale », LDB 18 l.206/237) — traité par le Talent Chirurgie, pas par le simple repos. */
  needsSurgery?: boolean;
  /** Prothèses (LDB 73) qui annulent la séquelle permanente d'une amputation TANT QUE l'objet est porté
   *  (dans `items`). Réf par `id` STABLE (`crochet`/`fausse-jambe`/`merveille-d-ingenierie`/
   *  `nez-dore`/`cache-oeil`/`oeil-de-verre`/`dents-en-bois`) — matchée contre `ItemInstance.trappingId`.
   *  `cancels: 'all'` annule toute la pénalité (Merveille d'ingénierie : « ignorer complètement la
   *  perte… d'une jambe » ; Nez doré ; Œil de verre…) ; `'movement'` rétablit le déplacement seul
   *  (Fausse jambe : « ignorer 1 Point de Mouvement perdu ») ; `'deuxMains'` l'usage des deux mains seul, la pénalité
   *  rachetée (Crochet). L'Esquive se réapprend SÉPARÉMENT pour 200 PX
   *  (LDB 73) : `ItemInstance.prosthesisTrained` (posé par `entrainerLaProthese`, noyau/partyFlow.ts) élève l'effet
   *  de CETTE prothèse à `'all'` pour `prosthesisCancels` (trauma.ts), sans changer `cancels` en donnée. */
  prosthesis?: import('zod').z.input<typeof import('../data/schemas/defs/combat/traumas').protheseSchema>[];
  /** Nombre d'éléments perdus pour une séquelle CUMULATIVE par comptage (LDB 18) : doigts (−5/doigt, 4+ →
   *  règle de la main, l.249/261) ou dents (−1 Soc/paire, l.245). Fusionné à chaque nouvelle perte. */
  count?: number;
  /** En attente d'Aide Médicale (LDB 18 l.305-310 : Guérison réussie / bandage-cataplasme / sort-prière de
   *  soin) — levé par le PREMIER acte de soin des 3 formes (`receiveMedicalAid`). Tant qu'il est posé, la
   *  séquelle S'AGGRAVE : escalade « 1 doigt de plus par Round » de « Main ouverte » (AA 46 l.59 / LDB). */
  awaitingMedicalAid?: boolean;
  /** Escalade PÉRIODIQUE de la plaie (« Main ouverte », AA 46 l.59 / LDB) : à chaque fin de Round de combat
   *  SANS Aide Médicale (`awaitingMedicalAid`), `unites` unité(s) de la séquelle `versTraumaId` sont ajoutées
   *  (`tickTraumaEscalation`). Elle s'éteint quand le cumul de cette séquelle a franchi SON seuil d'escalade. */
  perRound?: { versTraumaId: string; unites?: number; aPartirDuRoundSuivant?: true; testAuCumul?: CritTestNode };
  /** Épreuve due une fois, à la transition vers la séquelle cumulée. CRB 038 l.144 */
  epreuveDuCumul?: CritTestNode;
  /** « Pied écrasé » (AA 46 l.110 / LDB) : jours restants avant la perte définitive du membre (`amputateSequel`)
   *  si la Chirurgie de la plaie (`needsSurgery`) n'intervient pas à temps (1d10 jours). Décompté à l'entretien
   *  (`tickTraumaRecovery`) ; l'opération réussie retire la plaie AVANT l'échéance → membre sauvé. */
  amputateAfterDays?: number;
  /** id STABLE de la fiche de séquelle (`traumas.json`) posée si `amputateAfterDays` expire sans Chirurgie. */
  amputateSequel?: string;
  /** CRB 038 l.276+284 */
  partieDeJambe?: 'pied' | 'jambe';
  /** « Épaule luxée » (AA 46 l.57 / LDB 18 l.120) / « Genou démis » (AA 46 l.109 / LDB 18 l.179) : membre DÉSACTIVÉ
   *  (les `ops` passives — bras `maxWeaponHands:1` / jambe `moveScale` — tiennent tant que la séquelle vit).
   *  Après Aide Médicale (`awaitingMedicalAid` levé), un Test ÉTENDU de Guérison de
   *  `drCible` DR (acte « Guérison » de l'Infirmerie, `medicFlow`) rend l'usage : la séquelle est retirée et
   *  `recoveryPenalty` posé à la cible (durée d'horloge partagée = 1d10 jours). */
  drCible?: CibleEtendue['drCible'];
  /** Ops posées à la cible quand `drCible` est atteint (charMod −10 / `moveScale` jambe) — appliquées avec
   *  une durée d'horloge partagée (1d10 jours) par l'acte « Guérison » (`medicFlow`). */
  recoveryPenalty?: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[];
  /** « Réouverture » (LDB 18 l.114/118/143/145/148/175 ; AA 46 l.51/78/80/83/105) : plaie non recousue.
   *  Chaque nouveau Dégât à la MÊME `location` octroie `bleedOnReinjury` État Hémorragique (`reinjuryBleed`,
   *  au point d'application des Dégâts localisés). Séquelle chirurgicale (`needsSurgery`) : la Chirurgie la retire. */
  bleedOnReinjury?: number;
  /** CRB 038 l.163+166+169+190 */
  reouvertureSur?: 'blessures' | 'degats';
  /** Déclencheur d'escalade posé par un critique (« Commotion cérébrale », LDB 18 l.74) : tant que le
   *  personnage porte l'État `whileCondition`, tout critique SUBSÉQUENT à `location` (ou toute Localisation si
   *  absente) impose le nœud `test` de sauvegarde (la branche empruntée porte ses ops). Stampé par
   *  `stampCriticalEscalation`, lu par `fireCritTriggers` au point unique de résolution des critiques. */
  critTrigger?: { location?: HitLocation; whileCondition: string; test: CritTestNode };
  /** Rangs rachetés sur la perte anatomique de la main principale. LDB 18 l.261 ; CRB 038 l.280 */
  reeducationMainSecondaire?: 1 | 2 | 3 | 4;
  /** Séquelle POST-guérison (LDB 18 l.61/72 : « Une fois que la blessure est guérie… ») : marqueur de la
   *  Blessure critique EN COURS DE GUÉRISON. Le critique est GUÉRI quand tous les États `whenClear` sont
   *  retirés (LDB 18 « Guérir les Blessures critiques » : « pas guéries tant que tous les États associés
   *  n'ont pas été retirés ») → `settleHealedCriticals` retire ce marqueur, décompte la Blessure critique et
   *  octroie la cicatrice `scar` (fiche `traumas.json`). Stampé par `stampCriticalEscalation`. */
  onHealGrant?: { scar: string; whenClear: string[] };
  /** Séquelle COSMÉTIQUE (cicatrice) : sequelle permanente qui n'EST PAS une Blessure critique comptée — la
   *  Blessure d'origine est déjà guérie (`criticalWounds` décompté à l'octroi). La Chirurgie qui la retire
   *  (`needsSurgery`, nez cassé LDB 18 l.72) ne re-décompte donc AUCUNE Blessure critique. */
  cosmetic?: boolean;
  /** Surcharge du `kind` passif de la séquelle (défaut : dérivé du type d'op par `traumaOpKind`). Une cicatrice
   *  est un TRAIT DE CORPS permanent (`intrinseque` : non annulable), sommé par `skillModSum` (LDB 14 l.93). */
  passiveKind?: import('./ops/passifs').PassiveKind;
}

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
  /** Les doses prises sur l'unité entamée de CET exemplaire (`TrappingData.doses`). HEPG 09 l.152 */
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
  /** L'arme a perdu ses effets à la touche : sa prochaine attaque la brise (`epuisement` de sa fiche). ZI 48 l.31 */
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
   *  `synchroniserLesPiecesRecoltees`. ZI 46 l.123-135 */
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

/** Le rang d'un EMPLACEMENT RAPIDE de la barre de combat, sa touche avec lui. */
export type RangRapide = 0 | 1 | 2 | 3 | 4 | 5;

/** UNE case posée : l'action du registre (`src/data/actions.json`) et la CLÉ DÉCLARÉE de la case,
 *  qui distingue les N cases d'une même action (`sort-<spellId>`, `avantage-<skillId>`,
 *  `q-objet-<trappingId>`, `q-parchemin-<trappingId>/<spellId>`, `attaque-<attackId>`, `soi-<maneuverId>`), l'id de
 *  l'action pour celle qui s'offre une seule fois.
 *  Cette clé est une identité de MODÈLE, déclarée au site de la case — jamais un uid d'INSTANCE
 *  (boire une potion changerait l'uid et tuerait l'adresse), jamais un libellé. */
export interface EntreeBarre {
  actionId: ActionId;
  cle: string;
}

/** CE QUE PORTENT les emplacements rapides, PAR RANG : `null` = case vidée par le joueur, rang ABSENT = case encore
 *  libre, que la déduction garnit. Objet creux, jamais un tableau à trous : le snapshot de partie sérialise en JSON, où un
 *  trou deviendrait `null`, donc « vidée ». `connues` : l'identité (`cleEntree`) de chaque entrée posée un jour, que la
 *  déduction n'écrit pas une seconde fois. Écriture : `poserDansBarre` du noyau (`src/noyau/dispositionConsole.ts`). */
export interface DispositionConsole {
  rangs: Partial<Record<RangRapide, EntreeBarre | null>>;
  connues: string[];
}

/** Une Terreur subie (ADE II 31 l.5) : les États Brisé qu'elle a infligés, et les Groupes perçus de sa cause
 *  (`groupesPercus`), vides pour une cause sans Groupe. */
export interface TerreurSubie {
  brise: number;
  groupes: string[];
}

/** Une mention portée : sa nature, son libellé imprimé, la sorte d'établissement d'un immeuble, celle du Contact qui reste à
 *  poser (`poserLesContactsDeDepart`) et son nombre. */
export interface MentionDuPorteur {
  nature: NatureDeMention;
  label: string;
  sorte?: DotationDeMention['sorte'];
  contact?: DotationDeMention['contact'];
  nombre: number;
}

/** Cases d'un niveau de carrière : Augmentations et Talents de carrière achetés, ids des dotations du niveau suivant
 *  acquises. CRB 018 l.21-25 */
export interface CasesDuNiveau { achats: number; dotations: string[] }

/** CRB 021 l.203 */
export type CauseDuDeces =
  /** `source` : le sort qui frappe. VDM 63 l.267 */
  | { genre: 'coup'; assaillantId?: string; source?: EffectSource }
  | { genre: 'agonie' }
  | { genre: 'hemorragie' }
  | { genre: 'maladie'; maladieId?: string }
  | { genre: 'effet'; source?: EffectSource }
  | { genre: 'noyade' }
  /** LDB 18 l.344 */
  | { genre: 'suffocation' }
  /** `source` : le sort qui bannit. LDB 85 l.98 ; LDB 48 l.339 */
  | { genre: 'bannissement'; source?: EffectSource }
  /** LDB 85 l.199 */
  | { genre: 'dissolution' }
  /** `source` : l'Activité qui finit sa captivité. MyEdO/game#5215 */
  | { genre: 'captivite'; source: EffectSource };

/** Une mort constatée : sa cause, et la minute de jeu où le balayage l'a notifiée (`constaterLesMisesHorsDeCombat`). VDM 39 l.29 */
export type Deces = CauseDuDeces & { a?: number };

/** Ce que l'incantation donne à son op `summon` : sa durée en Rounds (`null` : aucune échéance par Round), sa fin à l'horloge
 *  (`gameTime`), la divinité de la Prière (absente : le culte du lanceur), le libellé du sort et son id (absent pour un trait). LDB 40 l.84 */
export interface PorteeDInvocation extends DrsDuCtx {
  rounds?: number | null;
  jusqua?: number;
  divinite?: string;
  label?: string;
  spellId?: string;
  /** Le lancer qui invoque (`OpsCtx.lancement`). */
  lancement?: string;
}

/** L'Entreprise de départ d'un héros, choisie à l'Étape 5 de sa création : la sorte d'établissement qu'elle fonde, l'apport
 *  payé sur sa richesse de départ, en sous de cuivre, le créancier qui prête le reste du coût, et la Compétence que sert son
 *  atelier. ADE3 06 l.20, l.24 ; ADE3 11 l.19 */
export interface EntrepriseDeDepart { sorte: IdsParEspace['lieux-services.json']; apport: number; creancier?: string; competence?: RefDesignee }

/** CRB 021 l.203 ; CRB 047 l.53 */
export type Destinee = { nature: 'proposee' | 'convenue'; texte: string } | { nature: 'table'; rangee: string };

export interface Combatant {
  id: string;
  /** L'id de l'entrée de roster du héros, quand son `id` n'en est pas un (un pré-tiré, un héros de save ou de scénario
   *  édité au créateur, #2907) : son entrée de roster le retrouve, son `id` reste celui que l'état cite. */
  idDeRoster?: IdDeHerosDuRoster;
  label: string & Partial<NonAffichable>;
  camp: import('./relations').Camp;
  /** Le bloc de son camp dans la bataille, quand il porte un autre nom que lui (`campOf`, `projeterLesBlocs`). MyEdO/game#5275 */
  bloc?: import('./relations').Camp;
  /** Ce combattant suit-il les règles de PERSONNAGE (#143) — axe DISTINCT du camp (`camp`, ci-dessus)
   *  ET du contrôle (`pilotedByHuman`/`controlsCombatant`, netOwnership.ts) : gouverne des mécaniques
   *  écrites au Personnage dans la source (jamais étendues aux créatures génériques) — Corruption
   *  (LDB 19, tout le chapitre s'adresse à « vous » ; damné → « devient un PNJ », l.89), composant
   *  d'incantation (LDB 46 l.110-114, une possession/dépense de personnage), Tests de fin de combat
   *  Maladie/Corruption (LDB 18 l.5 « la plupart des Personnages » ; LDB 20 l.14/200 « Personnage »), Terreurs
   *  subies de la Phobie du noir (ADE II 31 l.5).
   *  Un héros l'est implicitement (`estUnHeros`, quel que soit son camp). Un combattant apparu depuis une fiche peut l'être
   *  explicitement (`CreatureData.followsCharacterRules` ou `CustomStatblock.followsCharacterRules`),
   *  quel que soit son camp. Prédicat : `followsCharacterRules` (engine/relations.ts). */
  followsCharacterRules?: boolean;
  /** `id` STABLE de la fiche dont ce combattant est une instance (posé au spawn) : une créature du
   *  bestiaire (`noyau/monde/spawn.ts`), ou la réf d'un objet inanimé (`inanimateCombatant`) —
   *  clé de résolution de l’apparence (« plus de label » : on ne re-résout plus par `name`). */
  creatureId?: string;
  /** Le porteur de fiche dont ce combattant a été spawné (`noyau/monde/spawn.spawnEnemy`, #1882) — ce qui le
   *  re-spawne à l'identique (`scheduleRespawn ref:'self'`). Absent : un héros, né de sa création, ou un objet
   *  inanimé (`isInanimate`) ; la conjonction des deux est `estUnHeros` (engine/relations.ts). */
  porteurDeFiche?: import('./statblock').PorteurDeFiche;
  /** Coque/navire (`bodyShape:'vehicule'`) : `id`s des Combattants d'ÉQUIPAGE exposés à bord (MDG 71-77).
   *  Un Critique « Équipage » et les Éclats reviennent à ces marins (Critiques de personnage / Dégâts). */
  crewIds?: string[];
  /** Coque : les marins encore en RÉSERVE à bord, de la créature `ref`, ou sans elle les gens du bord du navire de campagne, qui
   *  montent à l'abordage par vagues de `vague` (`monterLesVagues`, `releverLesGensDuBord`). MDG 65 l.68 ; MDG 79 l.62, l.68 */
  reserveDAbordage?: { ref?: string; restant: number; vague: number };
  /** Pièces d'artillerie MONTÉES sur ce Combattant-coque (source de vérité, MDG 54-70). Au spawn, chaque
   *  poste pose son arme sur le chef de pièce via `mannedPoste`. */
  postes?: ShipPoste[];
  /** SABOTAGE des Tests d'équipage de cette coque (MDG 72 l.40-42 : un saboteur à bord « n'effectue pas
   *  ce Test… le MJ pourra imposer de -1 à -5 DR sur le Test d'équipage ») — AUTHORÉ par le scénario sur le
   *  Combattant-coque (le contenu est de la donnée, pas du code) ; lu CLAMPÉ à [-5, 0] par `shipSaboteurDR`
   *  et appliqué au total du Test d'équipage EN COMBAT comme du Test
   *  d'équipage de VOYAGE (Progression, Orientation… `bandeDEquipage.rangeesDEquipage`, #214) — en
   *  voyage, la valeur vient de `CampaignVessel.saboteurDR`, recopiée sur la coque de trajet (`voyageShip`). */
  saboteurDR?: number;
  /** La propulsion qu'a choisie le groupe pour le trajet de cette coque mixte (`propulsionAvarieeDuNavire`) ; absente : sa première. MDG 60 l.7-9 */
  propulsionVoulue?: string;
  /** Coque/navire : Encombrement de la CARGAISON en cale (MDG 54 l.69-76) — recopié de `CampaignVessel.cargo`
   *  sur la coque de trajet/combat, source de la SURCHARGE (−M/−DR Manœuvre par palier, `cargoOverload`).
   *  Absent = cale vide (aucune surcharge). #243. */
  cargoEnc?: number;
  /** Coque du navire de campagne en bataille : ce que son état de carène retire à son M, à sa Manœuvre et à ses Tests de Navigation
   *  (`careneDuNavire`). MDG 62 l.40-49 ; MDG 79 l.72 */
  carene?: { m: number; manDR: number; navDR: number };
  /** Coque : QUART du dernier chant de marin (index `gameTime ÷ 4 h`) — « Une seule chanson de marin peut
   *  être chantée lors de chaque quart » (MDG 39 l.40). Posé par `chanterLaChanson`. */
  lastShantyQuart?: number;
  /** Le combattant CHANTE une chanson de marin (MDG 39 l.38) — identité de l'effet posé sur l'équipage
   *  (retrait ciblé) : « Si le Personnage subit des Dégâts …, sa Chanson de marin prend fin. » */
  singingShanty?: { shantyId: string };
  /** Coque/navire : **Améliorations d'INSTANCE** (MDG 56 — Sabord, Bélier, Blindage, Lissage…), réfs par id
   *  STABLE (ex. `{ id: 'blindage-fer' }`), JAMAIS le libellé. S'ajoutent aux Traits du TYPE (`ship.traits`) ;
   *  lues par `engine/navalTraits.ts`. Blindage est appliqué au spawn (PA de coque) ; Lissage/Peu maniable au
   *  calcul de manœuvre ; Sabord au rendu du Pont. Comme un `ItemInstance` porte qualités/enchants. */
  upgrades?: NavalTraitRef[];
  /** Poste que CE combattant SERT (chef de pièce) → `recomputeLoadout` en dérive l'arme active taguée
   *  `mountSide` (comme une morsure/un tentacule : dans `weapons`, HORS inventaire). Le canon reste la pièce
   *  du navire (vérité = la coque) ; ceci n'est que le lien « je suis à cette pièce ». KIND-AGNOSTIQUE. */
  mannedPoste?: ShipPoste;
  /** Les `id` des alliés qui ont RÉUSSI un Test de Commandement de combat sur CE combattant pendant la rencontre, le plus
   *  récent en dernier, sans doublon ; chaque capacité de chef lit le plus récent qui la porte (`effectiveCommander`,
   *  `noyau/monde/commandTeam`). AA 86 l.29-35 ; CRB 021 l.720 */
  commandePar?: string[];
  /** L'id du héros dont CE héros est l'Homme de main, son patron (`affecterAuPatron`, `src/noyau/partyFlow.ts`) : le siège du
   *  patron le tient (`siegeDuHeros`). LDB 75 l.11, CRB 101 l.17 */
  patron?: string;
  /** Le contrat d'un membre engagé à gages : la dernière semaine payée (`semainesCompletes`), la marque de la semaine
   *  en cours devenue dangereuse, dont la paie double, et, pour un héros qui l'a pris en quittant la réserve de la
   *  compagnie du groupe sans être à gages, cette compagnie, d'où il est détaché (`transfert`, `src/noyau/partyFlow.ts`) ; les gages
   *  de la semaine que lui a promis l'affiche qui l'a amené, en sous de cuivre (`gagesConvenus`).
   *  LDB 75 l.5, l.7 ; CRB 101 l.13 ; MyEdO/game#7018 */
  gages?: { payeeJusqua: number; dangereuse?: true; detacheDe?: string; promis?: number };
  /** La rangée de la Conscience professionnelle d'un employé (`conscienceDe`), tirée une fois à son premier emploi, qu'il garde
   *  chez tout employeur. AA 74 l.186-206 */
  conscience?: string;
  /** Ses tirages de personnage, chacun avec le compagnon qu'il lie ; d'un PNJ tiré, celui dont il est né. GMB 36 l.154-209 ;
   *  GMI 01 l.38-64 */
  tirages?: import('../data/schemas/grammaire/generateur').TirageDePersonnage[];
  species?: string;
  career?: string;
  /** La faction dont il est membre (`factions.json`), posée au spawn depuis son entité de scène (`SceneEntity.faction`),
   *  ou celle pour qui sa création l'engage (`CreatorDraft.faction`) ; dans une compagnie qui a une faction, un héros est
   *  membre de celle-ci (`factionDuMembre`, `noyau/compagnies.ts`).
   *  Ses `grantGroups` sont lus en direct par `groupesDe`. */
  faction?: Id<'faction'>;
  /** Le plan de carrière que suit le héros (`plans-de-carriere.json`) ; sans lui, celui qui porte l'id de sa carrière. #5600 */
  planDeCarriere?: string;
  /** Chaque Carrière un jour portée (courante comprise), par son id, au plus haut Niveau atteint : une
   *  rétrogradation ne le baisse pas. Ses clés font la Classe historique (`classesDeCarriere` `depuis: 'toujours'`, `engine/groups.ts`), son
   *  Niveau dit si un Niveau s'atteint pour la première fois (`niveauNeuf`). Écrit par `changeCareer` et
   *  la création ; absent = `{ [career]: careerLevel }`. AA 85 l.5 ; EDOC 095 l.13 */
  careerHistory?: Record<string, number>;
  /** Par Carrière, les ids des Niveaux pris aux rangs où un alternatif est entré en jeu, dans l'ordre pris (`ligneDuHeros`) ; un
   *  rang absent est tenu par son niveau d'origine. Écrit par `changeCareer`. #7492 */
  niveauxPris?: Record<string, string[]>;
  /** L'offrande que le niveau courant d'une carrière d'ascension (`CareerData.ascension`) exige pour monter : posée par
   *  `poserLOffrande` (`noyau/partyFlow.ts`), effacée par `changeCareer`. MSRC 61 l.177 */
  offrandeAuNiveau?: true;
  /** Par Carrière, le Niveau qu'on a reconnu au héros en jeu et qui reste à prendre (op `ouvrirLePassage`), effacé par
   *  `poserLaCarriere`. MyEdO/game#7827 */
  passagesOuverts?: Record<string, number>;
  /** Drapeau POSITIONNEL dérivé « hors de son terrain d'élection » (op passive `offTerrainMod` — Créature
   *  marine/Aquatique : la case occupée n'est pas `eau`) : posé par `placeCombatant` à CHAQUE placement,
   *  lu par les consommateurs purs `offTerrainMoveCap`/`offTerrainTestDRLines` (`ops/passifs.ts`). Re-dérivé au
   *  placement suivant (jamais une vérité à maintenir à la main). */
  offTerrain?: boolean;
  /** Dans une eau profonde où il nage ou se noie (`estEauProfonde`), re-dérivé à chaque pose, comme `offTerrain`. CRB 032 l.47 */
  dansLEau?: true;
  /** Drapeau POSITIONNEL dérivé « navire dont la scène pose les ponts » (#3686) : ses ponts portent son corps, il ne
   *  tient donc aucune case de son empreinte (`casesTenues`, `combatantAtTile`). Posé par `placeCombatant` à CHAQUE
   *  placement, comme `offTerrain`. */
  surSesPonts?: boolean;
  /** Catégorie de Taille (LDB 85). Optionnel ; défaut Moyenne au point de lecture (`effectiveSize`). */
  size?: import('./size').SizeCategory;
  /** EMPREINTE de grille (côté N×N), DÉCOUPLÉE de la Taille créature `size` (lue par `footprintN`). Pour les
   *  objets qui occupent des cases SANS être une créature menaçante — un NAVIRE (MDG 54-58) : il a une empreinte
   *  mais aucune `size`, donc aucune Peur de Taille / Piétinement / ×Dégâts. Absent → empreinte dérivée de `size`. */
  footprint?: number;
  /** Forme du corps (LDB 76 l.17-29) : choisit le Tableau de Localisation. Défaut `humanoide` au point de lecture. */
  bodyShape?: BodyShape;
  /** Structure de siège (`bodyShape:'structure'`) : l'ARÊTE de mur (`scene.walls`) qu'elle occupe, où sa destruction pose la BRÈCHE
   *  (`setStructureDown`). */
  structureEdge?: { x: number; y: number; side: WallEdgeSide; z?: number };
  /** Structure tirée sur la ligne Effondrement (AA 77 l.35), posé par l'applier `critiqueDeStructure`, ou détruite par l'op `kill` ; la
   *  brèche et le retrait suivent au balayage de `checkBattleOver`. */
  effondree?: boolean;
  /** La Limite d'Encombrement qu'un Effondrement partiel laisse à la Structure. AA 77 l.33 */
  limiteDEncombrement?: number;
  /** La Structure que vaut la zone de même id (`structuresDesZones`). VDM 27 l.112 ; VDM 39 l.94 */
  zoneTenue?: true;
  /** Objet INERTE explicite (ni structure de siège, ni véhicule-coque) : une pièce SERVIE inanimée — affût
   *  d'artillerie d'un emplacement (AA/MDG 57) — qui se REND par son espèce (engin) mais n'a NI réaction de
   *  combat (Parade/Esquive/Localisation/Engagement, via `isInanimate`) NI tour propre (hors `order`). Son seul
   *  rôle actif est d'être SERVIE (`postes`) par un équipage. */
  inert?: boolean;
  /** La pièce inerte a tiré de la rencontre (`pieceInvisible`). DPG 34 l.425 */
  aTire?: true;
  /** PNJ allié piloté par l'IA (≠ héros du groupe, manuel). Un combattant du camp des héros (`camp: 'groupe'`)
   *  qui AGIT SEUL via la machinerie d'IA (`aiDriven`), sans affordance joueur — pour les défenseurs PNJ
   *  (archers, équipage d'une pièce de rempart) que le joueur ne doit pas micro-gérer. */
  aiControlled?: boolean;
  /** Psychologie (LDB 21) : Indice de Peur/Terreur INSPIRÉ (statbloc) ; Immunité Psychologie (LDB 85 l.179). */
  causesPeur?: number;
  causesTerreur?: number;
  psychImmune?: boolean;
  /** États psychologiques portés (LDB 21) — Peur/Terreur/Animosité/Haine ET **Frénésie** (`type:'frenesie'`,
   *  posée à l'entrée, lue par `isFrenzied` ; +1 BF / immunité psy / sortie en DONNÉES `psychology.json`). */
  psychState?: import('./psychology').PsychAffliction[];
  /** Groupes DÉCLARÉS (espèce, entrée du bestiaire, statbloc, saisie d'éditeur, `groupsFor`) ; les Groupes
   *  effectifs se lisent par `groupesDe` (`engine/groups.ts`), jamais ici. LDB 21. */
  groups?: string[];
  /** La doctrine tactique posée sur le combattant (`doctrines.json`) : l'IA la prend telle quelle (`pickDoctrine`,
   *  `noyau/monde/aiDoctrine.ts`). Absente, l'IA la déduit de la fiche. Elle ne touche que les poids du cœur discrétionnaire
   *  de l'IA : aucune garde forcée (fuite Bestial, Frénésie, Brisé…) n'en dépend. */
  aiDoctrine?: Id<'doctrine'>;
  psychTraits?: import('./psychology').PsychTrait[];
  /** Les Terreurs subies depuis la dernière Phobie du noir (ADE II 31 l.5-7, règle facultative
   *  `psycho-acquisition-optionnelle`), lues par `ciblesDePhobieDuNoir` ; vidées quand la Phobie est acquise.
   *  DONNÉE persistée (survit au writeback de combat). */
  terreursSubies?: TerreurSubie[];
  /** Traits de créature (STRUCTURÉS — `TraitInstance` : id/value/arg/count/range) → attaques
   *  naturelles gratuites & règles dérivées (Morsure, Attaque caudale, Souffle… cf.
   *  engine/creatureAttacks). Lus sans aucun parsing (`hasTraitKey`). Conservés au spawn. */
  traits?: import('./statEntry').TraitList;
  /** Traits dont les modificateurs de PROFIL (charMods/Mouvement, LDB 85 : Élite/Coriace/Brutal/Rapide…)
   *  s'appliquent en DIRECT par le collecteur passif (kind `intrinseque`) plutôt que d'être cuits dans
   *  `characteristics`/`movement` : facultatifs d'un profil bestiaire FINAL, traits d'un statbloc d'éditeur,
   *  traits ACCORDÉS en jeu (`grantTrait`). Absent ⇒ aucun (profil déjà final / héros sans trait créature).
   *  `characteristics` reste la BASE pure ; `effectiveChar` ajoute ces traits (cf. `caracDeProfil`). */
  liveTraits?: import('./statEntry').TraitList;
  /** Trait Nuée (LDB 85 l.251-253) — posé au spawn (`applySwarmBuild`), lu par le combat, la fin de
   *  Round et le désengagement. */
  swarm?: boolean;
  /** Combat monté (LDB 14 l.173-185). `mountId` = la monture que CE combattant chevauche (→ il est
   *  cavalier) ; `riderId` = le cavalier porté (→ il est monture). Appairage DYNAMIQUE (Monter/Descendre).
   *  Le couple partage la position et l'empreinte de la MONTURE. */
  mountId?: string;
  riderId?: string;
  /** Ce combattant est une MONTURE rideable (peut être enfourché par un allié à pied — LDB 14). */
  mountable?: boolean;
  /** Rôle de marche PERSISTANT (Activité de voyage EDOC 053, et sa compétence choisie pour Pratiquer une
   *  Compétence) — « les mêmes tiennent toujours le même poste ». Attaché au personnage (toutes parties de
   *  voyage) ; l'assignation d'un trajet en est initialisée. Absent ⇒ inféré des compétences
   *  (`defaultTravelRole`). Le joueur l'épingle/le change. */
  travelRole?: StagePosting;
  /** Rang demandé à l'entrée en combat. Sans consigne dans le groupe, la formation reste la file. #4990 */
  rangDeCombat?: 'devant' | 'derriere';
  /** Rôle d'ÉQUIPAGE naval ÉPINGLÉ (`id` de `crew-roles.json` : timonier/artilleur/mousse…) — le poste que ce membre
   *  tient lors des Tests d'équipage du navire (MDG 71-77). ABSENT ⇒ le Test décide : `shipDefaultRoles`
   *  (`noyau/shipCrew`) affecte l'équipage au moment du jet, selon le TYPE de Test joué. Aucune surface
   *  n'affiche d'affectation devinée ; le joueur l'épingle/le change au roster (`ShipRolesPanel`, dont
   *  la ligne « Repos » pose la valeur `BENCHED`). Distinct de `travelRole` (voyage). */
  shipRole?: string;
  /** STATION tenue à bord d'un véhicule (`id` de `stations.json`) : la présence qu'un Critique de coque frappe
   *  (`MDG 70 l.29/l.62/l.77/l.97`, `MSRC 29 l.35/l.39/l.51`), et ce qu'elle donne en combat (`stationTenue`,
   *  `noyau/monde/shipPostes.ts`). Jamais inférée d'un rôle ni d'une Compétence : la scène la déclare,
   *  le joueur l'épingle (`affecterALaStation`) ou la prend (`prendreLaStation`) ; sans défaut, sauf à bord d'un appareil en
   *  vol (`stationsDOffice`), à l'entrée en combat comme en voyage. Orthogonale à `shipRole`. */
  station?: string;
  /** L'état d'une COQUE que des bêtes tirent, ou d'une MONTURE (`noterLAllure`, `noyau/mount.ts` ; EDOC 043 l.47, EDOC 047 l.21), d'un
   *  Tour à l'autre : son allure en points de Mouvement, le Round de sa dernière avance et, tant qu'elle n'est pas finie, les cases qu'elle y a parcourues ; celui d'un engin que meut sa réserve :
   *  ce Round, et le `trace` que son conducteur lui fait jouer (`noyau/conduiteDeCoque.ts`). SWC 05 l.101, l.141 ; EW 18 l.31-35 */
  conduite?: { allure: number; avanceAuRound?: number; parcouru?: number; trace?: string };
  /** La paroi ou l'échelle que `c` grimpe d'un Tour à l'autre (`noyau/combat/paroi.ts`) : la case où elle mène, et les mètres
   *  gravis depuis la sienne. LDB 15 l.55-57 ; CRB 032 l.13-15 */
  escalade?: { arrivee: { x: number; y: number; z?: number }; gravis: number };
  /** File transitoire d'attaques gratuites de créature restant à résoudre ce tour (ids de
   *  manœuvre) — pilotée par aiCreatureFreeAttacks à travers la modale de défense. */
  pendingFreeAttacks?: string[];
  /** A Chargé ce tour (LDB 15 l.35). */
  chargedThisTurn?: boolean;
  /** A couru (action `course`) depuis l'ouverture de son dernier Tour, jusqu'à celle du suivant. LDB 49 l.45 */
  aCouru?: boolean;
  /** Sa Charge de ce tour lui a rapporté l'Avantage (LDB 15 l.37) — Attaque gratuite de Cornes, LDB 85 l.83. */
  chargeAvecAvantage?: boolean;
  /** Sa Charge aide le premier Test de Corps à corps qu'il déclenche, en Avantage de groupe. AA 84 l.89 */
  elanDeCharge?: true;
  /** Déplacements COMPLETS (départ→arrivée) accomplis ce tour, EN ATTENTE du déclencheur d'approche
   *  (LDB 21 l.27) : l'événement s'évalue à l'IRRÉVOCABILITÉ du déplacement (`sealApproachMoves`).
   *  Un déplacement DÉFAIT les purge. */
  approachMoves?: { from: { x: number; y: number }; to: { x: number; y: number } }[];
  /** Ceux que son dernier déplacement a approchés ont dû leur Test : la Charge qui l'a mené ne se défait plus. LDB 21 l.27 */
  approcheEprouvee?: true;
  /** Règle optionnelle « se fatiguer » (LDB 16 l.97) : Rounds d'effort soutenu accumulés ; à BE Rounds,
   *  Test de Résistance → échec = Exténué. Inerte tant que la règle `combat-se-fatiguer` est inactive. */
  effortRounds?: number;
  /** Ce que le porteur a déjà joué ce TOUR, remis à zéro à la fin de son tour : ses attaques gratuites, comptées par
   *  manœuvre ; son attaque achetée (`ATTAQUE_ACHETEE`) ; ses prises d'Empoignade résolues, par `cleDeLaPriseResolue`.
   *  LDB 85 l.237, l.405 ; LDB 14 l.159 ; CRB 037 l.21 */
  freeAttacksThisTurn?: Partial<Record<string, number>>;
  /** Attaques gratuites accordées (op `grantFreeAttack`) prises ce ROUND, comptées par clé de source (`fa.key`) et
   *  par `clé:cible` (une fois par chargeur). Posé par `applyTalentFreeAttack`, purgé au franchissement de Round.
   *  CRB 021 l.294 ; LDB 10 l.78 ; LDB 10 l.498 */
  freeAttacksThisRound?: Partial<Record<string, number>>;
  /** Les stations et les pièces de ce VÉHICULE qu'un geste ou un tir a servies ce ROUND, par id de `stations.json` ou par uid (`unParRound`) ; purgé avec
   *  `freeAttacksThisRound`. EW 16 l.17-31 */
  servisCeRound?: string[];
  /** Dissipation (LDB 46 l.159 : « un seul Sort chaque Round ») — Contre-sort déjà tenté ce Round. */
  dispelledThisRound?: boolean;
  /** A fait un Test de magie ce Round. EDOC 105 l.17 */
  incanteCeRound?: true;
  characteristics: Characteristics;
  /** Points de Blessure (#1463). `max` = `effectiveMaxWounds` : formule du profil courant + porteurs +
   *  `ecart`, marqué (`MaximumDesBlessures`), écrit par ses seules fabriques ; `current` = PB restants ;
   *  `ecart` = écart du livre posé à la naissance (B imprimé − formule, 0 pour un porteur au maximum dérivé),
   *  requis ; `perduesSousZero` = Points perdus au-delà de 0 par une baisse du maximum, posé seulement quand
   *  non nul et le courant à 0 (LDB 48 l.27) ; `deFeu` = Points que le feu a pris, posé quand non nul, qui se lit borné
   *  (`blessuresDeFeu`). LDB 85 l.298 ; CRB 115 l.202 */
  wounds: { current: number; readonly max: MaximumDesBlessures; ecart: number; perduesSousZero?: number; deFeu?: number };
  /** L'élan : `src/engine/elan.ts`, sa seule porte. */
  readonly advantage: Elan;
  /** Ce que `c` garde de l'élan que lui donne la pièce qu'il sert (`gainAdvantage.tantQuAuPoste`). DPG 34 l.407 */
  elanDePoste?: number;
  /** Les Points de Chance que `c` tient de chaque objet qu'il porte, par uid (`synchroniserLaChanceDesObjets`). DPG 34 l.207 */
  chancePretee?: Record<string, number>;
  /** Les États : `src/engine/conditions.ts`, leurs seules portes. */
  readonly conditions: readonly Readonly<ConditionInstance>[];
  /** Armes actives du porteur. */
  weapons: Weapon[];
  /** PA des pièces, mutations et du blindage. Les PA du Trait se lisent sur son instance via `armourPhysiqueAt`. */
  armour: ArmourPoints;
  /** Inventaire complet à stats (porté, équipé ou non) — héros. */
  items?: ItemInstance[];
  /** Encombrement total porté (dérivé). */
  encumbrance?: number;
  skills: SkillInstance[];
  talents: TalentInstance[];
  /** Sets d'armes du héros (les ennemis n'en ont pas — leurs armes viennent du statbloc, posées à l'instanciation via spawn.ts). */
  loadouts?: WeaponLoadout[];
  activeLoadoutId?: string;
  /** Ses EMPLACEMENTS RAPIDES de combat (spec HUD zone 6 : la barre est
   *  éditable, la déduction ne fait que pré-remplir). Donnée du PORTEUR : elle voyage avec lui
   *  (save, roster, coop) sans table annexe ni clé de partie. Porte unique d'écriture :
   *  `poserDansBarre`, au noyau. */
  barre?: DispositionConsole;
  /** Sorts/prières connus — `id` de `src/data/spells.json`, résolus par `findSpellById`. */
  spells?: string[];
  /** Ses sorts connus sans Domaine propre, communs ou à plusieurs Vents, par Domaine sous lequel il les retient, écrits
   *  par `retenirLeSort` ; un sort sans inscription l'est sous tous ceux qu'il pratique. HEPG 35 l.27-29 */
  sortsParDomaine?: Partial<Record<string, string[]>>;
  /** Les petits prodiges qu'il connaît, `id` de `petits-prodiges.json`. ADE3 79 l.13 */
  prodiges?: string[];
  /** Points de Péché (LDB 40 l.30-36) — Bienheureux ayant violé les commandements de
   *  son dieu. Octroyés par le MJ/l'auteur (Effet `giveSin`), jamais inventés ; pas de
   *  maximum ; chaque jet de Colère des dieux en retire 1 (l.52). Persisté entre combats. */
  sinPoints?: number;
  /** Le jour de jeu (`dayIndex`) du dernier Péché reçu (op `sinMod`). ADE II 21 l.159 */
  dernierPeche?: number;
  /** Armes INHABITUELLES maîtrisées (ids de trapping, `TrappingData.id`) — ACE 93 l.17
   *  « Entraînement avec une arme inhabituelle ». Tant qu'une arme `requiresMastery` n'est pas
   *  maîtrisée, son porteur est traité comme SANS la Compétence du Groupe (carac brute,
   *  LDB 09 l.44 ; Défauts contextuels du Groupe — cf. `weaponUnmastered`). */
  masteredWeapons?: string[];
  /** Tentatives ratées d'« Apprentissage particulier », par clé de Talent (`cleDuTalentAApprendre`) : chacune vaut +10 à la
   *  suivante ; le Talent appris les efface (maison). LDB 23 l.70 */
  echecsDApprentissage?: Record<string, number>;
  /** L'expert que le héros connaît : posé par l'op `expertTrouve`, lu par la Condition `expertConnu`, par ce qui l'exige
   *  (`ActivityDef.expert`) et par l'Effet `engagerAGages`. LDB 23 l.124 ; CRB 048 l.80, l.88 ; LDB 75 l.5-7 */
  expertConnu?: import('../data/schemas/grammaire/mecanique/valeursDOp').ExpertConnu;
  /** Les enfants qu'il a conçus, nés ou à naître (`noyau/enfants.ts`). LDB 43 l.50 */
  enfants?: import('./enfant').Enfant[];
  /** Ce que la justice retient de lui (`engine/justice.ts`), lu par la Condition `casier`. DSLF 085 ; MyEdO/game#7420 */
  casier?: import('./justice').Casier;
  /** Les lieux dont la ville lui interdit ses Revenus, jusqu'à ceux qu'il prend dans une autre (op `revenusInterdits`
   *  `auLieu`). Salzenmund 71 l.96 */
  revenusInterditsAux?: readonly import('../lib/idDeLieu').IdDeLieu[];
  /** Ses Contacts (`engine/contacts.ts`), lus par la Condition `contact`. DSLF 050 ; MyEdO/game#7420 */
  contacts?: readonly import('./contacts').Contact[];
  /** Effets magiques actifs et temporisés (buffs de Bénédiction/Sort). */
  activeEffects?: ActiveEffect[];
  /** Pénalités/blocages d'incantation temporisés (contrecoups des tables d'Imparfaites/Colère,
   *  LDB 46/40) : « Langue maladroite −10 », « pas de Test de Prière N Rounds », « DR de Prière
   *  plafonné à 0 une semaine »… `roundsLeft` décrémenté en fin de Round (combat + entretien hors
   *  combat) ; `untilTime` purgé par l'horloge (avancerLeTemps). Persisté. */
  castPenalties?: CastPenalty[];
  /** Réserve de Focalisation : Sort focalisé et DR cumulé, lus par `reserveDeFocalisation`. LDB 46 l.133 ; VDM 10 l.131.
   *  `roundsLeft` : franchissements de Round que vit la réserve aboutie, posé par `roundsDeReserveAboutie`,
   *  décrémenté par `tickDurations` ; présent = Focalisation achevée. LDB 46 l.133, l.139, l.147
   *  `tenue` : la réserve d'un Vent, focalisée hors combat depuis le dernier Round passé (`reserveSansBorne`). VDM 10 l.139-141 ; CRB 070 l.59
   *  `composant` : le composant du Sort focalisé, engagé par `appliquerLaFocalisation`. LDB 46 l.112-116 ; CRB 070 l.41-45
   *  `domaine` : le Domaine où le Sort est focalisé (`domaineDuLancement`). HEPG 35 l.29. `canal` : le Vent ouvert par lequel il l’est (`canauxOuverts`). EDOC 104 l.25 */
  focus?: { spell: string; dr: number; roundsLeft?: number; tenue?: true; composant?: true; domaine?: string; canal?: string };
  /** Le traitement que ce soigneur mène avec l'objet `objet` sur le patient `patientId` : `faits` Rounds, le dernier au Round
   *  `round`. LDB 67 l.13 ; CRB 091 l.9 */
  traitement?: { patientId: string; objet: string; faits: number; round: number };
  /** Accumulateur de DISSIPATION permanente (LDB 46 l.161-165) : Test étendu de Langue (Magick) en cours,
   *  DR cumulé vers la NI d'UN sort durable (identifié par sort + lanceur). Persiste entre Rounds de combat
   *  (une Action/Round) ; effacé à la dissipation (DR ≥ NI) ou à la fin du combat. Cf. `caster.focus`. */
  dispel?: { spellId: string; spellCasterId: string; total: number };
  /** Les ouvrages qu'il mène d'un interlude à l'autre, du premier au dernier engagé. LDB 23 l.100 ; CRB 048 l.127 */
  ouvrages?: OuvrageEnCours[];
  /** Mouvement (cases par tour, dérivé de la table de Mouvement). */
  movement: number;
  // Destin / Résilience (LDB 17 l.9)
  fate?: number;
  /** CRB 021 l.203 ; CRB 047 l.53 */
  destinee?: Destinee;
  /** La carrière prise à la place de celle tirée, dont `talentALaPlaceDe` borne le culte (`horsDuCulte`). AA 24 l.25 */
  culteBorne?: string;
  fortune?: number;
  resilience?: number;
  resolve?: number;
  /** Base de la Fortune maximale d'un héros 5e (CRB 116 l.35), lue par `fortuneMax`. */
  fortuneDeBase?: number;
  /** Usages par séance pris de ses capacités, par `refKey` (`src/engine/usagesDeSeance.ts`). LDB 10 l.1012-1016 ; CRB 021 l.514 */
  usagesDeSeance?: Record<string, number>;
  /** Sa Motivation (`motivations.json`), aux actes de laquelle le jeu lui rend sa Détermination. LDB 06 l.115-127 */
  motivation?: IdsParEspace['motivations.json'];
  /** Les mentions de ses dotations (`DotationDeMention`), posées par `doterLePorteur` ; absent si aucune. #4053 */
  mentions?: MentionDuPorteur[];
  /** L'Entreprise de départ choisie à sa création (`EntrepriseDeDepart`), jusqu'à ce que la carte la porte (`poserLEntrepriseDeDepart`). ADE3 06 l.20 */
  entrepriseDeDepart?: EntrepriseDeDepart;
  /** Le personnage prêt de la campagne (`HerosPret`) que ce héros est, par id : mort, il ne s'offre plus (`Jeu.personnagesTenus`). MyEdO/game#7026 */
  personnage?: string;
  /** Signe astral (« Naissance sous les Étoiles », ADE II) — `id` STABLE du signe (≠ libellé — multilangue-safe) ; résolu à l'affichage par `findStarById`. */
  star?: string;
  /** Détails supplémentaires (âge, taille, yeux, cheveux, ambitions — LDB 05 étape 6). */
  details?: HeroDetails;
  // Traumatisme (LDB 18) — modèle de mort
  /** Nombre de Blessures critiques cumulées (mort si > Bonus d'Endurance + Inconscient + 0 PB). */
  criticalWounds?: number;
  /** A subi ≥1 Blessure critique DANS le combat courant (transitoire) — déclenche en fin de combat le Test
   *  contre l'Infection Mineure (LDB 20 l.86). Remis à zéro au prochain combat. */
  tookCriticalThisFight?: boolean;
  /** Références aux entrées de Blessure critique subies : registre des Traumatismes pour un personnage
   *  (LDB 18 l.71) et des avaries actives pour une coque maritime (MDG 70 l.13, l.41). */
  critEntriesSuffered?: string[];
  /** Occurrences encore ouvertes, y compris pendant une épreuve différée. CRB 038 l.76 */
  critiquesEnCours?: { id: string; enResolution?: true }[];
  /** Les amputations dues à la fin de la rencontre : leur Test, enjeu posé, de la Blessure critique `critiqueId` ou de l'occurrence
   *  `regenerable`, que `prendreAmputationsDifferees` consomme. LDB 18 l.171 ; CRB 038 l.188 */
  amputationsDues?: { label: string; location: HitLocation; flow: import('./flowCore').Flow; critiqueId?: string; regenerable?: string }[];
  /** La blessure a été PANSÉE DANS le combat courant — soin de Blessures réussi sous Bandages
   *  (`resolveWoundsHeal`), ou op `preventInfection` (cataplasme de guérison, Cautériser) : LDB 09 l.260,
   *  LDB 72 l.20. Empêche la contraction d'Infection Mineure en fin de combat. Transitoire (par rencontre). */
  woundDressed?: boolean;
  /** Traumatismes subis (LDB 18) — persistants ; effets en-combat lus par effectiveChar/effectiveMovement. */
  traumas?: Trauma[];
  /** Mains « ensanglantées » par un Critique Main ensanglantée (AA 46 l.49, op `handGate`) : chaque main
   *  gatée impose un Test de Dextérité (+20) AVANT toute Action employant l'arme qu'elle tient
   *  (`attackHandGate`) ; sur un Échec, l'objet glisse (op `disarm`). */
  handGates?: GateDeMain[];
  /** Points de Corruption (LDB 19) — dérive de l'âme vers le Chaos. Gagnés par expositions/
   *  Sombres Pactes/contrecoups magiques ; au-delà de BFM+BE : Test `corrompu` (LDB 19 l.70). Persisté. */
  corruption?: number;
  /** Minute d'horloge (`gameTime`) de son dernier gain de Corruption. LDB 43 l.91 */
  derniereCorruption?: number;
  /** Les Sorts et Prières à usage unique (`once`) déjà lancés sur lui : par id, les Domaines sous lesquels il les a subis.
   *  LDB 42 l.86 ; EDOC 103 l.109 */
  sortsSubis?: Record<string, string[]>;
  /** Mutations subies (LDB 19, Tableaux p.184-185) — DONNÉE persistée ; les effets (caracs
   *  permanentes, Mouvement, PA naturels, mods de Tests, Traits) sont lus à la volée. */
  mutations?: import('./corruption').Mutation[];
  /** Damné : il sort de la rencontre (`sortirDeLaRencontre`), puis du groupe (`emporterLesSortants`). LDB 19 l.87-89 */
  damned?: boolean;
  /** À la retraite, son Ambition accomplie, ou parti de lui-même (op `quitterLeGroupe`) : il quitte le groupe hors rencontre
   *  (`laisserPartirLesSortants`), devenu PNJ. LDB 06 l.482-484, l.524 ; VDM 19 l.102 */
  retraite?: true;
  /** Trauma psychologique « Cauchemars », éprouvé chaque nuit (LDB 21 l.95). Posé par l'Effet d'éditeur `inflictNightmares` (assigné par l'auteur, jamais inventé). */
  nightmares?: boolean;
  /** Les pertes de Caractéristique qui se regagnent (`charDamage.regain`), `reste` à regagner. LRCC 23 l.301 */
  caracteristiquesPerdues?: { characteristic: CharKey; reste: number; regain: import('../data/schemas/grammaire/valeurs/des').RegainDeCaracteristique }[];
  /** La minute où finit le soin qu'il donne ou reçoit, ou sa prière (`ScheduledEffect.interruptible`), levée par toute Blessure perdue. LDB 43 l.20, l.97 */
  soinJusqua?: number;
  /** CRB 038 l.31. Perte réelle encore sans soin depuis la dernière clôture de journée. */
  plaieOuverte?: boolean;
  /** CRB 039 l.173-175. Infections de plaies, indépendantes des maladies. */
  infectionsDePlaie?: number;
  /** CRB 038 l.13. Blessures encore dues à chaque clôture dont le Test de récupération attend sa résolution. */
  recuperationsEnAttente?: { jour: number; manque: number }[];
  /** Les jours (`dayIndex`) que l'Étape de voyage où il a pris soin de lui compte pour lui en repos : `du` son ouverture,
   *  `au` son dernier jour, absent tant qu'elle dure (`journeesDeRepos`). EDOC 053 l.50 ; DSLF 119 l.39-41 */
  etapeDeRepos?: { du: number; au?: number };
  /** Ce qu'un remède ou un camp change à la guérison de la journée `jour` (op `guerisonDuJour`) : la Difficulté du Test de récupération,
   *  et une journée de repos de plus (`journeesDeRepos`). MSRC 10 l.177, l.201 */
  guerisonDuJour?: { jour: number; difficulty?: Difficulty; repos?: true };
  /** Blessures relevées à chaque défaillance d'Exposition, par genre ; se lit borné (`blessuresDExposition`). MSRC 10 l.115 */
  blessuresDExposition?: Partial<Record<import('./exposure').ExposureKind, number>>;
  /** Maladies et infections en cours (LDB 20) — incubation/durée décomptées au repos ; symptômes =
   *  donnée (`symptoms.json`) lus par `diseasePassiveOps` (fièvre…) / `rest.ts` (Malaise→Exténué, Blessé). */
  diseases?: import('./disease').Disease[];
  /** Régime de bord : vivres frais et soupe de chou mangés. MDG 75 l.29-31 */
  regimeDeBord?: RegimeDeBord;
  /** CRB 037 l.55. L'échéance d'une attente exposée ne court qu'entre deux attentes contiguës. */
  attenteExposee?: { volet: import('./exposure').ExposureKind; intervalle: number; jusqua: number; prochainTest: number };
  /** La minute d'où se compte chaque source du corps à effets `onHorloge` de période en minutes, par clé de source, posée au
   *  premier pas d'horloge qui la voit (`releverLesCadences`, `noyau/clockHooks.ts`) ; un effet actif porte la sienne
   *  (`ActiveEffect.cadenceDepuis`). */
  cadences?: Record<string, number>;
  /** La minute où chaque acte reconnu a payé pour la dernière fois, par clé (`ActeReconnu`), tant que sa période court
   *  (`payerLActe`, `noyau/triggeredEffects.ts`) ; et celle où un Test raté lui a fermé un geste (`fermerLesGestes`).
   *  LDB 17 l.83 ; LDB 40 l.25-31 ; LDB 41 l.76 */
  actesReconnus?: Record<string, number>;
  /** Les appels hostiles que le porteur a subis hors de toute scène ou sans place pour la créature, joués dès que le groupe
   *  se tient avec lui dans une scène où elle tient (`jouerLesAppelsEnAttente`, `noyau/summonFlow.ts`) ; `sansPlace`,
   *  l'id de la dernière scène où elle ne tenait pas. LDB 40 l.73, l.84 */
  appelsEnAttente?: { op: Omit<Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'summon' }>, 'op'>; opts: PorteeDInvocation; sansPlace?: string }[];
  /** Les commandements que le porteur, averti, a choisi d'enfreindre, par clé et par victime
   *  (`cleDuConsentement`), jusqu'à l'acte accompli ou abandonné, et ce que le Test d'une garde lui ouvre ou lui ferme
   *  (`cleDeConscience`, `cleDuGesteFerme`). LDB 40 l.25-31 ; LDB 41 l.76 */
  infractionsConsenties?: string[];
  /** Faim (LDB 18 l.335-341) : jours sans manger, Tests tentés (−10 cumulatif), échecs (malus de
   *  caracs lus par `hungerCharPenalties`). Absent = nourri. Entretien quotidien : `dailyFoodUpkeep`. */
  hunger?: import('./provisions').HungerState;
  /** Soif (LDB 18 l.338) : jours sans eau, Tests tentés (−10 cumulatif), échecs (malus de caracs lus
   *  par `thirstCharPenalties`). Absent = désaltéré. Entretien quotidien : `dailyWaterUpkeep`. */
  thirst?: import('./provisions').ThirstState;
  /** Compte de la semaine du train de vie (règle `conserver-les-apparences`). Absent = aucun compte ouvert. LDB 08 l.93-101 */
  trainDeVie?: import('./trainDeVie').TrainDeVie;
  /** Le dernier jour dont sa compagnie a payé le gîte et le couvert. LDB 57 l.36 */
  gitePaye?: number;
  /** Maladies dont le porteur est guéri ou accoutumé, et qui déclarent ce qui suit (`apresGuerison`) : immunité, ou Test une fois par jour
   *  avec Avantage. LDB 20 l.123 ; CRB 039 l.27-29 */
  maladiesSurvecues?: string[];
  /** Maladies dont le porteur est protégé un jour donné (`jour` = `dayIndex`) : toute exposition de ce jour est sans
   *  objet. CRB 039 l.29, l.201 ; LDB 09 l.265 */
  protectionsDeMaladie?: { maladie: string; jour: number }[];
  /** Symptômes dont la fin, à la guérison de leur maladie ou au retrait de l'effet qui les octroie, doit son Test (`aLaFin`) à
   *  l'entretien suivant, au nom de `source`. LDB 20 l.157 ; CRB 039 l.197 */
  finsDeSymptome?: { source: EffectSource; symptome: string }[];
  /** Pénalité RÉSIDUELLE (magnitude ≥ 0) aux Tests de Résistance-aux-maladies APRÈS la fin d'une maladie
   *  à `infectionPassive` (Vers du Reik : « Cette pénalité est réduite de 1 point par jour après la mort
   *  du ver », MSRC 55 l.72) — décroît de 1 par jour (`dailyDiseaseUpkeep`) jusqu'à 0. Lue par `activeDiseaseTestMod`. */
  residualDiseaseTestMod?: number;
  /** Les expositions à une maladie reçues pendant le combat, posées par la seule op `exposeDisease` et jouées à sa fin.
   *  LDB 85 l.187, l.225 ; LDB 20 l.25, l.51 ; EDO 82 l.59-61 */
  diseaseExposure?: DiseaseExposure[];
  /** Le plus fort Degré d'Exposition des décors près desquels ce combattant a commencé un tour de la rencontre,
   *  Test à la fin de celle-ci. LDB 19 l.40 ; MyEdO/game#5215 */
  corruptionExposure?: ExposureLevel;
  /** La Difficulté du Test de `corruptionExposure`, que des décors contenus seuls lui valent (`ActiveEffect.corruptionContenue`). VDM 27 l.254 */
  corruptionContenue?: Difficulty;
  // Maladresse (LDB 14 — Tableau des Oups !) : effets reportés au prochain Round.
  /** La bande des Oups ! dont son Action subit les effets au Round `round` (`OupsEntry.ops`), posés à l'ouverture de son Tour
   *  (`poserLeMalusDeLAction`). LDB 14 l.26 ; CRB 036 l.88 */
  malusDeLAction?: { round: number; bande: string };
  /** L'entité qui lui retire sa prochaine Action, consommée à l'ouverture de son tour (Oups! 71-80, op `loseTurn`, Tir rapide,
   *  Soutien), et si cette Action est prise par un autre geste ou perdue. VDM 10 l.139 */
  loseNextAction?: NonNullable<Combatant['loseNextMovement']> & { cause: 'prise' | 'perdue' };
  /** L'entité qui lui fait perdre son prochain Mouvement, consommée à l'ouverture de son tour (Oups! 61-70, op `loseTurn`, Tir rapide, poussée d'engin).
   *  `ceRound` (op `loseTurn`, `ceRound`) : la perte de ce Round, `seule` ou en plus de celle du prochain tour (`aussi`),
   *  que le crochet `end-of-round` efface ; `tours` : les tours à perdre, au-delà d'un. */
  loseNextMovement?: EffectSource & { ceRound?: 'seule' | 'aussi'; tours?: number };
  /** Agira en dernier au prochain Round (Oups! 21-40). */
  actLastNextRound?: boolean;
  /** Rounds consécutifs passés à 0 PB sans soin (→ Inconscient après BE rounds). */
  roundsAtZero?: number;
  /** Délai d'agonie fixé à l'entrée dans l'Inconscient. CRB 038 l.92 */
  roundsAvantMortParCritiques?: number;
  /** Sa mort attend le choix de son Destin (`fateSaveOrDie`), et la défaite du groupe avec elle quand `defaite` est
   *  posé (`checkPartyWiped`) ; `survie` : ce que le Destin laisse à la place (`survivreParLeDestin`). LDB 17 l.29 ;
   *  CRB 042 l.55 ; LRCC 23 l.301 */
  mortEnSuspens?: { cause: CauseDuDeces; auteur: string | null; defaite?: true; survie?: Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'kill' }>['survie'] };
  /** Suffocation (LDB 18 l.344) : Rounds restants avant la MORT une fois Inconscient à 0 PB
   *  en suffoquant (posé à BE, décrémenté par Round de suffocation continue ; 0 → mort). */
  suffocationCountdown?: number;
  /** Rétention de souffle (LDB 18 l.344) : « si vous êtes suffisamment préparé, vous pouvez retenir
   *  votre souffle pendant un nombre de secondes égal à votre Bonus d'Endurance x 10 sans avoir à
   *  effectuer un Test ». SECONDES de souffle restantes, posées par `prepareBreathHold` quand la
   *  privation d'air est ANTICIPÉE (plongée volontaire) : tant que > 0, la suffocation ne fait perdre
   *  aucune Blessure. Absent/0 = privé d'air BRUTALEMENT → suffocation immédiate (l.342). */
  breathHoldSeconds?: number;
  /** Contre-mesure MAISON à la suffocation « hors terrain » (Créature marine, MDG 82 l.19 : « elles
   *  doivent être régulièrement aspergées d'eau, sinon elles se mettent à suffoquer » — le RAW nomme le
   *  geste sans en chiffrer la mécanique). Posé par l'Action de combat « Asperger d'eau » (#497,
   *  `aspergerDEau`) sur une cible adjacente, immunise le Round courant, puis consommé par
   *  `suffocationTick` (`engine/suffocation.ts`) : à reposer chaque Round pour rester immunisé. */
  wateredThisRound?: boolean;
  /** Objets (clé de Dose, `cleDeDose`) à Dose de période `rencontre` déjà pris (`prendreLaDose`), vidé à l'entrée en combat
   *  comme `soinRencontreUtilise`. LDB 72 l.24, l.30 */
  dosesDeRencontre?: string[];
  /** Ce dont le premier de la rencontre a déjà été évité (`eviterLePremier`), vidé à l'entrée en combat comme
   *  `dosesDeRencontre`. CRB 021 l.624 */
  premiersDeRencontre?: string[];
  /** Ce dont le premier du jour a déjà été évité (`eviterLePremier`), vidé au changement de jour. ADE II 21 l.483, l.501 */
  premiersDuJour?: string[];
  /** Ce que le porteur a évité depuis l'aube (op `premierEvite`). RM 48 l.153 */
  premiersDeLAube?: string[];
  /** Par objet (clé de Dose, `cleDeDose`) à Dose datée, la marque de la période où sa dernière dose fut prise : jour de jeu,
   *  ou compte des Blessures Critiques subies (`prendreLaDose`). LDB 72 l.22, l.28 */
  marquesDeDose?: Record<string, number>;
  /** Par objet (clé de Dose, `cleDeDose`) dont les effets deviennent permanents (`TrappingData.permanentAuNiemeUsage`), le
   *  nombre de ses usages. TOS 21 l.23 */
  usagesComptes?: Record<string, number>;
  /** Par objet (id du catalogue) à Dose `comptee`, le nombre de doses prises dans la journée (`prendreLaDose`), vidé à
   *  l'entretien du jour. MSRC 10 l.55, l.77, l.141 */
  dosesDuJour?: Record<string, number>;
  /** Par Prière (id de sort) réussie cette rencontre, les ids des cibles qu'elle a visées (`consignerLaPriere`), vidé à
   *  l'entrée en combat comme `soinRencontreUtilise`. LDB 41 l.17 ; #5056 */
  prieresDeRencontre?: Record<string, string[]>;
  /** CRB 038 l.17. Absent hors rencontre. La première perte réelle ouvre un incident. */
  perteDePBDansLaRencontre?: boolean;
  /** Jet de soin de PB employé pour la rencontre (LDB 09 l.260) ou l'incident (CRB 038 l.17).
   *  Ne limite pas le soin dédié de l’Hémorragie. */
  soinRencontreUtilise?: boolean;
  /** Hors de combat définitif. */
  dead?: boolean;
  /** CRB 021 l.203 */
  deces?: Deces;
  /** Le déclencheur `onZeroWounds` a déjà été émis pour ce combattant, réarmé quand ses Blessures remontent : garde
   *  d'unicité, comme `slainNotified`. #5578 */
  zeroNotifie?: boolean;
  /** Il vient de regagner des Blessures, qu'un effet porté attend (`onBlessuresRegagnees`) : lu et levé par le balayage. ADE II 13 l.107 */
  blessuresRegagnees?: true;
  /** Le déclencheur `onSlain` a déjà été émis pour ce combattant (mise hors de combat) — garde-fou
   *  d'unicité : `onSlain` peut être atteint par plusieurs chemins de mort, on ne le tire qu'UNE fois. */
  slainNotified?: boolean;
  /** Le déclencheur `onDeath` a déjà été émis pour ce combattant (passage à `dead`) : garde d'unicité, comme
   *  `slainNotified`. #5347 */
  mortNotifiee?: boolean;
  /** L'auteur de la dernière mise hors de combat (`isOutOfAction`) ou chute à 0 Blessure, écrit par la primitive de bascule
   *  (`basculerHorsDeCombat`) ; `null` quand le chemin n'en a pas. #5347 */
  misHorsDeCombatPar?: string | null;
  /** Ceux qui lui ont ôté au moins une Blessure dans la rencontre (`basculerHorsDeCombat`). ADE3 81 l.11 */
  blessePar?: string[];
  /** La cause de sa dernière chute à 0 Blessure, quand le chemin la dit : celle qu'`onZeroWounds` porte (`zeroNotifie`).
   *  EDOC 104 l.52 */
  reduitAZero?: { source?: EffectSource };
  /** Le dernier coup d'arme encaissé (`marquerLeCoup`, `noyau/combat/critique.ts`) : son auteur et son type d'attaque, jusqu'au
   *  balayage des mises hors de combat, qui le lit pour `onKill`. TOS 29 l.9 ; #7492 */
  dernierCoup?: { par: string; attaque: Weapon['type'] };
  /** Les ids des adversaires que ce combattant a mis hors de combat dans la rencontre (`onKill`). #5347 */
  misHorsDeCombat?: string[];
  /** Les ids des cadavres récents que ce combattant a rencontrés dans la rencontre (`onCorpseFound`). LDB 85 l.17 ; #5576 */
  cadavresRencontres?: string[];
  /** Les Domaines dont aucun Sort ne vise plus son corps (op `consacrerLeCorps`). LDB 42 l.110 ; CRB 067 l.93 */
  corpsConsacre?: string[];
  /** Son corps est perdu (op `consacrerLeCorps` sans Domaine) : aucun Sort ne le vise ni ne le relève, rien ne le reconstitue, jusqu'à la minute de
   *  jeu `jusqua`, à jamais sans elle. HEPG 42 l.151, l.213 */
  corpsPerdu?: { jusqua?: number };
  /** Son âme est partie (op `consacrerLeCorps` d'`ame`) : rien ne le reconstitue. HEPG 42 l.201 */
  ameBannie?: true;
  /** PNJ important, hors de la Mort Subite des figurants (`usesSuddenDeath`) ; `false` : un héros né de la création, figurant, que cette
   *  règle atteint. LDB 18 l.46 ; MyEdO/game#5979 */
  important?: boolean;
  /** La Mort subite le tue au lieu de le laisser Inconscient (`appliquerMortSubite`). LDB 18 l.46 ; AA 45 l.43 ; CRB 038 l.96 */
  meurtSubitement?: true;
  /** PNJ important, némésis du groupe (`gainDeLaVictoire`). LDB 14 l.205 */
  nemesis?: true;
  /** Sorti vivant de la rencontre (`sortirDeLaRencontre`). */
  outOfRencontre?: boolean;
  /** La raison de la sortie de rencontre (`outOfRencontre`). */
  exitReason?: RaisonDuRetrait;
  /** Combattant INVOQUÉ par un Sort (champ `SpellSpec.summon` — Nécromancie, Hurlement du loup,
   *  Manifestation de démon…) : `byId` = le lanceur ; `expiresAtRound` = la créature se dissipe au
   *  franchissement de Round une fois ce numéro dépassé ; `expiresAtTime` = sa fin à l'horloge ; `despawnIfSummonerDown` = elle s'effondre
   *  si le lanceur est hors de combat (minions de Nécromancie liés au sorcier) ; `cercle` = la place qu'elle ne quitte que
   *  pour repartir, `sursis` Rounds après (RM 48 l.435) ; `aAccueillir` = son arrivée reste à jouer
   *  (`onInvocation`) ; `dureeDouble` = le lieu où sa fin à l'horloge recule de moitié du temps passé (VDM 12 l.297) ; `poste` = l'établissement
   *  et le poste d'où il vient, qu'il quitte s'il meurt ; `empoigne` = la cible de sa prise, dont la fin le dissipe (VDM 69 l.271) ;
   *  `lancement` = le lancer qui l'a appelé, dont les seuls effets le visent (`on: 'invocation'` ; LSS 55 l.47-49). Géré par noyau/summonFlow. */
  summon?: { byId: string; expiresAtRound?: number; expiresAtTime?: number; aAccueillir?: true; dureeDouble?: import('./flowCore').Condition; laisse?: { metres: number; centre?: { x: number; y: number }; sursis?: number; retour?: true }; ciblesDistinctes?: true; despawnIfSummonerDown?: boolean; label?: string; spellId?: string; lancement?: string; poste?: { bien: RefDeLieu; id: string }; empoigne?: string };
  // L'ÉTAT DE CHARGE (munition choisie/capturée, `loaded`, progression, chargeur) vit sur l'INSTANCE
  // D'ARME (`Weapon`) : chaque arme à distance possédée gère son propre rechargement et sa propre
  // munition (`docs/plans/2026-08-16-hud-combat.md`, §1). Aucun de ces champs ne vit sur le COMBATTANT.
  /** Salve (Aux Armes p.126) : nombre de tirs DÉJÀ effectués ce tour (réinit. au changement de tour) ;
   *  chaque tir suivant d'une arme à Salve subit −10 cumulatif (lu par `attackModifiers`). */
  shotsThisTurn?: number;
  /** Le mode de touche armé : la prochaine Melee Attack qui le porte le consomme, réussie ou non ; touchée, elle renonce
   *  à ses Dégâts pour l'effet du mode (`modificateursDeTouche`). LDB 62 l.270-272 ; CRB 021 l.63 ; CRB 021 l.592 */
  modeDeTouche?: ModeDeTouche;
  /** Les passifs qu'un AUTRE porteur projette sur ce combattant (`passifsProjetesSuivis`, `noyau/transitionDuJeu.ts`) : ceux
   *  des AURAS à portée desquelles il se trouve (`aurasDuCombat` ; LDB 85 l.262 ; LRCC 23 l.411 ; ADE3 71 l.15 ; DPG 34 l.265), et ceux que les paliers des jauges
   *  du navire donnent au rôle qu'il tient à bord (`passifsDesRolesABord` ; MDG 74 l.56-71), et ceux de la coque qui le porte (`passifsDesCoques` ; DPG 29 l.66). Lu par `combatTestPenaltyParts` (pool des auras,
   *  LDB 85 l.262), par `drPassifs` (`testMod` en DR) et par `skillDRBonus`/`charDRBonusOf`, ses Talents octroyés par
   *  `effectiveTalents`, par `passiveMods` pour ceux qui ont un `kind` (Qualité, Talent), et ses Traits prêtés posés par `synchroniserLesTraitsConferes`. Ses propres `tantQue` tenus y
   *  figurent tels quels (`passifsSousCondition`). Dérivés, jamais persistés (`snapshotSave`). Chaque op voyage
   *  emballée en `PassiveMod` : son `src` porte le trait, l'effet ou la jauge émetteurs, ce qui NOMME la chip du jet. */
  passifsProjetes?: import('./ops/passifs').PassiveMod[];
  /** Les jauges (`jauges.json`) qu'une op `jauge` a posées sur lui, personnage ou véhicule, par id (`jouerLOpDeJauge`) : leurs paliers
   *  donnent ses passifs (`passifsDesJaugesDuPersonnage`). */
  jauges?: import('./jauges').JaugesPortees;
  // Avancement par Points d'Expérience (héros uniquement, LDB Carrières)
  /** PX disponibles à dépenser. */
  xp?: number;
  /** PX gagnés en jeu depuis qu'il est joué, dépensés ou non (`crediterLesPx`) : la moitié en revient au prochain héros de
   *  son joueur quand il prend sa retraite, ou à sa mort si une sorte d'Ambition le dit. LDB 06 l.482 ; DPG 22 l.73 */
  xpGagnes?: number;
  /** Les rencontres du tour de campagne auxquelles il a survécu debout au départ, sous `ReglageDuTour.lieutenants`
   *  (`compterLaBataille`). MyEdO/game#7875 */
  batailles?: number;
  /** Suit-il son plan d'office, sous `ReglageDuTour.planDOffice` ; absent, selon son rang (`suitDOffice`). MyEdO/game#7875 */
  suitSonPlan?: boolean;
  /** POINTS d'Augmentation de Caractéristique déjà ajoutés à la valeur, par caractéristique (≠ valeur courante), d'un
   *  héros comme d'un PNJ (Augmentations d'auteur, de gabarit, de parcours) ; le nombre d'Augmentations achetées s'en
   *  dérive par le pas du modèle (`modeleDe`), qui chiffre la prochaine. LDB 07 l.45 ; CRB 045 l.15 ; EDO 79 l.15 */
  charAdvances?: Partial<Record<CharKey, number>>;
  /** Modèle de progression (`MODELES_DE_PROGRESSION`, `engine/modeleDeProgression.ts`) ; absent = `'4e'`. */
  progression?: '5e';
  /** Cases de carrière cochées, par carrière puis niveau ; jamais remises à zéro. CRB 018 l.19-27 */
  casesDeCarriere?: Record<string, Record<number, CasesDuNiveau>>;
  /** Niveau de Carrière courant (défaut 1) — détermine le schéma in-carrière pour le coût. */
  careerLevel?: number;
  /** Désignations des emplacements « (Au choix) » des carrières (LDB 09 l.40 : la Spécialisation
   *  se choisit à l'allocation). Par carrière : slotKey → libellé concret (« Sens aiguisé (Ouïe) »).
   *  Deux slots d'une même carrière ne désignent jamais le même libellé ; les désignations sont
   *  PAR carrière (un changement de carrière rouvre les choix). Cf. engine/careerSlots.ts. */
  careerSlotChoices?: Record<string, Record<string, string>>;
  /** Les choix de dotation de sa création (`ChoixDeCreation.trappingChoices`), que lit le semis de ses Possessions. #2089 */
  choixDeDotation?: ChoixDeDotation;
  // Combat tactique (grille)
  /** Case occupée. `z` = étage (cf. `SceneEntity.z` / `path.ts:Pt`) ; ABSENT = sol (z=0). `h` = hauteur
   *  RÉELLE de la surface sous le combattant, en MÈTRES (relief, `scene.heightAt`) — STAMPÉE au spawn et
   *  RAFRAÎCHIE à chaque déplacement (`placeCombatant`), pour que la distance de combat (composante
   *  verticale métrique) et le −10 « en contrebas » restent justes après tout mouvement. Absent = 0 m. `cote` = côté des
   *  cases qu'il occupe là où il se serre, stampé de même (`serreEn`). Absent = son empreinte entière. */
  pos?: { x: number; y: number; z?: number; h?: number; cote?: number };
  /** Hauteur de vol du corps au-dessus du sol, en PIEDS ; absente ou 0 = au sol. Portée par un véhicule et par chacun de
   *  ses occupants (`poserLAltitude`), et par qui vole de ses ailes entre deux tours, son couple avec lui (`poserLeVol`) ; jamais versée
   *  dans `pos.h`. LDB 85 l.433-437 ; CRB 115 l.108 */
  altitude?: number;
  /** D'un véhicule : les usages pris de son matériel de bord, par objet (`materielDeBord`). EER 014 l.79 */
  materielUse?: Readonly<Record<string, number>>;
  /** VÉHICULE : l'ouvrage entamé de chacun de ses Critiques, par sa clé au registre (`critEntriesSuffered`), que le navire de campagne
   *  garde (`CampaignVessel.reparationsEnCours`). MDG 70 l.41 */
  reparationsEnCours?: Readonly<Record<string, OuvrageDeCoque>>;
  initiative?: number;
  /** A gagné de l'Avantage durant le Round courant, lu par la règle `finDeRound` de l'élan (`engine/elan`). LDB 14 l.217 */
  gainedAdvThisRound?: boolean;
  /** Il ne gagne pas d'Avantage : de ce `test`, payé d'un Effort supplémentaire, ou jusqu'à la fin de son `tour`, d'une
   *  Action supplémentaire achetée. AA 84 l.35, l.37 */
  sansGainDElan?: 'test' | 'tour';
  /** La plus forte perte de Blessures qu'une Condition lui a faite à cette fin de Round (`OpsCtx.pertesDeFinDeRound`),
   *  effacée quand la suivante commence. CRB 042 l.13 */
  perteDeFinDeRound?: number;
  /** Réaction de Porte-Bouclier (variante AA 86 l.79) déjà employée ce Round : « une fois par Round ».
   *  Posé par `applyShieldReaction`, purgé au franchissement de Round. */
  usedShieldReactionRound?: boolean;
  /** La part d'un Sort uni qu'il a lancée ce Round, et la minute d'horloge où il l'a lancée. VDM 98 l.37 */
  partDeSort?: { sort: string; domaine: string; minute: number };
  /** Le Round où le combattant a pris le DR d'un Chef de guerre en vue (`drDuChefDeGuerreEnVue`) : une fois par Round.
   *  LDB 10 l.1081 */
  chefDeGuerreRound?: number;
  /** Ripostes jouées ce Round, plafonnées par `ContreSurDefense.plafond` (LDB 10 l.1033). Purgé au
   *  franchissement de Round. */
  ripostesThisRound?: number;
  /** Ce qu'il reste, dans la rencontre, de l'influence de chaque action qui détourne d'attaquer le combattant : essayée ce
   *  Round, essayée au Round passé, ou sans plus d'incidence (`engine/influence`). LDB 09 l.108, l.219 */
  influencesDeRencontre?: Partial<Record<import('../data/schemas/grammaire/ref').Id<'action'>, 'ceRound' | 'roundPasse' | 'sansIncidence'>>;
  /** Les actions qu'il a cessé de craindre dans la rencontre, par leur auteur `de` ; `ceRound` : ce Round-ci
   *  (`engine/influence`). LDB 09 l.287 */
  neCraintPlus?: { de: string; action: import('../data/schemas/grammaire/ref').Id<'action'>; ceRound?: true }[];
  /** La Compétence choisie « Sur la défensive » (`ligneDeLaPosture`). LDB 13 l.108-110 ; CRB 034 l.43-45 */
  defensiveStance?: RefDesignee;
  /** Maniement de deux armes (LDB 10 l.763-769) : pénalité à TOUTES ses défenses jusqu'au début de son
   *  prochain Tour, lue sur la capacité du talent (`CombatFeature.dualStrikeDefense`). */
  dualStrikeDefensePenalty?: number;
  /** L'`uid` du bouclier dont il a frappé : celui-là ne sert plus de bouclier (`bouclierQuiAFrappe`) jusqu'au début de
   *  son prochain Tour. CRB 087 l.40 */
  bouclierAFrappe?: string;
  /** Action Viser engagée : la rangée `viser` s'applique au prochain tir, contre la seule `cible` quand la règle la
   *  retient (`viseLaCible`), tant que rien ne la gâche (`gacherLaVisee`). LDB 14 l.61 ; CRB 036 l.175 */
  aiming?: boolean | { cible: string };
  /** Rounds déjà consacrés de suite à l'État `etat` d'un véhicule (`EtatData.recover.rounds`). MDG 70 l.25 */
  tache?: { etat: string; rounds: number };
  /** Le pointage raté de l'arme `arme` (`uid`) : ce qu'il retire à son prochain tir. DPG 27 l.133 */
  pointage?: { arme: string; mod: number };
  /** Le ciel que subit ce combattant (`meteoDuLieu`), posé à l'ouverture du combat (`estamperLeCiel`) : la source des lignes de météo
   *  de ses Tests (`lignesDuCiel`). EDOC 052 l.35 ; MDG 63 l.26 */
  ciel?: import('./ciel').Ciel;
  /** Adversaires avec qui ce combattant est Engagé en mêlée (LDB 13 l.169-171).
   *  Relationnel et symétrique ; purgé par paire en fin de Round si aucune attaque échangée. */
  engagedWith?: string[];
  /** Ceux avec qui ce combattant était encore Engagé à la fin du Round passé (`decayEngagement`). AA 85 l.28 */
  engagesDuRoundPasse?: string[];
  /** Le bouclier qu'il plante ou qu'il a planté en couvert (`engine/abriPlante.ts`). AA 52 l.13-15 */
  abri?: import('./abriPlante').AbriPlante;
  /** IDs avec qui une attaque de mêlée a été échangée CE Round (upkeep de fin de Round,
   *  parallèle à gainedAdvThisRound) → sert à purger l'Engagement périmé (LDB 13 l.171). */
  meleeThisRound?: string[];
  /** IDs que ce combattant a ATTAQUÉS ce Round, quel que soit le mode (mêlée, tir, manœuvre de créature,
   *  Projectile magique) — trace ORIENTÉE attaquant→cible, posée par `markAttacked` aux sites de
   *  résolution, purgée avec `meleeThisRound` (`decayEngagement`). Lue par `agressifEnvers` : hors mêlée
   *  aucun texte ne rend la victime agressive en retour, d'où l'absence de réciprocité. */
  attackedThisRound?: string[];
  /** Il renforce son élan par une Compétence (`combatAdvantage`) : `suivie` au gain, `interrompue` par l'attaque qu'il reçoit ensuite
   *  (`markAttacked`), jusqu'à la fin de son tour suivant. LDB 09 l.306 */
  observation?: 'suivie' | 'interrompue';
  /** « Au contact » (LDB 62 l.174, Option « Longueur d'arme ») : adversaires dans la longueur d'arme
   *  desquels ce combattant est entré. Relationnel et symétrique (comme `engagedWith`) ; SOUS-ENSEMBLE
   *  de l'Engagement (purgé par paire dès que l'Engagement A↔B tombe). Toute arme plus longue que Courte
   *  vaut alors une Arme improvisée (cf. `effectiveWeapon` / `WeaponContext.auContact`). */
  contactWith?: string[];
  /** « Empoignés » (LDB 14 l.157, Option « Empoignade ») : adversaires avec qui ce combattant est en
   *  Empoignade. Relationnel et symétrique (comme `engagedWith`/`contactWith`), posé par paire ; l'État
   *  *Empêtré* de l'Empoigné est une DONNÉE distincte (`poserLEtat`). Purgé sur sortie de combat par
   *  `clearEngagementOf` (qui lève engagement + contact + Empoignade d'un coup). */
  grapplingWith?: string[];
  /** L'attaque naturelle (`attackKind`) par laquelle ce combattant TIENT chaque adversaire Empoigné, par id de l'adversaire (posée
   *  par `setGrapple`, levée avec la prise) : un tentacule en Empoignade se résout par sa gratuite. LDB 85 l.405 */
  prisesParMembre?: Partial<Record<string, string>>;
  /** Les adversaires dont l'Empoignade s'est nouée (`empoigner`) depuis l'ouverture de son dernier Tour : il n'a pas commencé
   *  ce Tour Empoigné avec eux. LDB 14 l.159 */
  prisesDepuisSonTour?: string[];
  /** Apparence visuelle RÉSOLUE (cosmétique, ignorée par le moteur ; lue directement par le rendu pour
   *  un PJ rendu depuis son propre inventaire). Référence de TYPE seulement → élidée à la compilation. */
  appearance?: import('./authoringAppearance').Appearance;
  /** Override d'apparence d'AUTHORING BRUT (cosmétique) porté depuis la scène au spawn (#187), lu par
   *  `porteeDuCombattant` et `deciderApparencesDesArmes` (`noyau/monde/spawn.ts`). */
  appearanceOverride?: import('./authoringAppearance').EntityAppearance;
}

/** Niveau de difficulté d'un Test. LDB 12 l.143-151 ; EDO 81 l.55-64 ; CRB 024 l.67-75 */
export type Difficulty =
  | 'tresFacile'
  | 'facile'
  | 'accessible'
  | 'intermediaire'
  | 'complexe'
  | 'difficile'
  | 'tresDifficile'
  | 'presqueImpossible'
  | 'impossible';

/** Les QUATRE Difficultés que la colonne « Pénalité de Couvert » d'une Structure peut porter
 *  (`AA 76 l.19-42`), dans l'ordre croissant de protection. Canon UNIQUE : `couvertDifficultySchema`
 *  (`schemas/grammaire/valeurs/difficulte.ts`) en dérive, `CoverClass` leur répond un pour un (`engine/cover.ts`). */
export const COUVERT_DIFFICULTES = ['intermediaire', 'complexe', 'difficile', 'tresDifficile'] as const satisfies readonly Difficulty[];
export type CouvertDifficulty = (typeof COUVERT_DIFFICULTES)[number];

/** La Difficulté d'un Test pour lequel aucune n'est indiquée (`LDB 12 l.166`). */
export const DIFFICULTE_PAR_DEFAUT: Difficulty = 'intermediaire';

/** Les deux colonnes de chaque Difficulté, une par échelle (`PolitiqueDuCoeur.echelle`) : le modificateur de la valeur
 *  au `4e` (`LDB 12 l.92-94`) et le modificateur de DR au `5e` (`CRB 024 l.67-75`) ; EDO 81 l.55-64 sous `5e` :
 *  arbitrage #6162 du 2026-12-06. */
export const DIFFICULTES: Record<Difficulty, Readonly<Record<PolitiqueDuCoeur['echelle'], number>>> = {
  tresFacile: { valeur: 60, dr: 6 },
  facile: { valeur: 40, dr: 4 },
  accessible: { valeur: 20, dr: 2 },
  intermediaire: { valeur: 0, dr: 0 },
  complexe: { valeur: -10, dr: -1 },
  difficile: { valeur: -20, dr: -2 },
  tresDifficile: { valeur: -30, dr: -3 },
  presqueImpossible: { valeur: -40, dr: -4 },
  impossible: { valeur: -50, dr: -5 },
};

/** La Difficulté `id` durcie de `crans` rangs, au plus Impossible. LDB 12 l.92-94 */
export function durcir(id: Difficulty, crans: number): Difficulty {
  const rangs = Object.keys(DIFFICULTES) as Difficulty[];
  return rangs[Math.min(rangs.length - 1, rangs.indexOf(id) + crans)];
}

/** Le modificateur de la Difficulté `id` dans la colonne de la politique du cœur `coeur`. LDB 12 l.92-94 ; CRB 024 l.67-75 */
export function modificateurDeDifficulte(id: Difficulty, coeur: Coeur): number {
  return DIFFICULTES[id][POLITIQUES_DU_COEUR[coeur].echelle];
}

/** VOCABULAIRE FERMÉ des étapes qui se jettent en bande par la machinerie de nuit (`nightBands`, #1117) — la cascade
 *  de NUIT et les routes qui empruntent sa bande d'Exposition (mer, Étape) ; les 28 `kind` réellement émis : 17 par les Tests d'entretien DIFFÉRÉS (`UpkeepDeferTest`, dont le tirage `localisation-de-maladie` et l'entretien des bêtes `animal-neglige` et
 *  `soin-des-animaux`, `entretien/`), 7 construits par le flux de nuit,
 *  2 par le camp d'une compagnie (`campement`, `campement-resistance`, `restFlow.ts`), 1 par l'entretien de MER (`merExposition` — MÊME règle d'Exposition, AUTRE route, donc autre kind :
 *  les ORDRES d'une traversée ne commandent que le sien, cf. `voyageCadence.KINDS_SOUS_ORDRES`), 1 par l'Étape de
 *  voyage (`etapeExposition`, même règle, route terrestre).
 *  Union au TYPE = premier rideau : un kind inventé ne compile pas ; le résolveur d'enjeu jette en
 *  second rideau. Ajouter une étape qui se jette en bande = l'ajouter ICI et lui authorer son entrée d'enjeu. */
export const NIGHT_TEST_KINDS = [
  'faim', 'soif', 'recuperation', 'cauchemar', 'extenue-tenace', 'exposition-nocturne', 'merExposition', 'exposition-delestage',
  'plaie-ouverte', 'infection-plaie',
  'marche-forcee', 'convalescence-fracture', 'maladie-test-quotidien', 'maladie-perte-localisee', 'localisation-de-maladie', 'maladie-persistance',
  'maladie-fin-de-duree', 'maladie-epreuve-tiree', 'maladie-fin-de-symptome', 'protection-du-soignant', 'contagion', 'risque-de-contagion', 'dessoulage', 'campement-resistance', 'animal-neglige', 'soin-des-animaux',
  'etapeExposition',
] as const;
/** `kind` d'une étape qui se jette en bande de nuit — union FERMÉE dérivée de `NIGHT_TEST_KINDS`. */
export type NightTestKind = (typeof NIGHT_TEST_KINDS)[number];
/** Garde de vocabulaire — DÉCLARE le tri (une étape de nuit hors vocabulaire, révélation ou pas de
 *  météo, n'a pas d'enjeu de nuit à porter) au lieu de le faire en silence par un repli vide. */
export function isNightTestKind(k: string): k is NightTestKind {
  return (NIGHT_TEST_KINDS as readonly string[]).includes(k);
}

/** Contrepartie d'un Test de Sociabilité qu'une fiche de PNJ déclare (ACE 93 l.60-62). */
export type Amateur = 'amateurDArt' | 'amateurDeTheatre';

/** CONTEXTE de Test que vise une source d'inversion (LDB 12 l.42) : `psych` ADE II 34 l.11, LDB 21 l.9 ;
 *  `perilDesEaux` LDB 10 l.962 ; `bandages` LDB 10 l.895 ; `course`, `saut` CRB 021 l.612 ; `premierJourEnMer`,
 *  `tempeteEnMer` CRB 021 l.562 ; `dechiffrage`, `detailsPrecis` LDB 67 l.7, CRB 091 l.21 ; `equipage` MDG 39 l.54 ; `apaiserLEquipage`, `endormissement` MDG 41 l.89-101 ;
 *  `incantation` LDB 46 l.22-24, HEPG 16 l.42 ; `incantationBlessante`, `blesser` LDB 19 l.163 ; amateurs ACE 93 l.60-62 ;
 *  `dissipation` ADE II 21 l.477 ; `poison` ADE II 21 l.481 ; `toxineAmbiante` DPG 34 l.307 ; `toxineSoporifique` EDO 81 l.38 ; `contraction` ADE II 21 l.492 ; `document` ADE II 21 l.496 ;
 *  `contact` LDB 10 l.737, CRB 021 l.250 ; `etat` DPG 19 l.103 ; `froid`, `chaleur` (`ExposureKind`) SWC 06 l.81, l.107, RM 48 l.121 ; `intrigue` HEPG 52 l.11-13 ;
 *  `conduite` SWC 05 l.33-45 ; `oppose` CRB 021 l.644 ; `mendicite` LDB 08 l.63, CRB 021 l.460 ; `influence` VDM 27 l.177 ;
 *  `localiser` VDM 69 l.251 ; `empetre` VDM 69 l.237 ; `frenesie` VDM 97 l.114 ; `secondeVue` VDM 27 l.278, VDM 69 l.196 ;
 *  `pisteDeBlesse` MDG 53 l.34 ; `veracite` LDB 43 l.315 ; `mensonge` LDB 10 l.786, CRB 021 l.113 ;
 *  `aLOuie` VDM 31 l.21, VDM 61 l.23 ; `auToucher` VDM 55 l.19 ; `objetEnMetal` VDM 31 l.27 ; `foule` LDB 10 l.518, CRB 021 l.490 ; `rencontreDExpedition` Lustria 88 l.60 ; `oppositionDeMelee` DPG 34 l.143 ; `desDeuxArmes` DPG 34 l.45, LDB 10 l.769 ; `pointeDeVitesse` DPG 21 l.159, DPG 29 l.58 ; `coutDeRelance` EDOC 104 l.90 ;
 *  `briserUnObjet` LDB 10 l.388 ; `faim` LDB 10 l.135 ; `soif`, `marcheForcee` LDB 10 l.925-927 ; `poursuite`, `fuite` LDB 15 l.86-106 ; `sorcier` LDB 10 l.917 ;
 *  `artefactMagique` LDB 10 l.332 ; `frappeReactive` LDB 10 l.498 ; `assommer` DPG 21 l.51-55 ; `jeuDeCartes` NADJ 61 l.3-9, l.135 ; `embuscade` LDB 13 ; `filature` LDB 09 l.190 ; `enFlammes` Lustria 69 l.7 ; `piege` LDB 11 l.124 ; `piegeDExpedition` LDB 11 l.124, Lustria 88 l.60 ;
 *  `poudreNoire` LDB 10 l.595 ; `voyageurs` LDB 11 l.23 ; `questionFluviale` LDB 10 l.536 ; `particularitesLocales` LDB 11 l.204 ; `plaidoirie` LDB 10 l.409, l.457, CRB 021 l.414 ; `plaidoirieEnPublic` LDB 10 l.457, LDB 09 l.91 ; `deguisement` LDB 10 l.747 ;
 *  `jeuDeDes` LDB 10 l.755 ; `attrait` LDB 10 l.84 ; `baratin` LDB 10 l.95 ; `terrainDifficile` LDB 10 l.115 ; `contorsion` LDB 10 l.245 ; `soulever` LDB 10 l.267 ; `escroquerie` LDB 10 l.415 ; `feinte` LDB 10 l.449 ; `accent` LDB 10 l.575 ; `vueDeTous` LDB 10 l.609 ; `lecturePressee` LDB 10 l.630 ; `lectureLabiale` LDB 10 l.655 ; `fete` LDB 10 l.828 ; `monnaies` LDB 10 l.844 ; `solSacre` LDB 11 l.182 ; `batirUnAbri` DPG 21 l.81-85 ; `memoire` DPG 21 l.129-137. */
export type ContexteDeTest = 'psych' | 'tenirSaPlace' | 'etatBrise' | 'perilDesEaux' | 'enFlammes' | 'bandages' | 'course' | 'saut' | 'chute' | 'premierJourEnMer' | 'tempeteEnMer'
  | 'dechiffrage' | 'detailsPrecis' | 'objetsEloignes' | 'lieuxMagiques' | 'equipage' | 'apaiserLEquipage' | 'endormissement' | 'incantation' | 'incantationBlessante' | 'blesser' | 'dissipation' | 'malediction' | 'poison' | 'toxineAmbiante' | 'toxineSoporifique' | 'contraction' | 'document' | 'contact' | 'etat' | 'froid' | 'chaleur' | 'intrigue' | 'conduite' | 'oppose' | 'mendicite'
  | 'jeuDEsprit' | 'influence' | 'localiser' | 'empetre' | 'frenesie' | 'secondeVue' | 'oppositionDeMelee' | 'desDeuxArmes' | 'tourbillonADeuxArmes' | 'pisteDeBlesse' | 'veracite'
  | 'aLOuie' | 'auToucher' | 'objetEnMetal' | 'reparation' | 'rencontreDExpedition' | 'mensonge' | 'foule' | 'potDeVin' | 'pointeDeVitesse' | 'coutDeRelance' | 'briserUnObjet' | 'faim' | 'soif' | 'marcheForcee' | 'poursuite' | 'fuite' | 'sorcier' | 'artefactMagique' | 'frappeReactive' | 'assommer' | 'jeuDeCartes' | 'embuscade' | 'filature'
  | 'piege' | 'piegeDExpedition' | 'poudreNoire' | 'voyageurs' | 'questionFluviale' | 'particularitesLocales' | 'plaidoirie' | 'plaidoirieEnPublic' | 'deguisement'
  | 'jeuDeDes' | 'attrait' | 'baratin' | 'terrainDifficile' | 'contorsion' | 'soulever' | 'escroquerie' | 'feinte' | 'accent' | 'vueDeTous' | 'lecturePressee' | 'lectureLabiale' | 'fete' | 'monnaies' | 'solSacre' | 'batirUnAbri' | 'memoire' | Amateur;

/** Ce qu'une ligne « Tests » de Talent lit d'un Test hors de son contexte (`circonstanceTenue`). LDB 10 l.28, l.76, l.164, l.220, l.477, l.901, l.964 ; LDB 11 l.93 */
export type CirconstanceDuTest = 'defense' | 'charge' | 'auContact' | 'attaqueSupplementaire' | 'tirRapide' | 'viseLaTete' | 'armeDEquipe' | 'enSelle' | 'testEtendu' | 'pareAuBouclier' | 'porteeLointaine';

/** Le Test que lisent l'inversion et l'Avantage d'un jet : Compétence (`skill` absent = Test de Caractéristique
 *  `characteristic`, ou jeton « tout Test »), Caractéristique et contexte. `horsAventure` : Test joué entre deux
 *  aventures, où aucun jeton « pour votre prochaine aventure » ne vaut (LDB 23 l.207/216). `sort` : le sort dont c'est
 *  le Test de lancement. `allies` : ceux dont un jeton `cessible` sert aussi ce Test (Lustria 88 l.60). `menace`, `vsGroups` : la menace
 *  résistée, les Groupes de l'interlocuteur. `parLArme` : l'arme du jet l'inverse (`inversionsDeLArme`). `concerne` : ce
 *  Test concerne-t-il cette cible désignée (LDB 23 l.216 ; CRB 048 l.212). */
export interface ReverseQuery extends SujetDuJet { concerne?: (cible: CibleDesignee) => boolean; contexte?: ContexteDeTest; psych?: string; suiteDeRencontre?: true; horsAventure?: true; activite?: string; sort?: string; domaine?: string; menace?: MenaceId; vsGroups?: readonly string[]; parLArme?: boolean; allies?: () => readonly Combatant[];
  /** L'Avantage que le geste de ce Test dépense, déjà perdu à son dé. CRB 115 l.58 */
  elanEngage?: number }

/** Polarité d'une source d'Avantage de Test : Avantage ou Désavantage. CRB 024 l.50-54 */
export type SensDuJeton = 'avantage' | 'desavantage';

/** Jeton d'inversion : le Test qu'il couvre (`characteristic` : tout Test de cette Caractéristique ; `activite` : les seuls
 *  Tests de cette Activité) ; `illimite` : jamais consommé (ACE 93 l.60 « tout Test »). Sans `sens`, l'inversion est
 *  offerte au joueur (LDB 23 l.207/216) ; avec `sens`, c'est une source d'Avantage ou de Désavantage que la porte des
 *  jets applique d'office (CRB 024 l.50-54). `entreDeuxAventures` : il ne vaut qu'entre deux aventures (CRB 046 l.41).
 *  `sort` : il ne vaut qu'au Test de lancement de ce sort (Lustria 88 l.27). `competenceDeGain` : il ne vaut qu'aux Tests
 *  de la Compétence de gain du porteur (LSS 41 l.129).
 *  `cessible` : il sert aussi le Test d'un allié (Lustria 88 l.60). `comptePour` : le dé compte comme cette valeur au lieu de
 *  s'inverser (DPG 34 l.447). */
export interface JetonDInversion extends SujetDuJet {
  /** CRB 038 l.181+185 */
  movementOnly?: true;
  contexte?: ContexteDeTest;
  illimite?: true;
  sens?: SensDuJeton;
  comptePour?: number;
  activite?: string;
  entreDeuxAventures?: true;
  sort?: string;
  competenceDeGain?: true;
  cessible?: true;
  coutEnChance?: number;
  /** Il ne vaut qu'aux Tests qui concernent cette cible (`ReverseQuery.concerne`). LDB 23 l.216 ; CRB 048 l.212 */
  cible?: CibleNommee;
}

/** FORME DÉCLARÉE d'un texte d'ENJEU (#1117) : `verbatim` = contigu au Source, bloc par bloc ;
 *  `descripteur` = assemblage mécanique assumé, qui doit alors nommer son foyer de règle. Tuple
 *  RUNTIME posé ICI (module FEUILLE que `src/data` importe déjà) : les 6 schémas zod d'enjeu le
 *  consomment tel quel (`stakeFormSchema`, `src/data/schemas/grammaire/valeurs/enjeu.ts`) et les déclarations TS
 *  référencent `StakeForm` — un palier de plus ne peut pas atterrir d'un seul côté. */
export const STAKE_FORMS = ['verbatim', 'descripteur'] as const;
/** Forme déclarée d'un enjeu — union FERMÉE dérivée de `STAKE_FORMS`. */
export type StakeForm = (typeof STAKE_FORMS)[number];

/** Ids de ce qui est TESTÉ — ce qu'un producteur NOMME pour que la porte en tire la valeur
 *  (`rollLine` → `testValue`) au lieu de la calculer chez lui. Union FAIL-CLOSED : au moins un id,
 *  jamais `{}` (qui ferait jouer la porte sur une valeur de 0, auto-échec muet — #1657). Une
 *  Compétence PEUT nommer la Caractéristique sur laquelle elle se joue (Venin : Résistance sur
 *  Endurance) ; une Caractéristique NUE se déclare seule (ver de carie, `MSRC 55 l.27`). */
export type TestIds = { contexte?: ContexteDeTest } & (
  | { skill: RefDesignee; characteristic?: CharKey }
  | { characteristic: CharKey; skill?: undefined });

/** Spec d'un Test de Résistance d'entretien DIFFÉRÉ (cascade de nuit influençable) : le moteur le
 *  COLLECTE au lieu de le rouler (`noyau/entretien/tests.ts` calcule la cible et en fait une étape de cascade,
 *  résolue par l'applicateur de `kind`), à la minute d'horloge `minute` où il est dû, sinon au jour que traite l'appelant.
 *  Garde l'invariante « si y'a un jet, y'a une étape ». */
export type UpkeepDeferTest = (spec: {
  label: string;
  meta?: Record<string, unknown>; // p.ex. { diseaseName, opsEchec: GameOp[] } — porté tel quel par l'étape de cascade
} & (({ kind: NightStakeId & NightTestKind } & (({
  difficulty: Difficulty;
  /** Modificateurs NOMMÉS du Test : chacun voyage AVEC son étiquette et sa règle, depuis le producteur
   *  qui l'applique (`engine/provisions` pour la Faim/Soif, `engine/disease` pour les bonus d'effet
   *  scopés à la maladie). Couture GÉNÉRIQUE (16 `kind`) : rien n'y est codé en dur, un `kind` futur
   *  apporte SES règles ou n'affiche aucune chip. */
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  sources?: readonly LigneDeSource[];
  tirage?: never;
  de?: never;
} & (
  /** Le producteur NOMME les ids de son Test : la valeur est celle de la PORTE (`rollLine` →
   *  `testValue` : États, Encombrement, séquelles, passifs), décomposée en Niveau de Compétence NU +
   *  composantes NOMMÉES. `base` reste possible quand le producteur la calcule DÉJÀ par `testValue`
   *  (Faim/Soif/Dessoûlage) — elle doit alors se reconstruire, `rollLine` le vérifie. */
  | { test: TestIds; base?: number }
  /** Aucun id : la valeur vient d'une autre formule, DÉCLARÉE étrangère (aucune composante à deviner). */
  | { base: number; test?: never }
))
  /** Aucun Test : un tirage sur la table de Localisation de la forme `forme`, que la porte jette. MSRC 55 l.74 ; LDB 20 l.170 ;
   *  CRB 039 l.179 */
  | SansTest & { tirage: { forme: BodyShape }; de?: never }
))
  /** Aucun Test : le dé du temps d'une maladie. LDB 20 l.10-14, l.194 */
  | SansTest & { kind: 'temps-de-maladie'; de: { spec: DiceSpec; unite: string }; tirage?: never }
  /** Aucun Test : le choix de dépenser un Point de Destin contre la maladie `meta.diseaseName`. LRCC 65 l.84 */
  | SansTest & { kind: 'destin-de-maladie'; tirage?: never; de?: never }
  /** Aucun Test : le dé d'un facteur que tire le recalcul d'une jauge. MDG 74 l.13 */
  | SansTest & { kind: 'echeance-de-jauge'; de: { spec: DiceSpec }; tirage?: never }
  /** Aucun Test encore : l'épreuve que la maladie `epreuve` tire. Lustria 79 l.111-126 */
  | SansTest & { kind: 'epreuve-de-maladie'; tirage: { epreuve: string }; de?: never }
  /** Aucun Test : le d100 de la maladie `meta.diseaseName`, contractée à `pourcent` ou dessous. SYL 16 l.72 */
  | SansTest & { kind: 'risque-de-maladie'; pourcent: number; tirage?: never; de?: never }
  /** Aucun Test du porteur : celui du parasite de la maladie `meta.diseaseName`, d'Endurance `pourcent`. Lustria 79 l.169 */
  | SansTest & { kind: 'epreuve-du-parasite'; pourcent: number; tirage?: never; de?: never }
), minute?: number) => void;

/** Ce qu'un dé d'entretien n'est pas : un Test. */
interface SansTest { difficulty?: never; test?: never; base?: never; mods?: never; modsDR?: never; sources?: never }

/** Le NOM de chaque Difficulté (`LDB 12 l.143-151`, `EDO 81 l.55-64`). */
export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  tresFacile: t('difficulty.tresFacile'),
  facile: t('difficulty.facile'),
  accessible: t('difficulty.accessible'),
  intermediaire: t('difficulty.intermediaire'),
  complexe: t('difficulty.complexe'),
  difficile: t('difficulty.difficile'),
  tresDifficile: t('difficulty.tresDifficile'),
  presqueImpossible: t('difficulty.presqueImpossible'),
  impossible: t('difficulty.impossible'),
};

/** Une Difficulté telle qu'elle s'affiche sous le cœur `coeur` : son nom et son modificateur, de valeur au `4e`
 *  (« Difficile (−20) »), de DR au `5e` (« Difficile (−2 DR) »). LDB 12 l.143-151 ; CRB 024 l.67-75 */
export const libelleDeDifficulte = (d: Difficulty, coeur: Coeur): string =>
  t(POLITIQUES_DU_COEUR[coeur].echelle === 'dr' ? 'difficulty.cranDR' : 'difficulty.cran', { nom: DIFFICULTY_NAMES[d], mod: avecSigne(modificateurDeDifficulte(d, coeur)) });
