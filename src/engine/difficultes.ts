/** Les difficultés, les caractéristiques et ce qu’un Test demande. */
import type { CibleNommee } from '../data/schemas/grammaire/cibleDesignee';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import type { DiceSpec } from './dice';
import type { ReachId } from './items/arme';
import type { CibleEnVue, ModProvenance } from './ruleRefs';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { NightStakeId } from '../data/index';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { Coeur } from './modeleDeProgression';
import { POLITIQUES_DU_COEUR, type PolitiqueDuCoeur } from './politiqueDuCoeur';
import { type MetaDeLEntretien } from './metaDeLEntretien';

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
/** L'id d'une Caractéristique, parmi `CHAR_KEYS`. */
export type CharKey = (typeof CHAR_KEYS)[number];
/** `k` est-il l'une des 10 Caractéristiques (`CHAR_KEYS`) ? */
export const estCharKey = (k: string): k is CharKey => (CHAR_KEYS as readonly string[]).includes(k);

// Libellés FR dérivés du catalogue i18n (source unique des textes — plan évacué → #320).
/** Le libellé de chaque Caractéristique. */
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
/** La forme d'un corps en jeu : celle d'un personnage, ou celle d'une chose qui combat ou se vise. */
export type BodyShape = FormeDePersonnage | 'vehicule' | 'structure' | 'engin' | 'objet' | 'army';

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

/** UN modificateur ÉTIQUETÉ du DR d'un Test (« Visée +1 DR ») : le pendant de `ModLine`, compté au DR du jet, jamais à
 *  sa valeur. CRB 024 l.58-75 */
export interface LigneDeDR extends Omit<ModLine, 'value'> {
  dr: number;
  /** Les dés qui remplacent `dr` quand un des deux dés du Test montre `contient` ; `tombe` : leur total, au d100 `roll` qui
   *  les a fait lancer (`lignesAuDe`). EDO 21 l.25 */
  auDe?: { contient: number; dr: DiceSpec; tombe?: { roll: number; dr: number } };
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
/** Une Difficulté qu'un couvert donne au tir, parmi `COUVERT_DIFFICULTES`. */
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
 *  `jeuDeDes` LDB 10 l.755 ; `attrait` LDB 10 l.84 ; `terrainDifficile` LDB 10 l.115 ; `contorsion` LDB 10 l.245 ; `soulever` LDB 10 l.267 ; `escroquerie` LDB 10 l.415 ; `accent` LDB 10 l.575 ; `vueDeTous` LDB 10 l.609 ; `lecturePressee` LDB 10 l.630 ; `lectureLabiale` LDB 10 l.655 ; `fete` LDB 10 l.828 ; `monnaies` LDB 10 l.844 ; `solSacre` LDB 11 l.182 ; `batirUnAbri` DPG 21 l.81-85 ; `memoire` DPG 21 l.129-137. */
export type ContexteDeTest = 'psych' | 'tenirSaPlace' | 'etatBrise' | 'perilDesEaux' | 'enFlammes' | 'bandages' | 'course' | 'saut' | 'chute' | 'premierJourEnMer' | 'tempeteEnMer'
  | 'dechiffrage' | 'detailsPrecis' | 'objetsEloignes' | 'lieuxMagiques' | 'equipage' | 'apaiserLEquipage' | 'endormissement' | 'incantation' | 'incantationBlessante' | 'blesser' | 'dissipation' | 'malediction' | 'poison' | 'toxineAmbiante' | 'toxineSoporifique' | 'contraction' | 'document' | 'contact' | 'etat' | 'froid' | 'chaleur' | 'intrigue' | 'conduite' | 'oppose' | 'mendicite'
  | 'jeuDEsprit' | 'influence' | 'localiser' | 'empetre' | 'frenesie' | 'secondeVue' | 'oppositionDeMelee' | 'desDeuxArmes' | 'tourbillonADeuxArmes' | 'pisteDeBlesse' | 'veracite'
  | 'aLOuie' | 'auToucher' | 'objetEnMetal' | 'reparation' | 'rencontreDExpedition' | 'mensonge' | 'foule' | 'potDeVin' | 'pointeDeVitesse' | 'coutDeRelance' | 'briserUnObjet' | 'faim' | 'soif' | 'marcheForcee' | 'poursuite' | 'fuite' | 'sorcier' | 'artefactMagique' | 'frappeReactive' | 'assommer' | 'jeuDeCartes' | 'embuscade' | 'filature'
  | 'piege' | 'piegeDExpedition' | 'poudreNoire' | 'voyageurs' | 'questionFluviale' | 'particularitesLocales' | 'plaidoirie' | 'plaidoirieEnPublic' | 'deguisement'
  | 'jeuDeDes' | 'attrait' | 'terrainDifficile' | 'contorsion' | 'soulever' | 'escroquerie' | 'accent' | 'vueDeTous' | 'lecturePressee' | 'lectureLabiale' | 'fete' | 'monnaies' | 'solSacre' | 'batirUnAbri' | 'memoire' | Amateur;

/** Ce qu'une ligne « Tests » de Talent lit d'un Test hors de son contexte (`circonstanceTenue`). LDB 10 l.28, l.76, l.164, l.220, l.477, l.901, l.964 ; LDB 11 l.93 */
export type CirconstanceDuTest = 'defense' | 'charge' | 'auContact' | 'attaqueSupplementaire' | 'tirRapide' | 'viseLaTete' | 'armeDEquipe' | 'enSelle' | 'testEtendu' | 'pareAuBouclier' | 'porteeLointaine';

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
 *  consomment tel quel (`stakeFormSchema`, `src/data/schemas/grammaire/valeurs/enjeu.ts`). */
export const STAKE_FORMS = ['verbatim', 'descripteur'] as const;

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
  meta?: MetaDeLEntretien;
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
