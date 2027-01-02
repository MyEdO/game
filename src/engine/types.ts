/** Types partagés du moteur de règles WFRP v4. */
import type { StagePosting } from './postesDEtape';
import type { CibleDesignee } from '../data/schemas/grammaire/cibleDesignee';
import type { IdDeHerosDuRoster } from '../lib/idDeHerosDuRoster';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { HitLocation } from './localisations';
import { t } from '../i18n';
import type { EntreeDe } from '../data/schemas/datasets';
import type * as structuresDef from '../data/schemas/defs/combat/structures';
import type * as vehiclesDef from '../data/schemas/defs/voyage/vehicles';
import type { NonAffichable, PlayerText } from '../i18n/playerText';
import type { ExposureLevel } from './corruption';
import type { WallSide as WallSideCanon } from '../data/schemas/grammaire/arete';
import type { ArmourBypass, SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs/combat';
import type { ChoixDeDotation } from './trappingChoices';
import type { RegimeDeBord } from './disease';
import type { ActionId } from '../data/index';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { MenaceId } from './menace';
import type { Elan } from './elan';
import type { Conservation } from './harvest';
import type { BodyShape, CharKey, ContexteDeTest, Difficulty, MaximumDesBlessures } from './difficultes';
import type { CastPenalty, EffectSource, OuvrageDeCoque } from './lignesDeModificateur';
import type { ItemInstance, ShipPoste, Weapon, WeaponLoadout, GateDeMain } from './objetPossede';
import type {
  CasesDuNiveau,
  CauseDuDeces,
  Deces,
  Destinee,
  EntrepriseDeDepart,
  MentionDuPorteur,
  PorteeDInvocation,
  TerreurSubie,
} from './destinDuCombattant';
import type { ActiveEffect, ConditionInstance, SkillInstance, Trauma } from './effetActif';
import type { RaisonDuRetrait } from './raisonsDePresence';
import type { DiseaseExposure } from './expositionDeMaladie';
export * from './difficultes';
export * from './lignesDeModificateur';
export * from './objetPossede';
export * from './effetActif';
export * from './destinDuCombattant';

/** La valeur de chaque Caractéristique. */
export type Characteristics = Record<CharKey, number>;

export { LOCALISATIONS_DE_COUP, type HitLocation } from './localisations';

/** Le libellé de chaque Localisation. */
export const HIT_LOCATION_LABELS: Record<HitLocation, PlayerText> = {
  tete: t('hitloc.tete'),
  brasG: t('hitloc.brasG'),
  brasD: t('hitloc.brasD'),
  corps: t('hitloc.corps'),
  jambeG: t('hitloc.jambeG'),
  jambeD: t('hitloc.jambeD'),
};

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
  engin: {}, // engin de siège (affût servi, AA 78 l.3-57) — INERTE, jamais de Localisation (isInanimate)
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
   *  dépouille (ZI 47 l.15-33, ZI 48 l.49) ; une invention y vit aussi, son Plan réussi : `aConstruire` jusqu'à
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

/** Un Talent d'un personnage, avec ses niveaux et sa spécialisation. */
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

/** Une couleur désignée par son id et la colonne du tableau où elle se lit. */
export interface ReferenceDeCouleur {
  id: string;
  colonne: string;
}

/** Une couleur d'un personnage : prise au tableau, ou écrite librement. */
export type CouleurDePersonnage = ReferenceDeCouleur | { label: string };

/** La couleur des yeux d'un personnage : une seule, ou deux prises au tableau. */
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

/** Points d'Armure par localisation. */
export type ArmourPoints = Record<HitLocation, number>;

/** L'id de la rangée de table que `source` désigne ; `undefined` d'une autre source. */
export const rangeeDeLaSource = (source: EffectSource | undefined): string | undefined => (source?.kind === 'rangee' ? source.id : undefined);

/** L'échec d'un `TestDAgir`, et l'entité qui l'exige. */
export interface EchecDuTestDAgir { ops: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[]; source?: EffectSource }

/** `a` et `b` sont-ils le même sort, lancé par le même lanceur ? EDOC 104 l.52 */
export const memeLancer = (a: EffectSource | undefined, b: EffectSource | undefined): boolean =>
  !!a?.lancer && !!b?.lancer && a.kind === b.kind && a.id === b.id && a.lancer.parId === b.lancer.parId;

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

/** Un personnage, une créature, un véhicule ou une structure en jeu. */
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
  /** L'id du héros dont CE héros est l'Homme de main, son patron (`affecterAuPatron`, `src/noyau/affectationAuPatron.ts`) : le siège du
   *  patron le tient (`siegeDuHeros`). LDB 75 l.11, CRB 101 l.17 */
  patron?: string;
  /** Le contrat d'un membre engagé à gages : la dernière semaine payée (`semainesCompletes`), la marque de la semaine
   *  en cours devenue dangereuse, dont la paie double, et, pour un héros qui l'a pris en quittant la réserve de la
   *  compagnie du groupe sans être à gages, cette compagnie, d'où il est détaché (`transfert`, `src/noyau/compositionDuGroupe.ts`) ; les gages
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
   *  `poserLOffrande` (`noyau/compositionDuGroupe.ts`), effacée par `changeCareer`. MSRC 61 l.177 */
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
   *  (`blessuresDeFeu`). Le champ est fermé : ses portes de jeu disent leur fait (`oterLesBlessures`, `reconcilierLesBlessures`, `applyHealWounds`,
   *  `retablir`), `poserLesBlessures` écrit le reste. LDB 85 l.298 ; CRB 115 l.202 ; MyEdO/game#6884 */
  readonly wounds: Readonly<{ current: number; max: MaximumDesBlessures; ecart: number; perduesSousZero?: number; deFeu?: number }>;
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
  /** Inventaire complet à stats (porté, équipé ou non) — héros. Le champ est fermé : `recevoirLesObjets` et `retirerLesUnites` disent leur
   *  fait, `poserLInventaire` écrit le reste. MyEdO/game#6783 */
  readonly items?: readonly ItemInstance[];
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
  /** Le dernier jour dont sa compagnie a payé le gîte et le couvert. LDB 58 l.36 */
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
   *  des AURAS à portée desquelles il se trouve (`aurasDuCombat` ; LDB 85 l.262 ; LRCC 23 l.409 ; ADE3 71 l.15 ; DPG 34 l.265), et ceux que les paliers des jauges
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
   *  de ses Tests (`lignesDuCiel`). EDOC 052 l.33 ; MDG 63 l.26 */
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

/** Le Test que lisent l'inversion et l'Avantage d'un jet : Compétence (`skill` absent = Test de Caractéristique
 *  `characteristic`, ou jeton « tout Test »), Caractéristique et contexte. `horsAventure` : Test joué entre deux
 *  aventures, où aucun jeton « pour votre prochaine aventure » ne vaut (LDB 23 l.207/216). `sort` : le sort dont c'est
 *  le Test de lancement. `allies` : ceux dont un jeton `cessible` sert aussi ce Test (Lustria 88 l.60). `menace`, `vsGroups` : la menace
 *  résistée, les Groupes de l'interlocuteur. `parLArme` : l'arme du jet l'inverse (`inversionsDeLArme`). `concerne` : ce
 *  Test concerne-t-il cette cible désignée (LDB 23 l.216 ; CRB 048 l.212). */
export interface ReverseQuery extends SujetDuJet { concerne?: (cible: CibleDesignee) => boolean; contexte?: ContexteDeTest; psych?: string; suiteDeRencontre?: true; horsAventure?: true; activite?: string; sort?: string; domaine?: string; menace?: MenaceId; vsGroups?: readonly string[]; parLArme?: boolean; allies?: () => readonly Combatant[];
  /** L'Avantage que le geste de ce Test dépense, déjà perdu à son dé. CRB 115 l.58 */
  elanEngage?: number }
