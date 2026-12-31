/** Les ops de l’Activité, de la route, de l’entreprise et du navire. */
import { nommerChamps, nommerNoeud, variante } from '../meta';
import { z } from 'zod';
import { effetDurableSchema, etatPoseAuLieuSchema, enumNomme } from '../valeurs/enums';
import { echelonDeStatutSchema, favorLevelSchema } from '../valeurs/recolte';
import { moneyPartialSchema } from '../valeurs/monnaie';
import { acteDeRisqueSchema, bornesDuDomaine, plageSchema } from '../valeurs/plages';
import { tirageSchema } from '../valeurs/des';
import { dureeEnJoursSchema } from '../valeurs/durees';
import { formulaSchema, formuleLieeOuRelueSchema, formuleLieeSchema } from '../valeurs/formules';
import { axeDuCielSchema, cielEcritSchema } from '../valeurs/meteo';
import { refDeLieuSchema } from '../lieu';
import { listeSansCle } from '../liste-sans-cle';
import { entreeDe } from '../../catalogue/catalogue';
import { qualityRefSchema } from '../reference';
import { ref, refOuSpec, refs } from '../ref';
import { affinerAvecCatalogues } from '../raffinement';
import { CHAMPS_D_ECHEANCE, META_D_ECHEANCE } from '../modsDuPorteur';
import { customStatblockSchema } from '../../defs-scenes/communs';
import {
  champsRevelesSchema,
  formuleParDRSchema,
  refDEtatSchema,
  montantSchema,
  cibleObjetSchema,
  natureDesLieuxSchema,
  SUJET_DU_CHAMP,
  executantSchema,
  refuserSansSaSorte,
  refuserLaMarqueInconnue,
  gesteDeRivaliteSchema,
  refuserSansQuota,
  sourceNommeeSchema,
  refuserLaRangeeInconnue,
  opJaugeDe,
  nomDOpCargaison,
  nomDOpEquipage,
  nomDOpPerilDeMer,
  nomDOpMarcheDuPort,
  nomDOpProvisions,
  controleDuVivreDeCale,
} from './valeursDOp';
import { sourceNeuveSchema } from './tests';
import { conditionSchema } from './conditions';

/** Les ops de l’Activité, de la route, de l’entreprise et du navire. */
export const OPS_DU_VOYAGE_ET_DES_AFFAIRES = {
  /** Dit au siège du lanceur, ou à qui nomme `a`, un fait vrai de l'état (`revelation.ts`) : ce que `champs` nomme de la cible, d'un mort ou de l'objet visé, le
   *  secret de cet objet, ce que répond la cible ou la personne connue `connu`, présente ou non, les êtres d'un rayon et ce que `champs` dit d'eux, ses objets, ses lieux ou ses passages, un indice, le temps à venir, ou une direction ;
   *  `enVue` : les seuls êtres que voit le groupe ; `nombre` : les indices, les Traits, les jours de temps, les mois où sont tombés les morts. VDM 33 l.120 ;
   *  VDM 27 l.39, l.278 ; LDB 50 l.23 ; LDB 43 l.291 ; LDB 47 l.53, l.239-245 ; LDB 48 l.698 ; RM 48 l.315, l.345 ; ADE II 13 l.73 ; VDM 39 l.263 ;
   *  VDM 45 l.118, l.207 ; VDM 57 l.228 ; ISS 12 l.33-35 ; PDTC 27 l.303 ; DSLF 018 l.33 */
  reveler: nommerChamps(z.strictObject({
    op: z.literal('reveler'),
    quoi: enumNomme({
      personne: 'ce que cache la cible', maladies: 'ses maladies', objetsMagiques: 'ses objets magiques', parole: 'ce que dit la cible', presences: 'les êtres alentour', objet: 'l’objet visé', objets: 'les objets alentour', lieux: 'les lieux alentour', passages: 'les portes dissimulées alentour',
      indice: 'un indice inconnu', direction: 'une direction', mort: 'une mort', meteo: 'le temps à venir', tempetes: 'les tempêtes alentour',
    }),
    champs: listeSansCle(z.array(champsRevelesSchema).min(1)).optional(),
    a: enumNomme({ cible: 'la cible', groupe: 'tout le groupe' }).optional(),
    vers: enumNomme({ nord: 'le Nord', cible: 'la cible', objetPerdu: 'un objet perdu ou volé' }).optional(),
    objet: z.string().min(1).optional(),
    connu: z.string().min(1).optional(),
    cibleObjet: cibleObjetSchema.optional(),
    nature: natureDesLieuxSchema.optional(),
    parmi: z.lazy(() => conditionSchema).optional(),
    enVue: z.literal(true).optional(),
    radiusM: formulaSchema.optional(),
    count: formulaSchema.optional(),
    parDR: formuleParDRSchema.optional(),
    sensMagique: z.literal(true).optional(),
    ventsDeMagie: refs('domain', { min: 1 }).optional(),
    durationRounds: CHAMPS_D_ECHEANCE.durationRounds,
  }).superRefine((o, ctx) => {
    type Quoi = typeof o.quoi;
    const exige = (champ: Exclude<keyof typeof o, 'op' | 'quoi'>, requis: readonly Quoi[], admis: readonly Quoi[] = []): void => {
      if (o[champ] !== undefined ? ![...requis, ...admis].includes(o.quoi) : requis.includes(o.quoi)) ctx.addIssue({ code: 'custom', path: [champ], message: `reveler : \`${champ}\` va avec ${[...requis, ...admis].map((q) => `\`${q}\``).join(', ')}, et rien d’autre.` });
    };
    exige('champs', ['personne', 'mort'], ['presences', 'objet']);
    exige('a', [], ['personne']);
    exige('connu', [], ['parole']);
    exige('sensMagique', [], ['personne']);
    exige('ventsDeMagie', [], ['personne']);
    exige('vers', ['direction']);
    exige('objet', [], ['objet', 'direction', 'objets']);
    exige('cibleObjet', ['objets']);
    exige('nature', ['lieux']);
    exige('radiusM', ['lieux', 'passages'], ['presences', 'objets', 'mort']);
    exige('parmi', [], ['presences']);
    exige('enVue', [], ['presences']);
    exige('count', ['meteo'], ['indice', 'mort', 'personne', 'objet']);
    exige('durationRounds', [], ['objets']);
    if (o.parDR && o.radiusM === undefined && o.count === undefined) ctx.addIssue({ code: 'custom', path: ['parDR'], message: 'reveler : `parDR` accroît `radiusM` ou `count` : écrire l’un ou l’autre.' });
    const sujet = o.quoi === 'mort' || o.quoi === 'objet' ? o.quoi : undefined;
    if (o.champs?.some((c) => SUJET_DU_CHAMP[c] !== sujet)) ctx.addIssue({ code: 'custom', path: ['champs'], message: 'reveler : la cause, la date et l’espèce se disent d’une `mort`, le danger et la fabrication d’un `objet`, les autres champs d’une `personne`.' });
    if ((o.vers === 'objetPerdu') !== (o.quoi === 'direction' && o.objet !== undefined)) ctx.addIssue({ code: 'custom', path: ['objet'], message: 'reveler : la direction d’un `objetPerdu` nomme l’`objet`, et aucune autre.' });
    if (o.quoi === 'personne' && o.count !== undefined && !o.champs?.includes('traits')) ctx.addIssue({ code: 'custom', path: ['count'], message: 'reveler : le `nombre` dit d’une `personne` compte ses `traits`.' });
    if (o.quoi === 'objet' && o.count !== undefined && !o.champs) ctx.addIssue({ code: 'custom', path: ['count'], message: 'reveler : le `nombre` dit d’un `objet` compte ce que ses `champs` en disent.' });
    if (o.quoi === 'mort' && o.count !== undefined && o.radiusM === undefined) ctx.addIssue({ code: 'custom', path: ['count'], message: 'reveler : les mois d’une `mort` bornent celles d’un rayon : écrire `radiusM`.' });
  }), {
    op: { label: "opération" }, quoi: { label: "révèle" }, champs: { label: "ce qui s’en dit" }, a: { label: "dit à", hint: "Vide : au lanceur" }, vers: { label: "vers" },
    objet: { label: "objet désigné", hint: "Vide : celui que vise le sort, ou tous les objets cherchés", texte: { regime: "technique" } }, connu: { label: "personne connue désignée", hint: "Vide : la cible", texte: { regime: "technique" } }, cibleObjet: { label: "objets cherchés" }, nature: { label: "nature des lieux" },
    parmi: { label: "seulement si", hint: "Jugée sur chaque être du rayon" }, enVue: { label: "seulement en vue du groupe" },
    parDR: { label: "par DR", hint: "Accroît le rayon, à défaut le nombre ; d’une mort, les mois" },
    sensMagique: { label: "par les sens magiques", hint: "Rien ne se dit d’un être qui leur semble ordinaire" }, ventsDeMagie: { label: "ces Vents seulement", texte: { regime: "technique" } },
    radiusM: { label: "rayon en mètres", hint: "Êtres et objets, absent : celui de la Zone d’Effet du sort", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    count: { label: "nombre", hint: "Indices, absent : un seul ; Traits ou dangers, absent : tous ; aucun à zéro ; jours de temps à venir ; mois où sont tombés les morts", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    durationRounds: META_D_ECHEANCE.durationRounds,
  }),
  /** Le parent visé consent à l'union : au second consentement du même lancer, le couple conçoit un enfant s'il le peut
   *  (`noyau/enfants.ts`). LDB 43 l.50 ; CRB 067 l.258 */
  concevoir: nommerChamps(z.strictObject({ op: z.literal('concevoir') }), { op: { label: "opération" } }),
  /** L'état posé au lieu de la compagnie de la cible (`EtatDeJeu.etatsPosesDesLieux`), que lisent les récoltes, l'eau et la table des auberges (`noyau/etatsPosesDesLieux.ts`),
   *  jusqu'à la fin de la `n`-ième saison qui suit celle du jour, ou `n` jours ou années plus loin. RM 48 l.67 ; LDB 48 l.708 ; LDB 49 l.20 ; CRB 072 l.91 ; ADE3 64 l.21 */
  poserLEtatDuLieu: nommerChamps(z.strictObject({
    op: z.literal('poserLEtatDuLieu'), etatDuLieu: etatPoseAuLieuSchema,
    duration: nommerChamps(z.strictObject({ n: formulaSchema, unite: enumNomme({ jours: 'jours', saisons: 'saisons', annees: 'années' }) }), { n: { label: "nombre", hint: "En saisons, 0 : jusqu’à la fin de la saison en cours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, unite: { label: "unité" } }),
  }), { op: { label: "opération" }, etatDuLieu: { label: "état" }, duration: { label: "durée" } }),
  /** L'objet en jeu (`OpsCtx.objet`), à défaut un objet que choisit le héros visé à l'intermède (`choixDUnObjet`,
   *  `noyau/opsDIntermede.ts`) : endommagé ou détruit, il est remis en état ; sinon il gagne `quality`, ou l'Indice
   *  qu'elle nomme. LSS 41 l.113 ; VDM 33 l.256 ; ISS 09 l.47 */
  reparerUnObjet: nommerChamps(z.strictObject({ op: z.literal('reparerUnObjet'), quality: qualityRefSchema.optional() }), { op: { label: "opération" }, quality: { label: "qualité gagnée par un objet intact" } }),
  /** Une somme selon l'Échelon du héros (`parEchelon`, une somme par Échelon nommé), remise sur-le-champ ou, à
   *  `aLaCloture`, au début de la prochaine aventure (après Money to Burn). CRB 047 l.13, l.33 */
  argentParEchelon: nommerChamps(z.strictObject({
    op: z.literal('argentParEchelon'),
    parEchelon: z.array(nommerChamps(z.strictObject({ echelon: echelonDeStatutSchema, montant: moneyPartialSchema }), { echelon: { label: "Échelon" }, montant: { label: "somme" } })).min(1)
      .refine((xs) => new Set(xs.map((x) => x.echelon)).size === xs.length, { message: 'argentParEchelon : un Échelon nommé deux fois.' }),
    aLaCloture: z.literal(true).optional(),
  }), { op: { label: "opération" }, parEchelon: { label: "somme par Échelon" }, aLaCloture: { label: "remise au début de la prochaine aventure" } }),
  /** CRB 046 l.53, l.65 */
  coutDActivite: nommerChamps(z.strictObject({ op: z.literal('coutDActivite'), activites: refs('activity', { min: 1 }), delta: z.number().int(), groupe: z.literal(true).optional() }), { op: { label: "opération" }, activites: { label: "Activités visées", texte: { regime: "technique" } }, delta: { label: "variation du coût en Activités" }, groupe: { label: "tout le groupe" } }),
  /** `parLEntreprise` : l'offre ne se prend que par une Source de l'Entreprise du héros ; `malgreLaDette` : le
   *  développement qu'elle offre ne se refuse pas sous la dette (`refusDeDevelopperLEntreprise`). CRB 047 l.45, l.49, l.57 ;
   *  ADE3 09 l.71, l.103, l.119. `auFamilier` : l'offre va au familier que vise la composition du héros, et ses Activités
   *  se lisent à l'espèce de celui-ci (`activitesDuFamilier`). VDM 13 l.19-26. `parTalent` : l'offre ne vaut que pour l'ouvrage qu'un Talent mène sans
   *  atelier (`OuvrageEnCours.objet.concoction`). CRB 021 l.149 */
  activiteOfferte: nommerChamps(z.strictObject({ op: z.literal('activiteOfferte'), activites: refs('activity', { min: 1 }).optional(), auFamilier: z.literal(true).optional(), parLEntreprise: z.literal(true).optional(), malgreLaDette: z.literal(true).optional(), parTalent: z.literal(true).optional() })
    .refine((o) => (o.activites === undefined) === (o.auFamilier === true), { message: 'activiteOfferte : `activites` au héros, ou `auFamilier`, dont l’espèce dit les Activités.' })
    .refine((o) => !o.auFamilier || !(o.parLEntreprise || o.malgreLaDette || o.parTalent), { message: 'activiteOfferte : un familier n’a ni Entreprise ni ouvrage.' }), { op: { label: "opération" }, activites: { label: "Activités au choix", texte: { regime: "technique" } }, auFamilier: { label: "au familier visé" }, parLEntreprise: { label: "par une Source de son Entreprise" }, malgreLaDette: { label: "malgré la dette" }, parTalent: { label: "pour l’ouvrage qu’un Talent mène sans atelier" } }),
  /** Sans `activites`, toute Activité ; `pctDuTuteur` sans `skills` ni `talents`, tout tuteur ; `pctDuCout`, la
   *  dépense de la Réputation (`coutDeReputation`). CRB 046 l.13, l.29 ; LDB 22 l.16, l.99, l.111, l.135 ; DSLF 060 l.35-39 ;
   *  MyEdO/game#7489 */
  modificateurDActivite: nommerChamps(z.strictObject({
    op: z.literal('modificateurDActivite'),
    activites: refs('activity', { min: 1 }).optional(),
    mod: z.number().int().optional(),
    dr: z.number().int().optional(),
    pctDuTuteur: z.number().int().optional(),
    pctDuCout: z.number().int().optional(),
    skills: refs('skill', { min: 1 }).optional(),
    talents: refs('talent', { min: 1 }).optional(),
    classes: refs('classe', { min: 1 }).optional(),
    /** CRB 046 l.21 : l'Activité ne demande pas l'expert qu'elle exige (`ActivityDef.expert`). */
    sansExpert: z.literal(true).optional(),
    /** L'Activité se prend sans sa Classe : ni refus (`classGate`), ni Difficulté qu'elle durcit. DSLF 060 l.37 */
    sansMalusDeClasse: z.literal(true).optional(),
    /** Un maître accueille l'artisan à son atelier (`atelierAccessible`). DPG 33 l.7 */
    atelierOffert: z.literal(true).optional(),
    /** Consommé par la première Activité prise qu'il touche. DSLF 060 l.37, l.39 */
    once: z.literal(true).optional(),
    groupe: z.literal(true).optional(),
  }).refine((v) => v.mod !== undefined || v.dr !== undefined || v.pctDuTuteur !== undefined || v.pctDuCout !== undefined || v.sansExpert !== undefined || v.sansMalusDeClasse !== undefined || v.atelierOffert !== undefined, { message: 'modificateurDActivite VIDE : nommer « mod » (au Test), « dr » (DR du Test), « pctDuTuteur » (prix du tuteur), « pctDuCout » (dépense de la Réputation), « sansExpert » (expert non exigé), « sansMalusDeClasse » (Classe non exigée) ou « atelierOffert » (atelier d’un maître).' }),
  { op: { label: "opération" }, activites: { label: "Activités visées", hint: "Absentes : toute Activité", texte: { regime: "technique" } }, mod: { label: "modificateur des Tests" }, dr: { label: "DR ajoutés aux Tests" }, pctDuTuteur: { label: "variation du prix du tuteur (%)" }, pctDuCout: { label: "variation de la dépense de Réputation (%)" }, sansExpert: { label: "sans l’expert exigé" }, sansMalusDeClasse: { label: "sans la Classe exigée" }, atelierOffert: { label: "à l’atelier d’un maître" }, once: { label: "une seule fois" }, skills: { label: "Compétences du tuteur", texte: { regime: "technique" } }, talents: { label: "Talents du tuteur", texte: { regime: "technique" } }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" } }),
  /** CRB 046 l.81 ; LDB 22 l.32 */
  depotsRestreints: nommerChamps(z.strictObject({ op: z.literal('depotsRestreints'), genres: z.array(enumNomme({ investir: 'investissement', planque: 'planque', mecenat: 'mécénat' })).min(1), classes: refs('classe', { min: 1 }).optional(), groupe: z.literal(true).optional() }), { op: { label: "opération" }, genres: { label: "seuls dépôts permis" }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" } }),
  /** CRB 047 l.85 */
  activitesDuGroupe: nommerChamps(z.strictObject({ op: z.literal('activitesDuGroupe'), n: z.number().int().min(1) }), { op: { label: "opération" }, n: { label: "Activités dépensées par le groupe" } }),
  /** Le modificateur du prochain jet de Météo d'Étape du trajet terrestre (`TravelPlan.prochaineMeteo`). EDOC 054 l.51 */
  meteoDuProchainJet: nommerChamps(z.strictObject({ op: z.literal('meteoDuProchainJet'), mod: z.number().int() }), { op: { label: "opération" }, mod: { label: "modificateur du prochain jet de Météo" } }),
  /** Le nombre d'Étapes du trajet en cours des voyageurs du porteur (`EtatDEtape.etapes`) change de `n`, au minimum 1, une
   *  baisse sur les seules Étapes qui restent à ouvrir. EDOC 050 l.9 ; Lustria 83 l.17, l.122, l.127 ; LSS 34 l.9 ; LSS 37 l.22 */
  etapes: nommerChamps(z.strictObject({ op: z.literal('etapes'), n: z.number().int().refine((n) => n !== 0, 'un changement de zéro Étape ne change rien.') }), { op: { label: "opération" }, n: { label: "Étapes ajoutées (négatif : retirées)" } }),
  /** Les rations des voyageurs du porteur se perdent, hors celles que le fourrage leur donne à l'Étape en cours, et leur
   *  Faim se teste à la fin de chaque Étape du trajet (`EtatDEtape.vivresGates`). Lustria 83 l.119 */
  vivresGates: nommerChamps(z.strictObject({ op: z.literal('vivresGates') }), { op: { label: "opération" } }),
  /** Chaque héros choisit une Activité de voyage supplémentaire à l'Étape terrestre en cours (`TravelPlan.stage`). EDOC 054 l.16 */
  activiteDeVoyageSupplementaire: nommerChamps(z.strictObject({ op: z.literal('activiteDeVoyageSupplementaire') }), { op: { label: "opération" } }),
  /** Le groupe tombe dans l'embuscade de la route du trajet en cours (`MapRouteTrace.ambush`), que tend la `bande`
   *  nommée, ses hommes sous leurs gabarits ; hors d'un trajet, la `bande` survient dans la scène du groupe
   *  (`noyau/bandeEnScene.ts`). EDOC 054 l.48 ; DSLF 113 l.27, l.36-37 ; LRC 093 l.55 */
  embuscadeDeRoute: nommerChamps(z.strictObject({
    op: z.literal('embuscadeDeRoute'), surpris: z.boolean(),
    bande: listeSansCle(z.array(ref('creature', { count: nommerNoeud(z.lazy(() => formulaSchema), { nom: 'effectif' }), gabarits: nommerNoeud(listeSansCle(z.array(ref('gabaritDeCreature')).min(1)).optional(), { nom: 'gabarits' }) })).min(1)).optional(),
  }), { op: { label: "opération" }, surpris: { label: "groupe surpris" }, bande: { label: "bande", hint: "Vide : ceux que tirent les dangers de la route ; exigée dans une scène" } }),
  /** Le lieu fragile où se tient le héros visé est mis en jeu par `acte` (`risquerLeLieu`), son score d'abord relevé de `plus`.
   *  LSS 35 l.65 ; LSS 38 l.98-118 */
  perilDuLieu: nommerChamps(z.strictObject({ op: z.literal('perilDuLieu'), acte: acteDeRisqueSchema, plus: z.number().int().min(1).optional() }),
    { op: { label: "opération" }, acte: { label: "acte" }, plus: { label: "score ajouté" } }),
  /** Le bateau de la descente en cours subit ce péril, survenu. SYL 09 l.137-139 */
  perilDuBateau: nommerChamps(z.strictObject({ op: z.literal('perilDuBateau'), peril: ref('riverPeril') }), { op: { label: "opération" }, peril: { label: "péril", texte: { regime: "technique" } } }),
  /** Le trajet en cours prend un jour de retard, ou `heures` : sur terre, l'horloge, l'Exposition et la contagion de ce temps
   *  de route ; sur le fleuve, des heures de la journée. LDB 51 l.215 ; MSRC 25 l.39 */
  jourDeRetard: nommerChamps(z.strictObject({ op: z.literal('jourDeRetard'), heures: z.number().int().min(1).optional() }), { op: { label: "opération" }, heures: { label: "heures perdues", hint: "Absentes : un jour entier" } }),
  /** Une bête en selle d'un héros vivant, tirée au dé du monde, s'enfuit (`EtatDEtape.montureEnFuite`), ou une bête au Trait
   *  `auTrait` qui suit le héros porteur du Flow, sous le temps de l'Étape. EDOC 054 l.54 ; Lustria 83 l.56 */
  montureEnFuite: nommerChamps(z.strictObject({ op: z.literal('montureEnFuite'), auTrait: ref('trait').optional() }), { op: { label: "opération" }, auTrait: { label: "une bête à ce Trait du héros qui a fait le Test" } }),
  /** Une bête qui accompagne les voyageurs du porteur, tirée au dé du monde, contracte la maladie `disease` ; celle qui l'a déjà
   *  en meurt. DSLF 113 l.22 */
  maladieDeBete: nommerChamps(z.strictObject({ op: z.literal('maladieDeBete'), disease: ref('maladie') }), { op: { label: "opération" }, disease: { label: "maladie", texte: { regime: "technique" } } }),
  /** La bête en fuite est retrouvée. EDOC 054 l.54 */
  montureRetrouvee: nommerChamps(z.strictObject({ op: z.literal('montureRetrouvee') }), { op: { label: "opération" } }),
  /** La bête en fuite est perdue. EDOC 054 l.54 */
  monturePerdue: nommerChamps(z.strictObject({ op: z.literal('monturePerdue') }), { op: { label: "opération" } }),
  /** Le héros visé fait un Test d'Exposition sous la Météo de l'Étape terrestre en cours. EDOC 052 l.43, EDOC 054 l.54 ; LDB 18 l.324-332 */
  testDExposition: nommerChamps(z.strictObject({ op: z.literal('testDExposition') }), { op: { label: "opération" } }),
  /** Le héros visé suffoque sous l'eau tant que l'État `etat` l'y tient, et lutte Round après Round. LDB 18 l.342-344 ; SYL 09 l.145 */
  noyade: nommerChamps(z.strictObject({ op: z.literal('noyade'), etat: refDEtatSchema }), { op: { label: "opération" }, etat: { label: "État qui retient" } }),

  failliteBancaire: nommerChamps(z.strictObject({ op: z.literal('failliteBancaire') }), { op: { label: "opération" } }),
  /** Une Faveur de niveau `niveau` que sa rangée vaut au héros visé : due AU héros, ou PAR lui (`sens: 'due'`), au lieu
   *  où se tient le groupe ; `mecene` : due par lui au mécène de ce lieu, qu'elle lui donne (`EtatDeJeu.mecenes`), sans
   *  rien poser hors d'un lieu ou au lieu qui en a déjà un ; `envers` : due par lui à un membre de cette carrière. LDB 22 l.12 ;
   *  LDB 23 l.98 ; CRB 047 l.85 ; CRB 048 l.123 ; Lustria 86 l.38 ; Lustria 87 l.31 */
  faveurAcquise: nommerChamps(z.strictObject({ op: z.literal('faveurAcquise'), niveau: favorLevelSchema, sens: z.literal('due').optional(), mecene: z.literal(true).optional(), envers: ref('career').optional() })
    .refine((o) => !o.mecene || o.sens === 'due', { message: 'faveurAcquise : la Faveur du mécène est due par le héros (`sens: due`).' })
    .refine((o) => !o.envers || (o.sens === 'due' && !o.mecene), { message: 'faveurAcquise : la Faveur envers une carrière est due par le héros (`sens: due`), jamais au mécène.' }),
  { op: { label: "opération" }, niveau: { label: "niveau de la Faveur" }, sens: { label: "due par le héros" }, mecene: { label: "au mécène du lieu" }, envers: { label: "à un membre de la carrière" } }),
  /** La Faveur due par le héros visé que son créancier rappelle, acquittée (`acquitterLaFaveur`) : la plus haute des
   *  `niveaux`, ex aequo la plus ancienne, sous `continent` contractée sur le continent du lieu (`faveursDe`) ; sans
   *  telle Faveur, rien. Lustria 87 l.83 */
  faveurAcquittee: nommerChamps(z.strictObject({ op: z.literal('faveurAcquittee'), niveaux: z.array(favorLevelSchema).min(1), continent: z.literal(true).optional() }), { op: { label: "opération" }, niveaux: { label: "niveaux" }, continent: { label: "sur le continent du lieu" } }),
  /** Le héros visé peut, une fois par interlude pour tout le groupe, inverser dizaines et unités de son jet d'intermède sur
   *  la table `table` (`inversionOfferte`). Lustria 86 l.100 */
  inversionDuJet: nommerChamps(z.strictObject({ op: z.literal('inversionDuJet'), table: ref('table', undefined, 'tiree') }), { op: { label: "opération" }, table: { label: "table", texte: { regime: "technique" } } }),
  /** Le héros visé ne subit pas les devoirs du rang cet interlude : ni la rétrogradation (LDB 23 l.33), ni le Test de
   *  gain (CRB 048 l.19) (`devisDeCloture`). Lustria 86 l.100 */
  devoirsDuPouvoirLeves: nommerChamps(z.strictObject({ op: z.literal('devoirsDuPouvoirLeves') }), { op: { label: "opération" } }),
  /** Le héros visé finance une expédition de `mise` couronnes d'or, en attente (`EtatDeJeu.pendingOrders`) jusqu'à
   *  l'ouverture de l'interlude suivant, où 1d100 + la mise se tire sur la table `table` ; `bornes` : celles de la mise que
   *  choisit la composition de l'Activité, qui la pose (`flowDeLActivite`). Lustria 88 l.76-78 */
  financerUneExpedition: nommerChamps(z.strictObject({
    op: z.literal('financerUneExpedition'),
    table: ref('table', undefined, 'tiree'),
    mise: z.number().int().min(1).optional(),
    bornes: nommerChamps(z.strictObject(plageSchema.shape).superRefine(bornesDuDomaine({ min: 1 })), { min: { label: "mise minimale (CO)", neuve: 1 }, max: { label: "mise maximale (CO)", neuve: 1 } }).optional(),
  }).refine((o) => (o.mise === undefined) !== (o.bornes === undefined), { message: 'financerUneExpedition : exactement l’une de `mise` (posée par la composition) ou `bornes` (en donnée).' }),
  { op: { label: "opération" }, table: { label: "table", texte: { regime: "technique" } }, mise: { label: "mise (CO)" }, bornes: { label: "bornes de la mise" } }),
  /** L'objet en jeu (`PorteurDuFlow.objet`) est repris au héros visé et attend (`EtatDeJeu.pendingOrders`) `pct` pour cent
   *  du temps de création de son genre (`artefacts.json`, `semaines`), en semaines entières. ADE II 21 l.111 */
  retarderLOuvrage: nommerChamps(z.strictObject({ op: z.literal('retarderLOuvrage'), pct: z.number().int().min(1) }), { op: { label: "opération" }, pct: { label: "retard (%)" } }),
  /** L'objet en jeu (`PorteurDuFlow.objet`) est perdu pour le héros visé ; sous `auxFraisDeLArtisan`, l'ouvrage qu'il a
   *  commandé (`commanderUnOuvrage`) se remet au travail : même délai, mêmes artisans. ADE II 21 l.114-115 */
  recommencerLOuvrage: nommerChamps(z.strictObject({ op: z.literal('recommencerLOuvrage'), auxFraisDeLArtisan: z.literal(true).optional() }), { op: { label: "opération" }, auxFraisDeLArtisan: { label: "l’artisan recommence une commande à ses frais" } }),
  /** L'ouvrage qui porte le Flow (`PorteurDuFlow.ouvrage`) avance de `dr` DR et naît à sa cible ; sous `defaut`, il prend un
   *  défaut, une seule fois. DPG 33 l.49 */
  avancerLOuvrage: nommerChamps(z.strictObject({ op: z.literal('avancerLOuvrage'), dr: z.number().int().min(1), defaut: z.literal(true).optional() }), { op: { label: "opération" }, dr: { label: "DR gagnés" }, defaut: { label: "contre un défaut, une seule fois par ouvrage" } }),
  /** Le héros visé commande un artefact, en attente (`EtatDeJeu.pendingOrders`) `facteurDeDelai` fois le temps de création
   *  de son genre (`artefacts.json`, `semaines`) : les `artisans` y tiennent les Tests du produit fini, chacun le `profil`
   *  du Bestiaire porté au `niveau` de sa `carriere` (`porterAuParcours`). `qualities` : celles que la commande ajoute aux
   *  capacités choisies ; `ouvrage` : la Possession, le Sort ou le Groupe choisi et toutes ses Qualités, que pose la composition de l'Activité
   *  (`flowDeLActivite`). ADE II 21 l.58, l.79, l.83 */
  commanderUnOuvrage: nommerChamps(z.strictObject({
    op: z.literal('commanderUnOuvrage'),
    facteurDeDelai: z.number().int().min(1),
    artisans: nommerChamps(z.strictObject({ savant: executantSchema, artisan: executantSchema }), { savant: { label: "qui tient le Savoir (Magie)" }, artisan: { label: "qui tient le Métier" } }),
    qualities: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
    ouvrage: refOuSpec('trapping', { qualities: nommerNoeud(listeSansCle(z.array(qualityRefSchema).min(1)), { nom: 'Qualités' }) }).optional(),
  }).refine((o) => (o.qualities === undefined) !== (o.ouvrage === undefined), { message: 'commanderUnOuvrage : exactement l’une de `qualites` (en donnée) ou `ouvrage` (posé par la composition).' }),
  { op: { label: "opération" }, facteurDeDelai: { label: "multiple du temps de création" }, artisans: { label: "artisans" }, qualities: { label: "Qualités ajoutées aux capacités" }, ouvrage: { label: "ouvrage commandé" } }),
  /** Le héros visé rembourse `montant` sous de cuivre de la dette de son Entreprise, que la composition de l'Activité pose
   *  (`flowDeLActivite`) et que sa prise a payé : la dette diminuée, effacée soldée, le remboursement investi
   *  (`entrepriseRemboursee`). ADE3 07 l.15 ; ADE3 12 l.19 */
  rembourser: nommerChamps(z.strictObject({ op: z.literal('rembourser'), montant: z.number().int().min(1).optional() }), { op: { label: "opération" }, montant: { label: "montant (sous de cuivre)" } }),
  /** Ops de l'ENTREPRISE (`OPS_DE_L_ENTREPRISE`, `engine/famillesDOps.ts`) : jouées sur l'Entreprise de chaque héros visé
   *  (`entrepriseDuHeros`). L'intérêt suivant de sa dette multiplié par `facteur` jusqu'au premier payé. ADE3 07 l.27 */
  interetMajore: nommerChamps(z.strictObject({ op: z.literal('interetMajore'), facteur: z.number().int().min(2) }), { op: { label: "opération" }, facteur: { label: "facteur" } }),
  /** L'Entreprise saisie par son créancier : son établissement retiré, sa dette éteinte avec elle. ADE3 07 l.29 */
  entrepriseSaisie: nommerChamps(z.strictObject({ op: z.literal('entrepriseSaisie') }), { op: { label: "opération" } }),
  /** Une Faveur de niveau `niveau` due au créancier de la dette de l'Entreprise (`accorderLaFaveur`). ADE3 07 l.27-29 */
  faveurAuCreancier: nommerChamps(z.strictObject({ op: z.literal('faveurAuCreancier'), niveau: favorLevelSchema }), { op: { label: "opération" }, niveau: { label: "niveau" } }),
  /** L'intérêt de sa dette multiplié par `facteur` tant qu'elle court (`DetteDEntreprise.facteur`). ADE3 09 l.23 */
  interetMultiplie: nommerChamps(z.strictObject({ op: z.literal('interetMultiplie'), facteur: z.number().int().min(2) }), { op: { label: "opération" }, facteur: { label: "facteur" } }),
  /** Le dernier niveau atteint perdu, par l'Entreprise du héros, ou par l'établissement de la sorte `sorte` qu'il tient dans la
   *  ville du groupe (`etablissementDuHeros`) ; `suspenduSousDette` : une dette courant, ses avantages seuls perdus jusqu'à ce
   *  qu'elle soit soldée (`DetteDEntreprise.niveauSuspendu`) ; `tous` : l'établissement de `sorte` perd tous ses niveaux.
   *  ADE3 09 l.11, l.79 ; DSLF 059 l.25 ; DSLF 060 l.51 */
  niveauPerdu: nommerChamps(z.strictObject({ op: z.literal('niveauPerdu'), suspenduSousDette: z.literal(true).optional(), sorte: ref('serviceDeLieu').optional(), tous: z.literal(true).optional() }).refine((o) => !o.sorte || !o.suspenduSousDette, { path: ['suspenduSousDette'], message: 'niveauPerdu : seule une Entreprise a une dette, `sorte` désigne un autre établissement.' }).refine((o) => !o.tous || o.sorte, { path: ['tous'], message: 'niveauPerdu : `tous` vise un établissement de `sorte`.' }), { op: { label: "opération" }, suspenduSousDette: { label: "suspendu tant que la dette court" }, sorte: { label: "sorte de l’établissement du héros" }, tous: { label: "tous ses niveaux" } }),
  /** Pose sur l'établissement de la sorte `sorte` que tient le héros visé (`bienDuHeros`) sa marque `marque`, sinon sur son
   *  Entreprise une recrue de son premier poste, pour la durée que
   *  la sorte lui donne ou `reste` unités de sa borne, sans abréger ce qui en reste, ou accroît son compte de `compte` (`dr` :
   *  du DR du Test dont l'op est la branche), dans la limite des places de l'établissement ; sans un tel établissement, rien.
   *  Chaque engagé d'un poste tire sa Conscience professionnelle (`tirerLesConsciences`, `noyau/personnel.ts`).
   *  DSLF 060 ; Salzenmund 65 l.72 ; ADE3 09 l.75 ; AA 74 l.186-206 */
  marquer: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('marquer'), sorte: ref('serviceDeLieu').optional(), marque: z.string().min(1).optional(),
    compte: z.union([variante('DR du Test', enumNomme({ dr: 'le DR du Test' })), nommerNoeud(formuleLieeSchema, { label: 'Quantité' })]).optional(),
    reste: formuleLieeSchema.optional(),
  }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    return (o, ctx) => {
      refuserSansSaSorte(o.sorte, o.marque, ctx, 'marque');
      if (!o.sorte || o.marque === undefined) return;
      refuserLaMarqueInconnue([o.sorte.id], o.marque, cat(), ctx, ['marque']);
      if (o.reste !== undefined && !entreeDe('lieuxServices', o.sorte.id, cat())?.marques?.find((m) => m.id === o.marque)?.duration) ctx.addIssue({ code: 'custom', path: ['reste'], message: `« ${o.marque} » n’a pas de durée à fixer.` });
    };
  }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement du héros" }, marque: { label: "marque", texte: { regime: "technique" } }, compte: { label: "ajouté à son compte" }, reste: { label: "durée posée" } }),
  /** Lève les marques `marques` du même établissement, sinon les gens de tous les postes de son Entreprise, ou `n` unités de
   *  leur compte, prises marque après marque ; `chance` : chaque unité s'en sauve à son d100 (`demarquer`,
   *  `noyau/marques.ts`) ; `auHasard` : une seule de celles qu'il porte, tirée au dé du monde ; `oisifs` : les seuls gens qui
   *  ne sont pas à l'œuvre ; `renvoi` : leur employeur les congédie (`conge`). DSLF 060 ; Salzenmund 65 l.101, l.105, l.113,
   *  l.119-123 ; ADE3 09 l.59 ; AA 74 l.198 */
  demarquer: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('demarquer'), sorte: ref('serviceDeLieu').optional(), marques: z.array(z.string().min(1)).min(1).optional(),
    n: formuleLieeOuRelueSchema.optional(), chance: z.number().int().min(1).max(99).optional(), auHasard: z.literal(true).optional(),
    oisifs: z.literal(true).optional(), renvoi: z.literal(true).optional(),
  }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    return (o, ctx) => {
      refuserSansSaSorte(o.sorte, o.marques, ctx, 'marques');
      if (o.sorte) o.marques?.forEach((marque, i) => refuserLaMarqueInconnue([o.sorte!.id], marque, cat(), ctx, ['marques', i]));
    };
  }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement du héros" }, marques: { label: "marques", texte: { regime: "technique" } }, n: { label: "unités levées" }, chance: { label: "chance de chaque unité (%)" }, auHasard: { label: "une seule, au hasard" }, oisifs: { label: "les seuls oisifs" }, renvoi: { label: "congédiés" } }),
  /** Les gens de l'établissement `etablissement` que leur Conscience professionnelle rend oisifs faute d'un ordre travaillent
   *  jusqu'à la clôture de l'interlude (`EtatDeLEtablissement.ordre`). AA 74 l.203 */
  mettreAuTravail: nommerChamps(z.strictObject({ op: z.literal('mettreAuTravail'), etablissement: refDeLieuSchema }), { op: { label: "opération" }, etablissement: { label: "établissement" } }),
  /** Un geste entre l'Entreprise du héros visé et son concurrent en ville (`rivalDe`) : il s'y installe, ou y gagne un niveau
   *  (`ouvrir`) ; un de ses gens par DR du Test passe à l'Entreprise (`debaucher`) ; chaque DR en fait fuir un dixième (`menacer`), ou
   *  un cinquième (`frapper`), et lui coûte un niveau quand il n'a personne ; un employé de l'Entreprise, tiré au dé, s'en va, chez
   *  lui s'il lui manque (`subir`).
   *  `noyau/rivaux.ts`. ADE3 09 l.31 (maison) */
  rivalite: nommerChamps(z.strictObject({ op: z.literal('rivalite'), geste: gesteDeRivaliteSchema }), { op: { label: "opération" }, geste: { label: "geste" } }),
  /** Le héros visé devient membre de l'établissement `etablissement` de la sorte `sorte`, que la composition de l'Activité
   *  pose (`flowDeLActivite`), et quitte celui dont il l'était. DSLF 061 l.11 */
  adherer: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('adherer'), sorte: ref('serviceDeLieu'), etablissement: refDeLieuSchema.optional() }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    return (o, ctx) => refuserSansQuota(o.sorte.id, cat(), ctx);
  }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement rejoint" }, etablissement: { label: "établissement" } }),
  /** Le quota que doit le héros visé à l'établissement de la sorte `sorte` dont il est membre dans la ville du groupe, tenu
   *  pour payé. MCLB 45 l.88 */
  quotaAcquitte: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('quotaAcquitte'), sorte: ref('serviceDeLieu') }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    return (o, ctx) => refuserSansQuota(o.sorte.id, cat(), ctx);
  }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement" } }),
  /** Les Ambitions en cours de la sorte `sorte` que porte le héros visé, perdues (Effet `ambitionLost`). HEPG 17 l.46 */
  abandonnerLAmbition: nommerChamps(z.strictObject({ op: z.literal('abandonnerLAmbition'), sorte: ref('sorteDAmbition') }), { op: { label: "opération" }, sorte: { label: "sorte d’Ambition" } }),
  /** La dette réduite de `pct` pour cent, soldée à zéro (`entrepriseDesendettee`). ADE3 09 l.79, l.95 */
  detteReduite: nommerChamps(z.strictObject({ op: z.literal('detteReduite'), pct: z.number().int().min(1).max(100) }), { op: { label: "opération" }, pct: { label: "part de la dette (%)" } }),
  /** L'Entreprise rachetée : retirée avec sa dette, le double de son coût de référence (`coutDeReference`) partagé
   *  entre ses investisseurs ; ou l'établissement de la sorte `sorte` que tient le héros visé (`bienDuHeros`), détruit contre
   *  le double du dernier coût payé pour lui. ADE3 09 l.139 ; DSLF 060 l.53 */
  entrepriseRachetee: nommerChamps(z.strictObject({ op: z.literal('entrepriseRachetee'), sorte: ref('serviceDeLieu').optional() }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement du héros" } }),
  /** Un bien de l'Entreprise du héros visé (`noyau/biensDEntreprise.ts`) : le plus cher, volé ; un tiré au dé parmi ses
   *  pièces et ses gens, abîmé de la première des `qualities`, ou amélioré de la première qu'il n'a pas ; ou un acquis au choix
   *  du héros. ADE3 09 l.19, l.27, l.91, l.131 */
  bienDeLEntreprise: nommerChamps(z.strictObject({
    op: z.literal('bienDeLEntreprise'),
    geste: enumNomme({ voler: 'le plus cher volé', degrader: 'un bien ou un des gens abîmé', ameliorer: 'un bien ou un des gens amélioré', acquerir: 'un bien acquis' }),
    qualities: refs('quality', { min: 1 }).optional(),
  }).refine((o) => (o.qualities !== undefined) === (o.geste === 'degrader' || o.geste === 'ameliorer'), { path: ['qualities'], message: 'bienDeLEntreprise : `qualites` se nomme pour abîmer ou améliorer, et là seulement.' }),
  { op: { label: "opération" }, geste: { label: "geste" }, qualities: { label: "Qualités", texte: { regime: "technique" } } }),
  /** La faveur du dieu du temple de l'Entreprise au héros visé, pour la prochaine aventure : la Compétence `skill` de Base et le
   *  Talent `talent` de ce dieu à qui ne l'a d'aucun ; un Miracle du dieu, au choix, à qui l'a de lui ; rien à qui l'a d'un
   *  autre. ADE3 13 l.31 */
  graceDuCulte: nommerChamps(z.strictObject({ op: z.literal('graceDuCulte'), skill: ref('skill'), talent: ref('talent') }), { op: { label: "opération" }, skill: { label: "Compétence" }, talent: { label: "Talent" } }),
  /** Une Spécialisation, au choix du héros visé, de l'une des Compétences `skills`, ajoutée à celles de sa Carrière par l'effet
   *  durable `effet`. ADE3 18 l.19 */
  competenceAuChoix: nommerChamps(z.strictObject({ op: z.literal('competenceAuChoix'), skills: refs('skill', { min: 1 }), effet: effetDurableSchema }), { op: { label: "opération" }, skills: { label: "Compétences", texte: { regime: "technique" } }, effet: { label: "effet durable" } }),
  /** La dette vendue à un autre créancier de la sorte, tiré au dé du monde. ADE3 09 l.63 */
  creancierChange: nommerChamps(z.strictObject({ op: z.literal('creancierChange') }), { op: { label: "opération" } }),
  /** L'Événement `rang` de la sorte de l'Entreprise (`evenements`), joué comme une rangée de table. ADE3 06 l.48 ;
   *  ADE3 09 l.83, l.87 */
  evenementDeLaSorte: nommerChamps(z.strictObject({ op: z.literal('evenementDeLaSorte'), rang: z.union([z.literal(1), z.literal(2)]) }), { op: { label: "opération" }, rang: { label: "rang" } }),
  /** Le Statut des Sources de l'Entreprise, ou de celle au choix du héros visé (`sourceVisee`), changé de `standing`
   *  jusqu'à `jusqua` (`Entreprise.relevesDeStatut`). ADE3 09 l.43, l.107, l.127 */
  statutDeSource: nommerChamps(z.strictObject({
    op: z.literal('statutDeSource'), standing: z.number().int().refine((n) => n !== 0, { message: 'statutDeSource : un `standing` nul ne change rien.' }),
    sourceVisee: z.union([variante('Source au choix', enumNomme({ auChoix: 'la Source au choix du héros' })), sourceNommeeSchema]).optional(),
    jusqua: enumNomme({ cloture: 'jusqu’à la clôture de l’interlude', aventure: 'jusqu’à la fin de la prochaine aventure', durable: 'durablement' }),
  }), { op: { label: "opération" }, standing: { label: "Standing" }, sourceVisee: { label: "Source visée" }, jusqua: { label: "jusqu’à" } }),
  /** Une Source neuve (`Entreprise.sourcesInventees`) : sur une Compétence de gain au choix du héros visé qu'aucune Source
   *  n'emploie, durable ; la Source `source`, pour tous les investisseurs ; ou, à `deNiveauSuivant`, une Source au choix
   *  du héros visé parmi celles du niveau suivant qui diffèrent des siennes, pour lui seul. Les deux dernières meurent à
   *  `jusqua`. ADE3 09 l.123 ; ADE3 14 l.37 ; ADE3 17 l.37 */
  sourceInventee: nommerChamps(z.strictObject({
    op: z.literal('sourceInventee'),
    source: sourceNeuveSchema.optional(),
    deNiveauSuivant: z.literal(true).optional(),
    jusqua: enumNomme({ cloture: 'jusqu’à la clôture de l’interlude', aventure: 'jusqu’à la fin de la prochaine aventure' }).optional(),
  }).refine((o) => !(o.source && o.deNiveauSuivant), { message: 'sourceInventee : `source` ou `deNiveauSuivant`, pas les deux.' })
    .refine((o) => (o.jusqua !== undefined) === (o.source !== undefined || o.deNiveauSuivant !== undefined), { path: ['jusqua'], message: 'sourceInventee : une Source fixe ou du niveau suivant porte sa borne `jusqua` ; l’Innovation est durable.' }),
  { op: { label: "opération" }, source: { label: "Source" }, deNiveauSuivant: { label: "du niveau suivant, pour le héros visé" }, jusqua: { label: "jusqu’à" } }),
  /** Une suite de l'Événement sur l'Entreprise du héros visé (`Entreprise.suites`) : la rangée `rangee` jouée à
   *  l'ouverture de l'interlude suivant ou de chacun jusqu'à sa levée (`quand`), pour lui ou, sauf `duTireur`, pour un autre
   *  investisseur qui y prend part ; ou après chaque tirage futur de la table `apres` par un de ses investisseurs. ADE3 11 l.27 ; ADE3 12 l.39 ;
   *  ADE3 15 l.27 ; ADE3 16 l.29 ; ADE3 18 l.31 ; ADE3 19 l.33 */
  suiteDEvenement: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('suiteDEvenement'),
    rangee: z.string().min(1),
    moment: enumNomme({ interludeSuivant: 'à l’ouverture de l’interlude suivant', chaqueInterlude: 'à l’ouverture de chaque interlude' }).optional(),
    apres: ref('table', undefined, 'tiree').optional(),
    duTireur: z.literal(true).optional(),
  }).refine((o) => (o.moment === undefined) !== (o.apres === undefined), { message: 'suiteDEvenement : exactement l’un de `quand` et `apres`.' })
    .refine((o) => !o.duTireur || o.moment === 'interludeSuivant', { path: ['duTireur'], message: 'suiteDEvenement : `duTireur` vaut pour une suite de l’interlude suivant.' }), (lire) => {
    const catalogue = lire.catalogueLu('table');
    return (o, ctx) => refuserLaRangeeInconnue(o.rangee, catalogue(), ctx);
  }), { op: { label: "opération" }, rangee: { label: "rangée", texte: { regime: "technique" } }, moment: { label: "quand" }, apres: { label: "après chaque tirage de la table", texte: { regime: "technique" } }, duTireur: { label: "pour le seul tireur" } }),
  /** Lève la suite de l'Entreprise du héros visé dont la rangée est `rangee` (`suiteDEvenement`). ADE3 09 l.31 ; ADE3 18 l.31 */
  suiteLevee: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('suiteLevee'), rangee: z.string().min(1) }), (lire) => {
    const catalogue = lire.catalogueLu('table');
    return (o, ctx) => refuserLaRangeeInconnue(o.rangee, catalogue(), ctx);
  }), { op: { label: "opération" }, rangee: { label: "rangée", texte: { regime: "technique" } } }),
  /** Une Faveur due par le héros visé, ou au créancier de la dette de son Entreprise par l'un de ses investisseurs, au
   *  choix du héros, descend d'un niveau ; une Faveur Mineure est acquittée (`rabaisserLaFaveur`). ADE3 16 l.31 */
  faveurRabaissee: nommerChamps(z.strictObject({ op: z.literal('faveurRabaissee') }), { op: { label: "opération" } }),
  /** Le modificateur `mod` posé aux Tests de gain par les Sources de l'Entreprise (`Entreprise.modDeGain`). ADE3 09 l.67 */
  modDeGain: nommerChamps(z.strictObject({ op: z.literal('modDeGain'), mod: z.number().int() }), { op: { label: "opération" }, mod: { label: "modificateur" } }),
  /** `jauge` : celle d'un personnage ; une famille au régime `opsDuNavire` admet aussi celle d'un navire (`OPS_AU_REGIME_DU_NAVIRE`), une au régime `quantites` celle d'un véhicule (`JAUGE_DE_L_EFFET`). */
  jauge: opJaugeDe('personnage'),
  // Ops de NAVIRE (`OPS_DU_NAVIRE`, `engine/famillesDOps.ts`) : résolues sur la cible `navire` d'un EffectOp.
  /** `shipCritical` — MDG 79 l.63 ; `equipageEpargne` : MDG 78 l.48-50 */
  shipCritical: nommerChamps(z.strictObject({ op: z.literal('shipCritical'), localisation: z.union([variante('Localisation nommée', ref('localisationDeCoque')), variante('Tirée au hasard', z.literal('aleatoire'))]), rangee: nommerChamps(z.strictObject({ par: z.string(), remplace: z.string().optional() }), { par: { label: 'rangée qui joue', texte: { regime: 'technique' } }, remplace: { label: 'rangée qu’elle remplace', texte: { regime: 'technique' } } }).optional(), count: formulaSchema, equipageEpargne: z.literal(true).optional() }).refine((v) => !v.rangee || v.localisation !== 'aleatoire', { message: 'une rangée désignée se lit à une localisation nommée.' }), { op: { label: "opération"  }, localisation: { label: "localisation" }, rangee: { label: 'rangée' }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, equipageEpargne: { label: "équipage épargné" } }),
  /** `navireMod` — MDG 79 l.72, l.74, l.91, l.92 */
  navireMod: nommerChamps(z.strictObject({
    op: z.literal('navireMod'),
    m: z.number().int().optional(),
    manDR: z.number().int().optional(),
    evite: refs('seaHazard', { min: 1 }).optional(),
    intact: z.literal(true).optional(),
    jusqua: z.union([variante('Échéance de bord', enumNomme({ carenage: 'jusqu’au carénage', evenementDeBord: 'jusqu’au prochain événement de bord', duree: 'pendant la durée du Sort' })), nommerChamps(z.strictObject({ jours: formulaSchema }), { jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } })]),
  }).refine((v) => v.m !== undefined || v.manDR !== undefined || v.evite !== undefined || v.intact, { message: 'navireMod VIDE : nommer « m » (Mouvement), « manDR » (DR de Manœuvre), « evite » (périls évités) ou « intact » (rien n’y casse en route).' }).refine((v) => !(v.evite && v.jusqua === 'evenementDeBord'), { message: 'navireMod : « evite » jusqu’au prochain événement de bord ne voit aucun péril, levé avant la conséquence qui le heurte ; borner en « jours » ou au « carenage ».' }), { op: { label: "opération"  }, m: { label: "Mouvement" }, manDR: { label: "DR de Manœuvre" }, evite: { label: "périls évités" , texte: { regime: "technique"} }, intact: { label: 'rien n’y casse en route', hint: 'Ni la coque aux périls du voyage, ni les voiles au vent' }, jusqua: { label: "jusqu’à" } }),
  /** `meteoImposee` — au navire (`on: 'navire'`), ou au ciel du lieu ; `auChoix` : les axes que
   *  compose l'auteur, l'un après l'autre. MDG 79 l.73, l.76, l.78, l.86, l.90, l.167, l.175 ; TOS 28 l.164 ; HEPG 46 l.121 */
  meteoImposee: nommerChamps(z.strictObject({
    op: z.literal('meteoImposee'),
    jours: formulaSchema.optional(),
    heures: formulaSchema.optional(),
    minutes: formulaSchema.optional(),
    meteo: cielEcritSchema.optional(),
    auChoix: listeSansCle(z.array(axeDuCielSchema).min(1)).optional(),
    ventInverse: z.literal(true).optional(),
    aggravation: nommerChamps(z.strictObject({ de: tirageSchema, seuil: z.number().int(), meteo: cielEcritSchema }), { de: { label: "dé de chaque matin" }, seuil: { label: "seuil" }, meteo: { label: "météo aggravée" } }).optional(),
  }).refine((v) => v.meteo !== undefined || v.ventInverse !== undefined || v.auChoix !== undefined, { message: 'meteoImposee VIDE : nommer « meteo » (axes imposés), « auChoix » ou « ventInverse ».' }).refine((v) => [v.jours, v.heures, v.minutes].filter((n) => n !== undefined).length === 1, { path: ['heures'], message: 'meteoImposee : exactement l’une de « jours », « heures » ou « minutes ».' }), { op: { label: "opération"  }, minutes: { label: "minutes", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, heures: { label: "heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, auChoix: { label: "au choix de l’auteur" }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, meteo: { label: "météo imposée" }, ventInverse: { label: "vent inversé" }, aggravation: { label: "aggravation" } }),
  /** `cargaison` — MDG 68 l.28 ; MDG 79 l.83, l.89, l.169, MDG 78 l.33-36, MDG 79 l.65, l.69 */
  cargaison: z.union([
    nommerChamps(z.strictObject({ ...nomDOpCargaison, enc: formulaSchema }), { op: { label: "opération"  }, enc: { label: "Encombrement" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perteAuDechargement: formulaSchema }), { op: { label: "opération"  }, perteAuDechargement: { label: "perte au déchargement" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perduePct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, perduePct: { label: "part perdue (%)" } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perdueEnc: formulaSchema, auFeu: z.literal(true).optional() }), { auFeu: { label: "par le feu", hint: "Épargne les marchandises qui résistent au feu" }, op: { label: "opération"  }, perdueEnc: { label: "Encombrement perdu" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { enc?: unknown; perteAuDechargement?: unknown; perduePct?: unknown; perdueEnc?: unknown };
      return [v.enc, v.perteAuDechargement, v.perduePct, v.perdueEnc].filter((x) => x !== undefined).length !== 1
        ? 'Cargaison EXCLUSIVE : « enc » (cargaison trouvée), « perteAuDechargement » (Enc perdus au prochain déchargement), « perduePct » (part de la cale perdue) OU « perdueEnc » (Enc de la cale perdus) — exactement un des quatre.'
        : undefined;
    },
  }),
  /** `equipage` : variation de l'effectif (`delta`) OU part des PNJ perdus (`perdusPct`), exclusifs.
   *  MDG 79 l.81, l.85, l.176, MDG 78 l.33-35 */
  equipage: z.union([
    nommerChamps(z.strictObject({
      ...nomDOpEquipage,
      delta: formulaSchema,
      role: ref('crewRole').optional(),
      sansSolde: z.union([variante('Jusqu’au prochain port', z.literal('jusquAuPort')), ...dureeEnJoursSchema.options]).optional(),
    }), { op: { label: "opération"  }, delta: { label: "variation" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, role: { label: "rôle" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, sansSolde: { label: "sans solde" } }),
    nommerChamps(z.strictObject({ ...nomDOpEquipage, perdusPct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, perdusPct: { label: "part perdue (%)" } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { delta?: unknown; perdusPct?: unknown };
      return (v.delta === undefined) === (v.perdusPct === undefined)
        ? 'Équipage EXCLUSIF : « delta » (variation de l’effectif) OU « perdusPct » (part des PNJ perdus) — exactement un des deux.'
        : undefined;
    },
  }),
  /** `perilDeMer` : le navire heurte un péril (`collision`), entre dans un tourbillon (`tourbillon`), ou le M du Détroit ou du
   *  Tourbillon à portée tombe à 0 (`apaise`), exclusifs. MDG 79 l.57, l.60, l.71 ; MDG 50 l.9-13 */
  perilDeMer: z.union([
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, collision: ref('seaHazard') }), { op: { label: "opération"  }, collision: { label: "péril heurté" , texte: { regime: "technique"} } }),
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, tourbillon: ref('tourbillon') }), { op: { label: "opération"  }, tourbillon: { label: "tourbillon" , texte: { regime: "technique"} } }),
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, apaise: z.literal(true) }), { op: { label: "opération"  }, apaise: { label: "apaise le courant" } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { collision?: unknown; tourbillon?: unknown; apaise?: unknown };
      return [v.collision, v.tourbillon, v.apaise].filter((x) => x !== undefined).length !== 1
        ? 'Péril EXCLUSIF : « collision » (péril heurté), « tourbillon » OU « apaise » — exactement un des trois.'
        : undefined;
    },
  }),
  /** `attaquesSubies` — MDG 79 l.65, l.69 */
  attaquesSubies: nommerChamps(z.strictObject({
    op: z.literal('attaquesSubies'),
    assaillant: nommerChamps(z.strictObject({ statblock: customStatblockSchema }), { statblock: { label: "profil personnalisé" } }),
    count: tirageSchema,
  }), { op: { label: "opération"  }, assaillant: { label: "assaillant" }, count: { label: "nombre d’attaques" , texte: { regime: "technique"} } }),
  /** `commission` — MDG 79 l.179 */
  commission: nommerChamps(z.strictObject({
    op: z.literal('commission'),
    montant: montantSchema,
  }), { op: { label: "opération"  }, montant: { label: "montant à la livraison" } }),
  /** `constructeurDEscale` — MDG 79 l.173 */
  constructeurDEscale: nommerChamps(z.strictObject({
    op: z.literal('constructeurDEscale'),
    value: z.number().int().min(1),
    duration: formulaSchema,
  }), { op: { label: "opération"  }, value: { label: "Métier (Constructeur de navires)" }, duration: { label: "durée de chaque réparation ou Amélioration (jours)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  /** `rationsDEscale` — MDG 79 l.180 */
  rationsDEscale: nommerChamps(z.strictObject({
    op: z.literal('rationsDEscale'),
    montant: montantSchema,
  }), { op: { label: "opération"  }, montant: { label: "prix d’une ration-jour de vivres frais" } }),
  /** `marcheDuPort` : bascule des colonnes (`colonnes`), lot offert (`offre`) OU Demande accrue ailleurs (`demande`,
   *  `jours`), exclusifs. MDG 79 l.171, l.174, l.177, l.181 */
  marcheDuPort: z.union([
    nommerChamps(z.strictObject({ ...nomDOpMarcheDuPort, colonnes: enumNomme({ penurie: 'Pénurie', saturation: 'Saturation de produits' }) }), { op: { label: "opération"  }, colonnes: { label: "colonnes de l’Index" } }),
    nommerChamps(z.strictObject({
      ...nomDOpMarcheDuPort,
      offre: nommerChamps(z.strictObject({ enc: formulaSchema, remisePct: z.number().int().min(1).max(99) }), { enc: { label: "Encombrement offert" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, remisePct: { label: "remise (%)" } }),
    }), { op: { label: "opération"  }, offre: { label: "offre" } }),
    nommerChamps(z.strictObject({ ...nomDOpMarcheDuPort, demande: z.number().int(), jours: formulaSchema }), { op: { label: "opération"  }, demande: { label: "Demande" }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { colonnes?: unknown; offre?: unknown; demande?: unknown };
      return [v.colonnes, v.offre, v.demande].filter((x) => x !== undefined).length !== 1
        ? 'Marché EXCLUSIF : « colonnes » (bascule de l’Index), « offre » (lot offert à l’achat) OU « demande » (Demande accrue dans un autre port, avec « jours ») — exactement un des trois.'
        : undefined;
    },
  }),
  /** MDG 76 l.9/11-18 ; MDG 79 l.67/75/95 */
  provisions: z.union([
    nommerChamps(z.strictObject({ ...nomDOpProvisions, jours: formulaSchema, vivre: ref('trapping') }).check(controleDuVivreDeCale), { op: { label: "opération"  }, jours: { label: "jours de vivres" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, gateesPct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, gateesPct: { label: "part gâtée (%)" } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, rations: formulaSchema, vivre: ref('trapping') }).check(controleDuVivreDeCale), { op: { label: "opération"  }, rations: { label: "rations" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, /** `pleins` : tous les tonneaux vides du bord. MDG 11 l.39 */ eauTonneaux: z.union([formulaSchema, z.literal('pleins')]) }), { op: { label: "opération"  }, eauTonneaux: { label: "tonneaux d’eau", neuve: 1 , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { jours?: unknown; gateesPct?: unknown; rations?: unknown; eauTonneaux?: unknown; vivre?: unknown };
      if ([v.jours, v.gateesPct, v.rations, v.eauTonneaux].filter((x) => x !== undefined).length !== 1) {
        return 'Provisions EXCLUSIVES : « jours » (vivres gagnés), « gateesPct » (part gâtée), « rations » (rations d’un vivre) OU « eauTonneaux » (tonneaux d’eau) — exactement un des quatre.';
      }
      return (v.jours !== undefined || v.rations !== undefined) && v.vivre === undefined
        ? 'Provisions : « jours » et « rations » nomment leur « vivre » (un vivre de la cale, sea-navigation.json longsVoyages.vivresDeCale).'
        : undefined;
    },
  }),
};
