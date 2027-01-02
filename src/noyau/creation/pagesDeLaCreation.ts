/** Les pages de la création : espèce, carrière, options, caractéristiques, variante, signe et compétences. */
import type { JetDeSource } from '../rollSeam';
import {
  apercuDuHeros,
  repartition,
  pasDuCompteur,
  valeurDuCompteur,
  bornesDuCompteur,
  withCompteur,
  withSexe,
  withTrappingChoice,
  plafondDuCompteur,
  repartitionDuCompteur,
  withAge,
  withOption,
  type Compteur,
  withEtatCivil,
  nomATirer,
  physiqueATirer,
  withTaille,
  sexesAdmis,
} from './choixDuBrouillon';
import {
  jetsDeCarriereRestants,
  careerCharKeys,
  carrieresDeLEspece,
  carrieresOffertes,
  gainDeCarriere,
  gainDuProchainJet,
  coastalSwapAvailable,
  draftLevel,
  draftSpecies,
  dotationsDuNiveauSuivantOffertes,
  especesAdmises,
  gainDEspece,
  languesDEspece,
  withDotationDuNiveauSuivant,
  varianteDuJet,
  rangeesDuTirageDEspece,
  tirageEntier,
  withCareer,
  withClasse,
  withCoastalSwap,
  withIgnoreRestrictions,
  withSpecies,
  quotasDEspece,
  varianteATirer,
  variantesOffertes,
  withVariante,
  accesOuvert,
  optionsDuBrouillon,
  prisesDuBrouillon,
  type CreatorDraft,
} from './tiragesDuBrouillon';
import {
  careerSkillEntries,
  charRollPairs,
  jetLu,
  gainDesCaracteristiques,
  gainDeLaMethode,
  draftChars,
  pointsARepartir,
  speciesSkillPick,
  speciesSkillRefs,
  speciesSkillTier,
  starXp,
  astrologieTiree,
  withAssignment,
  withCareerSkillSpec,
  withCareerTalent,
  withCharMode,
  withEvenCareerSkillAdvances,
  withImportance,
  withSortChoisi,
  withGrantedTalentSpec,
  withRandomTalentSpec,
  withSpeciesSkillDefaults,
  withSpeciesSkillSpec,
  withSpeciesSkillTier,
  withSpeciesTalentChoice,
  withTalentAbandonne,
  utilisationsOctroyees,
  withEntrepriseDeDepart,
  withStar,
  competencesVecues,
  rangeesVecuesDuBrouillon,
  withCarriereVecue,
  withSpecVecue,
  caracteristiquesARelancer,
  specialisationsLibres,
  avecLaSpecialisation,
} from './brouillon';
import { procedureDe, type CharMode, type Gain } from './procedure';
import {
  advancementLabel,
  careerLabelFor,
  displayLabelForSex,
  libelleOuAbsence,
  refLabel,
  specLabel,
  trappingRefLabel,
  type AdvancementRef,
} from '../../data/schemas/catalogue/libelles';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { offreDuJet, tableDeCarrieres } from '../../data/schemas/catalogue/carrieresAleatoires';
import { deDuSousTirageDesSignes, documentDeRace, starDie } from '../../data/schemas/catalogue/creation';
import { dataLabel } from '../../data/schemas/dataLabel';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { sexeSchema } from '../../data/schemas/grammaire/valeurs/apparence';
import { CHAR_KEYS, type CharKey, type Combatant, type EntrepriseDeDepart, type ReferenceDeCouleur } from '../../engine/types';
import { baseDEspece, caracteristiquesDeLEspece, libreDEspece, poolDuJoker, variationDEspece } from '../../engine/character';
import type { VariationDeCaracteristique } from '../../engine/statblock';
import {
  randomSpeciesTable,
  rangeeDuSigne,
  rangeeDuSigneAuJet,
  signesAuChoix,
  variantesDuSigneAuJet,
  type BornesDesPoints,
  montantDeNaissance,
} from '../../engine/creation';
import type { RangeeDOption } from '../../engine/optionsDeCreation';
import { mutationById } from '../../data/schemas/catalogue/mutations';
import { effectiveChar, effectiveMaxWounds } from '../../engine/characteristics';
import { effectiveSkillCharKey, skillBaseValue } from '../../engine/skills';
import { type Money, type Status } from '../../engine/money';
import { type DiceSpec } from '../../engine/dice';
import { deDeLaTableTiree, type DeDeTable } from '../../engine/tables';
import { parLibelle } from '../../lib/ordre.mjs';
import { deFamille, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import type { RefASpecialisation, RefDesignee } from '../../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { renvoyable, type PossessionDeLaFiche, type Renvoyable, dotationEnVue } from '../ficheDuPorteur';
import { type CibleDuCompendium } from '../codex/registry';
import { presenteeDe, presenteeDeLaRef, type EntreePresentee, type SortPresente } from '../presentation';
import { type Sexe } from '../../data/schemas/grammaire/valeurs/apparence';
import { t } from '../../i18n';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { traitLisible } from '../../engine/traits/dispatch';
import { cleDuTrait } from '../../engine/statEntry';
import { garanti } from '../../lib/garanti';
import type { PlayerText } from '../../i18n/playerText';
import { withCouleurDesYeux, withCouleurDesCheveux } from './physiqueAuChoix';

type SpeciesData = EntreeDuDataset<'species'>;

/** Les gestes du brouillon, par nom : chacun une transition pure de `brouillon.ts`, ses arguments en JSON ; l'étape de la
 *  porte des jets qu'un geste ouvre vit au module de la création (`creationEnCours.ts`, #6048). */
export const GESTES_DU_BROUILLON = {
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
  taille: (d: CreatorDraft, cat: Catalogue, cm: number) => withTaille(d, cm, cat),
  couleurDesYeux: (d: CreatorDraft, cat: Catalogue, rang: 0 | 1, id: string | null) => withCouleurDesYeux(d, rang, id, cat),
  couleurDesCheveux: (d: CreatorDraft, cat: Catalogue, id: string) => withCouleurDesCheveux(d, id, cat),
} satisfies Record<string, (d: CreatorDraft, cat: Catalogue, ...args: never[]) => CreatorDraft>;

type Gestes = typeof GESTES_DU_BROUILLON;
type ArgumentsDu<N extends keyof Gestes> = Gestes[N] extends (d: CreatorDraft, cat: Catalogue, ...args: infer A) => CreatorDraft ? A : never;
declare class MarqueDeGesteOffert {
  protected readonly marqueDeGesteOffert: never;
}

/** Un geste du brouillon : le nom d'une transition de `GESTES_DU_BROUILLON` et ses arguments. */
export type GesteDuBrouillon = {
  [N in keyof Gestes]: { readonly geste: N; readonly args: Readonly<ArgumentsDu<N>> } & MarqueDeGesteOffert
}[keyof Gestes];

export const geste = <N extends keyof Gestes>(nom: N, ...args: ArgumentsDu<N>): GesteDuBrouillon => ({ geste: nom, args }) as unknown as GesteDuBrouillon;

/** Le brouillon `d` après le geste `g`. */
export const apresLeGeste = (d: CreatorDraft, g: GesteDuBrouillon, cat: Catalogue = catalogueDuProcessus()): CreatorDraft =>
  (GESTES_DU_BROUILLON[g.geste] as (d: CreatorDraft, cat: Catalogue, ...args: readonly unknown[]) => CreatorDraft)(d, cat, ...g.args);

export interface ContexteDeCreation {
  choixComplets?: boolean;
}

/** Une entité nommée : son id, son nom résolu. */
type Nomme = { id: string; nom: PlayerText };

/** Une couleur du héros : sa cellule au tableau (`null` pour une couleur saisie d'un héros rouvert), son nom résolu. */
export type CouleurEnVue = { ref: ReferenceDeCouleur | null; nom: PlayerText };

/** Ce qu'un geste tire : le dé de sa table et son gain, le gain du geste qui retire (vide : sans gain), la relance de
 *  carrière et le gain de ses deux jets de plus (`null` : la relance n'en tire pas deux), la carrière du second lancer,
 *  l'accès à une option de création et son seuil, la Carrière d'une rangée vécue et ses Augmentations, les Talents tirés et les dés de leurs tables, le Talent relancé,
 *  l'origine du nom. */
type DonneesDuGeste =
  | { genre: 'tirage'; de: DiceSpec; gain: Gain }
  | { genre: 'gain'; gain: Gain }
  | { genre: 'relance'; de: DiceSpec; gain: Gain | null; jets: number }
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
  | { tirage: 'bourse'; montant: Money; faces: number[]; de: DiceSpec; statut: Status; fixe: Money; reste: Money | null };

/** La table du d10 d'un signe astral qui en porte une : ce signe, le dé de son sous-tirage, chaque variante à sa plage,
 *  la tirée, chacune refusée tant que le jet n'a pas tiré ce signe. ADE II 18 l.36 */
type TableDesVariantes = { signe: Nomme; de: DeDeTable; variantes: { id: string; nom: PlayerText; min: number; max: number; tiree: boolean; refus: RaisonDuRefus | null }[] };

/** Ce que règle un choix que la page nomme à elle seule. */
type QuoiDeLaPage = 'entreprise' | 'apport' | 'creancier' | 'competenceDeLAtelier' | 'famille' | 'lignee' | 'tirees' | 'classe' | 'carriere' | 'methode' | 'variante' | 'signe' | 'talentDeCarriere' | 'choixYeux' | 'choixSecondeCouleur' | 'choixCheveux' | 'reglerLAge' | 'reglerLaTaille' | 'sexe' | 'motivation';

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

/** Un Talent d'une page des Talents : son nom nu et sa spécialisation, sa description, la note de sa page (l'espèce, le
 *  niveau de carrière), son renvoi au Compendium. LDB 10 l.18 */
export type TalentEnVue = { nom: PlayerText; precision: PlayerText | null; texte: string | null; note: PlayerText | null; renvoi: CibleDuCompendium | null };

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

/** L'espèce, la carrière ou le signe qu'une option présente, tel qu'il se lit une fois choisi, et ce qu'en dit son livre. */
type EntreeEnVue = { donnee: Extract<DonneeDeValeur, { genre: 'espece' | 'carriere' | 'signe' }>; desc: string | null };

/** Une option d'un choix : ce qu'elle vaut (un nom et, d'un objet, son dessin, d'une entrée qui se présente, ce qui s'en lit (`vue`), d'un sort, ce qu'en montre son écran (`sort`), un nombre, un montant versé sur un coût et l'intérêt du reste emprunté, un créancier, un jet des dix 2d10 et la Caractéristique qui le tient, un
 *  palier, une méthode et son gain, un Talent en vue), le geste qui la choisit et l'identifie, si elle est la choisie, pourquoi elle se refuse, et l'entrée
 *  qu'elle engage à servir, à étudier ou à tenir (`presentee`). */
export type OptionDeCreation = { geste: GesteDuBrouillon; choisie: boolean; refus: RaisonDuRefus | null; presentee?: EntreePresentee } & (
  | { genre: 'nom'; nom: PlayerText; gain?: Gain; plage?: PlageAuDe; renvoi: CibleDuCompendium | null; icone?: string; vue?: EntreeEnVue; sort?: SortPresente }
  | { genre: 'atouts'; atouts: Nomme[] }
  | { genre: 'nombre'; n: number }
  | { genre: 'montant'; montant: Money; cout: Money; interet: Money }
  | { genre: 'creancier'; nom: PlayerText; qualite: string; figure: string }
  | { genre: 'jet'; n: number; tenuPar: CharKey }
  | { genre: 'palier'; n: number }
  | { genre: 'methode'; methode: CharMode; points: number; gain: Gain }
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
  | { genre: 'signe'; id: string; nom: PlayerText; renvoi: CibleDuCompendium | null; constellation: PlayerText | null; attributs: { cle: CharKey; mod: number }[] }
  | { genre: 'option'; id: string; nom: PlayerText; jet: { n: number; seuil: number } | null; rangees: { nom: PlayerText; age: { min: number | null; max: number | null } | null; choisie: boolean; desc: string | null }[]; mutation: PlayerText | null; renvoi: CibleDuCompendium | null }
  | { genre: 'astre'; astre: PlayerText; signe: PlayerText }
  | { genre: 'talent'; id: string; spec?: string; nom: PlayerText; etat: 'auMaxi' | 'dejaPossede' | 'abandonne' | null; talent: TalentEnVue; jet: { de: DiceSpec; n: number } | null }
  | { genre: 'langue'; id: string; spec?: string; nom: PlayerText; points: number }
  | { genre: 'nom'; nom: string }
  | { genre: 'bagage'; objets: ObjetDuBagage[] }
  | { genre: 'age'; ans: number; jet: JetDuPhysique | null }
  | { genre: 'taille'; cm: number; jet: JetDuPhysique | null }
  | { genre: 'yeux'; couleurs: CouleurEnVue[]; jet: JetDuPhysique | null }
  | { genre: 'cheveux'; couleur: CouleurEnVue | null; jet: JetDuPhysique | null };

/** Un objet ou une possession du bagage : son nom et son renvoi, son icône, son nombre. */
export type ObjetDuBagage = Renvoyable & Pick<PossessionDeLaFiche, 'uid' | 'icone' | 'nombre'>;

/** Une chose que donne une espèce ou une carrière ; `parmi` : l'une d'elles, au choix. */
export type ChoseEnVue = Renvoyable & Partial<Pick<PossessionDeLaFiche, 'icone'>> & { parmi?: readonly ChoseEnVue[] };

/** L'espèce choisie en vue : le nombre de ses Compétences de race, son Mouvement, son Destin, sa Résilience et ses
 *  Points supplémentaires, la variation de chaque Caractéristique qu'elle a (`variationDEspece`), ses Talents de race.
 *  `reserves` `null` : la procédure n'en donne pas (`reservesDeLEspece`). LDB 06 l.21, l.110-142, l.168 ; LDB 17 l.9 */
type EspeceEnVue = {
  competences: number;
  mouvement: number;
  reserves: { destin: number; resilience: number; supplementaires: number } | null;
  caracteristiques: { cle: CharKey; variation: VariationDeCaracteristique }[];
  talents: ChoseEnVue[];
};

/** La carrière choisie en vue : sa classe et son Niveau 1, son Statut, ses dotations, ses Caractéristiques, Compétences
 *  et Talents de carrière. LDB 05 l.204-212, LDB 06 l.143, l.219, l.236 */
type CarriereEnVue = {
  classe: PlayerText | null;
  niveau: PlayerText | null;
  dotations: (ChoseEnVue & Pick<PossessionDeLaFiche, 'icone'>)[];
  augmentations: CharKey[];
  competences: ChoseEnVue[];
  talents: ChoseEnVue[];
};

/** Le tirage d'un trait du physique : le dé de sa table, le total naturel de chaque jet (`jetsDuPhysique`).
 *  LDB 06 l.385-452 */
export type JetDuPhysique = { de: DiceSpec; n: readonly number[] };

/** Ce qu'un compteur règle (`Compteur`) : ce qu'il reste à répartir de son quota (`repartition`), tous deux en pas (`pasDuCompteur`), la valeur
 *  qu'il fait (`null` : non publiée). */
type ReglageDuCompteur = { reste: number; quota: number; valeur: number | null };

/** Une rubrique d'une page : un geste (pressé quand il dit l'état courant) et ce qu'il tire, un jet tombé, un choix,
 *  ce qu'il règle et ses options, le compteur qu'il règle, une valeur et sa description. */
export type RubriqueDeCreation =
  | { genre: 'nomDuHeros'; id: string; valeur: string }
  | { genre: 'geste'; id: string; geste: GesteDuBrouillon; donnees: DonneesDuGeste | null; presse: boolean; refus: RaisonDuRefus | null }
  | { genre: 'jet'; id: string; jet: JetDeCreation }
  | { genre: 'choix'; id: string; sujet: SujetDuChoix; options: OptionDeCreation[]; compteur?: ReglageDuCompteur; desc?: string }
  | { genre: 'valeur'; id: string; donnee: DonneeDeValeur; desc: string | null };

export const gesteDe = (id: string, g: GesteDuBrouillon, donnees: DonneesDuGeste | null = null, refus: RaisonDuRefus | null = null, presse = false): RubriqueDeCreation =>
  ({ genre: 'geste', id, geste: g, donnees, presse, refus });
export const jet = (id: string, j: JetDeCreation): RubriqueDeCreation => ({ genre: 'jet', id, jet: j });
export const choix = (id: string, sujet: SujetDuChoix, options: OptionDeCreation[], compteur?: ReglageDuCompteur, desc?: string): RubriqueDeCreation =>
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
export const nomme = (nom: PlayerText, g: GesteDuBrouillon, choisie: boolean, refus: RaisonDuRefus | null = null, renvoi: CibleDuCompendium | null = null): Extract<OptionDeCreation, { genre: 'nom' }> => ({ genre: 'nom', nom, geste: g, choisie, refus, renvoi });
/** Le choix de l'utilisation du Talent `id` à `adresse` : chaque utilisation de `pool` par le geste `nom`, `choisie`
 *  marquée. LDB 10 l.17 */
export const choixDUtilisation = (adresse: AdresseDeCreation, id: string, pool: readonly string[], choisie: string | null | undefined, nom: 'utilisation' | 'utilisationOctroyee', cat: Catalogue): RubriqueDeCreation =>
  choix(`utilisation/${adresse}`, { genre: 'utilisation', talent: { id, nom: refLabel('talents', { id }, undefined, cat) } }, pool.map((u) => nomme(specLabel('talents', id, u, cat), geste(nom, adresse, u), choisie === u)));
export const nombre = (n: number, g: GesteDuBrouillon, choisie: boolean, refus: RaisonDuRefus | null = null): OptionDeCreation => ({ genre: 'nombre', n, geste: g, choisie, refus });
export const valeur = (id: string, donnee: DonneeDeValeur, desc: string | null = null): Extract<RubriqueDeCreation, { genre: 'valeur' }> => ({ genre: 'valeur', id, donnee, desc });
const enValeur = (id: string, { donnee, desc }: EntreeEnVue) => valeur(id, donnee, desc);
/** La spécialisation d'une référence, quand elle en a une. */
export const specDe = (spec: string | undefined): { spec?: string } => (spec === undefined ? {} : { spec });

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

export const libelleDeCarriere = (d: CreatorDraft, id: string, cat: Catalogue) => careerLabelFor({ career: id, appearance: { sex: d.apparence.sex } }, cat);

/** Le nom du Niveau `rang` de la carrière du brouillon `d`, au sexe du héros ; `null` sans carrière. */
export function nomDuNiveau(d: CreatorDraft, cat: Catalogue, rang = 1): PlayerText | null {
  const niveau = draftLevel(d, rang, cat);
  return niveau ? displayLabelForSex(d.apparence.sex, niveau.label, niveau.labelF) : null;
}

/** Le nom de la classe de la carrière du brouillon `d` ; `null` sans carrière. */
export function classeDeLaCarriere(d: CreatorDraft, cat: Catalogue): PlayerText | null {
  const classe = d.careerId ? entreeDe('careers', d.careerId, cat)?.class.id : undefined;
  return classe ? libelleOuAbsence(entreeDe('classes', classe, cat), 'classe', classe) : null;
}

/** L'espèce `sp` du brouillon `d` en vue (`EspeceEnVue`). */
function especeEnVue(d: CreatorDraft, sp: SpeciesData, cat: Catalogue): EspeceEnVue {
  return {
    competences: speciesSkillRefs(d, cat).length,
    mouvement: sp.movement,
    reserves: procedureDe(d, cat).reservesDeLEspece ? { destin: sp.fate.fate, resilience: sp.fate.resilience, supplementaires: sp.fate.extra } : null,
    caracteristiques: caracteristiquesDeLEspece(sp).map((cle) => ({ cle, variation: variationDEspece(baseDEspece(sp, cle)!, d.procedure) })),
    talents: sp.talents.map((a) => avancementRenvoyable('talents', a, cat)),
  };
}

/** L'emplacement d'avancement `a` de `categorie` sous son libellé (`advancementLabel`), qui renvoie à son entrée quand
 *  il en désigne une seule, sinon les dit toutes (`parmi`). */
export const avancementRenvoyable = (categorie: 'skills' | 'talents', a: AdvancementRef, cat: Catalogue): ChoseEnVue => ({
  ...renvoyable(categorie, 'id' in a ? a.id : undefined, advancementLabel(categorie, a, cat), cat),
  ...('of' in a && a.pick === 1 ? { parmi: a.of.map((x) => avancementRenvoyable(categorie, x, cat)) } : {}),
});

/** Le sexe du personnage, parmi ceux que le brouillon `d` admet ; rien à choisir quand il n'y en a qu'un. */
export function choixDuSexe(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const admis = sexesAdmis(d, cat);
  return admis.length < 2 ? [] : [choix('sexe', { genre: 'page', quoi: 'sexe' }, admis.map((s) => nomme(dataLabel(libelleDeValeur(sexeSchema, s)), geste('sexe', s), s === d.apparence.sex)))];
}

/** 1) La race (LDB 04 l.87-101) : le tirage, puis la famille à sa plage du Tableau des Races aléatoires et sa lignée,
 *  chacune le gain du tirage gardé qu'elle vaut (CRB 006 l.7), l'espèce choisie en vue (`especeEnVue`) ; aucun tirage quand
 *  l'origine choisie restreint les Espèces (`admis`), ni page 2 quand elle restreint les Carrières. */
export function pageDeLEspece(d: CreatorDraft, contexte: ContexteDeCreation, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat);
  const offertes = especesAdmises(d, cat);
  const familles = famillesDEspeces(d, cat);
  const famille = sp && familles.find((f) => f.race === sp.refChar.id);
  const lignees = contexte.choixComplets ? offertes : famille?.especes ?? [];
  const rangees = d.admis?.especes ? [] : rangeesDuTirageDEspece(d, cat);
  const de = !rangees.length ? null : rangees.length > 1 && tirageEntier(d, cat) ? randomSpeciesTable(offertes, cat).die : deDeLaTableTiree({ die: { n: 1, sides: rangees.length === 1 ? 1 : rangees[rangees.length - 1].max } });
  /** La plage de la famille `f` au dé ; aucune quand le tirage n'a qu'une issue. */
  const plage = (f: (typeof familles)[number]): { plage?: PlageAuDe } => {
    const rangee = rangees.find((e) => e.ids.includes(f.especes[0].id));
    return de && rangee && rangees.length > 1 ? { plage: { de, min: rangee.min, max: rangee.max } } : {};
  };
  /** Le gain du tirage que vaut l'espèce du geste `g` (`gainDEspece`), quand elle est de la rangée tirée. */
  const gainDuChoix = (g: GesteDuBrouillon): { gain?: Gain } => {
    const gain = gainDEspece(apresLeGeste(d, g, cat), cat);
    return PARTS_DU_GAIN.some((part) => gain[part]) ? { gain } : {};
  };
  const lEspece = (de: CreatorDraft, s: SpeciesData): EntreeEnVue => ({ donnee: { genre: 'espece', id: s.id, nom: dataLabel(s.label), espece: especeEnVue(de, s, cat), renvoi: renvoyable('especes', s.id, s.label, cat).renvoi }, desc: s.desc ?? null });
  return [
    ...choixDuSexe(d, cat),
    ...(!de ? [] : [d.speciesRoll
      ? jet('tirage', { tirage: 'espece', de, jet: d.speciesRoll.roll, especes: d.speciesRoll.ids.map((id) => ({ id, nom: dataLabel(offertes.find((s) => s.id === id)!.label) })) })
      : gesteDe('tirage', geste('tirerLEspece'), { genre: 'tirage', de, gain: procedureDe(d, cat).especeAcceptee })]),
    choix('famille', { genre: 'page', quoi: 'famille' }, dansLOrdreDuJet(familles.map((f) => {
      const id = sp && f === famille ? sp.id : f.especes[0].id;
      const g = geste('espece', id);
      return { ...nomme(dataLabel(f.famille), g, f === famille, null, renvoyable('especes', id, dataLabel(f.famille), cat).renvoi), ...gainDuChoix(g), ...plage(f), ...presenteeDe('species', id, cat), vue: lEspece(apresLeGeste(d, g, cat), garanti(offertes.find((s) => s.id === id), id, 'espèce')) };
    }))),
    ...(contexte.choixComplets || lignees.length > 1 ? [choix('lignee', { genre: 'page', quoi: 'lignee' }, lignees.map((s) => {
      const g = geste('espece', s.id);
      return { ...nomme(dataLabel(s.variant ?? s.label), g, s.id === sp?.id, null, renvoyable('especes', s.id, dataLabel(s.variant ?? s.label), cat).renvoi), ...gainDuChoix(g) };
    }))] : []),
    ...(sp ? [enValeur('espece', lEspece(d, sp))] : []),
    ...gains(gainDEspece(d, cat)),
  ];
}

/** La carrière du brouillon `d` en vue (`CarriereEnVue`) : celles de son Niveau 1 (`draftLevel`). */
function carriereEnVue(d: CreatorDraft, cat: Catalogue): CarriereEnVue {
  const niveau = draftLevel(d, 1, cat);
  return {
    classe: classeDeLaCarriere(d, cat),
    niveau: nomDuNiveau(d, cat),
    dotations: (niveau?.trappings ?? []).map((r) => dotationEnVue(r, cat)),
    augmentations: careerCharKeys(d, cat),
    competences: (niveau?.skills ?? []).map((a) => avancementRenvoyable('skills', a, cat)),
    talents: (niveau?.talents ?? []).map((a) => avancementRenvoyable('talents', a, cat)),
  };
}

/** 2) La carrière (LDB 05 l.204-212) : le tirage et ses relances, le second lancer offert à chaque jet dont la carrière
 *  a une variante (AA 10 l.5-7 ; VDM 14 l.17-19), les carrières tirées, la classe ou toutes puis la carrière, chacune à son écran dans sa classe ou tirée, celles de sa
 *  faction d'abord (`CareerData.factions`), chacune à la plage de sa rangée au dé de la table (LDB 05 l.214-299), les
 *  restrictions de race et les Côtiers (MDG 39 l.9), la carrière choisie en vue (`carriereEnVue`). */
export function pageDeLaCarriere(d: CreatorDraft, contexte: ContexteDeCreation, cat: Catalogue): RubriqueDeCreation[] {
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
  const laCarriere = (de: CreatorDraft, c: (typeof offertes)[number]): EntreeEnVue => ({ donnee: { genre: 'carriere', id: c.id, nom: libelleDeCarriere(d, c.id, cat), carriere: carriereEnVue(de, cat), renvoi: renvoyable('careers', c.id, c.label, cat).renvoi }, desc: c.desc ?? null });
  const enOption = (id: string): OptionDeCreation => {
    const nom = libelleDeCarriere(d, id, cat), c = offertes.find((x) => x.id === id);
    return { ...nomme(nom, geste('carriere', id), id === d.careerId, null, renvoyable('careers', id, nom, cat).renvoi), ...plage(id), ...(c && (classe !== null || tirees.includes(id)) ? { ...presenteeDe('careers', id, cat), vue: laCarriere(withCareer(d, id), c) } : {}) };
  };
  const enChoix = (carrieres: typeof offertes) => enOrdre(carrieres.map((c) => enOption(c.id)));
  return [
    ...choixDuSexe(d, cat),
    ...(!de ? [] : d.careerRolls.length
      ? [
          jet('tirage', { tirage: 'carriere', de, jets: d.careerRolls.map((r) => ({ jet: r.roll, second: r.second?.roll ?? null })) }),
          gesteDe('relance', geste('tirerLaCarriere'), { genre: 'relance', de, gain: d.careerRolls.length === 1 ? gainDuProchainJet(d, cat) : null, jets: jetsDeCarriereRestants(d, cat) }),
          ...d.careerRolls.flatMap((r, i) => (varianteDuJet(d, i, cat)
            ? [gesteDe(`variante/${i}`, geste('tirerLaVariante', i), { genre: 'variante', carriere: { id: r.id, nom: libelleDeCarriere(d, r.id, cat) } })]
            : [])),
          choix('tirees', { genre: 'page', quoi: 'tirees' }, tirees.map(enOption)),
        ]
      : [gesteDe('tirage', geste('tirerLaCarriere'), { genre: 'tirage', de, gain: procedureDe(d, cat).carriere.premier })]),
    choix('classe', { genre: 'page', quoi: 'classe' }, [
      nomme(t('crea.vue.toutesLesClasses'), geste('classe', null), classe === null),
      ...collectionDuCatalogue('classes', cat).filter((cl) => offertes.some((c) => c.class.id === cl.id)).map((cl) => nomme(libelleOuAbsence(cl, 'classe', cl.id), geste('classe', cl.id), cl.id === classe)),
    ]),
    choix('carriere', { genre: 'page', quoi: 'carriere' }, [...enChoix(aChoisir.filter((c) => c.factions)), ...enChoix(aChoisir.filter((c) => !c.factions))]),
    gesteDe('restrictions', geste('restrictions', !d.ignoreRestrictions), null, null, d.ignoreRestrictions),
    ...(coastalSwapAvailable(d, cat) ? [gesteDe('cotiers', geste('cotiers', !d.coastalSwap), null, d.careerRolls.length ? { motif: 'cotiersAvantLeJet' } : null, d.coastalSwap)] : []),
    ...(carriere ? [enValeur('carriereChoisie', laCarriere(d, carriere))] : []),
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
  const pas = pasDuCompteur(d, c, cat);
  return choix(id, sujet, Array.from({ length: Math.floor((plafond - min) / pas) + 1 }, (_, i) => min + i * pas).map((v) =>
    nombre(v, geste('compteur', c, v), v === courante, v > max && v > courante ? { motif: 'rienAREpartir' } : null)), { reste: (quota - total) / pas, quota: quota / pas, valeur }, desc);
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
export function pageDesOptions(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat)!;
  const { pas } = procedureDe(d, cat).competencesDeCarriere;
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
          const compteurVecu: Compteur = { genre: 'vecue', option: v.option.id, rangee: v.rangee.id, cle: c.cle };
          return competenceEtSaSpecialite(d, c, compteurVecu, { competence: `vecue/${cle}/${c.adresse}`, specialite: `specialiteVecue/${cle}/${c.adresse}` }, {
            ouverte: !!valeurDuCompteur(d, compteurVecu), enVue, tenue: v.carriere.specChoices[c.adresse], poser: (spec) => geste('specialiteVecue', ...args, c.adresse, spec),
          }, cat);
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
export function pageDesCaracteristiques(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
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
    if (d.charMode === 'repartition') return { porte: { points: d.pointBuy[cle], bornes: procedureDe(d, cat).caracteristiques.points }, fixe: base, ...reste };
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
    (procedureDe(d, cat).caracteristiques.methodes[d.charMode === 'reassigne' ? 'reassigne' : 'tire'].px ? { genre: 'gain', gain: gainDesCaracteristiques(apresLeGeste(d, relancer, cat), cat) } : null);
  /** Le sujet du compteur de la réserve `champ` : elle, et la part de l'espèce en Destin et Résilience. */
  const reserve = (champ: 'fate' | 'resilience'): SujetDuChoix => ({ genre: 'reserves', champ, espece: sp && reserves ? { nom: famille(sp), destin: reserves.fate, resilience: reserves.resilience } : null });
  return [
    choix('methode', { genre: 'page', quoi: 'methode' }, METHODES.map((m): OptionDeCreation => ({ genre: 'methode', methode: m, points: pointsARepartir(d, cat).total, gain: gainDeLaMethode(d, m, cat), geste: geste('methode', m), choisie: d.charMode === m, refus: null }))),
    ...(d.charMode === 'repartition' ? []
      : [paires.length ? gesteDe('tirage', relancer, gainDeLaRelance()) : gesteDe('tirage', geste('tirerLesCaracteristiques'))]),
    ...(sp ? [valeur('carac/mouvement', { genre: 'mouvement', n: sp.movement, espece: famille(sp) }, desc('mouvement'))] : []),
    ...CHAR_KEYS.map(carac),
    ...(sp ? [valeur('carac/blessure', { genre: 'blessures', get n() { return d.charMode === 'repartition' || paires.length ? effectiveMaxWounds(apercuDuHeros(d, cat), cat) : null; } }, desc('blessure'))] : []),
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
export function varianteChoisie(d: CreatorDraft, cat: Catalogue): ReturnType<typeof variantesOffertes>[number] | undefined {
  const v = d.variante;
  return v ? variantesOffertes(d, cat).find((o) => cleDuTrait(o) === v.facultatif) : undefined;
}

/** 1bis) La variante d'espèce : le tirage, aucune, puis chaque Facultatif offert (`variantesOffertes`), le Trait choisi
 *  en vue et sa description. LDB 76 l.45 ; #6003 */
export function pageDeLaVariante(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const sp = draftSpecies(d, cat);
  const choisie = varianteChoisie(d, cat);
  return [
    gesteDe('tirage', geste('tirerUneVariante')),
    choix('variante', { genre: 'page', quoi: 'variante' }, [
      { ...nomme(t('crea.vue.aucuneVariante'), geste('variante', null), d.variante === null), icone: 'interface/interdit' },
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

/** Le signe astral `signe` en vue : son nom ; sa constellation, celle de sa rangée (`rangeeDuSigne`) ; les attributs de départ que ses `charMod` ajustent. ADE II 18 l.9-36 */
function signeEnVue(signe: EntreeDuDataset<'stars'>, cat: Catalogue): Extract<DonneeDeValeur, { genre: 'signe' }> {
  const { signe: constellation } = rangeeDuSigne(signe, cat);
  return {
    genre: 'signe', id: signe.id, nom: dataLabel(signe.label), renvoi: renvoyable('stars', signe.id, signe.label, cat).renvoi, constellation: constellation ? dataLabel(constellation) : null,
    attributs: (signe.ops ?? []).flatMap((op) => (op.op === 'charMod' ? [{ cle: op.characteristic, mod: montantDeNaissance(op) }] : [])),
  };
}

/** 3bis) Le signe astral (ADE II 17-20) : le tirage, puis le signe à sa plage au dé du tableau (ADE II 18 l.15-36) ;
 *  l'ascendant et les demeures célestes. */
export function pageDuSigne(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
  const signe = entreeDe('stars', d.star, cat);
  const de = starDie(cat);
  const tire = entreeDe('stars', d.starRoll, cat);
  const gain = procedureDe(d, cat).signeAstral ?? {};
  const leSigne = (s: EntreeDuDataset<'stars'>): EntreeEnVue => ({ donnee: signeEnVue(s, cat), desc: rangeeDuSigne(s, cat).desc ?? null });
  return [
    d.starRollValue === undefined
      ? gesteDe('tirage', geste('tirerLeSigne'), { genre: 'tirage', de, gain })
      : jet('tirage', { tirage: 'signe', de, jet: d.starRollValue, signe: tire ? { id: tire.id, nom: dataLabel(tire.label) } : null, gain, tables: tablesDesVariantes(d.starRollValue, d.starRoll, cat) }),
    choix('signe', { genre: 'page', quoi: 'signe' }, signesAuChoix(cat).map((s) => {
      const g = geste('signe', s.id);
      return { ...nomme(dataLabel(s.label), g, s.id === d.star, null, renvoyable('stars', s.id, s.label, cat).renvoi), gain: { px: starXp(apresLeGeste(d, g, cat), cat) }, plage: { de, min: s.min, max: s.max }, ...presenteeDe('stars', s.id, cat), vue: leSigne(s) };
    })),
    ...(signe ? [enValeur('signeChoisi', leSigne(signe))] : []),
    ...utilisationsOctroyees(d, cat).flatMap(({ adresse, ref }) => (deFamille(adresse, 'signe') ? [choixDUtilisation(adresse, ref.id, poolDuJoker('talent', ref, cat), d.specChoices[adresse], 'utilisationOctroyee', cat)] : [])),
    ...astrologieDe(d, cat),
    ...gains({ px: starXp(d, cat) }),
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
export function pageDesCompetencesDeRace(d: CreatorDraft, cat: Catalogue): RubriqueDeCreation[] {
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
              poolDuJoker('skill', ref, cat).filter(libreDEspece(sp!, ref, autres, cat)).map((s) => ({ ...nomme(specLabel('skills', ref.id, s, cat), geste('specialiteDEspece', ref, s), retenue.spec === s), ...presenteeDeLaRef('skills', { id: ref.id, spec: s }, cat) })))]
          : []),
      ];
    }),
  ];
}

/** La Compétence `c` et son compteur, puis, tenue d'un joker `ouverte`, le choix de sa spécialisation que `poser` écrit. */
function competenceEtSaSpecialite(
  d: CreatorDraft, c: ReturnType<typeof careerSkillEntries>[number], compte: Compteur, cles: { competence: string; specialite: string },
  { ouverte, enVue, tenue, poser }: { ouverte: boolean; enVue: ReturnType<typeof competencesEnVue>; tenue: string | undefined; poser: (spec: string) => GesteDuBrouillon }, cat: Catalogue,
): RubriqueDeCreation[] {
  const designee = c.designee ?? c.ref;
  const nom = c.designee ? refLabel('skills', c.designee, undefined, cat) : advancementLabel('skills', c.ref, cat);
  return [
    compteur(d, compte, cles.competence, { genre: 'competence', id: designee.id, ...specDe(designee.spec), nom, get competence() { return enVue(c.designee ?? (c.ref.choix == null ? c.ref : null), designee, nom); } }, null, cat, descDeLaCompetence(designee.id, cat) ?? undefined),
    ...(c.ref.choix != null && ouverte
      ? [choix(cles.specialite, { genre: 'specialite', competence: { id: c.ref.id, nom: refLabel('skills', { id: c.ref.id }, undefined, cat) } },
          poolDuJoker('skill', c.ref, cat).filter(c.libre).map((spec) => ({ ...nomme(specLabel('skills', c.ref.id, spec, cat), poser(spec), tenue === spec), ...presenteeDeLaRef('skills', { id: c.ref.id, spec }, cat) })))]
      : []),
  ];
}

/** 4b) Les Compétences de carrière (LDB 06 l.219) : 40 Augmentations, 10 au plus par Compétence, la spécialisation
 *  d'un joker augmenté. */
export function pageDesCompetencesDeCarriere(d: CreatorDraft, contexte: ContexteDeCreation, cat: Catalogue): RubriqueDeCreation[] {
  const { plafondAvecLEspece } = procedureDe(d, cat).competencesDeCarriere;
  const enVue = competencesEnVue(d, nomDuNiveau(d, cat), [], cat, plafondAvecLEspece ? null : Math.max(...PALIERS));
  return [
    gesteDe('defaut', geste('competencesDeCarriere')),
    ...careerSkillEntries(d, cat).flatMap((c) => competenceEtSaSpecialite(d, c, { genre: 'competence', cle: c.cle }, { competence: `competence/${c.adresse}`, specialite: `specialite/${c.adresse}` }, {
      ouverte: contexte.choixComplets || (d.skillAdvances[c.cle] ?? 0) > 0, enVue, tenue: d.specChoices[c.adresse], poser: (spec) => geste('specialiteDeCarriere', c.adresse, spec),
    }, cat)),
  ];
}
