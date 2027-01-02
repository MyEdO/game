import { listeSansCle } from '../liste-sans-cle';
import { nommerChamps, nommerNoeud } from '../meta';
import { tableTotale } from '../../../../lib/tableTotale';
import type { Dir8 } from '../../../../geometry/dir8';
import type { Camp, CampDeLaRencontre, Equipe } from '../../../../engine/relations';
import { z } from 'zod';
import type { SLTier } from '../../../../engine/tests';
import type { Amateur, ContexteDeTest, Availability, TestedAvailability } from '../../../../engine/types';
import { refOuSpec, refs } from '../ref';
import { TESTS_DE_REGLE } from '../../../../engine/ruleRefs';
import { LOCALISATIONS_DE_COUP } from '../../../../engine/localisations';
import { LIBELLES_DES_ICONES } from '../../icons';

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
 * Le porteur est le NŒUD, jamais la clé de premier niveau : un enum niché (`[].issues[].on`) ou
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
 * `enums-nommes-grammaire.test.ts` : aucun `.extract(`/`.exclude(` sur un enum nommé dans `src/**`.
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

/** Ce qu'une Qualité qualifie. LDB 60 l.9 ; LDB 62 l.215, l.307 ; LDB 63 l.66 */
export const sousTypeDeQualiteSchema = enumNomme({ arme: 'Arme', armure: 'Armure', objet: 'Objet', particularite: 'Particularité', boisson: 'Boisson' });

/** La classification écologique d'une scène. LDB 48 l.686 ; CRB 028 l.80 */
export const environnementDeSceneSchema = enumNomme({ rural: 'Rural', urbain: 'Urbain', sauvage: 'Sauvage' });
export type EnvironnementDeScene = z.output<typeof environnementDeSceneSchema>;

/** La famille d'un engin qu'une règle lit (`siege-engines.json` `famille`, op `removeShipPoste`). MDG 57 l.21, l.29 */
export const familleDEnginSchema = enumNomme({ canon: 'Canons', pierrier: 'Pierriers' });
export type FamilleDEngin = z.infer<typeof familleDEnginSchema>;

/** Id d'icône du registre `src/data/schemas/icons/` (`npm run gen`) : un id hors registre se refuse au parse. */
export const idDIconeSchema = enumNomme(LIBELLES_DES_ICONES);

/** Équipe d'un combattant ou d'une armée (`Equipe`, `engine/relations.ts`). */
export const equipeSchema = enumNomme({ allie: 'Allié', ennemi: 'Ennemi' } satisfies Record<Equipe, string>);

/** Taille d'agglomération d'un marché : la colonne de la table de Disponibilité (LDB 59 l.25-34). */
export const settlementSchema = enumNomme({ village: 'village', ville: 'ville', cite: 'cité' });

/** La facture d'un objet, selon les Atouts et Défauts d'objet qu'il porte (`factureDe`, `engine/qualities/craftEconomy.ts`). LDB 60 l.11, l.42 */
export const factureSchema = enumNomme({ soignee: 'avec un Atout, sans Défaut', ordinaire: 'sans Atout ni Défaut', defectueuse: 'avec un Défaut' });

/** Les Activités de route qu'un même voyageur mène de front, deux du même groupe. DSLF 116 l.13 */
export const jumelageSchema = enumNomme({ route: 'Trouver et tracer le chemin', alentours: 'Battre les alentours' });

/** Les méthodes pour trouver de la nourriture : la règle en chiffre le rendement, l'Activité nomme la sienne, et son rendement quand il lui est propre.
 *  LDB 09 l.560-562 ; CRB 030 l.25, l.27 */
export const methodeDeFourrageSchema = enumNomme({ recherche: 'Recherche de nourriture', chasse: 'Chasse et pêche', piegeage: 'Piégeage' });
export type Settlement = z.output<typeof settlementSchema>;

/** Une lésion dont la convalescence se compte en jours (`Trauma.kind`, membre remis en place). LDB 18 l.120, l.200, l.220 */
export const lesionEnConvalescenceSchema = enumNomme({ fracture: 'fracture', dechirure: 'déchirure', luxation: 'articulation déboîtée' });

/** Les deux parts d'une malédiction. VDM 78 l.13 */
export const partDeMaledictionSchema = enumNomme({ bienfait: 'Bienfait', mefait: 'Méfait' });
export type PartDeMalediction = z.infer<typeof partDeMaledictionSchema>;

/** Contexte de Test d'une source d'inversion (`ContexteDeTest`, LDB 12 l.42). */
export const contexteDeTestSchema = enumNomme({
  psych: 'pour résister à un Trait Psychologique',
  tenirSaPlace: 'pour résister à un déplacement forcé ou à l’État Brisé',
  etatBrise: 'pour résister à l’État Brisé',
  perilDesEaux: 'pour traverser des eaux dangereuses',
  enFlammes: 'pour éviter l’État En flammes',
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
  incantationBlessante: 'pour incanter un Sort qui blesse',
  /** LDB 19 l.163 */
  blesser: 'pour blesser autrui',
  amateurDArt: 'face à un amateur d’art',
  amateurDeTheatre: 'face à un amateur de théâtre',
  tourbillonADeuxArmes: 'en tourbillon à deux armes',
  dissipation: 'pour dissiper un Sort',
  /** VDM 78 l.44, l.109 */
  malediction: 'contre le Méfait d’un objet maudit',
  poison: 'pour éliminer un poison',
  toxineAmbiante: 'contre une toxine de l’air ou de l’eau',
  toxineSoporifique: 'contre une toxine de l’air qui endort',
  contraction: 'pour éviter de contracter une maladie',
  document: 'face à un document présenté',
  intrigue: 'dans une intrigue',
  contact: 'pour toucher un adversaire',
  /** DPG 34 l.143 */
  oppositionDeMelee: 'pour opposer une attaque de Corps à corps',
  /** LDB 10 l.761 */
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
  aLOuie: 'face à qui ne peut que l’entendre',
  auToucher: 'au contact de la main',
  objetEnMetal: 'pour un objet en métal',
  secondeVue: 'pour percevoir la magie par la Seconde vue',
  pisteDeBlesse: 'pour pister quelqu’un qui a été blessé',
  veracite: 'pour convaincre en ne disant que la vérité',
  mensonge: 'pour mentir',
  foule: 'pour parler à une foule',
  potDeVin: 'pour verser un pot-de-vin',
  reparation: 'pour réparer un objet',
  pointeDeVitesse: 'pour pousser un appareil à sa pointe de vitesse',
  coutDeRelance: 'pour payer une relance',
  briserUnObjet: 'pour forcer ou briser un objet inanimé',
  faim: 'pour résister à la faim',
  soif: 'pour résister à la soif',
  marcheForcee: 'pour tenir une marche forcée',
  poursuite: 'dans une poursuite',
  fuite: 'pour fuir une poursuite',
  sorcier: 'pour reconnaître un lanceur de sorts',
  artefactMagique: 'pour reconnaître un objet magique',
  frappeReactive: 'pour frapper avant celui qui charge',
  assommer: 'pour assommer d’un coup à la tête',
  jeuDeCartes: 'à un jeu de cartes',
  embuscade: 'pour déceler une embuscade',
  filature: 'pour suivre quelqu’un discrètement',
  piege: 'pour repérer un piège',
  piegeDExpedition: 'pour repérer un piège d’expédition',
  poudreNoire: 'contre la panique de la Poudre noire',
  voyageurs: 'avec des voyageurs',
  questionFluviale: 'sur une question fluviale',
  particularitesLocales: 'sur les particularités locales',
  plaidoirie: 'pour plaider une cause',
  plaidoirieEnPublic: 'pour plaider une cause devant une foule',
  deguisement: 'en se faisant passer pour un autre',
  jeuDeDes: 'à un jeu de dés',
  attrait: 'pour influencer qui l’on attire',
  terrainDifficile: 'pour traverser un terrain',
  contorsion: 'en se contorsionnant',
  soulever: 'pour soulever un poids',
  escroquerie: 'pour détourner l’argent d’un employeur',
  accent: 'où l’accent importe',
  vueDeTous: 'à la vue de tous',
  lecturePressee: 'quand la vitesse de lecture importe',
  lectureLabiale: 'pour lire sur les lèvres',
  fete: 'lors d’une fête',
  monnaies: 'sur des pièces de monnaie',
  solSacre: 'sur un sol sacré',
  batirUnAbri: 'pour bâtir un abri',
  memoire: 'pour se souvenir',
} satisfies Record<ContexteDeTest, string>);

/** L'issue d'un Test. LDB 12 l.11 ; MDG 80 l.11-23 ; HEPG 51 l.197-208 */
export const issueDuTestSchema = enumNomme({ reussite: 'Succès', echec: 'Échec' });

/** Le palier d'un jet (`palierDuJet`, `engine/paliersDeTest.ts`) : celui qui ouvre une bande, ou que donne l'op `issueDuTest`. */
export const palierDuJetSchema = enumNomme({ minime: 'Minime', normal: 'Normal', impressionnant: 'Impressionnant', stupefiant: 'Stupéfiant' } satisfies Record<SLTier, string>);

/** Un fait de la Scène de bataille dont l'issue se lit. ADE II 29 l.99, l.108, l.116 */
export const faitDeBatailleSchema = enumNomme({
  generalDown: 'Général ennemi tombé',
  intervention: 'Un autre PJ a frappé',
  noIntervention: 'Aucune intervention',
  combatWon: 'Combat gagné',
  combatLost: 'Combat perdu',
});
export type FaitDeBataille = (typeof faitDeBatailleSchema.options)[number];

/** Contrepartie d'un Test de Sociabilité déclarée par une fiche de PNJ (`Amateur`, ACE 93 l.60-62). */
export const amateurSchema = enumNomme({
  amateurDArt: 'amateur d’art',
  amateurDeTheatre: 'amateur de théâtre',
} satisfies Record<Amateur, string>);

/**
 * Nature d'une Mutation (`Mutation.kind`, `src/engine/corruption.ts`) — UNE déclaration pour les trois
 * nœuds qui portent ce vocabulaire : `mutations.kind` (`defs/sante/mutations.ts`) et les deux capacités de
 * trait `mutationAtSpawn` / `markMutations.first` (`defs/creatures/traits.ts`). Un enum = une const nommée : un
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
 *  `apparences.json` (`defs/apparence/apparences.ts`) et lu par `maniementDeLaForme` (`src/noyau/animation.ts`). #3076 */
export const maniementSchema = enumNomme({
  lame1m: 'Lame à une main', escrime: 'Escrime', lourde2m: 'Arme lourde à deux mains', hampe: 'Hampe',
  lance_cav: 'Lance de cavalerie', fleau: 'Fléau', parade: 'Parade', poings: 'Poings',
  arc: 'Arc', arbalete: 'Arbalète', arme_feu: 'Arme à feu', fronde: 'Fronde', jet: 'Jet',
  entraves: 'Entraves', explosif: 'Explosif', cornes: 'Cornes',
});
export type Maniement = z.infer<typeof maniementSchema>;

/** LDB 18 l.190-222 ; RM 48 l.273 */
export const graviteDeFractureSchema = enumNomme({ mineur: 'mineure', majeur: 'majeure' });

/**
 * Sévérité d'un symptôme de Maladie (`SymptomSeverity`, `src/data/index.ts`) — UNE déclaration pour
 * les trois nœuds qui portent ce vocabulaire : `maladies.symptoms[].gravite` (`defs/sante/maladies.ts`) et
 * les charges des ops `aggravateSymptom`/`grantSymptom` (`grammaire/mecanique/`).
 */
export const symptomSeveritySchema = enumNomme({ moderee: 'Modérée', grave: 'Grave' });

/** L'organe qu'atteint une Défaillance. Lustria 79 l.151-156 */
export const organeSchema = enumNomme({ yeux: 'Yeux', nez: 'Nez', oreilles: 'Oreilles', bouche: 'Bouche' });

/** Variante de Cible qu'un type de psychologie CIBLÉ admet (`psychology.json`, `targets`) : un Groupe
 *  (LDB 21 l.19), un individu (LDB 21 l.75 ; EDOC 078 l.31). Son libellé nomme la variante dans les refus. #3045 */
export const varianteDeCibleSchema = enumNomme({ groupe: 'un Groupe', individu: 'une personne' });
export type VarianteDeCible = z.infer<typeof varianteDeCibleSchema>;

/** PORTÉE d'attaque : celle d'un ASSAILLANT que vise un passif du défenseur (`incomingAttackMod`, `incomingAdvantage`,
 *  `src/engine/ops/durees.ts`), ou celle qu'un Statut interdit (`gatingDeStatutSchema`) ; `all` = mêlée ET distance. Source du
 *  type moteur. */
const PORTEES_D_ASSAUT = { melee: 'au corps à corps', distance: 'à distance', all: 'au corps à corps et à distance' } as const;
export const porteeDAssautSchema = enumNomme(PORTEES_D_ASSAUT);
export type PorteeDAssaut = z.infer<typeof porteeDAssautSchema>;
/** L'attaque dont `issueDuTest` donne l'issue : sa portée, ou l'Empoignade déclarée. VDM 57 l.125 */
export const attaqueAIssueSchema = enumNomme({ ...PORTEES_D_ASSAUT, empoignade: 'pour empoigner' });

/** Ce qu'un Statut (`gating` de `etats.json` et de `psychology.json`) ou un effet (op `restriction`) ôte à son porteur, lu
 *  par `conditionGating` (`engine/porteeDUnTest.ts`). LDB 16 ; LDB 21 ; CRB 042 l.61 ; AA 76 l.15. `cannotDefend` : `true`
 *  ferme toute défense, une liste celles qui se testent par ces Compétences (LDB 16 l.125). `skills` : LDB 48 l.35 ;
 *  VDM 27 l.242. `augmentations` : LDB 51 l.49. `determination` : HCVM p.456. `vol` : LRCC 23 l.279. `ambitions` : EDOC 104 l.151. `elan` : CRB 074 l.91. `gratuites` :
 *  CRB 067 l.436. */
export const gatingDeStatutSchema = nommerChamps(z.strictObject({
  action: z.literal('none').optional(),
  movement: z.enum(['none', 'half', 'crawl']).optional(),
  cannotDefend: z.union([nommerNoeud(z.literal(true), { label: 'toute défense' }), nommerNoeud(listeSansCle(z.array(refOuSpec('skill')).min(1)), { label: 'défense par ces Compétences' })]).optional(),
  sansCouvertDeStructure: z.literal(true).optional(),
  interdit: z.array(porteeDAssautSchema).min(1).optional(),
  skills: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(),
  augmentations: z.literal('ignorees').optional(),
  determination: z.literal('interdite').optional(),
  vol: z.literal('interdit').optional(),
  ambitions: refs('sorteDAmbition', { min: 1 }).optional(),
  elan: z.literal('intransmissible').optional(),
  gratuites: z.literal('perdues').optional(),
  interlocuteurs: z.literal('perdus').optional(),
  armure: z.union([
    nommerNoeud(z.literal('interdite'), { label: 'toute armure' }),
    nommerNoeud(z.array(z.enum(LOCALISATIONS_DE_COUP)).min(1), { label: 'armure de ces Localisations' }),
  ]).optional(),
  desarmement: z.literal('impossible').optional(),
}), {
  action: { label: 'Action' },
  movement: { label: 'Déplacement' },
  cannotDefend: { label: 'Défense impossible' },
  sansCouvertDeStructure: { label: 'Sans couvert de Structure' },
  interdit: { label: 'Attaques interdites' },
  skills: { label: 'Compétences interdites' },
  augmentations: { label: 'Augmentations de Compétence' },
  determination: { label: 'Dépense de Détermination' },
  vol: { label: 'Vol' },
  ambitions: { label: 'Ambitions à ne pas choisir', texte: { regime: 'technique' } },
  elan: { label: 'Avantage à transmettre' },
  gratuites: { label: 'Attaques gratuites d’un état psychologique' },
  interlocuteurs: { label: 'Gens qui lui parlent ou commercent avec lui' },
  armure: { label: 'Port d’une armure' },
  desarmement: { label: 'Désarmement' },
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
 * l'entrée de Niveau (`grammaire/avancement.ts`) et l'`align` d'un Trait (`grammaire/reference.ts`).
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
 * scène `corruptionExposure.niveau` (`defs-scenes/effets.ts`) et le Degré du Trait Corruption
 * (`grammaire/vocabulaires.ts`). Libellés : `LDB 19 l.33`, `l.43`, `l.56`.
 */
export const exposureLevelSchema = enumNomme({ mineure: 'Mineure', moderee: 'Modérée', majeure: 'Majeure' });

/**
 * `Dir8` (`src/geometry/dir8.ts`) — orientation MONDE à huit aires, UNE déclaration pour les deux nœuds
 * qui la portent : `entities[].facing` d'une Scène (`defs-scenes/scene.ts`) et le cap d'une place assise
 * de décor (`defs/scene/props.ts`). Ses clés sont celles de `Dir8`, exigées par le compilateur.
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
 *  Qualité à argument. EDOC 084 l.119 ; ADE II 21 l.118-133 */
const TABLES_DE_CIBLES = { obsessions: 'le Tableau des Obsessions', 'creature-aleatoire': 'le Tableau de créature aléatoire' } as const;
export const tablesDeCiblesSchema = enumNomme(TABLES_DE_CIBLES);
export type TableDeCibles = z.infer<typeof tablesDeCiblesSchema>;
/** Les tables que tire l'attache d'une mutation (`tablesDeCiblesDe`) : celles de Cibles, et celle des Localisations. LDB 19 l.124, l.131 ; EDOC 084 l.27 */
export const tablesDAttacheSchema = enumNomme({ ...TABLES_DE_CIBLES, localisations: 'le Tableau des Localisations' });
export type TableDAttache = z.infer<typeof tablesDAttacheSchema>;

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
 *  CRB 047 l.89 ; LDB 42 l.197 ; VDM 97 l.86 ; DSLF 059 l.29 ; ADE II 21 l.449 ; DSLF 099 l.21, l.34, l.38 ; DSLF 104 l.89-90 ; LDB 22 l.56 ; MSRC 10 l.113 ; ZI 47 l.227, ZI 49 l.97 ; Salzenmund 65 l.41-51, l.90 ; SWC 07 l.189 ; DSLF 018 l.25 ;
 *  DPG 26 l.29-35 ; CRB 071 l.507 ; CRB 074 l.11, l.39 ; TOS 20 l.9 ; TOS 21 l.21 ; HEPG 17 l.42 ; HEPG 48 l.29 ; HEPG 49 l.45 ; LDB 40 l.75, l.83, l.85 ; MCLB 38 l.22 ; ZI 11 l.25 ; HEPG 44 l.195 ; HEPG 45 l.55, l.69, l.77, l.149 ; HEPG 46 l.243 ; CRB 072 l.114-120 ; TT 11 l.136 ; EDOC 054 l.13-47 ; EDOC 055 l.15 ; EDOC 084 l.162, l.167 ; EDOC 103 l.107, EDOC 104 l.151 ; VDM 45 l.218 ; LDB 48 l.645 ; LRCC 23 l.57, l.143, l.349, l.397, l.455, l.495 ; DSLF 113 l.45 ; DSLF 115 l.32-35 ; DSLF 118 l.35, l.40, l.49, l.61 ; EDO 16 l.9 ; ADE II 08 l.166-168 ; EER 079 l.315 ; CQF 08 l.169 ; MSR, page 17 ; VDM 10 l.226 ; VDM 32 l.77 */
export const effetDurableSchema = enumNomme({ 'robe-scintillante': 'Robe scintillante', 'dupe-aveugle': 'Déjà aveuglé par un coup tordu', 'dupe-empetre': 'Déjà empêtré par un coup tordu', 'dupe-en-flammes': 'Déjà enflammé par un coup tordu', 'animal-souffrant': 'Animal souffrant', 'esprit-aneanti': 'Esprit anéanti', 'esprit-brise': 'Esprit brisé', 'salete-affrontee': 'Saleté affrontée', 'corruption-recente': 'Corruption récente', 'repere-au-bruit': 'Repéré au bruit', enrage: 'Enragé', 'possession-de-l-ombre': 'Possédé par l’Ombre', 'vice-assouvi': 'Vice assouvi', 'en-manque': 'En manque', 'vice-au-grand-jour': 'Vice au grand jour', 'acide-sur-l-armure': 'Acide sur l’armure', 'fievre-dessechante': 'Fièvre desséchante', 'accuse-de-sorcellerie': 'Accusé de sorcellerie', 'apparence-embellie': 'Apparence embellie', 'cri-bestial': 'Cri bestial', 'bande-du-recherche': 'Sa bande avec lui', 'bourse-pleine': 'Bourse qui semble pleine', 'offrande-a-la-nature': 'A fait une offrande à la nature', 'bourse-vide': 'Bourse qui semble vide', 'bete-en-fuite': 'Bête en fuite', battue: 'Battu', 'cape-enduite': 'Cape enduite', 'bourbier-d-abattement': 'Bourbier d’abattement', 'camp-menace': 'Camp menacé', 'debout-sur-sa-pierre-de-serment': 'Debout sur sa pierre de serment', 'chasseur-aux-trousses': 'Un chasseur de primes aux trousses', 'demangeaison-attenuee': 'Démangeaison atténuée', distrait: 'Distrait', 'cecite-divine': 'Frappé de cécité', 'devotion-a-prouver': 'Dévotion à prouver', endolori: 'Endolori', 'marque-du-mutin': 'Marque du mutin', 'travail-bacle': 'Travail bâclé', 'domaine-tire': 'Domaine tiré ce Round', 'sang-frais': 'Sang frais d’un ennemi vaincu', 'gros-bras': 'Gros bras à appeler', 'receleur-indique': 'Receleur indiqué', 'venin-qui-endort': 'Venin qui endort sans tuer', 'vents-defavorables-ignores': 'Vents défavorables ignorés', 'mauvaise-humeur': 'Mauvaise humeur générale', 'menace-sur-la-route': 'Menacé sur la route', 'nuits-hantees': 'Nuits hantées', 'poison-persistant': 'Poison persistant', 'membres-geles': 'Membres gelés', 'paumes-violettes': 'Paumes violettes', 'paleur-cadaverique': 'Pâleur cadavérique', 'poudre-de-veine': 'Poudre de veine', 'reputation-entachee': 'Réputation entachée', 'reputation-redoree': 'Réputation redorée', souille: 'Souillé', 'membre-de-guilde': 'Membre d’une guilde', 'sang-bouillant': 'Sang bouillant', 'indice-geologie': 'Indice de prospection : la roche', 'indice-savoir-local': 'Indice de prospection : le pays', 'indice-ragot': 'Indice de prospection : les ragots', 'indice-seconde-vue': 'Indice de prospection : la seconde vue', 'indice-temps': 'Indice de prospection : deux semaines de plus', 'parmi-les-esprits': 'Perçoit les esprits et leur parle', 'parle-aux-betes': 'Parle avec les bêtes', 'ordre-a-vue': 'Ordres donnés à vue', 'parle-aux-oiseaux': 'Parle avec les oiseaux', 'parle-aux-morts': 'Parle avec les morts', 'parle-a-la-nature': 'Parle avec les esprits d’un arbre ou d’une rivière', 'toutes-les-langues': 'Comprend toutes les langues', 'bonne-impression': 'Bonne impression', 'bonnes-adresses': 'Connaît les bonnes adresses', medisances: 'Médisances', 'vole-sur-la-route': 'Volé sur la route', recommandation: 'Recommandé', 'gratitude-promise': 'Gratitude promise', 'souvenir-efface': 'Souvenir effacé', 'en-transe': 'En transe', 'style-de-combat': 'Style de combat', 'ferveur-rituelle': 'Ferveur rituelle', 'fureur-rituelle': 'Fureur rituelle', 'songes-corrupteurs': 'Songes corrupteurs', purulence: 'Plaies prêtes à s’infecter', 'sens-exacerbes': 'Sens et tentations exacerbés', 'voile-d-ombre': 'Voilé d’ombres', 'masque-enchante': 'Sous l’effet d’un masque enchanté', 'sceptre-qui-se-recharge': 'Son sceptre se recharge', 'test-compromis': 'Test compromis', 'vie-de-crime': 'Une vie de crime', 'art-de-la-troupe': 'Art de la Troupe', 'depart-ivre-mort': 'Part ivre mort', 'marchandage-d-office': 'Le Marchandage contre une Faveur', 'lettre-de-l-edition': 'Lettré de l’Édition', 'tente-par-un-appat': 'Tenté par un appât', 'obsession-1': 'Obsession : un échec', 'obsession-2': 'Obsession : deux échecs', 'obsession-3': 'Obsession : trois échecs', 'obsession-4': 'Obsession : quatre échecs', 'sans-ambition-courte': 'Sans Ambition à court terme', 'hors-de-son-corps': 'Hors de son corps', 'sans-trace': 'Ne laisse aucune trace', 'foule-acquise': 'Foule acquise', 'oreille-d-une-foule': 'Oreille d’une foule', 'haine-redoublee': 'Haine redoublée', 'coup-furieux': 'Premier coup furieux du tour', 'localisation-frappee': 'Localisation frappée', 'frenesie-tenace': 'Frénésie que rien ne calme', 'pieges-reperes': 'Pièges repérés', 'chair-de-troll': 'Chair de troll', 'nuage-embrase': 'Nuage embrasé', 'penitence-due': 'Pénitence due', excommunie: 'Excommunié', 'chasse-par-son-dieu': 'Chassé par son dieu', 'hurlement-de-la-bete-surmonte': 'Hurlement de la Bête surmonté', 'bave-gluante': 'Couvert de bave gluante', champichaman: 'Sous l’effet d’un champichaman', 'morsure-du-crane-pourpre': 'Morsure de l’araignée crâne-pourpre', 'pris-de-panique': 'Pris de panique', 'objets-magiques-reveles': 'Objets magiques révélés', 'releve-des-morts': 'Relevé d’entre les morts', 'egare-dans-un-mirage': 'Égaré dans un mirage', 'mene-dans-un-mirage': 'Mené dans un mirage', 'egare-hors-des-routes': 'Égaré hors des routes', 'etape-cartographiee': 'Étape précédente cartographiée', 'route-eclairee': 'Prévenu des dangers de la route', 'voyage-planifie': 'Voyage planifié', 'offrande-de-vaul': 'Offrande faite à Vaul', 'meditation-des-cadai': 'Méditation des Cadai faite aujourd’hui', 'esprit-domine-le-corps': 'L’esprit domine le corps', 'sanctuaire-ouvert': 'Sanctuaire ouvert', 'veille-des-flammes': 'Veille des flammes', 'oeil-de-la-tempete': 'L’œil de la tempête', 'sanctuaire-de-l-esprit': 'Sanctuaire de l’esprit', 'etude-de-hoeth': 'Étude de Hoeth', 'etude-recente': 'Étude de Hoeth encore fraîche', envoute: 'Envoûté', 'sourd-au-chant': 'Insensible au chant', 'sagesse-de-hoeth': 'Empli de la sagesse de Hoeth', 'dans-le-miasme': 'Pris dans le miasme', 'brumes-tournoyantes': 'Caché dans la brume', 'brume-effrayante': 'Porté par une brume effrayante', 'cadence-ecoutee': 'N’a rien remarqué de sa cadence', 'cadence-remarquee': 'A remarqué sa cadence étrange', 'augure-morrslieb': 'Augure : Morrslieb', 'augure-morrslieb-inverse': 'Augure : Morrslieb inversé', 'augure-morr': 'Augure : Morr', 'augure-morr-inverse': 'Augure : Morr inversé', 'augure-ulric': 'Augure : Ulric', 'augure-ulric-inverse': 'Augure : Ulric inversé', 'augure-la-tour': 'Augure : La Tour', 'augure-la-tour-inverse': 'Augure : La Tour inversé', 'augure-sigmar': 'Augure : Sigmar', 'augure-sigmar-inverse': 'Augure : Sigmar inversé', 'augure-le-marteau-legendaire': 'Augure : Le Marteau Légendaire', 'augure-le-marteau-legendaire-inverse': 'Augure : Le Marteau Légendaire inversé', 'augure-verena': 'Augure : Verena', 'augure-verena-inverse': 'Augure : Verena inversé', 'augure-blitzbeil': 'Augure : Blitzbeil', 'augure-blitzbeil-inverse': 'Augure : Blitzbeil inversé', 'augure-le-donjon': 'Augure : Le Donjon', 'augure-le-donjon-inverse': 'Augure : Le Donjon inversé', 'augure-le-demon': 'Augure : Le Démon', 'augure-le-demon-inverse': 'Augure : Le Démon inversé', pret: 'Un prêt à rembourser', 'brule-par-la-pluie-toxique': 'Brûlé par la pluie toxique', 'fige-dans-sa-fourrure': 'Figé dans sa fourrure', 'yeux-pleins-de-cendres': 'Yeux pleins de cendres', 'expose-par-un-vetement-souille': 'Exposé par un vêtement souillé', 'stigmates-du-rat-cornu': 'Stigmates du Rat Cornu', 'beni-par-le-rat-cornu': 'Béni par le Rat Cornu', 'tout-a-son-affaire': 'Tout à son affaire', 'tourne-autour': 'Tourne autour', 'coups-retenus': 'Coups retenus', 'tournoiement-du-fanatique': 'Fanatique qui tournoie', 'reserve-d-eau-de-mer': 'Réserve d’eau de mer', tapi: 'Caché', 'influence-du-lieu': 'Influence du lieu', 'asperge-d-alcool': 'Aspergé d’alcool', 'aux-gages': 'Aux gages d’un employeur', 'fumee-avalee': 'Fumée avalée', 'affaires-saisies': 'Affaires saisies', 'malediction-decryptee': 'Malédiction décryptée', 'ennemis-ligues': 'Ennemis ligués', 'bravoure-usurpee': 'Bravoure usurpée', 'lame-coincee': 'Lame coincée', 'lame-arrachee': 'Arrache sa lame', 'vacarme-maudit': 'Vacarme maudit', 'puanteur-maudite': 'Puanteur maudite', 'brulure-acide': 'Brûlure acide à soigner', 'blessee-au-service': 'Blessée au service de son maître', 'exposition-froid': 'Exposition au froid', 'exposition-chaleur': 'Exposition à la chaleur', 'grosses-gouttes': 'Grosses gouttes', alopecie: 'Alopécie', 'zones-degarnies': 'Zones dégarnies', 'changement-de-voix': 'Changement de voix', 'changement-haut-en-couleur': 'Changement haut en couleur', goitre: 'Goitre', verrues: 'Verrues', mycose: 'Mycose', 'voix-rauque': 'Voix rauque', hallucinations: 'Hallucinations', 'odeur-de-soufre': 'Sent fortement le soufre', 'chevelure-abondante': 'Chevelure abondante', 'cheveux-dans-la-bouche': 'Cheveux dans la bouche', 'pouvoir-concentre': 'Pouvoir concentré', 'fascination-du-chaos': 'Fascination (Chaos)', 'cicatrices-qui-demangent': 'Cicatrices qui démangent', 'cicatrices-apaisees': 'Cicatrices apaisées', 'crainte-des-morts-vivants': 'Mal à l’aise face aux morts-vivants', 'potion-de-force': 'Potion de Force', 'meneurs-debout': 'Meneurs debout', 'puissance-de-l-idole': 'Puissance de l’idole', 'vision-des-morts': 'Vision des morts', 'souffle-glacial': 'Souffle glacial', 'cheville-tordue': 'Cheville tordue', 'guet-vegetal': 'Guetteur connu', contemplation: 'Perdu dans ses pensées', 'sous-le-regard': 'Sous l’emprise d’un regard' , 'corruption-cherchee': 'Signes de corruption cherchés' });
/** Une rangée de rencontre défavorable, et si un autre chemin l'évite. DSLF 118 l.61 */
export const rencontreDefavorableSchema = enumNomme({ evitable: 'un autre chemin l’évite', subie: 'aucun autre chemin ne l’évite' });
/** Ce qu'un débiteur refuse à son créancier. ADE3 07 l.23, l.29 */
export const refusDeLaDetteSchema = enumNomme({ interet: 'le prochain intérêt', dette: 'toute la dette, qu’il renie' });
/** L'état posé à la terre, à l'eau ou à la table d'un lieu (`EtatDeJeu.etatsPosesDesLieux`). RM 48 l.67 ; LDB 48 l.708 ; LDB 49 l.20 ; CRB 072 l.91 ; ADE3 64 l.21 */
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

/** Ce que le vainqueur du Test opposé d'une Empoignade peut faire (`grapple.json`). LDB 14 l.159 ; VDM 27 l.230 ; VDM 69 l.269 */
export const LIBELLES_DES_ISSUES_D_EMPOIGNADE = { degats: 'dégâts', empetrer: 'entraver', liberer: 'se libérer', etrangler: 'étrangler', dissoudre: 'dissoudre le cuir' } as const;
export const issueDEmpoignadeSchema = enumNomme(LIBELLES_DES_ISSUES_D_EMPOIGNADE);

/** Le camp d'une créature invoquée, vu du lanceur ; absent, le sien. LDB 46 l.96 ; RM 48 l.443 */
export const campDeLInvocationSchema = enumNomme({ lanceur: 'celui du lanceur', neutre: 'neutre', adverse: 'adverse' });

/** Ce qu'un combattant conduit refuse de son conducteur : l'ordre très dangereux, ou celui qui le blesserait directement. VDM 51 l.310 ;
 *  DSLF 022 l.13 */
export const prudenceDuConduitSchema = enumNomme({ danger: 'un ordre très dangereux', blessure: 'un ordre qui le blesserait directement' });
/** Qui joue le tour d'un combattant qu'un sort invoque ou range au camp du lanceur. LDB 48 l.68 ; PDTC 27 l.137 ; LSS 55 l.59 */
export const conduiteDuCombattantSchema = enumNomme({ lanceur: 'par le lanceur', soi: 'de lui-même', camp: 'par le joueur de son camp' });

/** `Recharge` (`src/engine/recharge.ts`). ADE II 21 l.463-466 ; DPG 34 l.219, l.383, l.437 */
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

/** `ExposureKind` (`src/engine/exposure.ts`). LDB 18 l.324-332 ; CRB 037 l.55-59 */
export const genreDExpositionSchema = enumNomme({ chaleur: 'Chaleur', froid: 'Froid' });
/** LDB 18 l.327-340 */
export const causeDePrivationSchema = enumNomme({ ...genreDExpositionSchema.def.entries, faim: 'Faim', soif: 'Soif' });

/** MSRC 09 l.9-23 ; ZI 47 l.19, l.147, l.271-278 ; TOS 20 l.9 */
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

/** NATURE d'une Influence corruptrice (`LDB 19 l.29`) — clés des Tests de la fiche `influences-corruptrices`
 *  (`TESTS_DE_REGLE`, `engine/ruleRefs.ts`). SOURCE UNIQUE : les deux portes `corruptionExposure.nature`
 *  (op `GameOp`, effet de scène), les sélecteurs de l'atelier, la modale de Corruption et
 *  la couture du slot (`noyau/corruptionFlow.ts`) en dérivent — jamais une deuxième liste. */
export const NATURES_D_INFLUENCE = TESTS_DE_REGLE['influences-corruptrices'];
export type NatureDInfluence = (typeof NATURES_D_INFLUENCE)[number];
export const natureDInfluenceSchema = enumNomme(tableTotale(NATURES_D_INFLUENCE, (n) => n));

const NOMS_DES_CAMPS = {
  groupe: 'le groupe', ennemis: 'les ennemis', 'camp-3': 'troisième camp', 'camp-4': 'quatrième camp', 'camp-5': 'cinquième camp', 'camp-6': 'sixième camp',
} satisfies Record<CampDeLaRencontre, string>;
/** Camp d'une circonstance de rencontre. MyEdO/game#5210 */
export const campSchema = enumNomme(NOMS_DES_CAMPS);
/** Camp d'un membre de rencontre, ou aucun. MyEdO/game#5215 */
export const campOuNeutreSchema = enumNomme({ ...NOMS_DES_CAMPS, neutre: 'aucun camp' } satisfies Record<Camp, string>);

/** Les natures que donne un Trait (`traitCapability`), levée comprise : celle d'une bête Domptée. LDB 85 l.53-59, l.106, l.142, l.329-335 */
export const natureSchema = enumNomme({ bestial: 'Bestial', stupid: 'Stupide', mindless: 'Sans esprit' });

/** Les maux que tait l'op `taireLesMaux`, par la catégorie dont leurs effets se réclament. ADE3 86 l.15 */
export const mauxTusSchema = enumNomme({ symptoms: 'les maladies', traumas: 'les séquelles des Blessures critiques', mutations: 'les Mutations' });
