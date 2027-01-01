/**
 * LA CRÉATION D'UN HÉROS VUE PAR UN HÔTE (#3328) : les pages de l'assistant (`stepIds`, l'étape des Compétences en ses
 * trois sous-écrans), chacune en rubriques publiées en données (un geste et ce qu'il tire, un jet tombé, un choix, ce
 * qu'il règle et ses options, une valeur), que l'hôte compose (#4574), et les gestes du brouillon que ses rubriques
 * jouent : chacun une transition pure de `brouillon.ts`, nommée, ses arguments en JSON (`GESTES_DU_BROUILLON`).
 * AGENTIVITÉ (`brouillon.ts`) : un tirage n'est qu'un geste tant que le joueur ne l'a pas fait ; son résultat ne se dit
 * qu'après.
 */
import type { JetDeSource } from '../rollSeam';
import {
  apercuDuHeros,
  caracteristiquesTirees,
  careerCharKeys,
  careerSkillEntries,
  carrieresDeLEspece,
  carrieresOffertes,
  careerTalentOptions,
  destineeDuBrouillon,
  gainDeCarriere,
  gainDuProchainJet,
  charRollPairs,
  jetLu,
  gainDesCaracteristiques,
  gainDeLaMethode,
  coastalSwapAvailable,
  draftChars,
  pointsARepartir,
  draftLevel,
  draftSpecies,
  draftPorteur,
  draftStatus,
  draftWealth,
  newDraft,
  choixDeSortsDuBrouillon,
  probeHero,
  repartition,
  dotationsDuNiveauSuivantOffertes,
  dotationsDuBrouillon,
  dotationsParSource,
  especesAdmises,
  gainDEspece,
  languesDEspece,
  ohFickleFate,
  pasDuCompteur,
  withDotationDuNiveauSuivant,
  refusDuSousEcran,
  speciesSkillPick,
  speciesSkillRefs,
  speciesSkillTier,
  speciesTalentChoiceEntries,
  speciesTalentFixedEntries,
  speciesTalentRandomDrawn,
  starXp,
  stepIds,
  varianteDuJet,
  astrologieTiree,
  rangeesDuTirageDEspece,
  tirageEntier,
  valeurDuCompteur,
  bornesDuCompteur,
  validateStep,
  withAssignment,
  withCareer,
  withCareerSkillSpec,
  withCareerTalent,
  withCharMode,
  withClasse,
  withCoastalSwap,
  withCompteur,
  withEvenCareerSkillAdvances,
  withIgnoreRestrictions,
  withImportance,
  withSortChoisi,
  withGrantedTalentSpec,
  withRandomTalentSpec,
  withSexe,
  withSpecies,
  withSpeciesSkillDefaults,
  withSpeciesSkillSpec,
  withSpeciesSkillTier,
  withSpeciesTalentChoice,
  withTalentAbandonne,
  echangesOfferts,
  refusDeLEchange,
  utilisationsOctroyees,
  withEntrepriseDeDepart,
  withStar,
  withTrappingChoice,
  xpTotal,
  quotasDEspece,
  varianteATirer,
  variantesOffertes,
  withVariante,
  speciesTalentsAcquis,
  accesOuvert,
  competencesVecues,
  optionsDuBrouillon,
  plafondDuCompteur,
  prisesDuBrouillon,
  rangeesVecuesDuBrouillon,
  repartitionDuCompteur,
  withAge,
  withTaille,
  plageDeLAge,
  withCarriereVecue,
  withOption,
  withSpecVecue,
  type Compteur,
  type CreatorDraft,
  type SkillsSub,
  type StepId,
  withEtatCivil,
  caracteristiquesARelancer,
  nomATirer,
  physiqueATirer,
  ilManqueUnDe,
  tiragesDeTalentAFaire,
  specialisationsLibres,
  avecLaSpecialisation,
  sexesAdmis,
  refusDuTalentVise,
} from './brouillon';
import { choixDesYeux, physiquePropose, withCouleurDesCheveux, withCouleurDesYeux } from './physiqueAuChoix';
import { procedureDe, type CharMode, type Gain } from './procedure';
import {
  advancementLabel,
  careerLabelFor,
  displayLabelForSex,
  libelleOuAbsence,
  qualityRefLabel,
  refLabel,
  specLabel,
  trappingRefLabel,
  type AdvancementRef,
} from '../../data/schemas/catalogue/libelles';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { offreDuJet, tableDeCarrieres } from '../../data/schemas/catalogue/carrieresAleatoires';
import {
  deDuSousTirageDesSignes,
  deDuTableauDeCouleur,
  documentDeRace,
  libelleDeCouleur,
  rangeeTiree,
  starDie,
  tableDeTalents,
  type TableauDeCouleur,
} from '../../data/schemas/catalogue/creation';
import { dataLabel } from '../../data/schemas/dataLabel';
import { CHAR_KEYS, type CharKey, type Combatant, type CouleurDePersonnage, type EntrepriseDeDepart, type ReferenceDeCouleur } from '../../engine/types';
import { baseDEspece, caracteristiquesDeLEspece, cleDOption, libreDEspece, poolDuJoker, variationDEspece } from '../../engine/character';
import type { VariationDeCaracteristique } from '../../engine/statblock';
import {
  randomSpeciesTable,
  rangeeDuSigne,
  rangeeDuSigneAuJet,
  signesAuChoix,
  variantesDuSigneAuJet,
  traitsDuPhysique,
  type BornesDesPoints,
  type JetsDuPhysique,
  montantDeNaissance,
} from '../../engine/creation';
import { parseRefKey, refKey, talentMaxLabel } from '../../engine/careerSlots';
import { ageDesOptions, type RangeeDOption } from '../../engine/optionsDeCreation';
import { mutationById } from '../../data/schemas/catalogue/mutations';
import { effectiveChar, effectiveMaxWounds } from '../../engine/characteristics';
import { effectiveSkillCharKey, skillBaseValue } from '../../engine/skills';
import { blessuresDeTaille, tailleCourante, type BlessuresDUneTaille } from '../../engine/size';
import { basesDesReserves } from '../../engine/talentEffects';
import { enPieces, gainDeStatut, type Money, type Status } from '../../engine/money';
import { modeleDe } from '../../engine/modeleDeProgression';
import { hashSeed, type DiceSpec } from '../../engine/dice';
import { deDeLaTableTiree, type DeDeTable } from '../../engine/tables';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import { parLibelle } from '../../lib/ordre.mjs';
import {
  atoutChoisi,
  brancheChoisie,
  emplacementsDeDotation,
  estEmplacementRacine,
  idChoisi,
  atoutsDeLaValeur,
  nomDeLaValeur,
  sousEmplacementActif,
  valeursDeLEmplacement,
  resolveTrappingChoices,
  type ChoixDeDotation,
  type EmplacementDeDotation,
  type PorteurDArme,
} from '../../engine/trappingChoices';
import { deFamille, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import type { RefASpecialisation, RefDesignee } from '../../data/schemas/grammaire/ref';
import { cleDeLaListe } from '../../engine/sortsDuPnj';
import { isPrayerFamily } from '../../engine/combatFeatures/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { dotationEnVue, ficheDuCombattant, renvoyable, renvoyableDeLaDotation, type PossessionDeLaFiche, type Renvoyable } from '../ficheDuPorteur';
import { type CibleDuCompendium } from '../codex/registry';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { sexeSchema, type Sexe } from '../../data/schemas/grammaire/valeurs/apparence';
import { t } from '../../i18n';
import type { RaisonDuRefus } from '../../engine/journal';
import { ligneTestsEnVigueur } from '../../engine/talentsPossedes';
import { traitLisible } from '../../engine/traits/dispatch';
import { cleDuTrait } from '../../engine/statEntry';
import { garanti } from '../../lib/garanti';
import type { PlayerText } from '../../i18n/playerText';

type SpeciesData = EntreeDuDataset<'species'>;

/** Les gestes du brouillon, par nom : chacun une transition pure de `brouillon.ts`, ses arguments en JSON ; l'étape de la
 *  porte des jets qu'un geste ouvre vit au module de la création (`creationEnCours.ts`, #6048). */
const GESTES_DU_BROUILLON = {
  tirerLEspece: (d: CreatorDraft, _cat: Catalogue) => d,
  espece: (d: CreatorDraft, cat: Catalogue, id: string) => withSpecies(d, id, cat),
  tirerUneVariante: (d: CreatorDraft, _cat: Catalogue) => varianteATirer(d),
  variante: (d: CreatorDraft, cat: Catalogue, facultatif: string | null) => withVariante(d, facultatif, cat),
  tirerLaCarriere: (d: CreatorDraft, _cat: Catalogue) => d,
  tirerLaVariante: (d: CreatorDraft, _cat: Catalogue, _jetDeCarriere: number) => d,
  classe: (d: CreatorDraft, _cat: Catalogue, facultatif: string | null) => withClasse(d, facultatif),
  carriere: (d: CreatorDraft, _cat: Catalogue, id: string) => withCareer(d, id),
  dotationDuNiveauSuivant: (d: CreatorDraft, cat: Catalogue, rang: number) => withDotationDuNiveauSuivant(d, rang, cat),
  restrictions: (d: CreatorDraft, _cat: Catalogue, ignorees: boolean) => withIgnoreRestrictions(d, ignorees),
  cotiers: (d: CreatorDraft, _cat: Catalogue, cotiers: boolean) => withCoastalSwap(d, cotiers),
  tirerLOption: (d: CreatorDraft, _cat: Catalogue, _option: string) => d,
  option: (d: CreatorDraft, cat: Catalogue, option: string, rangee: string | null) => withOption(d, option, rangee, cat),
  tirerLaCarriereVecue: (d: CreatorDraft, _cat: Catalogue, _option: string, _rangee: string) => d,
  carriereVecue: (d: CreatorDraft, cat: Catalogue, option: string, rangee: string, id: string) => withCarriereVecue(d, option, rangee, id, cat),
  specialiteVecue: (d: CreatorDraft, cat: Catalogue, option: string, rangee: string, adresse: AdresseDeCreation, spec: string) => withSpecVecue(d, option, rangee, adresse, spec, cat),
  methode: (d: CreatorDraft, _cat: Catalogue, mode: CharMode) => withCharMode(d, mode),
  important: (d: CreatorDraft, _cat: Catalogue, important: boolean) => withImportance(d, important),
  tirerLesCaracteristiques: (d: CreatorDraft, _cat: Catalogue) => d,
  relancerLesCaracteristiques: (d: CreatorDraft, _cat: Catalogue) => caracteristiquesARelancer(d),
  assigner: (d: CreatorDraft, _cat: Catalogue, k: CharKey, jet: number) => withAssignment(d, k, jet),
  compteur: (d: CreatorDraft, cat: Catalogue, c: Compteur, v: number) => withCompteur(d, c, v, cat),
  tirerLeSigne: (d: CreatorDraft, _cat: Catalogue) => d,
  tirerLAstrologie: (d: CreatorDraft, _cat: Catalogue) => d,
  signe: (d: CreatorDraft, _cat: Catalogue, id: string) => withStar(d, id),
  competencesDEspece: (d: CreatorDraft, cat: Catalogue) => withSpeciesSkillDefaults(d, cat),
  palier: (d: CreatorDraft, cat: Catalogue, ref: RefASpecialisation, palier: 0 | 3 | 5) => withSpeciesSkillTier(d, ref, palier, cat),
  specialiteDEspece: (d: CreatorDraft, cat: Catalogue, ref: RefASpecialisation, spec: string) => withSpeciesSkillSpec(d, ref, spec, cat),
  competencesDeCarriere: (d: CreatorDraft, cat: Catalogue) => withEvenCareerSkillAdvances(d, cat),
  specialiteDeCarriere: (d: CreatorDraft, cat: Catalogue, adresse: AdresseDeCreation, spec: string) => withCareerSkillSpec(d, careerSkillEntries(d, cat).find((c) => c.adresse === adresse)!, spec, cat),
  talentDEspece: (d: CreatorDraft, _cat: Catalogue, adresse: AdresseDeCreation, option: AdvancementRef) => withSpeciesTalentChoice(d, adresse, option),
  tirerLesTalents: (d: CreatorDraft, _cat: Catalogue) => d,
  relancerLeTalent: (d: CreatorDraft, _cat: Catalogue, _adresse: AdresseDeCreation) => d,
  tirerLaSpecialisation: (d: CreatorDraft, cat: Catalogue, cible: 'talentDeCarriere' | AdresseDeCreation) => {
    const libres = specialisationsLibres(d, cible, cat);
    return libres.length === 1 ? avecLaSpecialisation(d, cible, libres[0], cat) : d;
  },
  utilisation: (d: CreatorDraft, _cat: Catalogue, adresse: AdresseDeCreation, spec: string) => withRandomTalentSpec(d, adresse, spec),
  echangerUnTalent: (d: CreatorDraft, cat: Catalogue, competence: string | null, adresse: AdresseDeCreation | null) => (competence === null ? d : withTalentAbandonne(d, competence, adresse, cat)),
  utilisationOctroyee: (d: CreatorDraft, _cat: Catalogue, adresse: AdresseDeCreation, spec: string) => withGrantedTalentSpec(d, adresse, spec),
  talentDeCarriere: (d: CreatorDraft, _cat: Catalogue, talent: RefDesignee) => withCareerTalent(d, talent),
  sortChoisi: (d: CreatorDraft, cat: Catalogue, id: string) => withSortChoisi(d, id, cat),
  tirerLaBourse: (d: CreatorDraft, _cat: Catalogue, _niveau?: number) => d,
  tirerLePlan: (d: CreatorDraft, _cat: Catalogue, porteur: string, _jets: readonly JetDeSource[]) => ({ ...d, desDuPlan: { porteur, faces: {} } }),
  dotation: (d: CreatorDraft, cat: Catalogue, adresse: AdresseDeCreation, v: number | string) => withTrappingChoice(d, adresse, v, cat),
  entrepriseDeDepart: (d: CreatorDraft, _cat: Catalogue, e: EntrepriseDeDepart | null) => withEntrepriseDeDepart(d, e),
  sexe: (d: CreatorDraft, cat: Catalogue, sexe: Sexe) => withSexe(d, sexe, cat),
  motivation: (d: CreatorDraft, _cat: Catalogue, motivation: string) => withEtatCivil(d, { motivation }),
  tirerUnNom: (d: CreatorDraft, cat: Catalogue, emprunt = false) => nomATirer(d, emprunt, cat),
  tirerLePhysique: (d: CreatorDraft, cat: Catalogue) => physiqueATirer(d, cat),
  tirerLaDestinee: (d: CreatorDraft, _cat: Catalogue) => d,
  age: (d: CreatorDraft, cat: Catalogue, ans: number) => withAge(d, ans, cat),
  taille: (d: CreatorDraft, _cat: Catalogue, cm: number) => withTaille(d, cm),
  couleurDesYeux: (d: CreatorDraft, cat: Catalogue, rang: 0 | 1, id: string | null) => withCouleurDesYeux(d, rang, id, cat),
  couleurDesCheveux: (d: CreatorDraft, cat: Catalogue, id: string) => withCouleurDesCheveux(d, id, cat),
} satisfies Record<string, (d: CreatorDraft, cat: Catalogue, ...args: never[]) => CreatorDraft>;

export const nomsDesGestesDuBrouillon: readonly string[] = Object.keys(GESTES_DU_BROUILLON);

type Gestes = typeof GESTES_DU_BROUILLON;
type ArgumentsDu<N extends keyof Gestes> = Gestes[N] extends (d: CreatorDraft, cat: Catalogue, ...args: infer A) => CreatorDraft ? A : never;
declare class MarqueDeGesteOffert {
  protected readonly marqueDeGesteOffert: never;
}

/** Un geste du brouillon : le nom d'une transition de `GESTES_DU_BROUILLON` et ses arguments. */
export type GesteDuBrouillon = {
  [N in keyof Gestes]: { readonly geste: N; readonly args: Readonly<ArgumentsDu<N>> } & MarqueDeGesteOffert
}[keyof Gestes];

const geste = <N extends keyof Gestes>(nom: N, ...args: ArgumentsDu<N>): GesteDuBrouillon => ({ geste: nom, args }) as unknown as GesteDuBrouillon;

/** Le geste des remplisseurs (`defauts.ts`), qu'aucune rubrique n'offre : la spécialisation du Talent `cible`, que personne
 *  ne choisit, au dé parmi les libres (`specialisationsLibres`) ; la seule libre se pose sans dé. LDB 10 l.17 */
export const gesteDeSpecialisation = (cible: 'talentDeCarriere' | AdresseDeCreation): GesteDuBrouillon => geste('tirerLaSpecialisation', cible);

/** Le geste qui tire les dés qui manquent à la bourse, au Statut du niveau `niveau` (absent : le premier, le seul que la
 *  page des Possessions offre), et aux dotations (`ilManqueUnDe`). LDB 06 l.236, l.258-264 ; ZI 52 l.5-9 */
export const tirerLaBourse = (niveau?: number): GesteDuBrouillon => (niveau === undefined ? geste('tirerLaBourse') : geste('tirerLaBourse', niveau));

/** Le brouillon `d` après le geste `g`. */
export const apresLeGeste = (d: CreatorDraft, g: GesteDuBrouillon, cat: Catalogue = catalogueDuProcessus()): CreatorDraft =>
  (GESTES_DU_BROUILLON[g.geste] as (d: CreatorDraft, cat: Catalogue, ...args: readonly unknown[]) => CreatorDraft)(d, cat, ...g.args);

/** Le porteur du brouillon de rang `rang` de la partie de graine `graine` : son id stable, dérivé des deux. #6048 */
export const porteurDuBrouillon = (graine: number, rang: number): string => `creation/${graine}/${rang}`;

/** Le brouillon neuf de rang `rang` qu'ouvre un hôte sans entropie dans la partie de graine `graine` : sa graine se
 *  dérive de son porteur (`porteurDuBrouillon`, `hashSeed`). */
export const brouillonDeLaPartie = (graine: number, rang: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft => newDraft(hashSeed(porteurDuBrouillon(graine, rang)), cat);

/** Une page de l'assistant : une étape (`StepId`), l'étape des Compétences en ses trois sous-écrans (`SkillsSub`). */
export type PageDeCreation = Exclude<StepId, 'skills'> | `skills.${SkillsSub}`;

interface ContexteDeCreation {
  choixComplets?: boolean;
}

/** Les étapes qui se jouent en plusieurs pages, chacune ses sous-écrans dans l'ordre. */
const SOUS_ECRANS: Partial<Record<StepId, readonly PageDeCreation[]>> = {
  skills: (['race', 'career', 'talents'] as const satisfies readonly SkillsSub[]).map((s) => `skills.${s}` as const),
};

/** Les pages de l'assistant du brouillon `d`, dans l'ordre de ses étapes (`stepIds`). */
export const pagesDeCreation = (d: Pick<CreatorDraft, 'procedure' | 'speciesId' | 'careerId'>, cat: Catalogue = catalogueDuProcessus()): PageDeCreation[] => stepIds(d, cat).flatMap((id): readonly PageDeCreation[] => SOUS_ECRANS[id] ?? [id as PageDeCreation]);

const sousEcran = (p: PageDeCreation): SkillsSub | null => (p.startsWith('skills.') ? (p.slice('skills.'.length) as SkillsSub) : null);

/** Le refus de quitter la page `p` vers la suivante : son étape invalide (`validateStep`), son sous-écran non soldé
 *  (`refusDuSousEcran`) ; `null` sinon. */
export function refusDeLaPage(d: CreatorDraft, p: PageDeCreation, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const sous = sousEcran(p);
  if (sous === null) return validateStep(d, p as StepId, cat);
  return refusDuSousEcran(d, sous, cat);
}

/** Une entité nommée : son id, son nom résolu. */
type Nomme = { id: string; nom: PlayerText };

/** Une couleur du héros : sa cellule au tableau (`null` pour une couleur saisie d'un héros rouvert), son nom résolu. */
type CouleurEnVue = { ref: ReferenceDeCouleur | null; nom: PlayerText };

/** Ce qu'un geste tire : le dé de sa table et son gain, le gain du geste qui retire (vide : sans gain), la relance de
 *  carrière et le gain de ses deux jets de plus (`null` : la relance n'en tire pas deux), la carrière du second lancer,
 *  l'accès à une option de création et son seuil, la Carrière d'une rangée vécue et ses Augmentations, les Talents tirés et les dés de leurs tables, le Talent relancé,
 *  l'origine du nom. */
type DonneesDuGeste =
  | { genre: 'tirage'; de: DiceSpec; gain: Gain }
  | { genre: 'gain'; gain: Gain }
  | { genre: 'relance'; de: DiceSpec; gain: Gain | null }
  | { genre: 'variante'; carriere: Nomme }
  | { genre: 'acces'; option: PlayerText; de: DiceSpec; seuil: number }
  | { genre: 'carriereVecue'; rangee: PlayerText; de: DiceSpec; n: number }
  | { genre: 'talents'; n: number; des: DiceSpec[] }
  | { genre: 'relanceDeTalent'; talent: Nomme }
  | { genre: 'nom'; race: PlayerText | null };

/** Un jet tombé : son dé et ce qu'il a donné. */
type JetDeCreation =
  | { tirage: 'espece'; de: DiceSpec; jet: number; especes: Nomme[] }
  | { tirage: 'carriere'; de: DiceSpec; jets: { jet: number; second: number | null }[] }
  | { tirage: 'signe'; de: DiceSpec; jet: number; signe: Nomme | null; gain: Gain; tables: TableDesVariantes[] }
  | { tirage: 'bourse'; montant: Money; faces: number[]; de: DiceSpec; statut: Status; fixe: Money };

/** La table du d10 d'un signe astral qui en porte une : ce signe, le dé de son sous-tirage, chaque variante à sa plage,
 *  la tirée, chacune refusée tant que le jet n'a pas tiré ce signe. ADE II 18 l.36 */
type TableDesVariantes = { signe: Nomme; de: DeDeTable; variantes: { id: string; nom: PlayerText; min: number; max: number; tiree: boolean; refus: RaisonDuRefus | null }[] };

/** Ce que règle un choix que la page nomme à elle seule. */
type QuoiDeLaPage = 'famille' | 'lignee' | 'tirees' | 'classe' | 'carriere' | 'methode' | 'variante' | 'signe' | 'talentDeCarriere' | 'choixYeux' | 'choixSecondeCouleur' | 'choixCheveux' | 'reglerLAge' | 'reglerLaTaille' | 'sexe' | 'motivation';

/** Ce qu'un choix règle. */
type SujetDuChoix =
  | { genre: 'page'; quoi: QuoiDeLaPage }
  | { genre: 'carac'; cle: CharKey; composition: CompositionDeLaCaracteristique | null }
  | { genre: 'jetEcarte' }
  | { genre: 'augmentation'; cle: CharKey; niveau: PlayerText | null }
  | { genre: 'reserves'; champ: 'fate' | 'resilience'; espece: { nom: PlayerText; destin: number; resilience: number } | null }
  | { genre: 'competence'; id: string; spec?: string; nom: PlayerText; competence: CompetenceEnVue }
  | { genre: 'specialite'; competence: Nomme }
  | { genre: 'talent'; nom: PlayerText }
  | { genre: 'utilisation'; talent: Nomme }
  | { genre: 'echange' }
  | { genre: 'sorts'; liste: PlayerText; prieres: boolean; quota: number }
  | { genre: 'dotationsDuNiveauSuivant'; quota: number }
  | { genre: 'branche' }
  | { genre: 'option'; nom: PlayerText }
  | { genre: 'carriereVecue'; rangee: PlayerText; n: number }
  | { genre: 'dotation'; nom: PlayerText };

/** Une Compétence d'une page des Compétences, au héros que crée le brouillon : son nom nu et sa spécialisation, la
 *  Caractéristique qui la teste et sa valeur, son Test (`skillBaseValue`), ses points d'espèce (`speciesSkillTier`), les
 *  spécialisations de sa donnée et la retenue ; la note de sa page (l'espèce, le niveau de carrière), les paliers de
 *  l'espèce, du plus fort, et ce qui en est pris (`quotasDEspece`), le palier de l'espèce qui reste hors du barème de carrière.
 *  LDB 06 l.168, l.219 ; CRB 008 l.55-59, CRB 015 l.29 */
type CompetenceEnVue = {
  nom: PlayerText;
  precision: PlayerText | null;
  carac: CharKey;
  base: number;
  test: number;
  espece: number;
  specialisations: { nom: PlayerText; retenue: boolean }[];
  note: PlayerText | null;
  paliers: { n: number; pris: number; quota: number }[];
  horsDuPlafond: number | null;
};

/** Un Talent d'une page des Talents : son nom nu et sa spécialisation, son Maxi (`talentMaxLabel`) et ses Tests, tels que
 *  `talents.json` les écrit, sa description, la note de sa page (l'espèce, le niveau de carrière). LDB 10 l.18 */
type TalentEnVue = { nom: PlayerText; precision: PlayerText | null; maxi: string; tests: string | null; texte: string | null; note: PlayerText | null; renvoi: CibleDuCompendium | null };

/** Ce dont une Caractéristique se compose : ce qui la porte (le dé lu, `jetLu`, ou ses Points et leurs bornes), la part
 *  fixe de l'espèce et le nom de sa race, ses Augmentations, sa valeur. LDB 06 l.21-25 ; CRB 014 l.5-17 */
type CompositionDeLaCaracteristique = {
  porte: { de: number } | { points: number; bornes: BornesDesPoints };
  fixe: number;
  espece: PlayerText;
  augmentations: number;
  valeur: number;
};

/** La plage d'une option au dé de la table qui la tire. LDB 04 l.91 */
type PlageAuDe = { de: DeDeTable; min: number; max: number };

/** Une option d'un choix : ce qu'elle vaut (un nom, un nombre, un jet des dix 2d10 et la Caractéristique qui le tient, un
 *  palier, une méthode et son gain, un Talent en vue), le geste qui la choisit et l'identifie, si elle est la choisie, pourquoi elle se refuse. */
type OptionDeCreation = { geste: GesteDuBrouillon; choisie: boolean; refus: RaisonDuRefus | null } & (
  | { genre: 'nom'; nom: PlayerText; gain?: Gain; plage?: PlageAuDe; renvoi: CibleDuCompendium | null }
  | { genre: 'atouts'; atouts: Nomme[] }
  | { genre: 'nombre'; n: number }
  | { genre: 'jet'; n: number; tenuPar: CharKey }
  | { genre: 'palier'; n: number }
  | { genre: 'methode'; methode: CharMode; gain: Gain }
  | { genre: 'talent'; nom: PlayerText; talent: TalentEnVue }
  | { genre: 'uneSeuleCouleur' }
);

/** Une valeur : une part d'un gain, un total de PX, le Destin des premiers tirages gardés, une Caractéristique, une
 *  entité retenue, un Talent en vue, son état et le jet qui l'a tiré, une langue courante et ses points, un nom, les dotations d'une
 *  source et leurs objets, une option de création, son jet d'accès, ses rangées et sa mutation, le bagage, un âge, une taille, des couleurs, la prédiction de sa mort. */
type DonneeDeValeur =
  | { genre: 'gain'; part: keyof Gain; n: number }
  | { genre: 'pxTotal'; px: number }
  | { genre: 'ohFickleFate'; destin: number }
  | { genre: 'carac'; cle: CharKey; valeur: number | null; composition?: CompositionDeLaCaracteristique | null }
  | { genre: 'mouvement'; n: number; espece: PlayerText }
  | { genre: 'blessures'; n: number | null }
  | { genre: 'entite'; id: string; nom: PlayerText; renvoi: CibleDuCompendium | null }
  | { genre: 'motivation'; nom: PlayerText; renvoi: CibleDuCompendium | null }
  | { genre: 'destinee'; rangee: string; texte: string | null; renvoi: CibleDuCompendium | null }
  | { genre: 'espece'; id: string; nom: PlayerText; espece: EspeceEnVue; renvoi: CibleDuCompendium | null }
  | { genre: 'carriere'; id: string; nom: PlayerText; carriere: CarriereEnVue; renvoi: CibleDuCompendium | null }
  | { genre: 'variante'; id: string; nom: PlayerText; espece: PlayerText; renvoi: CibleDuCompendium | null }
  | { genre: 'signe'; id: string; nom: PlayerText; renvoi: CibleDuCompendium | null; constellation: PlayerText | null; classique: PlayerText | null; dates: PlayerText | null; apparence: PlayerText | null; attributs: { cle: CharKey; mod: number }[] }
  | { genre: 'option'; id: string; nom: PlayerText; jet: { n: number; seuil: number } | null; rangees: { nom: PlayerText; age: { min: number | null; max: number | null } | null; choisie: boolean; desc: string | null }[]; mutation: PlayerText | null; renvoi: CibleDuCompendium | null }
  | { genre: 'astre'; astre: PlayerText; signe: PlayerText }
  | { genre: 'talent'; id: string; spec?: string; nom: PlayerText; etat: 'auMaxi' | 'dejaPossede' | 'abandonne' | null; talent: TalentEnVue; jet: { de: DiceSpec; n: number } | null }
  | { genre: 'langue'; id: string; spec?: string; nom: PlayerText; points: number }
  | { genre: 'nom'; nom: string }
  | { genre: 'dotations'; source: PlayerText; objets: (Renvoyable & Pick<PossessionDeLaFiche, 'icone'>)[] }
  | { genre: 'bagage'; objets: ObjetDuBagage[] }
  | { genre: 'age'; ans: number; jet: JetDuPhysique | null }
  | { genre: 'taille'; cm: number; jet: JetDuPhysique | null }
  | { genre: 'yeux'; couleurs: CouleurEnVue[]; jet: JetDuPhysique | null }
  | { genre: 'cheveux'; couleur: CouleurEnVue | null; jet: JetDuPhysique | null };

/** Un objet ou une possession du bagage : son nom et son renvoi, son icône, son nombre. */
type ObjetDuBagage = Renvoyable & Pick<PossessionDeLaFiche, 'uid' | 'icone' | 'nombre'>;

/** L'espèce choisie en vue : le nombre de ses Compétences de race, son Mouvement, son Destin, sa Résilience et ses
 *  Points supplémentaires, la variation de chaque Caractéristique qu'elle a (`variationDEspece`), ses Talents de race.
 *  `reserves` `null` : la procédure n'en donne pas (`reservesDeLEspece`). LDB 06 l.21, l.110-142, l.168 ; LDB 17 l.9 */
type EspeceEnVue = {
  competences: number;
  mouvement: number;
  reserves: { destin: number; resilience: number; supplementaires: number } | null;
  caracteristiques: { cle: CharKey; variation: VariationDeCaracteristique }[];
  talents: Renvoyable[];
};

/** La carrière choisie en vue : sa classe et son Niveau 1, son Statut, ses dotations, ses Caractéristiques, Compétences
 *  et Talents de carrière. LDB 05 l.204-212, LDB 06 l.143, l.219, l.236 */
type CarriereEnVue = {
  classe: PlayerText | null;
  niveau: PlayerText | null;
  statut: Status;
  dotations: Renvoyable[];
  augmentations: CharKey[];
  competences: Renvoyable[];
  talents: Renvoyable[];
};

/** Le tirage d'un trait du physique : le dé de sa table, le total naturel de chaque jet (`jetsDuPhysique`).
 *  LDB 06 l.385-452 */
type JetDuPhysique = { de: DiceSpec; n: readonly number[] };

/** Ce qu'un compteur règle (`Compteur`) : ce qu'il reste à répartir de son quota (`repartition`), la valeur qu'il fait
 *  (`null` : non publiée). */
type ReglageDuCompteur = { reste: number; quota: number; valeur: number | null };

/** Une rubrique d'une page : un geste (pressé quand il dit l'état courant) et ce qu'il tire, un jet tombé, un choix,
 *  ce qu'il règle et ses options, le compteur qu'il règle, une valeur et sa description. */
export type RubriqueDeCreation =
  | { genre: 'nomDuHeros'; id: string; valeur: string }
  | { genre: 'geste'; id: string; geste: GesteDuBrouillon; donnees: DonneesDuGeste | null; presse: boolean; refus: RaisonDuRefus | null }
  | { genre: 'jet'; id: string; jet: JetDeCreation }
  | { genre: 'choix'; id: string; sujet: SujetDuChoix; options: OptionDeCreation[]; compteur?: ReglageDuCompteur; desc?: string }
  | { genre: 'valeur'; id: string; donnee: DonneeDeValeur; desc: string | null };

const gesteDe = (id: string, g: GesteDuBrouillon, donnees: DonneesDuGeste | null = null, refus: RaisonDuRefus | null = null, presse = false): RubriqueDeCreation =>
  ({ genre: 'geste', id, geste: g, donnees, presse, refus });
const jet = (id: string, j: JetDeCreation): RubriqueDeCreation => ({ genre: 'jet', id, jet: j });
const choix = (id: string, sujet: SujetDuChoix, options: OptionDeCreation[], compteur?: ReglageDuCompteur, desc?: string): RubriqueDeCreation =>
  ({ genre: 'choix', id, sujet, options, ...(compteur ? { compteur } : {}), ...(desc ? { desc } : {}) });
/** Les options d'une table au dé dans l'ordre de ses rangées, comme le livre la donne (LDB 04 l.91) ; celles qu'aucune
 *  rangée ne tire viennent après, dans leur ordre. */
const dansLOrdreDuJet = (options: OptionDeCreation[]): OptionDeCreation[] => {
  const min = (o: OptionDeCreation): number => (o.genre === 'nom' && o.plage ? o.plage.min : Infinity);
  return [...options].sort((a, b) => min(a) - min(b));
};
const dansLOrdreDesNoms = (options: OptionDeCreation[]): OptionDeCreation[] => {
  const nom = (o: OptionDeCreation): string => (o.genre === 'nom' ? o.nom : '');
  return [...options].sort((a, b) => nom(a).localeCompare(nom(b), 'fr'));
};
const nomme = (nom: PlayerText, g: GesteDuBrouillon, choisie: boolean, refus: RaisonDuRefus | null = null, renvoi: CibleDuCompendium | null = null): OptionDeCreation => ({ genre: 'nom', nom, geste: g, choisie, refus, renvoi });
/** Le choix de l'utilisation du Talent `id` à `adresse` : chaque utilisation de `pool` par le geste `nom`, `choisie`
 *  marquée. LDB 10 l.17 */
const choixDUtilisation = (adresse: AdresseDeCreation, id: string, pool: readonly string[], choisie: string | null | undefined, nom: 'utilisation' | 'utilisationOctroyee', cat: Catalogue): RubriqueDeCreation =>
  choix(`utilisation/${adresse}`, { genre: 'utilisation', talent: { id, nom: refLabel('talents', { id }, undefined, cat) } }, pool.map((u) => nomme(specLabel('talents', id, u, cat), geste(nom, adresse, u), choisie === u)));
const nombre = (n: number, g: GesteDuBrouillon, choisie: boolean, refus: RaisonDuRefus | null = null): OptionDeCreation => ({ genre: 'nombre', n, geste: g, choisie, refus });
const valeur = (id: string, donnee: DonneeDeValeur, desc: string | null = null): Extract<RubriqueDeCreation, { genre: 'valeur' }> => ({ genre: 'valeur', id, donnee, desc });
/** La spécialisation d'une référence, quand elle en a une. */
const specDe = (spec: string | undefined): { spec?: string } => (spec === undefined ? {} : { spec });

/** Les parts d'un gain, dans l'ordre où elles se disent. */
export const PARTS_DU_GAIN: readonly (keyof Gain)[] = ['px', 'fortune', 'dotations', 'bonusDeCarriere'];
/** Le gain `g` que la page vaut : une valeur par part non nulle, d'id sa part. */
const gains = (g: Gain): RubriqueDeCreation[] => PARTS_DU_GAIN.flatMap((part) => (g[part] ? [valeur(part, { genre: 'gain', part, n: g[part] })] : []));

/** Les races des espèces que le brouillon `d` offre (`especesAdmises`), groupées par `refChar`, dans l'ordre de la
 *  donnée, celles d'un livre de cœur (`coeur`) d'abord ; chacune ses espèces, sa première la canonique, et le libellé du
 *  groupe de son document de race (LDB 04 l.91). */
function famillesDEspeces(d: Pick<CreatorDraft, 'procedure' | 'admis' | 'faction'>, cat: Catalogue): { race: SpeciesData['refChar']['id']; famille: string; especes: SpeciesData[] }[] {
  const familles: { race: SpeciesData['refChar']['id']; famille: string; especes: SpeciesData[] }[] = [];
  for (const s of especesAdmises(d, cat)) {
    const f = familles.find((x) => x.race === s.refChar.id);
    if (f) f.especes.push(s);
    else familles.push({ race: s.refChar.id, famille: documentDeRace(s.refChar.id, cat).groupe, especes: [s] });
  }
  const duLivreDeBase = (f: (typeof familles)[number]) => Number(f.especes.some((s) => !!entreeDe('books', s.source.book, cat)?.coeur));
  return familles.sort((a, b) => duLivreDeBase(b) - duLivreDeBase(a));
}

const libelleDeCarriere = (d: CreatorDraft, id: string, cat: Catalogue) => careerLabelFor({ career: id, appearance: { sex: d.apparence.sex } }, cat);

/** Le nom du Niveau `rang` de la carrière du brouillon `d`, au sexe du héros ; `null` sans carrière. */
function nomDuNiveau(d: CreatorDraft, cat: Catalogue, rang = 1): PlayerText | null {
  const niveau = draftLevel(d, rang, cat);
  return niveau ? displayLabelForSex(d.apparence.sex, niveau.label, niveau.labelF) : null;
}

/** Le nom de la classe de la carrière du brouillon `d` ; `null` sans carrière. */
function classeDeLaCarriere(d: CreatorDraft, cat: Catalogue): PlayerText | null {
  const classe = d.careerId ? entreeDe('careers', d.careerId, cat)?.class.id : undefined;
  return classe ? libelleOuAbsence(entreeDe('classes', classe, cat), 'classe', classe) : null;
}

/** Le physique du brouillon `d` tiré ou choisi : son âge et sa taille, ses yeux, ses cheveux, chacun avec le dé de sa
 *  table et son jet quand il est tiré ; au physique choisi, chaque trait dès que le joueur l'a posé. LDB 06 l.385-452 ;
 *  CRB 006 l.21 */
function physiqueDuBrouillon(d: CreatorDraft, cat: Catalogue): Extract<RubriqueDeCreation, { genre: 'valeur' }>[] {
  const sp = draftSpecies(d, cat);
  const jetDe = (trait: keyof JetsDuPhysique): JetDuPhysique | null => {
    const n = d.jetsDuPhysique?.[trait];
    return sp && n !== undefined ? { de: traitsDuPhysique[trait].de(sp.refChar.id, cat), n: [n].flat() } : null;
  };
  if (procedureDe(d).physique === 'choisi') {
    const cheveux = couleurEnVue('cheveux', d.cheveux, cat);
    return [
      ...(d.age === undefined ? [] : [valeur('age', { genre: 'age', ans: d.age, jet: null })]),
      ...(d.height === undefined ? [] : [valeur('taille', { genre: 'taille', cm: d.height, jet: null })]),
      ...(d.yeux ? [valeur('yeux', { genre: 'yeux', couleurs: d.yeux.flatMap((c) => couleurEnVue('yeux', c, cat) ?? []), jet: null })] : []),
      ...(cheveux ? [valeur('cheveux', { genre: 'cheveux', couleur: cheveux, jet: null })] : []),
    ];
  }
  // Un âge posé par une option de création ne dit rien du physique avant ses jets. DPG 19 l.99
  if (d.height === undefined && ageDesOptions(prisesDuBrouillon(d, cat))) return d.age === undefined ? [] : [valeur('age', { genre: 'age', ans: d.age, jet: null })];
  return [
    ...(d.age === undefined ? [] : [
      valeur('age', { genre: 'age', ans: d.age, jet: jetDe('age') }),
      ...(d.height === undefined ? [] : [valeur('taille', { genre: 'taille', cm: d.height, jet: jetDe('height') })]),
    ]),
    ...(d.age !== undefined || d.yeux ? [valeur('yeux', { genre: 'yeux', couleurs: d.yeux?.flatMap((c) => couleurEnVue('yeux', c, cat) ?? []) ?? [], jet: jetDe('yeux') })] : []),
    ...(d.age === undefined ? [] : [valeur('cheveux', { genre: 'cheveux', couleur: couleurEnVue('cheveux', d.cheveux, cat), jet: jetDe('cheveux') })]),
  ];
}

/** L'état civil du héros que crée le brouillon `d` : le nom de son espèce, celui du Niveau 1 de sa carrière
 *  (`nomDuNiveau`) et de sa classe, `null` tant qu'ils ne sont pas choisis ; son signe astral ; son Statut et sa bourse
 *  (`draftWealth`), `null` tant qu'elle n'est pas tombée ; ses PX de création (`xpTotal`), `null` pour un PNJ ; son physique (`physiqueDuBrouillon`). LDB 05 l.204-212, LDB 06 l.226-267, l.385-452 ; ADE II 18 l.9 */
export function etatCivilDuBrouillon(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): {
  espece: PlayerText | null; carriere: PlayerText | null; classe: PlayerText | null; signe: PlayerText | null; statut: Status; bourse: Money | null; px: number | null; physique: Extract<RubriqueDeCreation, { genre: 'valeur' }>[];
} {
  const sp = draftSpecies(d, cat);
  const signe = entreeDe('stars', d.star, cat);
  return {
    espece: sp ? dataLabel(sp.label) : null,
    carriere: nomDuNiveau(d, cat),
    classe: classeDeLaCarriere(d, cat),
    signe: signe ? dataLabel(signe.label) : null,
    statut: draftStatus(d, undefined, cat),
    bourse: draftWealth(d, undefined, cat)?.montant ?? null,
    px: d.pnj ? null : xpTotal(d, cat),
    physique: physiqueDuBrouillon(d, cat),
  };
}

/** L'espèce `sp` du brouillon `d` en vue (`EspeceEnVue`). */
function especeEnVue(d: CreatorDraft, sp: SpeciesData, cat: Catalogue): EspeceEnVue {
  return {
    competences: speciesSkillRefs(d, cat).length,
    mouvement: sp.movement,
    reserves: procedureDe(d).reservesDeLEspece ? { destin: sp.fate.fate, resilience: sp.fate.resilience, supplementaires: sp.fate.extra } : null,
    caracteristiques: caracteristiquesDeLEspece(sp).map((cle) => ({ cle, variation: variationDEspece(baseDEspece(sp, cle)!, d.procedure) })),
    talents: sp.talents.map((a) => avancementRenvoyable('talents', a, cat)),
  };
}

/** L'emplacement d'avancement `a` de `categorie` sous son libellé (`advancementLabel`), qui renvoie à son entrée quand
 *  il en désigne une seule. */
const avancementRenvoyable = (categorie: 'skills' | 'talents', a: AdvancementRef, cat: Catalogue): Renvoyable =>
  renvoyable(categorie, 'id' in a ? a.id : undefined, advancementLabel(categorie, a, cat), cat);

/** 1) La race (LDB 04 l.87-101) : le tirage, puis la famille à sa plage du Tableau des Races aléatoires et sa lignée,
 *  chacune le gain du tirage gardé qu'elle vaut (CRB 006 l.7), l'espèce choisie en vue (`especeEnVue`) ; aucun tirage quand
 *  l'origine choisie restreint les Espèces (`admis`), ni page 2 quand elle restreint les Carrières. */
function pageDeLEspece(d: CreatorDraft, contexte: ContexteDeCreation, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat);
  const offertes = especesAdmises(d, cat);
  const familles = famillesDEspeces(d, cat);
  const famille = sp && familles.find((f) => f.race === sp.refChar.id);
  const lignees = contexte.choixComplets ? offertes : famille?.especes ?? [];
  const rangees = d.admis?.especes ? [] : rangeesDuTirageDEspece(d, cat);
  const de = !rangees.length ? null : tirageEntier(d, cat) ? randomSpeciesTable(offertes, cat).die : deDeLaTableTiree({ die: { n: 1, sides: rangees[rangees.length - 1].max } });
  const plage = (f: (typeof familles)[number]): { plage?: PlageAuDe } => {
    const rangee = rangees.find((e) => e.ids.includes(f.especes[0].id));
    return de && rangee ? { plage: { de, min: rangee.min, max: rangee.max } } : {};
  };
  /** Le gain du tirage que vaut l'espèce du geste `g` (`gainDEspece`), quand elle est de la rangée tirée. */
  const gainDuChoix = (g: GesteDuBrouillon): { gain?: Gain } => {
    const gain = gainDEspece(apresLeGeste(d, g, cat));
    return PARTS_DU_GAIN.some((part) => gain[part]) ? { gain } : {};
  };
  return [
    ...(!de ? [] : [d.speciesRoll
      ? jet('tirage', { tirage: 'espece', de, jet: d.speciesRoll.roll, especes: d.speciesRoll.ids.map((id) => ({ id, nom: dataLabel(offertes.find((s) => s.id === id)!.label) })) })
      : gesteDe('tirage', geste('tirerLEspece'), { genre: 'tirage', de, gain: procedureDe(d).especeAcceptee })]),
    choix('famille', { genre: 'page', quoi: 'famille' }, dansLOrdreDuJet(familles.map((f) => {
      const id = sp && f === famille ? sp.id : f.especes[0].id;
      const g = geste('espece', id);
      return { ...nomme(dataLabel(f.famille), g, f === famille, null, renvoyable('especes', id, dataLabel(f.famille), cat).renvoi), ...gainDuChoix(g), ...plage(f) };
    }))),
    ...(contexte.choixComplets || lignees.length > 1 ? [choix('lignee', { genre: 'page', quoi: 'lignee' }, lignees.map((s) => {
      const g = geste('espece', s.id);
      return { ...nomme(dataLabel(s.variant ?? s.label), g, s.id === sp?.id, null, renvoyable('especes', s.id, dataLabel(s.variant ?? s.label), cat).renvoi), ...gainDuChoix(g) };
    }))] : []),
    ...(sp ? [valeur('espece', { genre: 'espece', id: sp.id, nom: dataLabel(sp.label), espece: especeEnVue(d, sp, cat), renvoi: renvoyable('especes', sp.id, sp.label, cat).renvoi }, sp.desc ?? null)] : []),
    ...gains(gainDEspece(d)),
  ];
}

/** La carrière du brouillon `d` en vue (`CarriereEnVue`) : celles de son Niveau 1 (`draftLevel`). */
function carriereEnVue(d: CreatorDraft, cat: Catalogue): CarriereEnVue {
  const niveau = draftLevel(d, 1, cat);
  return {
    classe: classeDeLaCarriere(d, cat),
    niveau: nomDuNiveau(d, cat),
    statut: draftStatus(d, 1, cat),
    dotations: (niveau?.trappings ?? []).map((r) => renvoyableDeLaDotation(r, cat)),
    augmentations: careerCharKeys(d, cat),
    competences: (niveau?.skills ?? []).map((a) => avancementRenvoyable('skills', a, cat)),
    talents: (niveau?.talents ?? []).map((a) => avancementRenvoyable('talents', a, cat)),
  };
}

/** 2) La carrière (LDB 05 l.204-212) : le tirage et ses relances, le second lancer offert à chaque jet dont la carrière
 *  a une variante (AA 10 l.5-7 ; VDM 14 l.17-19), les carrières tirées, la classe ou toutes puis la carrière, celles de sa
 *  faction d'abord (`CareerData.factions`), chacune à la plage de sa rangée au dé de la table (LDB 05 l.214-299), les
 *  restrictions de race et les Côtiers (MDG 39 l.9), la carrière choisie en vue (`carriereEnVue`). */
function pageDeLaCarriere(d: CreatorDraft, contexte: ContexteDeCreation, cat: Catalogue): RubriqueDeCreation[] {
  const offertes = carrieresOffertes(d, cat);
  const carriere = offertes.find((c) => c.id === d.careerId);
  const classe = d.classeOuverte === undefined ? carriere?.class.id ?? null : d.classeOuverte;
  const aChoisir = contexte.choixComplets || classe === null ? offertes : offertes.filter((c) => c.class.id === classe);
  const sp = draftSpecies(d, cat);
  const enOrdre = contexte.choixComplets || classe !== null ? dansLOrdreDuJet : dansLOrdreDesNoms;
  const tirees = sp ? [...new Set(d.careerRolls.flatMap((r) => offreDuJet(sp, r, cat)))] : [];
  const quotaDeDotations = gainDeCarriere(d, cat).dotations ?? 0;
  const table = sp && !d.admis?.carrieres ? tableDeCarrieres(sp.refCareer?.id, d.coastalSwap, cat) : null;
  const de: DiceSpec | null = table?.die ?? null;
  /** La rangée de la table dont le jet offre chaque carrière (`offreDuJet`), la sienne d'abord. */
  const rangees = new Map<string, { min: number; max: number }>();
  if (sp && table) {
    for (const r of table.entries) for (const id of offreDuJet(sp, { id: r.id }, cat)) if (!rangees.has(id) || id === r.id) rangees.set(id, r);
  }
  const plage = (id: string): { plage?: PlageAuDe } => {
    const r = rangees.get(id);
    return r && table ? { plage: { de: table.die, min: r.min, max: r.max } } : {};
  };
  const enChoix = (carrieres: typeof offertes) => enOrdre(carrieres.map((c) => ({ ...nomme(libelleDeCarriere(d, c.id, cat), geste('carriere', c.id), c.id === d.careerId, null, renvoyable('careers', c.id, libelleDeCarriere(d, c.id, cat), cat).renvoi), ...plage(c.id) })));
  return [
    ...(!de ? [] : d.careerRolls.length
      ? [
          jet('tirage', { tirage: 'carriere', de, jets: d.careerRolls.map((r) => ({ jet: r.roll, second: r.second?.roll ?? null })) }),
          gesteDe('relance', geste('tirerLaCarriere'), { genre: 'relance', de, gain: d.careerRolls.length === 1 ? gainDuProchainJet(d) : null }),
          ...d.careerRolls.flatMap((r, i) => (varianteDuJet(d, i, cat)
            ? [gesteDe(`variante/${i}`, geste('tirerLaVariante', i), { genre: 'variante', carriere: { id: r.id, nom: libelleDeCarriere(d, r.id, cat) } })]
            : [])),
          choix('tirees', { genre: 'page', quoi: 'tirees' }, tirees.map((id) => ({ ...nomme(libelleDeCarriere(d, id, cat), geste('carriere', id), id === d.careerId, null, renvoyable('careers', id, libelleDeCarriere(d, id, cat), cat).renvoi), ...plage(id) }))),
        ]
      : [gesteDe('tirage', geste('tirerLaCarriere'), { genre: 'tirage', de, gain: procedureDe(d).carriere.premier })]),
    choix('classe', { genre: 'page', quoi: 'classe' }, [
      nomme(t('crea.vue.toutesLesClasses'), geste('classe', null), classe === null),
      ...collectionDuCatalogue('classes', cat).filter((cl) => offertes.some((c) => c.class.id === cl.id)).map((cl) => nomme(libelleOuAbsence(cl, 'classe', cl.id), geste('classe', cl.id), cl.id === classe)),
    ]),
    choix('carriere', { genre: 'page', quoi: 'carriere' }, [...enChoix(aChoisir.filter((c) => c.factions)), ...enChoix(aChoisir.filter((c) => !c.factions))]),
    gesteDe('restrictions', geste('restrictions', !d.ignoreRestrictions), null, null, d.ignoreRestrictions),
    ...(coastalSwapAvailable(d, cat) ? [gesteDe('cotiers', geste('cotiers', !d.coastalSwap), null, d.careerRolls.length ? { motif: 'cotiersAvantLeJet' } : null, d.coastalSwap)] : []),
    ...(carriere ? [valeur('carriereChoisie', { genre: 'carriere', id: carriere.id, nom: libelleDeCarriere(d, carriere.id, cat), carriere: carriereEnVue(d, cat), renvoi: renvoyable('careers', carriere.id, carriere.label, cat).renvoi }, carriere.desc ?? null)] : []),
    ...(quotaDeDotations || d.dotationsDuNiveauSuivant.length
      ? [choix('dotationsDuNiveauSuivant', { genre: 'dotationsDuNiveauSuivant', quota: quotaDeDotations }, dotationsDuNiveauSuivantOffertes(d, cat).map((ref, i) => {
          const retenue = d.dotationsDuNiveauSuivant.includes(i);
          return nomme(trappingRefLabel(ref, cat), geste('dotationDuNiveauSuivant', i), retenue, !retenue && d.dotationsDuNiveauSuivant.length >= quotaDeDotations ? { motif: 'rienAREpartir' } : null, renvoyable('trappings', 'id' in ref ? ref.id : undefined, trappingRefLabel(ref, cat), cat).renvoi);
        }))]
      : []),
    ...gains(gainDeCarriere(d, cat)),
  ];
}

/** Le compteur `c` en choix de ses valeurs, de son plancher à son plafond (`bornesDuCompteur`) : une valeur au-delà de
 *  ce qui reste à répartir se refuse. */
function compteur(d: CreatorDraft, c: Compteur, id: string, sujet: SujetDuChoix, valeur: number | null, cat: Catalogue, desc?: string): RubriqueDeCreation {
  const { min, max } = bornesDuCompteur(d, c, cat);
  const courante = valeurDuCompteur(d, c);
  const { total, quota } = repartitionDuCompteur(d, c, cat);
  const plafond = plafondDuCompteur(d, c, cat);
  const pas = pasDuCompteur(d, c);
  return choix(id, sujet, Array.from({ length: Math.floor((plafond - min) / pas) + 1 }, (_, i) => min + i * pas).map((v) =>
    nombre(v, geste('compteur', c, v), v === courante, v > max && v > courante ? { motif: 'rienAREpartir' } : null)), { reste: quota - total, quota, valeur }, desc);
}

/** L'entrée que donne la rangée `r` d'une option : le Trait ou le Talent de sa première op qui en octroie un. */
function entreeDeLaRangee(r: RangeeDOption, cat: Catalogue): { renvoi: CibleDuCompendium | null; desc: string | null } {
  for (const op of r.ops ?? []) {
    const cible = op.op === 'grantTrait' ? { type: 'traits' as const, id: op.trait.id } : op.op === 'grantTalent' ? { type: 'talents' as const, id: op.talent.id } : null;
    const entree = cible && entreeDe(cible.type, cible.id, cat);
    if (entree) return { renvoi: renvoyable(cible.type, cible.id, entree.label, cat).renvoi, desc: entree.desc ?? null };
  }
  return { renvoi: null, desc: null };
}

/** 2bis) Les options de création (`optionsDuBrouillon`) : le jet d'accès de celle qui se tire, sa rangée ou aucune, ce qu'elle
 *  dit, l'utilisation des Talents qu'elle octroie ; puis chaque rangée vécue qui donne des Augmentations, sa Carrière tirée ou
 *  choisie et les Compétences de son premier Niveau. DPG 19 l.95-105 ; HEPG 19 l.13-27 ; HEPG 20 l.5-26 */
function pageDesOptions(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat)!;
  const { pas } = procedureDe(d).competencesDeCarriere;
  const offertes = rangeesVecuesDuBrouillon(d, cat).length ? carrieresDeLEspece(d, cat) : [];
  return [
    ...optionsDuBrouillon(d, cat).flatMap(({ option, seuil }) => {
      const etat = d.options?.[option.id];
      const nom = dataLabel(option.label);
      const rangeeTenue = prisesDuBrouillon(d, cat).find((p) => p.option.id === option.id);
      const mutation = rangeeTenue?.mutation ? mutationById(rangeeTenue.mutation, cat) : null;
      return [
        ...(seuil !== null && etat?.jet === undefined ? [gesteDe(`acces/${option.id}`, geste('tirerLOption', option.id), { genre: 'acces', option: nom, de: { n: 1, sides: 100 }, seuil })] : []),
        ...(accesOuvert(seuil, etat) ? [choix(`option/${option.id}`, { genre: 'option', nom }, [
          nomme(t('crea.vue.aucuneOption'), geste('option', option.id, null), !rangeeTenue),
          ...option.rangees.map((r) => nomme(dataLabel(r.label), geste('option', option.id, r.id), rangeeTenue?.rangee === r, null, entreeDeLaRangee(r, cat).renvoi)),
        ])] : []),
        valeur(`optionEnVue/${option.id}`, {
          genre: 'option', id: option.id, nom, jet: seuil !== null && etat?.jet !== undefined ? { n: etat.jet, seuil } : null,
          rangees: option.rangees.map((r) => ({ nom: dataLabel(r.label), age: r.age ? { min: r.age.min, max: r.age.max } : null, choisie: rangeeTenue?.rangee === r, desc: entreeDeLaRangee(r, cat).desc })),
          mutation: mutation && dataLabel(mutation.label), renvoi: renvoyable('optionsDeCreation', option.id, option.label, cat).renvoi,
        }, option.desc ?? null),
      ];
    }),
    ...utilisationsOctroyees(d, cat).flatMap(({ adresse, ref }) => (deFamille(adresse, 'option') ? [choixDUtilisation(adresse, ref.id, poolDuJoker('talent', ref, cat), d.specChoices[adresse], 'utilisationOctroyee', cat)] : [])),
    ...rangeesVecuesDuBrouillon(d, cat).flatMap((v) => {
      const cle = `${v.option.id}/${v.rangee.id}`;
      const args = [v.option.id, v.rangee.id] as const;
      const rangee = dataLabel(v.rangee.label);
      const enVue = competencesEnVue(d, rangee, [], cat);
      return [
        ...(v.carriere.jet ? [] : [gesteDe(`tirageVecu/${cle}`, geste('tirerLaCarriereVecue', ...args), { genre: 'carriereVecue', rangee, de: tableDeCarrieres(sp.refCareer?.id, d.coastalSwap, cat).die, n: v.option.augmentations!.tiree / pas })]),
        choix(`carriereVecue/${cle}`, { genre: 'carriereVecue', rangee, n: v.quota / pas }, offertes.map((c) =>
          nomme(libelleDeCarriere(d, c.id, cat), geste('carriereVecue', ...args, c.id), c.id === v.carriere.careerId, null, renvoyable('careers', c.id, libelleDeCarriere(d, c.id, cat), cat).renvoi))),
        ...competencesVecues(v, cat).flatMap((c) => {
          const designee = c.designee ?? c.ref;
          const nom = c.designee ? refLabel('skills', c.designee, undefined, cat) : advancementLabel('skills', c.ref, cat);
          const compteurVecu: Compteur = { genre: 'vecue', option: v.option.id, rangee: v.rangee.id, cle: c.cle };
          return [
            compteur(d, compteurVecu, `vecue/${cle}/${c.adresse}`, { genre: 'competence', id: designee.id, ...specDe(designee.spec), nom, get competence() { return enVue(c.designee ?? (c.ref.choix == null ? c.ref : null), designee, nom); } }, null, cat, descDeLaCompetence(designee.id, cat) ?? undefined),
            ...(c.ref.choix != null && valeurDuCompteur(d, compteurVecu)
              ? [choix(`specialiteVecue/${cle}/${c.adresse}`, { genre: 'specialite', competence: { id: c.ref.id, nom: refLabel('skills', { id: c.ref.id }, undefined, cat) } },
                  poolDuJoker('skill', c.ref, cat).filter(c.libre).map((s) => nomme(specLabel('skills', c.ref.id, s, cat), geste('specialiteVecue', ...args, c.adresse, s), v.carriere.specChoices[c.adresse] === s)))]
              : []),
          ];
        }),
      ];
    }),
  ];
}

const METHODES: readonly CharMode[] = ['tire', 'reassigne', 'repartition'];

/** 3) Les Caractéristiques (LDB 06 l.3-148) : la méthode, les dix 2d10 tirés puis relancés et le gain de la relance,
 *  le Mouvement de l'espèce, chaque Caractéristique (tirée, réassignée à un jet, ou achetée), les Blessures qu'elles
 *  font (LDB 06 l.49), l'importance d'un PNJ (LDB 17 l.9), les 5 Augmentations de carrière et le niveau qui les donne, Destin et Résilience et la part de
 *  l'espèce ; chacune sa description au Codex. */
function pageDesCaracteristiques(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const desc = (id: string) => entreeDe('characteristics', id, cat)?.desc ?? undefined;
  const valeurs = draftChars(d, cat);
  const paires = charRollPairs(d);
  const sp = draftSpecies(d, cat);
  const { cles } = pointsARepartir(d, cat);
  /** Le nom de la race de l'espèce `s`, celui que le profil porte (`documentDeRace`). */
  const famille = (s: SpeciesData) => dataLabel(documentDeRace(s.refChar.id, cat).groupe);
  const avecAugmentations = (cle: CharKey) => valeurs[cle] + (d.charAdvancesAlloc[cle] ?? 0);
  /** La composition de la Caractéristique `cle` : son dé lu ou ses Points, sa part d'espèce, ses Augmentations ; `null`
   *  sans espèce, hors de l'espèce, ou avant les dés. */
  const composition = (cle: CharKey): CompositionDeLaCaracteristique | null => {
    const base = sp ? baseDEspece(sp, cle) : null;
    if (!sp || base === null) return null;
    const reste = { espece: famille(sp), augmentations: d.charAdvancesAlloc[cle] ?? 0, valeur: avecAugmentations(cle) };
    if (d.charMode === 'repartition') return { porte: { points: d.pointBuy[cle], bornes: procedureDe(d).caracteristiques.points }, fixe: base, ...reste };
    const paire = paires[d.charMode === 'reassigne' ? d.assignment[cle] : CHAR_KEYS.indexOf(cle)];
    if (!paire) return null;
    const { jet: de, fixe } = jetLu(d, base, paire);
    return { porte: { de }, fixe, ...reste };
  };
  const carac = (cle: CharKey): RubriqueDeCreation => {
    const existe = cles.includes(cle);
    const base = sp ? baseDEspece(sp, cle) : null;
    const lu = (paire: [number, number]) => (base === null ? paire[0] + paire[1] : jetLu(d, base, paire).jet);
    const tenuPar = (i: number) => CHAR_KEYS.find((k) => d.assignment[k] === i)!;
    if (d.charMode === 'reassigne' && paires.length) {
      return choix(`carac/${cle}`, existe ? { genre: 'carac', cle, composition: composition(cle) } : { genre: 'jetEcarte' },
        paires.map((p, i): OptionDeCreation => ({ genre: 'jet', n: lu(p), tenuPar: tenuPar(i), geste: geste('assigner', cle, i), choisie: d.assignment[cle] === i, refus: null })), undefined, desc(cle));
    }
    if (!existe) return valeur(`carac/${cle}`, { genre: 'carac', cle, valeur: valeurs[cle] }, desc(cle));
    if (d.charMode === 'repartition') return compteur(d, { genre: 'points', k: cle }, `carac/${cle}`, { genre: 'carac', cle, composition: composition(cle) }, avecAugmentations(cle), cat, desc(cle));
    return valeur(`carac/${cle}`, { genre: 'carac', cle, valeur: paires.length ? valeurs[cle] : null, composition: composition(cle) }, desc(cle));
  };
  const reserves = sp?.fate;
  const niveau = nomDuNiveau(d, cat);
  const relancer = geste('relancerLesCaracteristiques');
  /** Le gain que la relance laisse, dit seulement quand la méthode vaut des PX. */
  const gainDeLaRelance = (): DonneesDuGeste | null =>
    (procedureDe(d).caracteristiques.methodes[d.charMode === 'reassigne' ? 'reassigne' : 'tire'].px ? { genre: 'gain', gain: gainDesCaracteristiques(apresLeGeste(d, relancer, cat), cat) } : null);
  /** Le sujet du compteur de la réserve `champ` : elle, et la part de l'espèce en Destin et Résilience. */
  const reserve = (champ: 'fate' | 'resilience'): SujetDuChoix => ({ genre: 'reserves', champ, espece: sp && reserves ? { nom: famille(sp), destin: reserves.fate, resilience: reserves.resilience } : null });
  return [
    choix('methode', { genre: 'page', quoi: 'methode' }, METHODES.map((m): OptionDeCreation => ({ genre: 'methode', methode: m, gain: gainDeLaMethode(d, m, cat), geste: geste('methode', m), choisie: d.charMode === m, refus: null }))),
    ...(d.charMode === 'repartition' ? []
      : [paires.length ? gesteDe('tirage', relancer, gainDeLaRelance()) : gesteDe('tirage', geste('tirerLesCaracteristiques'))]),
    ...(sp ? [valeur('carac/mouvement', { genre: 'mouvement', n: sp.movement, espece: famille(sp) }, desc('mouvement'))] : []),
    ...CHAR_KEYS.map(carac),
    ...(sp ? [valeur('carac/blessure', { genre: 'blessures', n: d.charMode === 'repartition' || paires.length ? effectiveMaxWounds(apercuDuHeros(d, cat), cat) : null }, desc('blessure'))] : []),
    ...(d.pnj ? [gesteDe('important', geste('important', !d.pnj.important), null, null, !!d.pnj.important)] : []),
    ...careerCharKeys(d, cat).map((cle) => compteur(d, { genre: 'augmentation', k: cle }, `augmentation/${cle}`,
      { genre: 'augmentation', cle, niveau }, avecAugmentations(cle), cat)),
    ...(repartition(d, 'destin', cat).quota
      ? [compteur(d, { genre: 'destin', k: 'fate' }, 'destin', reserve('fate'), (reserves?.fate ?? 0) + d.fateSplit.fate, cat, desc('destin')),
          compteur(d, { genre: 'destin', k: 'resilience' }, 'resilience', reserve('resilience'), (reserves?.resilience ?? 0) + d.fateSplit.resilience, cat, desc('resilience'))]
      : []),
    ...gains(gainDesCaracteristiques(d, cat)),
  ];
}

/** La variante choisie du brouillon `d`, parmi celles que son espèce offre (`variantesOffertes`) : sa pose et sa clé ;
 *  `undefined` sans Facultatif choisi. */
function varianteChoisie(d: CreatorDraft, cat: Catalogue): ReturnType<typeof variantesOffertes>[number] | undefined {
  const v = d.variante;
  return v ? variantesOffertes(d, cat).find((o) => cleDuTrait(o) === v.facultatif) : undefined;
}

/** 1bis) La variante d'espèce : le tirage, aucune, puis chaque Facultatif offert (`variantesOffertes`), le Trait choisi
 *  en vue et sa description. LDB 76 l.45 ; #6003 */
function pageDeLaVariante(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat);
  const choisie = varianteChoisie(d, cat);
  return [
    gesteDe('tirage', geste('tirerUneVariante')),
    choix('variante', { genre: 'page', quoi: 'variante' }, [
      nomme(t('crea.vue.aucuneVariante'), geste('variante', null), d.variante === null),
      ...variantesOffertes(d, cat).map((pose) => {
        const cle = garanti(cleDuTrait(pose), pose.id, 'clé de la variante');
        return nomme(dataLabel(traitLisible(pose, undefined, cat)), geste('variante', cle), d.variante?.facultatif === cle, null, renvoyable('traits', pose.id, pose.id, cat).renvoi);
      }),
    ]),
    ...(choisie && sp
      ? [valeur('varianteChoisie', { genre: 'variante', id: choisie.id, nom: dataLabel(traitLisible(choisie, undefined, cat)), espece: dataLabel(sp.label), renvoi: renvoyable('traits', choisie.id, choisie.id, cat).renvoi }, entreeDe('traits', choisie.id, cat)?.desc ?? null)]
      : []),
  ];
}

/** L'ascendant et les demeures célestes de `d` : leur tirage, puis la rangée imprimée de chacun. ADE II 20 l.84-108 */
function astrologieDe(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  if (!astrologieTiree(d)) return [gesteDe('astrologie', geste('tirerLAstrologie'))];
  const signe = (id: string): PlayerText => dataLabel(garanti(entreeDe('stars', id, cat), id, 'signe astral').label);
  return [
    valeur('ascendant', { genre: 'astre', astre: t('crea.vue.ascendant'), signe: signe(d.ascendant!) }),
    ...collectionDuCatalogue('celestialHouses', cat).flatMap((h) => {
      const tombe = d.dwellings?.find((x) => x.house === h.id);
      return tombe ? [valeur(`demeure/${h.id}`, { genre: 'astre', astre: dataLabel(h.label), signe: signe(tombe.sign) })] : [];
    }),
  ];
}

/** Les tables du d10 des signes astraux qui en portent une, au jet `jet` qui a tiré la variante `tiree`
 *  (`TableDesVariantes`). ADE II 18 l.36 */
function tablesDesVariantes(jet: number, tiree: string | undefined, cat: Catalogue): TableDesVariantes[] {
  const de = deDuSousTirageDesSignes(cat);
  return collectionDuCatalogue('stars', cat).filter((s) => !s.sub).flatMap((rangee) => {
    const variantes = variantesDuSigneAuJet(rangee.min, cat);
    if (!variantes.length) return [];
    const nom = dataLabel(rangee.label);
    const refus: RaisonDuRefus | null = rangeeDuSigneAuJet(jet, cat) === rangee.id ? null : { motif: 'varianteDUnAutreSigne', signe: nom };
    return [{ signe: { id: rangee.id, nom }, de, variantes: variantes.map((v) => ({ ...v, nom: dataLabel(garanti(entreeDe('stars', v.id, cat), v.id, 'variante de signe').label), tiree: v.id === tiree, refus })) }];
  });
}

/** Le signe astral `signe` en vue : son nom ; sa constellation, son nom classique, ses dates et son apparence au ciel,
 *  ceux de sa rangée (`rangeeDuSigne`) ; les attributs de départ que ses `charMod` ajustent. ADE II 18 l.9-36 */
function signeEnVue(signe: EntreeDuDataset<'stars'>, cat: Catalogue): Extract<DonneeDeValeur, { genre: 'signe' }> {
  const rangee = rangeeDuSigne(signe, cat);
  const lu = (v: string | undefined) => (v ? dataLabel(v) : null);
  return {
    genre: 'signe', id: signe.id, nom: dataLabel(signe.label), renvoi: renvoyable('stars', signe.id, signe.label, cat).renvoi, constellation: lu(rangee.signe), classique: lu(rangee.classique), dates: lu(rangee.dates), apparence: lu(rangee.appearance),
    attributs: (signe.ops ?? []).flatMap((op) => (op.op === 'charMod' ? [{ cle: op.characteristic, mod: montantDeNaissance(op) }] : [])),
  };
}

/** 3bis) Le signe astral (ADE II 17-20) : le tirage, puis le signe à sa plage au dé du tableau (ADE II 18 l.15-36) ;
 *  l'ascendant et les demeures célestes. */
function pageDuSigne(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const signe = entreeDe('stars', d.star, cat);
  const de = starDie(cat);
  const tire = entreeDe('stars', d.starRoll, cat);
  const gain = procedureDe(d).signeAstral ?? {};
  return [
    d.starRollValue === undefined
      ? gesteDe('tirage', geste('tirerLeSigne'), { genre: 'tirage', de, gain })
      : jet('tirage', { tirage: 'signe', de, jet: d.starRollValue, signe: tire ? { id: tire.id, nom: dataLabel(tire.label) } : null, gain, tables: tablesDesVariantes(d.starRollValue, d.starRoll, cat) }),
    choix('signe', { genre: 'page', quoi: 'signe' }, signesAuChoix(cat).map((s) => {
      const g = geste('signe', s.id);
      return { ...nomme(dataLabel(s.label), g, s.id === d.star, null, renvoyable('stars', s.id, s.label, cat).renvoi), gain: { px: starXp(apresLeGeste(d, g, cat)) }, plage: { de, min: s.min, max: s.max } };
    })),
    ...(signe ? [valeur('signeChoisi', signeEnVue(signe, cat), rangeeDuSigne(signe, cat).desc ?? null)] : []),
    ...utilisationsOctroyees(d, cat).flatMap(({ adresse, ref }) => (deFamille(adresse, 'signe') ? [choixDUtilisation(adresse, ref.id, poolDuJoker('talent', ref, cat), d.specChoices[adresse], 'utilisationOctroyee', cat)] : [])),
    ...astrologieDe(d, cat),
    ...gains({ px: starXp(d) }),
  ];
}

const PALIERS = [0, 3, 5] as const;

const descDeLaCompetence = (id: string, cat: Catalogue): string | undefined => entreeDe('skills', id, cat)?.desc;

/** Le nom nu de la Compétence `ref` et sa spécialisation, `null` sans elle. */
export const nomDeLaCompetence = (ref: RefDesignee, cat: Catalogue = catalogueDuProcessus()): { nom: PlayerText; precision: PlayerText | null } =>
  ({ nom: refLabel('skills', { id: ref.id }, undefined, cat), precision: ref.spec ? specLabel('skills', ref.id, ref.spec, cat) : null });

/** Les Compétences en vue d'une page du brouillon `d` (`CompetenceEnVue`), sur un seul aperçu du héros, bâti à la première lecture : chacune par
 *  la référence `tenue` qui la désigne entière (`null` : un joker encore sans spécialisation), celle qui la teste
 *  (`designee`) et son nom `nom` ; la note, les paliers et le palier hors du plafond de la page. Le sujet d'une Compétence
 *  la lit par un accesseur : la page qu'on ne fait que jouer ne bâtit pas l'aperçu. */
function competencesEnVue(d: CreatorDraft, note: PlayerText | null, paliers: CompetenceEnVue['paliers'], cat: Catalogue, horsDuPlafond: number | null = null) {
  let apercu: Combatant | undefined;
  return (tenue: RefDesignee | null, designee: RefDesignee, nom: PlayerText): CompetenceEnVue => {
    const heros = (apercu ??= apercuDuHeros(d, cat));
    const carac = effectiveSkillCharKey(heros, { skill: designee }, undefined, cat);
    return {
      ...(tenue?.spec ? nomDeLaCompetence(tenue, cat) : { nom, precision: null }),
      carac,
      base: effectiveChar(heros, carac, cat),
      test: skillBaseValue(heros, { skill: designee }, cat),
      espece: speciesSkillTier(d, designee, cat),
      specialisations: (entreeDe('skills', designee.id, cat)?.specs ?? []).map((s) => ({ nom: specLabel('skills', designee.id, s.id, cat), retenue: s.id === tenue?.spec })),
      note,
      paliers,
      horsDuPlafond,
    };
  };
}

/** 4a) Les Compétences de race (LDB 06 l.168 ; CRB 008 l.55-59) : les langues courantes, puis chaque Compétence de la liste,
 *  dans l'ordre de lecture de son nom (`parLibelle`), à un palier que la procédure ouvre, la spécialisation d'un joker. */
function pageDesCompetencesDeRace(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat);
  const quotas = quotasDEspece(d, cat);
  const paliers = PALIERS.filter((p) => p === 0 || (p === 5 ? quotas.plus5 : quotas.plus3) > 0);
  const langues = languesDEspece(d, cat);
  const enVue = competencesEnVue(d, sp ? dataLabel(sp.label) : null, [...paliers].reverse().flatMap((n) => (n ? [{ n, pris: (n === 5 ? d.speciesPlus5 : d.speciesPlus3).length, quota: n === 5 ? quotas.plus5 : quotas.plus3 }] : [])), cat);
  return [
    ...langues.map(({ ref: r, points }, i) => valeur(`langue/${i}`, { genre: 'langue', id: r.id, ...specDe(r.spec), nom: refLabel('skills', r, undefined, cat), points })),
    gesteDe('defaut', geste('competencesDEspece')),
    ...speciesSkillRefs(d, cat).map((ref, i) => {
      const retenue = speciesSkillPick(d, ref, cat);
      return { ref, i, retenue, nom: retenue?.spec ? refLabel('skills', retenue, undefined, cat) : advancementLabel('skills', ref, cat) };
    }).sort((a, b) => parLibelle(a.nom, b.nom)).flatMap(({ ref, i, retenue, nom }) => {
      const palier = speciesSkillTier(d, ref, cat);
      const designee = retenue?.spec ? retenue : ref;
      const autres = [...d.speciesPlus5, ...d.speciesPlus3].filter((r) => r !== retenue);
      return [
        choix(`palier/${i}`, { genre: 'competence', id: designee.id, ...specDe(designee.spec), nom, get competence() { return enVue(retenue?.spec ? retenue : ref.choix == null ? ref : null, designee, nom); } },
          paliers.map((p): OptionDeCreation => ({ genre: 'palier', n: p, geste: geste('palier', ref, p), choisie: p === palier, refus: p !== palier && withSpeciesSkillTier(d, ref, p, cat) === d ? { motif: 'rienAREpartir' } : null })), undefined, descDeLaCompetence(designee.id, cat)),
        ...(ref.choix != null && retenue
          ? [choix(`specialite/${i}`, { genre: 'specialite', competence: { id: ref.id, nom: refLabel('skills', { id: ref.id }, undefined, cat) } },
              poolDuJoker('skill', ref, cat).filter(libreDEspece(sp!, ref, autres, cat)).map((s) => nomme(specLabel('skills', ref.id, s, cat), geste('specialiteDEspece', ref, s), retenue.spec === s)))]
          : []),
      ];
    }),
  ];
}

/** 4b) Les Compétences de carrière (LDB 06 l.219) : 40 Augmentations, 10 au plus par Compétence, la spécialisation
 *  d'un joker augmenté. */
function pageDesCompetencesDeCarriere(d: CreatorDraft, contexte: ContexteDeCreation, cat: Catalogue): RubriqueDeCreation[] {
  const { plafondAvecLEspece } = procedureDe(d).competencesDeCarriere;
  const enVue = competencesEnVue(d, nomDuNiveau(d, cat), [], cat, plafondAvecLEspece ? null : Math.max(...PALIERS));
  return [
    gesteDe('defaut', geste('competencesDeCarriere')),
    ...careerSkillEntries(d, cat).flatMap((c) => {
      const designee = c.designee ?? c.ref;
      const nom = c.designee ? refLabel('skills', c.designee, undefined, cat) : advancementLabel('skills', c.ref, cat);
      return [
        compteur(d, { genre: 'competence', cle: c.cle }, `competence/${c.adresse}`, { genre: 'competence', id: designee.id, ...specDe(designee.spec), nom, get competence() { return enVue(c.designee ?? (c.ref.choix == null ? c.ref : null), designee, nom); } }, null, cat, descDeLaCompetence(designee.id, cat) ?? undefined),
        ...(c.ref.choix != null && (contexte.choixComplets || (d.skillAdvances[c.cle] ?? 0) > 0)
          ? [choix(`specialite/${c.adresse}`, { genre: 'specialite', competence: { id: c.ref.id, nom: refLabel('skills', { id: c.ref.id }, undefined, cat) } },
              poolDuJoker('skill', c.ref, cat).filter(c.libre).map((s) => nomme(specLabel('skills', c.ref.id, s, cat), geste('specialiteDeCarriere', c.adresse, s), d.specChoices[c.adresse] === s)))]
          : []),
      ];
    }),
  ];
}

const descDuTalent = (id: string, cat: Catalogue): string | null => entreeDe('talents', id, cat)?.desc ?? null;
const memeRef = (a: RefDesignee | undefined, b: RefDesignee): boolean => !!a && refKey(a.id, a.spec) === refKey(b.id, b.spec);

/** Le Talent `ref` en vue (`TalentEnVue`), à la note `note` de sa page. */
function talentEnVue(ref: RefDesignee, note: PlayerText | null, cat: Catalogue): TalentEnVue {
  const e = entreeDe('talents', ref.id, cat);
  return {
    nom: refLabel('talents', { id: ref.id }, undefined, cat),
    precision: ref.spec ? specLabel('talents', ref.id, ref.spec, cat) : null,
    maxi: talentMaxLabel(e?.max ?? null),
    tests: (e && ligneTestsEnVigueur(e, cat)?.raw) ?? null,
    texte: e?.desc ?? null,
    note,
    renvoi: renvoyable('talents', ref.id, ref.id, cat).renvoi,
  };
}

/** 4c) Les Talents (LDB 06 l.168, l.219 ; LDB 10 l.711) : ceux de race (acquis, « A ou B », tirés, leur
 *  relance, leur utilisation et la Compétence qui se prend à la place de chacun, VDM 20 l.18), le Talent de carrière, puis chaque liste de sorts ou de Prières où un Talent laisse
 *  choisir (`choixDeSortsDuBrouillon`), à son quota : `sorts` celle du Talent de carrière, `sorts/<cle>` celle d'un autre. */
function pageDesTalents(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const aTirer = tiragesDeTalentAFaire(d, cat);
  const tires = speciesTalentRandomDrawn(d, cat);
  const echanges = echangesOfferts(d, cat);
  const relanceOfferte = procedureDe(d).talentEnDoublon === 'relanceOfferte';
  const probe = probeHero(d, false, undefined, cat);
  const sp = draftSpecies(d, cat);
  const espece = sp ? dataLabel(sp.label) : null;
  const duNiveau = nomDuNiveau(d, cat);
  return [
    ...speciesTalentFixedEntries(d, cat).map((r, i) => valeur(`acquis/${i}`, { genre: 'talent', id: r.id, ...specDe(r.spec), nom: refLabel('talents', r, undefined, cat), etat: null, talent: talentEnVue(r, espece, cat), jet: null }, descDuTalent(r.id, cat))),
    ...speciesTalentChoiceEntries(d, cat).map((e) => {
      const retenue = d.speciesTalentChoices[e.adresse];
      return choix(`option/${e.adresse}`, { genre: 'talent', nom: advancementLabel('talents', e.ref, cat) },
        e.options.map((o) => nomme(advancementLabel('talents', o, cat), geste('talentDEspece', e.adresse, o), !!retenue && cleDOption(retenue) === cleDOption(o), null, avancementRenvoyable('talents', o, cat).renvoi)));
    }),
    ...utilisationsOctroyees(d, cat).flatMap(({ adresse, ref }) => (deFamille(adresse, 'espece') ? [choixDUtilisation(adresse, ref.id, poolDuJoker('talent', ref, cat), d.specChoices[adresse], 'utilisationOctroyee', cat)] : [])),
    ...(aTirer.length
      ? [gesteDe('tirage', geste('tirerLesTalents'), { genre: 'talents', n: aTirer.length, des: [...new Set(aTirer.map((a) => a.table.id))].map((id): DiceSpec => tableDeTalents({ id }, cat).die) })]
      : []),
    ...tires.flatMap((x) => {
      const talent = { id: x.ref.id, nom: refLabel('talents', { id: x.ref.id }, undefined, cat) };
      const tenu = x.abandonne ? echanges.find(({ id }) => d.talentsAbandonnes?.[id]?.adresse === x.adresse) : undefined;
      return [
        valeur(`tire/${x.adresse}`, { genre: 'talent', id: x.ref.id, ...specDe(x.ref.spec), nom: refLabel('talents', x.ref, undefined, cat), etat: x.abandonne ? 'abandonne' : !x.doublon ? null : x.auMaxi ? 'auMaxi' : 'dejaPossede', talent: talentEnVue(x.ref, espece, cat), jet: { de: x.de, n: x.jet } }, descDuTalent(x.ref.id, cat)),
        ...(x.doublon && relanceOfferte ? [gesteDe(`relance/${x.adresse}`, geste('relancerLeTalent', x.adresse), { genre: 'relanceDeTalent', talent })] : []),
        ...(x.utilisations.length && !x.abandonne ? [choixDUtilisation(x.adresse, x.ref.id, x.utilisations, x.ref.spec, 'utilisation', cat)] : []),
        ...(echanges.length ? [choix(`echange/${x.adresse}`, { genre: 'echange' }, [
          nomme(t('crea.vue.garderLeTalent'), geste('echangerUnTalent', tenu?.id ?? null, null), !tenu),
          ...echanges.map((e) => nomme(t('crea.vue.echangeContre', { nom: refLabel('skills', { id: e.id }, undefined, cat), n: e.points }), geste('echangerUnTalent', e.id, x.adresse), e === tenu, refusDeLEchange(d, e.id, x.adresse, cat), renvoyable('skills', e.id, e.id, cat).renvoi)),
        ])] : []),
      ];
    }),
    choix('talentDeCarriere', { genre: 'page', quoi: 'talentDeCarriere' }, careerTalentOptions(d, cat).flatMap((o) => o.choices ?? [o.selected!]).map((r): OptionDeCreation => {
      const nom = refLabel('talents', r, undefined, cat);
      return { genre: 'talent', nom, talent: talentEnVue(r, duNiveau, cat), geste: geste('talentDeCarriere', r), choisie: memeRef(d.careerTalent, r), refus: refusDuTalentVise(d, probe, r, cat) };
    })),
    ...choixDeSortsDuBrouillon(d, cat).map(({ cle, libelle, quota, retenus, offerts }) => {
      const prieres = offerts.some((id) => isPrayerFamily(entreeDe('spells', id, cat)?.famille));
      const deCarriere = d.careerTalent && cle === cleDeLaListe({ talentId: d.careerTalent.id, spec: d.careerTalent.spec });
      return choix(deCarriere ? 'sorts' : `sorts/${cle}`, { genre: 'sorts', liste: libelle, prieres, quota }, offerts.map((id) => {
        const retenu = retenus.includes(id);
        return nomme(dataLabel(entreeDe('spells', id, cat)!.label), geste('sortChoisi', id), retenu, !retenu && retenus.length >= quota ? { motif: 'rienAREpartir' } : null, renvoyable('spells', id, id, cat).renvoi);
      }), { reste: quota - retenus.length, quota, valeur: null });
    }),
  ];
}

/** Un emplacement de dotation en choix (LDB 06 l.226-267) : une branche, une arme au choix offerte au porteur du brouillon
 *  (`draftPorteur`), une spécialisation au choix (CRB 018 l.1385), une combinaison d'Atouts de Fabrication (LDB 60 l.7-32, `valeurParDefaut` à défaut), puis
 *  l'emplacement qui le suit (`sousEmplacementActif`). */
function dotation(d: CreatorDraft, e: EmplacementDeDotation, cat: Catalogue): RubriqueDeCreation[] {
  const choisis = d.trappingChoices ?? {};
  const sous = sousEmplacementActif(e, choisis, cat);
  return [rubriqueDeDotation(e, choisis, draftPorteur(d, cat), cat), ...(sous ? dotation(d, sous, cat) : [])];
}

function rubriqueDeDotation(e: EmplacementDeDotation, choisis: ChoixDeDotation, porteur: PorteurDArme, cat: Catalogue): RubriqueDeCreation {
  switch (e.sorte) {
    case 'branches': {
      const j = brancheChoisie(e, choisis);
      return choix(e.adresse, { genre: 'branche' }, valeursDeLEmplacement(e, porteur, cat).map((k) => nomme(nomDeLaValeur(e, k, cat), geste('dotation', e.adresse, k), k === j)));
    }
    case 'joker':
    case 'objetMagique': return choix(e.adresse, { genre: 'dotation', nom: trappingRefLabel(e.ref, cat) }, valeursDeLEmplacement(e, porteur, cat).map((id) => nomme(nomDeLaValeur(e, id, cat), geste('dotation', e.adresse, id), idChoisi(e, choisis) === id, null, renvoyable('trappings', parseRefKey(String(id)).id, String(id), cat).renvoi)));
    case 'specialisation': return choix(e.adresse, { genre: 'dotation', nom: trappingRefLabel(e.ref, cat) }, valeursDeLEmplacement(e, porteur, cat).map((spec) => nomme(nomDeLaValeur(e, spec, cat), geste('dotation', e.adresse, spec), idChoisi(e, choisis) === spec)));
    case 'atout': {
      const atouts = atoutChoisi(e, choisis, cat);
      return choix(e.adresse, { genre: 'dotation', nom: trappingRefLabel(e.ref, cat) }, valeursDeLEmplacement(e, porteur, cat).map((v): OptionDeCreation => ({
        genre: 'atouts', atouts: atoutsDeLaValeur(e, v, cat).map((q) => ({ id: q.id, nom: qualityRefLabel(q, cat) })), geste: geste('dotation', e.adresse, v), choisie: v === atouts, refus: null,
      })));
    }
  }
}

/** Le bagage du héros que crée le brouillon `d` : les objets de sa fiche (`apercuDuHeros`, `ficheDuCombattant`), puis les
 *  possessions que ses dotations tranchées lui donnent hors du sac (`possessionGrantsFromRefs`, à son entrée en scène). */
const bagageDuBrouillon = (d: CreatorDraft, cat: Catalogue): ObjetDuBagage[] => [
  ...ficheDuCombattant(apercuDuHeros(d, cat), () => undefined, cat).possessions,
  ...resolveTrappingChoices(dotationsDuBrouillon(d, cat), d.trappingChoices ?? {}, cat)
    .flatMap(({ adresse, ref }) => ('type' in ref ? [{ uid: adresse, nombre: 1, ...dotationEnVue(ref, cat) }] : [])),
];

/** Le geste qui tire les dés `jets` du plan de carrière de l'engagement, aux flux du porteur `porteur` (`jetsDuPlan`), qu'aucune
 *  rubrique n'offre. #7589 */
export const tirerLePlan = (porteur: string, jets: readonly JetDeSource[]): GesteDuBrouillon => geste('tirerLePlan', porteur, jets);

/** Le nom de la source `source` des dotations du brouillon `d` (`dotationsParSource`) : sa classe, son Niveau 1, son Niveau 2. */
const nomDeLaSource = (d: CreatorDraft, source: ReturnType<typeof dotationsParSource>[number]['source'], cat: Catalogue): PlayerText | null =>
  (source === 'classe' ? classeDeLaCarriere(d, cat) : nomDuNiveau(d, cat, source === 'niveau' ? 1 : 2));

/** 5) Les possessions (LDB 06 l.226-267) : le tirage des dés qui manquent (`ilManqueUnDe`), sinon la bourse tombée, ses dés,
 *  le Statut qui les donne et ses pièces fixes (LDB 06 l.260-262 ; CRB 016 l.15-21), puis chaque emplacement de dotation à trancher, les dotations de chaque source
 *  (`dotationsParSource`) et le bagage du héros (`bagageDuBrouillon`). LDB 06 l.236 ; CRB 016 l.9-11 */
function pageDesPossessions(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const bourse = draftLevel(d, undefined, cat) ? draftWealth(d, undefined, cat) : null;
  const statut = draftStatus(d, undefined, cat);
  const { de, unite } = gainDeStatut(statut.tier, statut.standing);
  const parSource = dotationsParSource(d, cat);
  const dotations = parSource.flatMap(({ source, refs }) => {
    const nom = nomDeLaSource(d, source, cat);
    return refs.length && nom ? [{ source: nom, objets: refs.map((r) => dotationEnVue(r, cat)) }] : [];
  });
  return [
    ...(ilManqueUnDe(d, undefined, cat) ? [gesteDe('bourse', tirerLaBourse())] : bourse ? [jet('bourse', { tirage: 'bourse', montant: bourse.montant, faces: bourse.faces, de, statut, fixe: enPieces(unite, procedureDe(d).richesse[statut.tier]) })] : []),
    ...(draftLevel(d, undefined, cat)
      ? [
          ...emplacementsDeDotation(parSource.flatMap((s) => s.refs), cat).filter(estEmplacementRacine).flatMap((e) => dotation(d, e, cat)),
          ...dotations.map((x, k) => valeur(`dotations/${k}`, { genre: 'dotations', ...x })),
          valeur('bagage', { genre: 'bagage', objets: bagageDuBrouillon(d, cat) }),
        ]
      : []),
  ];
}

/** La couleur `c` du tableau `tableau` en vue : sa cellule quand elle en a une, son nom ; `null` sans nom. */
function couleurEnVue(tableau: TableauDeCouleur, c: CouleurDePersonnage | undefined, cat: Catalogue): CouleurEnVue | null {
  const nom = libelleDeCouleur(tableau, c, cat);
  return c && nom ? { ref: 'id' in c ? c : null, nom } : null;
}

/** Le choix de la couleur des yeux et, quand la race en tire deux, de la seconde : chaque couleur à sa plage au dé du
 *  tableau (`PlageAuDe`), la choisie ; la seconde peut n'être aucune. Au physique choisi, les couleurs que l'espèce propose
 *  (`physiquePropose`), sans dé, et celles des cheveux. LDB 06 l.387, l.426-438 ; CRB 006 l.21 ; CRB 008 l.49-51 */
function choixDesCouleurs(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const proposees = physiquePropose(d, cat);
  if (proposees) {
    const offertes = (tableau: TableauDeCouleur, actuelle: CouleurDePersonnage | undefined, poser: (id: string) => GesteDuBrouillon) =>
      proposees[tableau].map((c) => nomme(garanti(libelleDeCouleur(tableau, c, cat), c.id, 'couleur proposée'), poser(c.id), !!actuelle && 'id' in actuelle && actuelle.id === c.id));
    return [
      choix('choixYeux', { genre: 'page', quoi: 'choixYeux' }, offertes('yeux', d.yeux?.[0], (id) => geste('couleurDesYeux', 0, id))),
      choix('choixCheveux', { genre: 'page', quoi: 'choixCheveux' }, offertes('cheveux', d.cheveux, (id) => geste('couleurDesCheveux', id))),
    ];
  }
  const { couleurs, premierePourUnePaire } = choixDesYeux(d, cat);
  if (!couleurs.length) return [];
  const de = deDuTableauDeCouleur('yeux', cat);
  const optionsDeCouleur = (rang: 0 | 1): OptionDeCreation[] => {
    const actuelle = d.yeux?.[rang];
    return couleurs.map((c) => {
      const { label, min, max } = garanti(rangeeTiree('yeux', c, cat), c.id, 'rangée du tableau des yeux');
      return {
        ...nomme(dataLabel(label), geste('couleurDesYeux', rang, c.id), !!actuelle && 'id' in actuelle && actuelle.id === c.id && actuelle.colonne === c.colonne),
        plage: { de, min, max },
      };
    });
  };
  return [
    choix('choixYeux', { genre: 'page', quoi: 'choixYeux' }, optionsDeCouleur(0)),
    ...(premierePourUnePaire ? [choix('choixSecondeCouleur', { genre: 'page', quoi: 'choixSecondeCouleur' }, [
      { genre: 'uneSeuleCouleur', geste: geste('couleurDesYeux', 1, null), choisie: !d.yeux?.[1], refus: null },
      ...optionsDeCouleur(1),
    ])] : []),
  ];
}

/** La prédiction de la mort du héros de `d`, une fois tirée. LDB 10 l.313 ; CRB 021 l.203 */
function predictionDuBrouillon(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const rangee = destineeDuBrouillon(d, cat)?.rangee;
  return rangee ? [valeur('destinee', { genre: 'destinee', rangee: rangee.id, texte: rangee.desc ?? null, renvoi: renvoyable('effectTableRows', rangee.id, rangee.label ?? rangee.id, cat).renvoi })] : [];
}

/** Le plus petit, le moyen et le plus grand des nombres que l'espèce propose. CRB 008 l.45-47 */
const reperes = ({ min, max }: { min: number; max: number }): number[] => [...new Set([min, Math.round((min + max) / 2), max])];

/** Les âges que le joueur saisit de proche en proche dans la plage ouverte (`plageDeLAge`) : au physique choisi, à partir de
 *  ceux que l'espèce propose (`physiquePropose`), et sa taille de même. HEPG 20 l.21-26 ; DPG 19 l.99 ; CRB 006 l.21 */
function reglagesDuPhysique(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const plage = plageDeLAge(d, cat);
  const propose = physiquePropose(d, cat);
  const { age, height } = d;
  const ages = !plage ? [] : age === undefined ? (propose ? reperes(propose.age) : [plage.min])
    : [-100, -10, -1, 1, 10, 100].map((n) => age + n).filter((n) => n >= plage.min && n <= plage.max);
  const tailles = !propose ? [] : height === undefined ? reperes(propose.height) : [-10, -1, 1, 10].map((n) => height + n).filter((n) => n > 0);
  return [
    ...(ages.length ? [choix('reglerLAge', { genre: 'page', quoi: 'reglerLAge' }, ages.map((n) => nombre(n, geste('age', n), false)))] : []),
    ...(tailles.length ? [choix('reglerLaTaille', { genre: 'page', quoi: 'reglerLaTaille' }, tailles.map((n) => nombre(n, geste('taille', n), false)))] : []),
  ];
}

/** 6) L'identité ; le nom d'emprunt de la race s'offre à côté du sien ; la Motivation, quand le modèle en porte une
 *  (`ModeleDeProgression.motivation`) ; la prédiction de sa mort, quand un Talent l'ouvre ; le physique se tire, ou se choisit
 *  (`ProcedureDeCreation.physique`). LDB 06 l.115-127, l.385-452 ; LDB 10 l.313 ; ADE II 08 l.226 ; CRB 006 l.21 */
function pageDeLIdentite(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat);
  const race = sp && documentDeRace(sp.refChar.id, cat);
  const emprunt = race?.nomDEmprunt && documentDeRace(race.nomDEmprunt.id, cat);
  return [
    choix('sexe', { genre: 'page', quoi: 'sexe' }, sexesAdmis(d, cat).map((s) => nomme(dataLabel(libelleDeValeur(sexeSchema, s)), geste('sexe', s), s === d.apparence.sex))),
    gesteDe('nom', geste('tirerUnNom'), { genre: 'nom', race: race && emprunt ? dataLabel(race.individu) : null }),
    ...(emprunt ? [gesteDe('nom-d-emprunt', geste('tirerUnNom', true), { genre: 'nom', race: dataLabel(emprunt.individu) })] : []),
    { genre: 'nomDuHeros', id: 'nomDuHeros', valeur: d.label },
    ...(procedureDe(d).physique === 'tire' && (d.age === undefined || (ageDesOptions(prisesDuBrouillon(d, cat)) && d.height === undefined)) ? [gesteDe('physique', geste('tirerLePhysique'))] : []),
    ...physiqueDuBrouillon(d, cat),
    ...reglagesDuPhysique(d, cat),
    ...choixDesCouleurs(d, cat),
    ...(d.jetDeLaDestinee === undefined && destineeDuBrouillon(d, cat) ? [gesteDe('destinee', geste('tirerLaDestinee'))] : predictionDuBrouillon(d, cat)),
    ...(modeleDe({ progression: procedureDe(d).progression }).motivation ? [choix('motivation', { genre: 'page', quoi: 'motivation' }, collectionDuCatalogue('motivations', cat).map((m) =>
      nomme(dataLabel(m.label), geste('motivation', m.id), m.id === d.motivation, null, renvoyable('motivations', m.id, m.label, cat).renvoi)))] : []),
  ];
}

/** 7) La présentation : le héros que le brouillon construit (`apercuDuHeros`), son espèce, sa carrière, ses PX de création
 *  s'il en a (`etatCivilDuBrouillon`), ses Caractéristiques et sa Motivation. */
function pageDeLaPresentation(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const h = apercuDuHeros(d, cat);
  const sp = draftSpecies(d, cat)!;
  const { px } = etatCivilDuBrouillon(d, cat);
  const motivation = entreeDe('motivations', h.motivation, cat);
  return [
    valeur('nom', { genre: 'nom', nom: h.label }),
    valeur('espece', { genre: 'entite', id: sp.id, nom: dataLabel(sp.label), renvoi: renvoyable('especes', sp.id, sp.label, cat).renvoi }),
    valeur('carriere', { genre: 'entite', id: d.careerId, nom: libelleDeCarriere(d, d.careerId, cat), renvoi: renvoyable('careers', d.careerId, d.careerId, cat).renvoi }),
    ...(px === null ? [] : [valeur('px', { genre: 'pxTotal', px })]),
    ...(ohFickleFate(d, cat) ? [valeur('ohFickleFate', { genre: 'ohFickleFate', destin: ohFickleFate(d, cat) })] : []),
    ...CHAR_KEYS.map((cle) => valeur(`carac/${cle}`, { genre: 'carac', cle, valeur: effectiveChar(h, cle, cat) })),
    ...(motivation ? [valeur('motivation', { genre: 'motivation', nom: dataLabel(motivation.label), renvoi: renvoyable('motivations', motivation.id, motivation.label, cat).renvoi })] : []),
    ...predictionDuBrouillon(d, cat),
  ];
}

const PAGES: Record<PageDeCreation, (d: CreatorDraft, contexte: ContexteDeCreation, cat: Catalogue) => RubriqueDeCreation[]> = {
  species: pageDeLEspece,
  variante: (d, _contexte, cat) => pageDeLaVariante(d, cat),
  career: pageDeLaCarriere,
  options: (d, _contexte, cat) => pageDesOptions(d, cat),
  chars: (d, _contexte, cat) => pageDesCaracteristiques(d, cat),
  star: (d, _contexte, cat) => pageDuSigne(d, cat),
  'skills.race': (d, _contexte, cat) => pageDesCompetencesDeRace(d, cat),
  'skills.career': pageDesCompetencesDeCarriere,
  'skills.talents': (d, _contexte, cat) => pageDesTalents(d, cat),
  trappings: (d, _contexte, cat) => pageDesPossessions(d, cat),
  details: (d, _contexte, cat) => pageDeLIdentite(d, cat),
  presentation: (d, _contexte, cat) => pageDeLaPresentation(d, cat),
};

/** Les rubriques de la page `p` du brouillon `d`, avec les choix directs que le contexte ouvre. */
export const rubriquesDeLaPage = (d: CreatorDraft, p: PageDeCreation, contexte: ContexteDeCreation = {}, cat: Catalogue = catalogueDuProcessus()): RubriqueDeCreation[] => PAGES[p](d, contexte, cat);

/** Les pages du brouillon `d` qu'un hôte atteint : jusqu'à la première qui ne se quitte pas (`refusDeLaPage`), incluse. */
export function pagesAtteignables(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): PageDeCreation[] {
  const pages = pagesDeCreation(d, cat);
  const bloquante = pages.findIndex((p) => refusDeLaPage(d, p, cat) !== null);
  return bloquante < 0 ? pages : pages.slice(0, bloquante + 1);
}

/** Ce qu'une page a retenu : l'entité choisie (l'espèce, sa variante, la carrière, le signe), aucune variante, la
 *  méthode des Caractéristiques, le nombre de Compétences augmentées, de Talents acquis, de possessions et la bourse
 *  tirée, le nom du héros. */
type RetenuDeLaPage =
  | { genre: 'entite'; id: string; nom: PlayerText }
  | { genre: 'aucuneVariante' }
  | { genre: 'methode'; methode: CharMode }
  | { genre: 'augmentees'; n: number }
  | { genre: 'talents'; n: number }
  | { genre: 'possessions'; n: number; bourse: Money | null }
  | { genre: 'nom'; nom: string };

/** Ce qu'une page du brouillon a acquis : la page, ce qu'elle a retenu (`null` : rien qu'elle publie), le gain qu'elle
 *  vaut. */
interface AcquisDeLaPage { page: PageDeCreation; retenu: RetenuDeLaPage | null; gain: Gain }

const entiteRetenue = (id: string, nom: PlayerText): RetenuDeLaPage => ({ genre: 'entite', id, nom });
/** Ce que retient une page qui ne vaut aucun gain, `null` s'il ne compte rien. */
const sansGain = (retenu: RetenuDeLaPage | null): Omit<AcquisDeLaPage, 'page'> => ({ retenu, gain: {} });
const compte = (genre: 'augmentees' | 'talents', n: number): RetenuDeLaPage | null => (n ? { genre, n } : null);

/** Ce que chaque page retient et le gain qu'elle vaut : l'espèce (`gainDEspece`), sa variante, la carrière
 *  (`gainDeCarriere`), la méthode des Caractéristiques une fois les dix 2d10 tombés ou les Points choisis
 *  (`gainDesCaracteristiques`), le signe (`starXp`), les Compétences augmentées de race et de carrière, les Talents
 *  acquis (`speciesTalentsAcquis` et celui de carrière), les possessions (`bagageDuBrouillon`) et la bourse tirée,
 *  le nom ; la présentation ne retient rien. LDB 04 l.91 ; LDB 05 l.210-212, LDB 06 l.21-25, l.168, l.219, l.226-267 ;
 *  ADE II 18 l.9 */
const ACQUIS: Record<PageDeCreation, (d: CreatorDraft, cat: Catalogue) => Omit<AcquisDeLaPage, 'page'>> = {
  species: (d, cat) => {
    const sp = draftSpecies(d, cat);
    return { retenu: sp ? entiteRetenue(sp.id, dataLabel(sp.label)) : null, gain: gainDEspece(d) };
  },
  variante: (d, cat) => {
    const choisie = varianteChoisie(d, cat);
    return sansGain(choisie ? entiteRetenue(choisie.id, dataLabel(traitLisible(choisie, undefined, cat))) : d.variante === null ? { genre: 'aucuneVariante' } : null);
  },
  career: (d, cat) => ({ retenu: d.careerId ? entiteRetenue(d.careerId, libelleDeCarriere(d, d.careerId, cat)) : null, gain: gainDeCarriere(d, cat) }),
  options: (d, cat) => {
    const prises = prisesDuBrouillon(d, cat);
    return sansGain(prises.length ? entiteRetenue(prises[0].option.id, dataLabel(prises.map((p) => p.rangee.label).join(', '))) : null);
  },
  chars: (d, cat) => ({
    retenu: d.charMode === 'repartition' || caracteristiquesTirees(d) ? { genre: 'methode', methode: d.charMode } : null,
    gain: gainDesCaracteristiques(d, cat),
  }),
  star: (d, cat) => {
    const signe = entreeDe('stars', d.star, cat);
    return { retenu: signe ? entiteRetenue(signe.id, dataLabel(signe.label)) : null, gain: { px: starXp(d) } };
  },
  'skills.race': (d) => sansGain(compte('augmentees', d.speciesPlus5.length + d.speciesPlus3.length)),
  'skills.career': (d) => sansGain(compte('augmentees', Object.values(d.skillAdvances).filter((n) => n > 0).length)),
  'skills.talents': (d, cat) => sansGain(compte('talents', speciesTalentsAcquis(d, cat).length + (d.careerTalent ? 1 : 0))),
  trappings: (d, cat) => sansGain(d.careerId ? { genre: 'possessions', n: bagageDuBrouillon(d, cat).length, bourse: draftWealth(d, undefined, cat)?.montant ?? null } : null),
  details: (d) => sansGain(d.label ? { genre: 'nom', nom: d.label } : null),
  presentation: () => sansGain(null),
};

/** Ce que le profil du héros que crée `d` déduit de ses Caractéristiques : les termes de ses Blessures à sa Taille
 *  (`blessuresDeTaille`), chaque réserve regagnée et le champ qui porte sa base (`basesDesReserves`). LDB 06 l.49 ;
 *  LDB 17 l.41, l.53 ; CRB 116 l.35 */
export function faitsDuProfil(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { blessures: BlessuresDUneTaille; reserves: ReturnType<typeof basesDesReserves> } {
  const heros = apercuDuHeros(d, cat);
  return { blessures: blessuresDeTaille(tailleCourante(heros), cat), reserves: basesDesReserves(heros) };
}

/** Les acquis du brouillon `d`, de sa première page à la page `page` incluse, au rang de `pagesDeCreation` : ce que
 *  chacune a retenu et le gain qu'elle vaut (`ACQUIS`) ; leurs PX font `xpTotal`. */
export function acquisDuBrouillon(d: CreatorDraft, page: PageDeCreation, cat: Catalogue = catalogueDuProcessus()): AcquisDeLaPage[] {
  const pages = pagesDeCreation(d, cat);
  return pages.slice(0, pages.indexOf(page) + 1).map((p) => ({ page: p, ...ACQUIS[p](d, cat) }));
}

/** Un geste que la vue du brouillon offre : sa clé (`cleDuGesteDeCreation`), le geste, et la raison qui le ferme (`null` : ouvert). */
export interface GesteOffert { cle: string; geste: GesteDuBrouillon; refus: RaisonDuRefus | null }

/** La clé d'un geste du brouillon : son nom et ses arguments en JSON canonique. #6048 */
export const cleDuGesteDeCreation = (g: GesteDuBrouillon): string => jsonCanonique(g);

/** Les gestes que la vue du brouillon `d` offre sur ses pages atteignables (`pagesDeCreation`, `rubriquesDeLaPage`),
 *  jusqu'à la première qui ne se quitte pas (`refusDeLaPage`) : chaque geste d'une rubrique et chaque option d'un choix,
 *  une fois par clé, avec sa raison de fermeture. #6048 */
export function gestesOfferts(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): GesteOffert[] {
  const parCle = new Map<string, GesteOffert>();
  for (const p of pagesAtteignables(d, cat)) {
    for (const r of rubriquesDeLaPage(d, p, undefined, cat)) {
      const offerts = r.genre === 'geste' ? [r] : r.genre === 'choix' ? r.options : [];
      for (const { geste: g, refus } of offerts) {
        const cle = cleDuGesteDeCreation(g);
        if (!parCle.has(cle)) parCle.set(cle, { cle, geste: g, refus });
      }
    }
  }
  return [...parCle.values()];
}
