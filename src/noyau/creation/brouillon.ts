/**
 * Brouillon de création de personnage (état + dérivations PURES de l'assistant) — LDB 04/05.
 *
 * Un tirage de la création est une étape de la porte des jets (`creationEnCours.ts`) ; la porte décide seule de sa
 * surface ; l'applier de l'étape écrit le résultat tombé au brouillon, qui le STOCKE, et aucune lecture ne re-tire. Les
 * jets tombés, champ par champ : l'espèce (`speciesRoll`), la carrière (`careerRolls`), les Caractéristiques
 * (`charFaces`), le signe astral (`starRollValue`), l'ascendant et les demeures célestes (`ascendant`, `dwellings`), les
 * Talents d'espèce (`jetsDesTalents`), la bourse (`facesDeLaBourse`), les dotations (`jetsDesDotations`), le nom
 * (`jetsDuNom`), le physique (`jetsDuPhysique`). LDB 04 l.91 ; LDB 05 l.208-212, LDB 06 l.21-25, l.168, l.236, l.258-264,
 * LDB 06 l.274-317, l.385-452 ; AA 10 l.5-9 ; ADE II 18 l.9-36, ADE II 20 l.90, l.108 ; #6048
 *
 * AGENTIVITÉ (#393, amendement « ossature enforcée » 2026-07-15) : aucun résultat aléatoire n'est au brouillon avant le
 * GESTE du joueur, et la validation d'étape EXIGE le geste d'un tirage qu'elle attend.
 */
import type { RaisonDuRefus } from '../../engine/journal';
import { choixDeSorts, sortsRetenus, type ChoixDeSorts } from '../../engine/sortsDuPnj';
import { fabriqueLocale, type FabriqueDId } from '../../engine/fabriqueDId';
import { tableTotale } from '../../lib/tableTotale';
import { CharKey, CHAR_KEYS, Characteristics, Combatant, type EntrepriseDeDepart, type HeroDetails, type ReferenceDeCouleur } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { memoParIdentite, memoParIdentiteEtDeps } from '../../lib/memoParIdentite';
import {
  fromBrass,
  gainDeStatut,
  toBrass,
  type Money,
  type Status,
} from '../../engine/money';
import { evalCondition } from '../../engine/flowCore';
import { refusDeLEntrepriseDeDepart } from '../entreprises';
import { niveauQuiSuit } from '../worldMap';
import {
  rangeesAdmissibles,
  randomSpeciesTable,
  type RangeeDeRaces,
  carriereAuJet,
  varianteAuJet,
  validatePointBuy,
  POINT_BUY_TOTAL,
  type PointsARepartir,
  richesseAuxFaces,
  type TirageDeRichesse,
  type JetsDuPhysique,
  desDuTrait,
  seLanceUnAUn,
  TRAITS_CHIFFRES,
  type TraitChiffre,
  traitsDuPhysique,
  valeurDuJet,
  rangeeDuSigneAuJet,
  signeAuJet,
  appliquerLesOpsDeNaissance,
} from '../../engine/creation';
import { admetLEspece, admetLeSexe, carriereDeLaFaction } from '../../engine/factions';
import {
  heroDesChoix,
  resolveSpeciesTalentsDetail,
  type TalentDEspece,
  type TirageDeTalentAFaire,
  competencesDeCarriere,
  repartitionDeCarriere,
  speciesSkillDefaults,
  designer,
  poolDuJoker,
  cleDOption,
  optionsDesTalentsDEspece,
  baseDEspece,
  variationDEspece,
  octroisDeNaissance,
  caracteristiquesDeLEspece,
  variantesDeLEspece,
  poseDeLaVariante,
  type ReferenceDeVariante,
  type ChoixDeCreation,
  type ReservesDeDepart,
  type CompetenceDeCarriere,
  type QuotasDEspece,
} from '../../engine/character';
import {
  ageAuJet, ageDesOptions, appliquerLesOptions, optionsOffertes, pointsSupplementaires, rangeesVecues, seuilDAcces, sujetDesOptions, tableDeMutation,
  type OptionDeCreation, type PriseDOption, type RangeeDOption,
} from '../../engine/optionsDeCreation';
import { adresseDeCreation, deFamille, tirageSous, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import {
  dotationsDeLaClasse,
  dotationsDesNiveaux,
  emplacementsDeDotation,
  emplacementTranche,
  estEmplacementRacine,
  porteurDeLEspece,
  resolveTrappingChoices,
  type PorteurDArme,
} from '../../engine/trappingChoices';
import {
  refKey,
  talentMaxReached,
  acquerirTalent,
  incompatibiliteDe,
  interditALEspece,
  refusDeLaPrise,
  type PorteurDeTalents,
  availableChars,
  skillSlots,
  talentSlots,
  statutOuRefus,
} from '../../engine/careerSlots';
import {
  careersForSpecies,
  offreDuJet,
  varianteDe,
  portionDeLaColonne,
  tableDeCarrieres,
} from '../../data/schemas/catalogue/carrieresAleatoires';
import type { TrappingRef } from '../../data/schemas/grammaire/reference';
import {
  MODELES_DE_PROGRESSION,
  especeDuModele,
  modeleDe,
  type CleDeProgression,
  type EspeceDuModele,
} from '../../engine/modeleDeProgression';
import { procedureDe, type CharMode, type Gain, type MethodeTenue } from './procedure';
import { nomDe } from '../../engine/nom';
import { type RefDesignee, type RefASpecialisation, memeSpecialisation, refCouvre } from '../../data/schemas/grammaire/ref';
import { dataLabel } from '../../data/schemas/dataLabel';
import { advancementLabel, refLabel, trappingRefLabel, type AdvancementRef } from '../../data/schemas/catalogue/libelles';
import { dotationsEchangeables } from '../../data/schemas/catalogue/echanges';
import { ligneDuHeros, type NiveauDeCarriere } from '../../data/schemas/catalogue/porteurs';
import { estSpecialisable } from '../../data/schemas/catalogue/ids';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  ouvertParSaRegle,
  regle,
  regleActive,
  type Catalogue,
  type EntreeDuDataset,
} from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { documentDeRace, starDie, tableDeTalents, type TableauDeCouleur } from '../../data/schemas/catalogue/creation';
import { findEffectTableById, rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import type { Appearance } from '../../engine/authoringAppearance';
import type { TirageDeCaracteristique } from '../../engine/statblock';
import { banqueDeNoms } from '../../engine/names';
import { talentDeDestinee } from '../../engine/acquisitionTalents';
import { plageNaturelle, totalDuDe, type DiceSpec } from '../../engine/dice';
import { ecrireLesGrimoires } from '../../engine/grimoire';
import { resoudreLesDotations } from '../../engine/items/dotations';
import { deDeLaTableTiree, findTableEntry } from '../../engine/tables';
import { cleDuTrait } from '../../engine/statEntry';
import type { TraitPose } from '../../data/schemas/grammaire/reference';
import { sexeSchema, type Sexe } from '../../data/schemas/grammaire/valeurs/apparence';

type SpeciesData = EntreeDuDataset<'species'>;
type CareerData = EntreeDuDataset<'careers'>;
/** Le jet de carrière puis son second lancer si une variante a été tirée. AA 10 l.5-9 ; VDM 14 l.17-19 */
interface JetDeCarriere { roll: number; id: string; second?: { roll: number; id: string } }

/** La Carrière d'une rangée vécue du brouillon : la choisie, le jet qui l'a tirée, et ses points par Compétence, sous les
 *  spécialisations de ses jokers. HEPG 20 l.9 */
export interface CarriereVecue { careerId?: string; jet?: JetDeCarriere; skillAdvances: Record<string, number>; specChoices: Record<AdresseDeCreation, string> }
/** L'état d'une option de création au brouillon : son jet d'accès, sa rangée choisie, la mutation tombée, et la Carrière
 *  de chaque rangée vécue, par id. HEPG 19 l.13, l.27 ; HEPG 20 l.9 */
export interface OptionAuBrouillon { jet?: number; rangee?: string; mutation?: string; vecues?: Record<string, CarriereVecue> }

/** Le brouillon = les choix de création (`ChoixDeCreation`, en ids) + l'état de l'assistant. */
export interface CreatorDraft
  extends Required<Pick<ChoixDeCreation, 'seed' | 'specChoices' | 'speciesTalentChoices' | 'randomSpecPicks' | 'skillAdvances' | 'sortsChoisis'>>,
    Pick<ChoixDeCreation, 'careerTalent' | 'trappingChoices'>,
    Pick<HeroDetails, 'age' | 'height' | 'yeux' | 'cheveux'> {
  /** Clé de la procédure de création (`procedureDe`), posée à l'ouverture : celle de la règle `creation-5e` active,
   *  sinon celle du cœur de la partie (`coeurDeLaPartie`). */
  procedure: CleDeProgression;
  /** Le brouillon crée un PNJ, important ou non (`Combatant.important`), `false` pour un figurant (`usesSuddenDeath`, MyEdO/game#5979) ;
   *  absent, un Personnage Joueur. LDB 17 l.9 */
  pnj?: { important?: boolean };
  /** Les Espèces et les Carrières qu'admet l'origine choisie avant le personnage (`admisParLOrigine`), par id ; une liste
   *  absente les admet toutes. MyEdO/game#7883 */
  admis?: { especes?: string[]; carrieres?: string[] };
  // 1) Espèce
  /** `id` STABLE de l'espèce (`SpeciesData.id`) — ≠ libellé. */
  speciesId: string;
  /** Tirage d'espèce figé — le d100 désigne une BORNE (LDB 04 l.93-101) ; `ids` = toutes les espèces
   *  de cette borne, parmi lesquelles le joueur choisit librement (bonus de PX conservé). Absent
   *  tant que le d100 n'a pas été lancé. */
  speciesRoll?: { roll: number; ids: string[] };
  /** La recrue d'une carrière (`recrueDeLaCarriere`) : son générateur pose la carrière d'abord, et son espèce se tire parmi
   *  celles qui l'offrent ; absent, le Tableau entier. CRB 006 l.9-17 ; CRB 013 l.7-9 */
  especeParLaCarriere?: true;
  /** La faction de la compagnie que le héros rejoint, dont il naît membre (`buildHero`) : seuls les espèces et le sexe
   *  qu'elle admet s'offrent (`especesAdmises`, `sexesAdmis`). MyEdO/game#5215 */
  faction?: string;
  /** Le personnage prêt de la campagne que ce brouillon lève (`Combatant.personnage`). MyEdO/game#7026 */
  personnage?: string;
  // 2) Carrière
  /** `id` STABLE de la carrière (`CareerData.id`) — ≠ libellé. */
  careerId: string;
  /** La Classe dont les carrières s'offrent (`withClasse`) ; `null`, celles de toutes ; absente, celle de la carrière choisie, ou toutes. */
  classeOuverte?: string | null;
  ignoreRestrictions: boolean;
  /** Remplacer les Riverains par les CÔTIERS dans la table de tirage (MDG 39 l.9 : choix du joueur
   *  AVANT de lancer les dés) ; verrouillé dès qu'un jet de carrière est tombé (`withCoastalSwap`). */
  coastalSwap: boolean;
  /** Jets de carrière figés, dans l'ordre : le premier, les deux de plus, puis les relances libres. Chacun porte son
   *  second lancer s'il a été fait ; son offre se lit par `offreDuJet`. LDB 05 l.208-212 ; AA 10 l.5-9 */
  careerRolls: JetDeCarriere[];
  /** Dotations du Niveau 2 retenues au titre des jets de carrière gardés, par rang dans la liste du Niveau. CRB 013 l.11-15 */
  dotationsDuNiveauSuivant: number[];
  // 2bis) Options de création
  /** L'état de chaque option de création, par id ; ce qui s'en tient se dérive (`prisesDuBrouillon`). */
  options?: Record<string, OptionAuBrouillon>;
  // 3) Caractéristiques
  charMode: CharMode;
  /** Les faces des d10 tombés des dix 2d10, deux par Caractéristique dans l'ordre de `CHAR_KEYS`
   *  (`avecLaFaceDeCaracteristique`) : vide avant le geste « Tirer aux dés », vidé par la relance. LDB 06 l.21 */
  charFaces: readonly number[];
  /** Nombre de relances des dix 2d10 (0 = tirage initial ; >0 → bonus perdus, RAW LDB 06 l.25). */
  charRerolls: number;
  /** Réassignation : pour chaque Caractéristique, l'INDEX du jet (permutation de 0..9). */
  assignment: Record<CharKey, number>;
  /** Répartition manuelle de 100 Points (min 4 / max 18, LDB 06 l.25). */
  pointBuy: Record<CharKey, number>;
  /** Répartition sur les 3 Caractéristiques de carrière (`repartition(d, 'augmentation')`). LDB 06 l.143 ; CRB 014 l.11, l.15 */
  charAdvancesAlloc: Partial<Record<CharKey, number>>;
  fateSplit: { fate: number; resilience: number };
  // 4) Compétences & Talents
  /** Compétences d'espèce à +5 / +3 (LDB 06 l.168) — `ChoixDeCreation.speciesSkillAdvances`. */
  speciesPlus5: RefDesignee[];
  speciesPlus3: RefDesignee[];
  /** Les jets tombés de chaque tirage des Talents d'espèce, un par rang de relance, sous son adresse
   *  (`adresseDeCreation.especeTirage`, `avecLeJetDuTalent`). LDB 06 l.168 ; CRB 006 l.29 */
  jetsDesTalents: Record<AdresseDeCreation, number[]>;
  /** L'adresse et le rang de relance du Talent tiré abandonné pour chaque Compétence prise à sa place, par id
   *  (`withTalentAbandonne`) ; ce qui s'en tient se dérive (`echangesTenus`). VDM 20 l.18 */
  talentsAbandonnes?: Record<string, Pick<TirageDeTalentAFaire, 'adresse' | 'rang'>>;
  // 5) Possessions
  /** Les faces des d10 tombés de la bourse de départ, dans leur ordre (`draftWealth`), gardées au changement de carrière.
   *  LDB 06 l.258-264 ; CRB 016 l.15-21 */
  facesDeLaBourse: readonly number[];
  /** L'Entreprise de départ choisie (`withEntrepriseDeDepart`), son apport débité de la bourse tirée (`richesseDeDepart`).
   *  ADE3 06 l.20 */
  entrepriseDeDepart?: EntrepriseDeDepart;
  /** Le total naturel des dés de chaque dotation (`desDesDotations`), sous son adresse. LDB 06 l.236 */
  jetsDesDotations?: Record<AdresseDeCreation, number>;
  /** Les dés du plan de carrière qui porte le héros engagé au-delà de sa création (`jetsDuPlan`) : le porteur dont le plan
   *  tire les flux, et le total naturel de chaque jet, par sa clé. #7589 */
  desDuPlan?: { porteur: string; faces: Readonly<Record<string, number>> };
  // 6) Détails
  /** La race de la banque où le nom se tire et le rang tombé dans chacun de ses réservoirs (`banqueDeNoms`), dans leur
   *  ordre (`avecLesRangsDuNom`) : absent avant le geste. LDB 06 l.274-317 */
  jetsDuNom?: { race: string; rangs: readonly number[] };
  /** Le jet de chaque trait du physique tombé (`avecLeJetDuPhysique`) : absent avant le geste, qui pose une liste vide à un
   *  trait chiffré lancé un à un (`physiqueATirer`). LDB 06 l.385-452 */
  jetsDuPhysique?: Partial<JetsDuPhysique>;
  label: string;
  /** La Motivation choisie, id de `motivations.json`, vide tant qu'aucune ne l'est. LDB 06 l.115-127 */
  motivation: string;
  // 3bis) Signe astral (ADE II 18 — étape optionnelle, gated par la règle creation-signes-astraux)
  /** Signe astral choisi — `id` STABLE (≠ libellé) ; son `effet` est appliqué aux attributs de départ. */
  star?: string;
  /** Le signe TIRÉ (`id`, `avecLeJetDuSigne`). ADE II 18 l.9 */
  starRoll?: string;
  /** Le d100 tombé du signe tiré. ADE II 18 l.9 */
  starRollValue?: number;
  /** L'`id` de la rangée imprimée de l'ascendant et celle de chaque demeure céleste (`house`, id de `celestialHouses`).
   *  ADE II 20 l.86-108 */
  ascendant?: string;
  dwellings?: { house: string; sign: string }[];
  /** Le jet tombé de la prédiction de sa mort, à la table de son Talent (`destineeDuBrouillon`). LDB 10 l.313 ; CRB 021 l.203 */
  jetDeLaDestinee?: number;
  /** Apparence du héros d'un seul tenant ; l'espèce de rendu se dérive de `speciesId` (`createHero`). */
  apparence: Omit<Appearance, 'species'>;
  /** La variante d'espèce : absente tant qu'elle n'est pas tranchée, `null` pour aucune, sinon sa référence
   *  (`poseDeLaVariante`). #6003 */
  variante?: ReferenceDeVariante | null;
}

export function newDraft(seed: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  // Page blanche cérémonielle (arbitrage 2026-07-13) : aucune race/carrière pré-tirée — l'id vide
  // signifie « non choisi », la fiche vivante démarre grisée et se remplit choix par choix.
  return {
    procedure: regleActive('creation-5e', cat) ? '5e' : coeurDeLaPartie(cat),
    seed,
    speciesId: '',
    careerId: '',
    ignoreRestrictions: false,
    coastalSwap: false,
    careerRolls: [],
    dotationsDuNiveauSuivant: [],
    charMode: 'tire',
    charFaces: [],
    charRerolls: 0,
    assignment: tableTotale(CHAR_KEYS, (_k, indice) => indice),
    pointBuy: tableTotale(CHAR_KEYS, () => 10),
    charAdvancesAlloc: {},
    fateSplit: { fate: 0, resilience: 0 },
    speciesPlus5: [],
    speciesPlus3: [],
    speciesTalentChoices: {},
    randomSpecPicks: {},
    jetsDesTalents: {},
    facesDeLaBourse: [],
    specChoices: {},
    skillAdvances: {},
    sortsChoisis: [],
    label: '',
    motivation: '',
    apparence: { sex: 'M' },
  };
}

/** La Motivation du brouillon tirée de `hero`, vide quand son modèle ne l'ouvre pas (`ModeleDeProgression.motivation`). */
export function historiqueDuHeros(hero: Combatant): Pick<CreatorDraft, 'motivation'> {
  return { motivation: (modeleDe(hero).motivation && hero.motivation) || '' };
}

/**
 * Reconstruit un brouillon ÉDITABLE à partir d'un héros déjà construit, pour le rouvrir dans le
 * créateur. RECONSTRUCTION PARTIELLE (best-effort) : un `Combatant` ne retient PAS les tirages
 * figés ni les choix étape par étape (répartition des 40 Augmentations, talent de carrière choisi,
 * compétences d'espèce +5/+3, méthode de Caractéristiques, bonus de PX de création…). On récupère
 * ce qui est portable — espèce, carrière, identité, détails physiques, apparence — et on laisse le
 * reste aux défauts du créateur, à RE-VALIDER étape par étape. Préférer le `draft` sauvegardé du
 * roster quand il existe (round-trip sans perte) ; ce chemin est le repli (pré-tirés, imports,
 * héros d'avant cette fonctionnalité). */
export function draftFromHero(hero: Combatant, seed: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const d = newDraft(seed, cat);
  // `Combatant.species` est l'id LDB (rules) ; `appearance.species` est un id d'APPARENCE → on
  // reconstruit le brouillon depuis l'id rules, pas depuis l'apparence.
  const speciesId = hero.species ?? d.speciesId;
  const withSp = withSpecies(d, speciesId, cat);
  const withCa = hero.career ? withCareer(withSp, hero.career) : withSp;
  const { species: _espece, ...apparence } = hero.appearance ?? { species: undefined, ...d.apparence };
  return {
    ...withCa,
    speciesId,
    careerId: hero.career ?? withCa.careerId,
    label: hero.label ?? '',
    ...historiqueDuHeros(hero),
    age: hero.details?.age,
    height: hero.details?.height,
    yeux: hero.details?.yeux,
    cheveux: hero.details?.cheveux,
    star: hero.star,
    ascendant: hero.details?.ascendant,
    dwellings: hero.details?.dwellings,
    apparence,
  };
}

/** Les espèces que la procédure du brouillon offre, ouvertes par leur règle (`ouvertParSaRegle`), de la création
 *  (`horsDeLaCreation`) et admises par l'origine choisie (`admis`), dans l'ordre de leur donnée. LDB 04 l.91 ; CRB 006 l.5 */
export function especesOffertes(d: Pick<CreatorDraft, 'procedure' | 'admis'>, cat: Catalogue = catalogueDuProcessus()): SpeciesData[] {
  const { especes } = d.admis ?? {};
  const offertes = especesDeLaProcedure(d, cat);
  return especes ? offertes.filter((e) => especes.includes(e.id)) : offertes;
}
function especesDeLaProcedure(d: Pick<CreatorDraft, 'procedure'>, cat: Catalogue): SpeciesData[] {
  switch (MODELES_DE_PROGRESSION[d.procedure].especes.type) {
    case 'ldb': return collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation && ouvertParSaRegle(e, cat));
    case 'crb': return collectionDuCatalogue('especesCrb', cat).flatMap((e) => especeDuModele(d.procedure, e.id, cat) ?? []).filter((e) => !e.horsDeLaCreation && ouvertParSaRegle(e, cat));
  }
}
/** Les langues d'espèce du brouillon et leurs points. CRB 008 l.55 */
export function languesDEspece(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { refs: RefDesignee[]; points: number } {
  const especes = MODELES_DE_PROGRESSION[d.procedure].especes;
  switch (especes.type) {
    case 'ldb': return { refs: [], points: 0 };
    case 'crb': return { refs: entreeDe('especesCrb', d.speciesId, cat)?.langues ?? [], points: especes.pointsDesLangues };
  }
}
/** Les réserves de départ du brouillon : celles de l'espèce (Destin, Résilience et leurs points supplémentaires ; ou
 *  Destin et Fortune du CRB), vides quand la procédure ne les donne pas (`reservesDeLEspece`), plus la Fortune d'une
 *  espèce tirée gardée et le Destin d'Oh Fickle Fate. LDB 06 l.110 ; LDB 17 l.9 ; CRB 006 l.7, l.27 ; CRB 016 l.69 */
export function reservesDeDepart(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): ReservesDeDepart {
  const { progression, reservesDeLEspece } = procedureDe(d);
  const base: ReservesDeDepart = (() => {
    switch (MODELES_DE_PROGRESSION[d.procedure].especes.type) {
      case 'ldb': {
        const e = reservesDeLEspece ? draftSpecies(d, cat)?.fate : undefined;
        return { fate: (e?.fate ?? 0) + d.fateSplit.fate, resilience: (e?.resilience ?? 0) + d.fateSplit.resilience };
      }
      case 'crb': {
        const e = reservesDeLEspece ? entreeDe('especesCrb', d.speciesId, cat) : undefined;
        return { fate: e?.fate ?? 0, fortuneDeBase: e?.fortune ?? 0 };
      }
    }
  })();
  const champ = modeleDe({ progression }).reserves.baseDeLaFortune;
  const reserves: ReservesDeDepart = { ...base, fate: base.fate + ohFickleFate(d, cat) };
  reserves[champ] = (reserves[champ] ?? 0) + (gainDEspece(d).fortune ?? 0);
  return reserves;
}

/** Race du brouillon — `undefined` tant qu'aucune n'est choisie (page blanche, id vide). */
export const draftSpecies = (d: Pick<CreatorDraft, 'procedure' | 'speciesId'>, cat: Catalogue = catalogueDuProcessus()): EspeceDuModele | undefined => (d.speciesId ? especeDuModele(d.procedure, d.speciesId, cat) : undefined);
/** Les quotas de Compétences d'espèce du brouillon : ceux de sa procédure (LDB 06 l.168 ; CRB 008 l.59), plafonnés au
 *  nombre de Compétences de la liste de son espèce, les +5 d'abord. Plafond maison (lacune, règle voisine CRB 008 l.59),
 *  MyEdO/game#5216. */
export function quotasDEspece(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): QuotasDEspece {
  const { plus5, plus3 } = procedureDe(d).competencesDEspece;
  const n = draftSpecies(d, cat)?.skills.length ?? plus5 + plus3;
  return { plus5: Math.min(plus5, n), plus3: Math.min(plus3, Math.max(0, n - plus5)) };
}
/** Porteur d'arme du brouillon : celui de sa race (`porteurDeLEspece`), sans Taille ni Groupe sans race (Moyenne,
 *  `effectiveSize`). */
export const draftPorteur = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): PorteurDArme => {
  const sp = draftSpecies(d, cat);
  return sp ? porteurDeLEspece(sp, cat) : {};
};
/** Les Niveaux de la carrière du brouillon, tels que les offre son espèce (`ligneDuHeros`). */
const ligneDuBrouillon = (d: CreatorDraft, cat: Catalogue): readonly NiveauDeCarriere[] => ligneDuHeros({ species: d.speciesId }, d.careerId, cat);
/** Le niveau `niveau` de la carrière du brouillon, le premier par défaut. */
export const draftLevel = (d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): NiveauDeCarriere | undefined =>
  ligneDuBrouillon(d, cat).find((l) => l.niveau === niveau);
/** Caractéristiques de carrière du Niveau 1 (clés `CharKey` stables) sur lesquelles se répartissent
 *  les 5 Augmentations gratuites de création (LDB 06 l.143). La donnée EST déjà en `CharKey`
 *  (« CT », « F »… ; cf. le champ characteristics de NiveauDeCarriere). SOURCE UNIQUE
 *  partagée par la grille d'allocation et `validateStep` (plus de re-dérivation divergente). */
export const careerCharKeys = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CharKey[] => {
  const niveau = draftLevel(d, 1, cat);
  const sp = draftSpecies(d, cat);
  const caracs = sp ? caracteristiquesDeLEspece(sp) : CHAR_KEYS;
  return niveau ? availableChars([niveau], 1).filter((k) => caracs.includes(k)) : [];
};

// ── 1) Espèce ──

/** Les espèces offertes au brouillon `d` (`especesOffertes`) que la faction qu'il rejoint admet (`admetLEspece`).
 *  MyEdO/game#5215 */
export const especesAdmises = (d: Pick<CreatorDraft, 'procedure' | 'faction'>, cat: Catalogue = catalogueDuProcessus()): SpeciesData[] =>
  especesOffertes(d, cat).filter((s) => admetLEspece(d.faction, s.id, cat));

/** Les espèces admises du brouillon `d` (`especesAdmises`) qui offrent la carrière `carriere` (`carrieresOffertes`).
 *  CRB 006 l.5-17 ; CRB 013 l.7-9 */
export function especesQuiOffrent(d: CreatorDraft, carriere: string, cat: Catalogue = catalogueDuProcessus()): SpeciesData[] {
  return especesAdmises(d, cat).filter((s) => carrieresOffertes(withSpecies(d, s.id, cat), cat).some((c) => c.id === carriere));
}

/** `d`, la recrue de la carrière `carriere` : sa carrière posée d'abord, son espèce tirée parmi celles qui l'offrent
 *  (`rangeesDuTirageDEspece`). Le siège qui crée son héros tire le Tableau entier. LDB 04 l.91 ; CRB 013 l.7-9 */
export const recrueDeLaCarriere = (d: CreatorDraft, carriere: string): CreatorDraft => ({ ...withCareer(d, carriere), especeParLaCarriere: true });

/** L'espèce de `d` se tire-t-elle sur le Tableau des Races aléatoires entier : ni recrue d'une carrière
 *  (`especeParLaCarriere`), ni entrant d'une faction qui ferme une espèce offerte (`especesAdmises`). */
export const tirageEntier = (d: CreatorDraft, cat: Catalogue): boolean =>
  !d.especeParLaCarriere && especesAdmises(d, cat).length === especesOffertes(d, cat).length;

/** Les rangées que tire l'espèce de `d` : le Tableau des Races aléatoires de ses espèces offertes ; hors du tirage entier
 *  (`tirageEntier`), restreint aux espèces que sa faction admet, et qui offrent sa carrière à la recrue d'une carrière
 *  (`rangeesAdmissibles`), vide si aucune.
 *  LDB 04 l.91 ; CRB 006 l.5-17 ; CRB 013 l.7-9 */
export function rangeesDuTirageDEspece(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RangeeDeRaces[] {
  const offertes = especesOffertes(d, cat);
  if (tirageEntier(d, cat)) return randomSpeciesTable(offertes, cat).entries;
  const admises = d.especeParLaCarriere ? especesQuiOffrent(d, d.careerId, cat) : especesAdmises(d, cat);
  return rangeesAdmissibles(offertes, new Set(admises.map((s) => s.id)), cat);
}

/** `d` au jet `jet` du tirage de son espèce (`rangeesDuTirageDEspece`) : la rangée atteinte, figée (`speciesRoll`), et
 *  son espèce nominale choisie, que le joueur peut changer pour une autre de la rangée. LDB 04 l.91 ; ADE I 15 l.228 */
export function avecLeJetDEspece(d: CreatorDraft, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { ids } = findTableEntry(rangeesDuTirageDEspece(d, cat), jet);
  return withSpecies({ ...d, speciesRoll: { roll: jet, ids } }, ids[0], cat);
}

/** L'espèce choisie est-elle de la rangée tirée ? LDB 04 l.91 ; CRB 006 l.7 */
const especeTireeGardee = (d: CreatorDraft): boolean => !!d.speciesRoll && d.speciesRoll.ids.includes(d.speciesId);
/** Le gain du tirage d'espèce, tant que l'espèce choisie est de la rangée tirée. LDB 04 l.91 ; CRB 006 l.7 */
export const gainDEspece = (d: CreatorDraft): Gain => (especeTireeGardee(d) ? procedureDe(d).especeAcceptee : {});
export const speciesXp = (d: CreatorDraft): number => gainDEspece(d).px ?? 0;

/** Choix par adresse (`adresseDeCreation`) privés des adresses que `ecartee` désigne (`deFamille`, `tirageSous`). */
function horsAdresses<V>(parAdresse: Record<AdresseDeCreation, V>, ecartee: (cle: string) => boolean): Record<AdresseDeCreation, V> {
  return Object.fromEntries(Object.entries(parAdresse).filter(([a]) => !ecartee(a)));
}
/** Choix par adresse privés de l'adresse `adresse`. */
function sansAdresse<V>(parAdresse: Record<AdresseDeCreation, V>, adresse: AdresseDeCreation): Record<AdresseDeCreation, V> {
  return Object.fromEntries(Object.entries(parAdresse).filter(([a]) => a !== adresse));
}

export function withSpecies(d: CreatorDraft, id: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (id === d.speciesId) return d;
  // Changer d'espèce invalide les choix dépendants (compétences/talents d'espèce, carrière tirée, dotations offertes
  // au porteur de l'espèce, `draftPorteur`, variante), les jets de ses Talents compris ; changer de race (`refChar`)
  // invalide aussi le physique, ses jets et ceux du nom, tirés aux tables de la race ; le nom écrit reste.
  const { variante: _variante, ...sansVariante } = sansLesRangees(d, cat);
  const memeRace = draftSpecies(d, cat)?.refChar.id === draftSpecies({ ...d, speciesId: id }, cat)?.refChar.id;
  return {
    ...sansVariante,
    speciesId: id,
    classeOuverte: undefined,
    speciesPlus5: [],
    speciesPlus3: [],
    speciesTalentChoices: {},
    randomSpecPicks: {},
    jetsDesTalents: {},
    talentsAbandonnes: undefined,
    specChoices: horsAdresses(d.specChoices, (a) => deFamille(a, 'espece', 'ajout', 'option')),
    sortsChoisis: [],

    careerRolls: [],
    trappingChoices: {},
    ...(!memeRace && { jetsDuNom: undefined, age: undefined, height: undefined, yeux: undefined, cheveux: undefined, jetsDuPhysique: undefined }),
  };
}

// ── 1bis) Variante d'espèce ──
/** Les variantes que l'espèce du brouillon offre (`variantesDeLEspece`) ; aucune sans espèce. #6003 */
export function variantesOffertes(d: Pick<CreatorDraft, 'procedure' | 'speciesId'>, cat: Catalogue = catalogueDuProcessus()): TraitPose[] {
  const sp = draftSpecies(d, cat);
  return sp ? variantesDeLEspece(sp, cat) : [];
}

/** La variante offerte de clé `facultatif` (`cleDuTrait`) posée au brouillon, ou aucune (`null`) ; la mutation d'un Trait
 *  de mutation reste à tirer (étape de la création, `creationEnCours.ts`). Une clé hors de `variantesOffertes` rend le
 *  brouillon INCHANGÉ. LDB 85 l.245 ; #6003 ; #6048 */
export function withVariante(d: CreatorDraft, facultatif: string | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (facultatif === null) return { ...d, variante: null };
  return variantesOffertes(d, cat).some((o) => cleDuTrait(o) === facultatif) ? { ...d, variante: { facultatif } } : d;
}

/** La variante du brouillon remise à trancher, pendant que son tirage tombe (étape de la création, `creationEnCours.ts`).
 *  #6048 */
export function varianteATirer(d: CreatorDraft): CreatorDraft {
  const { variante: _variante, ...reste } = d;
  return reste;
}

// ── 2) Carrière ──
/** Le remplacement d'une portion de la colonne (MDG 39 l.9) s'offre-t-il à cette espèce ? Oui si une
 *  portion porte sa colonne. */
export const coastalSwapAvailable = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): boolean => {
  const col = draftSpecies(d, cat)?.refCareer?.id;
  return col !== undefined && portionDeLaColonne(col, cat) !== undefined;
};

/** Les carrières de l'espèce du brouillon (`careersForSpecies`) : celles qui lui sont ouvertes, toutes celles qu'ouvre leur
 *  règle sans le filtre de race, hors celles qui en prolongent une autre (#7492) ou que sa faction ferme
 *  (`carriereDeLaFaction`) ; aucune sans espèce. */
export function carrieresDeLEspece(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CareerData[] {
  const sp = draftSpecies(d, cat);
  if (!sp) return [];
  return careersForSpecies(sp, d.ignoreRestrictions, cat).filter((c) => !c.prolonge && carriereDeLaFaction(c, d.faction));
}

/** Les carrières offertes au choix du brouillon : celles de son espèce (`carrieresDeLEspece`) qu'admet l'origine choisie
 *  (`admis`). Le jet de carrière lit la table (`avecLeJetDeCarriere`). */
export function carrieresOffertes(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CareerData[] {
  const { carrieres } = d.admis ?? {};
  const siennes = carrieresDeLEspece(d, cat);
  return carrieres ? siennes.filter((c) => carrieres.includes(c.id)) : siennes;
}

/** Bascule Riverains ↔ Côtiers (MDG 39 l.9 : « avant de lancer les dés ») — VERROUILLÉE dès qu'un
 *  jet existe (`careerRolls` non vide) : sans cette garde, cocher/décocher effaçait les jets et
 *  offrait une relance GRATUITE illimitée (contourne la limite RAW des 2 relances + l'économie de
 *  PX, #393 correctif utilisateur). Garde posée ICI (pas seulement côté UI désactivée) — aucun
 *  appelant ne peut la contourner. Se réactive seulement quand les jets sont vides (choix libre, ou
 *  un futur reset d'étape explicite). */
export function withCoastalSwap(d: CreatorDraft, coastalSwap: boolean): CreatorDraft {
  if (coastalSwap === d.coastalSwap) return d;
  if (d.careerRolls.length > 0) return d;
  return { ...d, coastalSwap, careerRolls: [] };
}

/** Lève ou rétablit le filtre des carrières par espèce (`carrieresOffertes`). */
export function withIgnoreRestrictions(d: CreatorDraft, ignoreRestrictions: boolean): CreatorDraft {
  return ignoreRestrictions === d.ignoreRestrictions ? d : { ...d, ignoreRestrictions };
}

/** Nombre de jets de carrière à bonus : le premier, puis les deux de plus. LDB 05 l.210-211 */
const JETS_DE_CARRIERE_A_BONUS = 3;
/** Le brouillon `d` et son `jet` de carrière (`carriereAuJet`, sa colonne avec ou sans les Côtiers) : le premier engage
 *  sa carrière, les deux de plus s'offrent au choix, une relance libre engage la sienne. LDB 05 l.210-212 ; MDG 39 l.9 */
export function avecLeJetDeCarriere(d: CreatorDraft, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = garanti(draftSpecies(d, cat), d.seed, 'espèce du jet de carrière');
  const r = carriereAuJet(sp, d.coastalSwap, jet, cat);
  const careerRolls = [...d.careerRolls, r];
  // LDB 05 l.211
  if (careerRolls.length > 1 && careerRolls.length <= JETS_DE_CARRIERE_A_BONUS) return { ...d, careerRolls };
  // CRB 013 l.9-13
  return withCareer({ ...d, careerRolls }, offreDuJet(sp, r, cat)[0]);
}
/** La variante de la carrière du jet `i` de `d` que son second lancer tirerait (`varianteDe`) : aucune si ce jet l'a
 *  déjà fait, ou si sa carrière n'en a pas pour l'espèce. AA 10 l.5-9 ; VDM 14 l.17-19 */
export function varianteDuJet(d: CreatorDraft, i: number, cat: Catalogue = catalogueDuProcessus()) {
  const sp = draftSpecies(d, cat);
  const jet = d.careerRolls[i];
  return sp && jet && !jet.second ? varianteDe(jet.id, sp, cat) : undefined;
}
/** Le brouillon `d` et le second lancer `jet` de son jet de carrière `i` (`varianteAuJet`) : il engage, sa carrière
 *  devient celle du brouillon ; aucun sans variante à tirer (`varianteDuJet`). AA 10 l.5-9 ; VDM 14 l.17-19 */
export function avecLeSecondLancer(d: CreatorDraft, i: number, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = draftSpecies(d, cat);
  const variante = varianteDuJet(d, i, cat);
  if (!sp || !variante) return d;
  const tire = { ...d.careerRolls[i], second: varianteAuJet(variante, jet) };
  return withCareer({ ...d, careerRolls: d.careerRolls.map((r, k) => (k === i ? tire : r)) }, offreDuJet(sp, tire, cat)[0]);
}
/** Le jet de carrière gardé qui vaut un gain : le premier, ou l'un des trois premiers ; `null` sinon. LDB 05 l.210-212 ;
 *  CRB 013 l.11-13 */
function tirageDeCarriereGarde(d: CreatorDraft, cat: Catalogue): 'premier' | 'troisJets' | null {
  const sp = draftSpecies(d, cat);
  const n = d.careerRolls.length;
  if (!sp || n > JETS_DE_CARRIERE_A_BONUS) return null;
  // AA 24 l.25
  const borne = entreeDe('careers', d.careerId, cat)?.talentALaPlaceDe;
  const borneTenue = !borne || d.careerTalent?.id !== borne.id || poolDuJoker('talent', borne, cat).includes(d.careerTalent.spec ?? '');
  const offert = d.careerRolls.some((r) => {
    const offre = offreDuJet(sp, r, cat);
    return offre[0] === d.careerId || (borneTenue && offre.includes(d.careerId));
  });
  if (n === 1 && offert) return 'premier';
  if (n === JETS_DE_CARRIERE_A_BONUS && offert) return 'troisJets';
  return null;
}
/** La carrière du brouillon, gardée à la place de celle que ses jets donnent et qui borne son culte
 *  (`talentALaPlaceDe`) ; `undefined` sinon. AA 24 l.25 */
function culteDeLaSubstitution(d: CreatorDraft, cat: Catalogue): string | undefined {
  const sp = draftSpecies(d, cat);
  const tiree = !!sp && d.careerRolls.some((r) => offreDuJet(sp, r, cat)[0] === d.careerId);
  return !tiree && tirageDeCarriereGarde(d, cat) && entreeDe('careers', d.careerId, cat)?.talentALaPlaceDe ? d.careerId ?? undefined : undefined;
}
/** Le gain du jet de carrière gardé. LDB 05 l.210-212 ; CRB 013 l.11-13 */
export function gainDeCarriere(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Gain {
  const garde = tirageDeCarriereGarde(d, cat);
  return garde ? procedureDe(d).carriere[garde] : {};
}
export const careerXp = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number => gainDeCarriere(d, cat).px ?? 0;
/** Le gain qu'offre le prochain jet de carrière : le 1ᵉʳ, les deux de plus, puis aucun pour la relance libre.
 *  LDB 05 l.210-212 ; CRB 013 l.11-13 */
export function gainDuProchainJet(d: CreatorDraft): Gain {
  if (d.careerRolls.length >= JETS_DE_CARRIERE_A_BONUS) return {};
  return procedureDe(d).carriere[d.careerRolls.length === 0 ? 'premier' : 'troisJets'];
}

/** Les dotations du Niveau 2 de la carrière du brouillon, au choix d'un jet de carrière gardé. CRB 013 l.11-13 */
export const dotationsDuNiveauSuivantOffertes = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): readonly TrappingRef[] =>
  ligneDuBrouillon(d, cat).find((l) => l.niveau === 2)?.trappings ?? [];
/** Retient ou rend la dotation du Niveau 2 de rang `i` : retenue, elle se rend avec ses choix et ses totaux de dés, et ceux
 *  des dotations retenues après elle passent à leur nouvelle adresse (`adresseDeCreation.dotation`) ; sinon elle se
 *  retient tant que le gain du jet de carrière gardé a de la place — au-delà, le brouillon est INCHANGÉ. CRB 013 l.11-15 */
export function withDotationDuNiveauSuivant(d: CreatorDraft, i: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (d.dotationsDuNiveauSuivant.includes(i)) {
    const racines = dotationsDuBrouillon(d, cat).map((_ref, n) => adresseDeCreation.dotation([n]));
    const rendue = racines.length - d.dotationsDuNiveauSuivant.length + d.dotationsDuNiveauSuivant.indexOf(i);
    const readressees = <V>(parAdresse: Record<AdresseDeCreation, V>): Record<AdresseDeCreation, V> => Object.fromEntries(Object.entries(parAdresse).flatMap(([a, v]) => {
      const n = racines.findIndex((r) => a === r || a.startsWith(`${r}.`));
      if (n < 0 || n === rendue) return [];
      return [[n < rendue ? a : racines[n - 1] + a.slice(racines[n].length), v]];
    }));
    return {
      ...d,
      dotationsDuNiveauSuivant: d.dotationsDuNiveauSuivant.filter((x) => x !== i),
      trappingChoices: d.trappingChoices && readressees(d.trappingChoices),
      jetsDesDotations: d.jetsDesDotations && readressees(d.jetsDesDotations),
    };
  }
  if (!dotationsDuNiveauSuivantOffertes(d, cat)[i] || d.dotationsDuNiveauSuivant.length >= (gainDeCarriere(d, cat).dotations ?? 0)) return d;
  return { ...d, dotationsDuNiveauSuivant: [...d.dotationsDuNiveauSuivant, i] };
}
/** Ouvre les carrières de la Classe `id`, `null` de toutes ; la carrière choisie le reste jusqu'à ce qu'une autre soit choisie. */
export const withClasse = (d: CreatorDraft, id: string | null): CreatorDraft => ({ ...d, classeOuverte: id });
export function withCareer(d: CreatorDraft, id: string): CreatorDraft {
  if (id === d.careerId) return d.classeOuverte === undefined ? d : { ...d, classeOuverte: undefined };
  return {
    ...d,
    careerId: id,
    classeOuverte: undefined,
    dotationsDuNiveauSuivant: [],
    skillAdvances: {},
    specChoices: horsAdresses(d.specChoices, (a) => deFamille(a, 'carriere', 'ajout')),
    careerTalent: undefined,
    sortsChoisis: [],
    charAdvancesAlloc: {},
    trappingChoices: {},
    jetsDesDotations: undefined,
    desDuPlan: undefined,
  };
}

// ── 2bis) Options de création ──
interface OptionDuBrouillon { readonly option: OptionDeCreation; readonly seuil: number | null }
const optionsRetenues = memoParIdentite((_cat: Catalogue) => new Map<string, readonly OptionDuBrouillon[]>());
/** Les options de création que le brouillon offre, dans l'ordre de leur donnée, chacune son seuil d'accès (`null` : elle
 *  se choisit) ; aucune sans espèce ; retenues par procédure, espèce et carrière. */
export function optionsDuBrouillon(d: Pick<CreatorDraft, 'procedure' | 'speciesId' | 'careerId'>, cat: Catalogue = catalogueDuProcessus()): readonly OptionDuBrouillon[] {
  if (!draftSpecies(d, cat) || !collectionDuCatalogue('optionsDeCreation', cat).length) return [];
  const retenues = optionsRetenues(cat), cle = `${d.procedure}|${d.speciesId}|${d.careerId}`;
  let offertes = retenues.get(cle);
  if (!offertes) {
    const sujet = sujetDesOptions(d, cat);
    retenues.set(cle, offertes = optionsOffertes(sujet, cat).map((option) => ({ option, seuil: seuilDAcces(option, sujet, cat) })));
  }
  return offertes;
}

/** L'option de seuil `seuil` s'ouvre-t-elle à son état `etat` ? HEPG 19 l.13 */
export const accesOuvert = (seuil: number | null, etat: OptionAuBrouillon | undefined): boolean => seuil === null || (etat?.jet !== undefined && etat.jet <= seuil);

/** Les options que le brouillon tient : offertes, ouvertes, une rangée choisie. */
export function prisesDuBrouillon(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): PriseDOption[] {
  if (!Object.values(d.options ?? {}).some((o) => o.rangee)) return [];
  return optionsDuBrouillon(d, cat).flatMap(({ option, seuil }) => {
    const etat = d.options?.[option.id];
    const rangee = option.rangees.find((r) => r.id === etat?.rangee);
    return rangee && accesOuvert(seuil, etat) ? [{ option, rangee, ...(etat?.mutation && { mutation: etat.mutation }) }] : [];
  });
}

/** L'état de l'option `id` du brouillon changé de `patch`. */
const avecLOption = (d: CreatorDraft, id: string, patch: Partial<OptionAuBrouillon>): CreatorDraft => ({ ...d, options: { ...d.options, [id]: { ...d.options?.[id], ...patch } } });

/** Le brouillon `d` au jet d'accès `jet` de l'option `id`. HEPG 19 l.13 */
export const avecLeJetDAcces = (d: CreatorDraft, id: string, jet: number): CreatorDraft => avecLOption(d, id, { jet });
/** Le brouillon `d` à la mutation tombée `mutation` de l'option `id`. HEPG 19 l.27 */
export const avecLaMutationDOption = (d: CreatorDraft, id: string, mutation: string): CreatorDraft => avecLOption(d, id, { mutation });

/** L'âge que les options prises de `d` ont posé se retire, avec son jet. */
const sansLAgeDOption = (d: CreatorDraft, cat: Catalogue): CreatorDraft =>
  (ageDesOptions(prisesDuBrouillon(d, cat)) ? { ...d, age: undefined, height: undefined, yeux: undefined, cheveux: undefined, jetsDuPhysique: undefined } : d);

/** Le brouillon `d` sans aucune rangée choisie ni Carrière vécue : ce qui est tombé (jet d'accès, mutation) reste. */
function sansLesRangees(d: CreatorDraft, cat: Catalogue): CreatorDraft {
  if (!d.options) return d;
  return { ...sansLAgeDOption(d, cat), options: Object.fromEntries(Object.entries(d.options).map(([id, { jet, mutation }]) => [id, { ...(jet !== undefined && { jet }), ...(mutation && { mutation }) }])) };
}

/** Prend la rangée `rangee` de l'option `id`, ou la rend (`null`) : l'âge et la répartition de Destin et de Résilience que
 *  l'ancienne tenait se vident, comme l'utilisation des Talents octroyés ; un âge sans dé part de sa borne basse. Une rangée que
 *  le brouillon n'offre pas le laisse INCHANGÉ. DPG 19 l.99 ; HEPG 20 l.9-26 */
export function withOption(d: CreatorDraft, id: string, rangee: string | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const offerte = optionsDuBrouillon(d, cat).find((o) => o.option.id === id);
  if (!offerte || !accesOuvert(offerte.seuil, d.options?.[id]) || (rangee !== null && !offerte.option.rangees.some((r) => r.id === rangee))) return d;
  if ((d.options?.[id]?.rangee ?? null) === rangee) return d;
  const { rangee: _rangee, ...etat } = d.options?.[id] ?? {};
  const pose: CreatorDraft = {
    ...sansLAgeDOption(d, cat),
    options: { ...d.options, [id]: { ...etat, ...(rangee !== null && { rangee }) } },
    specChoices: horsAdresses(d.specChoices, (a) => deFamille(a, 'option')),
  };
  const age = ageDesOptions(prisesDuBrouillon(pose, cat));
  const { total, quota } = repartition(pose, 'destin', cat);
  return {
    ...pose,
    ...(age && { age: age.de ? undefined : age.min, height: undefined, yeux: undefined, cheveux: undefined, jetsDuPhysique: undefined }),
    ...(total > quota && { fateSplit: { fate: 0, resilience: 0 } }),
  };
}

/** Une rangée vécue du brouillon dont l'option donne des Augmentations : sa Carrière et le nombre de points qu'elle vaut.
 *  HEPG 20 l.9 */
export interface RangeeVecue { option: OptionDeCreation; rangee: RangeeDOption; carriere: CarriereVecue; ligne: readonly NiveauDeCarriere[]; quota: number; parCompetence: number }

/** Les rangées vécues qui donnent des Augmentations, dans l'ordre de l'option. HEPG 20 l.9 */
export function rangeesVecuesDuBrouillon(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RangeeVecue[] {
  const sp = draftSpecies(d, cat);
  return prisesDuBrouillon(d, cat).flatMap((prise) => {
    const { augmentations } = prise.option;
    return !sp || !augmentations ? [] : rangeesVecues(prise).map((rangee) => {
      const carriere = d.options?.[prise.option.id]?.vecues?.[rangee.id] ?? { skillAdvances: {}, specChoices: {} };
      const tiree = !!carriere.jet && !!carriere.careerId && offreDuJet(sp, carriere.jet, cat).includes(carriere.careerId);
      return { option: prise.option, rangee, carriere, ligne: ligneDuHeros({ species: d.speciesId }, carriere.careerId ?? '', cat), quota: tiree ? augmentations.tiree : augmentations.choisie, parCompetence: augmentations.parCompetence };
    });
  });
}
const rangeeVecue = (d: CreatorDraft, option: string, rangee: string, cat: Catalogue): RangeeVecue | undefined =>
  rangeesVecuesDuBrouillon(d, cat).find((v) => v.option.id === option && v.rangee.id === rangee);

/** La Carrière `carriere` de la rangée vécue `rangee` de l'option `option` écrite au brouillon. */
const avecLaCarriereVecue = (d: CreatorDraft, option: string, rangee: string, carriere: CarriereVecue): CreatorDraft =>
  avecLOption(d, option, { vecues: { ...d.options?.[option]?.vecues, [rangee]: carriere } });

/** Choisit la Carrière `id` de la rangée vécue `rangee` ; en changer vide ses points. HEPG 20 l.9 */
export function withCarriereVecue(d: CreatorDraft, option: string, rangee: string, id: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const v = rangeeVecue(d, option, rangee, cat);
  return !v || v.carriere.careerId === id ? d : avecLaCarriereVecue(d, option, rangee, { ...(v.carriere.jet && { jet: v.carriere.jet }), careerId: id, skillAdvances: {}, specChoices: {} });
}
/** Le brouillon `d` au jet de carrière `jet` de la rangée vécue `rangee` (`carriereAuJet`), qui engage sa carrière.
 *  HEPG 20 l.9 ; LDB 05 l.210 */
export function avecLeJetDeCarriereVecue(d: CreatorDraft, option: string, rangee: string, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = garanti(draftSpecies(d, cat), d.seed, 'espèce du jet de carrière');
  const r = carriereAuJet(sp, d.coastalSwap, jet, cat);
  return avecLaCarriereVecue(d, option, rangee, { jet: r, careerId: offreDuJet(sp, r, cat)[0], skillAdvances: {}, specChoices: {} });
}
/** Les Compétences du premier Niveau de la Carrière d'une rangée vécue. HEPG 20 l.9 */
export const competencesVecues = ({ carriere, ligne }: Pick<RangeeVecue, 'carriere' | 'ligne'>, cat: Catalogue = catalogueDuProcessus()): CompetenceDeCarriere[] =>
  competencesDeCarriere(ligne.find((l) => l.niveau === 1), { talents: [], skills: [] } as unknown as Combatant, carriere.specChoices, cat);
/** Les points posés aux Compétences désignées des Carrières vécues du brouillon. HEPG 20 l.9 */
const augmentationsVecues = (d: CreatorDraft, cat: Catalogue): { ref: RefDesignee; n: number }[] =>
  rangeesVecuesDuBrouillon(d, cat).flatMap((v) => competencesVecues(v, cat).flatMap((c) => {
    const n = v.carriere.skillAdvances[c.cle];
    return c.designee && n ? [{ ref: c.designee, n }] : [];
  }));
/** La spécialisation `spec` du joker à `adresse` de la Carrière de la rangée vécue `rangee` ; ses points le suivent. LDB 09 l.40 */
export function withSpecVecue(d: CreatorDraft, option: string, rangee: string, adresse: AdresseDeCreation, spec: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const v = rangeeVecue(d, option, rangee, cat);
  const avant = v && competencesVecues(v, cat).find((c) => c.adresse === adresse);
  if (!v || !avant) return d;
  const specChoices = { ...v.carriere.specChoices, [adresse]: spec };
  const apres = garanti(competencesVecues({ ligne: v.ligne, carriere: { ...v.carriere, specChoices } }, cat).find((c) => c.adresse === adresse), adresse, 'Compétence de la Carrière vécue');
  const { [avant.cle]: n = 0, ...autres } = v.carriere.skillAdvances;
  return avecLaCarriereVecue(d, option, rangee, { ...v.carriere, specChoices, skillAdvances: n ? { ...autres, [apres.cle]: Math.min(v.parCompetence, (autres[apres.cle] ?? 0) + n) } : autres });
}
/** La table de la mutation que l'option `id` prise attend encore. HEPG 19 l.27 */
export function mutationDOptionATirer(d: CreatorDraft, id: string, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const prise = prisesDuBrouillon(d, cat).find((p) => p.option.id === id);
  return prise && !prise.mutation ? tableDeMutation(prise) : undefined;
}

// ── 3) Caractéristiques ──
/** Les d10 des dix 2d10, deux par Caractéristique. LDB 06 l.21 */
const FACES_DES_CARACTERISTIQUES = 2 * CHAR_KEYS.length;
/** Les dix 2d10 sont tombés (`charFaces` complet). LDB 06 l.21 */
export const caracteristiquesTirees = (d: CreatorDraft): boolean => d.charFaces.length === FACES_DES_CARACTERISTIQUES;
/** Le brouillon `d` à la face `face` du d10 suivant des dix 2d10 ; inchangé une fois les vingt tombées. LDB 06 l.21 */
export const avecLaFaceDeCaracteristique = (d: CreatorDraft, face: number): CreatorDraft =>
  caracteristiquesTirees(d) ? d : { ...d, charFaces: [...d.charFaces, face] };
/** Les dix 2d10 tombés, en paires [d10, d10] dans l'ordre de `CHAR_KEYS` ; aucune avant la vingtième face. */
export function charRollPairs(d: CreatorDraft): [number, number][] {
  if (!caracteristiquesTirees(d)) return [];
  return CHAR_KEYS.map((_k, i) => [d.charFaces[2 * i]!, d.charFaces[2 * i + 1]!]);
}
/** Le jet `paire` lu par la Caractéristique de base d'espèce `base` sous la procédure du brouillon (`variationDEspece`,
 *  ses d10 dans l'ordre de la paire) : le résultat de dé qu'elle en lit et la part fixe qui s'y ajoute. LDB 77 l.107 ;
 *  CRB 102 l.19 */
export function jetLu(d: CreatorDraft, base: number, paire: readonly [number, number]): TirageDeCaracteristique {
  const { des, fixe } = variationDEspece(base, d.procedure);
  return { jet: paire.slice(0, des).reduce((s, face) => s + face, 0), fixe };
}
/** Caractéristiques AVANT Augmentations gratuites et talents (base d'espèce incluse). Un jet, gardé ou réassigné, se
 *  lit sous la procédure du brouillon (`jetLu`). Une Caractéristique inexistante vaut 0 sans jet ni Point, son jet
 *  réassigné écarté ; un total négatif est ramené à 0 sous la règle `creation-plancher-des-caracteristiques`.
 *  LDB 06 l.21-25 ; LDB 77 l.107 ; CRB 014 l.5, l.15, l.17 ; CRB 102 l.19 */
export function draftChars(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Characteristics {
  const sp = draftSpecies(d, cat);
  const paires = charRollPairs(d);
  const out = {} as Characteristics;
  if (!sp) { for (const k of CHAR_KEYS) out[k] = 0; return out; } // page blanche : aucune base d'espèce
  const plancher = regle('creation-plancher-des-caracteristiques', cat);
  for (let i = 0; i < CHAR_KEYS.length; i++) {
    const k = CHAR_KEYS[i];
    const base = baseDEspece(sp, k);
    if (base === null) { out[k] = 0; continue; }
    const paire = paires[d.charMode === 'reassigne' ? d.assignment[k] : i];
    const lu = paire && jetLu(d, base, paire);
    const total = d.charMode === 'repartition' ? base + d.pointBuy[k] : lu ? lu.jet + lu.fixe : base;
    out[k] = plancher ? Math.max(0, total) : total;
  }
  return out;
}
/** Les Caractéristiques que portent les 100 Points, celles de l'espèce, et leur total : 100, moins
 *  `creation-points-caracteristique-inexistante` par Caractéristique inexistante. LDB 06 l.25 ; CRB 014 l.15, l.17 */
export function pointsARepartir(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): PointsARepartir {
  const sp = draftSpecies(d, cat);
  const cles = sp ? caracteristiquesDeLEspece(sp) : CHAR_KEYS;
  return { cles, total: POINT_BUY_TOTAL - regle('creation-points-caracteristique-inexistante', cat) * (CHAR_KEYS.length - cles.length) };
}
/** La méthode des Caractéristiques tenue au regard de ses gains : les jets gardés ou réassignés tant qu'ils sont tirés
 *  sans relance, sinon `autre` ; `null` sur une page blanche. LDB 06 l.21-25 ; CRB 014 l.5-17 */
function methodeTenue(d: CreatorDraft, cat: Catalogue, tirees: boolean): MethodeTenue | null {
  if (!draftSpecies(d, cat)) return null;
  if (d.charMode === 'repartition' || d.charRerolls > 0) return 'autre';
  return tirees ? d.charMode : null;
}
/** Le gain de la méthode des Caractéristiques tenue. LDB 06 l.21-25 ; CRB 014 l.11, l.15, l.17 */
export function gainDesCaracteristiques(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Gain {
  const m = methodeTenue(d, cat, caracteristiquesTirees(d));
  return m ? procedureDe(d).caracteristiques.methodes[m] : {};
}
export const charsXp = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number => gainDesCaracteristiques(d, cat).px ?? 0;
/** Le gain qu'offre la méthode `mode` une fois les dix jets tirés. LDB 06 l.21-25 ; CRB 014 l.5-17 */
export function gainDeLaMethode(d: CreatorDraft, mode: CharMode, cat: Catalogue = catalogueDuProcessus()): Gain {
  const m = methodeTenue({ ...d, charMode: mode }, cat, true);
  return m ? procedureDe(d).caracteristiques.methodes[m] : {};
}

/** Le Destin d'Oh Fickle Fate : l'espèce, la carrière et les Caractéristiques ont gardé leur premier tirage. CRB 016 l.69 */
export function ohFickleFate(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number {
  const { destin, methodes } = procedureDe(d).ohFickleFate;
  const m = methodeTenue(d, cat, caracteristiquesTirees(d));
  return especeTireeGardee(d) && tirageDeCarriereGarde(d, cat) === 'premier' && m !== null && methodes.includes(m) ? destin : 0;
}
/** Relance les dix 2d10 : leurs faces s'effacent, que la porte fait retomber. LDB 06 l.25 */
export const caracteristiquesARelancer = (d: CreatorDraft): CreatorDraft => ({ ...d, charRerolls: d.charRerolls + 1, charFaces: [] });
/** Le brouillon d'un PNJ `d`, important ou non ; sans importance, ses points de Destin et de Résilience répartis se
 *  retirent. LDB 17 l.9 */
export function withImportance(d: CreatorDraft, important: boolean): CreatorDraft {
  if (important === !!d.pnj?.important) return d;
  return important ? { ...d, pnj: { important } } : { ...d, pnj: {}, fateSplit: { fate: 0, resilience: 0 } };
}
/** Méthode des Caractéristiques (LDB 06 l.21-25). */
export function withCharMode(d: CreatorDraft, charMode: CharMode): CreatorDraft {
  return charMode === d.charMode ? d : { ...d, charMode };
}
/** Réassignation (LDB 06 l.23) : le jet `idx` passe à `k`, la Caractéristique qui le portait prend l'ancien jet de `k`
 *  — `assignment` reste une permutation ; un `idx` hors des dix jets rend le brouillon INCHANGÉ. */
export function withAssignment(d: CreatorDraft, k: CharKey, idx: number): CreatorDraft {
  const holder = CHAR_KEYS.find((kk) => d.assignment[kk] === idx);
  if (!holder || holder === k) return d;
  return { ...d, assignment: { ...d.assignment, [k]: idx, [holder]: d.assignment[k] } };
}

/** PX du signe astral tiré et gardé. ADE II 18 l.9 */
export const starXp = (d: CreatorDraft): number => (d.starRoll && d.star === d.starRoll ? procedureDe(d).signeAstral?.px ?? 0 : 0);

export const xpTotal = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number => speciesXp(d) + careerXp(d, cat) + charsXp(d, cat) + starXp(d);

/** La répartition sur les Caractéristiques de carrière, ventilée vers les Augmentations ou la valeur de base selon la
 *  procédure. LDB 06 l.147 ; CRB 014 l.11, l.21 */
function ventilation(d: CreatorDraft): Record<'augmentations' | 'base', Partial<Record<CharKey, number>>> {
  return { augmentations: {}, base: {}, [procedureDe(d).caracteristiques.repartitionVers]: d.charAdvancesAlloc };
}

// ── 3bis) Signe astral (ADE II 17-20) ──
/** Un astre du thème hors du signe astral : l'ascendant, ou une demeure céleste par son `id`. ADE II 20 l.90, l.108 */
export type Astre = 'ascendant' | { demeure: string };

/** Le signe astral de `d` posé au jet `jet` du Tableau des Signes astrologiques et au sous-jet `sousJet` d'une rangée à
 *  variantes (`signeAuJet`). ADE II 18 l.9-36 */
export function avecLeJetDuSigne(d: CreatorDraft, jet: number, sousJet: number | undefined, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const id = signeAuJet(jet, sousJet, cat);
  return { ...withStar(d, id), starRoll: id, starRollValue: jet };
}

/** L'ascendant ou la demeure céleste `astre` de `d` posé à la rangée imprimée du jet `jet` (`rangeeDuSigneAuJet`).
 *  ADE II 20 l.90, l.108 */
export function avecLeJetDeLAstre(d: CreatorDraft, astre: Astre, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const id = rangeeDuSigneAuJet(jet, cat);
  if (astre === 'ascendant') return { ...d, ascendant: id };
  return { ...d, dwellings: [...(d.dwellings ?? []).filter((x) => x.house !== astre.demeure), { house: astre.demeure, sign: id }] };
}

/** L'ascendant et les demeures célestes de `d` sont tirés. ADE II 20 l.90, l.108 */
export const astrologieTiree = (d: CreatorDraft): boolean => d.ascendant !== undefined;

/** Ce qui prédit la mort du héros du brouillon `d` : le Talent, sa table, et la rangée du jet tombé ; `undefined` sans
 *  Talent. LDB 10 l.313 ; CRB 021 l.203 */
export function destineeDuBrouillon(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { talentId: string; table: string; rangee: ReturnType<typeof rangeesNommees>[number]['rangee'] | undefined } | undefined {
  const talent = draftSpecies(d, cat) && talentDeDestinee(probeHero(d, true, false, cat), cat);
  if (!talent) return undefined;
  const { id } = talent.table;
  const rangee = d.jetDeLaDestinee === undefined ? undefined : findTableEntry(findEffectTableById(id, cat).entries, d.jetDeLaDestinee).id;
  return { talentId: talent.talentId, table: id, rangee: rangeesNommees(cat).find((r) => r.rangee.id === rangee)?.rangee };
}

/** Signe astral `star` (`id`), ou aucun (ADE II 18 l.9) ; changer de signe efface les spécialisations de l'ancien
 *  (famille `signe` de `specChoices`). */
export function withStar(d: CreatorDraft, star: string | undefined): CreatorDraft {
  if (star === d.star) return d;
  return { ...d, star, specChoices: horsAdresses(d.specChoices, (a) => deFamille(a, 'signe')) };
}
/** Utilisation `spec` du Talent octroyé à `adresse` (`specChoices`) : un Talent d'espèce (`adresseDeCreation.especeTalent`)
 *  ou du signe (`adresseDeCreation.signe`) ; vide, l'efface. LDB 06 l.168 ; LDB 10 l.17 ; ADE II 18 l.26 */
export function withGrantedTalentSpec(d: CreatorDraft, adresse: AdresseDeCreation, spec: string): CreatorDraft {
  return { ...d, specChoices: spec ? { ...d.specChoices, [adresse]: spec } : sansAdresse(d.specChoices, adresse) };
}

/** Les Talents octroyés dont l'utilisation est au choix (`withGrantedTalentSpec`), chacun à son adresse : ceux d'espèce,
 *  l'option retenue d'une entrée « A ou B » comprise (`adresseDeCreation.especeTalent`), puis ceux du signe
 *  (`adresseDeCreation.signe`) et des options prises (`adresseDeCreation.option`). LDB 06 l.168 ; LDB 09 l.40 ; LDB 10 l.17 ; ADE II 18 l.26 ; HEPG 19 l.19 */
export function utilisationsOctroyees(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { adresse: AdresseDeCreation; ref: RefASpecialisation }[] {
  const sp = draftSpecies(d, cat);
  return [
    ...(sp ? optionsDesTalentsDEspece(sp, d.speciesTalentChoices) : []).flatMap((o, i) => (o && 'id' in o && o.choix != null ? [{ adresse: adresseDeCreation.especeTalent(i), ref: o }] : [])),
    ...octroisDeNaissance(d.star, prisesDuBrouillon(d, cat), cat).flatMap(({ ops, adresse }) => ops.flatMap((op, k) => (op.op === 'grantTalent' && op.talent.choix != null ? [{ adresse: adresse(k), ref: op.talent }] : []))),
  ];
}

// ── 4) Compétences & Talents ──
/** Les Compétences qui se prennent contre un Talent tiré (`contreUnTalentAleatoire`) et leurs points, ouvertes à l'espèce du
 *  brouillon (`interditALEspece`), hors de celles qu'ouvre le Niveau 1 de sa carrière. VDM 20 l.18-29 */
export function echangesOfferts(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { id: string; points: number }[] {
  const deCarriere = new Set(skillSlots(ligneDuBrouillon(d, cat), 1, cat).flatMap((s) => s.options.map((o) => o.optionId)));
  return collectionDuCatalogue('skills', cat).flatMap(({ id, contreUnTalentAleatoire: points }) =>
    (points && !interditALEspece({ species: d.speciesId }, 'skill', { id }, cat) && !deCarriere.has(id) ? [{ id, points }] : []));
}

/** Les échanges que le brouillon tient parmi les tirages `tires` : la Compétence offerte (`echangesOfferts`), ses points et
 *  l'adresse du Talent abandonné, encore lu au rang où il l'a été. VDM 20 l.18 */
function echangesTenus(d: CreatorDraft, tires: readonly TalentDEspece[], cat: Catalogue): { id: string; points: number; adresse: AdresseDeCreation }[] {
  const { talentsAbandonnes } = d;
  if (!talentsAbandonnes) return [];
  return echangesOfferts(d, cat).flatMap((e) => {
    const cede = talentsAbandonnes[e.id];
    return cede && tires.some((x) => x.tirage?.adresse === cede.adresse && x.tirage.rang === cede.rang) ? [{ ...e, adresse: cede.adresse }] : [];
  });
}

/** Les Talents d'espèce du brouillon (`resolveSpeciesTalentsDetail`) : ses choix, ses jets tombés (`jetsDesTalents`), et la
 *  relance d'un doublon que sa procédure impose (`talentEnDoublon`) ; ses `echanges` tenus, dont le Talent abandonné
 *  n'est ni acquis, ni un doublon, ni l'original d'un autre. LDB 06 l.168 ; CRB 006 l.29 ; VDM 20 l.18 */
function talentsDEspece(d: CreatorDraft, cat: Catalogue): { talents: (TalentDEspece & { abandonne: boolean })[]; aTirer: TirageDeTalentAFaire[]; echanges: ReturnType<typeof echangesTenus> } {
  const sp = draftSpecies(d, cat);
  if (!sp) return { talents: [], aTirer: [], echanges: [] };
  const { talents, aTirer } = resolveSpeciesTalentsDetail(sp, d, { jetTombe: (adresse, rang) => d.jetsDesTalents[adresse]?.[rang], relanceImposee: procedureDe(d).talentEnDoublon === 'relanceImposee' }, cat);
  const echanges = echangesTenus(d, talents, cat);
  const gardes: RefDesignee[] = [];
  return {
    aTirer,
    echanges,
    talents: talents.map((x) => {
      const { ref, tirage } = x;
      if (!tirage) { gardes.push(ref); return { ...x, abandonne: false }; }
      if (echanges.some((e) => e.adresse === tirage.adresse)) return { ref, acquis: false, tirage: { ...tirage, doublon: false }, abandonne: true };
      const rangee = tirage.utilisations.length ? { id: ref.id } : ref;
      const doublon = tirage.doublon && gardes.some((g) => refCouvre(rangee, g));
      gardes.push(ref);
      return { ...x, tirage: { ...tirage, doublon }, abandonne: false };
    }),
  };
}

/** Ce qui ferme la Compétence `competence` prise contre le Talent tiré à `adresse` : ce que le brouillon tient d'incompatible
 *  (`incompatibiliteDe`), ses Talents et chaque Compétence où il a posé des points ; ou, l'échange rendu, un tirage du même
 *  Talent au-delà de son Maxi (`auMaxi`) ; `null` sans rien. VDM 19 l.59, VDM 20 l.18 ; LDB 10 l.18 */
export function refusDeLEchange(d: CreatorDraft, competence: string, adresse: AdresseDeCreation, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const posees = [
    ...d.speciesPlus5, ...d.speciesPlus3,
    ...careerSkillEntries(d, cat).flatMap((c) => (c.designee && d.skillAdvances[c.cle] ? [c.designee] : [])),
    ...augmentationsVecues(d, cat).map(({ ref }) => ref),
  ];
  const porteur = probeHero(d, true, undefined, cat);
  const avec = incompatibiliteDe({ ...porteur, skills: posees.map(({ id }) => ({ id, advances: 1 } as Combatant['skills'][number])) }, { type: 'skill', id: competence }, cat);
  if (avec) return { motif: 'incompatible', avec };
  const tires = speciesTalentRandomDrawn(withTalentAbandonne(d, competence, null, cat), cat);
  const cede = tires.find((x) => x.adresse === adresse);
  return cede && tires.some((x) => x.auMaxi && refKey(x.ref.id, x.ref.spec) === refKey(cede.ref.id, cede.ref.spec)) ? { motif: 'talentMax' } : null;
}

/** Abandonne le Talent tiré à `adresse` contre la Compétence `competence` (`echangesOfferts`), ou le reprend (`null`) ; un même
 *  Talent ne s'abandonne qu'une fois. Une Compétence non offerte ou une adresse sans Talent tombé laisse le brouillon
 *  INCHANGÉ. VDM 20 l.18 */
export function withTalentAbandonne(d: CreatorDraft, competence: string, adresse: AdresseDeCreation | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const cede = talentsDEspece(d, cat).talents.find((x) => x.tirage?.adresse === adresse)?.tirage;
  if (adresse !== null && !(cede && echangesOfferts(d, cat).some((e) => e.id === competence))) return d;
  const autres = Object.entries(sansLesTalentsAbandonnes(d, (a) => a === adresse) ?? {}).filter(([id]) => id !== competence);
  return { ...d, talentsAbandonnes: Object.fromEntries(cede ? [...autres, [competence, { adresse: cede.adresse, rang: cede.rang }]] : autres) };
}
/** Les Talents abandonnés du brouillon, privés de ceux aux adresses que `ecartee` désigne. */
const sansLesTalentsAbandonnes = (d: CreatorDraft, ecartee: (a: AdresseDeCreation) => boolean): CreatorDraft['talentsAbandonnes'] =>
  d.talentsAbandonnes && Object.fromEntries(Object.entries(d.talentsAbandonnes).filter(([, { adresse }]) => !ecartee(adresse)));

/** Les Talents d'espèce acquis : un Talent dont l'utilisation reste à choisir, ou abandonné, n'en est pas. LDB 06 l.168 ; LDB 09 l.40 ;
 *  LDB 10 l.17 */
export function speciesTalentsAcquis(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return talentsDEspece(d, cat).talents.flatMap((x) => (x.acquis ? [x.ref] : []));
}

/** Les tirages des Talents d'espèce qui attendent leur jet, dans l'ordre de l'espèce. LDB 06 l.168 ; CRB 006 l.29 */
export const tiragesDeTalentAFaire = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalentAFaire[] => talentsDEspece(d, cat).aTirer;

/** Le brouillon `d` au jet `jet` du rang suivant du tirage de Talent `adresse` ; l'utilisation choisie à cette adresse
 *  (`randomSpecPicks`) et son abandon (`talentsAbandonnes`) s'effacent. LDB 06 l.168 */
export function avecLeJetDuTalent(d: CreatorDraft, adresse: AdresseDeCreation, jet: number): CreatorDraft {
  return { ...d, jetsDesTalents: { ...d.jetsDesTalents, [adresse]: [...(d.jetsDesTalents[adresse] ?? []), jet] }, randomSpecPicks: sansAdresse(d.randomSpecPicks, adresse), talentsAbandonnes: sansLesTalentsAbandonnes(d, (a) => a === adresse) };
}

/** Utilisation `spec` du Talent tiré à `adresse` (LDB 10 l.17 ; `randomSpecPicks`). */
export function withRandomTalentSpec(d: CreatorDraft, adresse: AdresseDeCreation, spec: string): CreatorDraft {
  return { ...d, randomSpecPicks: spec ? { ...d.randomSpecPicks, [adresse]: spec } : sansAdresse(d.randomSpecPicks, adresse) };
}

/** Option `option` (une option de `of`) de l'entrée « A ou B » à `adresse` ; changer d'option (`cleDOption`)
 *  retire les jets, les spécialisations et l'abandon des tirages de CETTE entrée (`jetsDesTalents`, `randomSpecPicks`,
 *  `talentsAbandonnes`). */
export function withSpeciesTalentChoice(d: CreatorDraft, adresse: AdresseDeCreation, option: AdvancementRef): CreatorDraft {
  const speciesTalentChoices = { ...d.speciesTalentChoices, [adresse]: option };
  const avant = d.speciesTalentChoices[adresse];
  if (avant != null && cleDOption(avant) === cleDOption(option)) return { ...d, speciesTalentChoices };
  return { ...d, speciesTalentChoices, jetsDesTalents: horsAdresses(d.jetsDesTalents, (a) => tirageSous(a, adresse)), randomSpecPicks: horsAdresses(d.randomSpecPicks, (a) => tirageSous(a, adresse)), talentsAbandonnes: sansLesTalentsAbandonnes(d, (a) => tirageSous(a, adresse)) };
}

/** Talents d'espèce en TROIS lots (LDB 06 l.168, écran Talents — 5c), dérivés de la DONNÉE
 *  (`sp.talents`) : FIXES (acquis d'office) / À CHOISIR (« A ou B », par adresse) / ALÉATOIRES
 *  (`tiragesDeTalentAFaire`, puis `speciesTalentRandomDrawn`). */
export function speciesTalentFixedEntries(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  return (draftSpecies(d, cat)?.talents ?? []).flatMap((a, i) => {
    if (!('id' in a)) return [];
    const spec = d.specChoices[adresseDeCreation.especeTalent(i)];
    return a.choix != null && !spec ? [] : [designer('talent', a, spec, undefined, undefined, cat)]; // LDB 09 l.40 ; LDB 10 l.17
  });
}
export function speciesTalentChoiceEntries(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { adresse: AdresseDeCreation; ref: AdvancementRef; options: AdvancementRef[] }[] {
  return (draftSpecies(d, cat)?.talents ?? []).flatMap((a, i) => ('of' in a ? [{ adresse: adresseDeCreation.especeTalent(i), ref: a, options: a.of }] : []));
}
/** Un Talent tiré (`TalentDEspece.tirage`) ; `auMaxi` : doublon dont le Maxi est déjà atteint (LDB 10 l.18), sans effet
 *  s'il est gardé ; `abandonne` : cédé contre une Compétence (`withTalentAbandonne`). */
export type TirageDeTalent = NonNullable<TalentDEspece['tirage']> & Pick<TalentDEspece, 'ref' | 'acquis'> & { auMaxi: boolean; abandonne: boolean };
/** Les Talents tirés (LDB 06 l.168, l.198-215) dont le jet est tombé. Utilisation : `withRandomTalentSpec` ; jet :
 *  `avecLeJetDuTalent`. */
export function speciesTalentRandomDrawn(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalent[] {
  if (!draftSpecies(d, cat)) return [];
  const partiel: Combatant = { ...probeHero(d, false, true, cat), talents: [] };
  return talentsDEspece(d, cat).talents.flatMap(({ ref, acquis, tirage, abandonne }) => {
    const auMaxi = !!tirage?.doublon && talentMaxReached(partiel, ref.id, ref.spec, cat);
    if (acquis) acquerirTalent(partiel, ref, cat);
    return tirage ? [{ ref, acquis, ...tirage, auMaxi, abandonne }] : [];
  });
}
/** Les Talents tirés dont l'utilisation reste à choisir (LDB 10 l.17 ; `withRandomTalentSpec`). */
export function tiragesSansUtilisation(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalent[] {
  return speciesTalentRandomDrawn(d, cat).filter((x) => !x.acquis && !x.abandonne);
}

/** Probe : héros partiel (caracs + talents d'espèce acquis (`speciesTalentsAcquis`) + talent de carrière + effet du signe, dans l'ordre de
 *  `heroDesChoix`) pour Maxi/additions. `charsAlloc` compose `charAdvancesAlloc` aux Caractéristiques (BFM final requis
 *  par `choixDeSortsDuBrouillon`) — n'affecte QUE les Caractéristiques du probe, pas sa sémantique pour les autres appelants
 *  (Maxi de talent, additions de carrière). ADE II 18 l.11 */
export function probeHero(d: CreatorDraft, withCareerTalent = true, charsAlloc = false, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const characteristics = draftChars(d, cat);
  const acquis: PorteurDeTalents = { characteristics, species: d.speciesId, talents: [] };
  const add = (ref: RefDesignee) => {
    acquerirTalent(acquis, ref, cat);
  };
  for (const t of speciesTalentsAcquis(d, cat)) add(t);
  if (withCareerTalent && d.careerTalent) add(d.careerTalent);
  const sp = draftSpecies(d, cat);
  if (sp) for (const { ops, adresse } of octroisDeNaissance(d.star, prisesDuBrouillon(d, cat), cat)) appliquerLesOpsDeNaissance(ops, characteristics, caracteristiquesDeLEspece(sp), (ref, k) => {
    const spec = d.specChoices[adresse(k)];
    if (ref.choix == null || spec) add(designer('talent', ref, spec, undefined, undefined, cat));
  });
  if (charsAlloc) for (const k of CHAR_KEYS) characteristics[k] += d.charAdvancesAlloc[k] ?? 0;
  return { characteristics, species: d.speciesId, talents: acquis.talents ?? [], skills: [], movement: sp?.movement ?? 0 } as unknown as Combatant;
}

const competencesRetenues = memoParIdentiteEtDeps<CreatorDraft, readonly CompetenceDeCarriere[]>();
/** Compétences de carrière allouables : un emplacement par entrée du Niveau 1 (LDB 06 l.219) — `cle`
 *  indexe `d.skillAdvances` (`competencesDeCarriere`, la lecture de `createHero`) ; retenues par brouillon. */
export function careerSkillEntries(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): readonly CompetenceDeCarriere[] {
  return competencesRetenues(d, [cat], () => competencesDeCarriere(draftLevel(d, undefined, cat), probeHero(d, undefined, undefined, cat), d.specChoices, cat).filter((c) => !c.ajout));
}

/** « Répartition simple » (étape 5) : la répartition par défaut de `createHero`
 *  (`repartitionDeCarriere`). */
export function evenCareerSkillAdvances(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Record<string, number> {
  return repartitionDeCarriere(careerSkillEntries(d, cat), procedureDe(d).competencesDeCarriere);
}

/** Pose la « Répartition simple » (`evenCareerSkillAdvances`). */
export function withEvenCareerSkillAdvances(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  return { ...d, skillAdvances: evenCareerSkillAdvances(d, cat) };
}

/** Pose la spécialisation `spec` de la Compétence de carrière `c` (LDB 09 l.40) ; ses Augmentations
 *  suivent la Compétence désignée (`cle`). */
export function withCareerSkillSpec(d: CreatorDraft, c: CompetenceDeCarriere, spec: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const specChoices = { ...d.specChoices };
  if (spec) specChoices[c.adresse] = spec;
  else delete specChoices[c.adresse];
  const next = { ...d, specChoices };
  const cle = careerSkillEntries(next, cat).find((e) => e.adresse === c.adresse)?.cle;
  if (!cle || cle === c.cle) return next;
  const skillAdvances = { ...d.skillAdvances };
  const adv = skillAdvances[c.cle] ?? 0;
  delete skillAdvances[c.cle];
  if (adv) skillAdvances[cle] = Math.min(plafondDeLaCompetence(d, cle), (skillAdvances[cle] ?? 0) + adv);
  return { ...next, skillAdvances };
}

/** Les Compétences d'espèce (LDB 06 l.168), emplacements de `sp.skills`. */
export function speciesSkillRefs(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RefASpecialisation[] {
  return (draftSpecies(d, cat)?.skills ?? []).flatMap((a) => ('id' in a ? [a] : []));
}

/** La Compétence retenue qui occupe l'emplacement d'espèce `ref` : même (id, spec) pour un emplacement
 *  fixe ; même id, hors des spécialisations fixes de la liste, pour un joker. */
function occupe(d: CreatorDraft, ref: RefASpecialisation, cat: Catalogue): (r: RefDesignee) => boolean {
  if (ref.choix == null) return (r) => r.id === ref.id && memeSpecialisation(r.spec, ref.spec);
  const fixes = speciesSkillRefs(d, cat).filter((x) => x.choix == null && x.id === ref.id).map((x) => x.spec ?? '');
  return (r) => r.id === ref.id && !fixes.includes(r.spec ?? '');
}

/** La Compétence d'espèce retenue (+5/+3) pour l'emplacement `ref`, s'il y en a une. */
export function speciesSkillPick(d: CreatorDraft, ref: RefASpecialisation, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  return [...d.speciesPlus5, ...d.speciesPlus3].find(occupe(d, ref, cat));
}

/** Palier (+5/+3/0) d'une Compétence de race dans le brouillon (LDB 06 l.168), pour l'emplacement d'espèce ou la
 *  Compétence désignée `ref`. */
export function speciesSkillTier(d: CreatorDraft, ref: RefASpecialisation, cat: Catalogue = catalogueDuProcessus()): 0 | 3 | 5 {
  const m = occupe(d, ref, cat);
  return d.speciesPlus5.some(m) ? 5 : d.speciesPlus3.some(m) ? 3 : 0;
}

/** Pose la Compétence de race `ref` au palier `tier` (0/3/5) en respectant les quotas de la procédure (LDB 06 l.168 ;
 *  CRB 008 l.59) : la retire des deux listes puis l'ajoute au palier cible si son quota a de la
 *  place — sinon renvoie le brouillon INCHANGÉ. Source unique consommée par le Stepper de l'étape 5. */
export function withSpeciesSkillTier(d: CreatorDraft, ref: RefASpecialisation, tier: 0 | 3 | 5, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const m = occupe(d, ref, cat);
  const retenue = speciesSkillPick(d, ref, cat) ?? (ref.choix == null ? designer('skill', ref, undefined, undefined, undefined, cat) : { id: ref.id });
  const plus5 = d.speciesPlus5.filter((r) => !m(r));
  const plus3 = d.speciesPlus3.filter((r) => !m(r));
  const quotas = quotasDEspece(d, cat);
  if (tier === 5) {
    if (plus5.length >= quotas.plus5) return d;
    plus5.push(retenue);
  } else if (tier === 3) {
    if (plus3.length >= quotas.plus3) return d;
    plus3.push(retenue);
  }
  return { ...d, speciesPlus5: plus5, speciesPlus3: plus3 };
}

/** Pose la répartition par défaut des Compétences de race (`speciesSkillDefaults`, LDB 06 l.168). */
export function withSpeciesSkillDefaults(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = draftSpecies(d, cat);
  if (!sp) return d;
  const { plus5, plus3 } = speciesSkillDefaults(sp, undefined, quotasDEspece(d, cat), cat);
  return { ...d, speciesPlus5: plus5, speciesPlus3: plus3 };
}

/** Pose la spécialisation `spec` de la Compétence d'espèce retenue à l'emplacement joker `ref`. */
export function withSpeciesSkillSpec(d: CreatorDraft, ref: RefASpecialisation, spec: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const m = occupe(d, ref, cat);
  const poser = (r: RefDesignee): RefDesignee => (m(r) ? (spec ? { id: r.id, spec } : { id: r.id }) : r);
  return { ...d, speciesPlus5: d.speciesPlus5.map(poser), speciesPlus3: d.speciesPlus3.map(poser) };
}

/** Une Compétence retenue attend-elle sa spécialisation sous `cat` (joker, LDB 09 l.40) ? */
export const attendSaSpec = (r: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean => r.spec == null && estSpecialisable('skill', r.id, cat);

/** Les listes de sorts et de Prières où le brouillon choisit, une par Talent qui en donne au choix (`choixDeSorts`), sur le
 *  probe aux Augmentations gratuites et aux Talents résolus. LDB 10 l.623, l.711 ; ADE3 53 l.13 */
export const choixDeSortsDuBrouillon = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): ChoixDeSorts[] =>
  choixDeSorts(probeHero(d, true, true, cat), d.sortsChoisis, cat);

/** Le brouillon `d` dont chaque liste de sorts ou de Prières est au quota (`choixDeSortsDuBrouillon`) : ce qu'elle retient,
 *  complété des premiers qu'elle offre. */
export function withSortsParDefaut(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sortsChoisis = choixDeSortsDuBrouillon(d, cat).reduce<string[]>((choisis, l) =>
    [...choisis, ...l.retenus, ...l.offerts.filter((id) => !l.retenus.includes(id) && !choisis.includes(id)).slice(0, l.quota - l.retenus.length)], []);
  return { ...d, sortsChoisis };
}

/** Retient ou bascule le sort ou la Prière `id` : retenu, il se retire ; sinon il s'ajoute tant qu'une liste qui l'admet
 *  (`choixDeSortsDuBrouillon`) a de la place ; au-delà, le brouillon est INCHANGÉ. */
export function withSortChoisi(d: CreatorDraft, id: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const probe = probeHero(d, true, true, cat);
  const retenus = sortsRetenus(probe, d.sortsChoisis, cat);
  if (retenus.includes(id)) return { ...d, sortsChoisis: retenus.filter((x) => x !== id) };
  const sortsChoisis = sortsRetenus(probe, [...retenus, id], cat);
  return sortsChoisis.includes(id) ? { ...d, sortsChoisis } : d;
}

/** Ce qui ferme le Talent `talent` au héros partiel `probe` du brouillon (`refusDeLaPrise`), `null` s'il peut le prendre. Lu par
 *  l'étape et par son offre. LDB 10 l.18 ; CRB 021 l.394 */
export function refusDuTalentVise(probe: Combatant, talent: RefDesignee, cat: Catalogue): RaisonDuRefus | null {
  const raison = refusDeLaPrise(probe, talent, cat);
  if (!raison) return null;
  return raison.motif === 'talentMax' ? { motif: 'maxiAtteint', talent } : { motif: 'progressionRefusee', qui: nomDe(probe), quoi: { talent }, raison };
}

/** Refus du Talent de carrière du brouillon, ou `null` : même lecture des emplacements du Niveau 1
 *  que `createHero` (`statutOuRefus`), puis la prise (`refusDuTalentVise`). Un brouillon restauré passe par ici avant
 *  toute construction. */
export function refusDuTalentDeCarriere(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!d.careerTalent) return { motif: 'creationInachevee', reste: 'talentDeCarriere' };
  const { id, spec } = d.careerTalent;
  if (!entreeDe('talents', id, cat)) return { motif: 'talentCarriereInconnu' };
  const levels = ligneDuBrouillon(d, cat);
  const tSlots = talentSlots(levels, 1, cat);
  switch (statutOuRefus(tSlots, {}, id, spec, [...skillSlots(levels, 1, cat), ...tSlots], cat)) {
    case 'absent': return { motif: 'talentCarriereAbsent', talent: d.careerTalent };
    case 'sansSpec': return { motif: 'talentCarriereSansSpec', talent: d.careerTalent };
    case 'nonCouvert': return { motif: 'talentCarriereNonCouvert', talent: d.careerTalent };
  }
  return refusDuTalentVise(probeHero(d, false, undefined, cat), d.careerTalent, cat);
}

/** Options du Talent de carrière (emplacements du Niveau 1) : les désignations proposées par un joker
 *  (`choices`, sinon `null`), la désignation portée par CET emplacement (`selected` : la sienne pour un
 *  emplacement fixe, le Talent de carrière qu'il couvre pour un joker) et son Maxi. */
export function careerTalentOptions(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { ref: RefASpecialisation; choices: RefDesignee[] | null; selected: RefDesignee | null; maxed: boolean }[] {
  const probe = probeHero(d, false, undefined, cat);
  return (draftLevel(d, undefined, cat)?.talents ?? []).flatMap((ref) => {
    if (!('id' in ref)) return [];
    const choices = ref.choix == null ? null : poolDuJoker('talent', ref, cat).map((spec) => ({ id: ref.id, spec }));
    const t = d.careerTalent;
    const selected = !choices ? designer('talent', ref, undefined, undefined, undefined, cat) : t && choices.some((c) => refKey(c.id, c.spec) === refKey(t.id, t.spec)) ? t : null;
    return [{ ref, choices, selected, maxed: !!selected && refusDeLaPrise(probe, selected, cat) !== null }];
  });
}

/** Talent de carrière `talent`, ou aucun (LDB 06 l.219). */
export function withCareerTalent(d: CreatorDraft, talent: RefDesignee | null | undefined): CreatorDraft {
  return { ...d, careerTalent: talent ?? undefined };
}
/** Spécialisation `spec` du Talent de carrière joker `ref` (LDB 10 l.17) : il devient le Talent de carrière ; vide, le
 *  Talent de carrière tiré de ce joker se retire, un autre reste. */
export function withCareerTalentSpec(d: CreatorDraft, ref: RefASpecialisation, spec: string): CreatorDraft {
  if (spec) return withCareerTalent(d, { id: ref.id, spec });
  return d.careerTalent?.id === ref.id ? withCareerTalent(d, undefined) : d;
}
/** Le brouillon `d` au Talent de carrière que posent les défauts de la création : celui qu'il tient, tant qu'un Talent
 *  d'espèce acquis depuis ne l'a pas porté à son Maxi ; sinon la première option dont le Maxi n'est pas atteint, sans sa
 *  spécialisation quand elle est au choix (`specialisationsLibres`). LDB 06 l.219 ; LDB 10 l.17-18 */
export function withDefaultCareerTalent(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const probe = probeHero(d, false, false, cat);
  const libre = (r: RefDesignee) => !refusDeLaPrise(probe, r, cat);
  if (d.careerTalent && libre(d.careerTalent)) return d;
  const option = careerTalentOptions(d, cat).find((o) => (o.choices ? o.choices.some(libre) : !!o.selected && libre(o.selected)));
  return option ? withCareerTalent(d, option.choices ? { id: option.ref.id } : option.selected) : d;
}

/** Les spécialisations libres du Talent `cible` de `d` (le Talent de carrière, ou l'adresse d'un Talent octroyé,
 *  `utilisationsOctroyees`, ou tiré, `speciesTalentRandomDrawn`) qui attend la sienne, aucune s'il ne l'attend pas :
 *  au Talent de carrière, celles dont le Maxi n'est pas atteint ; ailleurs, celles que `d` ne possède pas, sinon
 *  toutes. LDB 10 l.17-18 */
export function specialisationsLibres(d: CreatorDraft, cible: 'talentDeCarriere' | AdresseDeCreation, cat: Catalogue = catalogueDuProcessus()): string[] {
  const probe = probeHero(d, false, false, cat);
  if (cible === 'talentDeCarriere') {
    if (!d.careerTalent || d.careerTalent.spec) return [];
    const { id } = d.careerTalent;
    return careerTalentOptions(d, cat).filter((o) => o.ref.id === id)
      .map((o) => (o.choices ?? []).flatMap(({ spec }) => (spec && !refusDeLaPrise(probe, { id, spec }, cat) ? [spec] : [])))
      .find((l) => l.length) ?? [];
  }
  const attendue = [
    ...utilisationsOctroyees(d, cat).filter((u) => !d.specChoices[u.adresse]).map((u) => ({ adresse: u.adresse, id: u.ref.id, pool: poolDuJoker('talent', u.ref, cat) })),
    ...tiragesSansUtilisation(d, cat).map((x) => ({ adresse: x.adresse, id: x.ref.id, pool: x.utilisations })),
  ].find((u) => u.adresse === cible);
  if (!attendue) return [];
  const libres = attendue.pool.filter((spec) => !probe.talents.some((x) => x.talentId === attendue.id && x.spec === spec));
  return libres.length ? libres : attendue.pool;
}

/** Le brouillon `d` à la spécialisation `spec` du Talent `cible`. LDB 10 l.17 */
export function avecLaSpecialisation(d: CreatorDraft, cible: 'talentDeCarriere' | AdresseDeCreation, spec: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (cible === 'talentDeCarriere') return d.careerTalent ? withCareerTalent(d, { id: d.careerTalent.id, spec }) : d;
  return utilisationsOctroyees(d, cat).some((u) => u.adresse === cible) ? withGrantedTalentSpec(d, cible, spec) : withRandomTalentSpec(d, cible, spec);
}

// ── 5) Possessions ──
/** Statut d'un brouillon dont aucun Niveau n'est encore choisi : il ne gagne rien (`draftWealth`). */
const STATUT_SANS_NIVEAU: Status = { tier: 'bronze', standing: 0 };

/** Le Statut du niveau `niveau` de la carrière choisie, le premier par défaut, ou `STATUT_SANS_NIVEAU`. */
export function draftStatus(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): Status {
  const lvl = draftLevel(d, niveau, cat);
  return lvl ? lvl.statut : STATUT_SANS_NIVEAU;
}
/** La bourse au Statut du niveau `niveau` (le premier par défaut ; le niveau atteint d'un héros qui entre au-delà,
 *  ZI 52 l.5-9) : les premières faces tombées (`facesDeLaBourse`), autant que ce Statut a de dés, et leur montant, terme
 *  fixe de la procédure compris ; `null` s'il en manque. LDB 06 l.258-264 ; CRB 016 l.15-21 */
export function draftWealth(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): TirageDeRichesse | null {
  const statut = draftStatus(d, niveau, cat);
  const { n } = gainDeStatut(statut.tier, statut.standing).de;
  return d.facesDeLaBourse.length < n ? null : richesseAuxFaces(statut, d.facesDeLaBourse.slice(0, n), procedureDe(d).richesse[statut.tier]);
}

/** Il manque au brouillon `d` un dé de sa bourse au Statut du niveau `niveau` (`draftWealth`), ou celui d'une de ses
 *  dotations (`desDesDotations`). LDB 06 l.236, l.258-264 */
export const ilManqueUnDe = (d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): boolean =>
  draftWealth(d, niveau, cat) === null || desDesDotations(d, cat).some(({ adresse }) => d.jetsDesDotations?.[adresse] === undefined);

/** Le brouillon `d` qui fonde l'Entreprise de départ `e`, ou aucune (`null`). ADE3 06 l.20 */
export function withEntrepriseDeDepart(d: CreatorDraft, e: EntrepriseDeDepart | null): CreatorDraft {
  const { entrepriseDeDepart: _, ...sans } = d;
  return e ? { ...sans, entrepriseDeDepart: e } : sans;
}

/** La richesse de départ du brouillon `d`, sa bourse tombée au Statut du niveau `niveau` (`draftWealth`), l'apport de son
 *  Entreprise de départ débité. ADE3 06 l.20 ; LDB 06 l.262 */
export function richesseDeDepart(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): Money {
  const { montant } = garanti(draftWealth(d, niveau, cat), niveau, 'bourse tombée');
  return d.entrepriseDeDepart ? fromBrass(toBrass(montant) - d.entrepriseDeDepart.apport) : montant;
}

/** Refus de l'Entreprise de départ `e` du brouillon `d` : un apport que sa bourse tirée ne couvre pas, le prérequis de son
 *  premier niveau que ne remplit pas son héros, puis le refus de l'Entreprise (`refusDeLEntrepriseDeDepart`). ADE3 06 l.20, l.24 ;
 *  ADE3 17 l.49 */
function refusDeLEntrepriseDuBrouillon(d: CreatorDraft, e: EntrepriseDeDepart, cat: Catalogue): RaisonDuRefus | null {
  const prerequis = niveauQuiSuit({}, entreeDe('lieuxServices', e.sorte, cat)?.niveaux)?.prerequis;
  if (prerequis && !evalCondition(prerequis, { flags: {}, gameTime: 0, party: [probeHero(d, false, true, cat)] }, cat)) return { motif: 'prerequisNonRempli' };
  return e.apport > toBrass(garanti(draftWealth(d, 1, cat), d.careerId, 'bourse tombée').montant)
    ? { motif: 'apportHorsRichesse', cout: fromBrass(e.apport) }
    : refusDeLEntrepriseDeDepart(e, cat);
}

/** Les dotations du brouillon par leur source : celles de sa classe, de son Niveau 1, puis celles du Niveau 2 retenues
 *  (`dotationsDuNiveauSuivant`), échangeables selon sa race. DPG 20 l.31-43 ; LDB 06 l.236 ; CRB 013 l.11-13 ; CRB 016 l.9-11 */
export function dotationsParSource(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { source: 'classe' | 'niveau' | 'niveauSuivant'; refs: TrappingRef[] }[] {
  const offertes = dotationsDuNiveauSuivantOffertes(d, cat);
  const echangeables = (refs: readonly TrappingRef[]) => dotationsEchangeables(refs, { species: d.speciesId }, cat);
  return [
    { source: 'classe', refs: echangeables(dotationsDeLaClasse(d.careerId, cat)) },
    { source: 'niveau', refs: echangeables(dotationsDesNiveaux(ligneDuBrouillon(d, cat), 1)) },
    { source: 'niveauSuivant', refs: echangeables(d.dotationsDuNiveauSuivant.flatMap((i) => offertes[i] ?? [])) },
  ];
}

/** Les dotations du brouillon, à plat (`dotationsParSource`) : la liste que `buildHero` dote. */
export const dotationsDuBrouillon = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TrappingRef[] => dotationsParSource(d, cat).flatMap((s) => s.refs);

/** Les dotations à dés du brouillon, emplacements tranchés, chacune à son adresse (`resolveTrappingChoices`) avec les dés de
 *  son nombre, de sa valeur ou de sa somme. LDB 06 l.236 ; CRB 016 l.9-11 */
export function desDesDotations(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { adresse: AdresseDeCreation; ref: TrappingRef; de: DiceSpec }[] {
  return resolveTrappingChoices(dotationsDuBrouillon(d, cat), d.trappingChoices ?? {}, cat).flatMap(({ adresse, ref }) => {
    const des: DiceSpec[] = [];
    resoudreLesDotations([ref], (de) => des.push(de));
    return des.map((de) => ({ adresse, ref, de }));
  });
}

/** Libellés des emplacements de dotation du Niveau 1 que le joueur n'a pas tranchés
 *  (`emplacementTranche`) — gate de `validateStep('trappings')`. */
export function unresolvedTrappingSlots(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): string[] {
  if (!draftLevel(d, 1, cat)) return [];
  return emplacementsDeDotation(dotationsDuBrouillon(d, cat), cat)
    .filter((e) => estEmplacementRacine(e) && !emplacementTranche(e, d.trappingChoices ?? {}, cat))
    .map((e) => trappingRefLabel(e.ref, cat));
}

/** Option `v` de l'emplacement de dotation `adresse` (`ChoixDeDotation`) ; le total de chaque dotation à dés que ce choix
 *  retire ou fait naître (`desDesDotations`) se vide. */
export function withTrappingChoice(d: CreatorDraft, adresse: AdresseDeCreation, v: number | string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const apres = { ...d, trappingChoices: { ...d.trappingChoices, [adresse]: v } };
  if (!d.jetsDesDotations) return apres;
  const avant = new Set<string>(desDesDotations(d, cat).map((x) => x.adresse));
  const restent = new Set<string>(desDesDotations(apres, cat).map((x) => x.adresse).filter((a) => avant.has(a)));
  return { ...apres, jetsDesDotations: horsAdresses(d.jetsDesDotations, (a) => !restent.has(a)) };
}

// ── 6) Détails ──
/** Les champs d'état civil du brouillon, saisis par le joueur. */
export type EtatCivil = Pick<CreatorDraft, 'label' | 'motivation' | 'age' | 'height' | 'yeux' | 'cheveux'>;
/** Pose `patch` sur l'état civil ; une clé à `undefined` efface le trait facultatif. */
export function withEtatCivil(d: CreatorDraft, patch: Partial<EtatCivil>): CreatorDraft {
  return { ...d, ...patch };
}

/** Ce que l'espèce du brouillon `d` propose au joueur qui choisit l'âge et l'apparence (`ProcedureDeCreation.physique`) :
 *  les bornes de son âge (celles de l'option prise, s'il en est une) et de sa taille, ses couleurs ; sans fiche 5e, celles de sa race.
 *  `undefined` sans espèce, ou quand le physique se tire. CRB 006 l.21 ; CRB 008 l.45-51 */
export function physiquePropose(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): (Record<TraitChiffre, { min: number; max: number }> & Record<TableauDeCouleur, ReferenceDeCouleur[]>) | undefined {
  const sp = draftSpecies(d, cat);
  if (!sp || procedureDe(d).physique === 'tire') return undefined;
  const race = documentDeRace(sp.refChar.id, cat);
  const bornes = (de: DiceSpec) => tableTotale(['min', 'max'], (borne) => Math.round(totalDuDe(de, plageNaturelle(de)[borne])));
  const couleurs = (tableau: TableauDeCouleur): ReferenceDeCouleur[] => (sp.physique
    ? sp.physique[tableau].map(({ id }) => ({ id, colonne: sp.id }))
    : race[tableau].entries.filter((r) => !r.choixLibre).map(({ id }) => ({ id, colonne: race.id })));
  return {
    age: ageDesOptions(prisesDuBrouillon(d, cat)) ?? bornes((sp.physique ?? race).age.dice),
    height: bornes((sp.physique ?? race).taille.dice),
    yeux: couleurs('yeux'), cheveux: couleurs('cheveux'),
  };
}

/** LDB 06 l.387, l.400, l.426-438 ; CRB 006 l.21 */
export function choixDesYeux(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): {
  couleurs: ReferenceDeCouleur[];
  premierePourUnePaire: ReferenceDeCouleur | undefined;
} {
  const colonne = draftSpecies(d, cat)?.refChar.id;
  if (!colonne) return { couleurs: [], premierePourUnePaire: undefined };
  const proposees = physiquePropose(d, cat);
  if (proposees) return { couleurs: proposees.yeux, premierePourUnePaire: undefined };
  const yeux = documentDeRace(colonne, cat).yeux;
  const couleurs = yeux.entries.filter((rangee) => !rangee.choixLibre).map(({ id }) => ({ id, colonne }));
  const actuelle = d.yeux?.[0];
  const premierePourUnePaire = yeux.tirages === 2 && actuelle && 'id' in actuelle && actuelle.colonne === colonne
    ? couleurs.find((c) => c.id === actuelle.id)
    : undefined;
  return { couleurs, premierePourUnePaire };
}

/** LDB 06 l.387 */
export function withCouleurDesYeux(d: CreatorDraft, rang: 0 | 1, id: string | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { couleurs, premierePourUnePaire } = choixDesYeux(d, cat);
  const couleur = couleurs.find((c) => c.id === id);
  if (rang === 0) {
    if (!couleur) return d;
    const seconde = d.yeux?.[1];
    return withEtatCivil(d, { yeux: seconde && seconde.colonne === couleur.colonne ? [couleur, seconde] : [couleur] });
  }
  if (!premierePourUnePaire || (id !== null && !couleur)) return d;
  return withEtatCivil(d, { yeux: couleur ? [premierePourUnePaire, couleur] : [premierePourUnePaire] });
}

/** La couleur des cheveux `id` parmi celles que l'espèce propose (`physiquePropose`) ; hors d'elles, le brouillon est INCHANGÉ.
 *  CRB 006 l.21 */
export function withCouleurDesCheveux(d: CreatorDraft, id: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const cheveux = physiquePropose(d, cat)?.cheveux.find((c) => c.id === id);
  return cheveux ? withEtatCivil(d, { cheveux }) : d;
}

/** Les sexes offerts au brouillon `d` : ceux que la faction qu'il rejoint admet (`admetLeSexe`). MyEdO/game#5215 */
export const sexesAdmis = (d: Pick<CreatorDraft, 'faction'>, cat: Catalogue = catalogueDuProcessus()): Sexe[] =>
  sexeSchema.options.filter((s) => admetLeSexe(d.faction, s, cat));

/** Sexe `sex` de l'apparence ; hors des sexes offerts (`sexesAdmis`), le brouillon est INCHANGÉ ; en changer vide les rangs
 *  du nom (`jetsDuNom`), dont la banque dépend, le nom écrit reste. LDB 06 l.305-317 */
export function withSexe(d: CreatorDraft, sex: Sexe, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (!sexesAdmis(d, cat).includes(sex)) return d;
  return { ...d, apparence: { ...d.apparence, sex }, jetsDuNom: sex === d.apparence.sex ? d.jetsDuNom : undefined };
}

/** `d` à destination de la faction `faction` (absente : aucune), au premier sexe qu'elle admet si le sien ne l'est pas
 *  (`sexesAdmis`). MyEdO/game#5215 */
export function withFaction({ faction: _faction, ...sans }: CreatorDraft, faction: string | undefined, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (faction === undefined) return sans;
  const d = { ...sans, faction }, admis = sexesAdmis(d, cat);
  return admis.includes(d.apparence.sex) ? d : withSexe(d, admis[0], cat);
}
/** Sexe suivant des sexes offerts (`sexesAdmis`), en boucle. */
export function withSexeSuivant(d: CreatorDraft): CreatorDraft {
  const options = sexesAdmis(d);
  return withSexe(d, options[(options.indexOf(d.apparence.sex) + 1) % options.length]);
}
/** Le brouillon `d` aux rangs `rangs` tombés dans la banque de noms de la race `race`, un réservoir d'un seul élément lu
 *  sans dé ; le nom s'écrit au dernier rang (`banqueDeNoms`). LDB 06 l.305-317 ; NADJ 51 l.55-72 ; ADE II 08 l.224-281 */
export function avecLesRangsDuNom(d: CreatorDraft, race: string, rangs: readonly number[], cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { reservoirs, nomAuxRangs } = garanti(banqueDeNoms(race, d.apparence.sex, cat), race, 'banque de noms');
  const lus = [...rangs];
  while (reservoirs[lus.length]?.length === 1) lus.push(1);
  const pose = { ...d, jetsDuNom: { race, rangs: lus } };
  return lus.length === reservoirs.length ? withEtatCivil(pose, { label: nomAuxRangs(lus) }) : pose;
}
/** Le brouillon `d` au nom à tirer dans la banque de la race de l'espèce, ou dans celle de son nom d'emprunt (`emprunt`,
 *  `nomDEmprunt` du document de race) ; sans espèce ni banque, le brouillon est INCHANGÉ. ADE II 08 l.226 */
export function nomATirer(d: CreatorDraft, emprunt = false, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = draftSpecies(d, cat);
  const race = sp && (emprunt ? documentDeRace(sp.refChar.id, cat).nomDEmprunt?.id : sp.refChar.id);
  return race && banqueDeNoms(race, d.apparence.sex, cat) ? avecLesRangsDuNom(d, race, [], cat) : d;
}

/** Les jets du physique de l'espèce du brouillon `d`, dans leur ordre, chacun son trait et ses dés (`desDuTrait`, au jet
 *  déjà tombé) : l'âge, la taille, les yeux, les cheveux ; aucun sans espèce. L'âge d'une option prise se tire à ses dés, ou se
 *  saisit sans jet. LDB 06 l.385-452 ; HEPG 20 l.21-26 ; DPG 19 l.99 */
export function desDuPhysique(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { trait: keyof JetsDuPhysique; de: DiceSpec }[] {
  const race = draftSpecies(d, cat)?.refChar.id;
  if (!race) return [];
  const age = ageDesOptions(prisesDuBrouillon(d, cat));
  return (['age', 'height', 'yeux', 'cheveux'] as const).flatMap((trait) =>
    (trait === 'age' && age ? (age.de ? [age.de] : []) : desDuTrait(trait, race, d.jetsDuPhysique?.[trait], cat)).map((de) => ({ trait, de })));
}
/** Le brouillon `d` au jet `jet` du trait `trait` de son physique, que le trait lit (`traitsDuPhysique`) ; un jet des yeux
 *  s'ajoute aux précédents, la face d'un trait chiffré lancé un à un aussi : il se lit à son dernier dé (`valeurDuJet`).
 *  LDB 06 l.385-452 */
export function avecLeJetDuPhysique(d: CreatorDraft, trait: keyof JetsDuPhysique, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const race = garanti(draftSpecies(d, cat), d.speciesId, 'espèce du physique').refChar.id;
  if (trait === 'yeux') {
    const eyes = [...(d.jetsDuPhysique?.yeux ?? []), jet];
    const [premiere, seconde] = eyes.map((j) => traitsDuPhysique.yeux.lire(race, j, cat));
    return withEtatCivil({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, yeux: eyes } }, { yeux: seconde ? [premiere, seconde] : [premiere] });
  }
  if (trait === 'cheveux') return withEtatCivil({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, cheveux: jet } }, { cheveux: traitsDuPhysique.cheveux.lire(race, jet, cat) });
  const avant = d.jetsDuPhysique?.[trait];
  const tombe = typeof avant === 'object' ? [...avant, jet] : jet;
  const age = trait === 'age' ? ageDesOptions(prisesDuBrouillon(d, cat)) : undefined;
  return withEtatCivil({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, [trait]: tombe } }, { [trait]: age ? ageAuJet(age, jet) : valeurDuJet(trait, race, tombe, cat) });
}
/** Les âges que le joueur saisit : ceux de l'option prise, ou tous au physique choisi ; `undefined` quand l'âge se tire.
 *  HEPG 20 l.21-26 ; DPG 19 l.99 ; CRB 006 l.21 */
export const plageDeLAge = (d: CreatorDraft, cat: Catalogue): { min: number; max: number } | undefined =>
  ageDesOptions(prisesDuBrouillon(d, cat)) ?? (procedureDe(d).physique === 'choisi' && d.speciesId ? { min: 1, max: Infinity } : undefined);
/** La taille `height`, en cm, que choisit le joueur ; nulle ou au physique tiré, le brouillon est INCHANGÉ. CRB 006 l.21 */
export const withTaille = (d: CreatorDraft, height: number): CreatorDraft =>
  (procedureDe(d).physique === 'choisi' && d.speciesId && height > 0 ? withEtatCivil(d, { height }) : d);
/** L'âge `age` saisi dans la plage de l'option prise qui en exige un, ou au gré du joueur qui le choisit
 *  (`ProcedureDeCreation.physique`) ; hors d'elle, ou sans l'un ni l'autre, le brouillon est INCHANGÉ. Son jet s'efface. HEPG 20 l.21-26 ;
 *  DPG 19 l.99 ; CRB 006 l.21 */
export function withAge(d: CreatorDraft, age: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const plage = plageDeLAge(d, cat);
  if (!plage || age === d.age || age < plage.min || age > plage.max) return d;
  const { age: _jet, ...jets } = d.jetsDuPhysique ?? {};
  return withEtatCivil({ ...d, ...(d.jetsDuPhysique && { jetsDuPhysique: jets }) }, { age });
}
/** Le brouillon `d` au physique à tirer : ses jets s'effacent, un trait sans dé se lit aussitôt, un trait chiffré que sa
 *  règle lance un à un sous la procédure du brouillon (`seLanceUnAUn`) attend ses faces dans une liste, qu'un changement
 *  de règle ne défait pas, sauf l'âge d'une option prise ; sans espèce, le brouillon est INCHANGÉ. LDB 06 l.385-452 */
export function physiqueATirer(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const race = draftSpecies(d, cat)?.refChar.id;
  if (!race) return d;
  const ageDOption = ageDesOptions(prisesDuBrouillon(d, cat));
  const unAUn = TRAITS_CHIFFRES.filter((trait) => (trait !== 'age' || !ageDOption) && seLanceUnAUn(trait, race, d.procedure, cat));
  const vide = { ...d, jetsDuPhysique: unAUn.length ? tableTotale(unAUn, () => []) : undefined };
  return desDuPhysique(vide, cat).filter(({ de }) => de.n === 0).reduce<CreatorDraft>((b, { trait }) => avecLeJetDuPhysique(b, trait, 0, cat), vide);
}

export type StepId = 'species' | 'variante' | 'career' | 'options' | 'chars' | 'star' | 'skills' | 'trappings' | 'details' | 'presentation';

/** Étapes du créateur dans l'ordre — `star` insérée après `chars` quand la règle optionnelle ADE II
 *  `creation-signes-astraux` est active. SOURCE UNIQUE de l'ordre ET de la présence des étapes (le
 *  rendu et la validation en dérivent — plus d'index positionnel fragile). Étape 8 renommée
 *  « Présentation » (#393, arbitrage README maquettes : « le personnage se PRÉSENTE »). */
export function stepIds(d: Pick<CreatorDraft, 'procedure' | 'speciesId' | 'careerId'>, cat: Catalogue = catalogueDuProcessus()): StepId[] {
  const ids: StepId[] = ['species', 'career', 'chars', 'skills', 'trappings', 'details', 'presentation'];
  if (procedureDe(d).signeAstral && regle('creation-signes-astraux', cat)) ids.splice(3, 0, 'star');
  if (optionsDuBrouillon(d, cat).length) ids.splice(2, 0, 'options');
  // #6003
  if (variantesOffertes(d, cat).length) ids.splice(1, 0, 'variante');
  return ids;
}

/** L'étape de rang `i` de l'assistant du brouillon `d` ; au-delà de la dernière (la règle des signes astraux a retiré une
 *  étape), la dernière. */
export function etapeDeRang(d: Pick<CreatorDraft, 'procedure' | 'speciesId' | 'careerId'>, i: number, cat: Catalogue = catalogueDuProcessus()): StepId {
  const ids = stepIds(d, cat);
  return ids[i] ?? garanti(ids[ids.length - 1], i, 'dernière étape de l’assistant');
}

// ── Validation par étape ──
/** Contexte dérivé du brouillon, calculé UNE fois par validation et passé à l'étape. */
interface StepCtx { d: CreatorDraft; sp: ReturnType<typeof draftSpecies>; level: ReturnType<typeof draftLevel>; cat: Catalogue }

/**
 * Validateurs PAR étape — table TOTALE `Record<StepId, …>` : ajouter une étape à `StepId` force
 * son entrée ICI à la compilation. `star` et `presentation` n'imposent aucune saisie (`null`).
 */
const STEP_VALIDATORS: Record<StepId, (c: StepCtx) => RaisonDuRefus | null> = {
  species: ({ sp }) => (sp ? null : { motif: 'creationInachevee', reste: 'race' }),
  variante: ({ d, sp, cat }) => {
    if (d.variante === undefined) return { motif: 'creationInachevee', reste: 'variante' };
    return d.variante && sp && !poseDeLaVariante(sp, d.variante, cat) ? { motif: 'creationInachevee', reste: 'mutation' } : null;
  },
  career: ({ d, sp, level, cat }) => {
    if (!d.careerId) return { motif: 'creationInachevee', reste: 'carriere' };
    // La carrière reste offerte au brouillon (`carrieresOffertes`) : changer d'espèce ou rétablir le filtre ne laisse pas
    // passer une carrière hors liste.
    if (sp && !carrieresOffertes(d, cat).some((c) => c.id === d.careerId)) return { motif: 'carriereHorsEspece' };
    if (!level) return { motif: 'carriereSansNiveau1' };
    const quota = gainDeCarriere(d, cat).dotations ?? 0;
    if (d.dotationsDuNiveauSuivant.length > quota) return { motif: 'dotationsDuNiveauSuivant', n: quota, actuel: d.dotationsDuNiveauSuivant.length };
    return null;
  },
  options: ({ d, cat }) => {
    if (prisesDuBrouillon(d, cat).some((p) => mutationDOptionATirer(d, p.option.id, cat))) return { motif: 'creationInachevee', reste: 'mutation' };
    const sansUtilisation = utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, 'option') && !d.specChoices[u.adresse]);
    if (sansUtilisation) return { motif: 'utilisationDuTalent', talent: { id: sansUtilisation.ref.id } };
    return refusDesCarrieresVecues(d, cat);
  },
  chars: ({ d, sp, cat }) => {
    if (!sp) return { motif: 'creationInachevee', reste: 'race' };
    if (d.charMode !== 'repartition' && !caracteristiquesTirees(d)) return { motif: 'creationInachevee', reste: 'caracteristiques' };
    if (d.charMode === 'repartition') {
      const v = validatePointBuy(d.pointBuy as Record<CharKey, number>, procedureDe(d).caracteristiques.points, pointsARepartir(d, cat));
      if (!v.ok) return { motif: 'repartitionDesPoints', raison: v.reason };
    }
    if (d.charMode === 'reassigne') {
      const idx = CHAR_KEYS.map((k) => d.assignment[k]);
      if (new Set(idx).size !== 10) return { motif: 'reassignationUnique' };
    }
    const augmentations = repartition(d, 'augmentation', cat);
    if (procedureDe(d).caracteristiques.quotaExact ? augmentations.total !== augmentations.quota : augmentations.total > augmentations.quota)
      return { motif: procedureDe(d).caracteristiques.quotaExact ? 'augmentationsDeCaracteristiques' : 'bonusDeCaracteristiques', n: augmentations.quota, actuel: augmentations.total };
    const destin = repartition(d, 'destin', cat);
    if (destin.total !== destin.quota) return { motif: 'destinEtResilience', n: destin.quota, actuel: destin.total };
    return null;
  },
  star: ({ d, cat }) => {
    const sansUtilisation = utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, 'signe') && !d.specChoices[u.adresse]); // ADE II 18 l.26 ; LDB 09 l.40 ; LDB 10 l.17
    return sansUtilisation ? { motif: 'utilisationDuTalent', talent: { id: sansUtilisation.ref.id } } : null;
  },
  skills: ({ d, sp, cat }) => {
    if (!sp) return { motif: 'creationInachevee', reste: 'race' };
    return refusDesCompetencesDeRace(d, cat) ?? refusDesTalentsDeRace(d, cat) ?? refusDesCompetencesDeCarriere(d, cat) ?? refusDuTalentDeCarriere(d, cat) ?? refusDesSortsAuChoix(d, cat);
  },
  trappings: ({ d, cat }) => {
    if (ilManqueUnDe(d, 1, cat)) return { motif: 'creationInachevee', reste: 'bourse' };
    const unresolved = unresolvedTrappingSlots(d, cat);
    if (unresolved.length) return { motif: 'optionAChoisir', option: dataLabel(unresolved[0]!) };
    return d.entrepriseDeDepart ? refusDeLEntrepriseDuBrouillon(d, d.entrepriseDeDepart, cat) : null;
  },
  details: ({ d, cat }) => {
    if (!d.label.trim()) return { motif: 'creationInachevee', reste: 'nom' };
    // HEPG 20 l.21-26 ; DPG 19 l.99
    if (d.age === undefined && ageDesOptions(prisesDuBrouillon(d, cat))) return { motif: 'creationInachevee', reste: 'age' };
    return null;
  },
  presentation: () => null,
};

export function validateStep(d: CreatorDraft, id: StepId, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return STEP_VALIDATORS[id]({ d, sp: draftSpecies(d, cat), level: draftLevel(d, 1, cat), cat });
}

const D_100: DiceSpec = { n: 1, sides: 100 };

/** Le refus d'un brouillon dont un jet gardé n'est pas un total naturel du dé qui l'a tiré ; `null` sinon. Un jet dont
 *  `cat` ne porte plus le dé pour `d` (espèce, variante, banque ou adresse absente) ne se juge pas. Le jet d'espèce d'une
 *  recrue (`especeParLaCarriere`), 1d(total) au total du moment du tirage, se juge au dé du Tableau, que ce total ne
 *  dépasse jamais (`rangeesAdmissibles`). LDB 04 l.91 ; LDB 05 l.208-212, LDB 06 l.21, l.168, l.236, l.258-264, l.305-317,
 *  LDB 06 l.385-452 ; AA 10 l.5-9 ; ADE II 18 l.9 ; #6048 */
export function refusDesJets(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const tombe = (jet: number | undefined, de: DiceSpec = { n: 1, sides: 0 }) => {
    const { min, max } = plageNaturelle(de);
    return Number.isInteger(jet) && jet! >= min && jet! <= max;
  };
  const sp = draftSpecies(d, cat);
  const talents = (sp ? optionsDesTalentsDEspece(sp, d.speciesTalentChoices) : []).flatMap((option, i) => (option && 'table' in option
    ? Array.from({ length: option.pick }, (_, j) => ({ jets: d.jetsDesTalents[adresseDeCreation.especeTirage(i, j)] ?? [], de: tableDeTalents(option.table, cat).die }))
    : []));
  const banque = d.jetsDuNom && banqueDeNoms(d.jetsDuNom.race, d.apparence.sex, cat);
  // Le jet d'âge d'une option que `cat` ne tient plus ne se juge pas.
  const tenues = new Set<string>(prisesDuBrouillon(d, cat).map((p) => p.option.id));
  const ageOrphelin = Object.entries(d.options ?? {}).some(([id, o]) => o.rangee && !tenues.has(id));
  const physique = d.jetsDuPhysique ? desDuPhysique(d, cat).filter((x) => x.trait !== 'age' || !ageOrphelin) : [];
  const dansLeursDes = [...d.charFaces, ...d.facesDeLaBourse].every((face) => tombe(face, { n: 1, sides: 10 }))
    && (!d.speciesRoll || tombe(d.speciesRoll.roll, randomSpeciesTable(especesOffertes(d, cat), cat).die))
    && (!sp || d.careerRolls.every(({ id, roll, second }) => {
      const variante = second && varianteDe(id, sp, cat);
      return tombe(roll, tableDeCarrieres(sp.refCareer?.id, d.coastalSwap, cat).die) && (!variante || tombe(second.roll, deDeLaTableTiree(variante)));
    }))
    && (d.starRollValue === undefined || !collectionDuCatalogue('stars', cat).length || tombe(d.starRollValue, starDie(cat)))
    && talents.every(({ jets, de }) => jets.every((jet) => tombe(jet, de)))
    && desDesDotations(d, cat).every(({ adresse, de }) => d.jetsDesDotations?.[adresse] === undefined || tombe(d.jetsDesDotations[adresse], de))
    && (!banque || d.jetsDuNom!.rangs.every((rang, i) => tombe(rang, { n: 1, sides: banque.reservoirs[i]?.length ?? 0 })))
    && Object.values(d.options ?? {}).every(({ jet, vecues }) => (jet === undefined || tombe(jet, D_100))
      && (!sp || Object.values(vecues ?? {}).every((v) => !v.jet || tombe(v.jet.roll, tableDeCarrieres(sp.refCareer?.id, d.coastalSwap, cat).die))))
    && (d.jetDeLaDestinee === undefined || tombe(d.jetDeLaDestinee, D_100))
    && (!physique.length || Object.entries(d.jetsDuPhysique ?? {}).every(([trait, jets]) => {
      const des = physique.filter((x) => x.trait === trait);
      if (!des.length) return true;
      return [jets].flat().every((jet, i) => tombe(jet, des[i]?.de));
    }));
  return dansLeursDes ? null : { motif: 'personnageIllisible' };
}

/** Le refus des jets du brouillon `d` sous le catalogue `cat` (`refusDesJets`), sinon sa première étape invalide
 *  (`validateStep`) ; `null` s'il est complet. */
export const refusDuBrouillon = (d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null =>
  refusDesJets(d, cat) ?? stepIds(d, cat).map((id) => validateStep(d, id, cat)).find((e) => e !== null) ?? null;

// ── Construction finale ──
/** Le héros que bâtit le brouillon `d`, sous l'id `id` (absent : un id neuf de `idNeuf`) ; `idNeuf` forge aussi les uids de
 *  ses objets (`heroDesChoix`). Une dotation à dés sans total (`jetsDesDotations`) n'est pas matérialisée. LDB 06 l.236 */
export function buildHero(d: CreatorDraft, idNeuf: FabriqueDId, id: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const sp = draftSpecies(d, cat);
  if (!sp) throw new Error('Aucune race choisie');
  const proc = procedureDe(d);
  const { pas } = proc.competencesDeCarriere;
  const horsPas = Object.entries(d.skillAdvances).find(([, v]) => v % pas !== 0);
  if (horsPas) throw new Error(`Compétence de carrière « ${horsPas[0]} » : ${horsPas[1]} points, hors du pas de ${pas} (CRB 014 l.21 ; CRB 015 l.7).`);
  const { base, augmentations } = ventilation(d);
  const chars = draftChars(d, cat);
  for (const [k, n] of Object.entries(base) as [CharKey, number][]) chars[k] += n;
  const jets = d.jetsDesDotations ?? {};
  const aTirer = new Set<string>(desDesDotations(d, cat).flatMap(({ adresse }) => (jets[adresse] === undefined ? [adresse] : [])));
  const dotations = resolveTrappingChoices(dotationsDuBrouillon(d, cat), d.trappingChoices ?? {}, cat)
    .filter(({ adresse }) => !aTirer.has(adresse))
    .map(({ adresse, ref }) => resoudreLesDotations([ref], (de) => totalDuDe(de, jets[adresse])));
  const prises = prisesDuBrouillon(d, cat);
  const hero = heroDesChoix({
    careerId: d.careerId,
    espece: sp,
    progression: proc.progression,
    reserves: reservesDeDepart(d, cat),
    langues: languesDEspece(d, cat),
    options: prises,
    augmentationsDonnees: [...augmentationsVecues(d, cat), ...talentsDEspece(d, cat).echanges.map(({ id, points }) => ({ ref: { id }, n: points }))],
    dotationsDuNiveauSuivant: d.dotationsDuNiveauSuivant,
    label: d.label.trim() || 'Aventurier',
    characteristics: chars,
    charAdvancesAlloc: augmentations,
    careerTalent: d.careerTalent,
    skillAdvances: d.skillAdvances,
    speciesSkillAdvances: { plus5: d.speciesPlus5, plus3: d.speciesPlus3 },
    speciesTalents: speciesTalentsAcquis(d, cat),
    specChoices: d.specChoices,
    starId: d.star,
    xpBonus: xpTotal(d, cat),
    dotations: { objets: dotations.flatMap((r) => r.objets), sommes: dotations.flatMap((r) => r.sommes), mentions: dotations.flatMap((r) => r.mentions) },
    choixDeDotation: d.trappingChoices,
    sortsChoisis: sortsRetenus(probeHero(d, true, true, cat), d.sortsChoisis, cat),

    variante: d.variante ? garanti(poseDeLaVariante(sp, d.variante, cat), d.variante.facultatif, 'variante offerte') : undefined,
    details: {
      age: d.age,
      height: d.height,
      yeux: d.yeux,
      cheveux: d.cheveux,
      ascendant: d.ascendant,
      dwellings: d.dwellings?.length ? d.dwellings : undefined,
    },
    motivation: modeleDe({ progression: proc.progression }).motivation ? entreeDe('motivations', d.motivation, cat)?.id : undefined,
    apparence: d.apparence,
    id,
    idNeuf,
  }, cat);
  appliquerLesOptions(hero, prises, pointsDeLEspece(d, cat) === 0, idNeuf, cat);
  if (d.star) hero.star = d.star;
  const faction = entreeDe('factions', d.faction, cat);
  if (faction) hero.faction = faction.id;
  if (d.entrepriseDeDepart) hero.entrepriseDeDepart = d.entrepriseDeDepart;
  if (d.personnage) hero.personnage = d.personnage;
  ecrireLesGrimoires(hero, cat);
  const destinee = destineeDuBrouillon(d, cat)?.rangee;
  if (destinee) hero.destinee = { nature: 'table', rangee: destinee.id };
  const culteBorne = culteDeLaSubstitution(d, cat);
  if (culteBorne) hero.culteBorne = culteBorne;
  return hero;
}

/** Id du héros d'un aperçu de création (`apercuDuHeros`). */
export const ID_D_APERCU = 'preview';

/** Le héros que le brouillon `d` bâtirait, pour un APERÇU (fiche vivante, page de présentation) : une lecture, qui
 *  n'entre jamais dans l'état. Il ne prend donc ni id de héros neuf ni uid d'objet à la source de l'état : ses objets
 *  tirent leurs uids d'une fabrique locale jetable. #2907 */
export function apercuDuHeros(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Combatant {
  return buildHero(d, fabriqueLocale(ID_D_APERCU), ID_D_APERCU, cat);
}

/** Le total déjà alloué des 40 Augmentations de carrière. */
export function careerAdvTotal(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number {
  return careerSkillEntries(d, cat).reduce((a, c) => a + (d.skillAdvances[c.cle] ?? 0), 0);
}

// ── Compteurs d'allocation (étapes 3 et 5) : valeur, bornes et écriture BORNÉE, lues par l'écran ET le geste ──
/** Un compteur d'allocation : la Caractéristique `k` des 100 Points (LDB 06 l.25), ses Augmentations de carrière
 *  (LDB 06 l.143), Destin ou Résilience (LDB 06 l.110), les Augmentations de la Compétence de carrière `cle`
 *  (LDB 06 l.219), ou celles de la Compétence `cle` d'une rangée vécue (HEPG 20 l.9). */
export type Compteur =
  | { genre: 'points'; k: CharKey }
  | { genre: 'augmentation'; k: CharKey }
  | { genre: 'destin'; k: 'fate' | 'resilience' }
  | { genre: 'competence'; cle: string }
  | { genre: 'vecue'; option: string; rangee: string; cle: string };
export type Repartition = Exclude<Compteur['genre'], 'vecue'>;

/** Les Points supplémentaires de l'espèce du brouillon, avant ses options. LDB 06 l.110 */
const pointsDeLEspece = (d: CreatorDraft, cat: Catalogue): number => (procedureDe(d).reservesDeLEspece ? draftSpecies(d, cat)?.fate.extra ?? 0 : 0);

/** Le total posé et le quota de la répartition `r` ; l'étape la valide quand ils sont égaux. */
export function repartition(d: CreatorDraft, r: Repartition, cat: Catalogue = catalogueDuProcessus()): { total: number; quota: number } {
  switch (r) {
    case 'points': {
      const { cles, total } = pointsARepartir(d, cat);
      return { total: cles.reduce((a, k) => a + d.pointBuy[k], 0), quota: total };
    }
    case 'augmentation': {
      const quota = procedureDe(d).caracteristiques.augmentationsDeCarriere + (gainDesCaracteristiques(d, cat).bonusDeCarriere ?? 0);
      return { total: Object.values(d.charAdvancesAlloc).reduce((a, b) => a + (b ?? 0), 0), quota: careerCharKeys(d, cat).length ? quota : 0 };
    }
    case 'destin':
      return { total: d.fateSplit.fate + d.fateSplit.resilience, quota: pointsSupplementaires(pointsDeLEspece(d, cat), prisesDuBrouillon(d, cat)) };
    case 'competence':
      return { total: careerAdvTotal(d, cat), quota: procedureDe(d).competencesDeCarriere.quota };
  }
}

export function valeurDuCompteur(d: CreatorDraft, c: Compteur): number {
  switch (c.genre) {
    case 'points': return d.pointBuy[c.k];
    case 'augmentation': return d.charAdvancesAlloc[c.k] ?? 0;
    case 'destin': return d.fateSplit[c.k];
    case 'competence': return d.skillAdvances[c.cle] ?? 0;
    case 'vecue': return d.options?.[c.option]?.vecues?.[c.rangee]?.skillAdvances[c.cle] ?? 0;
  }
}

/** Les points d'espèce de la Compétence de clé `cle` (`cleDeCompetence`) : +5, +3 ou 0. LDB 06 l.168 ; CRB 008 l.59 */
function pointsDEspece(d: CreatorDraft, cle: string): number {
  const tenue = (r: RefDesignee) => refKey(r.id, r.spec) === cle;
  return d.speciesPlus5.some(tenue) ? 5 : d.speciesPlus3.some(tenue) ? 3 : 0;
}
/** Le plafond des Augmentations de carrière de la Compétence de clé `cle` : le plafond du barème, moins ses points
 *  d'espèce quand il se lit sur le total. LDB 06 l.219 ; CRB 015 l.29 */
export function plafondDeLaCompetence(d: CreatorDraft, cle: string): number {
  const { plafond, plafondAvecLEspece } = procedureDe(d).competencesDeCarriere;
  return plafondAvecLEspece ? plafond - pointsDEspece(d, cle) : plafond;
}
/** Le pas du compteur `c` : celui du barème de carrière pour une Compétence, 1 sinon. CRB 015 l.7 */
export const pasDuCompteur = (d: CreatorDraft, c: Compteur): number => (c.genre === 'competence' || c.genre === 'vecue' ? procedureDe(d).competencesDeCarriere.pas : 1);

/** Les bornes du compteur `c` : les 100 Points dans les bornes de la procédure ; une Augmentation, Destin ou Résilience
 *  jusqu'à ce que reste de sa répartition, une Compétence de carrière au plus `plafondDeLaCompetence`. Une
 *  Caractéristique hors des Points (`pointsARepartir`) ou hors carrière (`careerCharKeys`) est bornée à 0. */
export function bornesDuCompteur(d: CreatorDraft, c: Compteur, cat: Catalogue = catalogueDuProcessus()): { min: number; max: number } {
  if (c.genre === 'points') return pointsARepartir(d, cat).cles.includes(c.k) ? procedureDe(d).caracteristiques.points : { min: 0, max: 0 };
  if (c.genre === 'augmentation' && !careerCharKeys(d, cat).includes(c.k)) return { min: 0, max: 0 };
  const { total, quota } = repartitionDuCompteur(d, c, cat);
  const plafond = plafondDuCompteur(d, c, cat);
  return { min: 0, max: Math.min(plafond, valeurDuCompteur(d, c) + quota - total) };
}

/** Le total posé et le quota de la répartition que règle le compteur `c`. HEPG 20 l.9 */
export function repartitionDuCompteur(d: CreatorDraft, c: Compteur, cat: Catalogue = catalogueDuProcessus()): { total: number; quota: number } {
  if (c.genre !== 'vecue') return repartition(d, c.genre, cat);
  const v = rangeeVecue(d, c.option, c.rangee, cat);
  return v ? { total: totalVecu(v), quota: v.quota } : { total: 0, quota: 0 };
}
const totalVecu = ({ carriere }: RangeeVecue): number => Object.values(carriere.skillAdvances).reduce((a, n) => a + n, 0);

/** Le plus que le compteur `c` porte, quoi qu'il reste de sa répartition. LDB 06 l.25, l.219 ; HEPG 20 l.9 */
export function plafondDuCompteur(d: CreatorDraft, c: Compteur, cat: Catalogue = catalogueDuProcessus()): number {
  switch (c.genre) {
    case 'points': return bornesDuCompteur(d, c, cat).max;
    case 'competence': return plafondDeLaCompetence(d, c.cle);
    case 'vecue': return rangeeVecue(d, c.option, c.rangee, cat)?.parCompetence ?? 0;
    case 'augmentation': case 'destin': return repartition(d, c.genre, cat).quota;
  }
}

/** Pose `v` au compteur `c` dans ses bornes (`bornesDuCompteur`) et à son pas (`pasDuCompteur`) ; une valeur hors bornes
 *  ou hors pas rend le brouillon INCHANGÉ, sauf une baisse vers le plancher. */
export function withCompteur(d: CreatorDraft, c: Compteur, v: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { min, max } = bornesDuCompteur(d, c, cat);
  if (v < min || v % pasDuCompteur(d, c) !== 0 || (v > max && v > valeurDuCompteur(d, c))) return d;
  switch (c.genre) {
    case 'points': return { ...d, pointBuy: { ...d.pointBuy, [c.k]: v } };
    case 'augmentation': return { ...d, charAdvancesAlloc: { ...d.charAdvancesAlloc, [c.k]: v } };
    case 'destin': return { ...d, fateSplit: { ...d.fateSplit, [c.k]: v } };
    case 'competence': return { ...d, skillAdvances: { ...d.skillAdvances, [c.cle]: v } };
    case 'vecue': {
      const { carriere } = garanti(rangeeVecue(d, c.option, c.rangee, cat), c.rangee, 'rangée vécue');
      return avecLaCarriereVecue(d, c.option, c.rangee, { ...carriere, skillAdvances: { ...carriere.skillAdvances, [c.cle]: v } });
    }
  }
}

/** Le refus des rangées vécues : une Carrière offerte à chacune, ses points tous posés, chaque Compétence augmentée désignée.
 *  HEPG 20 l.9 */
function refusDesCarrieresVecues(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const { pas } = procedureDe(d).competencesDeCarriere;
  const vecues = rangeesVecuesDuBrouillon(d, cat);
  const offertes = new Set<string>(vecues.length ? carrieresDeLEspece(d, cat).map((c) => c.id) : []);
  for (const v of vecues) {
    if (!v.carriere.careerId) return { motif: 'optionAChoisir', option: dataLabel(v.rangee.label) };
    if (!offertes.has(v.carriere.careerId)) return { motif: 'carriereHorsEspece' };
    const total = totalVecu(v);
    if (total !== v.quota) return { motif: 'augmentationsDeCarriere', n: v.quota / pas, actuel: total / pas };
    const sansSpec = competencesVecues(v, cat).find((c) => !c.designee && v.carriere.skillAdvances[c.cle]);
    if (sansSpec) return { motif: 'specialisationAChoisir', competence: dataLabel(advancementLabel('skills', sansSpec.ref, cat)) };
    const depassee = competencesVecues(v, cat).find((c) => (v.carriere.skillAdvances[c.cle] ?? 0) > v.parCompetence);
    if (depassee) return { motif: 'maxAugmentationsParCompetence', max: v.parCompetence / pas, competence: refLabel('skills', depassee.designee ?? { id: depassee.ref.id }, undefined, cat) };
  }
  return null;
}

// ── Étape 5 « Compétences & Talents » — refus PAR SOUS-ÉCRAN (5a/5b/5c, charte Atelier), SOURCE UNIQUE. ──
/** 5a — Compétences de race : quotas de la procédure posés, sans doublon, Spécialisations choisies (LDB 06 l.168). */
function refusDesCompetencesDeRace(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const { plus5, plus3 } = quotasDEspece(d, cat);
  if (d.speciesPlus5.length !== plus5 || d.speciesPlus3.length !== plus3)
    return { motif: 'competencesDEspece', plus5, plus3 };
  const cles = [...d.speciesPlus5, ...d.speciesPlus3].map((r) => refKey(r.id, r.spec));
  if (new Set(cles).size !== cles.length) return { motif: 'competenceDEspeceDouble' };
  const sansSpec = [...d.speciesPlus5, ...d.speciesPlus3].find((r) => attendSaSpec(r, cat));
  if (sansSpec) return { motif: 'specialisationAChoisir', competence: refLabel('skills', sansSpec, undefined, cat) };
  return null;
}
/** Entrées d'espèce « A ou B » : un choix requis quand il y en a ; puis l'utilisation de chaque Talent d'espèce octroyé
 *  qui la laisse au choix (`utilisationsOctroyees`) ; enfin, un échange tenu contre un Talent tiré, refusé
 *  (`refusDeLEchange`). LDB 06 l.168 ; LDB 09 l.40 ; LDB 10 l.17-18 ; VDM 19 l.59 */
function refusDesTalentsDeRace(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const ouvert = speciesTalentChoiceEntries(d, cat).find((e) => d.speciesTalentChoices[e.adresse] == null);
  if (ouvert) return { motif: 'optionAChoisir', option: dataLabel(advancementLabel('talents', ouvert.ref, cat)) };
  const sansUtilisationOctroyee = utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, 'espece') && !d.specChoices[u.adresse]);
  if (sansUtilisationOctroyee) return { motif: 'utilisationDuTalent', talent: { id: sansUtilisationOctroyee.ref.id } };
  if (tiragesDeTalentAFaire(d, cat).length) return { motif: 'creationInachevee', reste: 'talents' };
  const [sansUtilisation] = tiragesSansUtilisation(d, cat);
  if (sansUtilisation) return { motif: 'utilisationDuTalentTire', talent: { id: sansUtilisation.ref.id } };
  for (const { id, adresse } of talentsDEspece(d, cat).echanges) {
    const raison = refusDeLEchange(d, id, adresse, cat);
    if (raison) return { motif: 'competencePrise', competence: { id }, raison };
  }
  return null;
}
/** 5b — les Augmentations de carrière réparties, à leur pas, au plus `plafondDeLaCompetence`, Spécialisations choisies.
 *  LDB 06 l.219 ; CRB 015 l.12, l.29 */
function refusDesCompetencesDeCarriere(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const prise = careerSkillEntries(d, cat).find((c) => c.ref.choix != null && c.designee?.spec != null && !c.libre(c.designee.spec));
  if (prise?.designee) return { motif: 'competencePrise', competence: prise.designee, raison: { motif: 'takenByOther' } };
  const { total, quota } = repartition(d, 'competence', cat);
  const { plafond, pas } = procedureDe(d).competencesDeCarriere;
  if (total !== quota) return { motif: 'augmentationsDeCarriere', n: quota / pas, actuel: total / pas };
  const porteur = probeHero(d, true, undefined, cat);
  for (const c of careerSkillEntries(d, cat)) {
    const adv = d.skillAdvances[c.cle] ?? 0;
    const competence = c.designee ? refLabel('skills', c.designee, undefined, cat) : dataLabel(advancementLabel('skills', c.ref, cat));
    if (adv < 0 || adv > plafondDeLaCompetence(d, c.cle)) return { motif: 'maxAugmentationsParCompetence', max: plafond / pas, competence };
    if (adv % pas !== 0) return { motif: 'augmentationsParPas', pas, competence };
    if (adv > 0 && !c.designee) return { motif: 'specialisationAChoisir', competence };
    const avec = adv > 0 && c.designee ? incompatibiliteDe(porteur, { type: 'skill', id: c.designee.id }, cat) : null;
    if (avec && c.designee) return { motif: 'competencePrise', competence: c.designee, raison: { motif: 'incompatible', avec } };
  }
  return null;
}
/** Les sorts et les Prières au choix : exactement le quota de chaque liste (`choixDeSortsDuBrouillon`). */
function refusDesSortsAuChoix(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const liste = choixDeSortsDuBrouillon(d, cat).find((l) => l.retenus.length !== l.quota);
  return liste ? { motif: 'sortsAChoisir', liste: liste.libelle, n: liste.quota, actuel: liste.retenus.length } : null;
}

/** Trois sous-écrans de l'étape 5 (charte Atelier, dock d'onglets « a/b/c »). */
export type SkillsSub = 'race' | 'career' | 'talents';

/** Le refus du sous-écran `sub` de l'étape 5 : le sien, et non le premier blocage de `validateStep('skills')` ; `null`
 *  quand il est soldé. */
export function refusDuSousEcran(d: CreatorDraft, sub: SkillsSub, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!draftSpecies(d, cat)) return { motif: 'creationInachevee', reste: 'race' };
  switch (sub) {
    case 'race': return refusDesCompetencesDeRace(d, cat);
    case 'career': return refusDesCompetencesDeCarriere(d, cat);
    case 'talents': return refusDesTalentsDeRace(d, cat) ?? refusDuTalentDeCarriere(d, cat) ?? refusDesSortsAuChoix(d, cat);
  }
}
