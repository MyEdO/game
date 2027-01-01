/** Le brouillon et ses tirages : espèce, carrière, talents. */
import { tableTotale } from '../../lib/tableTotale';
import { CharKey, CHAR_KEYS, Combatant, type EntrepriseDeDepart, type HeroDetails } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { rangeesAdmissibles, randomSpeciesTable, type RangeeDeRaces, carriereAuJet, varianteAuJet, type JetsDuPhysique } from '../../engine/creation';
import { admetLEspece, carriereDeLaFaction } from '../../engine/factions';
import {
  type TirageDeTalentAFaire,
  poolDuJoker,
  caracteristiquesDeLEspece,
  variantesDeLEspece,
  type ReferenceDeVariante,
  type ChoixDeCreation,
  type QuotasDEspece,
} from '../../engine/character';
import { ageDesOptions, optionsOffertes, seuilDAcces, sujetDesOptions, type OptionDeCreation, type PriseDOption } from '../../engine/optionsDeCreation';
import { adresseDeCreation, deFamille, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import { dotationsDeLaClasse, dotationsDesNiveaux, porteurDeLEspece, type PorteurDArme } from '../../engine/trappingChoices';
import { availableChars } from '../../engine/careerSlots';
import { careersForSpecies, offreDuJet, varianteDe, portionDeLaColonne } from '../../data/schemas/catalogue/carrieresAleatoires';
import type { TrappingRef } from '../../data/schemas/grammaire/reference';
import { MODELES_DE_PROGRESSION, especeDuModele, modeleDe, type CleDeProgression, type EspeceDuModele } from '../../engine/modeleDeProgression';
import { procedureDe, type CharMode, type Gain } from './procedure';
import { type RefDesignee } from '../../data/schemas/grammaire/ref';
import { dotationsEchangeables } from '../../data/schemas/catalogue/echanges';
import { ligneDuHeros, type NiveauDeCarriere } from '../../data/schemas/catalogue/porteurs';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  ouvertParSaRegle,
  regleActive,
  type Catalogue,
  type EntreeDuDataset,
  estPropose,
} from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Appearance } from '../../engine/authoringAppearance';
import { findTableEntry } from '../../engine/tables';
import { cleDuTrait } from '../../engine/statEntry';
import type { TraitPose } from '../../data/schemas/grammaire/reference';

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
  /** Un personnage que la campagne déclare : les livres écartés de la partie lui restent ouverts (`seProposeAu`). #4919 */
  deLaCampagne?: true;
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

/** L'entrée `e` se propose-t-elle au brouillon `d` : son livre n'est pas écarté de la partie (`estPropose`), ou c'est la campagne
 *  qui la nomme, pour ce personnage (`deLaCampagne`) ou parmi ce que son origine admet (`admises`). #4919 */
const seProposeAu = (d: Pick<CreatorDraft, 'deLaCampagne'>, admises: readonly string[] | undefined, e: SpeciesData | CareerData, cat: Catalogue): boolean =>
  !!d.deLaCampagne || !!admises?.includes(e.id) || estPropose(e, cat);

/** Les espèces que la procédure du brouillon offre, ouvertes par leur règle (`ouvertParSaRegle`), de la création
 *  (`horsDeLaCreation`), d'un livre proposé (`seProposeAu`) et admises par l'origine choisie (`admis`), dans l'ordre de leur donnée. LDB 04 l.91 ; CRB 006 l.5 */
export function especesOffertes(d: Pick<CreatorDraft, 'procedure' | 'admis' | 'deLaCampagne'>, cat: Catalogue = catalogueDuProcessus()): SpeciesData[] {
  const { especes } = d.admis ?? {};
  const offertes = especesDeLaProcedure(d, cat).filter((e) => seProposeAu(d, especes, e, cat));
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

/** Race du brouillon — `undefined` tant qu'aucune n'est choisie (page blanche, id vide). */
export const draftSpecies = (d: Pick<CreatorDraft, 'procedure' | 'speciesId'>, cat: Catalogue = catalogueDuProcessus()): EspeceDuModele | undefined => (d.speciesId ? especeDuModele(d.procedure, d.speciesId, cat) : undefined);
/** Les quotas de Compétences d'espèce du brouillon : ceux de sa procédure (LDB 06 l.168 ; CRB 008 l.59), plafonnés au
 *  nombre de Compétences de la liste de son espèce, les +5 d'abord. Plafond maison (lacune, règle voisine CRB 008 l.59),
 *  MyEdO/game#5216. */
export function quotasDEspece(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): QuotasDEspece {
  const { plus5, plus3 } = procedureDe(d, cat).competencesDEspece;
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
export const ligneDuBrouillon = (d: CreatorDraft, cat: Catalogue): readonly NiveauDeCarriere[] => ligneDuHeros({ species: d.speciesId }, d.careerId, cat);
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
export const especesAdmises = (d: Pick<CreatorDraft, 'procedure' | 'faction' | 'deLaCampagne'>, cat: Catalogue = catalogueDuProcessus()): SpeciesData[] =>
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
export const especeTireeGardee = (d: CreatorDraft): boolean => !!d.speciesRoll && d.speciesRoll.ids.includes(d.speciesId);
/** Le gain du tirage d'espèce, tant que l'espèce choisie est de la rangée tirée. LDB 04 l.91 ; CRB 006 l.7 */
export const gainDEspece = (d: CreatorDraft, cat: Catalogue): Gain => (especeTireeGardee(d) ? procedureDe(d, cat).especeAcceptee : {});
export const speciesXp = (d: CreatorDraft, cat: Catalogue): number => gainDEspece(d, cat).px ?? 0;

/** Choix par adresse (`adresseDeCreation`) privés des adresses que `ecartee` désigne (`deFamille`, `tirageSous`). */
export function horsAdresses<V>(parAdresse: Record<AdresseDeCreation, V>, ecartee: (cle: string) => boolean): Record<AdresseDeCreation, V> {
  return Object.fromEntries(Object.entries(parAdresse).filter(([a]) => !ecartee(a)));
}
/** Choix par adresse privés de l'adresse `adresse`. */
export function sansAdresse<V>(parAdresse: Record<AdresseDeCreation, V>, adresse: AdresseDeCreation): Record<AdresseDeCreation, V> {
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
 *  règle sans le filtre de race, hors celles qui en prolongent une autre (#7492), que sa faction ferme
 *  (`carriereDeLaFaction`) ou dont le livre ne se propose pas (`seProposeAu`) ; aucune sans espèce. */
export function carrieresDeLEspece(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CareerData[] {
  const sp = draftSpecies(d, cat);
  if (!sp) return [];
  return careersForSpecies(sp, d.ignoreRestrictions, cat).filter((c) => !c.prolonge && carriereDeLaFaction(c, d.faction) && seProposeAu(d, d.admis?.carrieres, c, cat));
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

/** Le brouillon `d` et son `jet` de carrière (`carriereAuJet`, sa colonne avec ou sans les Côtiers) : le premier engage
 *  sa carrière, les deux de plus s'offrent au choix, une relance libre engage la sienne. LDB 05 l.210-212 ; MDG 39 l.9 */
export function avecLeJetDeCarriere(d: CreatorDraft, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = garanti(draftSpecies(d, cat), d.seed, 'espèce du jet de carrière');
  const r = carriereAuJet(sp, d.coastalSwap, jet, cat);
  const careerRolls = [...d.careerRolls, r];
  // LDB 05 l.211
  if (careerRolls.length > 1 && careerRolls.length <= procedureDe(d, cat).carriere.jets) return { ...d, careerRolls };
  // CRB 013 l.9-13
  return withCareer({ ...d, careerRolls }, offreDuJet(sp, r, cat)[0]);
}
/** Les jets de carrière qui restent à faire pour que `d` choisisse parmi tous. LDB 05 l.211 ; CRB 013 l.11-13 */
export const jetsDeCarriereRestants = (d: CreatorDraft, cat: Catalogue): number => Math.max(0, procedureDe(d, cat).carriere.jets - d.careerRolls.length);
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
export function tirageDeCarriereGarde(d: CreatorDraft, cat: Catalogue): 'premier' | 'troisJets' | null {
  const sp = draftSpecies(d, cat);
  const n = d.careerRolls.length, { jets } = procedureDe(d, cat).carriere;
  if (!sp || n > jets) return null;
  // AA 24 l.25
  const borne = entreeDe('careers', d.careerId, cat)?.talentALaPlaceDe;
  const borneTenue = !borne || d.careerTalent?.id !== borne.id || poolDuJoker('talent', borne, cat).includes(d.careerTalent.spec ?? '');
  const offert = d.careerRolls.some((r) => {
    const offre = offreDuJet(sp, r, cat);
    return offre[0] === d.careerId || (borneTenue && offre.includes(d.careerId));
  });
  if (n === 1 && offert) return 'premier';
  if (n === jets && offert) return 'troisJets';
  return null;
}
/** La carrière du brouillon, gardée à la place de celle que ses jets donnent et qui borne son culte
 *  (`talentALaPlaceDe`) ; `undefined` sinon. AA 24 l.25 */
export function culteDeLaSubstitution(d: CreatorDraft, cat: Catalogue): string | undefined {
  const sp = draftSpecies(d, cat);
  const tiree = !!sp && d.careerRolls.some((r) => offreDuJet(sp, r, cat)[0] === d.careerId);
  return !tiree && tirageDeCarriereGarde(d, cat) && entreeDe('careers', d.careerId, cat)?.talentALaPlaceDe ? d.careerId ?? undefined : undefined;
}
/** Le gain du jet de carrière gardé. LDB 05 l.210-212 ; CRB 013 l.11-13 */
export function gainDeCarriere(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Gain {
  const garde = tirageDeCarriereGarde(d, cat);
  return garde ? procedureDe(d, cat).carriere[garde] : {};
}
export const careerXp = (d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number => gainDeCarriere(d, cat).px ?? 0;
/** Le gain qu'offre le prochain jet de carrière : le 1ᵉʳ, les deux de plus, puis aucun pour la relance libre.
 *  LDB 05 l.210-212 ; CRB 013 l.11-13 */
export function gainDuProchainJet(d: CreatorDraft, cat: Catalogue): Gain {
  const { carriere } = procedureDe(d, cat);
  if (d.careerRolls.length >= carriere.jets) return {};
  return carriere[d.careerRolls.length === 0 ? 'premier' : 'troisJets'];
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
export const avecLOption = (d: CreatorDraft, id: string, patch: Partial<OptionAuBrouillon>): CreatorDraft => ({ ...d, options: { ...d.options, [id]: { ...d.options?.[id], ...patch } } });

/** Le brouillon `d` au jet d'accès `jet` de l'option `id`. HEPG 19 l.13 */
export const avecLeJetDAcces = (d: CreatorDraft, id: string, jet: number): CreatorDraft => avecLOption(d, id, { jet });
/** Le brouillon `d` à la mutation tombée `mutation` de l'option `id`. HEPG 19 l.27 */
export const avecLaMutationDOption = (d: CreatorDraft, id: string, mutation: string): CreatorDraft => avecLOption(d, id, { mutation });

/** L'âge que les options prises de `d` ont posé se retire, avec son jet. */
export const sansLAgeDOption = (d: CreatorDraft, cat: Catalogue): CreatorDraft =>
  (ageDesOptions(prisesDuBrouillon(d, cat)) ? { ...d, age: undefined, height: undefined, yeux: undefined, cheveux: undefined, jetsDuPhysique: undefined } : d);

/** Le brouillon `d` sans aucune rangée choisie ni Carrière vécue : ce qui est tombé (jet d'accès, mutation) reste. */
function sansLesRangees(d: CreatorDraft, cat: Catalogue): CreatorDraft {
  if (!d.options) return d;
  return { ...sansLAgeDOption(d, cat), options: Object.fromEntries(Object.entries(d.options).map(([id, { jet, mutation }]) => [id, { ...(jet !== undefined && { jet }), ...(mutation && { mutation }) }])) };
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
