import { listeSansCle } from './liste-sans-cle';
import { nommerChamps, nommerNoeud, metaDesChamps, type MetaDesChamps, type NomDeNoeud } from './meta';
import { tableTotale } from '../../../lib/tableTotale';
import type { Dir8 } from '../../../geometry/dir8';
import type { Formula, FormuleAuDR, FormuleLiee, FormuleSansTirage } from '../../../engine/ops';
import type { Equipe } from '../../../engine/relations';
import { texteDeLaFaute } from '../../../engine/fauteDeDonnee';
import { refusDuTermeDeBareme, type PosteDeRecompense } from '../../../engine/modeleDeProgression';
import { z } from 'zod';
import type { MiscastSeverity } from '../../../engine/miscast';
import type { SLTier } from '../../../engine/tests';
import { ECHELONS_DE_STATUT, libelleDEchelon, type Money, type Status } from '../../../engine/money';
import { formatDice, totalDuDe, type DiceSpec } from '../../../engine/dice';
import { deDeLaTableTiree, facesDuDe, type DeDeTable, type PorteurDeDe } from '../../../engine/tables';
import { messageDApparenceDObjet } from '../catalogue/apparences';
import { estObjet } from '../../../lib/objet.mjs';
import { structureDuDomaine } from './interne/domaine';
import { refusDeSvg } from './svg';
import type { TrappingData, TrappingResolver } from '../trappings.types';
import {
  type Amateur,
  type ConditionUnlock,
  type ContexteDeTest,
  type Availability,
  type TestedAvailability,
  CHAR_LABELS,
  COUVERT_DIFFICULTES,
  DIFFICULTY_NAMES,
  HIT_LOCATION_LABELS,
  LOCALISATIONS_DE_COUP,
  REACH_LABELS,
  REACH_VARIABLE,
  STAKE_FORMS,
} from '../../../engine/types';
import type { Slot } from '../../../lib/palette';
import type { Sexe as SexeDApparence } from '../../../lib/sexe';
import { ARCADES_MARQUEES, JOUES_CREUSES, NEZ_FORT, VISAGE_INVERSE, VISAGE_LONG, type FormeDeTete } from '../../../lib/formesDeTete';
import {
  affinerAvecCatalogues,
  raffinementDeCatalogue,
  ref,
  refOuSpec,
  idDe,
  recordDIds,
  refs,
  refTypee,
  type PorteeLocale,
  type RefTypee,
  type TypeEntite,
} from './ref';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../catalogue/catalogue';
import { TESTS_DE_REGLE } from '../../../engine/ruleRefs';
import { controlerSousPortee, listeCle } from './collection-cle';
import { CIBLE_D_APPARTENANCE, INSTANCIABLE_PAR_ID, RACINE_D_APPARENCE } from './sousListes';
import { ecartsDeCouverture } from './ecarts-de-couverture';
import { libelleDeValeur } from './meta';
import { descendre } from './descente';
import { marquerProduit, produitDe } from './interne/produits';
import { LIBELLES_DES_ICONES } from '../icons';
import { LIBELLES_DES_COUCHES } from '../paysages/index';
import { libellesDesMotifs } from '../motifs';
import { MAX_FRAGMENTS, estGraphieDeChapitre } from '../source/decoupe';
/**
 * VALEURS de la grammaire de document (#1466 L1a) — les types de VALEUR partagés par tout document
 * de l'application : source, dés, formule, difficulté, caractéristique, localisation, apparence,
 * variante réglée, recette de détail. Aucune dépendance à la MÉCANIQUE : sous la grammaire, ce
 * fichier ne compose que la RÉFÉRENCE (`refOuSpec`).
 */


export { ecartsDeCouverture };

export const blocageDeLivraison = nommerChamps(z.strictObject({ ticket: z.string(), raison: z.string() }), {
  ticket: { label: 'ticket' }, raison: { label: 'raison' },
});

/**
 * ENUM NOMMÉ (#1694) — la FABRIQUE d'un univers fermé dont chaque valeur porte son libellé FR SUR LE
 * NŒUD, à sa déclaration : `z.enum(Object.keys(valeurs)).meta({ valeurs })`. Couverture et ORDRE sont
 * vrais PAR CONSTRUCTION (les options SONT les clés de la table), si bien qu'aucun contrôle externe
 * n'a à les vérifier, et qu'un site d'affichage lit le libellé par `libelleDeValeur(noeud, v)`
 * (`grammaire/meta.ts`) au lieu de tenir sa propre table par valeur.
 *
 * Le porteur est le NŒUD, jamais la clé de premier niveau : un enum niché (`[].outcomes[].on`) ou
 * partagé entre defs (`actorRefSchema`) se nomme UNE fois, ici, comme un champ de racine.
 *
 * Une valeur peut porter, EN PLUS de son libellé, un HINT mécanique (`hints`, même porteur : le nœud) :
 * ce que la règle FAIT quand cette valeur est choisie. Une réf nue, jamais une prose de source
 * (règle stricte 5).
 *
 * `.extract`/`.exclude` sont REFUSÉS sur un enum nommé : zod rend un NOUVEAU nœud dont la
 * `.meta()` est vide (mesuré) — le sous-univers perdrait ses libellés EN SILENCE. Un sous-univers se
 * déclare par son propre `enumNomme`. Le refus posé ci-dessous n'est PAS un verrou par construction :
 * il ne couvre que l'usage DIRECT de l'instance, un clone (`.describe(…)`, `.meta(…)`, `.optional()`)
 * rendant un nœud neuf qui reprend les méthodes de zod. Le verrou est la garde STRUCTURELLE de
 * `valeurs-de-champ.test.ts` : aucun `.extract(`/`.exclude(` sur un enum nommé dans `src/**`.
 */
export function enumNomme<const V extends Readonly<Record<string, string>>>(
  valeurs: V,
  hints?: Partial<Record<Extract<keyof V, string>, string>>,
) {
  type Cle = Extract<keyof V, string>;
  const options = Object.keys(valeurs) as [Cle, ...Cle[]];
  const noeud = z.enum(options).meta({ valeurs, ...(hints ? { hints } : {}) });
  const refuse = (op: string) => (): never => {
    throw new Error(
      `enumNomme : \`.${op}()\` sur un enum NOMMÉ rendrait un nœud SANS ses libellés de valeurs (zod : la meta ne suit pas le sous-enum) — déclarer le sous-univers par son propre \`enumNomme\`.`,
    );
  };
  const site = noeud as unknown as Record<string, unknown>;
  site.extract = refuse('extract');
  site.exclude = refuse('exclude');
  return noeud;
}

/** Un cœur de règles : celui d'une partie (`coeurDeLaPartie`), d'un livre (`books.coeur`), d'une règle optionnelle
 *  (`reglesOptionnelles.coeur`), d'une carrière (`careers.coeur`), d'une Activité (`activities.coeur`) ou d'une variante (`variantWhenSchema`). #1816 #6161
 *  #6168 */
export const coeurSchema = enumNomme({ '4e': '4e édition', '5e': '5e édition' });

/** La polarité d'une Qualité (`qualities.json`), et celle qu'une op fait choisir (`poserDesQualites`). LDB 60 l.9, l.42 */
export const polariteSchema = enumNomme({ atout: 'Atout', defaut: 'Défaut' });

/** La classification écologique d'une scène. LDB 48 l.690 ; CRB 028 l.80 */
export const environnementDeSceneSchema = enumNomme({ rural: 'Rural', urbain: 'Urbain', sauvage: 'Sauvage' });
export type EnvironnementDeScene = z.output<typeof environnementDeSceneSchema>;

/** La famille d'un engin qu'une règle lit (`siege-engines.json` `famille`, op `removeShipPoste`). MDG 12 l.387, l.395 */
export const familleDEnginSchema = enumNomme({ canon: 'Canons', pierrier: 'Pierriers' });
export type FamilleDEngin = z.infer<typeof familleDEnginSchema>;

/** Id d'icône du registre `src/data/schemas/icons/` (`npm run gen`) : un id hors registre se refuse au parse. */
export const idDIconeSchema = enumNomme(LIBELLES_DES_ICONES);

/** Id d'une couche du registre `src/data/schemas/paysages/` (`npm run gen`) : un id hors registre se refuse au parse. */
export const idDeCoucheSchema = enumNomme(LIBELLES_DES_COUCHES);

/** L'accord d'un libellé, son genre et son nombre : ce qui s'accorde à lui à l'écran (« Porté », « Portée »). #6916 */
export const accordSchema = enumNomme({ masculin: 'Masculin', feminin: 'Féminin', masculinPluriel: 'Masculin pluriel', femininPluriel: 'Féminin pluriel' });
export type Accord = z.infer<typeof accordSchema>;

/** Id d'un motif de carte du registre `src/data/schemas/motifs/` (`npm run gen`) qui se POSE seul, semé ou symbole :
 *  celui d'un lieu (`MapPlace.motif`) ou d'une pose du décor (`Pose.motif`) ; un id hors registre ou d'une autre
 *  nature se refuse au parse. */
export const idDeMotifPoseSchema = enumNomme(libellesDesMotifs('seme', 'symbole'));

/** Id d'un motif de carte qui couvre une ZONE du décor (`Zone.motif`) : semé dans son contour, ou aplat découpé par
 *  lui. */
export const idDeMotifDeZoneSchema = enumNomme(libellesDesMotifs('seme', 'aplat'));

/** Id d'un motif de carte TRACÉ le long des points d'un tracé du décor (`Trace.motif`). */
export const idDeMotifDeTraceSchema = enumNomme(libellesDesMotifs('trace'));

/** Id d'un motif de carte qui dessine un MILIEU (`Milieu.motif`) : celui d'une zone ou d'un tracé du décor. */
export const idDeMotifDeMilieuSchema = enumNomme(libellesDesMotifs('seme', 'aplat', 'trace'));

/** Équipe d'un combattant ou d'une armée (`Equipe`, `engine/relations.ts`). */
export const equipeSchema = enumNomme({ allie: 'Allié', ennemi: 'Ennemi' } satisfies Record<Equipe, string>);

/** Taille d'agglomération d'un marché : la colonne de la table de Disponibilité (LDB 59 l.25-34). */
export const settlementSchema = enumNomme({ village: 'village', ville: 'ville', cite: 'cité' });

/** Les méthodes pour trouver de la nourriture : la règle en chiffre le rendement, l'Activité nomme la sienne. LDB 09 l.562-564 ;
 *  CRB 030 l.25, l.27 */
export const methodeDeFourrageSchema = enumNomme({ recherche: 'Recherche de nourriture', chasse: 'Chasse et pêche', piegeage: 'Piégeage' });
export type Settlement = z.output<typeof settlementSchema>;

/** Une lésion dont la convalescence se compte en jours (`Trauma.kind`, membre remis en place). LDB 18 l.120, l.202, l.222 */
export const lesionEnConvalescenceSchema = enumNomme({ fracture: 'fracture', dechirure: 'déchirure', luxation: 'articulation déboîtée' });

/** Contexte de Test d'une source d'inversion (`ContexteDeTest`, LDB 12 l.42). */
export const contexteDeTestSchema = enumNomme({
  psych: 'pour résister à un Trait Psychologique',
  tenirSaPlace: 'pour résister à un déplacement forcé ou à l’État Brisé',
  etatBrise: 'pour résister à l’État Brisé',
  perilDesEaux: 'pour traverser des eaux dangereuses',
  bandages: 'avec des Bandages',
  course: 'pour courir',
  saut: 'pour sauter',
  chute: 'en tombant',
  premierJourEnMer: 'au premier jour en mer',
  tempeteEnMer: 'dans la tempête en mer',
  dechiffrage: 'pour déchiffrer une écriture',
  detailsPrecis: 'pour chercher des détails précis',
  objetsEloignes: 'pour distinguer ce qui est éloigné',
  lieuxMagiques: 'pour localiser un lieu ou un phénomène magique',
  equipage: 'lors d’un Test d’équipage',
  apaiserLEquipage: 'pour fraterniser avec l’équipage de son navire ou l’apaiser',
  endormissement: 'contre ce qui endort',
  incantation: 'pour incanter un Sort',
  amateurDArt: 'face à un amateur d’art',
  amateurDeTheatre: 'face à un amateur de théâtre',
  tourbillonADeuxArmes: 'en tourbillon à deux armes',
  dissipation: 'pour dissiper un Sort',
  poison: 'pour éliminer un poison',
  toxineAmbiante: 'contre une toxine de l’air ou de l’eau',
  toxineSoporifique: 'contre une toxine de l’air qui endort',
  contraction: 'pour éviter de contracter une maladie',
  document: 'face à un document présenté',
  intrigue: 'dans une intrigue',
  contact: 'pour toucher un adversaire',
  /** DPG 34 l.143 */
  oppositionDeMelee: 'pour opposer une attaque de Corps à corps',
  /** LDB 10 l.765 */
  desDeuxArmes: 'en frappant des deux armes',
  etat: 'pour éviter ou retirer un État',
  froid: 'pour résister au froid',
  conduite: 'pour manœuvrer un véhicule attelé',
  chaleur: 'pour résister à la chaleur',
  rencontreDExpedition: 'face à une Rencontre d’expédition',
  oppose: 'dans un Test opposé',
  jeuDEsprit: 'à un jeu d’esprit',
  mendicite: 'en mendiant',
  influence: 'pour résister au Charme ou à l’Intimidation',
  localiser: 'pour localiser quelqu’un',
  empetre: 'pour éviter l’État Empêtré',
  frenesie: 'pour entrer en Frénésie',
  secondeVue: 'pour percevoir la magie par la Seconde vue',
  pisteDeBlesse: 'pour pister quelqu’un qui a été blessé',
  veracite: 'pour convaincre en ne disant que la vérité',
  mensonge: 'pour mentir',
  foule: 'pour parler à une foule',
  potDeVin: 'pour verser un pot-de-vin',
  reparation: 'pour réparer un objet',
  pointeDeVitesse: 'pour pousser un appareil à sa pointe de vitesse',
  coutDeRelance: 'pour payer une relance',
} satisfies Record<ContexteDeTest, string>);

/** L'issue d'un Test. LDB 12 l.11 ; MDG 15 l.274-286 ; HEPG 51 l.197-208 */
export const issueDuTestSchema = enumNomme({ reussite: 'Succès', echec: 'Échec' });

/** Le palier d'un jet (`palierDuJet`, `engine/tests.ts`) : celui qui ouvre une bande, ou que donne l'op `issueDuTest`. */
export const palierDuJetSchema = enumNomme({ minime: 'Minime', normal: 'Normal', impressionnant: 'Impressionnant', stupefiant: 'Stupéfiant' } satisfies Record<SLTier, string>);

/** Contrepartie d'un Test de Sociabilité déclarée par une fiche de PNJ (`Amateur`, ACE 12 l.60-62). */
export const amateurSchema = enumNomme({
  amateurDArt: 'amateur d’art',
  amateurDeTheatre: 'amateur de théâtre',
} satisfies Record<Amateur, string>);

/**
 * Nature d'une Mutation (`Mutation.kind`, `src/engine/corruption.ts`) — UNE déclaration pour les trois
 * nœuds qui portent ce vocabulaire : `mutations.kind` (`defs/mutations.ts`) et les deux capacités de
 * trait `mutationAtSpawn` / `markMutations.first` (`defs/traits.ts`). Un enum = une const nommée : un
 * jumeau redéclaré en `z.enum` rendrait un `select` ANONYME que rien ne suivrait, le stock de
 * `valeurs-de-champ.test.ts` se tenant par VOCABULAIRE.
 */
export const mutationKindSchema = enumNomme({ physique: 'Physique', mentale: 'Mentale' });

/** Le genre d'une arme, d'un Groupe d'arme ou d'une attaque : corps à corps ou à distance (LDB 62). */
export const genreDArmeSchema = enumNomme({ melee: 'Corps à corps', distance: 'À distance' });

/** Qualité d'une chambre et d'un repas (LDB 66 l.5). */
export const qualiteDeReposSchema = enumNomme({ pietre: 'Piètre', normale: 'Normale', grande: 'Grande' });
export type QualiteDeRepos = z.output<typeof qualiteDeReposSchema>;

/** Ce dont parle qui raconte des nouvelles : les places et ceux qui les tiennent, les routes, le travail et les primes. MyEdO/game#7917 */
export const sujetDeNouvelleSchema = enumNomme({ places: 'Les places', routes: 'Les routes', travail: 'Le travail' });
export type SujetDeNouvelle = z.infer<typeof sujetDeNouvelleSchema>;

/** Les rôles d'animation d'ambiance d'une entité de scène. */
export const roleAmbiantSchema = enumNomme({ repas: 'Se nourrit', priere: 'Prie', tapi: 'Se recroqueville', debout: 'Se tient debout', hurlement: 'Hurle' });
export type RoleAmbiant = z.infer<typeof roleAmbiantSchema>;

/** Maniement d'une arme : l'axe d'ANIMATION (prise physique), distinct du Groupe de règles, déclaré par les racines de
 *  `apparences.json` (`defs/apparences.ts`) et lu par `maniementDeLaForme` (`src/noyau/animation.ts`). #3076 */
export const maniementSchema = enumNomme({
  lame1m: 'Lame à une main', escrime: 'Escrime', lourde2m: 'Arme lourde à deux mains', hampe: 'Hampe',
  lance_cav: 'Lance de cavalerie', fleau: 'Fléau', parade: 'Parade', poings: 'Poings',
  arc: 'Arc', arbalete: 'Arbalète', arme_feu: 'Arme à feu', fronde: 'Fronde', jet: 'Jet',
  entraves: 'Entraves', explosif: 'Explosif', cornes: 'Cornes',
});
export type Maniement = z.infer<typeof maniementSchema>;

/** Les libellés des sources de spécialisations d'un objet (`specsSourceDObjetSchema`). */
const LIBELLES_DES_SOURCES_D_OBJET = { arcaneDomains: 'Domaines arcaniques', sorts: 'Sorts', potions: 'Potions', remedes: 'Symptômes soignés par un remède', poisons: 'Poisons', metiers: 'Métiers', lieuxDeLaCarte: 'Routes et régions de la carte du monde', groupesDAppartenance: 'Groupes d’appartenance (hors Groupes relatifs)', creatures: 'Créatures à dépecer', difficulties: 'Difficultés' } as const;

/**
 * Registre d'où DÉRIVE le pool de spécialisations d'une def (`SpecsSource` ;
 * catalogue `SPEC_SOURCES`) — UNE déclaration pour les defs qui portent ce champ
 * (`skills`/`talents`/`traits` ; `trappings`, par `specsSourceDObjetSchema`). La couverture est TOTALE (toutes les clés de
 * `SPEC_SOURCES`, verrouillée par `grammaire/enums-nommes-grammaire.test.ts`) : elle ne peut pas être
 * partielle, les options SONT les clés de la table. `weaponsMelee`/`weaponsRanged` portent le
 * libellé de la catégorie de catalogue que leur `pool()` FILTRE (`trappings.categorie`,
 * `defs/trappings.ts`), seule graphie FR déjà posée sur ce filtre.
 */
export const specsSourceSchema = enumNomme({
  weaponGroupsMelee: 'Groupes d’arme (mêlée)',
  weaponGroupsRanged: 'Groupes d’arme (distance)',
  winds: 'Vents de magie',
  cultBlessings: 'Bénédictions (dieux)',
  cultMiracles: 'Miracles (dieux)',
  cultChaos: 'Magie du Chaos (dieux)',
  seaShanties: 'Chansons de marin',
  careers: 'Carrières',
  ciblesPsy: 'Cibles psychologiques (Groupes, personnes)',
  diseases: 'Maladies',
  sizes: 'Tailles',
  mutations: 'Mutations',
  breathTypes: 'Types de Souffle',
  damageTypes: 'Types de Dégâts (immunité)',
  weaponsMelee: 'Armes de mêlée',
  weaponsRanged: 'Armes à distance',
  exposureLevels: 'Degrés d’Exposition',
  terrainsDElection: 'Terrains d’élection',
  astres: 'Astres (soleil et lunes)',
  runes: 'Runes naines',
  runesMajeures: 'Runes naines maîtresses',
  ...LIBELLES_DES_SOURCES_D_OBJET,
});
/** Les sources de spécialisations d'un objet (`trappings.specsSource`) : un objet de `trappings.json`, que lisent l'axe
 *  `ouvrage` et le Flow de l'Activité, un symptôme que soigne un remède, le poison que combat un antidote, un lieu de la carte du monde, ou le Domaine d'un objet magique, posé à la naissance de l'objet, le Groupe que vise son pouvoir, la créature dont vient une pièce, ou la Difficulté de son Test. VDM 12 l.23, l.48, l.364 ; CRB 097 l.37 ;
 *  ZI 13 l.275, l.549 ; EDOC 08 l.161 ; MDG 15 l.290 ; ADE II 04 l.468 ; LSS 42 l.50 */
export const specsSourceDObjetSchema = enumNomme(LIBELLES_DES_SOURCES_D_OBJET);
/** Registre partagé qui DÉRIVE le pool d'ids d'une `specs[]` (résolu en libellé par `specLabel`, énuméré
 *  par `wildcardSpecs`) — chaque valeur pointe UNE entrée du catalogue `SPEC_SOURCES` (SSOT, fin des
 *  `specs[]` maintenues à la main qui dérivaient) : `weaponGroupsMelee`/`weaponGroupsRanged` (Corps à
 *  corps / Projectiles — ids de `weaponGroups.json` filtrés par `combat`), `winds` (Focalisation —
 *  Domaines à `wind` de `domains.json`, AFFICHE le Vent), `arcaneDomains` (Magie des Arcanes — Domaines
 *  `arcane` de `domains.json`, AFFICHE le Lore), `cultBlessings`/`cultMiracles`/`cultChaos` (Béni /
 *  Invocation / Magie du Chaos — `gods.id` filtrés par `blessings`/`miracles`/`chaosSpells`, AFFICHE le
 *  nom du dieu), `seaShanties` (Chanson de marin — ids de `sea-shanties.json`), `careers` (Identité secrète — ids de `careers.json`). Sources d'ARGUMENT de Trait
 *  (Immunité, Peur, Vulnérabilité, Mutation, Souffle…) : `ciblesPsy` (Cible d'un Trait psy ciblé — un Groupe de `groups.json` ; une scène admet en plus `@id`, un
 *  individu, `refusDuTraitPose` de `grammaire/reference.ts`),
 *  `groupesDAppartenance` (Ennemi de Sans Peur — la sous-liste `CIBLE_D_APPARTENANCE` de `groups.json`),
 *  `diseases` (Maladie — `maladies.json`), `sizes` (catégorie de Taille — `engine/size`), `mutations`
 *  (Mutation — `mutations.json`), `breathTypes` (Type de Souffle — `breath-types.json`), `damageTypes`
 *  (Immunité aux Dégâts — `damage-types.json`, lue par la Condition `has … what:'immunity'`), `weaponsMelee`/
 *  `weaponsRanged` (Arme / À distance, LDB 85 l.33/9 — `arg` = une arme PRÉCISE du catalogue `trappings`
 *  filtrée par `type`, `specsOpen` car ces traits acceptent aussi une attaque naturelle/générique hors
 *  catalogue), `exposureLevels` (Degré de Corruption — vocabulaire `ExposureLevel`), `difficulties`
 *  (Difficulté du Venin — vocabulaire `Difficulty`), `terrainsDElection` (terrain d'un marcheur —
 *  `terrains-d-election.json`). Absent = specs inline (`SpecEntry[]`). */
export type SpecsSource = z.output<typeof specsSourceSchema>;

/** LDB 18 l.192-224 ; RM 48 l.273 */
export const graviteDeFractureSchema = enumNomme({ mineur: 'mineure', majeur: 'majeure' });

/**
 * Sévérité d'un symptôme de Maladie (`SymptomSeverity`, `src/data/index.ts`) — UNE déclaration pour
 * les trois nœuds qui portent ce vocabulaire : `maladies.symptoms[].severity` (`defs/maladies.ts`) et
 * les charges des ops `aggravateSymptom`/`grantSymptom` (`grammaire/mecanique/`).
 */
export const symptomSeveritySchema = enumNomme({ moderee: 'Modérée', grave: 'Grave' });

/** Variante de Cible qu'un type de psychologie CIBLÉ admet (`psychology.json`, `cibles`) : un Groupe
 *  (LDB 21 l.19), un individu (LDB 21 l.75 ; EDOC 11 l.648). Son libellé nomme la variante dans les refus. #3045 */
export const varianteDeCibleSchema = enumNomme({ groupe: 'un Groupe', individu: 'une personne' });
export type VarianteDeCible = z.infer<typeof varianteDeCibleSchema>;

/** PORTÉE d'attaque : celle d'un ASSAILLANT que vise un passif du défenseur (`incomingAttackMod`, `incomingAdvantage`,
 *  `src/engine/ops.ts`), ou celle qu'un Statut interdit (`gatingDeStatutSchema`) ; `all` = mêlée ET distance. Source du
 *  type moteur. */
const PORTEES_D_ASSAUT = { melee: 'au corps à corps', distance: 'à distance', all: 'au corps à corps et à distance' } as const;
export const porteeDAssautSchema = enumNomme(PORTEES_D_ASSAUT);
export type PorteeDAssaut = z.infer<typeof porteeDAssautSchema>;
/** L'attaque dont `issueDuTest` donne l'issue : sa portée, ou l'Empoignade déclarée. VDM 09 l.362 */
export const attaqueAIssueSchema = enumNomme({ ...PORTEES_D_ASSAUT, empoignade: 'pour empoigner' });

/** Ce qu'un Statut (`gating` de `etats.json` et de `psychology.json`) ou un effet (op `restriction`) ôte à son porteur, lu
 *  par `conditionGating` (`engine/conditions.ts`). LDB 16 ; LDB 21 ; CRB 042 l.61 ; AA 10 l.23. `cannotDefend` : `true`
 *  ferme toute défense, une liste celles qui se testent par ces Compétences (LDB 16 l.125). `competences` : LDB 48 l.35 ;
 *  VDM 04 l.495. `augmentations` : LDB 51 l.49. `determination` : HCVM p.456. `vol` : LRCC 23 l.279. `ambitions` : EDOC 13 l.542. `elan` : CRB 074 l.91. `gratuites` :
 *  CRB 067 l.436. */
export const gatingDeStatutSchema = nommerChamps(z.strictObject({
  action: z.literal('none').optional(),
  movement: z.enum(['none', 'half', 'crawl']).optional(),
  cannotDefend: z.union([nommerNoeud(z.literal(true), { label: 'toute défense' }), nommerNoeud(listeSansCle(z.array(refOuSpec('skill')).min(1)), { label: 'défense par ces Compétences' })]).optional(),
  sansCouvertDeStructure: z.literal(true).optional(),
  interdit: z.array(porteeDAssautSchema).min(1).optional(),
  competences: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(),
  augmentations: z.literal('ignorees').optional(),
  determination: z.literal('interdite').optional(),
  vol: z.literal('interdit').optional(),
  ambitions: refs('sorteDAmbition', { min: 1 }).optional(),
  elan: z.literal('intransmissible').optional(),
  gratuites: z.literal('perdues').optional(),
}), {
  action: { label: 'Action' },
  movement: { label: 'Déplacement' },
  cannotDefend: { label: 'Défense impossible' },
  sansCouvertDeStructure: { label: 'Sans couvert de Structure' },
  interdit: { label: 'Attaques interdites' },
  competences: { label: 'Compétences interdites' },
  augmentations: { label: 'Augmentations de Compétence' },
  determination: { label: 'Dépense de Détermination' },
  vol: { label: 'Vol' },
  ambitions: { label: 'Ambitions à ne pas choisir', texte: { regime: 'technique' } },
  elan: { label: 'Avantage à transmettre' },
  gratuites: { label: 'Attaques gratuites d’un état psychologique' },
});
export type GatingDeStatut = z.output<typeof gatingDeStatutSchema>;

/**
 * FAMILLE d'attaque d'une manœuvre et d'une arme naturelle (`AttackKind`, `src/engine/creatureAttacks.ts`) — le libellé est
 * celui de la FAMILLE, jamais l'affichage d'une manœuvre PRÉCISE (`ManeuverDef.label`, ex. « Souffle
 * (Feu) ») : plusieurs `ManeuverDef` partagent un `kind` (les souffles, les étreintes, les techniques).
 */
export const attackKindSchema = enumNomme({
  arme: 'Arme / griffes',
  morsure: 'Morsure',
  caudale: 'Attaque caudale',
  cornes: 'Cornes',
  souffle: 'Souffle',
  vomi: 'Vomissement',
  tentacules: 'Tentacules',
  etreinte: 'Étreinte',
  regard: 'Regard pétrifiant',
  langue: 'Langue préhensile',
  hurlement: 'Hurlement',
  pietinement: 'Piétinement',
  technique: 'Technique',
  empoignade: 'Tentative d’empoigner',
});

/**
 * Alignement d'une source de Corruption (`ChaosAlign`, `src/engine/corruption.ts`) — UNE déclaration pour les nœuds
 * qui portent ce vocabulaire : la charge de l'op `corruption` (`grammaire/mecanique/`), les colonnes d'une mutation à
 * l'entrée de Niveau (`grammaire/avancement.ts`) et l'`alignement` d'un Trait (`grammaire/reference.ts`).
 */
export const chaosAlignSchema = enumNomme({
  toute: 'Toute Puissance',
  khorne: 'Khorne',
  nurgle: 'Nurgle',
  slaanesh: 'Slaanesh',
  tzeentch: 'Tzeentch',
});

/**
 * Palier d'une Influence corruptrice (`ExposureLevel`, `src/engine/corruption.ts` ; LDB 19 l.23-75) —
 * UNE déclaration pour la charge de l'op `corruptionExposure` (`grammaire/mecanique/`), l'effet de
 * scène `corruptionExposure.level` (`defs-scenes/effets.ts`) et le Degré du Trait Corruption
 * (`grammaire/vocabulaires.ts`). Libellés : `LDB 19 l.33`, `l.43`, `l.56`.
 */
export const exposureLevelSchema = enumNomme({ mineure: 'Mineure', moderee: 'Modérée', majeure: 'Majeure' });

/**
 * `Dir8` (`src/geometry/dir8.ts`) — orientation MONDE à huit aires, UNE déclaration pour les deux nœuds
 * qui la portent : `entities[].facing` d'une Scène (`defs-scenes/scene.ts`) et le cap d'une place assise
 * de décor (`defs/props.ts`). Ses clés sont celles de `Dir8`, exigées par le compilateur.
 */
export const dir8Schema = enumNomme({
  N: 'Nord',
  NE: 'Nord-Est',
  E: 'Est',
  SE: 'Sud-Est',
  S: 'Sud',
  SO: 'Sud-Ouest',
  O: 'Ouest',
  NO: 'Nord-Ouest',
} satisfies Record<Dir8, string>);

/** Les tables de CIBLES : chaque rangée désigne un Groupe (`groups.json`), la Cible tirée d'un Trait ciblé ou d'une
 *  Qualité à argument. EDOC 12 l.170 ; ADE II 04 l.118-133 */
export const tablesDeCiblesSchema = enumNomme({ obsessions: 'le Tableau des Obsessions', 'creature-aleatoire': 'le Tableau de créature aléatoire' });
export type TableDeCibles = z.infer<typeof tablesDeCiblesSchema>;

/**
 * Disponibilité (`Availability`, `src/engine/types.ts`) — le schéma DÉRIVE du tuple canon au lieu de
 * retaper ses 4 paliers : c'est la porte unique des defs (`disponibilite`, `creatures`, `vehicles`,
 * `trappings`).
 */
export const LIBELLES_DE_DISPONIBILITE = { commune: 'Commune', limitee: 'Limitée', rare: 'Rare', exotique: 'Exotique' } as const satisfies Record<Availability, string>;
export const availabilitySchema = enumNomme(LIBELLES_DE_DISPONIBILITE);
/** Les Disponibilités qui se testent au d100 (`TestedAvailability`). LDB 59 l.25-30 */
export const dispoPctAvailabilitySchema = enumNomme({ limitee: LIBELLES_DE_DISPONIBILITE.limitee, rare: LIBELLES_DE_DISPONIBILITE.rare } satisfies Record<TestedAvailability, string>);
/** Les ouvrages qu'un effet vise à part des créatures (`Combatant.bodyShape`). HEPG 42 l.229 */
export const ouvrageSchema = enumNomme({ structure: 'bâtiment ou ouvrage', engin: 'machine de guerre', vehicule: 'véhicule' });
/** Les effets DURABLES qu'une op pose (`effetDurable`, `ActiveEffect.effectId`) et que la Condition `effetDurable` lit.
 *  CRB 047 l.89 ; LDB 42 l.199 ; VDM 15 l.321 ; DSLF 059 l.29 ; ADE II 04 l.451 ; DSLF 099 l.21, l.34, l.38 ; DSLF 104 l.89-90 ; LDB 22 l.56 ; MSRC 04 l.211 ; ZI 13 l.674, l.961 ; Salzenmund 65 l.41-51, l.90 ; SWC 07 l.189 ; DSLF 018 l.25 ;
 *  DPG 26 l.29-35 ; CRB 071 l.507 ; CRB 074 l.11, l.39 ; TOS 20 l.9 ; TOS 21 l.21 ; HEPG 17 l.42 ; HEPG 48 l.29 ; HEPG 49 l.45 ; LDB 40 l.78, l.86, l.88 ; Middenheim 04 l.22 ; ZI 02 l.60 ; HEPG 44 l.195 ; HEPG 45 l.55, l.69, l.77, l.149 ; HEPG 46 l.243 ; CRB 072 l.114-120 ; TT 11 l.136 ; EDOC 13 l.368, l.543 ; VDM 07 l.453 */
export const effetDurableSchema = enumNomme({ 'acide-sur-l-armure': 'Acide sur l’armure', 'fievre-dessechante': 'Fièvre desséchante', 'accuse-de-sorcellerie': 'Accusé de sorcellerie', 'apparence-embellie': 'Apparence embellie', 'cri-bestial': 'Cri bestial', 'bande-du-recherche': 'Sa bande avec lui', 'bourse-pleine': 'Bourse qui semble pleine', 'offrande-a-la-nature': 'A fait une offrande à la nature', 'bourse-vide': 'Bourse qui semble vide', 'bete-en-fuite': 'Bête en fuite', battue: 'Battu', 'cape-enduite': 'Cape enduite', 'bourbier-d-abattement': 'Bourbier d’abattement', 'camp-menace': 'Camp menacé', 'debout-sur-sa-pierre-de-serment': 'Debout sur sa pierre de serment', 'chasseur-aux-trousses': 'Un chasseur de primes aux trousses', 'demangeaison-attenuee': 'Démangeaison atténuée', distrait: 'Distrait', 'cecite-divine': 'Frappé de cécité', 'devotion-a-prouver': 'Dévotion à prouver', endolori: 'Endolori', 'marque-du-mutin': 'Marque du mutin', 'travail-bacle': 'Travail bâclé', 'sang-frais': 'Sang frais d’un ennemi vaincu', 'gros-bras': 'Gros bras à appeler', 'receleur-indique': 'Receleur indiqué', 'venin-qui-endort': 'Venin qui endort sans tuer', 'vents-defavorables-ignores': 'Vents défavorables ignorés', 'mauvaise-humeur': 'Mauvaise humeur générale', 'menace-sur-la-route': 'Menacé sur la route', 'poison-persistant': 'Poison persistant', 'membres-geles': 'Membres gelés', 'paumes-violettes': 'Paumes violettes', 'paleur-cadaverique': 'Pâleur cadavérique', 'poudre-de-veine': 'Poudre de veine', 'reputation-entachee': 'Réputation entachée', 'reputation-redoree': 'Réputation redorée', souille: 'Souillé', 'membre-de-guilde': 'Membre d’une guilde', 'sang-bouillant': 'Sang bouillant', 'indice-geologie': 'Indice de prospection : la roche', 'indice-savoir-local': 'Indice de prospection : le pays', 'indice-ragot': 'Indice de prospection : les ragots', 'indice-seconde-vue': 'Indice de prospection : la seconde vue', 'indice-temps': 'Indice de prospection : deux semaines de plus', 'parmi-les-esprits': 'Perçoit les esprits et leur parle', 'parle-aux-betes': 'Parle avec les bêtes', 'ordre-a-vue': 'Ordres donnés à vue', 'parle-aux-oiseaux': 'Parle avec les oiseaux', 'parle-aux-morts': 'Parle avec les morts', 'parle-a-la-nature': 'Parle avec les esprits d’un arbre ou d’une rivière', 'toutes-les-langues': 'Comprend toutes les langues', 'bonne-impression': 'Bonne impression', 'souvenir-efface': 'Souvenir effacé', 'style-de-combat': 'Style de combat', 'ferveur-rituelle': 'Ferveur rituelle', 'fureur-rituelle': 'Fureur rituelle', 'songes-corrupteurs': 'Songes corrupteurs', purulence: 'Plaies prêtes à s’infecter', 'sens-exacerbes': 'Sens et tentations exacerbés', 'voile-d-ombre': 'Voilé d’ombres', 'masque-enchante': 'Sous l’effet d’un masque enchanté', 'sceptre-qui-se-recharge': 'Son sceptre se recharge', 'test-compromis': 'Test compromis', 'vie-de-crime': 'Une vie de crime', 'art-de-la-troupe': 'Art de la Troupe', 'depart-ivre-mort': 'Part ivre mort', 'marchandage-d-office': 'Le Marchandage contre une Faveur', 'lettre-de-l-edition': 'Lettré de l’Édition', 'tente-par-un-appat': 'Tenté par un appât', 'obsession-1': 'Obsession : un échec', 'obsession-2': 'Obsession : deux échecs', 'obsession-3': 'Obsession : trois échecs', 'obsession-4': 'Obsession : quatre échecs', 'sans-ambition-courte': 'Sans Ambition à court terme', 'hors-de-son-corps': 'Hors de son corps', 'sans-trace': 'Ne laisse aucune trace', 'foule-acquise': 'Foule acquise', 'oreille-d-une-foule': 'Oreille d’une foule', 'haine-redoublee': 'Haine redoublée', 'coup-furieux': 'Premier coup furieux du tour', 'localisation-frappee': 'Localisation frappée', 'frenesie-tenace': 'Frénésie que rien ne calme', 'pieges-reperes': 'Pièges repérés', 'chair-de-troll': 'Chair de troll', 'nuage-embrase': 'Nuage embrasé', 'penitence-due': 'Pénitence due', excommunie: 'Excommunié', 'chasse-par-son-dieu': 'Chassé par son dieu', 'hurlement-de-la-bete-surmonte': 'Hurlement de la Bête surmonté', 'bave-gluante': 'Couvert de bave gluante', champichaman: 'Sous l’effet d’un champichaman', 'morsure-du-crane-pourpre': 'Morsure de l’araignée crâne-pourpre', 'pris-de-panique': 'Pris de panique', 'objets-magiques-reveles': 'Objets magiques révélés', 'releve-des-morts': 'Relevé d’entre les morts', 'egare-dans-un-mirage': 'Égaré dans un mirage', 'mene-dans-un-mirage': 'Mené dans un mirage', 'offrande-de-vaul': 'Offrande faite à Vaul', 'meditation-des-cadai': 'Méditation des Cadai faite aujourd’hui', 'esprit-domine-le-corps': 'L’esprit domine le corps', 'sanctuaire-ouvert': 'Sanctuaire ouvert', 'veille-des-flammes': 'Veille des flammes', 'oeil-de-la-tempete': 'L’œil de la tempête', 'sanctuaire-de-l-esprit': 'Sanctuaire de l’esprit', 'etude-de-hoeth': 'Étude de Hoeth', 'etude-recente': 'Étude de Hoeth encore fraîche', envoute: 'Envoûté', 'sourd-au-chant': 'Insensible au chant', 'sagesse-de-hoeth': 'Empli de la sagesse de Hoeth', 'brumes-tournoyantes': 'Caché dans la brume', 'brume-effrayante': 'Porté par une brume effrayante', 'cadence-ecoutee': 'N’a rien remarqué de sa cadence', 'cadence-remarquee': 'A remarqué sa cadence étrange', 'augure-morrslieb': 'Augure : Morrslieb', 'augure-morrslieb-inverse': 'Augure : Morrslieb inversé', 'augure-morr': 'Augure : Morr', 'augure-morr-inverse': 'Augure : Morr inversé', 'augure-ulric': 'Augure : Ulric', 'augure-ulric-inverse': 'Augure : Ulric inversé', 'augure-la-tour': 'Augure : La Tour', 'augure-la-tour-inverse': 'Augure : La Tour inversé', 'augure-sigmar': 'Augure : Sigmar', 'augure-sigmar-inverse': 'Augure : Sigmar inversé', 'augure-le-marteau-legendaire': 'Augure : Le Marteau Légendaire', 'augure-le-marteau-legendaire-inverse': 'Augure : Le Marteau Légendaire inversé', 'augure-verena': 'Augure : Verena', 'augure-verena-inverse': 'Augure : Verena inversé', 'augure-blitzbeil': 'Augure : Blitzbeil', 'augure-blitzbeil-inverse': 'Augure : Blitzbeil inversé', 'augure-le-donjon': 'Augure : Le Donjon', 'augure-le-donjon-inverse': 'Augure : Le Donjon inversé', 'augure-le-demon': 'Augure : Le Démon', 'augure-le-demon-inverse': 'Augure : Le Démon inversé' });
/** L'état posé à la terre, à l'eau ou à la table d'un lieu (`EtatDeJeu.etatsPosesDesLieux`). RM 48 l.67 ; LDB 48 l.712 ; LDB 49 l.20 ; CRB 072 l.91 ; ADE3 64 l.21 */
export const LIBELLES_DES_ETATS_POSES = { garantie: 'Récolte garantie', pourrie: 'Cultures pourries', sterile: 'Terre stérile', 'eau-saine': 'Eau saine', 'eau-croupie': 'Eau croupie', 'vivres-gates': 'Vivres d’auberge gâtés' } as const;
export const etatPoseAuLieuSchema = enumNomme(LIBELLES_DES_ETATS_POSES);
/** Un état posé à un lieu (`etatPoseAuLieuSchema`). */
export type EtatPoseAuLieu = z.infer<typeof etatPoseAuLieuSchema>;
/** Les 5 issues du Tableau d'Ivresse, affichées par la fiche de la rangée. */
export const drunkennessOutcomeSchema = enumNomme({
  bravoure: 'Bravoure du Marienburgher',
  ami: 'Meilleur ami',
  staggering: 'La pièce tourne',
  belligerent: 'Tous, un par un',
  blackout: 'Trou noir (gueule de bois)',
});
/** L'id d'un effet durable (`effetDurableSchema`). */
export type EffetDurableId = z.infer<typeof effetDurableSchema>;

const ARMES = { melee: 'Armes de mêlée', distance: 'Armes à distance' } as const;
export const categorieDArmeSchema = enumNomme(ARMES);

/** CATÉGORIE de catalogue d'une possession — id de logique qui ne s'affiche jamais nu. */
export const trappingCategorieSchema = enumNomme({
  ...ARMES,
  ammunition: 'Munitions',
  armor: 'Armures',
  trapping: 'Équipement',
});

/** Niveau d'une Faveur (`FavorLevel`, `src/engine/favor.ts`). LDB 23 l.145-151 */
export const favorLevelSchema = enumNomme({
  mineure: 'Faveur Mineure',
  majeure: 'Faveur Majeure',
  importante: 'Faveur Importante',
});
/** Échelon d'un Statut (`StatusTier`, `src/engine/money.ts`). LDB 08 l.9 */
export const echelonDeStatutSchema = enumNomme(tableTotale(ECHELONS_DE_STATUT, libelleDEchelon));
/** Statut (`Status`, `src/engine/money.ts`) : un Échelon et un Standing entier, de 0 sans borne haute. LDB 08 l.9, l.101 */
export const statutSchema = nommerChamps(
  z.strictObject({ tier: echelonDeStatutSchema, standing: z.number().int().min(0) }),
  { tier: { label: 'échelon' }, standing: { label: 'standing' } },
) satisfies z.ZodType<Status>;

/** Le Statut que compte un gain (`StatutDesGains`, `engine/social`), quand il passe celui du héros ou toujours (`impose`).
 *  Lustria 88 l.52 ; LSS 41 l.9 */
export const statutDesGainsSchema = structureDuDomaine(nommerChamps(
  z.strictObject({ ...statutSchema.shape, impose: z.literal(true).optional() }),
  { tier: { label: 'échelon' }, standing: { label: 'standing' }, impose: { label: 's’impose' } },
), { raison: 'le Statut que compte une Activité à Revenus : seule l’Activité le déclare', ticket: 7493 });

/** ZI 13 l.286 */
export const harvestRaritySchema = enumNomme({ ...LIBELLES_DE_DISPONIBILITE, unique: 'Unique' });

/** ZI 13 l.298 */
export const harvestDangerSchema = enumNomme({ inoffensive: 'Inoffensive', inquietante: 'Inquiétante', menacante: 'Menaçante', mortelle: 'Mortelle' });

/** ZI 13 l.304-310 : dans l'ordre croissant des quantités. */
export const harvestSizeSchema = enumNomme({ 'inf-moyenne': 'Inférieure à Moyenne', moyenne: 'Moyenne', grande: 'Grande', enorme: 'Énorme', monstrueuse: 'Monstrueuse' });

/** ZI 13 l.403-406 */
const CONSERVATIONS = { frais: 'Frais', conserve: 'Conservé', faisande: 'Faisandé', pourri: 'Pourri' } as const;
export const conservationSchema = enumNomme(CONSERVATIONS);

/** L'état d'une pièce récoltée, jusqu'à celle qui n'a plus aucune valeur. ZI 13 l.389-401 */
export const etatDeRecolteSchema = enumNomme({ ...CONSERVATIONS, perdu: 'Perdu' });

/**
 * Forme déclarée d'un texte d'enjeu (`StakeForm`, `src/engine/types.ts`) — porte unique des defs
 * qui portent un enjeu (`stakes`, `activities`, `psychology`, `maneuvers`, `etats`). L'OPTIONALITÉ reste
 * au site : elle se décide par def, pas ici.
 */
export const stakeFormSchema = z.enum(STAKE_FORMS);

/** Issues annoncées avant le dé (#4574). Les citations et catalogues anciens restent lisibles. */
export const enjeuParIssueSchema = z.union([
  nommerNoeud(z.string(), { label: 'Texte libre' }),
  nommerNoeud(z.array(nommerChamps(z.strictObject({
      genre: enumNomme({ reussite: 'Réussite', echec: 'Échec', echecCritique: 'Échec critique',
        etendu: 'Test étendu', palier: 'Palier', regle: 'Règle' }),
      titre: z.string(),
      effet: z.string().min(1),
    }), { genre: { label: 'Nature' }, titre: { label: 'Intitulé' }, effet: { label: 'Effet annoncé' } })).min(1), { label: 'Issues du jet' }),
]);

/** Les espaces où le FOYER d'une règle peut vivre — l'entité qui la PORTE, `regle` (`regles.json`)
 *  n'étant que le foyer des règles de cadre (#1117, amendement A). */
export const typeDeFoyerSchema = enumNomme({
  regle: 'Règle de jeu',
  skill: 'Compétence',
  talent: 'Talent',
  etat: 'État',
  quality: 'Qualité',
  characteristic: 'Caractéristique',
  spell: 'Sort',
  psychology: 'État psychologique',
  symptome: 'Symptôme',
  navalTrait: 'Trait de navire',
});
export type TypeDeFoyer = z.infer<typeof typeDeFoyerSchema>;

/**
 * FOYER de la règle derrière un jet, une action ou une étape : `{ id, type }` (#2820) — la fiche que le
 * ⓘ ouvre. UNE graphie pour ses porteurs (`actions`, `activities`, `stakes`, `crew-test-types`), l'id
 * résolu AU PARSE dans l'espace de son type.
 */
export const foyerDeRegleSchema = refTypee(typeDeFoyerSchema);
export type FoyerDeRegle = RefTypee<TypeDeFoyer>;

/** `page` est absente si et seulement si le livre `book` porte `sansFolio` (`books.json`) : une réf
 *  sous un livre imprimé cite son folio, une réf sous un livre sans folio n'en invente aucun (#5216). */
const folioSelonLeLivre = raffinementDeCatalogue<{ book: string; page?: number }>((lire) => {
  const cat = lire.catalogueLu('book');
  const sansFolio = (book: string): boolean => entreeDe('books', book, cat())?.sansFolio === true;
  return ({ book, page }, ctx) => {
    if (page === undefined && !sansFolio(book))
      ctx.addIssue({ code: 'custom', path: ['page'], message: `source : le livre « ${book} » a des folios imprimés — la \`page\` est requise.` });
    if (page !== undefined && sansFolio(book))
      ctx.addIssue({ code: 'custom', path: ['page'], message: `source : le livre « ${book} » n’a aucun folio imprimé (\`sansFolio\`) — la \`page\` ${page} n’a pas lieu d’être.` });
  };
});

/**
 * Réf de source récurrente `{ book, page }` — vue sur 2-3 datasets (`characteristics.json`,
 * `species.json`/`SpeciesData.source`, `careers.json`/`CareerData.source` dans `src/data/index.ts`) :
 * même forme partout. `book` = id de `books.json` (id-pur, cf. commit `21aa4881`) ; `page` = folio
 * IMPRIMÉ du livre, JAMAIS l'index de la ré-extraction Marker (piège prouvé par la garde
 * `scripts/guards/lib/folioIntegrity.mjs`, qui recoupe la `desc` verbatim et les `data-folio`), absente
 * sous un livre `sansFolio` (`folioSelonLeLivre`).
 */
export const sourceRefSchema = nommerChamps(z.strictObject({
  book: idDe('book', undefined, { nue: true }),
  page: z.number().int().optional(),
  /** Précision optionnelle (ch./l. du passage, portée VERBATIM…). Aucune LOGIQUE DE JEU ne la lit ;
   *  une GARDE la lit : quand elle est de la forme `<ABRÉV> <ch> l.<ligne>`,
   *  `scripts/guards/lib/folioLineAlign.mjs` la confronte au marqueur `data-folio` qui gouverne cette
   *  ligne — `page` et `note` doivent désigner le même endroit (#1318). Toute autre forme est
   *  ignorée par la garde (aucune contrainte de saisie ajoutée). */
  note: z.string().optional(),
}).check(folioSelonLeLivre), { book: { label: "livre" }, page: { label: "page" }, note: { label: "note" } });

/** Vue TS de `sourceRefSchema` — SEULE forme à importer côté `src/data/index.ts` (jamais `{ book:
 *  string; page: number }` inline, F20). Réf de source UNIQUE du repo (#278) : posée par ENTRÉE sur
 *  les datasets d'extraction de table RAW (`sea-events`/`sea-navigation`/`sea-perils`/`sea-weather`/
 *  `ship-construction`/`naval-progression`/`crew-morale`/`crew-test-types`/`mass-battle`/
 *  `land-cargo`/`sea-cargo`/`cargoes`/`river-navigation`/`river-perils`), à la racine quand le dataset est un
 *  objet de config unique plutôt qu'une liste. */
export type SourceRef = z.infer<typeof sourceRefSchema>;

/**
 * RAISON d'une valeur MAISON : ce que le canon ne tranche pas, dit en clair (AGENTS.md règle 7). Nœud UNIQUE
 * de la provenance maison : l'enveloppe de `document()` (`grammaire/document.ts`) et toute sous-entrée qui
 * porte sa propre raison le COMPOSENT, jamais ne le retapent. `.min(1)` est STRUCTUREL : une chaîne vide ne
 * dit aucune raison, et `refuserSansProvenance` ne saurait la distinguer d'une raison réelle.
 */
export const maisonSchema = z.string().min(1);

/**
 * Emplacement SECONDAIRE d'une entrée définie à plusieurs endroits (#563 — doctrine user 2026-07-17 :
 * « jamais 2 talents différents », mais un même Talent/Trait/Qualité peut être réimprimé ailleurs).
 * L'ANCRE (`source`, scalaire, inchangée) reste seule à porter la `desc` (règle stricte 5,
 * STRUCTURELLE — jamais `refs[0]` positionnel, indémontable par réordonnancement d'éditeur).
 * `quote` = auto-attestation authorée (verbatim, prouvable dans le span du folio déclaré) pour les cas
 * où le `label` de l'entrée n'apparaît pas tel quel dans ce span (ex. une TABLE imprime un nom
 * différent — `zweihander-flamberge`) : charge de la preuve sur l'auteur, comme `desc` pour l'ancre.
 */
export const secondarySourceRefSchema = nommerChamps(z.strictObject({
  ...sourceRefSchema.shape,
  /** Preuve verbatim authorée que l'entrée est bien à cet emplacement (ligne de stats d'une table,
   *  phrase distinctive…) — distinct de `note` (display-only, jamais vérifié). */
  quote: z.string().optional(),
}).check(folioSelonLeLivre), { ...metaDesChamps(sourceRefSchema, { exigees: true }), quote: { label: 'citation' } });
/** Vue TS de `secondarySourceRefSchema` — porté par le champ `alsoIn?: SecondaryRef[]` de toute
 *  entrée multi-emplacement. Accesseurs `allLocations`/`sourceBooks` (`src/data/index.ts`). */
export type SecondaryRef = z.infer<typeof secondarySourceRefSchema>;

/**
 * FRAGMENT DE BLOCS d'une adresse de prose : l'INTERVALLE du fil d'un chapitre qui va du bloc `b0` de
 * la section `sec#secOcc` au bloc `b1` de la section `finSec#finSecOcc` — par défaut la section de
 * départ, et alors ABSENTE —, plus l'empreinte du texte normalisé qu'il rend. Forme et sémantique du
 * parseur `src/data/schemas/source/decoupe.ts` (`FragmentBlocs`) — les deux définitions coïncident, et
 * `grammaire.test.ts` le vérifie AU TYPE.
 */
export const fragmentBlocsSchema = nommerChamps(z.strictObject({
  kind: z.literal('blocs'),
  sec: z.string(),
  secOcc: z.number().int().min(1),
  b0: z.number().int().min(0),
  finSec: z.string().optional(),
  finSecOcc: z.number().int().min(1).optional(),
  b1: z.number().int().min(0),
  sum: z.string().regex(/^[0-9a-f]{16}$/),
}), { kind: { label: "type" }, sec: { label: "section" }, secOcc: { label: "occurrence de section" }, b0: { label: "premier bloc" }, finSec: { label: "section de fin" }, finSecOcc: { label: "occurrence de fin" }, b1: { label: "dernier bloc" }, sum: { label: "empreinte" } }, { label: 'Blocs de section' });

/**
 * FRAGMENT DE CELLULE : une case de table, adressée par clé de LIGNE × en-tête de COLONNE — jamais
 * par indices, qu'une ré-extraction déplacerait. `row`/`col` sont des CHAÎNES : la clé de ligne d'une
 * table de d100 (`01-10`) n'est pas un nombre. `table` : `TableDeSection.cle` (`decoupe.ts`).
 */
export const fragmentCelluleSchema = nommerChamps(z.strictObject({
  kind: z.literal('cellule'),
  sec: z.string(),
  secOcc: z.number().int().min(1),
  row: z.string().min(1),
  col: z.string().min(1),
  table: z.string().regex(/#\d+$/).optional(),
  sum: z.string().regex(/^[0-9a-f]{16}$/),
}), { kind: { label: "type" }, sec: { label: "section" }, secOcc: { label: "occurrence de section" }, row: { label: "ligne" }, col: { label: "colonne" }, table: { label: "table" }, sum: { label: "empreinte" } }, { label: 'Cellule de table' });

/**
 * Nombre de fragments qu'une adresse doit porter pour ADRESSER quelque chose. En dessous, il n'y a
 * pas d'adresse : il y a un livre choisi, et un passage encore à désigner. SEUIL UNIQUE — le schéma
 * `descRefSchema` le pose (`.min`), et `adresseUnPassage` le lit : l'écran et le disque tranchent pareil.
 */
export const MIN_FRAGMENTS = 1;

/**
 * L'adresse portée par une entrée DÉSIGNE-t-elle effectivement un passage ? C'est la définition
 * d'une adresse COMPLÈTE côté écran : en cours de composition (`{ book, ch: '', parts: [] }`, ce que
 * `DescRefField` rend dès le choix du livre), l'adresse ne résout rien — la prose appartient encore à
 * l'auteur. Accepte de l'`unknown` : l'appelant édite des objets de donnée non typés (`estDerive`,
 * `src/noyau/codex/editFields.ts`).
 */
export function adresseUnPassage(ref: unknown): boolean {
  const parts = (ref as { parts?: unknown } | null | undefined)?.parts;
  return Array.isArray(parts) && parts.length >= MIN_FRAGMENTS;
}

/** Genres de fragment d'une adresse : le `kind` de `fragmentBlocsSchema` et de `fragmentCelluleSchema`. */
export const GENRES_DE_FRAGMENT = [fragmentBlocsSchema.shape.kind.value, fragmentCelluleSchema.shape.kind.value] as const;
/** Un genre de fragment. */
export type GenreDeFragment = (typeof GENRES_DE_FRAGMENT)[number];

/**
 * ADRESSE DE PROSE (#1389, épique #1388 §2.2) — ce qu'une entrée porte À LA PLACE de la prose
 * recopiée du livre : le livre, le chapitre, et jusqu'à `MAX_FRAGMENTS` fragments d'un même chapitre.
 *
 * Les verrous sont STRUCTURELS : un seul chapitre par construction (`ch` est à la racine), au plus
 * `MAX_FRAGMENTS` fragments (un montage plus long n'est plus une citation mais une réécriture), et
 * chaque fragment porte son empreinte `sum` — sans elle, une ré-extraction du livre changerait le texte
 * rendu en silence. Les verrous de COHÉRENCE (exclusivité avec `desc`, résolubilité du livre,
 * accord avec `source`) vivent dans `grammaire/prose.ts`, avec le champ qui les porte.
 *
 * PARAMÈTRE `fragmentsAdmis` : les genres de fragment que les adresses d'un document admettent (défaut :
 * tous, `GENRES_DE_FRAGMENT`). Un document le déclare par `options.fragmentsAdmis` (`document.ts`).
 */
export function descRefSchemaDe(fragmentsAdmis: readonly GenreDeFragment[] = GENRES_DE_FRAGMENT) {
  return marquerProduit(nommerChamps(z
    .strictObject({
      book: idDe('book', undefined, { nue: true }),
      /** Numéro de chapitre dans la GRAPHIE de son fichier d'extraction (`07`, `21`, `105`), jugée par
       *  le prédicat de sa maison (`estGraphieDeChapitre`, `src/data/schemas/source/decoupe.ts`) : des
       *  chiffres, deux au minimum, et un numéro de chapitre — `00` désigne l'index. La largeur JUSTE
       *  pour le livre se juge contre le disque, là où le livre est connu
       *  (`src/data/prose-resolution.test.ts`, volet F). */
      ch: z.string().refine(estGraphieDeChapitre, {
        message: 'adresse de prose : `ch` est la graphie d’un numéro de CHAPITRE — des chiffres, deux au minimum, et pas `00` (l’index n’est pas un chapitre).',
      }),
      parts: z.array(z.discriminatedUnion('kind', [fragmentBlocsSchema, fragmentCelluleSchema])).min(MIN_FRAGMENTS).max(MAX_FRAGMENTS),
    })
    .superRefine((v, ctx) => {
      v.parts.forEach((p, i) => {
        if (!fragmentsAdmis.includes(p.kind)) {
          ctx.addIssue({
            code: 'custom',
            path: ['parts', i, 'kind'],
            message: `adresse de prose : fragment \`${p.kind}\` non admis par ce document (admis : ${fragmentsAdmis.join(', ')}).`,
          });
        }
        if (p.kind !== 'blocs') return;
        if ((p.finSec == null) !== (p.finSecOcc == null)) {
          ctx.addIssue({
            code: 'custom',
            path: ['parts', i, p.finSec == null ? 'finSec' : 'finSecOcc'],
            message: 'adresse de prose : `finSec` et `finSecOcc` désignent ensemble la section de fin — l’un ne va pas sans l’autre.',
          });
        } else if (p.finSec === p.sec && p.finSecOcc === p.secOcc) {
          ctx.addIssue({
            code: 'custom',
            path: ['parts', i, 'finSec'],
            message: 'adresse de prose : la section de fin est celle du départ — elle ne s’écrit pas (forme canonique unique).',
          });
        } else if (p.finSec == null && p.b1 < p.b0) {
          ctx.addIssue({
            code: 'custom',
            path: ['parts', i, 'b1'],
            message: `adresse de prose : bornes inversées (\`b1\` ${p.b1} < \`b0\` ${p.b0}) — un fragment de blocs est une suite contiguë.`,
          });
        }
      });
    }), { book: { label: "livre", texte: { regime: 'technique', usage: 'id du livre de l’adresse de prose' } }, ch: { label: "chapitre", texte: { regime: 'technique', usage: 'adresse du chapitre extrait' } }, parts: { label: "parties" } }), 'descRefSchemaDe', 'descRef');
}

/** L'adresse de prose qui admet tous les genres de fragment (`descRefSchemaDe`). */
export const descRefSchema = descRefSchemaDe();

/** Vue TS de `descRefSchema` — la MÊME forme que `DescRef` du parseur (`src/data/schemas/source/decoupe.ts`). */
export type DescRef = z.infer<typeof descRefSchema>;

/** Le nœud `noeud` est-il une adresse de prose (`descRefSchemaDe`), quels que soient les genres de fragment qu'il admet ? */
export const estAdresseDeProse = (noeud: unknown): boolean => produitDe(noeud)?.fabrique === 'descRefSchemaDe';

/**
 * ENTRÉE DE CATALOGUE DE SPÉCIALISATION (`SpecEntry`, `src/data/index.ts`) — ce qu'une def de
 * Compétence/Talent énumère sous `specs[]` : l'id STABLE manipulé par la logique, son `label` FR
 * d'affichage, l'attestation de l'entrée quand elle vient d'un autre folio (`source`/`alsoIn`) ou l'arbitrage `maison` d'une entrée qu'aucun livre ne nomme, et
 * `pool: false` pour une entrée VALIDE mais non PROPOSÉE d'office (`LDB 09 l.40`), `isolee` pour celle qui n'ouvre pas ses
 * sœurs et n'en est pas ouverte (`possesses`, `src/engine/skills.ts` ; DPG 21 l.31-33), et `horsDesMurs` pour celle qui se joue
 * hors des agglomérations (`milieuxDuTest`, DSLF 125 l.16). SOURCE UNIQUE :
 * `specsSchema` la compose — c'est le catalogue que `specRef`/`refOuSpec` confrontent
 * (`grammaire/ref.ts`, espace `<fichier>#[<id>].specs` de l'INDEX DES IDS).
 */
const specEntrySchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  source: sourceRefSchema.optional(),
  alsoIn: z.array(secondarySourceRefSchema).optional(),
  pool: z.literal(false).optional(),
  /** DPG 21 l.5 */
  races: refs('race', { min: 1 }).optional(),
  isolee: z.literal(true).optional(),
  horsDesMurs: z.literal(true).optional(),
  maison: maisonSchema.optional(),
}), { id: { label: "identifiant" }, label: { label: "libellé" }, source: { label: "source" }, alsoIn: { label: "autres sources" }, pool: { label: "réserve" }, races: { label: "races", hint: "Seules ces races l’apprennent ; vide : toutes" }, isolee: { label: "isolée de ses sœurs" }, horsDesMurs: { label: "se joue hors des agglomérations" }, maison: { label: "arbitrage maison" } });

/**
 * CATALOGUE DE SPÉCIALISATIONS d'une entrée (`specs[]`) : un ESPACE DE NOMS, clé `id`, désigné par
 * `spec` d'un `refOuSpec`/`specRef` (`grammaire/ref.ts`). SOURCE UNIQUE : `skills.ts` et `talents.ts`
 * le composent, aucun des deux ne le retape.
 */
export const specsSchema = listeCle(specEntrySchema, 'id', { espace: {} });

// ============================================================================
// COMBAT FEATURE (`src/engine/combatFeatures/types.ts`) — sac de flags CLOS conféré par un Talent/Trait.
// Promu ici (partagé avec `talents.ts`) : SOURCE UNIQUE pour tout schéma qui porte `combat`/`variants[].combat`, dont `CombatFeature`
// (`src/engine/combatFeatures/types.ts`) est la sortie.
// ============================================================================

export const castingKindSchema = enumNomme({ mineure: 'Magie mineure', arcane: 'Magie des Arcanes', invocation: 'Invocation', beni: 'Béni', chaos: 'Magie du Chaos', runique: 'Rune' });

/** Les dés qu'une capacité « lancez deux fois, gardez l'un » double (`deuxJets`). MSRC 17 l.307 ; CRB 021 l.141 ;
 *  LDB 41 l.170 ; AA 13 l.57 ; CRB 021 l.17 */
export const genreDeDeuxJetsSchema = enumNomme({
  mutation: 'Mutation', initiative: 'Initiative', critique: 'Blessure critique', imparfaiteMineure: 'Imparfaite Mineure', imparfaiteMajeure: 'Imparfaite Majeure',
});

/** Un nombre fixe, ou le Bonus d'une Caractéristique du porteur. */
const nombreOuBonus = z.lazy(() => z.union([nommerNoeud(z.number().int().min(0), { label: 'nombre' }), termeBonusDe]));

/** Ce que le dernier Domaine tenu exige avant un Domaine de plus. LDB 46 l.177 ; CRB 070 l.159 ; HEPG 35 l.23 */
export const seuilsDesDomainesSchema = nommerChamps(z.strictObject({ sorts: z.number().int().min(1), augmentations: z.number().int().min(1).optional() }), {
  sorts: { label: 'Sorts connus du Domaine précédent' }, augmentations: { label: 'Augmentations de sa Focalisation' },
});

/** Ce que coûtent les Sorts qu'un Talent de lanceur ouvre : `offerts` sans PX par instance du Talent, puis `cout`, plus `pas`
 *  à chaque tranche de `tranche` Sorts connus, au plus `plafond` tranches. `domaines` : les seuls Domaines où le Talent
 *  choisit ses Sorts, comptés entre eux ; `unePrise` : chaque Sort payé est une prise de plus ; `corruption` : les Points
 *  que vaut chaque Sort obtenu ; `domaineSombreSeul` : un Domaine sombre s'apprend sans autre Domaine ; `domaineSuivant` :
 *  ce qu'un nouveau Domaine exige du précédent.
 *  LDB 10 l.625, l.681-687, l.705-709, l.715 ; LDB 46 l.177 ; CRB 021 l.31-35, l.115-121, l.346, l.466, l.744 ; CRB 070 l.159 */
export const apprentissageDesSortsSchema = z.lazy(() => structureDuDomaine(nommerChamps(z.strictObject({
  offerts: nombreOuBonus,
  cout: z.number().int().min(0),
  pas: z.number().int().min(0),
  tranche: nombreOuBonus,
  plafond: z.number().int().min(1).optional(),
  domaines: refs('domain', { min: 1 }).optional(),
  unePrise: z.literal(true).optional(),
  corruption: z.number().int().min(1).optional(),
  domaineSombreSeul: z.literal(true).optional(),
  domaineSuivant: seuilsDesDomainesSchema.optional(),
}), {
  offerts: { label: 'Sorts offerts', hint: 'Par instance du Talent' },
  cout: { label: 'PX de la première tranche' },
  pas: { label: 'PX en plus par tranche' },
  tranche: { label: 'Sorts connus par tranche' },
  plafond: { label: 'Tranches au plus', hint: 'Absent : sans limite' },
  domaines: { label: 'Domaines ouverts', hint: 'Absent : celui de la spécialisation' },
  unePrise: { label: 'Un Sort payé est une prise' },
  corruption: { label: 'Corruption par Sort' },
  domaineSombreSeul: { label: 'Domaine sombre sans autre Domaine' },
  domaineSuivant: { label: 'Pour un Domaine de plus' },
}), { raison: 'le barème d’apprentissage des Sorts d’un Talent : seules les capacités de combat le composent', ticket: 7376 }));

/** Le lancement qu'un Talent ouvre en Action gratuite, contre le Momentum : le NI le plus haut qu'il admet. CRB 021 l.728 */
export const incantationLibreSchema = structureDuDomaine(nommerChamps(z.strictObject({ niMax: z.number().int().min(0) }), { niMax: { label: 'NI le plus haut' } }),
  { raison: 'le lancement en Action gratuite d’un Talent : seules les capacités de combat le composent', ticket: 7376 });

/** Les rôles d'un camp dans une poursuite. LDB 15 l.90 ; CRB 032 l.81 */
export const roleDansLaPoursuiteSchema = enumNomme({ fleeing: 'Poursuivi', pursuing: 'Poursuivant' });
export type RoleDansLaPoursuite = z.infer<typeof roleDansLaPoursuiteSchema>;

/** Ce qu'un Talent apporte dans une poursuite : un DR à chacun de ses Tests, un Mouvement de plus à qui court ou à la
 *  bête qui le porte, au rôle, à la Compétence de Mouvement ou au terrain de la spécialisation que l'apport nomme.
 *  AA 13 l.68 ; CRB 021 l.161, l.278, l.510, l.538, l.628, l.656 */
const apportDePoursuiteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  role: roleDansLaPoursuiteSchema.optional(),
  mouvementPar: ref('skill').optional(),
  surSonTerrain: z.literal(true).optional(),
  dr: z.number().int().positive().optional(),
  mouvement: z.number().int().positive().optional(),
}).superRefine((a, ctx) => {
  if (a.dr === undefined && a.mouvement === undefined) ctx.addIssue({ code: 'custom', path: ['dr'], message: 'Un apport de poursuite donne un DR ou un Mouvement.' });
}), {
  role: { label: 'Rôle', hint: 'Absent : les deux' },
  mouvementPar: { label: 'Compétence de Mouvement', hint: 'La Compétence dont le porteur court la poursuite ; absente : toute' },
  surSonTerrain: { label: 'Sur son terrain', hint: 'Seulement dans un des milieux de sa spécialisation' },
  dr: { label: 'DR' },
  mouvement: { label: 'Mouvement' },
}), { raison: 'l’apport d’un Talent à une poursuite, sous ses conditions propres', ticket: 7389 });

/** Un Test au choix d'un Obstacle, offert à son rôle ou à qui court par sa Compétence de Mouvement, avec Avantage pour
 *  qui porte son objet. CRB 032 l.108-114, l.128-141 */
const voieDObstacleSchema = nommerChamps(z.strictObject({
  skill: ref('skill'),
  role: roleDansLaPoursuiteSchema.optional(),
  mouvementPar: ref('skill').optional(),
  objet: ref('trapping').optional(),
}), {
  skill: { label: 'Compétence' },
  role: { label: 'Rôle', hint: 'Absent : les deux' },
  mouvementPar: { label: 'Compétence de Mouvement', hint: 'La Compétence dont le personnage court la poursuite ; absente : toute' },
  objet: { label: 'Objet', hint: 'L’objet porté qui donne l’Avantage' },
});

/** L'Obstacle d'une rangée : les Tests au choix qui le franchissent. CRB 032 l.108-114, l.128-141 */
export const obstacleDePoursuiteSchema = nommerChamps(z.strictObject({
  voies: z.array(voieDObstacleSchema).min(1),
}), { voies: { label: 'Tests au choix' } });

/** Les modes de touche qu'un combattant arme avant sa Melee Attack, qui la consomme. LDB 62 l.272-274 ; CRB 021 l.63 ;
 *  CRB 021 l.191 ; CRB 021 l.195 */
export const modeDeToucheSchema = enumNomme({ repousse: 'Repousser', battement: 'Battement', desarmement: 'Désarmement', coupBas: 'Coup bas' });
export type ModeDeTouche = z.infer<typeof modeDeToucheSchema>;

/** Les Blessures critiques qu'une règle nomme, par l'id de leur rangée. AA 10 l.397 */
export const blessureNommeeSchema = enumNomme({ 'cheville-tordue': 'Cheville tordue' });

/** CRB 087 l.38 */
export const sangleDeBouclierSchema = structureDuDomaine(nommerChamps(z.strictObject({
  groupe: ref('weaponGroup', undefined, 'melee'),
  targe: ref('apparence', undefined, RACINE_D_APPARENCE),
}), { groupe: { label: 'Groupe maniable à deux mains' }, targe: { label: 'Forme permettant une arme d’Enc 0 en main secondaire' } }),
{ raison: 'les contraintes de maniement propres au port sanglé de la qualité Bouclier', ticket: 6163 });

/** Le Test que joue le tireur pour pointer l'arme avant de tirer : raté, chaque DR d'écart ajoute `parDR` au Test du tir.
 *  DPG 27 l.133 */
export const pointageDeLArmeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  competence: refOuSpec('skill'),
  difficulty: z.lazy(() => difficultySchema),
  parDR: z.number().int().negative(),
}), { competence: { label: 'Compétence du pointage' }, difficulty: { label: 'Difficulté' }, parDR: { label: 'Modificateur du tir par DR d’échec' } }),
{ raison: 'le Test de pointage, que seule la qualité d’une arme déclare', ticket: 7493 });

/** Le Distraire d'un Talent : les Compétences que le porteur teste, au choix, celle que la cible lui oppose et la portée
 *  en mètres (sans portée : toute la mêlée) ; ce que le Distraire gagné fait se déclare en `effects` (`onDistraction`).
 *  LDB 10 l.364 ; CRB 021 l.199 */
export const distraireSchema = structureDuDomaine(nommerChamps(z.strictObject({
  tests: z.array(refOuSpec('skill')).min(1),
  contre: refOuSpec('skill'),
  portee: z.number().positive().optional(),
}), { tests: { label: 'Compétences du porteur' }, contre: { label: 'Compétence de la cible' }, portee: { label: 'portée (m)' } }),
{ raison: 'le Test opposé de Distraire, que seul le talent qui le porte déclare', ticket: 6163 });

/** L'Indice de Peur que cause le porteur d'un Talent : `indice`, ou celui de sa Taille effective (`parTaille`).
 *  CRB 021 l.290 */
export const peurDuPorteurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  indice: z.number().int().min(1),
  parTaille: z.partialRecord(z.lazy(() => sizeCategorySchema), z.number().int().min(1)).optional(),
}), {
  indice: { label: 'Indice' },
  parTaille: { label: 'Indice par Taille', hint: 'Remplace l’Indice pour un porteur de cette Taille' },
}), { raison: 'l’Indice de Peur chiffré d’un Talent : seules les capacités de combat le composent', ticket: 6165 });

/** Les Dégâts qu'une capacité ajoute, par niveau, à la touche d'une arme du `canal`, d'un seul `groupe` ou de tous, dans
 *  la circonstance `quand` ou toujours. LDB 10 l.168, l.208, l.285, l.342 ; CRB 021 l.9, l.71, l.632, l.676 */
export const degatsEnPlusSchema = nommerChamps(z.strictObject({
  canal: genreDArmeSchema,
  groupe: ref('weaponGroup').optional(),
  quand: enumNomme({ charge: 'En Charge', visee: 'En ayant visé', avantage: 'Attaque faite avec l’Avantage' }).optional(),
  degats: z.number().int().min(1),
}), { canal: { label: 'arme' }, groupe: { label: 'Groupe d’armes' }, quand: { label: 'circonstance' }, degats: { label: 'Dégâts par niveau' } });

/** La pénalité de Localisation visée du porteur au `canal` : ramenée à `dr`, effacée sans lui, et effacée quand l'attaque
 *  tient `sansPenaliteSi`. LDB 10 « Tir mortel » ; CRB 021 l.101, l.175 */
export const localisationViseeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  canal: genreDArmeSchema,
  dr: z.number().int().max(-1).optional(),
  sansPenaliteSi: enumNomme({ visee: 'En ayant visé', avantage: 'Attaque faite avec l’Avantage' }).optional(),
}), { canal: { label: 'arme' }, dr: { label: 'pénalité ramenée à (DR)' }, sansPenaliteSi: { label: 'sans pénalité' } }),
{ raison: 'la pénalité de Localisation visée d’un Talent : seules les capacités de combat la composent', ticket: 7376 });

/** Les États dont le porteur gagne un pion de moins à chaque gain. CRB 021 l.332 */
export const gainReduitSchema = structureDuDomaine(nommerChamps(z.strictObject({
  etats: refs('etat', { min: 1 }),
}), { etats: { label: 'États' } }),
{ raison: 'le gain d’État réduit d’un Talent : seules les capacités de combat le composent', ticket: 7376 });

/** Un Défaut que le porteur ignore, de l'arme qu'il emploie ou de l'armure qu'elle frappe, quand cette arme est de l'un
 *  des `groupes`, du `canal`, et porte `avecAtout` ; sans eux, avec toute arme. CRB 021 l.302, l.676 */
export const defautIgnoreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  defaut: ref('quality'),
  groupes: refs('weaponGroup', { min: 1 }).optional(),
  canal: genreDArmeSchema.optional(),
  avecAtout: ref('quality').optional(),
}), { defaut: { label: 'Défaut' }, groupes: { label: 'Groupes d’armes' }, canal: { label: 'arme' }, avecAtout: { label: 'Atout exigé de l’arme' } }),
{ raison: 'le Défaut qu’un Talent ignore : seules les capacités de combat le composent', ticket: 7376 });

/** `DeckCoverClass` (`src/engine/types.ts`) — couvert gradué d'un poste de pont, d'un décor ou d'une capacité : porte
 *  UNIQUE des defs qui le portent (`vehicles`, `naval-traits`, `props`, `talents`). */
export const deckCoverSchema = enumNomme({ imparfaite: 'Imparfaite', moyenne: 'Moyenne', totale: 'Totale' });

/** Les crans dont le couvert change : celui que vise le porteur (`attaque`) avec une arme à `avecAtout`, ou celui dont il
 *  s'abrite (`defense`), parmi les classes `depuis`, ou toutes. DPG 21 l.71, l.85 */
export const cransDeCouvertSchema = structureDuDomaine(nommerChamps(z.strictObject({
  cote: enumNomme({ attaque: 'Couvert de sa cible', defense: 'Couvert du porteur' }),
  crans: z.number().int().refine((n) => n !== 0, 'Un changement de couvert compte au moins un cran.'),
  depuis: z.array(deckCoverSchema).min(1).optional(),
  avecAtout: ref('quality').optional(),
}), { cote: { label: 'couvert concerné' }, crans: { label: 'crans' }, depuis: { label: 'classes de couvert concernées' }, avecAtout: { label: 'Atout exigé de l’arme' } }),
{ raison: 'les crans de couvert d’un Talent : seules les capacités de combat les composent', ticket: 7493 });

/** Les PA de plus que l'Atout `avecAtout` du porteur entame, par niveau. DPG 21 l.71 */
export const degatsDArmureEnPlusSchema = structureDuDomaine(nommerChamps(z.strictObject({
  avecAtout: ref('quality'),
}), { avecAtout: { label: 'Atout exigé de l’arme' } }),
{ raison: 'les Dégâts d’armure d’un Talent : seules les capacités de combat les composent', ticket: 7493 });

/** L'Indice de l'Atout `atout` d'une arme de l'un des `groupes`, relevé de 1 par niveau. DPG 21 l.179 */
export const indiceDAtoutEnPlusSchema = structureDuDomaine(nommerChamps(z.strictObject({
  atout: ref('quality'),
  groupes: refs('weaponGroup', { min: 1 }),
}), { atout: { label: 'Atout' }, groupes: { label: 'Groupes d’armes' } }),
{ raison: 'l’Indice d’Atout relevé par un Talent : seules les capacités de combat le composent', ticket: 7493 });

/** Les pions d'un État dont le porteur ignore les pénalités (`penalites`) ou les effets de fin de Round (`finDeRound`) :
 *  `base`, plus 1 par niveau. LDB 10 « Endurci » ; DPG 21 l.187 */
export const pionsIgnoresSchema = structureDuDomaine(nommerChamps(z.strictObject({
  etat: ref('etat'),
  de: enumNomme({ penalites: 'Pénalités', finDeRound: 'Effets de fin de Round' }),
  base: z.number().int().min(1).optional(),
}), { etat: { label: 'État' }, de: { label: 'ce qui est ignoré' }, base: { label: 'pions ignorés d’office', hint: 'S’ajoutent au pion par niveau' } }),
{ raison: 'les pions d’État qu’un Talent ignore : seules les capacités de combat les composent', ticket: 7493 });

/** Ce que le porteur ajoute, par niveau, au jet de Blessure critique d'un Coup Critique d'une arme du `groupe`.
 *  DPG 21 l.109 */
export const severiteEnPlusSchema = structureDuDomaine(nommerChamps(z.strictObject({
  groupe: ref('weaponGroup'),
  parNiveau: z.number().int().min(1),
}), { groupe: { label: 'Groupe d’armes' }, parNiveau: { label: 'au jet, par niveau' } }),
{ raison: 'la sévérité relevée par un Talent : seules les capacités de combat la composent', ticket: 7493 });

/** Ce que multiplie chaque niveau du nombre de personnes qu'influence le porteur par la Compétence `par`. LDB 10 l.419-440, l.866-884 */
export const auditoireSchema = structureDuDomaine(nommerChamps(z.strictObject({
  par: ref('skill'),
  fois: z.array(z.number().int().positive()).min(1),
}), { par: { label: 'Compétence' }, fois: { label: 'multiplicateur, par niveau' } }),
{ raison: 'l’auditoire qu’un Talent multiplie : seules les capacités de combat le composent', ticket: 7696 });

/** Le modificateur d'une attaque de mêlée du porteur contre une cible à l'État `etat`, qu'il attaque d'en dessous.
 *  DPG 21 l.195 */
export const surprendreDEnDessousSchema = structureDuDomaine(nommerChamps(z.strictObject({
  etat: ref('etat'),
  mod: z.number().int(),
}), { etat: { label: 'État de la cible' }, mod: { label: 'modificateur' } }),
{ raison: 'le bonus d’une attaque d’en dessous : seules les capacités de combat le composent', ticket: 7493 });

/** Ce que laisse une réussite d'au plus `drMax` DR à un Test d'Exposition. CRB 043 l.26, l.33, l.40 */
const palierDeReussiteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  drMax: z.number().int().min(0),
  points: z.number().int().min(1),
}), { drMax: { label: 'DR au plus' }, points: { label: 'Points' } }),
{ raison: 'le palier d’un Test d’Exposition : seules les Influences corruptrices le composent', ticket: 7376 });

/** Points gagnés à l'issue d'un Test d'Exposition d'une influence : ceux de l'échec, et ceux que laisse une réussite, au
 *  premier palier qui la couvre ; au-delà, aucun. LDB 19 l.35, l.48, l.58 ; CRB 043 l.26, l.33, l.40 */
const gainDInfluenceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  echec: z.number().int().min(0),
  reussite: z.array(palierDeReussiteSchema),
}).superRefine((g, ctx) => {
  if (g.reussite.some((p, i) => i > 0 && p.drMax <= g.reussite[i - 1].drMax)) ctx.addIssue({ code: 'custom', path: ['reussite'], message: 'Les paliers de réussite vont par DR croissant.' });
}), { echec: { label: 'À l’échec' }, reussite: { label: 'À la réussite' } }),
{ raison: 'les Points de Corruption d’une influence : seule la règle des Influences corruptrices les compose', ticket: 7376 });

/** Les Points de Corruption gagnés, par influence. LDB 19 l.35, l.48, l.58 ; CRB 043 l.26, l.33, l.40 */
export const gainsDeCorruptionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  mineure: gainDInfluenceSchema, moderee: gainDInfluenceSchema, majeure: gainDInfluenceSchema,
}), { mineure: { label: 'Mineure' }, moderee: { label: 'Modérée' }, majeure: { label: 'Majeure' } }),
{ raison: 'les Points de Corruption par influence : seule la règle des Influences corruptrices les compose', ticket: 7376 });

/** Quand se prend l'usage de séance qui décide l'issue d'un Test (op `issueDeSeance`). LDB 10 l.1016-1020 ; CRB 021 l.514 */
export const momentDeLUsageSchema = enumNomme({ avantLeJet: 'Avant le jet', toutMoment: 'Avant ou après le jet' });

/** Ce que devient, à une issue de son Test, le gain que le porteur tire de sa Carrière : multiplié par `facteur`, puis accru
 *  de `couronnes`. CRB 021 l.169, l.238, l.736 */
const gainDeCarriereAjusteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  facteur: z.number().int().min(0).optional(),
  couronnes: z.number().int().min(1).optional(),
}), { facteur: { label: 'Multiplié par', hint: 'Zéro : aucun gain' }, couronnes: { label: 'Couronnes en plus' } }),
{ raison: 'l’ajustement d’un gain de Carrière : seuls les revenus d’un Talent le composent', ticket: 7376 });

/** Ce qu'un Talent fait des gains de la Carrière de son porteur : `par`, les Compétences qu'il peut tester au lieu de sa
 *  Compétence de gain, et l'ajustement ne vaut alors qu'à ce Test ; `parcoursAvec`, seulement dans une Carrière dont le
 *  parcours donne ce Talent. CRB 021 l.169, l.236-238, l.576, l.736 */
export const revenusDuTalentSchema = structureDuDomaine(nommerChamps(z.strictObject({
  par: refs('skill', { min: 1 }).optional(),
  parcoursAvec: ref('talent').optional(),
  reussite: gainDeCarriereAjusteSchema.optional(),
  echec: gainDeCarriereAjusteSchema.optional(),
}), {
  par: { label: 'Au lieu de la Compétence de gain', hint: 'Au choix du porteur ; l’ajustement ne vaut qu’à ce Test' },
  parcoursAvec: { label: 'Dans une Carrière au parcours de', hint: 'Absent : dans toute Carrière' },
  reussite: { label: 'À la réussite' },
  echec: { label: 'À l’échec' },
}), { raison: 'les gains de Carrière d’un Talent : seules les capacités de combat le composent', ticket: 7376 });

/** Le prix en PX de toute Augmentation des Compétences que vise `skill`, ou de toutes les autres spécialisations sous
 *  `sauf`. CRB 021 l.382 */
export const augmentationsAPrixFixeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  skill: refOuSpec('skill'),
  sauf: z.literal(true).optional(),
  px: z.number().int().min(1),
}), { skill: { label: 'Compétence' }, sauf: { label: 'Exclure la spécialisation' }, px: { label: 'PX par Augmentation' } }),
{ raison: 'le prix fixe d’une Augmentation : seules les capacités de combat le composent', ticket: 7376 });

/** Ce qu'un Talent change à l'entrée de son porteur dans une Carrière : celles qui comptent de la Classe de la sienne, le
 *  Talent que doit donner le parcours d'une Carrière neuve, et les Talents dont il lève cette exigence.
 *  CRB 021 l.171, l.374, l.440 */
export const entreeEnCarriereSchema = structureDuDomaine(nommerChamps(z.strictObject({
  memeClasse: refs('career', { min: 1 }).optional(),
  parcoursAvec: ref('talent').optional(),
  leve: refs('talent', { min: 1 }).optional(),
}), {
  memeClasse: { label: 'Carrières de sa Classe', hint: 'Comptées de la même Classe que la Carrière du porteur' },
  parcoursAvec: { label: 'Parcours exigé avec', hint: 'Une Carrière neuve dont aucun niveau ne donne ce Talent est fermée' },
  leve: { label: 'Lève l’exigence de', hint: 'Les Talents dont le parcours exigé ne vaut plus' },
}), { raison: 'l’entrée en Carrière du porteur d’un Talent : seules les capacités de combat la composent', ticket: 7376 });

/** Les ouvrages qu'un Talent vise : ceux de l'un des `groupes` d'objets, faits par l'un des `metiers`. CRB 021 l.149, l.482 */
const ouvragesDeMetier = {
  metiers: z.array(refOuSpec('skill')).min(1),
  groupes: refs('weaponGroup', { min: 1 }),
};
const LIBELLES_DES_OUVRAGES = { metiers: { label: 'Métiers' }, groupes: { label: 'Groupes d’objets' } } as const;
/** CRB 021 l.149 */
const concoctionSchema = structureDuDomaine(nommerChamps(z.strictObject(ouvragesDeMetier), LIBELLES_DES_OUVRAGES),
  { raison: 'les ouvrages menés sans atelier par un Talent : seules les capacités de combat les composent', ticket: 7376 });
/** CRB 021 l.482 */
const dosesEnPlusSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...ouvragesDeMetier, doses: z.number().int().min(1) }),
  { ...LIBELLES_DES_OUVRAGES, doses: { label: 'Doses en plus' } }),
{ raison: 'les doses qu’un Talent ajoute à ses ouvrages : seules les capacités de combat les composent', ticket: 7376 });

/** L'objet que le porteur d'un Talent tire de ses poches et paie à l'instant : Encombrement au plus `encMax`, `parSeance`
 *  fois par niveau et par séance, puis `puisChance` Points de Chance par usage (absent : plus aucun). Ce qu'il est crédible
 *  d'avoir acheté se borne à la Disponibilité `disponibilites`, valeur maison que `maison` motive. LDB 10 ; CRB 021 l.740 */
export const objetPrevuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  encMax: z.number().int().min(0),
  parSeance: z.number().int().min(1),
  puisChance: z.number().int().min(1).optional(),
  disponibilites: z.array(availabilitySchema).min(1),
  maison: maisonSchema,
}), {
  encMax: { label: 'Encombrement maximum' },
  parSeance: { label: 'usages par séance et par niveau' },
  puisChance: { label: 'puis, Points de Chance par usage', hint: 'Absent : aucun usage de plus' },
  disponibilites: { label: 'Disponibilités crédibles' },
  maison: { label: 'arbitrage maison' },
}), { raison: 'l’objet prévu d’un Talent : seules les capacités de combat le composent', ticket: 7376 });

/** Les capacités de combat d'une affliction psychologique active (`featuresOf`), sous-ensemble de `combatFeatureSchema`.
 *  CRB 041 l.31 */
export const combatDePsychologieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  degatsEnPlus: z.array(degatsEnPlusSchema).min(1).optional(),
}), { degatsEnPlus: { label: 'Dégâts en plus' } }),
{ raison: 'les capacités de combat d’une affliction psychologique : seul le def des Psychologies les compose', ticket: 6165 });

const capacitesDeCombatSchema = z.lazy(() =>
  nommerChamps(z.strictObject({
    /** Pénalité de main secondaire transformée par niveau (Ambidextre, LDB 10 : -20 → -10 à 1×, 0 à `zeroAt`).
     *  DÉCLARATIF (`offHandPenalty(c)` l'interprète) — jamais une hook-fonction, 100 % donnée éditable. */
    offHandPenalty: nommerChamps(z.strictObject({ perLevel: z.number(), zeroAt: z.number() }), { perLevel: { label: "par niveau" }, zeroAt: { label: "seuil de zéro" } }).optional(),
    /** Modes d'attaque ajoutés par la capacité (Maniement de deux armes → ['dual-wield']). */
    attackModes: z.array(z.string()).optional(),
    /** Pénalité aux défenses du porteur après une double frappe, jusqu'au début de son prochain Tour
     *  (Maniement de deux armes, LDB 10 l.773). Lue par `dualStrikeDefensePenalty(c)`. */
    dualStrikeDefense: z.number().optional(),
    /** CRB 021 l.232 */
    secondeArmeSansMomentum: z.boolean().optional(),
    /** CRB 021 l.232 */
    paradeADeuxArmes: refs('apparence', { sousListe: RACINE_D_APPARENCE }).optional(),
    // ── Dégâts (× niveau) ──────────────────────────────────────────────────────
    /** LDB 10 l.168, l.208, l.285, l.342 ; CRB 021 l.9, l.71, l.632, l.676 */
    degatsEnPlus: z.array(degatsEnPlusSchema).min(1).optional(),
    /** Tueur : Bonus de Force = Bonus d'Endurance de la cible s'il est plus élevé. */
    slayer: z.boolean().optional(),
    /** Robuste : réduit tous les Dégâts SUBIS de niveau (min 1 Blessure). */
    damageReduction: z.boolean().optional(),
    /** Frappe blessante : +niveau Blessures quand on inflige une Blessure Critique. */
    critExtraWounds: z.boolean().optional(),
    /** Tir sûr : ignore niveau PA de la cible au tir. */
    rangedAPIgnore: z.boolean().optional(),
    // ── Modificateurs de Test d'attaque ────────────────────────────────────────
    /** Les qualités d'arme avec lesquelles le porteur vise la Tête sans pénalité de Localisation visée. LDB 10 */
    ignoreCalledShotHead: refs('quality').optional(),
    /** LDB 10 « Tir mortel » ; CRB 021 l.101, l.175 */
    localisationVisee: localisationViseeSchema.optional(),
    /** CRB 021 l.302, l.676 */
    defautsIgnores: z.array(defautIgnoreSchema).min(1).optional(),
    /** Les Atouts que gagne une arme improvisée aux mains du porteur. CRB 021 l.640 */
    qualitesDesImprovisees: refs('quality', { min: 1 }).optional(),
    /** Les règles chiffrées (`regles.json`) dont le porteur ignore les lignes : Tireur d'élite (taille de la cible au tir),
     *  Combattant en espace clos (espace clos) ; couvert ou à terre de sa cible, longueur d'arme de son adversaire.
     *  LDB 10 ; CRB 021 l.336, l.588 */
    reglesIgnorees: refs('regle', { min: 1 }).optional(),
    /** Tireur embusqué : aucune pénalité à Longue portée, moitié à Portée extrême. */
    sniper: z.boolean().optional(),
    // ── Initiative / économie d'action ─────────────────────────────────────────
    /** Combat instinctif : +10 × niveau à l'Initiative de combat. */
    initiativeBonus: z.boolean().optional(),
    /** Tir rapide : tire hors de l'ordre d'Initiative si l'arme à distance est chargée (pré-emption gratuite). */
    strikeFirstRanged: z.boolean().optional(),
    /** LDB 10 l.998 ; LDB 10 l.62 */
    reloadDR: z.enum(['all', 'blackpowder']).optional(),
    /** CRB 021 l.498 */
    reduitLaRecharge: z.boolean().optional(),
    /** Sprinter : Mouvement +1 quand on Court. */
    runBonus: z.boolean().optional(),
    /** Fuite ! : Mouvement +1 quand on Fuit. */
    fleeBonus: z.boolean().optional(),
    /** CRB 021 l.278 */
    fuiteSansBrise: z.boolean().optional(),
    /** Le Désengagement réussi du porteur lui verse un Move de plus, loin de son adversaire. CRB 021 l.278 */
    moveDeFuite: z.literal(true).optional(),
    /** Le porteur dont un adversaire se Désengage peut tenter la fiche `desengagement` › `poursuivre`. CRB 021 l.510 */
    poursuitQuiSeDesengage: z.literal(true).optional(),
    /** AA 13 l.68 ; CRB 021 l.161, l.278, l.510, l.538, l.628, l.656 */
    poursuite: apportDePoursuiteSchema.optional(),
    // ── Défense / Avantage ─────────────────────────────────────────────────────
    /** Porte-Bouclier (LDB 10 l.972) : +niveau Avantage quand on se défend au Bouclier et qu'on PERD le
     *  Test opposé (consolation d'une situation désespérée — pas sur une défense gagnée). */
    shieldAdvantage: z.boolean().optional(),
    /** Réaction défensive à coût d'Avantages de réserve (Porte-Bouclier variante « Avantage de groupe »,
     *  AA 13 l.84) : quand on se défend au Bouclier, 1×/Round, dépenser `cost` Avantages soit pour causer des
     *  Dégâts « comme s'il s'agissait de son Action », soit pour repousser l'attaquant de 2 m et se
     *  désengager. Déclarée en DONNÉE (variante `variants[].combat`, active en mode Avantage de groupe) ;
     *  offerte par le chooser de défense (`shieldReactionCost`), débitée par `campSpend`, résolue par
     *  `applyShieldReaction`. */
    advantageDefenseReaction: nommerChamps(z.strictObject({ avantage: z.number() }), { avantage: { label: "Avantage" } }).optional(),
    /** Contre-attaque en gagnant un Test opposé de défense en mêlée (Champion LDB 85 sans condition d'arme ;
     *  Riposte LDB 10 avec `counterRequiresFastParry`). GÉNÉRIQUE : tout talent/trait qui le déclare contre. */
    counterOnDefenseWin: z.boolean().optional(),
    /** La contre-attaque exige une arme de PARADE Rapide (Riposte ; Champion ne l'exige pas). */
    counterRequiresFastParry: z.boolean().optional(),
    /** La contre-attaque se DÉCLARE, au plus Niveau fois par Round (Riposte LDB 10 l.1037). */
    counterDeclaredPerLevel: z.boolean().optional(),
    /** Renversement : en gagnant le Test opposé de Corps à corps, prend TOUS les Avantages adverses au lieu de +1. */
    stealAdvantage: z.boolean().optional(),
    /** Renversement — variante « Avantage de groupe » (AA 13 l.92-98) : prend 1 Avantage dans la réserve
     *  ADVERSE (au lieu de tout l'Avantage individuel de l'adversaire), l'ajoute à sa réserve, sans Dégât. */
    stealOne: z.boolean().optional(),
    /** Coude-à-coude — variante « Avantage de groupe » (AA 13 l.43) : « compte comme deux combattants »
     *  au décompte de domination de fin de Round (transfert d'Avantage). Poids par défaut 1. */
    transferWeight: z.number().optional(),
    /** Artilleur / Rechargement rapide — variante « Avantage de groupe » (AA 13 l.9/90) : recharger une
     *  arme pendant un combat compte comme une Action Évaluer → +1 Avantage supplémentaire au rechargement. */
    reloadAssessAdvantage: z.boolean().optional(),
    /** Cavalier émérite — variante « Avantage de groupe » (AA 13 l.25) : Taille considérée égale à celle de
     *  la monture pour résister à la Peur/Terreur causée UNIQUEMENT par la Taille de l'adversaire. */
    fearSizeAsMount: z.boolean().optional(),
    /** Le porteur dirige l'Action de sa monture sans Test ni Action. AA 09 l.30 */
    dirigeSansAction: z.boolean().optional(),
    /** Impitoyable — variante « Avantage de groupe » (AA 13 l.74) : le coût d'Avantage d'une Retraite
     *  stratégique (Désengagement, défaut 2 Avantages, AA 11 l.37) tombe à cette valeur pour le porteur. */
    retreatCost: z.number().optional(),
    /** Impitoyable (LDB 10 l.591) : au Désengagement « Sacrifier l'Avantage », GARDE niveau Avantages au
     *  lieu de tomber à 0 (× niveau). */
    keepAdvantageOnDisengage: z.boolean().optional(),
    /** Impitoyable (LDB 10 l.591) : peut Sacrifier l'Avantage pour se Désengager MÊME avec moins d'Avantage
     *  que ses adversaires (relâche la garde de supériorité stricte). */
    disengageWithLessAdvantage: z.boolean().optional(),
    /** Battement — variante « Avantage de groupe » (AA 13 l.17) : manœuvre d'Action retirant de l'Avantage
     *  à la réserve ADVERSE (−1 sur Succès de Corps à corps, −1 de plus à 6 DR). Le porteur peut la déclarer. */
    battement: z.boolean().optional(),
    /** Le Distraire que le porteur déclare au prix de son Mouvement. LDB 10 l.364 ; AA 13 l.51 ; CRB 021 l.199 */
    distraire: distraireSchema.optional(),
    /** Le Test opposé de Corps à corps du Désarmer que le porteur déclare pour une Action. LDB 10 l.306 */
    desarmer: z.literal(true).optional(),
    /** La Compétence en laquelle la cible d'une Melee Attack du porteur défend quand il la feinte. CRB 021 l.262 */
    feinte: refOuSpec('skill').optional(),
    /** Un allié se désengage librement d'un adversaire avec qui le porteur est aussi Engagé. CRB 021 l.228 */
    couvreLeDesengagement: z.literal(true).optional(),
    /** Au contact d'un allié actif qui porte aussi cette capacité, le porteur garde un Avantage par niveau de ceux qu'un ennemi
     *  lui fait perdre. LDB 10 l.279 */
    gardeLAvantagePerdu: z.literal(true).optional(),
    /** Le porteur peut perdre le Momentum pour le donner aux alliés adjacents qui portent aussi cette capacité.
     *  CRB 021 l.228 */
    transmetLElanAuRang: z.literal(true).optional(),
    /** L'Esquive gagnée du porteur le dégage de l'attaquant et lui ouvre un pas de deux yards. CRB 021 l.616 */
    esquiveDegage: z.literal(true).optional(),
    /** Toute chute du porteur compte comme délibérée. CRB 021 l.109 */
    chuteToujoursDeliberee: z.literal(true).optional(),
    /** Le mode de touche que le porteur arme (`Combatant.modeDeTouche`). CRB 021 l.63 */
    armeLeModeDeTouche: modeDeToucheSchema.optional(),
    /** Les camps du Surnombre où le porteur compte niveau personnes de plus. LDB 10 l.765 ; CRB 021 l.137 */
    outnumberCount: z.array(enumNomme({ attaque: 'Attaque', defense: 'Défense' })).optional(),
    /** Cœur vaillant : tente de retirer le Brisé même Engagé (Calme en fin de Round). */
    braveheart: z.boolean().optional(),
    /** CRB 021 l.332 */
    gainReduit: gainReduitSchema.optional(),
    /** Le porteur capable de Frénésie y entre sans Test, et n'en sort pas Exténué. CRB 021 l.59 */
    frenesieMaitrisee: z.literal(true).optional(),
    /** Sans peur (LDB 10 l.1051) : PAS une immunité — détecte que le porteur a le Talent contre
     *  l'Ennemi spécifié (`ctx.spec` ; sans spec — talent ACCORDÉ par Flambeau de Vertu/Cœurs
     *  ardents — toutes sources). L'effet réel (un seul Test de Calme Accessible (+20), qui PEUT
     *  échouer) est résolu par `sansPeurVs`/`psychTest`/`pasDePeur` (psychology.ts). */
    fearImmune: z.boolean().optional(),
    /** Les Psychologies auxquelles le porteur est immunisé quand leur source est du groupe de `ctx.spec` (toute source
     *  sans spécialisation). CRB 021 l.258 */
    immunitePsyEnvers: refs('psychology').optional(),
    /** LDB 10 « Endurci » ; DPG 21 l.187 */
    pionsIgnores: z.array(pionsIgnoresSchema).min(1).optional(),
    /** DPG 21 l.71, l.85 */
    cransDeCouvert: z.array(cransDeCouvertSchema).min(1).optional(),
    /** DPG 21 l.71 */
    degatsDArmureEnPlus: degatsDArmureEnPlusSchema.optional(),
    /** DPG 21 l.179 */
    indiceDAtoutEnPlus: indiceDAtoutEnPlusSchema.optional(),
    /** DPG 21 l.109 */
    severiteEnPlus: severiteEnPlusSchema.optional(),
    /** Les États du porteur sans effet sur une attaque, la sienne comme celle qui le vise. DPG 21 l.195 */
    etatsSansEffetSurLAttaque: refs('etat', { min: 1 }).optional(),
    /** DPG 21 l.195 */
    surprendreDEnDessous: surprendreDEnDessousSchema.optional(),
    /** Prix en Points de Chance du tourbillon, l'attaque qui frappe tous les adversaires Engagés. DPG 21 l.203 */
    tourbillon: z.number().int().min(1).optional(),
    // ── Magie / psychologie ────────────────────────────────────────────────────
    /** Harmonisation aethyrique : pas d'Incantation Imparfaite sur un double RÉUSSI de Focalisation. */
    focusNoMiscastOnDouble: z.boolean().optional(),
    /** Diction instinctive : pas d'Incantation Imparfaite sur un double RÉUSSI de Langue (Magick). */
    castNoMiscastOnDouble: z.boolean().optional(),
    /** Ce que le porteur peut ajouter à un résultat de la table des Imparfaites Mineures ; sous 01, aucune Imparfaite.
     *  CRB 021 l.342 */
    imparfaiteMineure: z.number().int().max(-1).optional(),
    /** Blessures de plus qu'inflige un Miracle du porteur qui blesse. CRB 021 l.316 */
    blessuresDeMiracle: z.number().int().min(1).optional(),
    /** CRB 021 l.728 */
    incantationLibre: incantationLibreSchema.optional(),
    /** Ce qui divise le temps d'une réparation du porteur, augmenté dans son Métier. CRB 021 l.688 */
    reparationPlusRapide: z.number().int().min(2).optional(),
    /** Effrayant : le porteur a un Indice de Peur égal à son niveau. LDB 10 « Effrayant » */
    causesFear: z.boolean().optional(),
    /** Effrayant chiffré : l'Indice `indice`, ou celui de la Taille du porteur (`parTaille`). CRB 021 l.290 */
    peurChiffree: peurDuPorteurSchema.optional(),
    // ── Tests hors combat ──────────────────────────────────────────────────────
    /** Inverse un Test RATÉ de la Compétence référencée s'il devient réussi (Sociable → Ragot, Studieux →
     *  Recherche…). Réfs STRUCTURÉES `{ id, spec? }` (jamais un match par libellé) ; `capDR` plafonne le DR
     *  (Pansement +1). TOUJOURS une LISTE : un Talent peut couvrir plusieurs Compétences en « ou »
     *  (Pilote → Ramer OU Voile, LDB 10 l.964). `contexte` : le Test que le Talent vise (LDB 10 l.899, l.966). `libre` :
     *  l'inversion se joue quelle que soit l'issue (DPG 21 l.205). */
    reverseFailed: nommerChamps(z.strictObject({ skills: z.array(refOuSpec('skill')).min(1), capDR: z.number().optional(), contexte: contexteDeTestSchema.optional(), libre: z.literal(true).optional() }), { libre: { label: 'quelle que soit l’issue' }, skills: { label: "Compétences" }, capDR: { label: "limite de DR" }, contexte: { label: "contexte du Test" } }).optional(),
    // ── Économie / social ──────────────────────────────────────────────────────
    /** Négociateur : LDB 10 l.818 ; appliqué par `engine/bargain`. */
    bargainBonus: z.boolean().optional(),
    /** Au-delà du dernier niveau, toute l'assistance. LDB 10 l.419-440, l.866-884 ; AA 12 l.41 */
    auditoire: auditoireSchema.optional(),
    /** Suborneur : la part d'un pot-de-vin que chaque niveau laisse à payer, en pour cent ; au-delà du dernier, la sienne. LDB 11 l.63 */
    partDuPotDeVin: z.array(z.number().int().min(1).max(100)).min(1).optional(),
    // ── Capacités diverses (hors combat direct) ──────────────────────────────────
    /** Points d'Encombrement portés en plus, par niveau. LDB 10 l.271 ; CRB 021 l.644, l.660 */
    encumbranceBonus: z.lazy(() => formuleSansTirageSchema).optional(),
    /** DR aux Tests opposés de Force, par niveau. CRB 021 l.644 */
    forceOpposee: z.number().int().min(1).optional(),
    /** Les Compétences au Test opposé desquelles un double du porteur lui laisse relancer le jet adverse. CRB 021 l.97 */
    relanceAdverseSurDouble: z.array(refOuSpec('skill')).min(1).optional(),
    /** Les Compétences au Test étendu desquelles le DR d'un Test réussi du porteur compte double. CRB 021 l.608 */
    doubleLeProgresEtendu: z.array(refOuSpec('skill')).min(1).optional(),
    /** Le porteur compte un Échelon au moins au-dessus de qui n'est d'aucun de ces Groupes. CRB 021 l.440 */
    echelonAuDessusSauf: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
    /** Les Compétences qu'un Échelon supérieur ne pénalise plus, et qui y gagnent l'Avantage. CRB 021 l.672 */
    aupresDUnEchelonSuperieur: refs('skill', { min: 1 }).optional(),
    /** CRB 021 l.169, l.236-238, l.736 */
    revenus: revenusDuTalentSchema.optional(),
    /** CRB 021 l.171, l.374, l.440 */
    entreeEnCarriere: entreeEnCarriereSchema.optional(),
    /** CRB 021 l.382 */
    augmentationsA: augmentationsAPrixFixeSchema.optional(),
    /** Doses que donnent en plus les ouvrages du porteur, par niveau. CRB 021 l.482 */
    dosesEnPlus: dosesEnPlusSchema.optional(),
    /** Les ouvrages dont une Activité est gratuite par séance, sans atelier, et qui se perdent à l'intermède suivant.
     *  CRB 021 l.149 */
    concoction: concoctionSchema.optional(),
    /** La voie où le porteur compte pour deux dans l'équipage minimum. CRB 021 l.452, l.732 */
    compteDoubleDansLEquipage: ref('voieDeDeplacement').optional(),
    /** Points de Corruption ajoutés au seuil, par niveau (`corruptionThreshold`). LDB 10 ; CRB 021 l.494 */
    corruptionThreshold: z.lazy(() => formuleSansTirageSchema).optional(),
    /** Une fois par séance, avant le jet, un Test joué sans aucun modificateur négatif. CRB 021 l.652 */
    sansMalusParSeance: z.literal(true).optional(),
    /** LDB 10 ; CRB 021 l.740 */
    objetPrevu: objetPrevuSchema.optional(),
    /** Blessures de plus rendues par chaque Test qui en guérit. CRB 021 l.534 */
    guerisonEnPlus: z.number().int().min(1).optional(),
    /** Chirurgie (LDB 10) : débloque le mode de soin chirurgical (healing/partyFlow : fracture/amputation). */
    surgery: z.boolean().optional(),
    /** AA 07 l.67 ; CRB 038 l.98 */
    exclutMortSubite: z.literal(true).optional(),
    // ── Incantation (apprentissage des sorts — grimoire.ts) ──────────────────────
    /** Talent de lanceur (LDB 10) : famille d'incantation qu'il ouvre (Magie mineure → 'mineure',
     *  Magie des Arcanes → 'arcane', Invocation → 'invocation', Béni → 'beni', Magie du Chaos → 'chaos').
     *  La spécialisation (Domaine/Culte) est portée par `ctx.spec`. Remplace le name-match de grimoire. */
    castingKind: castingKindSchema.optional(),
    /** Le Domaine que le Talent ouvre, et lui seul, à la place de sa Spécialisation. HEPG 38 l.23 */
    domaine: ref('domain').optional(),
    /** HEPG 38 l.21 */
    surincantationParNiveau: z.number().int().min(1).optional(),
    /** LDB 10 l.625, l.681-687, l.705-709, l.715 ; CRB 021 l.31-35, l.115-121, l.346, l.466, l.744 */
    apprentissage: apprentissageDesSortsSchema.optional(),
    /** Commandant d'équipe (AA 13 l.29-35) : peut DIRIGER une équipe servant une Arme d'équipe « à portée
     *  de voix » (Test de Commandement Intermédiaire) — sur réussite, l'équipe tire au score de Projectiles
     *  du Personnage. Lu par `hasCommandTeam` (affordance + substitution `noyau/monde/commandTeam`). */
    commandTeam: z.boolean().optional(),
    /** Chanson de marin (MDG 09 l.32-40) : peut ENTONNER une chanson de marin connue (une spec du Talent =
     *  une chanson apprise, l.36) — Test de Divertissement (Chant), effet 3 min + DR sur tout l'équipage,
     *  une seule chanson par quart. Lu par `shantySingers` (affordance) + `chanterLaChanson` (state). */
    seaShanty: z.boolean().optional(),
    /** Les dés que le porteur lance deux fois pour garder l'un (`lanceDeuxFois`, garde `rollSeam.gardeDeDeuxJets`). MSRC 17 l.307 */
    deuxJets: z.array(genreDeDeuxJetsSchema).optional(),
  }), { offHandPenalty: { label: "malus de main secondaire" }, attackModes: { label: "modes d’attaque" }, dualStrikeDefense: { label: "pénalité de défense après double frappe" }, secondeArmeSansMomentum: { label: "seconde arme sans Momentum" }, paradeADeuxArmes: { label: "formes qui gagnent la Parade à deux armes", texte: { regime: "technique" } }, degatsEnPlus: { label: "Dégâts en plus" }, slayer: { label: "tueur" }, damageReduction: { label: "réduction des dégâts" }, critExtraWounds: { label: "Blessures critiques supplémentaires" }, rangedAPIgnore: { label: "armure ignorée au tir" }, ignoreCalledShotHead: { label: "qualités qui ignorent la visée à la tête" }, localisationVisee: { label: "pénalité de Localisation visée" }, defautsIgnores: { label: "Défauts ignorés" }, qualitesDesImprovisees: { label: "Atouts des armes improvisées" }, reglesIgnorees: { label: "règles ignorées" }, sniper: { label: "tireur d’élite" }, initiativeBonus: { label: "bonus d’Initiative" }, strikeFirstRanged: { label: "tirer le premier" }, reloadDR: { label: "DR de rechargement" }, reduitLaRecharge: { label: "Recharge réduite de 1" }, runBonus: { label: "bonus de course" }, fleeBonus: { label: "bonus de fuite" }, fuiteSansBrise: { label: "aucun Brisé en choisissant de Fuir" }, moveDeFuite: { label: "un déplacement de plus au Désengagement", hint: "Un Mouvement entier, à part de celui du Tour, qui ne rapproche pas de l’adversaire quitté" }, dirigeSansAction: { label: "dirige sa monture sans Action" }, poursuitQuiSeDesengage: { label: "poursuit qui se Désengage", hint: "À la fin du Tour de l’adversaire parti, un Test : réussi, un Mouvement vers lui, dégagé de tous les autres" }, poursuite: { label: "apport à la poursuite" }, shieldAdvantage: { label: "Avantage du bouclier" }, advantageDefenseReaction: { label: "réaction défensive avec Avantage" }, counterOnDefenseWin: { label: "riposte après défense réussie" }, counterRequiresFastParry: { label: "riposte avec parade rapide" }, counterDeclaredPerLevel: { label: "riposte déclarée, plafond par Niveau" }, stealAdvantage: { label: "vol d’Avantage" }, stealOne: { label: "voler un point" }, transferWeight: { label: "poids transféré" }, reloadAssessAdvantage: { label: "Avantage d’évaluation au rechargement" }, fearSizeAsMount: { label: "Taille de la monture pour la Peur" }, retreatCost: { label: "coût de retraite" }, keepAdvantageOnDisengage: { label: "conserver l’Avantage au désengagement" }, disengageWithLessAdvantage: { label: "désengagement avec moins d’Avantage" }, battement: { label: "battement" }, distraire: { label: "distraction" }, desarmer: { label: "désarmer au Test opposé" }, feinte: { label: "défense imposée par la feinte" }, couvreLeDesengagement: { label: "couvre le désengagement des alliés" }, gardeLAvantagePerdu: { label: "Avantage perdu, gardé au contact du rang" }, transmetLElanAuRang: { label: "Momentum transmis au rang" }, esquiveDegage: { label: "l’Esquive gagnée dégage", hint: "Deux yards de déplacement, plus Engagé avec l’attaquant, sans attaque gratuite" }, chuteToujoursDeliberee: { label: "toute chute est délibérée" }, armeLeModeDeTouche: { label: "mode de touche armé" }, outnumberCount: { label: "nombre pour la supériorité numérique" }, braveheart: { label: "courage" }, gainReduit: { label: "un pion de moins au gain", hint: "États dont chaque gain compte un pion de moins" }, frenesieMaitrisee: { label: "Frénésie maîtrisée", hint: "Entre en Frénésie sans Test et n’en sort pas Exténué" }, fearImmune: { label: "immunité à la Peur" }, immunitePsyEnvers: { label: "immunités psychologiques envers le groupe", hint: "Envers le groupe de la spécialisation, toute source sans spécialisation" }, pionsIgnores: { label: "pions d’État ignorés" }, cransDeCouvert: { label: "crans de couvert" }, degatsDArmureEnPlus: { label: "PA entamés en plus par niveau" }, indiceDAtoutEnPlus: { label: "Indice d’Atout relevé par niveau" }, severiteEnPlus: { label: "sévérité des Coups Critiques" }, etatsSansEffetSurLAttaque: { label: "États sans effet sur l’attaque" }, surprendreDEnDessous: { label: "attaque d’en dessous" }, tourbillon: { label: "tourbillon", hint: "Prix en Points de Chance" }, focusNoMiscastOnDouble: { label: "aucune Imparfaite sur un double réussi de Focalisation" }, castNoMiscastOnDouble: { label: "aucune Imparfaite sur un double réussi d’incantation" }, imparfaiteMineure: { label: "au résultat d’une Imparfaite Mineure", hint: "Au choix du porteur ; sous 01, aucune Imparfaite" }, blessuresDeMiracle: { label: "Blessures en plus d’un Miracle" }, incantationLibre: { label: "incantation en Action gratuite", hint: "Contre le Momentum" }, reparationPlusRapide: { label: "temps de réparation divisé par", hint: "Avec une Augmentation au moins dans le Métier" }, causesFear: { label: "Peur provoquée" }, peurChiffree: { label: "Peur provoquée, chiffrée", hint: "Indice de Peur du porteur, ou celui de sa Taille" }, reverseFailed: { label: "inverser les échecs" }, bargainBonus: { label: "bonus de marchandage" }, auditoire: { label: "auditoire multiplié" }, partDuPotDeVin: { label: "part payée d’un pot-de-vin, par niveau" }, encumbranceBonus: { label: "bonus d’encombrement", hint: "Points d’Encombrement portés en plus, par niveau" }, forceOpposee: { label: "DR aux Tests opposés de Force", hint: "Par niveau" }, relanceAdverseSurDouble: { label: "relance du jet adverse sur un double", hint: "Aux Tests opposés de ces Compétences" }, doubleLeProgresEtendu: { label: "DR doublés d’un Test étendu", hint: "Chaque Test réussi de ces Compétences" }, echelonAuDessusSauf: { label: "un Échelon au-dessus, sauf de", hint: "Face à un membre de ces Groupes, les Statuts se comparent" }, aupresDUnEchelonSuperieur: { label: "auprès d’un Échelon supérieur", hint: "Ces Compétences y perdent leur pénalité et y gagnent l’Avantage" }, revenus: { label: "gains de Carrière" }, entreeEnCarriere: { label: "entrée en Carrière" }, augmentationsA: { label: "Augmentations à prix fixe" }, dosesEnPlus: { label: "doses en plus", hint: "Par ouvrage fabriqué et par niveau" }, concoction: { label: "ouvrages sans atelier", hint: "Une Activité gratuite par séance ; l’ouvrage est perdu à l’intermède suivant" }, compteDoubleDansLEquipage: { label: "compte pour deux dans l’équipage", hint: "Sur ces eaux" }, corruptionThreshold: { label: "seuil de Corruption", hint: "Points ajoutés au seuil, par niveau" }, sansMalusParSeance: { label: "un Test sans modificateur négatif par séance" }, objetPrevu: { label: "objet prévu" }, guerisonEnPlus: { label: "Blessures guéries en plus par Test" }, surgery: { label: "chirurgie" }, exclutMortSubite: { label: "exclusion de la Mort Subite" }, domaine: { label: "Domaine ouvert" }, surincantationParNiveau: { label: "DR de Surincantation par niveau", hint: "Ajoutés au surplus d’un Sort lancé du Domaine ouvert" }, castingKind: { label: "type d’incantation" }, apprentissage: { label: "apprentissage des Sorts" }, commandTeam: { label: "équipe commandée" }, seaShanty: { label: "chant de marin" }, deuxJets: { label: "deux jets, en garder un", hint: "Dés que le porteur lance deux fois avant de choisir le résultat gardé" } }),
);

/** Les capacités de combat d'un Talent ; `parPrise`, celles de sa n-ième prise, qui remplacent celles de la précédente.
 *  CRB 021 l.13, l.17, l.644, l.736 */
export const combatFeatureSchema = z.lazy(() => {
  const capacites = capacitesDeCombatSchema.unwrap();
  const champs = metaDesChamps(capacites, { exigees: true });
  const { encumbranceBonus, forceOpposee, revenus, deuxJets } = champs;
  const unePrise = structureDuDomaine(nommerChamps(capacites.pick({ encumbranceBonus: true, forceOpposee: true, revenus: true, deuxJets: true }), { encumbranceBonus, forceOpposee, revenus, deuxJets }),
    { raison: 'ce que vaut la n-ième prise d’un Talent : seules les capacités de combat le composent', ticket: 7376 });
  return nommerChamps(z.strictObject({ ...capacites.shape, parPrise: z.array(unePrise).min(2).optional() }), {
    ...champs, parPrise: { label: 'par prise', hint: 'Les capacités de la n-ième prise, au total et non en plus' },
  });
});

/**
 * Valeur d'une règle optionnelle du registre `OPTIONAL_RULES` (`src/engine/policy.ts`) SANS sa règle, dont
 * `RuleValue` dérive ; la valeur d'UNE règle, que rend `rule(id)`, est `ValeurDeRegle[id]` (`_ids.generated.ts`).
 */
export const ruleValueSchema = z.union([z.boolean(), z.number(), z.string()]);

/** Garde d'une variante RÉGLÉE : le cœur de règles de la partie (`coeurSchema`), la règle optionnelle visée
 *  (`OPTIONAL_RULES`, `src/engine/policy.ts`) et sa valeur attendue (`equals`, défaut `true`) ; chaque champ présent est
 *  une condition, et la garde en porte au moins une. #563 #1816 */
export const variantWhenSchema = nommerChamps(z.strictObject({
  coeur: coeurSchema.optional(),
  blessures: enumNomme({ coeur: 'Livre de base du cœur', aa: 'Aux Armes' }).optional(),
  rule: idDe('regleOptionnelle').optional(),
  equals: ruleValueSchema.optional(),
}).superRefine((w, ctx) => {
  if (w.coeur === undefined && w.rule === undefined && w.blessures === undefined) ctx.addIssue({ code: 'custom', message: 'condition vide : nommer un cœur (`coeur`), un régime (`blessures`) ou une règle (`rule`)' });
  if (w.equals !== undefined && w.rule === undefined) ctx.addIssue({ code: 'custom', path: ['equals'], message: '`equals` sans `rule` : la valeur attendue nomme sa règle' });
}), { coeur: { label: 'cœur' }, blessures: { label: 'règles de blessures en vigueur' }, rule: { label: "règle" }, equals: { label: "égalité" } });

/**
 * Fabrique de VARIANTE d'un dataset (#563/#564, #1816). Une variante est un PATCH PARTIEL de l'entrée, TYPÉ PAR SON
 * DATASET et RESTREINT à la liste blanche `resolved` des champs qu'il admet ; `document()` la compose depuis l'option
 * `variantes` d'un def (`grammaire/document.ts`). Chaque lecteur lit l'entrée EFFECTIVE du catalogue composé
 * (`entreeDe`, `composer`), jamais la fiche de base : un champ admis lu sur la fiche de base ferait diverger
 * l'affichage et le moteur.
 *
 * Sémantique de fusion : REPLACE par champ DÉCLARÉ, au premier niveau (`entreeEffective`, `src/engine/variantes.ts`) :
 * un champ absent de la variante est hérité de l'entrée de base, un champ présent remplace celui de base EN ENTIER (le
 * livre republie l'entrée entière). `desc`/`source` d'une variante portent la règle stricte 5 (verbatim + folio) comme
 * l'ancre ; `folioIntegrity.mjs` les découvre à toute profondeur (#563).
 *
 * `exigees` : les champs qu'une variante COMPLÈTE déclare tous, `null` disant le champ absent de l'entrée effective ;
 * une variante qui en omet un ne se charge pas (#6165). `nullables` : les champs qu'elle PEUT déclarer `null` sans les
 * devoir (`maison` d'une variante complète : l'entrée exige sa redéclaration quand la base le porte, #7047).
 */
export function variantOf<T extends z.ZodRawShape, K extends Extract<keyof T, string>>(
  entrySchema: z.ZodObject<T>,
  resolved: readonly K[],
  exigees: readonly K[] = [],
  nullables: readonly K[] = [],
) {
  const mask = tableTotale(resolved, () => true);
  const noms = metaDesChamps(entrySchema, { exigees: true });
  const final = marquerProduit(
    (entrySchema.pick(mask as Parameters<typeof entrySchema.pick>[0]) as unknown as z.ZodObject<Pick<T, K>>).partial()
      .extend(tableTotale([...exigees, ...nullables], (cle) => {
        const champ = entrySchema.shape[cle] as unknown as z.ZodType;
        return (champ instanceof z.ZodOptional ? champ.unwrap() as z.ZodType : champ).nullable().optional();
      }))
      .extend({ when: variantWhenSchema })
      .superRefine((v, ctx) => {
        const manquantes = exigees.filter((cle) => !(cle in v));
        if (manquantes.length) ctx.addIssue({ code: 'custom', message: `variante incomplète : déclare ${manquantes.join(', ')} (\`null\` : absent)` });
      }),
    'variantOf',
    'variante',
    tableTotale(resolved, (cle) => entrySchema.shape[cle]),
  );
  return nommerChamps(final, {
    ...tableTotale(resolved, cle => noms[cle]),
    when: { label: 'condition' },
  } as MetaDesChamps<typeof final.shape>);
}

/**
 * Recette de détail de surface (`DetailRecipe`, `src/data/schemas/materials.types.ts`) — portée par le champ
 * optionnel `detail` de 2 datasets d'apparence (`terrains.json` et `structureAppearance.json`). Reflet
 * STRICT de l'interface TS (mêmes sous-objets/champs requis).
 */
export const detailRecipeSchema = nommerChamps(z.strictObject({
  courses: nommerChamps(z
    .strictObject({
      hM: z.number(),
      joint: z.string(),
      jointW: z.number(),
      stagger: z.number().optional(),
      blockWM: z.tuple([z.number(), z.number()]).optional(),
      edgeWobble: z.number().optional(),
      paletteVar: z.number().optional(),
    }), { hM: { label: "hauteur en mètres" }, joint: { label: "joint" }, jointW: { label: "largeur du joint" }, stagger: { label: "décalage des rangs" }, blockWM: { label: "largeur de bloc en mètres" }, edgeWobble: { label: "irrégularité des arêtes" }, paletteVar: { label: "variation de palette" } })
    .optional(),
  timber: nommerChamps(z
    .strictObject({
      postEveryM: z.number(),
      braces: z.enum(['X', 'V']).optional(),
      wM: z.number(),
      color: z.string(),
    }), { postEveryM: { label: "espacement des poteaux" }, braces: { label: "consoles" }, wM: { label: "largeur en mètres" }, color: { label: "couleur" } })
    .optional(),
  tintVar: z.number().optional(),
}), { courses: { label: "rangs" }, timber: { label: "charpente" }, tintVar: { label: "variation de teinte" } });

/**
 * Niveau de `Difficulty` (`src/engine/types.ts`) tel qu'il apparaît en DONNÉE — vu sur plusieurs
 * datasets naval-commerce (`sea-navigation.json`, `sea-cargo.json`, `land-cargo.json`,
 * `sea-weather.json`) qui portent tous des champs `difficulty`/`*Difficulty` typés `Difficulty` par
 * leurs consommateurs (`DATA as unknown as { ... difficulty: Difficulty ... }`). Les 10 valeurs du
 * type canon (LDB Tests + extrêmes EDO App.2) — pas seulement le sous-ensemble présent aujourd'hui —
 * car c'est le type que les consommateurs attendent, une future entrée peut légitimement en ajouter.
 */
export const difficultySchema = enumNomme(DIFFICULTY_NAMES);

/** Les dés NATURELS des étapes d'un générateur (`grammaire/generateur.ts`), par id d'étape : ceux qu'un tirage garde, ou
 *  qu'un Effet impose. MyEdO/game#7489 */
export const desDesEtapesSchema = z.record(z.string().min(1), nommerNoeud(z.number().int().min(1), { nom: 'dé' }));

/** Acte de soin qui lève le verrou d'un État (`ConditionUnlock`, `engine/types.ts`). LDB 18 */
export const acteDeDeverrouillageSchema = enumNomme({ medicalAid: 'Aide Médicale', surgery: 'Chirurgie', magic: 'Soin magique', priere: 'Test de Prière' } satisfies Record<ConditionUnlock, string>);

/**
 * Sous-ensemble de `difficultySchema` que la colonne « Pénalité de Couvert » d'une Structure peut porter
 * (`AA 10 l.28-51`) : les quatre échelons auxquels une classe de couvert répond (`CoverClass`,
 * `engine/cover.ts`). DÉRIVE du tuple canon `COUVERT_DIFFICULTES` (`src/engine/types.ts`) et des
 * noms canon `DIFFICULTY_NAMES` — il ne re-tape rien, et garde ses libellés (son propre `enumNomme`).
 */
export const couvertDifficultySchema = enumNomme(tableTotale(COUVERT_DIFFICULTES, (d) => DIFFICULTY_NAMES[d]));

/**
 * `CharKey` (`src/engine/types.ts`) — les 10 Caractéristiques. Réf récurrente (Conditions `compare`,
 * `Formula.bonusOf`/`charOf`, `FlowTest.characteristic`, `AdvancementRef`…) — porte UNIQUE des defs qui
 * nomment une Caractéristique (`domains`/`maneuvers`/`qualities`/`talents`/`etats`/`spells`/`species`/
 * `careerLevels`…).
 */
export const charKeySchema = enumNomme(CHAR_LABELS);

/** Une Caractéristique et sa valeur IMPRIMÉE (`OptionalSwap['grant']`, `src/engine/statEntry.ts`) : l'octroi d'une
 *  variante « swap » (ZI 1 l.251). */
export const caracteristiqueChiffreeSchema = nommerChamps(
  z.strictObject({ characteristic: charKeySchema, value: nommerNoeud(z.number(), { nom: 'valeur' }) }),
  { characteristic: { label: 'caractéristique' }, value: { label: 'valeur' } },
);

/**
 * Clés d'un PROFIL chiffré : les 10 Caractéristiques ∪ `M` (Déplacement) ∪ `B` (Blessures) — la
 * graphie de `CustomStatblock.char` (`src/engine/statblock.ts`) et des profils de créature. `M` et `B`
 * ne sont pas des Caractéristiques à jet : ils n'entrent donc pas dans `charKeySchema`, dont ils
 * fausseraient toutes les autres portes (Conditions, `Formula.bonusOf`, `FlowTest`…).
 */
export const charStatKeySchema = enumNomme({ ...CHAR_LABELS, M: 'Mouvement', B: 'Blessures' });

/**
 * Un PROFIL chiffré (`CustomStatblock.char`, `Creature.char`) : clés FERMÉES sur `charStatKeySchema`,
 * chacune facultative. Écrit en objet à champs optionnels, jamais en `z.record` : `z.record(z.enum, …)`
 * est EXHAUSTIF en zod 4 (il exigerait les 12 clés), et `z.record(z.string(), …)` accepterait toute clé.
 */
export function profilChiffreSchema<V extends z.ZodType>(valeur: V) {
  return marquerProduit(nommerChamps(z.strictObject(
    tableTotale(charStatKeySchema.options, () => valeur.optional()),
  ), tableTotale(charStatKeySchema.options, cle => ({ label: libelleDeValeur(charStatKeySchema, cle) }))), 'profilChiffreSchema', 'profil');
}

/** `SizeCategory` (`src/engine/size.ts`) — CANON de la Taille (LDB 85), porte UNIQUE des defs qui
 *  nomment une catégorie (`trappings.sizeFor`, `CustomStatblock.size`). */
export const sizeCategorySchema = enumNomme({
  minuscule: 'Minuscule',
  tresPetite: 'Très petite',
  petite: 'Petite',
  moyenne: 'Moyenne',
  grande: 'Grande',
  enorme: 'Énorme',
  monstrueuse: 'Monstrueuse',
});

/** La VALEUR en PX d'une entrée à Indice : sa `base`, et `parPoint` par point d'Indice (`valeurDuCombattant`,
 *  `noyau/valeurDuCombattant.ts`). MyEdO/game#6609 */
export const valeurParIndiceSchema = structureDuDomaine(nommerChamps(z.strictObject({ base: z.number().int(), parPoint: z.number().int().optional() }), {
  base: { label: 'Base', hint: 'PX de l’entrée portée' },
  parPoint: { label: 'Par point d’Indice', hint: 'PX ajoutés par point d’Indice, au-delà du Bonus de Force pour un Indice BF inclus ; négatif quand un Indice plus bas vaut plus' },
}), { raison: 'la valeur d’un Trait : seuls les Traits portent un Indice qui se chiffre en PX', ticket: 6609 });

/** Couleur `#rrggbb` en minuscules, la SEULE graphie de couleur du dépôt : toute couleur persistée, dont
 *  chaque surcharge de palette (#1903). */
export const couleurHexSchema = z.string().regex(/^#[0-9a-f]{6}$/, 'couleur hexadécimale « #rrggbb » attendue');

/** Le libellé de chaque emplacement de palette (`SLOTS`, `src/lib/palette.ts`). */
const LIBELLES_DES_SLOTS = {
  peau: 'Peau', cheveux: 'Cheveux', yeux: 'Yeux', vet1: 'Étoffe principale', vet2: 'Étoffe secondaire', cuir: 'Cuir', metal: 'Métal',
  metal2: 'Métal secondaire', corps: 'Corps', accent: 'Accent', bois: 'Bois', corne: 'Corne', fourrure: 'Fourrure', plume: 'Plume', vegetal: 'Végétal',
  planche: 'Planche', joint: 'Joint', gravats: 'Gravats', barreau: 'Barreau', traverse: 'Traverse', vitre: 'Vitre',
} as const satisfies Readonly<Record<Slot, string>>;

/** Un emplacement de palette. */
export const slotSchema = enumNomme(LIBELLES_DES_SLOTS);

/** Palette de couleurs persistée : clés dans `SLOTS`, valeurs `couleurHexSchema` (#1903) — palette des teintes d'objet
 *  de `materials.json`. */
export const surchargePaletteSchema = z.partialRecord(slotSchema, couleurHexSchema);

/** `ReachValue` (`src/engine/types.ts`) : les SEPT longueurs de l'axe d'Allonge (LDB 62 l.156-164) ou
 *  « Variable » (Arme improvisée, l.31). Vocabulaire FERMÉ, validé au CHARGEMENT (fail-fast) : hors de
 *  cette liste, `reachIdOf` ne rendrait aucun rang et toute règle d'Allonge se tairait en silence. */
export const reachSchema = z.enum([REACH_VARIABLE, ...Object.values(REACH_LABELS)]);

/** `WeaponDamageSpec` (`src/engine/types.ts`) — Dégâts d'arme : littéral, « – », ou Bonus de Force + valeur fixe.
 *  Lu par les armes du catalogue (`trappings`) et les manœuvres qui portent leurs Dégâts (`maneuvers`). ZI */
export const weaponDamageSpecSchema = z.union([
  nommerChamps(z.strictObject({ literal: z.string() }), { literal: { label: 'Valeur littérale' } }),
  nommerChamps(z.strictObject({ plusBF: z.boolean(), flat: z.number(), bare: z.literal(true).optional(), bfInclus: z.literal(true).optional() }), {
    plusBF: { label: 'Ajouter le Bonus de Force' },
    flat: { label: 'Valeur fixe' },
    bare: { label: 'Mains nues' },
    bfInclus: { label: 'Indice BF inclus' },
  }),
  nommerChamps(z.strictObject({ aucun: z.literal(true) }), { aucun: { label: 'Sans Dégâts' } }),
]);

/** `WeaponRangeSpec` : mètres fixes, ou Bonus de Force × bf (armes de jet). */
export const weaponRangeSpecSchema = z.union([nommerNoeud(z.number(), { label: 'mètres' }), nommerChamps(z.strictObject({ bf: z.number() }), { bf: { label: 'Bonus de Force' } })]);

/** `AmmoRangeMod` : fraction de la Portée de l'arme, ou ± mètres. */
export const ammoRangeModSchema = z.union([nommerChamps(z.strictObject({ mult: z.number() }), { mult: { label: 'Multiplicateur' } }), nommerChamps(z.strictObject({ add: z.number() }), { add: { label: 'Ajout' } })]);

/** `ItemCapabilities` (`schemas/trappings.types.ts`) — sac de drapeaux IRRÉDUCTIBLES, tous optionnels, et de valeurs. */
export const itemCapabilitiesSchema = nommerChamps(z.strictObject({
  preventForcedDrop: z.boolean().optional(),
  weatherProtection: z.boolean().optional(),
  isShelter: z.boolean().optional(),
  couchage: z.boolean().optional(),
  isRations: z.boolean().optional(),
  isGrimoire: z.boolean().optional(),
  isSpellComponent: z.boolean().optional(),
  prolongeLeContact: z.boolean().optional(),
  lockpicks: z.boolean().optional(),
  scurvyGuard: z.boolean().optional(),
  drContreLeFroid: z.number().optional(),
  shipParts: z.boolean().optional(),
  disarmImmune: z.boolean().optional(),
  detruitAuLancer: z.boolean().optional(),
  dissoutLObstacle: z.boolean().optional(),
  armureDeMonture: z.boolean().optional(),
  ropeMode: z.boolean().optional(),
  waterContainer: z.boolean().optional(),
  improvisedWithoutCharge: z.boolean().optional(),
  irreparable: z.boolean().optional(),
}), {
  preventForcedDrop: { label: 'Empêche la perte forcée' },
  weatherProtection: { label: 'Protection contre les intempéries' },
  isShelter: { label: 'Abri' },
  couchage: { label: 'Couchage contre le froid' },
  isRations: { label: 'Rations' },
  isGrimoire: { label: 'Grimoire' },
  isSpellComponent: { label: 'Composant d’incantation' },
  prolongeLeContact: { label: 'Prolonge le contact d’un Sort' },
  lockpicks: { label: 'Crochets' },
  scurvyGuard: { label: 'Protection contre le scorbut' },
  drContreLeFroid: { label: 'DR contre le froid', hint: 'Au Test d’Exposition au froid, quand l’objet est porté' },
  shipParts: { label: 'Pièces de navire' },
  disarmImmune: { label: 'Immunité au désarmement' },
  detruitAuLancer: { label: 'Détruit au lancer' },
  dissoutLObstacle: { label: 'Dissout l’obstacle', hint: 'Étalé hors d’un combat sur une porte ou un mur, l’objet le fait céder et y passe' },
  armureDeMonture: { label: 'Armure de monture' },
  ropeMode: { label: 'Usage de la corde' },
  waterContainer: { label: 'Récipient d’eau' },
  improvisedWithoutCharge: { label: 'Improvisée sans Charge' },
  irreparable: { label: 'Dégâts irréparables' },
});

/** Une capacité de `itemCapabilitiesSchema`, nommée par le libellé de son champ (`skills.tool.capability`). */
export const capaciteDObjetSchema = enumNomme(tableTotale(itemCapabilitiesSchema.keyof().exclude(['drContreLeFroid']).options, (cle) => metaDesChamps(itemCapabilitiesSchema, { exigees: true })[cle].label));

/** Un palier d'entraînement à une prothèse (`prosthesisTraining`), son coût en XP et ce qu'il réduit ou accorde. LDB 73 l.19/23 */
export const entrainementDeProtheseSchema = nommerChamps(z.strictObject({ px: z.number(), label: z.string(), reduces: z.number().optional(), grants: z.enum(['movement', 'all']).optional() }), {
  px: { label: 'Points d’Expérience' },
  label: { label: 'Libellé' },
  reduces: { label: 'Réductions' },
  grants: { label: 'Accorde' },
});

/** La contenance d'un contenant (`container`). */
export const contenantSchema = nommerChamps(z.strictObject({ capacity: z.number() }), { capacity: { label: 'Capacité' } });

/** `Money` (`src/engine/money.ts`) — bourse à 3 dénominations, toutes CHIFFRÉES : la forme des
 *  CATALOGUES (`trappings`/`creatures`/`vehicles`/`mass-battle`), qui impriment un montant complet. */
export const moneySchema = nommerChamps(z.strictObject({ gold: z.number(), silver: z.number(), brass: z.number() }), { gold: { label: "couronnes d’or" }, silver: { label: "pistoles d’argent" }, brass: { label: "sous de cuivre" } }, { label: 'montant' });

/** Barème d'embauche d'un mercenaire, coût quotidien et hebdomadaire. MDG 14 l.293-302 */
export const baremeDEmbaucheSchema = nommerChamps(z.strictObject({ daily: moneySchema, weekly: moneySchema, source: sourceRefSchema }), {
  daily: { label: 'paie quotidienne' },
  weekly: { label: 'paie hebdomadaire' },
  source: { label: 'source' },
});

/** Ce que coûte la nourriture d'une bête que le fourrage ne nourrit pas. AA 09 l.167 */
export const pitanceDeBeteSchema = nommerChamps(z.strictObject({ parSemaine: moneySchema, source: sourceRefSchema }), {
  parSemaine: { label: 'coût par semaine' },
  source: { label: 'source' },
});

/** Ce que vaut une bête vendue jeune. ADE3 69 l.13 */
export const venteDeJeuneSchema = nommerChamps(z.strictObject({ price: moneySchema }), { price: { label: 'prix' } });

/** La pièce d'une somme (`keyof Money`), ses libellés au pluriel. LDB 57 */
export const monnaieSchema = enumNomme({ gold: 'couronnes d’or', silver: 'pistoles d’argent', brass: 'sous de cuivre' } satisfies Record<keyof Money, string>);

/** La nature d'une mention (`DotationDeMention`), son libellé de rubrique. #4053 */
export const natureDeMentionSchema = enumNomme({ personne: 'Personnes', bete: 'Bêtes', vehicule: 'Véhicules', immeuble: 'Lieux', titre: 'Titres et droits', intangible: 'Réputation et tempérament' });
export type NatureDeMention = z.infer<typeof natureDeMentionSchema>;

/** Montant PARTIEL authoré (coût d'un choix, mise minimale, octroi) — mêmes 3 dénominations, chacune
 *  facultative ; `toMoney` (`src/engine/money.ts`) normalise en `Money` plein les dénominations absentes. */
export const moneyPartialSchema = nommerChamps(z.strictObject({ gold: z.number().optional(), silver: z.number().optional(), brass: z.number().optional() }), { gold: { label: "couronnes d’or" }, silver: { label: "pistoles d’argent" }, brass: { label: "sous de cuivre" } });

/** `DiceSpec` (`src/engine/dice.ts`) — jet `{n, sides, fois?, plus?}`, partagé par `Formula.dice` et `details`. */
export const diceSpecSchema = nommerChamps(z.strictObject({ n: z.number(), sides: z.number(), fois: z.number().positive().optional(), plus: z.number().optional(), relanceAuMax: z.literal(true).optional() }).refine((d) => !d.relanceAuMax || (d.n === 1 && d.sides > 1), { path: ['relanceAuMax'], message: 'Un dé seul se relance.' }), { n: { label: "nombre" }, sides: { label: "faces" }, fois: { label: "multiplicateur" }, plus: { label: "ajout" }, relanceAuMax: { label: 'un autre s’ajoute sur la plus haute face' } });

/** Ce qu'une perte de Caractéristique regagne, sans jamais dépasser la perte : par jour de repos complet, et au soin d'une Blessure
 *  critique (op `cureCriticalWound`). LRCC 23 l.303 */
export const regainDeCaracteristiqueSchema = nommerChamps(z.strictObject({ parJourDeRepos: z.number().int().positive().optional(), soinDeCritique: diceSpecSchema.optional() }), { parJourDeRepos: { label: "par jour de repos complet" }, soinDeCritique: { label: "au soin d’une Blessure critique" } });
export type RegainDeCaracteristique = z.infer<typeof regainDeCaracteristiqueSchema>;

/** Délai d'une maladie, en dés et unité : son Incubation, sa Durée, ce qui la prolonge. LDB 20 l.10-14 ; EDOC 08 l.122 */
export const delaiDeMaladieSchema = nommerChamps(z.strictObject({
  dice: diceSpecSchema,
  unit: enumNomme({ weeks: 'Semaines', days: 'Jours', hours: 'Heures', minutes: 'Minutes' }),
}), { dice: { label: 'dés' }, unit: { label: 'unité' } });

/** Des dés dont le nombre est le DR du Test courant, aucun sans DR positif (« SLd10 »). HEPG 45 l.69 */
const desAuDRSchema = nommerChamps(z.strictObject({ n: nommerChamps(z.strictObject({ sl: z.literal(true) }), { sl: { label: "DR" } }), sides: diceSpecSchema.shape.sides }), { n: { label: "nombre, le DR" }, sides: { label: "faces" } });

/** Dé de TIRAGE d'une table à fourchettes (`die`) ou d'une quantité (`CountSpec.roll`) : le `DiceSpec` restreint
 *  à NdM, N et M entiers de 1. UNE déclaration pour la fabrique (`options.deDeTirage`, `grammaire/document.ts`),
 *  les tables de `arcane-phenomena.json`, les porteurs de N tables (
 *  `defs/tavernGames.ts`), l'op `rollTable` (`grammaire/mecanique/`) et
 *  `countSpecSchema`. #1669 #4056 */
const metaDuDe = metaDesChamps(diceSpecSchema, { exigees: true });
export const deDeTirageSchema = nommerChamps(
  z.strictObject({ n: diceSpecSchema.shape.n.int().min(1), sides: diceSpecSchema.shape.sides.int().min(1) }),
  { n: metaDuDe.n, sides: metaDuDe.sides },
) satisfies z.ZodType<DiceSpec>;

/** `ShipSize` (`src/data/index.ts`) — les sept Tailles de bateau du tableau standard (`MDG 12 l.124-131`),
 *  dérivées de la LONGUEUR par `shipSizeOfLength` (`src/engine/shipBuild.ts`). Déclarées ICI une fois :
 *  `ship-construction` (colonne Taille), `sea-perils` (bornes min/max) et `tables-de-coque` (bandes de la
 *  table « Tomber du gréement ») les lisent, aucun ne les réécrit. */
export const shipSizeSchema = enumNomme({
  minuscule: 'Minuscule',
  'tres-petite': 'Très petite',
  petite: 'Petite',
  moyenne: 'Moyenne',
  grande: 'Grande',
  enorme: 'Énorme',
  monstrueuse: 'Monstrueuse',
});

/** Le bord d'un poste d'artillerie. MDG 12-13 */
export const posteSideSchema = enumNomme({ proue: 'Proue', tribord: 'Tribord', poupe: 'Poupe', babord: 'Bâbord' });

/** Le coffre d'une pièce : chaque munition du catalogue par son id, sa quantité. MDG 12 l.412-426 */
export const coffreDePieceSchema = recordDIds('trapping', nommerNoeud(z.number().int().min(1), { nom: 'quantité' }), 'ammunition');

/** Axes de la MÉTÉO MARINE (`SeaWeather`, `engine/seaWeather.ts`) : une rangée de sa table, ou le climat
 *  qu'un événement impose. MDG 13 l.170 */
const AXES_DE_LA_METEO_MARINE = {
  precipitations: ref('seaPrecipitation'),
  temperature: ref('temperature'),
  visibilite: ref('visibilite'),
  vent: ref('seaWind'),
};
const META_DE_LA_METEO_MARINE = {
  precipitations: { label: 'Précipitations' },
  temperature: { label: 'Température' },
  visibilite: { label: 'Visibilité' },
  vent: { label: 'Vent' },
};
export const meteoMarineSchema = nommerChamps(z.strictObject(AXES_DE_LA_METEO_MARINE), META_DE_LA_METEO_MARINE);
/** Climat IMPOSÉ : les seuls axes qu'il fixe, un au moins. MDG 15 l.153, l.158, l.248 */
export const meteoImposeeSchema = nommerChamps(z.strictObject({
  precipitations: AXES_DE_LA_METEO_MARINE.precipitations.optional(),
  temperature: AXES_DE_LA_METEO_MARINE.temperature.optional(),
  visibilite: AXES_DE_LA_METEO_MARINE.visibilite.optional(),
  vent: AXES_DE_LA_METEO_MARINE.vent.optional(),
}).refine((m) => Object.keys(m).length > 0, { message: 'météo imposée VIDE : nommer au moins un axe (précipitations, température, visibilité, vent).' }), META_DE_LA_METEO_MARINE);
export type MeteoImposee = z.output<typeof meteoImposeeSchema>;
/** Les axes du ciel qu'une météo imposée laisse à son auteur : le temps à terre, puis ceux de la météo marine. TOS 28 l.164 */
export const axeDuCielSchema = enumNomme({ temps: 'le temps', precipitations: 'les précipitations', temperature: 'la température', visibilite: 'la visibilité', vent: 'le vent' });
export type AxeDuCiel = z.output<typeof axeDuCielSchema>;

/** Les noms de `saisonSchema` et de `parSaison` : leurs saisons se nomment par `weather.json › seasons[]`. Le type
 *  déclaré `NomDeNoeud` garde leur inférence hors du type du `Catalogue`, qui les compose. */
const SAISONS_AU_CATALOGUE: NomDeNoeud = { libellesAuCatalogue: 'weather' };
const PAR_SAISON: NomDeNoeud = { ...SAISONS_AU_CATALOGUE, label: 'par saison' };

/**
 * UNE VALEUR PAR SAISON — quatre colonnes saisonnières (`Season`, `src/engine/travelStages.ts`) :
 * disponibilité d100 (MDG 15 l.406-418, MSRC 13 l.73-78) et prix de base (MDG 15 l.422-434,
 * MSRC 13 l.84-89) des cargaisons, modificateur de la météo marine (MDG 13 l.164-166). Les quatre clés se
 * déclarent ICI, une seule fois pour le dépôt ; ce que la colonne CONTIENT reste au porteur. Chaque clé se
 * nomme par `weather.json › seasons[]` sous le catalogue (`libellesDesCles`).
 */
export const parSaison = <T extends z.ZodType>(valeur: T) =>
  marquerProduit(nommerNoeud(z.strictObject({ printemps: valeur, ete: valeur, automne: valeur, hiver: valeur }), PAR_SAISON), 'parSaison', 'saisons');

/** Les clés de `parSaison`, lues sur son nœud. */
type Saison = keyof ReturnType<typeof parSaison<z.ZodNever>>['shape'];

/** Une SAISON, valeur d'un champ : les clés de `parSaison`, chacune nommée par `weather.json › seasons[]` sous le
 *  catalogue (`valeursSous`). */
export const saisonSchema = nommerNoeud(z.enum(Object.keys(parSaison(z.never()).shape) as [Saison, ...Saison[]]), SAISONS_AU_CATALOGUE);

/**
 * PRIX DE BASE d'une cargaison par SAISON (MDG 15 l.422-434, MSRC 13 l.80-90) : le résolveur y lit la
 * colonne de la saison courante.
 */
export const prixSaisonnierSchema = parSaison(z.number());

/** UNITÉ du prix de base du livre d'une voie : l'Encombrement que couvre un prix (MSRC 13 l.91, MDG 15 l.436),
 *  lue par `prixParPointDEnc` (`src/engine/cargo.ts`). */
export const prixDuLivreSchema = nommerChamps(z.strictObject({ encParPrix: z.number().positive(), source: sourceRefSchema }), {
  encParPrix: { label: 'Encombrement couvert par un prix' },
  source: { label: 'Source' },
});

/**
 * TIRAGE — une valeur authorée TIRÉE au dé (`Tirage`, `src/engine/dice.ts`, lue par `tirer`) : prix du
 * Vin maritime (MDG 15 l.429), Blessures d'une avarie, jours d'un événement de mer… Le dé est le
 * `DiceSpec` unique du projet, jamais une expression en chaîne (`EXPRESSION_DE_DE`). #1652
 */
export const tirageSchema = nommerChamps(z.strictObject({ dice: diceSpecSchema }), { dice: { label: "dés" } });

/** Modificateur de dés SIGNÉ (`EffetSigne`, `src/engine/dice.ts`, lu par `totalSigne`) : MDG 14 (Moral),
 *  MDG 15 l.97-124 (Humeur de Manann). #1652 */
export const effetSigneSchema = nommerChamps(z.strictObject({ sign: z.union([z.literal(1), z.literal(-1)]), dice: diceSpecSchema }), { sign: { label: "signe" }, dice: { label: "dés" } });

/** Expression de dé écrite EN CHAÎNE (« 2d10 », « 1d10-4 », « 20+1d10 », « +2d10 ») : graphie hors
 *  grammaire dans la donnée authorée, où seule la clé `die` d'une table la porte. #1652 */
export const EXPRESSION_DE_DE = /^\s*[+-]?\s*(\d+\s*\+\s*)?\d*\s*d\s*\d+\s*([+-]\s*\d+)?\s*$/i;

/** `{x,y}` en CASES de grille — position d'un poste de pont (`vehicles.json`) comme case d'ABORD
 *  d'une place assise (`props.json`). */
export const cell2Schema = nommerChamps(z.strictObject({ x: z.number().finite(), y: z.number().finite() }), { x: { label: "abscisse" }, y: { label: "ordonnée" } });

/** Taille d'une grille, en cases : celle d'une scène et du plan d'une ville. */
export const tailleDeGrilleSchema = nommerChamps(z.strictObject({ w: z.number().int().positive(), h: z.number().int().positive() }), { w: { label: "largeur" }, h: { label: "hauteur" } });

/**
 * AMBIANCE d'une scène — dedans/dehors, ce qui décide si l'éclairage suit l'horloge du monde. Source UNIQUE de la liste :
 * la scène, la semence d'une scène neuve (`schemas/defs/semences-de-scene.ts`) et la ville la lisent ici.
 */
export const ambianceSchema = z.enum(['interieur', 'exterieur']);

/** Rectangle de CASES entières de la grille, coin `x,y` et taille `w × h` : la zone jouable d'une scène
 *  (`Scene.zoneJouable`, #4392). */
export const rectDeCasesSchema = nommerChamps(z.strictObject({ x: z.number().int().nonnegative(), y: z.number().int().nonnegative(), w: z.number().int().min(1), h: z.number().int().min(1) }), { x: { label: "abscisse" }, y: { label: "ordonnée" }, w: { label: "largeur" }, h: { label: "hauteur" } });
export type RectDeCases = z.infer<typeof rectDeCasesSchema>;

/** `{x,y}` CONTINU du plan, point et non case, dans l'unité que nomme le champ qui le compose : pour cent d'un canevas
 *  (0-100) pour un lieu sur la carte du monde ou un point d'intérêt sur le plan de son lieu (`defs-scenes/worldmap.ts`),
 *  part du jeu libre d'un décor dans son empreinte (-1 à +1) pour son calage (`SceneEntity.calage`, `defs-scenes/scene.ts`). */
export const pointDuPlanSchema = nommerChamps(z.strictObject({ x: z.number(), y: z.number() }), { x: { label: "abscisse" }, y: { label: "ordonnée" } });

/**
 * `CastingNumberMod` (`src/engine/castingNumber.ts`) — modificateur de NIVEAU D'INCANTATION porté
 * par un objet, un lieu, un support de lecture ou une Activité. Partagé par tous les datasets qui
 * en portent (`arcane-phenomena.json`, `regles.json`, `trappings.json`).
 */
export const castingNumberModDe = <D extends z.ZodType<string, string>>(domaine: D) => marquerProduit(nommerChamps(z
  .strictObject({
    multiply: z.number().optional(),
    divide: z.number().optional(),
    round: z.enum(['inferieur', 'superieur']).optional(),
    delta: z.number().optional(),
    min: z.number().optional(),
    scope: marquerProduit(nommerChamps(z
      .strictObject({
        domains: z.array(domaine).min(1).optional(),
        domainsExcept: refs('domain', { min: 1 }).optional(),
        chaosMagic: z.boolean().optional(),
        commun: z.literal(true).optional(),
        spellIds: refs('spell', { min: 1 }).optional(),
        kinds: z.array(z.enum(['sort', 'rituel'])).min(1).optional(),
      }), { domains: { label: "domaines", texte: { regime: "technique" } }, domainsExcept: { label: "domaines exclus", texte: { regime: "technique" } }, chaosMagic: { label: "magie du Chaos" }, commun: { label: "Sorts d’Arcane communs" }, spellIds: { label: "sorts", texte: { regime: "technique" } }, kinds: { label: "types" } }), 'castingNumberModDe', 'portee', { domains: domaine })
      .optional(),
    /** Valeur maison ÉDITABLE portant sa justification, quand le RAW laisse un point ouvert
     *  (sens d'arrondi non imprimé…) — AGENTS.md règle 7. */
    maison: maisonSchema.optional(),
    source: sourceRefSchema,
    /** Passage RAW VERBATIM qui porte le modificateur, quand son porteur n'adresse pas déjà le sien (règle stricte 5), absent quand l'entrée qui le porte l'a déjà. */
    desc: z.string().optional(),
  })
  .refine((m) => m.divide == null || m.round != null, {
    message: 'castingNumberMod : une division de NI doit déclarer son sens d’arrondi (`round`)',
  })
  .refine((m) => m.multiply != null || m.divide != null || m.delta != null, {
    message: 'castingNumberMod : un modificateur sans `multiply`/`divide`/`delta` ne modifie rien',
  }), { multiply: { label: "multiplier" }, divide: { label: "diviser" }, round: { label: "arrondi" }, delta: { label: "variation" }, min: { label: "minimum" }, scope: { label: "portée" }, maison: { label: "arbitrage maison" }, source: { label: "source" }, desc: { label: "texte", texte: { regime: "technique", usage: "passage du livre qui porte le modificateur" } } }), 'castingNumberModDe', 'modificateur', { domains: domaine });
/** Le modificateur de NI d'une entrée, ses Domaines nommés au catalogue. */
export const castingNumberModSchema = castingNumberModDe(idDe('domain'));

/** Quantité fixe ou tirage de dés (`CountSpec`) : un entier de 1, ou un dé de tirage NdM. LDB 08 l.238, l.965, l.1667 #4056 */
export const countSpecSchema = z.union([
  nommerChamps(z.strictObject({ fixed: z.number().int().min(1) }), { fixed: { label: "fixé" } }),
  nommerChamps(z.strictObject({ roll: deDeTirageSchema }), { roll: { label: "jet" } }),
]);
/** Quantité d'une dotation : nombre fixe ou jet de dés. */
export type CountSpec = z.infer<typeof countSpecSchema>;

/** Le libellé de chaque sexe d'une apparence (`SEXES`, `src/lib/sexe.ts`). */
const LIBELLES_DES_SEXES = { M: 'Masculin', F: 'Féminin' } as const satisfies Readonly<Record<SexeDApparence, string>>;

/** Sexe d'une apparence — UNE déclaration pour `entityAppearanceSchema` et `defs/pregens.ts`.
 *  Chaque affichage lit le libellé par
 *  `libelleDeValeur(sexeSchema, v)`. */
export const sexeSchema = enumNomme(LIBELLES_DES_SEXES);
export type Sexe = z.infer<typeof sexeSchema>;

/** La main d'un objet tenu ou d'une arme, UNE déclaration : `defs/presets-de-personnage.ts` (`prises`) et
 *  `grammaire/mecanique/` (`weaponHand`). */
export const mainSchema = enumNomme({ main: 'Main directrice', secondaire: 'Main secondaire' });

/** Les objets de la campagne (`narratif.objets`), que désignent hors du catalogue l'objet donné (Effet et GameOp
 *  `giveTrapping`) et la clé d'une apparence par objet (`apparencesDObjetsSchema`) ; le projet l'ouvre (`projetSchema`).
 *  Déclarée ici et non dans `defs-scenes/communs.ts`, qui importe ce module. */
export const OBJETS_DU_PROJET = {
  collection: 'narratif.objets',
  catalogue: 'objets de la campagne',
  retient: [INSTANCIABLE_PAR_ID],
} as const satisfies PorteeLocale;

const idDObjetDonne = idDe('trapping', INSTANCIABLE_PAR_ID, { portee: OBJETS_DU_PROJET, nue: true });
export const objetDonneSchema = ref(idDObjetDonne);
/** L'objet que donne un `giveTrapping`, et la spécialisation qu'il reçoit (`ItemInstance.spec`), désignée dans le pool
 *  que son trapping déclare (`specsSource`). VDM 12 l.364 */
export const objetDonneSpecialisableSchema = refOuSpec('trapping', undefined, 'specSeule', idDObjetDonne);

export const familleDuSortTireSchema = enumNomme({ mineure: 'Magie Mineure', arcane: 'Arcane', chaos: 'Chaos' });
const tableDuSortTire = ref('table', undefined, 'tiree');
/** Le Sort qu'un objet donné porte par tirage (`tirerLeSort`, `engine/lecture.ts`) : de `famille` et de `domaine`, un Sort
 *  d'Arcane commun sans `domaine` ; `ni`, le Niveau d'Incantation au plus que sa rangée donne au second jet, tiré sur `table`.
 *  La `table` seule tire aussi le premier jet, sa rangée. ADE II 04 l.402-416, l.465 */
export const sortTireSchema = z.union([nommerNoeud(nommerChamps(z.strictObject({ table: tableDuSortTire }), { table: { label: 'table tirée' } }), { label: 'Aux deux jets' }), nommerNoeud(nommerChamps(z.strictObject({
  famille: familleDuSortTireSchema,
  domaine: ref('domain').optional(),
  ni: z.number().int().min(0),
  table: tableDuSortTire,
}), { famille: { label: 'famille' }, domaine: { label: 'Domaine' }, ni: { label: 'Niveau d’Incantation au plus' }, table: { label: 'table tirée' } }), { label: 'Au second jet' })]);
export type SortTire = z.output<typeof sortTireSchema>;
/** Le Sort tiré que nomme sa rangée. */
export type SortTireDeRangee = Extract<SortTire, { ni: number }>;

type FauteDApparence = { readonly path: readonly (string | number)[]; readonly message: string };

/** #2948 — l'apparence `apparence` de l'objet (absent : objet `custom`), résolu par `resoudre`, sous `cat`, au `path`. */
function fautesDApparence(trappingId: string | undefined, apparence: string, resoudre: TrappingResolver, cat: Catalogue, path: readonly (string | number)[]): FauteDApparence[] {
  const message = messageDApparenceDObjet(trappingId, apparence, resoudre, cat);
  return message ? [{ path, message }] : [];
}

/** L'objet `entree(id)` (de la campagne ou du catalogue), en résolveur d'objet. */
const resolveurDObjet = (entree: (id: string) => unknown): TrappingResolver => (id) => entree(id) as TrappingData | undefined;

const signaler = (ctx: z.RefinementCtx, fautes: readonly FauteDApparence[]): void => {
  for (const f of fautes) ctx.addIssue({ code: 'custom', path: [...f.path], message: f.message });
};

/** OBJET DONNÉ (Effet et GameOp `giveTrapping`) : l'apparence d'un objet du catalogue ou `custom` se juge au catalogue ;
 *  celle d'un objet de la campagne, sous `OBJETS_DU_PROJET` (`controlerSousPortee`). */
export function avecApparenceDObjetDonne<N extends z.ZodType<{ apparence?: { id: string } }>>(
  noeud: N,
  refObjet: (valeur: Record<string, unknown>) => unknown = (valeur) => valeur.objet,
): N {
  let cat!: () => Catalogue;
  const jugee = affinerAvecCatalogues(noeud, (lire) => {
    cat = lire.catalogueLu('trapping', 'apparence');
    const objet: TrappingResolver = (id) => entreeDe('trappings', id, cat());
    return (v, ctx) => {
      const id = estObjet(v) ? idDeLaReference(refObjet(v)) : undefined;
      if (v.apparence && (id === undefined || objet(id))) signaler(ctx, fautesDApparence(id, v.apparence.id, objet, cat(), ['apparence', 'id']));
    };
  });
  return controlerSousPortee(jugee, OBJETS_DU_PROJET, (valeur, entree) => {
    const id = idDeLaReference(refObjet(valeur));
    const apparence = idDeLaReference(valeur.apparence);
    return id === undefined || apparence === undefined || entree(id) === undefined ? [] : fautesDApparence(id, apparence, resolveurDObjet(entree), cat(), ['apparence', 'id']);
  });
}

/** L'id d'une référence `{ id }` lisible. */
const idDeLaReference = (reference: unknown): string | undefined => (estObjet(reference) && typeof reference.id === 'string' ? reference.id : undefined);

/** Apparence par objet porté, clé = id de trapping du catalogue ou objet de la campagne (`OBJETS_DU_PROJET`) :
 *  `EntityAppearance.apparencesObjets`, presets de personnage (#3086). Ses clés sont celles d'un `recordDIds`, qui laisse
 *  la référence d'apparence jugée au parse de mesure. */
export const apparencesDObjetsSchema: z.ZodType<Partial<Record<string, { id: string }>>, Partial<Record<string, { id: string }>>> = (() => {
  let cat!: () => Catalogue;
  const jugee = affinerAvecCatalogues(recordDIds('trapping', ref('apparence'), undefined, { portee: OBJETS_DU_PROJET }), (lire) => {
    cat = lire.catalogueLu('trapping', 'apparence');
    const objet: TrappingResolver = (id) => entreeDe('trappings', id, cat());
    return (v, ctx) => {
      for (const [trappingId, apparence] of Object.entries(v)) if (apparence && objet(trappingId)) signaler(ctx, fautesDApparence(trappingId, apparence.id, objet, cat(), [trappingId, 'id']));
    };
  });
  return controlerSousPortee(jugee, OBJETS_DU_PROJET, (valeur, entree) =>
    Object.entries(valeur).flatMap(([trappingId, apparence]) => {
      const id = idDeLaReference(apparence);
      return id !== undefined && entree(trappingId) !== undefined ? fautesDApparence(trappingId, id, resolveurDObjet(entree), cat(), [trappingId, 'id']) : [];
    }));
})();

/** Refus d'une espèce d'apparence hors de `especeDApparenceSchema`. */
export function messageDEspeceInconnue(id: string): string {
  return `espèce « ${id} » inconnue : ni espèce jouable, ni espèce du plan de bestiaire (planDeBestiaire.json).`;
}

/** Espèce d'APPARENCE (`EntityAppearance.species`) : espèce jouable ou espèce du plan de bestiaire (#2993). */
export const especeDApparenceSchema = z.union(
  [idDe('species'), idDe('planDeBestiaire')],
  { error: (iss) => messageDEspeceInconnue(String(iss.input)) },
);

/** Tenue d’apparence qui se FERME sur la donnée : carrière ou `nu`. #3116, #3456 */
export const tenueFermeeSchema: z.ZodType<string, string> = z.union([idDe('career'), z.literal('nu')], {
  error: (iss) => messageDeTenueInconnue(String(iss.input)),
});

/** Refus d'une tenue hors de `tenueFermeeSchema`. */
export function messageDeTenueInconnue(id: string): string {
  return `tenue « ${id} » inconnue : ni carrière, ni « nu ».`;
}

export const emblemeSchema = ref('gardeRobe', undefined, 'embleme');

/** Palette d'un personnage ou d'un élément 3D : une couleur du nuancier (`materials.json`, domaine `couleur`) par
 *  emplacement de palette. */
export const couleursSchema = z.partialRecord(slotSchema, ref('material', undefined, 'couleur'));
export type Couleurs = z.input<typeof couleursSchema>;

/** Le libellé de chaque forme de la tête (`NOMS_DES_FORMES_DE_TETE`, `src/lib/formesDeTete.ts`). */
const LIBELLES_DES_FORMES_DE_TETE = {
  [VISAGE_INVERSE]: 'Visage inversé',
  [NEZ_FORT]: 'Nez fort',
  [ARCADES_MARQUEES]: 'Arcades marquées',
  [JOUES_CREUSES]: 'Joues creuses',
  [VISAGE_LONG]: 'Visage long',
} as const satisfies Readonly<Record<FormeDeTete, string>>;

/** Une forme de la tête, shape key propre à un élément de tête (#4413). */
export const formeDeTeteSchema = enumNomme(LIBELLES_DES_FORMES_DE_TETE);

/** Les formes de la tête d'un personnage ou d'une mutation : par forme, son poids dans [0, 1] ; absente, 0. UNE
 *  déclaration pour `defs/presets-de-personnage.ts` et `defs/mutations.ts`. */
export const formesDeTeteSchema = z.partialRecord(formeDeTeteSchema, z.number().min(0).max(1));
export type FormesDeTete = z.infer<typeof formesDeTeteSchema>;

/** `EntityAppearance` (`src/engine/authoringAppearance.ts`) — apparence d'entité, composée par
 *  `creatures`, la scène (`SceneEntity.appearance`) et le narratif. */
export const entityAppearanceSchema = nommerChamps(z.strictObject({
  sex: sexeSchema.optional(),
  species: especeDApparenceSchema.optional(),
  tenue: tenueFermeeSchema.optional(),
  /** Armure de statbloc (PA par localisation, sans inventaire) portée et dessinée (#774) ; absente : portée quand la
   *  matière lue de son Trait Armure n'est pas la peau (`SourceDArmure.portee`, #6487). LDB 85 l.39 */
  armurePortee: z.boolean().optional(),
  apparencesObjets: apparencesDObjetsSchema.optional(),
  embleme: emblemeSchema.optional(),
  couleurs: couleursSchema.optional(),
}), { embleme: { label: 'emblème' }, couleurs: { label: 'couleurs', hint: 'Couleur du nuancier par emplacement de palette ; absente, celle de la créature ou de la race de rendu, sinon la matière du modèle ; la teinte d’un objet passe devant' }, sex: { label: "sexe" }, species: { label: "espèce" }, tenue: { label: "tenue" }, armurePortee: { label: "armure portée", hint: "Armure de statbloc dessinée ; absente : dessinée si la matière lue du Trait Armure n’est pas la peau ; non : jamais" }, apparencesObjets: { label: "apparences d’objets", texte: { regime: "technique" } } });

/** `HitLocation` (`src/engine/types.ts`) — 6 zones de touche (dé inversé, LDB). Resserré depuis
 *  `z.string()` (variantes `domains`/`talents`/`etats`/`spells`) sur l'enum SOURCE : aucune des 9 JSON
 *  ne porte de valeur hors de ces 6 (vérifié au parse). */
export const hitLocationSchema = z.enum(LOCALISATIONS_DE_COUP);

/** Matière d'une armure : celle du Groupe d'une pièce (`weaponGroups.matiere`) et celle du Trait Armure posé
 *  (`TraitPose.matiere`). LDB 63 l.41-58 ; LDB 63 l.97 ; LDB 85 l.39 ; VDM 02 l.169 ; #1463. */
const LIBELLES_DES_MATIERES = { metal: 'métal', leather: 'cuir', chaos: 'armure du Chaos', peau: 'peau' } as const;
export const matiereDArmureSchema = enumNomme(LIBELLES_DES_MATIERES);
export type MatiereDArmure = z.infer<typeof matiereDArmureSchema>;
const LIBELLES_DES_MATIERES_D_OBJET = { ...LIBELLES_DES_MATIERES, verre: 'verre', organique: 'matière organique' } as const;
/** Matière d'un objet (`trappings.matiere`). LDB 47 l.238 ; VDM 07 l.186 */
export const matiereDObjetSchema = enumNomme(LIBELLES_DES_MATIERES_D_OBJET);
export type MatiereDObjet = z.infer<typeof matiereDObjetSchema>;
/** Matière d'un objet que vise un sort (`cibleObjet`) ; `nonMetal` : toute autre que le métal ; `organique` : le cuir et la peau
 *  compris (`deLaMatiereVisee`). VDM 05 l.409 ; LDB 47 l.238 */
export const matiereViseeSchema = enumNomme({ ...LIBELLES_DES_MATIERES_D_OBJET, nonMetal: 'autre que le métal' });

/** Catégorie d'armure ignorée d'un `ArmourBypass` (`engine/armourBypass.bypassedAP`) ; `nonMetal` : LDB 62 l.270 ;
 *  `pointsFaibles` : ADE II 04 l.139. */
export const armourBypassCategorieSchema = enumNomme({
  all: "toute l'armure",
  metal: 'le métal',
  nonMagic: 'le non-magique',
  nonMetal: 'le non-métal',
  magic: 'le magique',
  pointsFaibles: 'les pièces à Points faibles',
});

/** Couche d'une armure portée, de l'intérieure à l'extérieure : `weaponGroups.rangDePort`, `weaponGroups.dessousAdmis`
 *  et la table de la fiche. LDB 63 l.60, l.74 ; ADE3 25 l.56-64 */
export const coucheDArmureSchema = enumNomme({ souple: 'souple', flexible: 'flexible', rigide: 'rigide' });
export type CoucheDArmure = z.infer<typeof coucheDArmureSchema>;

/** L'issue de l'essayage d'une armure faite pour un autre : l'id de rangée d'une table `weaponGroups.essayage`, et l'essai
 *  que garde l'exemplaire (`ItemInstance.mesures`). ADE3 22 l.13-33 */
export const essaiDArmureSchema = z.enum(['bien', 'mal', 'non']);
export type EssaiDArmure = z.infer<typeof essaiDArmureSchema>;

/** L'issue du dé qui menace un PA d'une pièce : l'id de rangée d'une table `trappings.avantagesDuModele.usure`. ADE3 27 l.21-28 */
export const issueDUsureSchema = z.enum(['usee', 'intacte', 'bloquee']);

/** Le marqueur de Groupe d'arme (`weaponGroups.json`) de l'arme du coup, testé par la Condition `armeDuGroupe` : à poudre
 *  (`groupeAPoudre`), lancée (`groupeLance`). CRB 086 l.232-234 */
export const marqueurDeGroupeSchema = enumNomme({ poudre: 'à poudre', lancee: 'lancée' });

/** L'arme qu'admet un enchantement (`augmentWeapon.magie`). RM 48 l.103 */
export const magieDeLArmeSchema = enumNomme({ requise: 'arme déjà magique', absente: 'arme sans magie' });

/** Ce qui touche le porteur, testé par la Condition `armeAdverse` : le contact du corps (mains nues, arme naturelle) ou la
 *  matière de l'arme adverse. LRCC 23 l.245 ; LDB 62 l.28 */
export const armeAdverseSchema = enumNomme({ corps: 'contact du corps', ...LIBELLES_DES_MATIERES });

/** Indice par Localisation : les six Localisations, chacune son Indice. AA 09 l.184 ; MCLB 02 l.101. */
export const parLocalisationSchema = nommerChamps(
  z.strictObject(tableTotale(LOCALISATIONS_DE_COUP, () => z.number().int().nonnegative())),
  tableTotale(LOCALISATIONS_DE_COUP, (loc) => ({ label: HIT_LOCATION_LABELS[loc] })),
);

/** Feuille de référence du terme `{rule}`, instanciée UNE fois : `formulaSchema` est un `z.lazy` que
 *  chaque composition ré-évalue — une fabrique appelée DANS le `lazy` poserait une marque par instance
 *  (58 mesurées), là où le site de référence est UN. */
const refRegleOptionnelle = idDe('regleOptionnelle');

/** Termes de jet de la grammaire (`TermeDeJet`, `src/engine/ops.ts`) : leur valeur ne se connaît qu'AU jet. */
export const TERMES_DE_JET = ['dice', 'rolled', 'sl', 'tire', 'surLaCible'] as const;

/** Premier terme de jet que retient `vise` (tous, par défaut) dans une formule (imbrications `sum[]`, `times.of`,
 *  `times.factor`, `minimum.of`, `parTranche.of`), ou `null`. PURE. */
export const termeDeJet = (f: unknown, vise: (terme: (typeof TERMES_DE_JET)[number], valeur: unknown) => boolean = () => true): string | null => {
  if (f == null || typeof f !== 'object') return null;
  const o = f as Record<string, unknown>;
  const direct = TERMES_DE_JET.find((t) => t in o && vise(t, o[t]));
  if (direct) return direct;
  if (Array.isArray(o.sum)) for (const terme of o.sum) { const trouve = termeDeJet(terme, vise); if (trouve) return trouve; }
  const times = o.times as { of?: unknown; factor?: unknown } | undefined;
  if (times && typeof times === 'object') return termeDeJet(times.of, vise) ?? termeDeJet(times.factor, vise);
  return 'minimum' in o || 'parTranche' in o ? termeDeJet(o.of, vise) : null;
};

/** Le refus d'une quantité lue avant tout jet qui porte un terme de jet, ou `undefined` si `f` n'en
 *  porte aucun. */
export const messageDeTermeDeJet = (f: unknown): string | undefined => {
  const terme = termeDeJet(f);
  return terme ? `le terme \`{${terme}}\` est tiré au jet, or cette quantité se lit avant tout jet (portée, cibles, zone, bonus de DR, modificateur de Test affiché). Emploie un littéral, une caractéristique ou un \`{rule}\` éditable.` : undefined;
};

/** Le terme « bonus de caractéristique » de la grammaire d'une quantité, que composent aussi les champs
 *  qui n'admettent que lui (`max` d'un Talent). */
export const termeBonusDe = nommerChamps(z.strictObject({ bonusOf: charKeySchema }), { bonusOf: { label: "bonus de caractéristique" } });
/** Le Maxi d'un Talent pris une fois par spécialisation ; `sum` borne ses prises, toutes spécialisations comprises, à la
 *  somme de ses Bonus. CRB 021 l.13 ; LDB 10 l.570 ; DPG 21 l.49, l.147-173 ;
 *  MDG 09 l.34-36 */
export const maxiParSpecialisation = structureDuDomaine(nommerChamps(z.strictObject({ parSpecialisation: z.literal(1), sum: z.array(termeBonusDe).min(1).optional() }), { parSpecialisation: { label: 'Prises par spécialisation' }, sum: { label: 'somme' } }), {
  raison: 'le Maxi « Specialisations only once each » n’appartient qu’à la fiche de Talent', ticket: 7376,
});
/** Le Maxi d'un Talent « Nombre de Sorts disponibles dans le Domaine de Magie du Chaos choisi » (`LDB 10 l.705`). */
export const maxiSortsDuDomaine = nommerNoeud(z.literal('sortsDuDomaine'), { label: 'Sorts du Domaine' });

/** Le libellé de chaque poste du barème de récompense. LDB 51 l.234, l.242-249 ; CRB 076 l.129-138 ; LDB 05 l.795-841 ;
 *  CRB 017 l.23-25 */
export const posteDeRecompenseSchema = enumNomme({
  'seance/insuffisante': 'Séance, Performance insuffisante', 'seance/bonne': 'Séance, bonne Performance', 'seance/exceptionnelle': 'Séance, Performance exceptionnelle',
  'finDAventure/insuffisante': "Fin d'aventure, Performance insuffisante", 'finDAventure/bonne': "Fin d'aventure, bonne Performance", 'finDAventure/exceptionnelle': "Fin d'aventure, Performance exceptionnelle",
  'finDeCampagne/insuffisante': 'Fin de campagne, Performance insuffisante', 'finDeCampagne/bonne': 'Fin de campagne, bonne Performance', 'finDeCampagne/exceptionnelle': 'Fin de campagne, Performance exceptionnelle',
  bonus: 'Bonus', survie: 'Survivre à la séance', pnjSauve: 'Sauver un PNJ important', information: 'Trouver une information importante',
  antagoniste: 'Vaincre un antagoniste notable', objectifMineur: 'Atteindre un objectif mineur', objectifPrincipal: "Atteindre l'objectif principal de l'aventure",
  serieDAventures: "Achever une série d'aventures liées",
  'ambition/courte': 'Ambition à court terme accomplie', 'ambition/longue': 'Ambition à long terme accomplie',
  'ambition/progres': 'Progrès réel vers son Ambition', 'ambition/accomplie': 'Ambition accomplie',
} satisfies Record<PosteDeRecompense, string>);

/** Le terme « poste du barème », jugé par `refusDuTermeDeBareme`. */
const termeDeBareme = nommerChamps(z.strictObject({ bareme: posteDeRecompenseSchema, valeur: z.number().optional() }).superRefine((t, ctx) => {
  const refus = refusDuTermeDeBareme(t);
  if (refus) ctx.addIssue({ code: 'custom', path: ['valeur'], message: texteDeLaFaute(refus) });
}), { bareme: { label: 'poste du barème' }, valeur: { label: 'valeur choisie' } });

/** Le dialecte d'une quantité : sans aucun terme de jet (`sansTirage`), sans terme de jet ni terme lu sur un acteur ou
 *  un contexte d'application (`sansActeur`), sans terme de jet hormis le DR (`auDR`), sans tirage hormis la valeur liée qui le porte (`lie`), ou la grammaire
 *  entière (`tirage`). */
type DialecteDeFormule = 'sansTirage' | 'sansActeur' | 'auDR' | 'lie' | 'tirage';

/** Les options de la grammaire d'une quantité, dans l'ordre du sélecteur ; `soi` est le schéma
 *  récursif, `dialecte` dit les termes de jet admis. */
const optionsDeFormule = (soi: z.ZodType<unknown>, dialecte: DialecteDeFormule): z.ZodType<unknown>[] => {
  /** Les termes `termes`, lus sur un acteur ou un contexte d'application : aucun dans le dialecte `sansActeur`. */
  const deLActeur = (...termes: z.ZodType<unknown>[]) => (dialecte === 'sansActeur' ? [] : termes);
  return [
    nommerNoeud(z.number(), { label: 'nombre' }),
    ...deLActeur(
      termeBonusDe,
      marquerProduit(nommerChamps(z.strictObject({ charOf: charKeySchema }), { charOf: { label: "valeur de caractéristique" } }), 'optionsDeFormule', 'charOf'),
    ),
    ...(dialecte === 'tirage' ? [
      marquerProduit(nommerChamps(z.strictObject({ dice: z.union([nommerNoeud(diceSpecSchema, { label: 'nombre fixe' }), nommerNoeud(desAuDRSchema, { label: 'un par DR' })]) }), { dice: { label: "dés" } }), 'optionsDeFormule', 'dice'),
      marquerProduit(nommerChamps(z.strictObject({ rolled: z.literal(true) }), { rolled: { label: "résultat du jet" } }), 'optionsDeFormule', 'rolled'),
    ] : []),
    ...deLActeur(
      marquerProduit(nommerChamps(z.strictObject({ indiceOf: z.literal(true) }), { indiceOf: { label: "valeur de l’indice" } }), 'optionsDeFormule', 'indiceOf'),
      marquerProduit(nommerChamps(z.strictObject({ stacks: z.literal('self') }), { stacks: { label: "cumuls" } }), 'optionsDeFormule', 'stacks'),
      marquerProduit(nommerChamps(z.strictObject({ engagedAdvantageGap: z.literal(true) }), { engagedAdvantageGap: { label: "écart d’Avantage au contact" } }), 'optionsDeFormule', 'engagedAdvantageGap'),
      marquerProduit(nommerChamps(z.strictObject({ woundsDealt: z.literal(true) }), { woundsDealt: { label: "Blessures infligées" } }), 'optionsDeFormule', 'woundsDealt'),
      // EDOC 07 l.347.
      marquerProduit(nommerChamps(z.strictObject({ degatsDuCoup: z.literal(true) }), { degatsDuCoup: { label: "Dégâts du coup" } }), 'optionsDeFormule', 'degatsDuCoup'),
      // MDG 15 l.33.
      marquerProduit(nommerChamps(z.strictObject({ blessuresMax: z.literal(true) }), { blessuresMax: { label: "Blessures maximales" } }), 'optionsDeFormule', 'blessuresMax'),
      // #5347.
      marquerProduit(nommerChamps(z.strictObject({ misHorsDeCombat: z.literal(true), victime: z.string().min(1).optional() }), { misHorsDeCombat: { label: "mis hors de combat" }, victime: { label: "combattant", texte: { regime: "technique" } } }), 'optionsDeFormule', 'misHorsDeCombat'),
      // MDG 15 l.246.
      marquerProduit(nommerChamps(z.strictObject({ tailleDuNavire: z.literal(true) }), { tailleDuNavire: { label: "Taille du navire" } }), 'optionsDeFormule', 'tailleDuNavire'),
      // MDG 15 l.247 ; Salzenmund 69 l.46.
      marquerProduit(nommerChamps(z.strictObject({ valeurCargaison: z.union([z.literal(true), z.literal('illicite')]) }), { valeurCargaison: { label: "valeur de la cargaison" } }), 'optionsDeFormule', 'valeurCargaison'),
      // LDB 51 l.232-249 ; CRB 076 l.127-138.
      marquerProduit(termeDeBareme, 'optionsDeFormule', 'bareme'),
    ),
    // LDB 09 l.97 ; LRCC 23 l.197.
    ...(dialecte === 'tirage' ? [marquerProduit(nommerChamps(z.strictObject({ sl: z.union([z.literal(true), z.literal('incantation'), z.literal('option'), z.literal('auteur')]) }), { sl: { label: "DR" } }), 'optionsDeFormule', 'sl')] : []),
    ...(dialecte === 'auDR' ? [marquerProduit(nommerChamps(z.strictObject({ sl: z.union([z.literal(true), z.literal('incantation')]) }), { sl: { label: "DR" } }), 'optionsDeFormule', 'sl')] : []),
    // MDG 15 l.245.
    ...(dialecte !== 'tirage' && dialecte !== 'lie' ? [] : [marquerProduit(nommerChamps(z.strictObject({ tire: z.string().min(1), de: dialecte === 'lie' ? formulaSchema : soi.optional() }), { tire: { label: "valeur liée", texte: { regime: "technique" } }, de: { label: "tirage" } }), 'optionsDeFormule', 'tire')]),
    // #6215 ; ISS 09 l.49.
    ...(dialecte === 'tirage' ? [marquerProduit(nommerChamps(z.strictObject({ surLaCible: soi }), { surLaCible: { label: "sur la cible" } }), 'optionsDeFormule', 'surLaCible')] : []),
    ...deLActeur(
      // ISS 09 l.49 ; AU2 05 l.205.
      marquerProduit(nommerChamps(z.strictObject({ corruption: z.literal(true) }), { corruption: { label: "Corruption" } }), 'optionsDeFormule', 'corruption'),
      // HEPG 47 l.212.
      marquerProduit(nommerChamps(z.strictObject({ mutations: z.literal(true) }), { mutations: { label: "nombre de mutations" } }), 'optionsDeFormule', 'mutations'),
      // Lustria 53 l.73.
      marquerProduit(nommerChamps(z.strictObject({ paPortes: z.literal(true) }), { paPortes: { label: "PA portés" } }), 'optionsDeFormule', 'paPortes'),
      // CRB 021 l.592.
      marquerProduit(nommerChamps(z.strictObject({ paDuBouclier: z.literal(true) }), { paDuBouclier: { label: "PA du bouclier tenu" } }), 'optionsDeFormule', 'paDuBouclier'),
      // MDG 11 l.215.
      marquerProduit(nommerChamps(z.strictObject({ condition: idDe('etat') }), { condition: { label: "pions d’un État", texte: { regime: "technique" } } }), 'optionsDeFormule', 'condition'),
      // MSRC 04 l.171.
      marquerProduit(nommerChamps(z.strictObject({ dosesDuJour: ref('trapping') }), { dosesDuJour: { label: "doses prises ce jour" } }), 'optionsDeFormule', 'dosesDuJour'),
      // HEPG 30.
      marquerProduit(nommerChamps(z.strictObject({ mouvement: z.literal(true) }), { mouvement: { label: "Mouvement" } }), 'optionsDeFormule', 'mouvement'),
      // Lustria 83 l.114.
      marquerProduit(nommerChamps(z.strictObject({ cransSousLaTaille: sizeCategorySchema }), { cransSousLaTaille: { label: "crans sous la Taille" } }), 'optionsDeFormule', 'cransSousLaTaille'),
      // LSS 41 l.41.
      marquerProduit(nommerChamps(z.strictObject({ standing: z.literal(true) }), { standing: { label: "Standing" } }), 'optionsDeFormule', 'standing'),
      // DPG 21 l.55, l.79.
      marquerProduit(nommerChamps(z.strictObject({ niveauDuTalent: ref('talent') }), { niveauDuTalent: { label: "niveau du Talent" } }), 'optionsDeFormule', 'niveauDuTalent'),
      // LDB 23 l.118.
      marquerProduit(nommerChamps(z.strictObject({ tailleDuLieu: z.literal(true) }), { tailleDuLieu: { label: "Taille du lieu" } }), 'optionsDeFormule', 'tailleDuLieu'),
      // EW 18 l.7-9.
      marquerProduit(nommerChamps(z.strictObject({ reserve: enumNomme({ score: 'son score', marge: 'ce qui la sépare de son maximum' }) }), { reserve: { label: "réserve de son véhicule" } }), 'optionsDeFormule', 'reserve'),
      // DSLF 024 l.43.
      marquerProduit(nommerChamps(z.strictObject({ presents: marquerProduit(nommerChamps(z.strictObject({ radiusMeters: soi }), { radiusMeters: { label: "rayon (m)" } }), 'optionsDeFormule', 'presents.rayon') }), { presents: { label: "personnes présentes" } }), 'optionsDeFormule', 'presents'),
      // DSLF 040 l.17.
      marquerProduit(nommerChamps(z.strictObject({ mise: z.literal(true) }), { mise: { label: "mise" } }), 'optionsDeFormule', 'mise'),
    ),
    marquerProduit(nommerChamps(z.strictObject({ rule: refRegleOptionnelle }), { rule: { label: "règle" } }), 'optionsDeFormule', 'rule'),
    marquerProduit(nommerChamps(z.strictObject({ sum: z.array(soi) }), { sum: { label: "somme" } }), 'optionsDeFormule', 'sum'),
    // VDM 05.
    marquerProduit(nommerChamps(z.strictObject({ times: marquerProduit(nommerChamps(z.strictObject({ of: soi, factor: soi }), { of: { label: "contenu" }, factor: { label: "facteur" } }), 'optionsDeFormule', 'times.of') }), { times: { label: "multiplicateur" } }), 'optionsDeFormule', 'times'),
    // AA 07 l.113 ; LDB 18 l.110.
    marquerProduit(nommerChamps(z.strictObject({ minimum: z.number().int().nonnegative(), of: soi }), { minimum: { label: "minimum" }, of: { label: "contenu" } }), 'optionsDeFormule', 'minimum'),
    // LDB 85 l.324.
    marquerProduit(nommerChamps(z.strictObject({ parTranche: z.number().int().positive(), of: soi }), { parTranche: { label: "tranche" }, of: { label: "contenu" } }), 'optionsDeFormule', 'parTranche'),
  ];
};

/** `Formula` (`src/engine/ops.ts`) — quantité résolue à l'application (littéral/dés/bonus/Indice/
 *  jet-associé/pions/écart d'Avantage/Blessures infligées/Blessures maximales/mis hors de combat/Taille du navire/valeur de la
 *  cargaison/valeur liée/somme/facteur/borne basse/tranches). Resserré ici sur `CharKey`
 *  (fidèle à `src/engine/ops.ts`), sans risque pour les datasets (vérifié au parse). */
export const formulaSchema: z.ZodType<Formula> = z.lazy(() => z.union(optionsDeFormule(formulaSchema, 'tirage') as [z.ZodType<Formula>, ...z.ZodType<Formula>[]]));

/** MDG 12 l.232, l.295 ; MSRC 16 l.88, l.142 ; MDG 15 l.161 */
export const dureeEnJoursSchema = z.union([
  nommerNoeud(z.number(), { label: 'Jours' }),
  nommerChamps(z.strictObject({ semaines: z.number() }), { semaines: { label: 'Semaines' } }),
  nommerChamps(z.strictObject({ ans: z.number() }), { ans: { label: 'Années' } }),
]);
export type DureeEnJours = z.infer<typeof dureeEnJoursSchema>;

/** Période d'un effet d'horloge (`echeancesFranchies`, `engine/clock.ts`). */
export const periodeDHorlogeSchema = z.union([
  nommerChamps(z.strictObject({ minutes: z.number().int().positive() }), { minutes: { label: 'Minutes' } }),
  nommerChamps(z.strictObject({ jours: z.number().int().positive() }), { jours: { label: 'Jours' } }),
  nommerChamps(z.strictObject({ semaines: z.number().int().positive() }), { semaines: { label: 'Semaines' } }),
  nommerChamps(z.strictObject({ mois: z.number().int().positive() }), { mois: { label: 'Mois' } }),
]);
export type PeriodeDHorloge = z.infer<typeof periodeDHorlogeSchema>;

/** `ConsumableDuration` (`src/engine/consumables.ts`) — UNE durée par objet (minutes/heures/jours). */
export const consumableDurationSchema = nommerChamps(z.strictObject({
  minutes: formulaSchema.optional(),
  hours: formulaSchema.optional(),
  days: formulaSchema.optional(),
}).refine((d) => d.minutes !== undefined || d.hours !== undefined || d.days !== undefined, { message: 'La durée d’un consommable se dit en minutes, en heures ou en jours.' }), { minutes: { label: 'Minutes' }, hours: { label: 'Heures' }, days: { label: 'Jours' } });

/** `RegimeDeDose` (`src/engine/consumables.ts`). LDB 72 l.22-30 ; #4839 */
export const periodeDeDoseSchema = enumNomme({
  rencontre: 'Une par rencontre',
  jour: 'Une par jour',
  blessureCritique: 'Une par Blessure Critique',
  comptee: 'Sans limite, comptées dans la journée',
});

export const motCleDAttaqueSchema = enumNomme({ magic: 'magique' });

/** La période d'un « premier » évité (`eviterLePremier`). CRB 021 l.624 ; ADE II 04 l.485 */
export const periodeDuPremierEviteSchema = enumNomme({ rencontre: 'de la rencontre', jour: 'du jour', aube: 'jusqu’à l’aube, l’effet dissipé', /** DPG 34 l.201 */ toujours: 'à chaque fois' });

/** Ce que le vainqueur du Test opposé d'une Empoignade peut faire (`grapple.json`). LDB 14 l.161 ; VDM 04 l.483 ; VDM 11 l.507 */
export const LIBELLES_DES_ISSUES_D_EMPOIGNADE = { degats: 'dégâts', empetrer: 'entraver', liberer: 'se libérer', etrangler: 'étrangler', dissoudre: 'dissoudre le cuir' } as const;
export const issueDEmpoignadeSchema = enumNomme(LIBELLES_DES_ISSUES_D_EMPOIGNADE);

/** Le camp d'une créature invoquée, vu du lanceur ; absent, le sien. LDB 46 l.93 ; RM 48 l.443 */
export const campDeLInvocationSchema = enumNomme({ lanceur: 'celui du lanceur', neutre: 'neutre', adverse: 'adverse' });

/** Ce qu'un combattant conduit refuse de son conducteur : l'ordre très dangereux, ou celui qui le blesserait directement. VDM 08 l.548 ;
 *  DSLF 022 l.13 */
export const prudenceDuConduitSchema = enumNomme({ danger: 'un ordre très dangereux', blessure: 'un ordre qui le blesserait directement' });
/** Qui joue le tour d'un combattant qu'un sort invoque ou range au camp du lanceur. LDB 48 l.68 ; PDTC 27 l.137 */
export const conduiteDuCombattantSchema = enumNomme({ lanceur: 'par le lanceur', soi: 'de lui-même' });

/** `Recharge` (`src/engine/recharge.ts`). ADE II 04 l.465-468 ; DPG 34 l.219, l.383, l.437 */
export const rechargeSchema = z.union([nommerChamps(z.strictObject({
  usages: z.int().min(1).optional(),
  heures: z.int().min(1),
}), {
  usages: { label: 'Usages', hint: 'Nombre d’usages par période ; un seul par défaut' },
  heures: { label: 'Période (heures)', hint: 'Durée que met un usage à se récupérer' },
}), nommerChamps(z.strictObject({
  usages: z.int().min(1).optional(),
  aventure: z.literal(true),
}), {
  usages: { label: 'Usages', hint: 'Nombre d’usages par aventure ; un seul par défaut' },
  aventure: { label: 'Par aventure' },
})]);

/** `ExposureKind` (`src/engine/exposure.ts`). LDB 18 l.326-334 ; CRB 037 l.55-59 */
export const genreDExpositionSchema = enumNomme({ chaleur: 'Chaleur', froid: 'Froid' });

/** MSRC 04 l.79-93 ; ZI 13 l.452, l.588, l.722-729 ; TOS 20 l.9 */
export const preparationSchema = enumNomme({
  cru: 'Cru',
  infusion: 'Infusion',
  cataplasme: 'Cataplasme',
  potion: 'Potion',
  onguent: 'Onguent',
  'onguent-partiel': 'Onguent, sur le visage et les mains',
  enduit: 'Enduit',
});
export type PreparationId = z.infer<typeof preparationSchema>;

/** `FormuleSansTirage` (`src/engine/ops.ts`, #2817) — quantité LUE AVANT tout jet (portée, cibles, zone
 *  d'un Sort, bonus de DR, modificateur de Test affiché) : la grammaire de `formulaSchema` sans ses
 *  termes de jet, refusés nominativement. */
export const formuleSansTirageSchema: z.ZodType<FormuleSansTirage> = z.lazy(() => z.union(
  optionsDeFormule(formuleSansTirageSchema, 'sansTirage') as [z.ZodType<unknown>, ...z.ZodType<unknown>[]],
  { error: (iss) => messageDeTermeDeJet(iss.input) },
)) as z.ZodType<FormuleSansTirage>;

/** `FormuleAuDR` (`src/engine/ops.ts`) : quantité lue une fois le Test joué, la grammaire sans tirage plus le DR. */
export const formuleAuDRSchema: z.ZodType<FormuleAuDR> = z.lazy(() => z.union(
  optionsDeFormule(formuleAuDRSchema, 'auDR') as [z.ZodType<unknown>, ...z.ZodType<unknown>[]],
  { error: (iss) => {
    const terme = termeDeJet(iss.input, (t) => t !== 'sl');
    return terme ? `le terme \`{${terme}}\` est tiré au jet, or cette quantité se lit sans dé, une fois le Test joué. Emploie un littéral, une caractéristique, le DR ou un \`{rule}\` éditable.` : undefined;
  } },
)) as z.ZodType<FormuleAuDR>;

/** Quantité SANS ACTEUR : lue hors de tout porteur et de tout contexte d'application (un modificateur d'Étapes du
 *  profil de voyage), la grammaire réduite au nombre, à la règle (`{rule}`) et à leurs compositions ; évaluée par
 *  `valeurSansActeur` (`src/engine/formule.ts`). MyEdO/game#6498 */
export const formuleSansActeurSchema: z.ZodType<FormuleSansTirage> = z.lazy(() => z.union(
  optionsDeFormule(formuleSansActeurSchema, 'sansActeur') as [z.ZodType<unknown>, ...z.ZodType<unknown>[]],
  { error: () => 'quantité sans acteur : un nombre, une règle (`{rule}`) ou leurs compositions (somme, facteur, minimum, tranches), aucun terme lu sur un acteur ni sur un jet.' },
)) as z.ZodType<FormuleSansTirage>;

/** Le refus d'un prix lié : une valeur liée sans son tirage `de`, sinon un terme de jet hors d'elle. */
const messageDuPrixLie = (f: unknown): string | undefined =>
  f && typeof f === 'object' && 'tire' in f && !('de' in f)
    ? `la valeur liée \`{tire: "${String((f as { tire: unknown }).tire)}"}\` d'un prix se définit ici : donne-lui son tirage \`de\`.`
    : messageDeTermeDeJet(f);

/** `FormuleLiee` (`src/engine/ops.ts`) — le prix d'un nœud `choix` : la grammaire sans tirage, plus la valeur liée
 *  qu'il DÉFINIT (`{tire, de}`), tirée à la porte au départ du Flow (`lierLesTirages`). MDG 15 l.245-247 */
export const formuleLieeSchema: z.ZodType<FormuleLiee> = z.lazy(() => z.union(
  optionsDeFormule(formuleLieeSchema, 'lie') as [z.ZodType<unknown>, ...z.ZodType<unknown>[]],
  { error: (iss) => messageDuPrixLie(iss.input) },
)) as z.ZodType<FormuleLiee>;

/** Une `FormuleLiee`, ou la relecture `{tire}` d'une valeur que son Flow définit ailleurs (`tiragesDuFlow`). MDG 15 l.245-247 */
export const formuleLieeOuRelueSchema: z.ZodType<FormuleLiee> = z.union([
  nommerNoeud(formuleLieeSchema, { label: 'quantité' }),
  nommerNoeud(nommerChamps(z.strictObject({ tire: z.string().min(1) }), { tire: { label: 'valeur liée relue', texte: { regime: 'technique' } } }), { label: 'valeur relue' }),
]);

/** La grammaire d'une quantité (`formulaSchema`), nommée « formule » en variante d'une union qui l'admet à côté
 *  d'autres formes ; `formulaSchema` garde son nom. */
export const formuleNommee = nommerNoeud(z.lazy(() => formulaSchema), { label: 'formule' });

/** Terme « (Points de Péché) » du porteur du jet — `LDB 40 l.58/62/65/68/73/75`. Lié à
 *  l'EXPANSION d'une rangée de Colère des dieux (`engine/miscast.ts::lierLesOps`), jamais à
 *  l'application de l'op : le Péché est expié AVANT `applyOps` (`noyau/combat/`). */
export const sinPointsSchema = nommerChamps(z.strictObject({ sinPoints: z.literal(true) }), { sinPoints: { label: "Points de Péché" } });

/** `Formula` du dialecte de la Colère des dieux : leur SOMME — la seule composition que le livre imprime
 *  (« 1d10 + (Points de Péché) ») —, une formule GÉNÉRALE, ou le terme de Péché. La somme d'abord : une somme se lit
 *  à la variante qui admet le terme de Péché (`varianteCourante`), jamais à la somme de la formule générale. */
export const formulaSinSchema = z.union([
  nommerChamps(z.strictObject({ sum: z.array(z.union([formuleNommee, sinPointsSchema])) }), { sum: { label: "somme" } }),
  formuleNommee,
  sinPointsSchema,
]);
export type FormuleAuPeche = z.output<typeof formulaSinSchema>;

const PORTE_LE_PECHE = new WeakMap<object, boolean>();

/** Le nœud porte-t-il, à une profondeur quelconque, le terme de Péché (`sinPointsSchema`) ? C'est le
 *  DIALECTE d'un champ de `Formula` lu sur son schéma — un site d'édition le dérive du nœud de son
 *  champ, jamais d'une déclaration à la main. Descente unique `descendre` (`grammaire/descente.ts`) ;
 *  `formulaSchema` n'est pas redescendu, il ne porte pas le terme. */
export function admetLePeche(noeud: unknown): boolean {
  if (!noeud || typeof noeud !== 'object') return false;
  const connu = PORTE_LE_PECHE.get(noeud);
  if (connu !== undefined) return connu;
  let porte = false;
  descendre([noeud], ({ noeud: n }) => {
    if (n === formulaSchema) return 'elaguer';
    if (n !== sinPointsSchema) return;
    porte = true;
    return 'arreter';
  });
  PORTE_LE_PECHE.set(noeud, porte);
  return porte;
}

/** NATURE d'une Influence corruptrice (`LDB 19 l.29`) — clés des Tests de la fiche `influences-corruptrices`
 *  (`TESTS_DE_REGLE`, `engine/ruleRefs.ts`). SOURCE UNIQUE : les deux portes `corruptionExposure.nature`
 *  (op `GameOp`, effet de scène), les sélecteurs de l'atelier, la modale de Corruption et
 *  la couture du slot (`noyau/corruptionFlow.ts`) en dérivent — jamais une deuxième liste. */
export const NATURES_D_INFLUENCE = TESTS_DE_REGLE['influences-corruptrices'];
export type NatureDInfluence = (typeof NATURES_D_INFLUENCE)[number];
export const natureDInfluenceSchema = enumNomme(tableTotale(NATURES_D_INFLUENCE, (n) => n));

/**
 * FOURCHETTE d'une rangée de table de tirage — forme CANONIQUE du concept `plage`
 * (`scripts/docs/lib/structures-lexique.mts`) : deux bornes INCLUSIVES, PLATES, portées par la rangée
 * elle-même, jamais emboîtées sous un champ `range`. C'est exactement ce que lit `findTableEntry`
 * (`src/engine/tables.ts`), primitive unique du lookup par fourchette.
 *
 * La charge utile d'une rangée est INHÉRENTE à sa table (mutation tirée, Localisation touchée,
 * critique, maladie…) : elle s'ajoute par la SHAPE — `z.strictObject({ ...plageSchema.shape, … })`,
 * graphie UNIQUE de dérivation dans la grammaire (`qualityRefSchema`, `grammaire/reference.ts`), que
 * le volet `extend` de `src/data/grammaire-guard.test.ts` tient. UNE seule déclaration des deux
 * bornes pour tout le dépôt. Se compose sur un schéma de RANGÉE, jamais sur un document scellé par
 * `document()` (handle fermé). Une table dont les DEUX bornes sont toute la charge utile prend
 * `plageSchema` tel quel.
 *
 * Aucune borne de domaine n'est posée ici : les tables du dépôt tirent au d100, au 2d10 (Obsessions)
 * ou sur une expression de dé authorée (`structure-criticals.die`). La couverture EXACTE du domaine
 * se vérifie, elle, par `ecartsDeCouverture` ci-dessous.
 */
export const plageSchema = nommerChamps(z.strictObject({ min: z.number(), max: z.number() }), { min: { label: "Minimum" }, max: { label: "Maximum" } });

/** Le nom affiché d'une borne de `plageSchema`. */
const nomDeBorne = (borne: 'min' | 'max'): string => metaDesChamps(plageSchema, { exigees: true })[borne].label;

/** Rangée d'une table tirée qui désigne une entrée du catalogue `type`, sa spécialisation si la table la fixe, à sa
 *  fourchette `plageSchema`. */
export const rangeeDeTable = <T extends TypeEntite>(type: T) =>
  refOuSpec(type, { min: nommerNoeud(z.number(), { nom: nomDeBorne('min') }), max: nommerNoeud(z.number(), { nom: nomDeBorne('max') }) });

/** Fourchette de résultats entiers. */
export const plageEntiereSchema = nommerChamps(z.strictObject({
  min: plageSchema.shape.min.int(),
  max: plageSchema.shape.max.int(),
}), metaDesChamps(plageSchema, { exigees: true }));

/** Fourchette du sous-tirage d'une rangée, au dé du sous-tirage de sa table. ADE II 03 l.63 */
export const plageDeSousTirageSchema = structureDuDomaine(
  nommerChamps(z.strictObject({ ...plageEntiereSchema.shape }), metaDesChamps(plageEntiereSchema, { exigees: true })),
  { raison: 'la fourchette du sous-tirage d’un signe (Étoile du Sorcier), que seul le tableau des signes astrologiques compose', ticket: 5892 },
);

/** JOUR DU CALENDRIER impérial hors intercalaire : index 0-based du mois (`calendarMonths`) et jour 1-based
 *  (`DateDuCalendrier`, `engine/clock.ts`), jugé au parse sous le catalogue : le mois et son jour existent. Composé tel
 *  quel par l'ouverture d'une saison (`weather.json`) et par l'échéance d'horloge (`scheduleShape.atDate`). EDO 12 l.32-47 */
export const jourDuCalendrierSchema = nommerChamps(
  affinerAvecCatalogues(z.strictObject({ month: z.int().min(0), day: z.int().min(1) }), (lire) => {
    const cat = lire.catalogueLu('calendarMonths.json');
    return (j, ctx) => {
      const mois = collectionDuCatalogue('calendarMonths', cat());
      if (j.month >= mois.length) {
        ctx.addIssue({ code: 'custom', path: ['month'], message: `le mois d'index ${j.month} n'est pas au calendrier (${mois.length} mois, index 0 à ${mois.length - 1}).` });
      } else if (j.day > mois[j.month].days) {
        ctx.addIssue({ code: 'custom', path: ['day'], message: `le jour ${j.day} n'est pas un jour de ${mois[j.month].label} (${mois[j.month].days} jours).` });
      }
    };
  }),
  { month: { label: 'mois' }, day: { label: 'jour' } },
);

/** Un jour du calendrier (`jourDuCalendrierSchema`). */
export type JourDuCalendrier = z.output<typeof jourDuCalendrierSchema>;

/**
 * FOURCHETTE À BORNE EXTRÊME OUVERTE — même concept `plage`, une seule divergence : la DERNIÈRE bande
 * n'a pas de plafond, ou la PREMIÈRE pas de plancher, et JSON n'a pas d'Infinity (`max: null`,
 * `min: null` ; c'est le lookup qui ouvre, `tableOuverte`, `src/engine/tables.ts`). Les deux champs
 * de `plageSchema` et leurs métadonnées (`metaDesChamps`), rendus nullables. Les bandes ouvertes de la
 * donnée sont NOMMÉES, une par document, par `src/data/plage-bornes-contrat.test.ts` (volet E). La
 * couverture d'une suite de telles bandes se vérifie par `ecartsDeCouverture(…, 'ouverte')` ci-dessous.
 */
export const plageOuverteSchema = nommerChamps(z.strictObject({ min: z.number().nullable(), max: z.number().nullable() }), metaDesChamps(plageSchema, { exigees: true }));

/**
 * PALIER d'une table à SEUILS — forme CANONIQUE du concept `palier`
 * (`scripts/docs/lib/structures-lexique.mts`) : un seul nombre, le `seuil` à partir duquel la rangée
 * vaut ; l'ordre total des seuils fait les bandes, et la rangée retenue est celle du plus haut seuil
 * atteint. C'est exactement ce que lit `findTierEntry` (`src/engine/tables.ts`), primitive unique de ce
 * lookup. Ni `plageSchema` ni `plageOuverteSchema` : aucune borne haute n'est écrite.
 *
 * La charge utile d'un palier s'ajoute par la SHAPE — `z.strictObject({ ...palierSchema.shape, … })`,
 * comme une fourchette. Un seuil est un ENTIER (DR, minute du jour, effectif) ; la borne de son domaine
 * appartient à la table qui le compose.
 */
export const palierSchema = nommerChamps(z.strictObject({ seuil: z.number().int() }), { seuil: { label: 'Seuil', hint: 'Valeur à partir de laquelle le palier s’applique' } });

/** Ce qui met l'Intégrité en jeu. LSS 38 l.110-118 ; LSS 35 l.65 */
export const acteDeRisqueSchema = enumNomme({
  attaque: 'Attaque à l’arme',
  sortDeZone: 'Sort ou Miracle de zone qui inflige des Dégâts',
  maladresse: 'Maladresse d’une attaque',
  course: 'Course',
  renversement: 'Mise À Terre subie',
  traversee: 'Traversée maladroite',
  secousse: 'Secousse mineure',
  seisme: 'Tremblement de terre',
});
export type ActeDeRisque = z.output<typeof acteDeRisqueSchema>;

/**
 * CIBLE d'un Test ÉTENDU (`LDB 12 l.174`) : le nom UNIQUE de sa cible de DR en donnée. Elle s'ajoute à son
 * porteur par la SHAPE, à côté du `test` (`flowTestSchema`) quand la donnée nomme le sujet, à côté de la
 * seule Difficulté quand le code le fixe.
 */
export const cibleEtendueSchema = nommerChamps(z.strictObject({ drCible: z.number() }), { drCible: { label: 'DR à atteindre' } });
export type CibleEtendue = z.infer<typeof cibleEtendueSchema>;

/**
 * BORNES DE DOMAINE d'un RÉGLAGE chiffré — concept `bornes` du lexique
 * (`scripts/docs/lib/structures-lexique.mts`), DISTINCT de `plage` : aucune rangée n'est tirée ici,
 * rien ne traverse `findTableEntry` ; ce sont les bornes de SAISIE d'un paramètre éditable, qui
 * vivent avec sa valeur par défaut ou son pas. Les deux bornes sont OPTIONNELLES (un réglage peut
 * n'en porter aucune), mais jamais SEULES : le domaine d'une saisie a deux côtés — d'où le refine de
 * co-présence, partagé par `ecartDeCoPresenceDesBornes` avec les sites qui composent la shape
 * (le spread ne transporte pas un refine). Mesuré 2026-09-01 : 23/23 entrées `kind:'param'` de
 * `reglesOptionnelles.json` portent les deux.
 *
 * CE NŒUD N'EST CONSOMMÉ COMME SCHÉMA PAR AUCUN SITE : il est la DÉCLARATION du concept (sa shape et
 * son invariant, là où le lexique les nomme), et la composition passe par `...bornesSchema.shape` +
 * `ecartDeCoPresenceDesBornes` — c'est le PORTEUR réel (`defs/reglesOptionnelles.ts`) que les gates
 * mesurent, jamais ce nœud seul.
 */
export const bornesSchema = nommerChamps(z
  .strictObject({ min: z.number().optional(), max: z.number().optional(), step: z.number().optional() })
  .superRefine((v, ctx) => {
    const ecart = ecartDeCoPresenceDesBornes(v);
    if (ecart) ctx.addIssue({ code: 'custom', path: [ecart.borne], message: ecart.message });
  }), { min: { label: "minimum" }, max: { label: "maximum" }, step: { label: "pas" } });

/**
 * Co-présence des deux bornes d'un RÉGLAGE : rend l'écart (vide = conforme), à verser dans le refus
 * NOMINATIF de la def appelante — même patron qu'`ecartsDeCouverture`, et même raison : un site qui
 * compose `...bornesSchema.shape` perd le refine du nœud, la règle ne doit pas pour autant se
 * ré-écrire chez lui.
 */
export function ecartDeCoPresenceDesBornes(v: {
  min?: number | null;
  max?: number | null;
}): { borne: 'min' | 'max'; message: string } | null {
  const aMin = v.min != null;
  const aMax = v.max != null;
  if (aMin === aMax) return null;
  const borne = aMin ? 'max' : 'min';
  return {
    borne,
    message: `bornes de réglage : la borne ${borne === 'min' ? 'basse' : 'haute'} manque — le domaine d'une saisie a DEUX côtés, une borne seule laisse l'autre à l'infini sans que rien ne le dise.`,
  };
}

/** Le dé de `table` (`deDeLaTableTiree`) pour un raffinement de dataset, `null` hors NdM : un raffinement court sur un
 *  dé que son champ (`deDeTirageSchema`) refuse déjà, nominativement. */
export const deDuParse = (table: PorteurDeDe): DeDeTable | null => (deDeTirageSchema.safeParse(table.die).success ? deDeLaTableTiree(table) : null);

/**
 * COUVERTURE DU DÉ d'une table tirée : ses fourchettes couvrent le dé que porte la table
 * (`deDeLaTableTiree`, `src/engine/tables.ts`) d'un seul tenant, de son plus petit total à son plus
 * grand (`facesDuDe`), ouverte en haut quand une fourchette l'est (`max: null`) ; aucun écart hors NdM (`deDuParse`).
 */
export function ecartsDuDeDeLaTable<F extends { min?: number | null; max?: number | null }>(
  table: PorteurDeDe,
  fourchettes: readonly F[],
  nom: (f: F) => string,
): string[] {
  const de = deDuParse(table);
  if (!de) return [];
  return ecartsDeCouverture(fourchettes, totalDuDe(de, de.n), fourchettes.some((f) => f.max === null) ? 'ouverte' : facesDuDe(de), nom);
}

/** Un document d'un fichier de tables tirées : son dé et ses rangées. */
type TableTiree = { readonly id: string; readonly die: DiceSpec; readonly entries: readonly { min?: number | null; max?: number | null }[] };

/** Le refus nominatif d'un document `t` dont les rangées ne couvrent pas le dé, posé sur `chemin`. */
function refuserLaCouverture<T extends TableTiree>(
  fichier: string, t: T, nom: (r: T['entries'][number], t: T) => string, ctx: z.RefinementCtx, chemin: (string | number)[],
): void {
  const ecarts = ecartsDuDeDeLaTable(t, t.entries, (r) => nom(r, t));
  if (ecarts.length) {
    ctx.addIssue({ code: 'custom', path: chemin, message: `${fichier} › ${t.id} : les rangées ne couvrent pas le ${formatDice(t.die)} d'un seul tenant — ${ecarts.join(' ; ')}.` });
  }
}

/**
 * L'`affinerDataset` d'un fichier de tables tirées : chaque document que `tiree` retient couvre son dé
 * (`ecartsDuDeDeLaTable`), refusé nominativement sur ses `entries`, ses rangées nommées par `nom`.
 */
export function couvertureDuDeParDocument<T extends TableTiree>(
  fichier: string,
  nom: (r: T['entries'][number], t: T) => string,
  tiree: (t: T) => boolean = () => true,
): (dataset: z.ZodType<unknown>) => z.ZodType<unknown> {
  return (dataset) =>
    dataset.superRefine((v, ctx) => {
      for (const [i, t] of (v as T[]).entries()) {
        if (tiree(t)) refuserLaCouverture(fichier, t, nom, ctx, [i, 'entries']);
      }
    });
}

/** L'`affinerDataset` d'un fichier qui EST une table tirée (famille `config`) : même refus que
 *  `couvertureDuDeParDocument`, sur ses `entries`. */
export function couvertureDuDeDuDocument<T extends TableTiree>(
  fichier: string,
  nom: (r: T['entries'][number], t: T) => string,
): (dataset: z.ZodType<unknown>) => z.ZodType<unknown> {
  return (dataset) => dataset.superRefine((v, ctx) => refuserLaCouverture(fichier, v as T, nom, ctx, ['entries']));
}

/**
 * FEUILLE ou VALEUR RÉSERVÉE — un champ qui admet, en plus de sa feuille, un littéral (ou la liste d'un
 * registre) que le moteur lit à part : gabarit d'instance substitué par `avecLArgument` (`engine/indiceDeLInstance ›
 * INDICE_TEMPLATE`, `ARG_TEMPLATE`), mot réservé interprété à l'application (`engine/flowCore › SELF_REF`) ou
 * marqueur narratif (`engine/conditions › NARRATIVE_MARKERS`). La réserve est une branche `z.literal`, ou un
 * `enumNomme` quand chaque valeur réservée a son libellé, du MÊME nœud : le parse de mesure n'y pose aucun repère.
 * Une valeur ni feuille ni réservée est refusée par le message de la FEUILLE (celui d'`idDe` nomme
 * l'id absent et son dataset), jamais par l'« Entrée invalide » générique d'une union.
 */
export function ouReserve<F extends z.ZodType, const R extends string>(feuille: F, reserve: R | readonly R[]): z.ZodUnion<readonly [F, z.ZodLiteral<R>]>;
export function ouReserve<F extends z.ZodType, E extends z.ZodEnum<Readonly<Record<string, string>>>>(feuille: F, reserve: E): z.ZodUnion<readonly [F, E]>;
export function ouReserve(feuille: z.ZodType, reserve: string | readonly string[] | z.ZodEnum) {
  const reservee = typeof reserve === 'string' ? z.literal([reserve]) : '_zod' in reserve ? reserve : z.literal(reserve);
  return z.union([feuille, reservee], {
    error: (iss) => {
      const branches = (iss as { errors?: readonly (readonly { message: string }[])[] }).errors;
      return branches?.[0]?.[0]?.message;
    },
  });
}

/** Une tuile de motif : un document SVG nu au repère `motif` (`refusDeSvg`), carré à raccord sans couture, que l'hôte 2D
 *  pose sur une case, un flanc ou un pan de toit (`terrains.json`, `materials.json`). */
export const tuileDeMotifSchema = z.string().superRefine((svg, ctx) => {
  const refus = refusDeSvg(svg, 'motif');
  if (refus) ctx.addIssue({ code: 'custom', message: `la tuile ${refus}` });
});

/** La famille de Localisation d'un tableau des Blessures critiques. LDB 76 l.21 */
export const critTableSchema = enumNomme({ tete: 'Tête', bras: 'Bras', corps: 'Corps', jambe: 'Jambe' });

/** Le DR qu'une échelle ou un palier lit ; absent : celui du Test courant. LRCC 23 l.235 ; LDB 47 l.17 ; LDB 42 l.13 */
const DRS_DU_LANCER = { incantation: "du Test d'Incantation", option: 'alloué à l’option du Sort' } as const;
export const drLuSchema = enumNomme(DRS_DU_LANCER);
/** Le DR qu'une échelle `PerSL` peut lire : ceux du lancer, et celui du Test de l'auteur. #7491 */
const drLuDeLEchelleSchema = enumNomme({ ...DRS_DU_LANCER, auteur: "du Test de l'auteur" });
/** `PerSL` (`src/engine/ops.ts`) — échelle « par +N DR » d'un payload d'op. */
export const perSLSchema = nommerChamps(z.strictObject({ every: z.number().min(1), amount: z.number(), onFailure: z.boolean().optional(), de: drLuDeLEchelleSchema.optional(), /** CRB 042 l.43, l.105 ; CRB 041 l.43 */ apresLePremier: z.literal(true).optional(), /** VDM 08 l.374 ; VDM 10 l.398 */ max: z.number().positive().optional() }), { every: { label: "intervalle" }, amount: { label: "quantité" }, onFailure: { label: "en cas d’échec" }, de: { label: "DR lu" }, apresLePremier: { label: "au-delà du premier DR" }, max: { label: "ajout au plus" } });

/** Marqueur « + » de fin de Durée : le Test qui prolonge d'un Round, celui de Force Mentale ou celui qu'il nomme. LDB 47 l.311 ; LRCC 23 l.107 ; ADE3 56 l.21 */
const plusDeDuree = {
  schema: z.union([
    nommerNoeud(z.literal(true), { label: 'par un Test de Force Mentale' }),
    nommerChamps(z.strictObject({ skill: ref('skill'), difficulty: difficultySchema }), { skill: { label: 'Compétence' }, difficulty: { label: 'Difficulté' } }, { label: 'par un autre Test' }),
  ]).optional(),
  libelle: { label: 'Ajout' },
};
/** Durée d'un Sort (`SpellDuration` en dérive, `engine/spellDuration.ts`). `de` : `value` par point du dé, tombé une fois
 *  par lancer. VDM 05 l.302 */
export const spellDurationSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('instant') }), { kind: { label: 'Type' } }, { label: 'Instantané' }),
  nommerChamps(z.strictObject({ kind: z.literal('rounds'), value: z.lazy(() => formuleAuDRSchema), plus: plusDeDuree.schema }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, plus: plusDeDuree.libelle }, { label: 'Rounds' }),
  nommerChamps(z.strictObject({ kind: z.literal('clock'), value: z.lazy(() => formuleAuDRSchema), de: z.lazy(() => diceSpecSchema).optional(), unit: enumNomme({ minutes: 'minutes', hours: 'heures', days: 'jours', weeks: 'semaines', months: 'mois', years: 'ans' }), plus: plusDeDuree.schema }), { kind: { label: 'Type' }, value: { label: 'Valeur' }, de: { label: 'Dé de la durée' }, unit: { label: 'Unité' }, plus: plusDeDuree.libelle }, { label: 'Durée chiffrée' }),
  nommerChamps(z.strictObject({ kind: z.literal('untilDawn') }), { kind: { label: 'Type' } }, { label: "Jusqu'au lever du soleil" }),
  /** VDM 11 l.446-448 */
  nommerChamps(z.strictObject({ kind: z.literal('prochaineFete'), fetes: refs('jourIntercalaire', { min: 1 }) }), { kind: { label: 'Type' }, fetes: { label: 'Jours intercalaires, le premier venu' } }, { label: 'Jusqu’à la prochaine fête' }),
  nommerChamps(z.strictObject({
    kind: z.literal('special'), text: z.string(),
    /** Le Sort est posé sur un objet, dont la magie n'est pas un maléfice de qui le porte. RM 48 l.45 */
    surUnObjet: z.literal(true).optional(),
  }), { kind: { label: 'Type' }, text: { label: 'Texte' }, surUnObjet: { label: 'Posé sur un objet' } }, { label: 'Spéciale' }),
]);

/** La gravité d'un tirage. LDB 46 l.34, l.58 ; LDB 40 l.54 ; ADE II 04 l.162, l.450 ; TOS 27 l.19 */
export const graviteDuTirageSchema = enumNomme({ mineure: 'mineure', majeure: 'majeure', colere: 'Colère des dieux', complication: 'Complication magique' } satisfies Record<MiscastSeverity, string>);
