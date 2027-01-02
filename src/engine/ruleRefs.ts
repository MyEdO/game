/**
 * RULE_REF — où vit la RÈGLE derrière un modificateur de jet, en ids STABLES.
 *
 * La référence est une propriété de la RÈGLE, pas du site qui pousse la `ModLine` : deux
 * producteurs de la même règle (« Main secondaire » en attaque et en Parade) consomment la MÊME
 * entrée. Module FEUILLE du moteur : aucun couplage UI — l'affichage résout `{category, id}` au
 * Codex.
 *
 * La garde `src/engine/rule-refs.test.ts` refuse un producteur de `ModLine` SANS `ref`.
 */
import { gelerLaConstante } from '../lib/gelerProfond';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { RenvoiCodex, RenvoiCodexSansEspace } from '../data/schemas/grammaire/ref';

/** Cible Codex en ids STABLES : `category` = clé de catégorie du registre, `id` = id de l'entrée. */
export interface CodexTarget {
  category: string;
  id: string;
  /** Le groupe ignore que c'est elle qui joue : l'affichage la tait (`cibleEnVue`, `libelleDeLaCible`). ADE II 21 l.41-52 */
  tue?: true;
}

/** La cible que montre l'affichage (`cibleEnVue`), dont rien n'est tu : une `CodexTarget` n'en est pas une. */
export type CibleEnVue = Omit<CodexTarget, 'tue'> & { tue?: never };

/** La source ou la cible `ref`, que l'affichage tait quand `tu`. */
export const tuSi = <R extends object>(tu: boolean, ref: R): R & { tue?: true } => (tu ? { ...ref, tue: true } : ref);

/**
 * Provenance STRUCTURÉE d'un modificateur : QUI l'octroie, en identité stable.
 *
 * `id` seul suffit — le NOM se résout au RENDU, jamais au producteur : un
 * résolveur passé de site en site s'oublie au premier site suivant, et l'écran affiche alors l'id
 * brut (recette B3a). `label` n'est renseigné que par une provenance qui n'a PAS
 * d'identité dans l'état (source hors combattants). `category` complète le lien Codex quand elle
 * existe : un membre du groupe n'en a aucune à ce jour (#1107).
 */
export interface ModProvenance {
  /** Nom d'AFFICHAGE — omis quand `id` suffit à le résoudre au rendu. */
  label?: string;
  category?: string;
  id?: string;
}

/** Les règles dont la référence Codex est établie. Ajouter une règle = ajouter SA clé ici. */
export type RuleId =
  | 'viser'
  | 'viser-une-localisation'
  | 'main-secondaire'
  | 'retenue-du-gantelet-verrouille'
  | 'combat-deux-armes'
  | 'tirer-dans-le-tas'
  | 'tir-en-mouvement'
  | 'tir-en-vol'
  | 'tir-indirect'
  | 'sur-la-defensive'
  | 'empoignade'
  /** Charge : le Mouvement qui ouvre un corps à corps (`LDB 15 l.35-37`). */
  | 'charger'
  /** Désengagement : quitter un Engagement (`LDB 15 l.45-49`, `CRB 035 l.43-51`). */
  | 'desengagement'
  /** AA 84 l.29-39 */
  | 'depenses-d-avantage'
  /** AA 84 l.89 */
  | 'charge-en-avantage-de-groupe'
  | 'soutien'
  | 'sombre-pacte'
  | 'chance'
  | 'initiative'
  | 'benediction-de-chance'
  | 'determination'
  | 'avantage'
  | 'amputation'
  | 'maladresse-tableau-des-oups'
  | 'portee-d-une-arme'
  | 'allonge-longueur-d-arme'
  | 'taille-modificateurs-en-combat'
  | 'defense-contre-les-grosses-creatures'
  | 'taille-cible-au-tir'
  | 'superiorite-numerique'
  | 'attaque-de-flanc-ou-de-dos'
  | 'fuite'
  | 'cible-en-contrebas'
  | 'tir-dans-un-combat-au-corps-a-corps'
  | 'adversaire-invisible'
  | 'cible-dissimulee'
  | 'cible-sous-couverture'
  | 'climat-extreme'
  | 'tir-sous-la-pluie'
  | 'tir-sous-la-pluie-diluvienne'
  /** Lustria 83 l.48, l.52 */
  | 'tirer-dans-les-vapeurs'
  | 'attaquer-sous-les-averses'
  | 'neige-eau-terrain-difficile'
  | 'espace-clos'
  | 'allure-forcee-attelage'
  | 'combat-monte'
  | 'esquive-montee'
  | 'equipe-incomplete-machine-de-guerre'
  | 'servants-manquants'
  | 'embuscade-de-hors-la-loi'
  | 'nacelle-instable'
  | 'possession-pas-a-sa-taille'
  | 'tests-opposes'
  | 'rapide'
  | 'commandant-d-equipe'
  /** CRB 021 l.63 */
  | 'battement'
  | 'exposition'
  | 'faim-et-soif'
  | 'encombrement'
  | 'combiner-les-difficultes'
  | 'difficulte-et-modificateurs-du-personnage'
  | 'navigation-derive'
  | 'navigation-greement'
  | 'navigation-chavirage'
  | 'apprentissage-particulier'
  | 'plan-de-l-invention'
  | 'propriete-inconnue'
  /** Modificateurs d'exposition aux maladies transmises par l'eau (`MSRC 53-56`). */
  | 'exposition-hydrique'
  /** Précipitations de la Mer des Griffes, qui modulent les Tests en mer (`MDG 63`). */
  | 'navigation-maritime'
  | 'echouer-en-mer'
  | 'salissures-navire'
  | 'navigation-echouage'
  | 'lieu-de-l-entretien-du-navire'
  /** ADE II 27 l.41-42 */
  | 'cout-de-la-guerre'
  /** AA 21 l.261-263 ; ADE II 27 l.42 */
  | 'affamer-une-place'
  /** VDM 72 l.19 ; CRB 099 l.9 */
  | 'objet-d-un-autre-domaine'
  /** DSLF 060 l.49-51 */
  | 'bras-de-fer-en-ville'
  | 'statut'
  /** Métier (Charpentier) au lieu de Métier (Constructeur de navires) pour réparer un navire (`MDG 69 l.5`). */
  | 'reparer-les-navires'
  /** MSRC 30 l.5-7 */
  | 'reparer-des-bateaux'
  /** LDB 22 l.5 */
  | 'evenements-d-intermede'
  /** LDB 46 l.153-155 ; CRB 070 l.143 */
  | 'repousser-les-vents'
  /** SWC 05 l.31-43 */
  | 'conduite-de-coque'
  /** SWC 05 l.153-157 */
  | 'plate-forme-de-combat'
  /** EW 20 l.54 */
  | 'plate-forme-d-un-tank';

/**
 * Les règles CHIFFRÉES et les rangées que le moteur lit de leur fiche (`regles.json`, champ `rangees`) :
 * la valeur, la famille et le libellé de leur `ModLine` sont de la DONNÉE, que seul `ligneDeRegle`
 * (`src/engine/reglesChiffrees.ts`) transforme en ligne. Elles n'ont donc pas d'entrée `RULE_REF` : une
 * ligne qui l'écrirait à la main ne compile pas. #1173
 */
export const RANGEES_DE_REGLE = {
  exposition: ['sans-armure', 'couchage'],
  'faim-et-soif': ['test-suivant'],
  viser: ['viser'],
  'viser-une-localisation': ['localisation', 'vehicule-en-marche'],
  'superiorite-numerique': ['deux-contre-un', 'trois-contre-un', 'encercle'],
  'tirer-dans-le-tas': ['petit-groupe', 'groupe-important', 'foule', 'groupe'],
  'sur-la-defensive': ['sur-la-defensive'],
  'attaque-de-flanc-ou-de-dos': ['flanc-ou-dos'],
  fuite: ['dos-tourne'],
  'tir-en-mouvement': ['tir-en-mouvement'],
  'tir-en-vol': ['tir-en-vol'],
  'tir-indirect': ['cible-hors-de-vue'],
  'tir-dans-un-combat-au-corps-a-corps': ['tir-dans-la-melee'],
  'cible-en-contrebas': ['en-contrebas', 'en-hauteur'],
  'combat-monte': ['cible-plus-petite', 'cibler-le-cavalier', 'monture-non-dressee'],
  'esquive-montee': ['esquive-montee'],
  'possession-pas-a-sa-taille': ['possession-pas-a-sa-taille'],
  'adversaire-invisible': ['reperer'],
  'cible-dissimulee': ['penombre', 'noir', 'combat-rapproche-dans-le-noir', 'regard-dans-le-noir', 'obscurite', 'invisible'],
  'climat-extreme': ['climat-extreme'],
  'tir-sous-la-pluie': ['pluie'],
  'tir-sous-la-pluie-diluvienne': ['pluie-diluvienne'],
  'tirer-dans-les-vapeurs': ['vapeurs-persistantes'],
  'attaquer-sous-les-averses': ['averses'],
  'cible-sous-couverture': ['imparfaite', 'moyenne', 'totale', 'couvert-ou-a-terre'],
  'taille-cible-au-tir': ['minuscule', 'tresPetite', 'petite', 'moyenne', 'grande', 'enorme', 'monstrueuse', 'plus-grand', 'monstrueux', 'plus-petit'],
  'neige-eau-terrain-difficile': ['profond', 'boue', 'esquive-en-terrain-profond'],
  'espace-clos': ['allonge-moyenne', 'allonge-superieure', 'parade-allonge-superieure'],
  empoignade: ['avantage-le-plus-faible', 'avantage-le-plus-fort'],
  'portee-d-une-arme': ['bout-portant', 'courte', 'moyenne', 'longue', 'extreme'],
  'main-secondaire': ['main-secondaire', 'parade-main-secondaire'],
  'retenue-du-gantelet-verrouille': ['retenue'],
  'taille-modificateurs-en-combat': ['plus-petit'],
  'defense-contre-les-grosses-creatures': ['ecart-1', 'ecart-2', 'ecart-3', 'ecart-4', 'ecart-5', 'ecart-6'],
  'allonge-longueur-d-arme': ['arme-plus-longue', 'parade-arme-plus-longue'],
  'equipe-incomplete-machine-de-guerre': ['equipe-incomplete'],
  'servants-manquants': ['par-servant'],
  'embuscade-de-hors-la-loi': ['reperage'],
  'nacelle-instable': ['tir'],
  avantage: ['par-point'],
  soutien: ['aide'],
  desengagement: ['en-surnombre'],
  'depenses-d-avantage': ['effort-supplementaire'],
  'charge-en-avantage-de-groupe': ['premier-test-de-corps-a-corps'],
  encombrement: ['resister-a-l-extenue'],
  'allure-forcee-attelage': ['par-km'],
  'conduite-de-coque': ['pas', 'trot', 'petit-galop', 'galop', 'ventre-a-terre'],
  'plate-forme-de-combat': ['cible-plus-petite'],
  'plate-forme-d-un-tank': ['arme-longue'],
  'lieu-de-l-entretien-du-navire': ['en-mer', 'chantier-specialise'],
  'cout-de-la-guerre': ['demi-solde', 'solde-impayee'],
  'affamer-une-place': ['vivres-epuises', 'garnison-affamee'],
  'repousser-les-vents': ['tenue-inappropriee'],
  'objet-d-un-autre-domaine': ['domaine-non-pratique'],
  'bras-de-fer-en-ville': ['plus-nombreux', 'deux-fois-plus-nombreux'],
  statut: [
    'mendicite', 'charme-au-dessus', 'charme-au-dessous', 'standing-au-dessus', 'standing-au-dessous', 'intimidation-au-dessus', 'ragot-autre-echelon',
    'commandement-deux-echelons', 'commandement-un-echelon', 'commandement-au-dessus', 'intimidation-or', 'deux-echelons', 'un-echelon',
  ],
} as const satisfies Partial<Record<RuleId & IdsParEspace['regles.json'], readonly string[]>>;

/** La règle dont les rangées se lisent face à un interlocuteur, chacune pour ses Compétences (`modificateursDeStatut`,
 *  `engine/skills.ts`). LDB 08 l.57-83 ; CRB 028 l.78-82 */
export const REGLE_DU_STATUT = 'statut' satisfies keyof typeof RANGEES_DE_REGLE;

/** La règle qui fixe ce qu'on paie à qui l'on engage. LDB 75 l.5-7 */
export const REGLE_DES_GAGES = 'mercenaires' satisfies IdsParEspace['regles.json'];

/** La table d'accueil de la règle : les Traits des gens d'un établissement envers un visiteur, par écart de Statut. GMB 33 l.23-29 */
export const TABLE_D_ACCUEIL = 'accueil-selon-le-statut' satisfies IdsParEspace['tables.json'];

/** Le Talent dont la spécialisation est l'étiquette d'un établissement (`PlaceService.savoirVivre`). GMB 33 l.23-25 */
export const TALENT_D_ETIQUETTE = 'savoir-vivre' satisfies IdsParEspace['talents.json'];

/** Le nom d'une règle dont les rangées chiffrées sont référencées. */
export type RegleChiffree = keyof typeof RANGEES_DE_REGLE;
/** Une rangée de la règle chiffrée `R`. */
export type RangeeDe<R extends RegleChiffree> = (typeof RANGEES_DE_REGLE)[R][number];

/** Une règle chiffrée à une seule rangée : celle qu'une donnée nomme par `ref('regle')` pour en émettre la ligne. */
export const estRegleAUneRangee = (id: string): id is RegleChiffree =>
  id in RANGEES_DE_REGLE && RANGEES_DE_REGLE[id as RegleChiffree].length === 1;

/**
 * Les règles qui NOMMENT un Test et ses clés, que le moteur lit de leur fiche (`regles.json`, champ
 * `tests`) par `testDeRegle` (`src/engine/reglesChiffrees.ts`) : aucun site n'écrit sa compétence, sa
 * Difficulté ni son libellé — ni l'ouvreur, ni le jet, ni l'écran qui l'annonce ou le propose. Seule
 * substitution de site : la compétence du cavalier (`chevaucher`, `src/noyau/mount.ts`,
 * LDB 14 l.177). Clés = ids des fiches : la SITUATION que le Test tranche, jamais sa compétence. #1173
 */
export const TESTS_DE_REGLE = {
  course: ['courir'],
  chute: ['tenter'],
  'tomber-d-une-monture': ['cavalier-surpris', 'cavalier-sonne', 'monture-surprise', 'monture-empetree', 's-accrocher', 'remarquer-la-chute'],
  'calmer-la-monture': ['calmer'],
  'diriger-la-monture': ['diriger'],
  'juger-le-dressage': ['juger'],
  'reperer-un-defaut': ['evaluer', 'metier'],
  'cavalerie-de-choc': ['esquiver'],
  'forcer-la-rame': ['forcer'],
  saut: ['avec-elan', 'sans-elan'],
  'sauter-en-marche': ['meme-allure', 'allure-differente', 'monture-nerveuse', 'monture-montee'],
  'traine-au-sol': ['sortir-son-pied'],
  escalade: ['echelle'],
  'eperonner': ['esquiver'],
  'grimper-sur-un-engin': ['grimper'],
  desengagement: ['poursuivre'],
  fuite: ['touche-en-fuyant'],
  'calme-d-approche': ['se-rapprocher', 'source-se-rapproche'],
  'interruption-de-focalisation': ['maintenir'],
  'garde-de-la-focalisation': ['garder'],
  'influences-corruptrices': ['physique', 'spirituelle'],
  corrompu: ['contenir'],
  'temps-de-voyage': ['marche-forcee'],
  'double-journee': ['tenir'],
  'bras-de-fer-en-ville': ['initier', 'tenir-tete'],
  'cout-de-la-guerre': ['retenir'],
  'affamer-une-place': ['retenir', 'sommer', 'tenir-bon'],
  'peser-sur-un-conseil': ['charme', 'intimidation', 'subornation', 'mensonge'],
  'parler-en-public': ['conseil'],
  'chasse-a-l-homme': ['sommer', 'sommer-sous-termes-favorables', 'refuser-de-se-rendre', 'poursuivre', 'fuir'],
  'prisonniers-de-guerre': ['enroler', 'refuser'],
  'loyaute-des-chefs': ['suivre', 'parler'],
  'compagnies-franches': ['commander', 'defier'],
  diplomatie: ['negocier'],
  'embuscade-de-hors-la-loi': ['reperer', 'guetter', 'barrer', 'eviter-en-selle', 'eviter-en-voiture'],
  'eclaireurs-en-campagne': ['approcher', 'observer'],
  'suivre-une-bande': ['pister', 'se-cacher'],
  detroussement: ['menacer', 'tenir-bon'],
  poursuite: ['a-pied', 'en-selle', 'a-l-attelage'],
  'guerison-des-blessures': ['aide-medicale', 'recuperer', 'traiter-l-infection', 'plaie-ouverte', 'infection', 'infection-purulente'],
  'blessures-critiques': ['chirurgie', 'reeducation', 'infection-apres-chirurgie'],
  trauma: ['cauchemars', 'ambition-aneantie'],
  'ignorer-la-peur': ['ignorer'],
  'reperer-les-vents': ['reperer'],
  'intimider-en-combat': ['un-groupe'],
  'lieu-de-l-entretien-du-navire': ['reparer-un-critique'],
  'prevenir-le-scorbut': ['a-la-soupe-de-chou'],
  'traitement-des-maladies': ['protection-du-soignant'],
  'creation-d-artefact': ['enchanter', 'achever-la-magie', 'achever-l-ouvrage'],
  serrures: ['loquet', 'classique', 'securisee', 'coffre', 'blindee'],
  'sort-de-contact': ['toucher'],
} as const satisfies Partial<Record<IdsParEspace['regles.json'], readonly string[]>>;

/** Le nom d'une règle dont les Tests sont référencés. */
export type RegleATest = keyof typeof TESTS_DE_REGLE;
/** Un Test de la règle `R`. */
export type TestDe<R extends RegleATest> = (typeof TESTS_DE_REGLE)[R][number];

/** La fiche Codex de chaque règle NON chiffrée, en ids STABLES. Les producteurs de `ModLine` la
 *  consomment (`RULE_REF.charger`), l'affichage la résout en chip cliquable — jamais un
 *  `{category, id}` recopié au site de push. Chaque renvoi est typé par l'espace de sa catégorie
 *  (`RenvoiCodex`) : un id hors catalogue ne compile pas. */
export const RULE_REF: Record<Exclude<RuleId, RegleChiffree>, CibleEnVue> = gelerLaConstante({
  'combat-deux-armes': { category: 'regles', id: 'combat-deux-armes' },
  charger: { category: 'regles', id: 'charger' },
  'sombre-pacte': { category: 'regles', id: 'sombre-pacte' },
  chance: { category: 'characteristics', id: 'chance' },
  initiative: { category: 'characteristics', id: 'initiative' },
  'benediction-de-chance': { category: 'spells', id: 'benediction-de-chance' },
  determination: { category: 'characteristics', id: 'determination' },
  amputation: { category: 'regles', id: 'amputation' },
  'maladresse-tableau-des-oups': { category: 'regles', id: 'maladresse-tableau-des-oups' },
  'tests-opposes': { category: 'regles', id: 'tests-opposes' },
  rapide: { category: 'qualities', id: 'rapide' },
  'commandant-d-equipe': { category: 'talents', id: 'commandant-d-equipe' },
  battement: { category: 'talents', id: 'battement' },
  'combiner-les-difficultes': { category: 'regles', id: 'combiner-les-difficultes' },
  'difficulte-et-modificateurs-du-personnage': { category: 'regles', id: 'difficulte-et-modificateurs-du-personnage' },
  'navigation-derive': { category: 'regles', id: 'navigation-derive' },
  'navigation-greement': { category: 'regles', id: 'navigation-greement' },
  'navigation-chavirage': { category: 'regles', id: 'navigation-chavirage' },
  'apprentissage-particulier': { category: 'activities', id: 'learn' },
  'plan-de-l-invention': { category: 'activities', id: 'invention-5e' },
  'propriete-inconnue': { category: 'activities', id: 'identify' },
  'exposition-hydrique': { category: 'regles', id: 'exposition-hydrique' },
  'navigation-maritime': { category: 'seaNavigation', id: 'sea-navigation' },
  'echouer-en-mer': { category: 'seaPerils', id: 'sea-perils' },
  'salissures-navire': { category: 'regles', id: 'salissures-navire' },
  'navigation-echouage': { category: 'regles', id: 'navigation-echouage' },
  'reparer-les-navires': { category: 'regles', id: 'reparer-les-navires' },
  'reparer-des-bateaux': { category: 'regles', id: 'reparer-des-bateaux' },
  'evenements-d-intermede': { category: 'regles', id: 'evenements-d-intermede' },
} satisfies Record<Exclude<RuleId, RegleChiffree>, RenvoiCodex | RenvoiCodexSansEspace>); // #2097
