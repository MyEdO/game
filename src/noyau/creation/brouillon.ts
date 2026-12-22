/**
 * Brouillon de création de personnage (état + dérivations PURES de l'assistant) — LDB 04/05.
 *
 * L'espèce, la carrière, les Caractéristiques, le signe astral, l'ascendant et les demeures célestes se tirent par la
 * porte des jets (`creationEnCours.ts`) : le jet tombé est STOCKÉ au brouillon (`speciesRoll`, `avecLeJetDEspece` ;
 * `careerRolls`, `avecLeJetDeCarriere`, `avecLeSecondLancer` ; `charFaces`, `avecLaFaceDeCaracteristique` ;
 * `starRollValue`, `avecLeJetDuSigne` ; `ascendant` et `dwellings`, `avecLeJetDeLAstre`), jamais re-tiré. LDB 04 l.91 ;
 * LDB 05 l.208-212, l.337-341 ; AA 02 l.109-113 ; ADE II 03 l.36-63, l.496, l.514 ; #6048
 *
 * Le reste de l'aléatoire est FIGÉ par des flux RNG seedés dérivés d'un seed unique tiré à l'ouverture
 * de l'assistant : re-calculer une dérivation redonne le MÊME résultat (anti-savescum), et les
 * bonus de PX des tirages acceptés sont perdus dès qu'on dévie du chemin RAW :
 *  - Talents d'espèce aléatoires (LDB 05 l.484, table l.514) : un flux par tirage et par rang de relance
 *    (`talentRerolls`) → re-résoudre avec d'autres choix « A ou B » ne re-tire pas les dés.
 *
 * AGENTIVITÉ (#393, amendement « ossature enforcée » 2026-07-15) : figé par le seed ≠ pré-affiché.
 * AUCUN résultat aléatoire n'existe à l'écran avant le GESTE du joueur — chaque famille de tirage
 * porte son drapeau de geste (`speciesRoll` absent, `careerRolls` vide, `charFaces` incomplet,
 * `starRollValue` absent, `ascendant` absent, `talentsRolled`, `wealthRoll`) ; le geste découvre un résultat déjà déterminé (zéro savescum), ou
 * le siège le pose sous « Dés fixés », et la validation d'étape EXIGE le geste.
 */
import type { RefusDuCanal } from '../../engine/journal';
import { fabriqueLocale, type FabriqueDId } from '../../engine/fabriqueDId';
import { tableTotale } from '../../lib/tableTotale';
import { CharKey, CHAR_KEYS, Characteristics, Combatant, type EntrepriseDeDepart, type HeroDetails, type ReferenceDeCouleur } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { formatMoney, fromBrass, toBrass, type Money, type Status } from '../../engine/money';
import { refusDeLEntrepriseDeDepart } from '../entreprises';
import {
  rangeesAdmissibles,
  randomSpeciesTable,
  type RangeeDeRaces,
  carriereAuJet,
  varianteAuJet,
  validatePointBuy,
  POINT_BUY_TOTAL,
  type PointsARepartir,
  rollInitialWealth,
  type TirageDeRichesse,
  tirerLesDetails,
  type JetsDuPhysique,
  rangeeDuSigneAuJet,
  signeAuJet,
  XP_STAR_ROLLED,
  pettySpellQuotaFor,
  applyStarOps,
} from '../../engine/creation';
import { listeEt, pluriel, t } from '../../i18n';
import {
  heroDesChoix,
  resolveSpeciesTalentsDetail,
  type TalentDEspece,
  competencesDeCarriere,
  repartitionDeCarriere,
  speciesSkillDefaults,
  auDe,
  designer,
  poolDuJoker,
  fluxDeCreation,
  cleDOption,
  optionsDesTalentsDEspece,
  baseDEspece,
  variationDEspece,
  caracteristiquesDeLEspece,
  variantesDeLEspece,
  poseDeLaVariante,
  type ReferenceDeVariante,
  type ChoixDeCreation,
  type ReservesDeDepart,
  type CompetenceDeCarriere,
  type QuotasDEspece,
} from '../../engine/character';
import { adresseDeCreation, deFamille, tirageSous, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import {
  dotationsDeLaClasse,
  dotationsDuPnj,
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
} from '../../data/schemas/catalogue/carrieresAleatoires';
import type { TrappingRef } from '../../data/schemas/grammaire/reference';
import {
  MODELES_DE_PROGRESSION,
  especeDuModele,
  modeleDe,
  type ChampDHistorique,
  type CleDeProgression,
  type EspeceDuModele,
} from '../../engine/modeleDeProgression';
import { champDHistoriqueOuvert } from '../../engine/session';
import { procedureDe, type CharMode, type Gain, type MethodeTenue } from './procedure';
import { type RefDesignee, type RefASpecialisation, memeSpecialisation } from '../../data/schemas/grammaire/ref';
import { advancementLabel, refLabel, trappingRefLabel, type AdvancementRef } from '../../data/schemas/catalogue/libelles';
import { levelsForCareer } from '../../data/schemas/catalogue/porteurs';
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
import { documentDeRace } from '../../data/schemas/catalogue/creation';
import type { TirageDeTalents } from '../../data/schemas/grammaire/avancement';
import type { Appearance } from '../../engine/authoringAppearance';
import type { TirageDeCaracteristique } from '../../engine/statblock';
import { generateName } from '../../engine/names';
import { makeRNG, type DiceSpec } from '../../engine/dice';
import { resoudreLesDotations } from '../../engine/items';
import { findTableEntry } from '../../engine/tables';
import { cleDuTrait } from '../../engine/statEntry';
import type { TraitPose } from '../../data/schemas/grammaire/reference';
import { sexeSchema, type Sexe } from '../../data/schemas/grammaire/valeurs';

type SpeciesData = EntreeDuDataset<'species'>;
type CareerData = EntreeDuDataset<'careers'>;
type CareerLevelData = EntreeDuDataset<'careerLevels'>;
/** Le jet de carrière puis son second lancer si une variante a été tirée. AA 02 l.109-113 ; VDM 03 l.17-19 */
interface JetDeCarriere { roll: number; id: string; second?: { roll: number; id: string } }


/** Le brouillon = les choix de création (`ChoixDeCreation`, en ids) + l'état de l'assistant. */
export interface CreatorDraft
  extends Required<Pick<ChoixDeCreation, 'seed' | 'specChoices' | 'speciesTalentChoices' | 'randomSpecPicks' | 'talentRerolls' | 'skillAdvances' | 'pettySpells'>>,
    Pick<ChoixDeCreation, 'careerTalent' | 'trappingChoices' | 'talentsRolled'>,
    Pick<HeroDetails, 'age' | 'height' | 'eyes' | 'hair'> {
  /** Clé de la procédure de création (`procedureDe`), posée à l'ouverture : celle de la règle `creation-5e` active,
   *  sinon celle du cœur de la partie (`coeurDeLaPartie`). */
  procedure: CleDeProgression;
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
  // 2) Carrière
  /** `id` STABLE de la carrière (`CareerData.id`) — ≠ libellé. */
  careerId: string;
  /** La Classe dont les carrières s'offrent (`withClasse`) ; absente, celle de la carrière choisie. */
  classeOuverte?: string;
  ignoreRestrictions: boolean;
  /** Remplacer les Riverains par les CÔTIERS dans la table de tirage (MDG 09 l.9 : choix du joueur
   *  AVANT de lancer les dés). Le d100 est figé par le seed : basculer re-lit le MÊME jet sur l'autre
   *  table (zéro savescum) — les jets sont donc réinitialisés au changement. */
  coastalSwap: boolean;
  /** Jets de carrière figés, dans l'ordre : le premier, les deux de plus, puis les relances libres. Chacun porte son
   *  second lancer s'il a été fait ; son offre se lit par `offreDuJet`. LDB 05 l.208-212 ; AA 02 l.109-113 */
  careerRolls: JetDeCarriere[];
  /** Dotations du Niveau 2 retenues au titre des jets de carrière gardés, par rang dans la liste du Niveau. CRB 013 l.11-15 */
  dotationsDuNiveauSuivant: number[];
  // 3) Caractéristiques
  charMode: CharMode;
  /** Les faces des d10 tombés des dix 2d10, deux par Caractéristique dans l'ordre de `CHAR_KEYS`
   *  (`avecLaFaceDeCaracteristique`) : vide avant le geste « Tirer aux dés », vidé par la relance. LDB 05 l.337 */
  charFaces: readonly number[];
  /** Nombre de relances des dix 2d10 (0 = tirage initial ; >0 → bonus perdus, RAW l.341). */
  charRerolls: number;
  /** Réassignation : pour chaque Caractéristique, l'INDEX du jet (permutation de 0..9). */
  assignment: Record<CharKey, number>;
  /** Répartition manuelle de 100 Points (min 4 / max 18, l.341). */
  pointBuy: Record<CharKey, number>;
  /** Répartition sur les 3 Caractéristiques de carrière (`repartition(d, 'augmentation')`). LDB 05 l.459 ; CRB 014 l.11, l.15 */
  charAdvancesAlloc: Partial<Record<CharKey, number>>;
  fateSplit: { fate: number; resilience: number };
  // 4) Compétences & Talents
  /** Compétences d'espèce à +5 / +3 (LDB 05 l.484) — `ChoixDeCreation.speciesSkillAdvances`. */
  speciesPlus5: RefDesignee[];
  speciesPlus3: RefDesignee[];
  // 5) Possessions
  /** Bourse de départ TIRÉE (LDB 05 l.578) — geste explicite requis (#393 correctif
   *  d'agentivité : le montant, bien que déterministe côté `draftWealth`, ne s'affiche PLUS avant
   *  que le joueur ait pressé « Tirer aux dés » — jamais un résultat pré-rempli au montage). */
  wealthRoll?: boolean;
  /** L'Entreprise de départ choisie (`withEntrepriseDeDepart`), son apport débité de la bourse tirée (`richesseDeDepart`).
   *  ADE3 06 l.20 */
  entrepriseDeDepart?: EntrepriseDeDepart;
  /** Le total naturel des dés de chaque dotation (`desDesDotations`), sous son adresse. LDB 05 l.552 */
  jetsDesDotations?: Record<AdresseDeCreation, number>;
  // 6) Détails
  /** Le total naturel des dés de chaque trait du physique tiré (`rollDraftDetails`) : absent avant le geste.
   *  LDB 05 l.701-768 */
  jetsDuPhysique?: JetsDuPhysique;
  label: string;
  motivation: string;
  ambitionShort: string;
  ambitionLong: string;
  // 3bis) Signe astral (ADE II 3 — étape optionnelle, gated par la règle creation-signes-astraux)
  /** Signe astral choisi — `id` STABLE (≠ libellé) ; son `effect` est appliqué aux attributs de départ. */
  star?: string;
  /** Le signe TIRÉ (`id`, `avecLeJetDuSigne`). ADE II 03 l.36 */
  starRoll?: string;
  /** Le d100 tombé du signe tiré. ADE II 03 l.36 */
  starRollValue?: number;
  /** L'`id` de la rangée imprimée de l'ascendant et celle de chaque demeure céleste (`house`, id de `celestialHouses`).
   *  ADE II 03 l.492-514 */
  ascendant?: string;
  dwellings?: { house: string; sign: string }[];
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
    talentRerolls: {},
    talentsRolled: false,
    specChoices: {},
    skillAdvances: {},
    pettySpells: [],
    label: '',
    motivation: '',
    ambitionShort: '',
    ambitionLong: '',
    apparence: { sex: 'M' },
  };
}

/** Les champs d'historique du brouillon tirés de `hero`, vides quand son modèle ne les ouvre pas (`champDHistoriqueOuvert`). */
export function historiqueDuHeros(hero: Combatant): Pick<CreatorDraft, ChampDHistorique> {
  const ouvert = (champ: ChampDHistorique, texte: string | undefined) => (champDHistoriqueOuvert(hero, champ) ? texte ?? '' : '');
  return { motivation: ouvert('motivation', hero.motivation), ambitionShort: ouvert('ambitionShort', hero.details?.ambitionShort), ambitionLong: ouvert('ambitionLong', hero.details?.ambitionLong) };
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
  const withSp = withSpecies(d, speciesId);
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
    eyes: hero.details?.eyes,
    hair: hero.details?.hair,
    star: hero.star,
    ascendant: hero.details?.ascendant,
    dwellings: hero.details?.dwellings,
    apparence,
  };
}

/** Les espèces que la procédure du brouillon offre, ouvertes par leur règle (`ouvertParSaRegle`), dans l'ordre de leur
 *  donnée. LDB 04 l.91 ; CRB 006 l.5 */
export function especesOffertes(d: Pick<CreatorDraft, 'procedure'>, cat: Catalogue = catalogueDuProcessus()): SpeciesData[] {
  switch (MODELES_DE_PROGRESSION[d.procedure].especes.type) {
    case 'ldb': return collectionDuCatalogue('species', cat).filter((e) => ouvertParSaRegle(e, cat));
    case 'crb': return collectionDuCatalogue('especesCrb', cat).flatMap((e) => especeDuModele(d.procedure, e.id, cat) ?? []).filter((e) => ouvertParSaRegle(e, cat));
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
 *  Destin et Fortune du CRB), plus la Fortune d'une espèce tirée gardée et le Destin d'Oh Fickle Fate. LDB 05 l.426 ;
 *  CRB 006 l.7, l.27 ; CRB 016 l.69 */
export function reservesDeDepart(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): ReservesDeDepart {
  const sp = draftSpecies(d, cat);
  const base: ReservesDeDepart = (() => {
    switch (MODELES_DE_PROGRESSION[d.procedure].especes.type) {
      case 'ldb': return { fate: (sp?.fate.fate ?? 0) + d.fateSplit.fate, resilience: (sp?.fate.resilience ?? 0) + d.fateSplit.resilience };
      case 'crb': {
        const e = entreeDe('especesCrb', d.speciesId, cat);
        return { fate: e?.fate ?? 0, fortuneDeBase: e?.fortune ?? 0 };
      }
    }
  })();
  const champ = modeleDe({ progression: procedureDe(d).progression }).reserves.baseDeLaFortune;
  const reserves: ReservesDeDepart = { ...base, fate: base.fate + ohFickleFate(d, cat) };
  reserves[champ] = (reserves[champ] ?? 0) + (gainDEspece(d).fortune ?? 0);
  return reserves;
}

/** Race du brouillon — `undefined` tant qu'aucune n'est choisie (page blanche, id vide). */
export const draftSpecies = (d: Pick<CreatorDraft, 'procedure' | 'speciesId'>, cat: Catalogue = catalogueDuProcessus()): EspeceDuModele | undefined => (d.speciesId ? especeDuModele(d.procedure, d.speciesId, cat) : undefined);
/** Les quotas de Compétences d'espèce du brouillon : ceux de sa procédure (LDB 05 l.484 ; CRB 008 l.59), plafonnés au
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
/** Le niveau `niveau` de la carrière du brouillon, le premier par défaut. */
export const draftLevel = (d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): CareerLevelData | undefined =>
  levelsForCareer(d.careerId, cat).find((l) => l.level === niveau);
/** Caractéristiques de carrière du Niveau 1 (clés `CharKey` stables) sur lesquelles se répartissent
 *  les 5 Augmentations gratuites de création (LDB 05 l.459). La donnée EST déjà en `CharKey`
 *  (« CT », « F »… ; cf. le champ characteristics de CareerLevelData). SOURCE UNIQUE
 *  partagée par la grille d'allocation et `validateStep` (plus de re-dérivation divergente). */
export const careerCharKeys = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CharKey[] => {
  const niveau = draftLevel(d, 1, cat);
  const sp = draftSpecies(d, cat);
  const caracs = sp ? caracteristiquesDeLEspece(sp) : CHAR_KEYS;
  return niveau ? availableChars([niveau], 1).filter((k) => caracs.includes(k)) : [];
};

// ── 1) Espèce ──

/** Les espèces offertes au brouillon `d` (`especesOffertes`) qui offrent la carrière `carriere` (`carrieresOffertes`).
 *  CRB 006 l.5-17 ; CRB 013 l.7-9 */
export function especesQuiOffrent(d: CreatorDraft, carriere: string, cat: Catalogue = catalogueDuProcessus()): SpeciesData[] {
  return especesOffertes(d, cat).filter((s) => carrieresOffertes(withSpecies(d, s.id), cat).some((c) => c.id === carriere));
}

/** `d`, la recrue de la carrière `carriere` : sa carrière posée d'abord, son espèce tirée parmi celles qui l'offrent
 *  (`rangeesDuTirageDEspece`). Le siège qui crée son héros tire le Tableau entier. LDB 04 l.91 ; CRB 013 l.7-9 */
export const recrueDeLaCarriere = (d: CreatorDraft, carriere: string): CreatorDraft => ({ ...withCareer(d, carriere), especeParLaCarriere: true });

/** Les rangées que tire l'espèce de `d` : le Tableau des Races aléatoires de ses espèces offertes ; la recrue d'une carrière
 *  (`especeParLaCarriere`), restreint aux espèces qui l'offrent (`rangeesAdmissibles`), vide si aucune.
 *  LDB 04 l.91 ; CRB 006 l.5-17 ; CRB 013 l.7-9 */
export function rangeesDuTirageDEspece(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RangeeDeRaces[] {
  const offertes = especesOffertes(d, cat);
  if (!d.especeParLaCarriere) return randomSpeciesTable(offertes, cat).entries;
  return rangeesAdmissibles(offertes, new Set(especesQuiOffrent(d, d.careerId, cat).map((s) => s.id)), cat);
}

/** `d` au jet `jet` du tirage de son espèce (`rangeesDuTirageDEspece`) : la rangée atteinte, figée (`speciesRoll`), et
 *  son espèce nominale choisie, que le joueur peut changer pour une autre de la rangée. LDB 04 l.91 ; ADE I 02 l.257 */
export function avecLeJetDEspece(d: CreatorDraft, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { ids } = findTableEntry(rangeesDuTirageDEspece(d, cat), jet);
  return withSpecies({ ...d, speciesRoll: { roll: jet, ids } }, ids[0]);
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

export function withSpecies(d: CreatorDraft, id: string): CreatorDraft {
  if (id === d.speciesId) return d;
  // Changer d'espèce invalide les choix dépendants (compétences/talents d'espèce, carrière tirée, dotations offertes
  // au porteur de l'espèce, `draftPorteur`, variante) — le geste des Talents aléatoires compris (la table des tirages appartient à l'espèce).
  const { variante: _variante, ...sansVariante } = d;
  return {
    ...sansVariante,
    speciesId: id,
    classeOuverte: undefined,
    speciesPlus5: [],
    speciesPlus3: [],
    speciesTalentChoices: {},
    randomSpecPicks: {},
    talentRerolls: {},
    specChoices: horsAdresses(d.specChoices, (a) => deFamille(a, 'espece', 'ajout')),
    talentsRolled: false,
    pettySpells: [],
    careerRolls: [],
    trappingChoices: {},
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
/** Le remplacement d'une portion de la colonne (MDG 09 l.9) s'offre-t-il à cette espèce ? Oui si une
 *  portion porte sa colonne. */
export const coastalSwapAvailable = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): boolean => {
  const col = draftSpecies(d, cat)?.refCareer;
  return col !== undefined && portionDeLaColonne(col, cat) !== undefined;
};

/** Les carrières offertes au choix du brouillon (`careersForSpecies`) : celles ouvertes à son espèce, toutes celles
 *  qu'ouvre leur règle sans le filtre de race ; aucune sans espèce. Le jet de carrière lit la table (`avecLeJetDeCarriere`). */
export function carrieresOffertes(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CareerData[] {
  const sp = draftSpecies(d, cat);
  if (!sp) return [];
  return careersForSpecies(sp, d.ignoreRestrictions, cat);
}

/** Bascule Riverains ↔ Côtiers (MDG 09 l.9 : « avant de lancer les dés ») — VERROUILLÉE dès qu'un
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
 *  sa carrière, les deux de plus s'offrent au choix, une relance libre engage la sienne. LDB 05 l.210-212 ; MDG 09 l.9 */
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
 *  déjà fait, ou si sa carrière n'en a pas pour l'espèce. AA 02 l.109-113 ; VDM 03 l.17-19 */
export function varianteDuJet(d: CreatorDraft, i: number, cat: Catalogue = catalogueDuProcessus()) {
  const sp = draftSpecies(d, cat);
  const jet = d.careerRolls[i];
  return sp && jet && !jet.second ? varianteDe(jet.id, sp, cat) : undefined;
}
/** Le brouillon `d` et le second lancer `jet` de son jet de carrière `i` (`varianteAuJet`) : il engage, sa carrière
 *  devient celle du brouillon ; aucun sans variante à tirer (`varianteDuJet`). AA 02 l.109-113 ; VDM 03 l.17-19 */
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
  // AA 05 l.137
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
  levelsForCareer(d.careerId, cat).find((l) => l.level === 2)?.trappings ?? [];
/** Retient ou rend la dotation du Niveau 2 de rang `i` : retenue, elle se rend ; sinon elle se retient tant que le gain du
 *  jet de carrière gardé a de la place — au-delà, le brouillon est INCHANGÉ. CRB 013 l.11-15 */
export function withDotationDuNiveauSuivant(d: CreatorDraft, i: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (d.dotationsDuNiveauSuivant.includes(i)) return { ...d, dotationsDuNiveauSuivant: d.dotationsDuNiveauSuivant.filter((x) => x !== i) };
  if (!dotationsDuNiveauSuivantOffertes(d, cat)[i] || d.dotationsDuNiveauSuivant.length >= (gainDeCarriere(d, cat).dotations ?? 0)) return d;
  return { ...d, dotationsDuNiveauSuivant: [...d.dotationsDuNiveauSuivant, i] };
}
/** Ouvre les carrières de la Classe `id` ; la carrière choisie le reste jusqu'à ce qu'une autre soit choisie. */
export const withClasse = (d: CreatorDraft, id: string): CreatorDraft => ({ ...d, classeOuverte: id });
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
    pettySpells: [],
    charAdvancesAlloc: {},
    trappingChoices: {},
    jetsDesDotations: undefined,
    wealthRoll: false,
  };
}

// ── 3) Caractéristiques ──
/** Les d10 des dix 2d10, deux par Caractéristique. LDB 05 l.337 */
const FACES_DES_CARACTERISTIQUES = 2 * CHAR_KEYS.length;
/** Les dix 2d10 sont tombés (`charFaces` complet). LDB 05 l.337 */
export const caracteristiquesTirees = (d: CreatorDraft): boolean => d.charFaces.length === FACES_DES_CARACTERISTIQUES;
/** Le brouillon `d` à la face `face` du d10 suivant des dix 2d10 ; inchangé une fois les vingt tombées. LDB 05 l.337 */
export const avecLaFaceDeCaracteristique = (d: CreatorDraft, face: number): CreatorDraft =>
  caracteristiquesTirees(d) ? d : { ...d, charFaces: [...d.charFaces, face] };
/** Les dix 2d10 tombés, en paires [d10, d10] dans l'ordre de `CHAR_KEYS` ; aucune avant la vingtième face. */
export function charRollPairs(d: CreatorDraft): [number, number][] {
  if (!caracteristiquesTirees(d)) return [];
  return CHAR_KEYS.map((_k, i) => [d.charFaces[2 * i]!, d.charFaces[2 * i + 1]!]);
}
/** Le jet `paire` lu par la Caractéristique de base d'espèce `base` sous la procédure du brouillon (`variationDEspece`,
 *  ses d10 dans l'ordre de la paire) : le résultat de dé qu'elle en lit et la part fixe qui s'y ajoute. LDB 77 l.108 ;
 *  CRB 102 l.19 */
export function jetLu(d: CreatorDraft, base: number, paire: readonly [number, number]): TirageDeCaracteristique {
  const { des, fixe } = variationDEspece(base, d.procedure);
  return { jet: paire.slice(0, des).reduce((s, face) => s + face, 0), fixe };
}
/** Caractéristiques AVANT Augmentations gratuites et talents (base d'espèce incluse). Un jet, gardé ou réassigné, se
 *  lit sous la procédure du brouillon (`jetLu`). Une Caractéristique inexistante vaut 0 sans jet ni Point, son jet
 *  réassigné écarté ; un total négatif est ramené à 0 sous la règle `creation-plancher-des-caracteristiques`.
 *  LDB 05 l.337-341 ; LDB 77 l.108 ; CRB 014 l.5, l.15, l.17 ; CRB 102 l.19 */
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
 *  `creation-points-caracteristique-inexistante` par Caractéristique inexistante. LDB 05 l.341 ; CRB 014 l.15, l.17 */
export function pointsARepartir(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): PointsARepartir {
  const sp = draftSpecies(d, cat);
  const cles = sp ? caracteristiquesDeLEspece(sp) : CHAR_KEYS;
  return { cles, total: POINT_BUY_TOTAL - regle('creation-points-caracteristique-inexistante', cat) * (CHAR_KEYS.length - cles.length) };
}
/** La méthode des Caractéristiques tenue au regard de ses gains : les jets gardés ou réassignés tant qu'ils sont tirés
 *  sans relance, sinon `autre` ; `null` sur une page blanche. LDB 05 l.337-341 ; CRB 014 l.5-17 */
function methodeTenue(d: CreatorDraft, cat: Catalogue, tirees: boolean): MethodeTenue | null {
  if (!draftSpecies(d, cat)) return null;
  if (d.charMode === 'repartition' || d.charRerolls > 0) return 'autre';
  return tirees ? d.charMode : null;
}
/** Le gain de la méthode des Caractéristiques tenue. LDB 05 l.337-341 ; CRB 014 l.11, l.15, l.17 */
export function gainDesCaracteristiques(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Gain {
  const m = methodeTenue(d, cat, caracteristiquesTirees(d));
  return m ? procedureDe(d).caracteristiques.methodes[m] : {};
}
export const charsXp = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number => gainDesCaracteristiques(d, cat).px ?? 0;
/** Le gain qu'offre la méthode `mode` une fois les dix jets tirés. LDB 05 l.337-341 ; CRB 014 l.5-17 */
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
/** Relance les dix 2d10 : leurs faces s'effacent, que la porte fait retomber. LDB 05 l.341 */
export const rerollDraftChars = (d: CreatorDraft): CreatorDraft => ({ ...d, charRerolls: d.charRerolls + 1, charFaces: [] });
/** Méthode des Caractéristiques (LDB 05 l.337-341). */
export function withCharMode(d: CreatorDraft, charMode: CharMode): CreatorDraft {
  return charMode === d.charMode ? d : { ...d, charMode };
}
/** Réassignation (LDB 05 l.339) : le jet `idx` passe à `k`, la Caractéristique qui le portait prend l'ancien jet de `k`
 *  — `assignment` reste une permutation ; un `idx` hors des dix jets rend le brouillon INCHANGÉ. */
export function withAssignment(d: CreatorDraft, k: CharKey, idx: number): CreatorDraft {
  const holder = CHAR_KEYS.find((kk) => d.assignment[kk] === idx);
  if (!holder || holder === k) return d;
  return { ...d, assignment: { ...d.assignment, [k]: idx, [holder]: d.assignment[k] } };
}

/** PX du signe astral. ADE II 03 l.36 */
export const starXp = (d: CreatorDraft): number => (d.starRoll && d.star === d.starRoll ? XP_STAR_ROLLED : 0);

export const xpTotal = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number => speciesXp(d) + careerXp(d, cat) + charsXp(d, cat) + starXp(d);

/** La répartition sur les Caractéristiques de carrière, ventilée vers les Augmentations ou la valeur de base selon la
 *  procédure. LDB 05 l.463 ; CRB 014 l.11, l.21 */
function ventilation(d: CreatorDraft): Record<'augmentations' | 'base', Partial<Record<CharKey, number>>> {
  return { augmentations: {}, base: {}, [procedureDe(d).caracteristiques.repartitionVers]: d.charAdvancesAlloc };
}

// ── 3bis) Signe astral (ADE II 3) ──
/** Un astre du thème hors du signe astral : l'ascendant, ou une demeure céleste par son `id`. ADE II 03 l.496, l.514 */
export type Astre = 'ascendant' | { demeure: string };

/** Le signe astral de `d` posé au jet `jet` du Tableau des Signes astrologiques et au sous-jet `sousJet` d'une rangée à
 *  variantes (`signeAuJet`). ADE II 03 l.36-63 */
export function avecLeJetDuSigne(d: CreatorDraft, jet: number, sousJet: number | undefined, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const id = signeAuJet(jet, sousJet, cat);
  return { ...withStar(d, id), starRoll: id, starRollValue: jet };
}

/** L'ascendant ou la demeure céleste `astre` de `d` posé à la rangée imprimée du jet `jet` (`rangeeDuSigneAuJet`).
 *  ADE II 03 l.496, l.514 */
export function avecLeJetDeLAstre(d: CreatorDraft, astre: Astre, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const id = rangeeDuSigneAuJet(jet, cat);
  if (astre === 'ascendant') return { ...d, ascendant: id };
  return { ...d, dwellings: [...(d.dwellings ?? []).filter((x) => x.house !== astre.demeure), { house: astre.demeure, sign: id }] };
}

/** L'ascendant et les demeures célestes de `d` sont tirés. ADE II 03 l.496, l.514 */
export const astrologieTiree = (d: CreatorDraft): boolean => d.ascendant !== undefined;

/** Signe astral `star` (`id`), ou aucun (ADE II 3 l.36) ; changer de signe efface les spécialisations de l'ancien
 *  (famille `signe` de `specChoices`). */
export function withStar(d: CreatorDraft, star: string | undefined): CreatorDraft {
  if (star === d.star) return d;
  return { ...d, star, specChoices: horsAdresses(d.specChoices, (a) => deFamille(a, 'signe')) };
}
/** Utilisation `spec` du Talent octroyé à `adresse` (`specChoices`) : un Talent d'espèce (`adresseDeCreation.especeTalent`)
 *  ou du signe (`adresseDeCreation.signe`) ; vide, l'efface. LDB 05 l.484 ; LDB 10 l.17 ; ADE II 03 l.53 */
export function withGrantedTalentSpec(d: CreatorDraft, adresse: AdresseDeCreation, spec: string): CreatorDraft {
  return { ...d, specChoices: spec ? { ...d.specChoices, [adresse]: spec } : sansAdresse(d.specChoices, adresse) };
}

/** Les Talents octroyés dont l'utilisation est au choix (`withGrantedTalentSpec`), chacun à son adresse : ceux d'espèce,
 *  l'option retenue d'une entrée « A ou B » comprise (`adresseDeCreation.especeTalent`), puis ceux du signe
 *  (`adresseDeCreation.signe`). LDB 05 l.484 ; LDB 09 l.40 ; LDB 10 l.17 ; ADE II 03 l.53 */
export function utilisationsOctroyees(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { adresse: AdresseDeCreation; ref: RefASpecialisation }[] {
  const sp = draftSpecies(d, cat);
  return [
    ...(sp ? optionsDesTalentsDEspece(sp, d.speciesTalentChoices) : []).flatMap((o, i) => (o && 'id' in o && o.choix != null ? [{ adresse: adresseDeCreation.especeTalent(i), ref: o }] : [])),
    ...(entreeDe('stars', d.star, cat)?.ops ?? []).flatMap((op, k) => (op.op === 'grantTalent' && op.talent.choix != null ? [{ adresse: adresseDeCreation.signe(k), ref: op.talent }] : [])),
  ];
}

// ── 4) Compétences & Talents ──
/** Les Talents d'espèce acquis (`resolveSpeciesTalentsDetail` : choix appliqués, tirages aléatoires FIGÉS par le seed) —
 *  les TIRÉS AU D100 n'y figurent qu'une fois le geste « Tirer aux dés » posé (`talentsRolled`, #393) ; un Talent dont
 *  l'utilisation reste à choisir n'est pas acquis. LDB 05 l.484 ; LDB 09 l.40 ; LDB 10 l.17 */
export function speciesTalentsAcquis(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RefDesignee[] {
  const sp = draftSpecies(d, cat);
  if (!sp) return [];
  const aChoisir = new Set<string>(utilisationsOctroyees(d, cat).flatMap((u) => (d.specChoices[u.adresse] ? [] : [u.adresse])));
  // Un octroi à l'utilisation non choisie se lit comme une entrée « A ou B » sans choix : elle ne donne rien.
  const talents = sp.talents.map((ref, i) => (!('of' in ref) && aChoisir.has(adresseDeCreation.especeTalent(i)) ? { pick: 1 as const, of: [ref] } : ref));
  const speciesTalentChoices = horsAdresses(d.speciesTalentChoices, (a) => aChoisir.has(a));
  return resolveSpeciesTalentsDetail({ ...sp, talents }, { ...d, speciesTalentChoices }, cat)
    .filter(({ tirage: x }) => !x?.utilisations.length || x.utilisations.includes(d.randomSpecPicks[x.adresse] ?? ''))
    .map((t) => t.ref);
}

/** Geste « Tirer aux dés » des Talents d'espèce aléatoires (LDB 05 l.484, table l.514) — tirages figés
 *  par le seed, découverts ici ; la relance d'un doublon passe par `rerollDraftTalent`. */
export function rollDraftTalents(d: CreatorDraft): CreatorDraft {
  return d.talentsRolled ? d : { ...d, talentsRolled: true };
}

/** Relance du tirage à `adresse` (LDB 05 l.484) : son rang effectif + 1, s'il est un doublon ; efface
 *  l'utilisation choisie à cette adresse (`randomSpecPicks`). */
export function rerollDraftTalent(d: CreatorDraft, adresse: AdresseDeCreation, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const tirage = speciesTalentRandomDrawn(d, cat).find((t) => t.adresse === adresse);
  if (!tirage?.doublon) return d;
  return { ...d, talentRerolls: { ...d.talentRerolls, [adresse]: tirage.rang + 1 }, randomSpecPicks: sansAdresse(d.randomSpecPicks, adresse) };
}

/** Utilisation `spec` du Talent tiré à `adresse` (LDB 10 l.17 ; `randomSpecPicks`, lu par `rollRandomTalent`). */
export function withRandomTalentSpec(d: CreatorDraft, adresse: AdresseDeCreation, spec: string): CreatorDraft {
  return { ...d, randomSpecPicks: spec ? { ...d.randomSpecPicks, [adresse]: spec } : sansAdresse(d.randomSpecPicks, adresse) };
}

/** Option `option` (une option de `of`) de l'entrée « A ou B » à `adresse` ; changer d'option (`cleDOption`)
 *  remet à zéro les relances et les spécialisations des tirages de CETTE entrée (`talentRerolls`, `randomSpecPicks`). */
export function withSpeciesTalentChoice(d: CreatorDraft, adresse: AdresseDeCreation, option: AdvancementRef): CreatorDraft {
  const speciesTalentChoices = { ...d.speciesTalentChoices, [adresse]: option };
  const avant = d.speciesTalentChoices[adresse];
  if (avant != null && cleDOption(avant) === cleDOption(option)) return { ...d, speciesTalentChoices };
  return { ...d, speciesTalentChoices, talentRerolls: horsAdresses(d.talentRerolls, (a) => tirageSous(a, adresse)), randomSpecPicks: horsAdresses(d.randomSpecPicks, (a) => tirageSous(a, adresse)) };
}

/** Talents d'espèce en TROIS lots (LDB 05 l.484, écran Talents — 5c), dérivés de la DONNÉE
 *  (`sp.talents`) : FIXES (acquis d'office) / À CHOISIR (« A ou B », par adresse) / ALÉATOIRES
 *  (nombre de tirages sur les tables désignées). */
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
export function speciesTalentRandomTables(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalents[] {
  const sp = draftSpecies(d, cat);
  return sp ? optionsDesTalentsDEspece(sp, d.speciesTalentChoices).filter((option): option is TirageDeTalents => option != null && 'table' in option) : [];
}

export function speciesTalentRandomCount(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number {
  return speciesTalentRandomTables(d, cat).reduce((n, a) => n + a.pick, 0);
}
/** Un Talent tiré (`TalentDEspece.tirage` : son adresse, son rang, le dé de sa table et le jet qui l'a tiré) ;
 *  `auMaxi` : doublon dont le Maxi est déjà atteint (LDB 10 l.18), sans effet s'il est gardé ; `utilisations` : le pool
 *  de `rollRandomTalent` (`specPoolOf`, LDB 10 l.17), vide quand la table fixe la spécialisation (CRB 006 l.35) ;
 *  `utilisationChoisie` : `randomSpecPicks[adresse]` s'il est de ce pool. */
export type TirageDeTalent = NonNullable<TalentDEspece['tirage']> & { ref: RefDesignee; auMaxi: boolean; utilisationChoisie: string | null };
/** Les Talents tirés (LDB 05 l.484, l.514-531), tels que le geste 5c les découvre — VIDE tant que le
 *  joueur n'a pas tiré (#393 agentivité). Utilisation : `withRandomTalentSpec` ; relance : `rerollDraftTalent`. */
export function speciesTalentRandomDrawn(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalent[] {
  const sp = draftSpecies(d, cat);
  if (!sp || !d.talentsRolled) return [];
  const partiel: Combatant = { ...probeHero(d, false, true, cat), talents: [] };
  return resolveSpeciesTalentsDetail(sp, d, cat).flatMap(({ ref, tirage }) => {
    const auMaxi = !!tirage?.doublon && talentMaxReached(partiel, ref.id, ref.spec, cat);
    acquerirTalent(partiel, ref, cat);
    if (!tirage) return [];
    const choisie = d.randomSpecPicks[tirage.adresse];
    return [{ ref, ...tirage, auMaxi, utilisationChoisie: choisie != null && tirage.utilisations.includes(choisie) ? choisie : null }];
  });
}
/** Les Talents tirés dont l'utilisation reste à choisir (LDB 10 l.17 ; `withRandomTalentSpec`). */
export function tiragesSansUtilisation(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TirageDeTalent[] {
  return speciesTalentRandomDrawn(d, cat).filter((t) => t.utilisations.length > 0 && t.utilisationChoisie == null);
}

/** Probe : héros partiel (caracs + talents d'espèce acquis (`speciesTalentsAcquis`) + talent de carrière + effet du signe, dans l'ordre de
 *  `heroDesChoix`) pour Maxi/additions. `charsAlloc` compose `charAdvancesAlloc` aux Caractéristiques (BFM final requis
 *  par `pettySpellQuota`) — n'affecte QUE les Caractéristiques du probe, pas sa sémantique pour les autres appelants
 *  (Maxi de talent, additions de carrière). ADE II 03 l.38 */
export function probeHero(d: CreatorDraft, withCareerTalent = true, charsAlloc = false, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const characteristics = draftChars(d, cat);
  const acquis: PorteurDeTalents = { characteristics, talents: [] };
  const add = (ref: RefDesignee) => {
    acquerirTalent(acquis, ref, cat);
  };
  for (const t of speciesTalentsAcquis(d, cat)) add(t);
  if (withCareerTalent && d.careerTalent) add(d.careerTalent);
  const sp = draftSpecies(d, cat);
  if (d.star && sp) applyStarOps(d.star, characteristics, caracteristiquesDeLEspece(sp), (ref, k) => {
    const spec = d.specChoices[adresseDeCreation.signe(k)];
    if (ref.choix == null || spec) add(designer('talent', ref, spec, undefined, undefined, cat));
  }, cat);
  if (charsAlloc) for (const k of CHAR_KEYS) characteristics[k] += d.charAdvancesAlloc[k] ?? 0;
  return { characteristics, talents: acquis.talents ?? [], skills: [], movement: sp?.movement ?? 0 } as unknown as Combatant;
}

/** Compétences de carrière allouables : un emplacement par entrée du Niveau 1 (LDB 05 l.535) — `cle`
 *  indexe `d.skillAdvances` (`competencesDeCarriere`, la lecture de `createHero`). */
export function careerSkillEntries(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CompetenceDeCarriere[] {
  return competencesDeCarriere(draftLevel(d, undefined, cat), probeHero(d, undefined, undefined, cat), d.specChoices, cat).filter((c) => !c.ajout);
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

/** Pose la spécialisation `spec` de la Compétence de carrière `c` (LDB 09 l.38) ; ses Augmentations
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

/** Les Compétences d'espèce (LDB 05 l.484), emplacements de `sp.skills`. */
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

/** Palier (+5/+3/0) d'une Compétence de race dans le brouillon (LDB 05 l.484), pour l'emplacement d'espèce ou la
 *  Compétence désignée `ref`. */
export function speciesSkillTier(d: CreatorDraft, ref: RefASpecialisation, cat: Catalogue = catalogueDuProcessus()): 0 | 3 | 5 {
  const m = occupe(d, ref, cat);
  return d.speciesPlus5.some(m) ? 5 : d.speciesPlus3.some(m) ? 3 : 0;
}

/** Pose la Compétence de race `ref` au palier `tier` (0/3/5) en respectant les quotas de la procédure (LDB 05 l.484 ;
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

/** Pose la répartition par défaut des Compétences de race (`speciesSkillDefaults`, LDB 05 l.484). */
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

/** Une Compétence retenue attend-elle sa spécialisation sous `cat` (joker, LDB 09 l.38) ? */
export const attendSaSpec = (r: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean => r.spec == null && estSpecialisable('skill', r.id, cat);

/** Sorts de Magie mineure INCLUS au Talent (LDB 10 l.714) : quota à choisir = BFM FINAL du probe
 *  (Augmentations gratuites + talents « +5 FM » appliqués, même pipeline que createHero) — 0 sans
 *  Talent de `castingKind:'mineure'`. Délègue à `pettySpellQuotaFor` (engine, source UNIQUE), le probe portant déjà les talents résolus en id. */
export function pettySpellQuota(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number {
  return pettySpellQuotaFor(probeHero(d, true, true, cat), cat);
}

/** Retient ou bascule le sort de Magie mineure `id` (LDB 10 l.714) : retenu, il se retire ; sinon il s'ajoute tant que
 *  le quota (`pettySpellQuota`) a de la place — au-delà, le brouillon est INCHANGÉ. */
export function withPettySpellToggled(d: CreatorDraft, id: string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (d.pettySpells.includes(id)) return { ...d, pettySpells: d.pettySpells.filter((x) => x !== id) };
  return d.pettySpells.length < pettySpellQuota(d, cat) ? { ...d, pettySpells: [...d.pettySpells, id] } : d;
}

/** Refus du Talent de carrière du brouillon, ou `null` : même lecture des emplacements du Niveau 1
 *  que `createHero` (`statutOuRefus`), puis le Maxi. Un brouillon restauré passe par ici avant
 *  toute construction. */
export function careerTalentMessage(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): RefusDuCanal | null {
  if (!d.careerTalent) return t('crea.choisirTalentCarriere');
  const { id, spec } = d.careerTalent;
  const nom = refLabel('talents', d.careerTalent, undefined, cat);
  const levels = levelsForCareer(d.careerId, cat);
  const tSlots = talentSlots(levels, 1, cat);
  switch (statutOuRefus(tSlots, {}, id, spec, [...skillSlots(levels, 1, cat), ...tSlots], cat)) {
    case 'absent': return t('crea.talentCarriereAbsent', { nom });
    case 'sansSpec': return t('crea.talentCarriereSansSpec', { nom });
    case 'nonCouvert': return t('crea.talentCarriereNonCouvert', { nom });
  }
  if (talentMaxReached(probeHero(d, false, undefined, cat), id, spec, cat)) return { motif: 'maxiAtteint', talent: d.careerTalent };
  return null;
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
    return [{ ref, choices, selected, maxed: !!selected && talentMaxReached(probe, selected.id, selected.spec, cat) }];
  });
}

/** Talent de carrière `talent`, ou aucun (LDB 05 l.535). */
export function withCareerTalent(d: CreatorDraft, talent: RefDesignee | null | undefined): CreatorDraft {
  return { ...d, careerTalent: talent ?? undefined };
}
/** Spécialisation `spec` du Talent de carrière joker `ref` (LDB 10 l.17) : il devient le Talent de carrière ; vide, le
 *  Talent de carrière tiré de ce joker se retire, un autre reste. */
export function withCareerTalentSpec(d: CreatorDraft, ref: RefASpecialisation, spec: string): CreatorDraft {
  if (spec) return withCareerTalent(d, { id: ref.id, spec });
  return d.careerTalent?.id === ref.id ? withCareerTalent(d, undefined) : d;
}
/** Le choix au dé d'une spécialisation que les défauts de la création posent sans choix, au flux des spécialisations
 *  de la graine du brouillon, propre à `adresse`. LDB 10 l.17 */
export const specialisationAuDe = (d: CreatorDraft, adresse: string) => auDe(fluxDeCreation(d.seed, 'specialisations', adresse));

/** Le brouillon `d` au Talent de carrière que posent les défauts de la création : celui qu'il tient, désigné ; sinon le
 *  joker qu'il tient sans spécialisation, ou la première option dont le Maxi n'est pas atteint ; la spécialisation d'un
 *  joker tirée au flux des spécialisations de sa graine (`designer`) parmi celles dont le Maxi n'est pas atteint.
 *  LDB 05 l.535 ; LDB 10 l.17-18 */
export function withDefaultCareerTalent(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (d.careerTalent?.spec) return d;
  const probe = probeHero(d, false, false, cat);
  const libre = (id: string) => (spec: string | undefined) => !talentMaxReached(probe, id, spec, cat);
  const prendre = specialisationAuDe(d, 'talent-de-carriere');
  for (const o of careerTalentOptions(d, cat)) {
    if (d.careerTalent && o.ref.id !== d.careerTalent.id) continue;
    if (!o.choices) {
      if (o.selected && libre(o.ref.id)(o.selected.spec)) return withCareerTalent(d, o.selected);
      continue;
    }
    if (o.choices.some((c) => libre(o.ref.id)(c.spec))) return withCareerTalent(d, designer('talent', o.ref, undefined, libre(o.ref.id), prendre, cat));
  }
  return d;
}

// ── 5) Possessions ──
/** Statut d'un brouillon dont aucun Niveau n'est encore choisi : il ne gagne rien (`draftWealth`). */
const STATUT_SANS_NIVEAU: Status = { tier: 'bronze', standing: 0 };

/** Le Statut du niveau `niveau` de la carrière choisie, le premier par défaut, ou `STATUT_SANS_NIVEAU`. */
export function draftStatus(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): Status {
  const lvl = draftLevel(d, niveau, cat);
  return lvl ? lvl.status : STATUT_SANS_NIVEAU;
}
/** La bourse — faces et montant d'UN tirage au Statut du niveau `niveau` (le premier par défaut ; le niveau atteint
 *  d'un héros qui entre au-delà, ZI 14 l.57-62), terme fixe de la procédure compris (CRB 016 l.15-21), PUR/déterministe (`d.seed`), jamais une relance (LDB 05 :
 *  un seul jet). La ceinture d'agentivité (`wealthRoll`, geste requis avant affichage) vit dans l'UI. */
export function draftWealth(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): TirageDeRichesse {
  const statut = draftStatus(d, niveau, cat);
  return rollInitialWealth(statut, fluxDeCreation(d.seed, 'bourse'), procedureDe(d).richesse[statut.tier]);
}
/** Pose le geste « Tirer aux dés » de la bourse — FIGÉ (aucune relance, LDB 05 l.578 n'en offre
 *  aucune) : le montant lui-même est déjà déterminé par `d.seed`, ce geste n'en découvre que
 *  l'affichage (anti-résultat-pré-rempli, #393). */
export function rollDraftWealth(d: CreatorDraft): CreatorDraft {
  return d.wealthRoll ? d : { ...d, wealthRoll: true };
}

/** Le brouillon `d` qui fonde l'Entreprise de départ `e`, ou aucune (`null`). ADE3 06 l.20 */
export function withEntrepriseDeDepart(d: CreatorDraft, e: EntrepriseDeDepart | null): CreatorDraft {
  const { entrepriseDeDepart: _, ...sans } = d;
  return e ? { ...sans, entrepriseDeDepart: e } : sans;
}

/** La richesse de départ du brouillon `d` au Statut du niveau `niveau` (`draftWealth`), l'apport de son Entreprise de
 *  départ débité. ADE3 06 l.20 ; LDB 05 l.578 */
export function richesseDeDepart(d: CreatorDraft, niveau = 1, cat: Catalogue = catalogueDuProcessus()): Money {
  const { montant } = draftWealth(d, niveau, cat);
  return d.entrepriseDeDepart ? fromBrass(toBrass(montant) - d.entrepriseDeDepart.apport) : montant;
}

/** Refus de l'Entreprise de départ `e` du brouillon `d` : un apport que sa bourse tirée ne couvre pas, puis le refus de
 *  l'Entreprise (`refusDeLEntrepriseDeDepart`). ADE3 06 l.20, l.24 */
function refusDeLEntrepriseDuBrouillon(d: CreatorDraft, e: EntrepriseDeDepart, cat: Catalogue): RefusDuCanal | null {
  return e.apport > toBrass(draftWealth(d, 1, cat).montant)
    ? t('entreprise.apportHorsRichesse', { cost: formatMoney(fromBrass(e.apport)) })
    : refusDeLEntrepriseDeDepart(e, cat);
}

/** Les dotations du brouillon par leur source : celles de sa classe, de son Niveau 1, puis celles du Niveau 2 retenues
 *  (`dotationsDuNiveauSuivant`). LDB 05 l.552 ; CRB 013 l.11-13 ; CRB 016 l.9-11 */
export function dotationsParSource(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { source: 'classe' | 'niveau' | 'niveauSuivant'; refs: TrappingRef[] }[] {
  const offertes = dotationsDuNiveauSuivantOffertes(d, cat);
  return [
    { source: 'classe', refs: dotationsDeLaClasse(d.careerId, cat) },
    { source: 'niveau', refs: dotationsDuPnj(d.careerId, 1, cat) },
    { source: 'niveauSuivant', refs: d.dotationsDuNiveauSuivant.flatMap((i) => offertes[i] ?? []) },
  ];
}

/** Les dotations du brouillon, à plat (`dotationsParSource`) : la liste que `buildHero` dote. */
export const dotationsDuBrouillon = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): TrappingRef[] => dotationsParSource(d, cat).flatMap((s) => s.refs);

/** Les dotations à dés du brouillon, emplacements tranchés, chacune à son adresse (`resolveTrappingChoices`) avec les dés de
 *  son nombre, de sa valeur ou de sa somme. LDB 05 l.552 ; CRB 016 l.9-11 */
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
  return emplacementsDeDotation(dotationsDuBrouillon(d, cat))
    .filter((e) => estEmplacementRacine(e) && !emplacementTranche(e, d.trappingChoices ?? {}))
    .map((e) => trappingRefLabel(e.ref, cat));
}

/** Option `v` de l'emplacement de dotation `adresse` (`ChoixDeDotation`). */
export function withTrappingChoice(d: CreatorDraft, adresse: AdresseDeCreation, v: number | string): CreatorDraft {
  return { ...d, trappingChoices: { ...d.trappingChoices, [adresse]: v } };
}

// ── 6) Détails ──
/** Les champs d'état civil du brouillon, saisis librement par le joueur. */
export type EtatCivil = Pick<CreatorDraft, 'label' | 'motivation' | 'ambitionShort' | 'ambitionLong' | 'age' | 'height' | 'eyes' | 'hair'>;
/** Pose `patch` sur l'état civil ; une clé à `undefined` efface le trait facultatif. */
export function withEtatCivil(d: CreatorDraft, patch: Partial<EtatCivil>): CreatorDraft {
  return { ...d, ...patch };
}

/** LDB 05 l.703, l.716, l.742-754 */
export function choixDesYeux(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): {
  couleurs: ReferenceDeCouleur[];
  premierePourUnePaire: ReferenceDeCouleur | undefined;
} {
  const colonne = draftSpecies(d, cat)?.refChar;
  if (!colonne) return { couleurs: [], premierePourUnePaire: undefined };
  const yeux = documentDeRace(colonne, cat).eyes;
  const couleurs = yeux.entries.filter((rangee) => !rangee.choixLibre).map(({ id }) => ({ id, colonne }));
  const actuelle = d.eyes?.[0];
  const premierePourUnePaire = yeux.tirages === 2 && actuelle && 'id' in actuelle && actuelle.colonne === colonne
    ? couleurs.find((c) => c.id === actuelle.id)
    : undefined;
  return { couleurs, premierePourUnePaire };
}

/** LDB 05 l.703 */
export function withCouleurDesYeux(d: CreatorDraft, rang: 0 | 1, id: string | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { couleurs, premierePourUnePaire } = choixDesYeux(d, cat);
  const couleur = couleurs.find((c) => c.id === id);
  if (rang === 0) {
    if (!couleur) return d;
    const seconde = d.eyes?.[1];
    return withEtatCivil(d, { eyes: seconde && seconde.colonne === couleur.colonne ? [couleur, seconde] : [couleur] });
  }
  if (!premierePourUnePaire || (id !== null && !couleur)) return d;
  return withEtatCivil(d, { eyes: couleur ? [premierePourUnePaire, couleur] : [premierePourUnePaire] });
}

/** Sexe `sex` de l'apparence. */
export function withSexe(d: CreatorDraft, sex: Sexe): CreatorDraft {
  return { ...d, apparence: { ...d.apparence, sex } };
}
/** Sexe suivant de `sexeSchema`, en boucle. */
export function withSexeSuivant(d: CreatorDraft): CreatorDraft {
  const options = sexeSchema.options;
  return withSexe(d, options[(options.indexOf(d.apparence.sex) + 1) % options.length]);
}
/** Nom tiré au générateur (`generateName`) avec la graine `graine`, à la banque de la race de l'espèce, ou à celle de son
 *  nom d'emprunt (`emprunt`, `nomDEmprunt` du document de race) ; sans espèce ni table de noms, le brouillon est INCHANGÉ.
 *  ADE II 02 l.327 */
export function rollDraftName(d: CreatorDraft, graine: number, emprunt = false, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = draftSpecies(d, cat);
  const race = sp && (emprunt ? documentDeRace(sp.refChar, cat).nomDEmprunt?.id : sp.refChar);
  const label = race ? generateName(race, d.apparence.sex, makeRNG(graine), cat) : null;
  return label ? withEtatCivil(d, { label }) : d;
}
/** Geste « Aux dés » du physique ; sans espèce, le brouillon est INCHANGÉ. */
export function rollDraftDetails(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = draftSpecies(d, cat);
  if (!sp) return d;
  const { details, jets } = tirerLesDetails(sp.refChar, fluxDeCreation(d.seed, 'details'), cat);
  return withEtatCivil({ ...d, jetsDuPhysique: jets }, details);
}

export type StepId = 'species' | 'variante' | 'career' | 'chars' | 'star' | 'skills' | 'trappings' | 'details' | 'presentation';

/** Étapes du créateur dans l'ordre — `star` insérée après `chars` quand la règle optionnelle ADE II
 *  `creation-signes-astraux` est active. SOURCE UNIQUE de l'ordre ET de la présence des étapes (le
 *  rendu et la validation en dérivent — plus d'index positionnel fragile). Étape 8 renommée
 *  « Présentation » (#393, arbitrage README maquettes : « le personnage se PRÉSENTE »). */
export function stepIds(d: Pick<CreatorDraft, 'procedure' | 'speciesId'>, cat: Catalogue = catalogueDuProcessus()): StepId[] {
  const ids: StepId[] = ['species', 'career', 'chars', 'skills', 'trappings', 'details', 'presentation'];
  if (procedureDe(d).signeAstral && regle('creation-signes-astraux', cat)) ids.splice(3, 0, 'star');
  // #6003
  if (variantesOffertes(d, cat).length) ids.splice(1, 0, 'variante');
  return ids;
}

/** L'étape de rang `i` de l'assistant du brouillon `d` ; au-delà de la dernière (la règle des signes astraux a retiré une
 *  étape), la dernière. */
export function etapeDeRang(d: Pick<CreatorDraft, 'procedure' | 'speciesId'>, i: number, cat: Catalogue = catalogueDuProcessus()): StepId {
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
const STEP_VALIDATORS: Record<StepId, (c: StepCtx) => RefusDuCanal | null> = {
  species: ({ sp }) => (sp ? null : t('crea.choisirRace')),
  variante: ({ d, sp, cat }) => {
    if (d.variante === undefined) return t('crea.trancherLaVariante');
    return d.variante && sp && !poseDeLaVariante(sp, d.variante, cat) ? t('crea.tirerLaMutation') : null;
  },
  career: ({ d, sp, level, cat }) => {
    if (!d.careerId) return t('crea.choisirCarriere');
    // La carrière reste offerte au brouillon (`carrieresOffertes`) : changer d'espèce ou rétablir le filtre ne laisse pas
    // passer une carrière hors liste.
    if (sp && !carrieresOffertes(d, cat).some((c) => c.id === d.careerId)) return t('crea.carriereHorsEspece');
    if (!level) return t('crea.carriereSansNiveau1');
    const quota = gainDeCarriere(d, cat).dotations ?? 0;
    if (d.dotationsDuNiveauSuivant.length > quota) return t('crea.dotationsDuNiveauSuivant', { n: quota, s: pluriel(quota), actuel: d.dotationsDuNiveauSuivant.length });
    return null;
  },
  chars: ({ d, sp, cat }) => {
    if (!sp) return t('crea.choisirRace');
    if (d.charMode !== 'repartition' && !caracteristiquesTirees(d)) return t('crea.tirerCaracteristiques');
    if (d.charMode === 'repartition') {
      const v = validatePointBuy(d.pointBuy as Record<CharKey, number>, procedureDe(d).caracteristiques.points, pointsARepartir(d, cat));
      if (!v.ok) return { motif: 'repartitionDesPoints', raison: v.reason };
    }
    if (d.charMode === 'reassigne') {
      const idx = CHAR_KEYS.map((k) => d.assignment[k]);
      if (new Set(idx).size !== 10) return t('crea.reassignationUnique');
    }
    const augmentations = repartition(d, 'augmentation', cat);
    if (procedureDe(d).caracteristiques.quotaExact ? augmentations.total !== augmentations.quota : augmentations.total > augmentations.quota)
      return t(procedureDe(d).caracteristiques.quotaExact ? 'crea.augmentationsDeCaracteristiques' : 'crea.bonusDeCaracteristiques', { n: augmentations.quota, actuel: augmentations.total });
    const destin = repartition(d, 'destin', cat);
    if (destin.total !== destin.quota) return t('crea.destinEtResilience', { n: destin.quota, actuel: destin.total });
    return null;
  },
  star: ({ d, cat }) => {
    const sansUtilisation = utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, 'signe') && !d.specChoices[u.adresse]); // ADE II 03 l.53 ; LDB 09 l.40 ; LDB 10 l.17
    return sansUtilisation ? t('crea.utilisationDuTalent', { nom: refLabel('talents', { id: sansUtilisation.ref.id }, undefined, cat) }) : null;
  },
  skills: ({ d, sp, cat }) => {
    if (!sp) return t('crea.choisirRace');
    return messageDesCompetencesDeRace(d, cat) ?? messageDesTalentsDeRace(d, cat) ?? messageDesCompetencesDeCarriere(d, cat) ?? careerTalentMessage(d, cat) ?? messageDeMagieMineure(d, cat);
  },
  trappings: ({ d, cat }) => {
    if (!d.wealthRoll) return t('crea.tirerBourse');
    const unresolved = unresolvedTrappingSlots(d, cat);
    if (unresolved.length) return t('crea.choisirOption', { option: unresolved[0] });
    return d.entrepriseDeDepart ? refusDeLEntrepriseDuBrouillon(d, d.entrepriseDeDepart, cat) : null;
  },
  details: ({ d }) => {
    if (!d.label.trim()) return t('crea.nommerPersonnage');
    return null;
  },
  presentation: () => null,
};

export function validateStep(d: CreatorDraft, id: StepId, cat: Catalogue = catalogueDuProcessus()): RefusDuCanal | null {
  return STEP_VALIDATORS[id]({ d, sp: draftSpecies(d, cat), level: draftLevel(d, 1, cat), cat });
}

/** La première étape invalide du brouillon `d` sous le catalogue `cat` (`validateStep`) ; `null` s'il est complet. */
export const refusDuBrouillon = (d: CreatorDraft, cat: Catalogue): RefusDuCanal | null =>
  stepIds(d, cat).map((id) => validateStep(d, id, cat)).find((e) => e !== null) ?? null;

// ── Construction finale ──
/** Le héros que bâtit le brouillon `d`, sous l'id `id` (absent : un id neuf de `idNeuf`) ; `idNeuf` forge aussi les uids de
 *  ses objets (`heroDesChoix`). Une dotation à dés sans total (`jetsDesDotations`) n'est pas matérialisée. LDB 05 l.552 */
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
  const ouvert = (champ: ChampDHistorique, texte: string) => (champDHistoriqueOuvert({ progression: proc.progression }, champ) ? texte.trim() || undefined : undefined);
  const jets = d.jetsDesDotations ?? {};
  const aTirer = new Set<string>(desDesDotations(d, cat).flatMap(({ adresse }) => (jets[adresse] === undefined ? [adresse] : [])));
  const dotations = resolveTrappingChoices(dotationsDuBrouillon(d, cat), d.trappingChoices ?? {}, cat)
    .filter(({ adresse }) => !aTirer.has(adresse))
    .map(({ adresse, ref }) => resoudreLesDotations([ref], () => jets[adresse]));
  const hero = heroDesChoix({
    careerId: d.careerId,
    espece: sp,
    progression: proc.progression,
    reserves: reservesDeDepart(d, cat),
    langues: languesDEspece(d, cat),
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
    pettySpells: d.pettySpells,
    variante: d.variante ? garanti(poseDeLaVariante(sp, d.variante, cat), d.variante.facultatif, 'variante offerte') : undefined,
    details: {
      age: d.age,
      height: d.height,
      eyes: d.eyes,
      hair: d.hair,
      ambitionShort: ouvert('ambitionShort', d.ambitionShort),
      ambitionLong: ouvert('ambitionLong', d.ambitionLong),
      ascendant: d.ascendant,
      dwellings: d.dwellings?.length ? d.dwellings : undefined,
    },
    motivation: ouvert('motivation', d.motivation),
    apparence: d.apparence,
    id,
    idNeuf,
  }, cat);
  if (d.star) hero.star = d.star;
  if (d.entrepriseDeDepart) hero.entrepriseDeDepart = d.entrepriseDeDepart;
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
/** Un compteur d'allocation : la Caractéristique `k` des 100 Points (LDB 05 l.341), ses Augmentations de carrière
 *  (LDB 05 l.459), Destin ou Résilience (LDB 05 l.426), les Augmentations de la Compétence de carrière `cle`
 *  (LDB 05 l.535). */
export type Compteur =
  | { genre: 'points'; k: CharKey }
  | { genre: 'augmentation'; k: CharKey }
  | { genre: 'destin'; k: 'fate' | 'resilience' }
  | { genre: 'competence'; cle: string };
export type Repartition = Compteur['genre'];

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
      return { total: d.fateSplit.fate + d.fateSplit.resilience, quota: draftSpecies(d, cat)?.fate.extra ?? 0 };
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
  }
}

/** Les points d'espèce de la Compétence de clé `cle` (`cleDeCompetence`) : +5, +3 ou 0. LDB 05 l.484 ; CRB 008 l.59 */
function pointsDEspece(d: CreatorDraft, cle: string): number {
  const tenue = (r: RefDesignee) => refKey(r.id, r.spec) === cle;
  return d.speciesPlus5.some(tenue) ? 5 : d.speciesPlus3.some(tenue) ? 3 : 0;
}
/** Le plafond des Augmentations de carrière de la Compétence de clé `cle` : le plafond du barème, moins ses points
 *  d'espèce quand il se lit sur le total. LDB 05 l.535 ; CRB 015 l.29 */
export function plafondDeLaCompetence(d: CreatorDraft, cle: string): number {
  const { plafond, plafondAvecLEspece } = procedureDe(d).competencesDeCarriere;
  return plafondAvecLEspece ? plafond - pointsDEspece(d, cle) : plafond;
}
/** Le pas du compteur `c` : celui du barème de carrière pour une Compétence, 1 sinon. CRB 015 l.7 */
export const pasDuCompteur = (d: CreatorDraft, c: Compteur): number => (c.genre === 'competence' ? procedureDe(d).competencesDeCarriere.pas : 1);

/** Les bornes du compteur `c` : les 100 Points dans les bornes de la procédure ; une Augmentation, Destin ou Résilience
 *  jusqu'à ce que reste de sa répartition, une Compétence de carrière au plus `plafondDeLaCompetence`. Une
 *  Caractéristique hors des Points (`pointsARepartir`) ou hors carrière (`careerCharKeys`) est bornée à 0. */
export function bornesDuCompteur(d: CreatorDraft, c: Compteur, cat: Catalogue = catalogueDuProcessus()): { min: number; max: number } {
  if (c.genre === 'points') return pointsARepartir(d, cat).cles.includes(c.k) ? procedureDe(d).caracteristiques.points : { min: 0, max: 0 };
  if (c.genre === 'augmentation' && !careerCharKeys(d, cat).includes(c.k)) return { min: 0, max: 0 };
  const { total, quota } = repartition(d, c.genre, cat);
  const plafond = c.genre === 'competence' ? plafondDeLaCompetence(d, c.cle) : quota;
  return { min: 0, max: Math.min(plafond, valeurDuCompteur(d, c) + quota - total) };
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
  }
}

// ── Étape 5 « Compétences & Talents » — complétion PAR SOUS-ÉCRAN (5a/5b/5c, charte Atelier) : la
// fiche vivante et les onglets de sous-étape en dérivent — SOURCE UNIQUE, jamais un `ahead('skills')`
// tout-ou-rien pour ce qui se joue À L'INTÉRIEUR de l'étape.
/** 5a — Compétences de race : quotas de la procédure posés, sans doublon, Spécialisations choisies (LDB 05 l.484). */
function messageDesCompetencesDeRace(d: CreatorDraft, cat: Catalogue): string | null {
  const { plus5, plus3 } = quotasDEspece(d, cat);
  if (d.speciesPlus5.length !== plus5 || d.speciesPlus3.length !== plus3)
    return t(plus3 ? 'crea.competencesDEspece' : 'crea.competencesDEspeceA5', { plus5, plus3 });
  const cles = [...d.speciesPlus5, ...d.speciesPlus3].map((r) => refKey(r.id, r.spec));
  if (new Set(cles).size !== cles.length) return t('crea.competenceDEspeceDouble');
  const sansSpec = [...d.speciesPlus5, ...d.speciesPlus3].find((r) => attendSaSpec(r, cat));
  if (sansSpec) return t('crea.choisirSpecialisation', { nom: refLabel('skills', sansSpec, undefined, cat) });
  return null;
}
/** Entrées d'espèce « A ou B » : un choix requis quand il y en a ; puis l'utilisation de chaque Talent d'espèce octroyé
 *  qui la laisse au choix (`utilisationsOctroyees`). LDB 05 l.484 ; LDB 09 l.40 ; LDB 10 l.17 */
function messageDesTalentsDeRace(d: CreatorDraft, cat: Catalogue): string | null {
  const ouvert = speciesTalentChoiceEntries(d, cat).find((e) => d.speciesTalentChoices[e.adresse] == null);
  if (ouvert) return t('crea.choisirOption', { option: advancementLabel('talents', ouvert.ref, cat) });
  const sansUtilisationOctroyee = utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, 'espece') && !d.specChoices[u.adresse]);
  if (sansUtilisationOctroyee) return t('crea.utilisationDuTalent', { nom: refLabel('talents', { id: sansUtilisationOctroyee.ref.id }, undefined, cat) });
  if (speciesTalentRandomCount(d, cat) > 0 && !d.talentsRolled) return t('crea.tirerTalents');
  const [sansUtilisation] = tiragesSansUtilisation(d, cat);
  if (sansUtilisation) return t('crea.utilisationDuTalentTire', { nom: refLabel('talents', { id: sansUtilisation.ref.id }, undefined, cat) });
  return null;
}
/** 5b — les Augmentations de carrière réparties, à leur pas, au plus `plafondDeLaCompetence`, Spécialisations choisies.
 *  LDB 05 l.535 ; CRB 015 l.12, l.29 */
function messageDesCompetencesDeCarriere(d: CreatorDraft, cat: Catalogue): string | null {
  const prise = careerSkillEntries(d, cat).find((c) => c.ref.choix != null && c.designee?.spec != null && !c.libre(c.designee.spec));
  if (prise?.designee) return t('crea.competencePrise', { nom: refLabel('skills', prise.designee, undefined, cat), raison: t('refus.takenByOther') });
  const { total, quota } = repartition(d, 'competence', cat);
  const { plafond, pas } = procedureDe(d).competencesDeCarriere;
  if (total !== quota) return t('crea.augmentationsDeCarriere', { n: quota / pas, actuel: total / pas });
  for (const c of careerSkillEntries(d, cat)) {
    const adv = d.skillAdvances[c.cle] ?? 0;
    const nom = c.designee ? refLabel('skills', c.designee, undefined, cat) : advancementLabel('skills', c.ref, cat);
    if (adv < 0 || adv > plafondDeLaCompetence(d, c.cle)) return t('crea.maxAugmentationsParCompetence', { max: plafond / pas, nom });
    if (adv % pas !== 0) return t('crea.augmentationsParPas', { pas, nom });
    if (adv > 0 && !c.designee) return t('crea.choisirSpecialisation', { nom });
  }
  return null;
}
/** Sorts de Magie mineure : exactement le quota (LDB 10 l.714). */
function messageDeMagieMineure(d: CreatorDraft, cat: Catalogue): string | null {
  const quota = pettySpellQuota(d, cat);
  return quota && d.pettySpells.length !== quota ? t('crea.sortsDeMagieMineure', { n: quota, actuel: d.pettySpells.length }) : null;
}

export function speciesSkillsDone(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): boolean {
  return messageDesCompetencesDeRace(d, cat) === null;
}
export function careerSkillsDone(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): boolean {
  return messageDesCompetencesDeCarriere(d, cat) === null;
}
/** 5c — Talents : aléatoires TIRÉS + choix « A ou B » d'espèce tranché + Talent de carrière choisi
 *  + Magie mineure. */
export function talentsDone(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): boolean {
  const sp = draftSpecies(d, cat);
  return !!sp && messageDesTalentsDeRace(d, cat) === null && careerTalentMessage(d, cat) === null && messageDeMagieMineure(d, cat) === null;
}

/** Trois sous-écrans de l'étape 5 (charte Atelier, dock d'onglets « a/b/c »). */
export type SkillsSub = 'race' | 'career' | 'talents';

const SOUS_ECRAN_SOLDE: Record<SkillsSub, (d: CreatorDraft, cat: Catalogue) => boolean> = { race: speciesSkillsDone, career: careerSkillsDone, talents: talentsDone };
/** Le sous-écran `sub` de l'étape 5 est-il soldé ? */
export const skillsSubDone = (d: CreatorDraft, sub: SkillsSub, cat: Catalogue = catalogueDuProcessus()): boolean => SOUS_ECRAN_SOLDE[sub](d, cat);

/** Bandeau de pied PAR SOUS-ONGLET (5a/5b/5c) — chaque volet reflète SA propre complétion au lieu
 *  du premier blocage toutes-branches de `validateStep('skills')` (agent-œil, LOT de clôture). */
export function skillsSubMessage(d: CreatorDraft, sub: SkillsSub, cat: Catalogue = catalogueDuProcessus()): RefusDuCanal {
  const sp = draftSpecies(d, cat);
  if (!sp) return t('crea.choisirRace');
  switch (sub) {
    case 'race': {
      const { plus5, plus3 } = quotasDEspece(d, cat);
      return messageDesCompetencesDeRace(d, cat) ?? t(plus3 ? 'crea.competencesDeRacePosees' : 'crea.competencesDeRacePoseesA5', { plus5, plus3 });
    }
    case 'career':
      return messageDesCompetencesDeCarriere(d, cat) ?? t('crea.competencesDeCarrierePosees', { n: procedureDe(d).competencesDeCarriere.quota / procedureDe(d).competencesDeCarriere.pas });
    case 'talents': {
      const refus = messageDesTalentsDeRace(d, cat) ?? careerTalentMessage(d, cat) ?? messageDeMagieMineure(d, cat);
      if (refus) return refus;
      // Ce qui a été réglé pour CETTE carrière (#1607).
      const regles = [
        ...(speciesTalentChoiceEntries(d, cat).length || speciesTalentRandomCount(d, cat) ? [t('crea.regleRace')] : []),
        t('crea.regleCarriere'),
        ...(pettySpellQuota(d, cat) ? [t('crea.regleMagieMineure')] : []),
      ];
      return t('crea.talentsTranches', { liste: listeEt(regles) });
    }
  }
}
