/**
 * Schéma de `regles.json` — catalogue des PROCÉDURES / OPTIONS de jeu (Sombre Pacte, modes
 * d'attaque/défense, Empoignade, Focalisation étendue…) dont la prose est ADRESSÉE au passage du
 * `Source/` (`descRef`, #1887). Consommé par le Codex (`categories/monde.ts`, catégorie `regles`) et routé en
 * tooltip `CodexRef`.
 *
 * Une règle EST son identité, sa prose et son folio — la prose (`desc` ou `descRef`, `exiges: ['desc']`)
 * et la `source` sont EXIGÉES (`options.exiges`). Une règle SCALAIRE porte en plus ses valeurs fixées par
 * le livre (`rangees`) et les Tests qu'elle nomme (`tests`), que le moteur LIT
 * (`src/engine/reglesChiffrees.ts`) : #1173, commentaire 2.
 */
import { gameOpSchema } from '../../grammaire/mecanique/declarationsRecursives';
import { contrecoupSchema, surincantationDesSortsSchema } from '../../grammaire/sort';
import { z } from 'zod';
import { metaDesChamps, nommerChamps } from '../../grammaire/meta';
import { document } from '../../grammaire/document';
import { opinionsExtremesSchema } from '../../grammaire/opinionsExtremes';
import { degatsDeChuteSchema } from '../../grammaire/chute';
import {
  composantSchema,
  perteDeFocalisationSchema,
  sansMalepierreSchema,
  influenceCorruptriceSchema,
} from '../../grammaire/incantation';
import { desarconnementSchema } from '../../grammaire/desarconnement';
import { elanEnSelleSchema, renversementSchema, tirEnSelleSchema, traineSchema } from '../../grammaire/enSelle';
import { integriteSchema } from '../../grammaire/integrite';
import { faveurDuPacteSchema } from '../../grammaire/pacte';
import {
  allongeDuSautSchema,
  alluresDeVoyageSchema,
  appelDUnChefSchema,
  avantageInitialSchema,
  captiviteSchema,
  completerUneCarriereSchema,
  creationDUnPersonnageSchema,
  delaisDuContratSchema,
  eclaireursDuTourSchema,
  hommesDuPartantSchema,
  metresParPointSchema,
  nuitALAubergeSchema,
  paliersDuGuetSchema,
  beneficeDeSurincantationSchema,
  planchesDAbordageSchema,
  rythmeDesActivitesSchema,
  scorbutSchema,
  seuilsDeQualiteSchema,
  valeursDeLaPoursuiteSchema,
  valeursDeLEscarmoucheSchema,
  valeursDesAccordsSchema,
  valeursDuConseilSchema,
  valeursDuSiegeSchema,
} from '../../grammaire/delaisDeRegle';
import { courantSchema } from '../../grammaire/courant';
import { nageSchema } from '../../grammaire/nage';
import { mouvementForceSchema } from '../../grammaire/rame';
import { sautAuMouvementSchema } from '../../grammaire/saut';
import { passageSchema } from '../../grammaire/passage';
import { tenebresSchema } from '../../grammaire/tenebres';
import {
  actesDeFoiSchema,
  gainDActeReconnuSchema,
  echangeDActeRuineuxSchema,
} from '../../grammaire/motivation';
import { courseComplexeSchema, epreuvesDePoursuiteSchema } from '../../grammaire/poursuite';
import { castingNumberModSchema } from '../../grammaire/valeurs/incantation';
import { cibleEtendueSchema, palierSchema } from '../../grammaire/valeurs/plages';
import { habitsDesVoixSchema } from '../../grammaire/gouvernement';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { deDeTirageSchema } from '../../grammaire/valeurs/des';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { causeDePrivationSchema, enumNomme, methodeDeFourrageSchema, porteeDAssautSchema } from '../../grammaire/valeurs/enums';
import { formuleSansTirageSchema } from '../../grammaire/valeurs/formules';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { reachSchema } from '../../grammaire/valeurs/armes';
import { gainsDeCorruptionSchema } from '../../grammaire/valeurs/carriere';
import { walkConditionLeaves } from '../../../../engine/flowCore';
import { REGLE_DU_STATUT } from '../../../../engine/ruleRefs';
import { ref, refs } from '../../grammaire/ref';
import { listeCle } from '../../grammaire/collection-cle';
import { creationDArtefactSchema } from '../../grammaire/creationDArtefact';
import { brassageDePotionSchema, preparationsSchema, runesNainesSchema } from '../../grammaire/fabrication';
import { baremeDArtisanatSchema } from '../../grammaire/ouvrage';
import { reparationParUnHerosSchema, travauxSurStructureSchema } from '../../grammaire/reparation';
import { recuperationDeMunitionSchema } from '../../grammaire/objetMagique';
import {
  conditionDuTestSchema,
  testDeCaracteristiqueSchema,
  testFixeAVoiesSchema,
  porteurDeTestFixe,
  peurInfligeeSchema,
  groupeDeSymptomesSchema,
  ordreAuxEffrayesSchema,
} from '../../grammaire/mecanique/tests';
import { copieDeSortSchema } from '../../grammaire/mecanique/usages';
import { executeesDe } from '../../grammaire/mecanique/opsPorteuses';
import { conditionSurLaVue } from '../../grammaire/mecanique/conditions';
import { gesteDeRegleSchema } from '../../grammaire/gesteDeRegle';
import { piegesSchema } from '../../grammaire/piege';
import { campSchema, sensDuJetonSchema, quantiteDuTestSchema } from '../../grammaire/mecanique/valeursDOp';

export const file = 'regles.json';
export const famille = 'entite';

/** Une rangée chiffrée : le PALIER que le livre nomme (« Accessible (+20) »), la VALEUR nue qu'il
 *  donne (« bonus de +20 »), le DR qu'il donne (« +1 SL ») ou le SENS d'une source d'Avantage ou de
 *  Désavantage, sans montant, un seul des quatre ; aucun pour une bande nue, que borne son `seuil`. `famille` est celle de la ligne
 *  émise (`LDB 14 l.48`) ; `seuil` fait de la rangée un PALIER (`palierSchema`) de la grandeur qui la sélectionne
 *  (cibles, attaquants), `plafond` en est le plafond en facteur de la Portée d'une bande de tir, `plafondMetres` en
 *  mètres ; `canal` borne la rangée aux attaques de sa portée, absente elle les vise toutes ; `engageeAvec` nomme les
 *  engagés de la cible qui font la circonstance ; `armeDuGroupe` borne la rangée aux attaques d'une arme de ce Groupe ;
 *  `exempteDesLAllonge` en exempte l'attaque d'une arme de cette Allonge ou plus longue ; `skills`, `when` et `mendicite`
 *  bornent la rangée aux Tests de ces Compétences, sous cette Condition jugée sur le testeur, et aux seuls Tests de
 *  mendicité (`modificateursDeStatut`, `engine/skills.ts`). LDB 08 l.57-83 ; CRB 028 l.78-82 ; CRB 024 l.50-54, l.67-75 ;
 *  CRB 086 l.126 ; CRB 036 l.153-171, l.203, l.240-241 ; LDB 14 l.114 */
const rangeeSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().min(1),
  palier: difficultySchema.optional(),
  value: z.number().optional(),
  dr: z.number().int().optional(),
  sens: sensDuJetonSchema.optional(),
  famille: enumNomme(
    { circonstance: 'Circonstance', jet: 'Jet' },
    { circonstance: 'Comptée dans le plafond des Difficultés (`LDB 14 l.48`)', jet: 'Hors plafond (`LDB 14 l.48`)' },
  ),
  ...palierSchema.partial().shape,
  plafond: z.number().optional(),
  plafondMetres: z.number().optional(),
  canal: porteeDAssautSchema.optional(),
  engageeAvec: enumNomme({ allie: 'Engagée avec un allié de l’attaquant', quiconque: 'Engagée' }).optional(),
  armeDuGroupe: ref('weaponGroup').optional(),
  exempteDesLAllonge: reachSchema.optional(),
  skills: refs('skill', { min: 1 }).optional(),
  when: conditionDuTestSchema.optional(),
  mendicite: z.literal(true).optional(),
}).superRefine((r, ctx) => {
  const montants = [r.palier, r.value, r.dr, r.sens].filter((x) => x !== undefined).length;
  if (montants > 1 || (montants === 0 && r.seuil === undefined))
    ctx.addIssue({ code: 'custom', path: ['palier'], message: `rangée « ${r.id} » : exactement un de \`palier\`, \`valeur\`, \`dr\` ou \`sens\`, ou aucun sur une bande à \`seuil\`.` });
  if (r.plafond !== undefined && r.plafondMetres !== undefined)
    ctx.addIssue({ code: 'custom', path: ['plafondMetres'], message: `rangée « ${r.id} » : \`plafond\` ou \`plafondMetres\`, pas les deux.` });
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  palier: { label: 'Palier de Difficulté', hint: 'Le palier nommé par le livre ; le modificateur en dérive' },
  value: { label: 'Modificateur', hint: 'Le nombre nu donné par le livre, quand il ne nomme aucun palier' },
  dr: { label: 'DR', hint: 'Le modificateur de DR donné par le livre' },
  sens: { label: 'Source', hint: 'Une source d’Avantage ou de Désavantage, sans montant' },
  famille: { label: 'Famille' },
  seuil: { label: 'Seuil', hint: 'Plancher de la grandeur qui sélectionne la rangée' },
  plafond: { label: 'Plafond', hint: 'Plafond de la grandeur qui sélectionne la rangée' },
  plafondMetres: { label: 'Plafond (m)', hint: 'Plafond en mètres de la distance qui sélectionne la rangée' },
  canal: { label: 'Canal', hint: 'Les attaques que la rangée vise ; absent : toutes' },
  engageeAvec: { label: 'Cible engagée avec', hint: 'Les engagés de la cible qui font la circonstance, et parmi lesquels le tir dévie' },
  armeDuGroupe: { label: 'Arme du Groupe', hint: 'Le Groupe d’arme de l’attaque que la rangée vise ; absent : toute arme' },
  exempteDesLAllonge: { label: 'Exempte dès l’Allonge', hint: 'L’Allonge à partir de laquelle l’arme de l’attaque échappe à la rangée' },
  skills: { label: 'Compétences', hint: 'Les Compétences dont la rangée vise les Tests' },
  when: { label: 'Condition', hint: 'Jugée sur le testeur ; pour une Compétence, la première rangée vraie compte' },
  mendicite: { label: 'Mendicité', hint: 'La rangée ne vise qu’un Test de mendicité' },
});

/** Un Test que la règle NOMME, document embarqué : son libellé d'affichage, la ligne du livre qui le
 *  nomme, et son Test fixe (`testFixeAVoiesSchema`), sous la clé que lit le moteur
 *  (`testDeRegle`, `TESTS_DE_REGLE`). Sa compétence et sa Difficulté sont exigées ; une valeur que le livre ne
 *  nomme pas porte sa raison (`maison`). Son libellé est UN, celui de l'entrée — `test.label` est refusé. */
const testDeRegleSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  id: z.string(),
  label: z.string().min(1),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
  test: testFixeAVoiesSchema,
  /** LDB 09 l.91 */
  siReticente: z.literal(true).optional(),
  /** LDB 09 l.170-176 ; EDO 80 l.11-17 */
  ...cibleEtendueSchema.partial().shape,
  structure: ref('structure').optional(),
  /** LDB 51 l.195 ; DSLF 116 l.7 */
  echec: executeesDe(gameOpSchema).optional(),
}).superRefine((t, ctx) => {
  if (t.siReticente && !t.test.opposed)
    ctx.addIssue({ code: 'custom', path: ['siReticente'], message: `test « ${t.id} » : seul un Test opposé dépend de la réticence de l’auditoire.` });
  if (t.test.label !== undefined)
    ctx.addIssue({ code: 'custom', path: ['test', 'label'], message: `test « ${t.id} » : le libellé est celui de l'entrée (\`label\`), pas du Test.` });
}), 'skill', 'difficulty'), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  source: { label: 'Source' },
  maison: { label: 'arbitrage maison' },
  test: { label: 'Test' },
  siReticente: { label: 'Opposé à une assistance réticente seulement' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
  structure: { label: 'Ce qui cède à qui l’enfonce' },
  echec: { label: 'À l’échec' },
});

/** Champs qu'une variante de `regles.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue composé
 *  (`entreeDe`, `collectionDuCatalogue`) ; le vocabulaire des rangées se contrôle sur la fiche de base
 *  (`src/engine/reglesChiffrees.ts`). #1816 */
const VARIANT_RESOLVED_FIELDS = ['descRef', 'source', 'rangees', 'tests', 'chargeAvecLaTailleDeLaMonture', 'montureNonDresseeSansTour', 'cibleEngageeExigee', 'rechargeParTestEtendu', 'resultatChoisi', 'peurInfligee',
  'momentDeLaRecuperation', 'soinDesAnimauxParSoinAuxAnimaux', 'maladresseDuSoin', 'plaiesOuvertes', 'augmentationExigee',
  'penaliteDEchec', 'chuteSansCritique', 'reductionDeChute', 'degatsDeChute', 'sautAuMouvement', 'nage', 'courant', 'desarconnement', 'calmeDeLaMonture', 'plancherDuSoin', 'protegesDuSoin', 'soinAuRepos', 'opinionsExtremes', 'fourrage', 'camp', 'obstaclesDePoursuite', 'courseComplexe', 'epreuvesDePoursuite', 'gains', 'allure', 'avantLeTir', 'perdueATout', 'cibleRetenue', 'defenseRenoncable',
  'puissanceTotale', 'forceIneluctableExigeLeNi', 'magieMineureSimple', 'composant', 'malepierreEpuisable', 'sansMalepierre', 'drApresContreSort',
  'niDuGrimoire', 'grimoireSurincante', 'copieDeSort', 'surincantationDesSorts', 'influenceCorruptrice', 'contactDeLAllie', 'contactPar', 'enduranceDeLaFaim', 'table', 'plafond', 'reserve', 'perteDeFocalisation', 'etatInterrompt', 'drDeSonPropreSort', 'reparation', 'drParNiveau'] as const;

const doc = document(
  'regles',
  famille,
  {
    rangees: listeCle(rangeeSchema, 'id').optional(),
    tests: listeCle(testDeRegleSchema, 'id').optional(),
    groupesDeSymptomes: listeCle(groupeDeSymptomesSchema, 'id').optional(),
    exclusDeCorruption: refs('creature', { min: 1 }).optional(),
    motifExclusionDeCorruption: maisonSchema.optional(),
    /** LDB 14 l.181 ; CRB 036 l.243 */
    chargeAvecLaTailleDeLaMonture: z.boolean().optional(),
    /** AA 67 l.31 */
    montureNonDresseeSansTour: z.boolean().optional(),
    /** LDB 13 l.114 ; CRB 036 l.5 */
    cibleEngageeExigee: z.boolean().optional(),
    /** LDB 62 l.333 ; CRB 086 l.296 */
    rechargeParTestEtendu: z.boolean().optional(),
    /** LDB 16 l.113 ; CRB 036 l.183 */
    resultatChoisi: z.boolean().optional(),
    /** LDB 09 l.287 ; CRB 037 l.33 */
    peurInfligee: peurInfligeeSchema.optional(),
    /** LDB 09 l.219 */
    ciblesDetournees: z.literal(true).optional(),
    /** LDB 09 l.287 */
    difficulteDeReprise: difficultySchema.optional(),
    /** LDB 09 l.207, l.287 */
    ordre: ordreAuxEffrayesSchema.optional(),
    /** LDB 18 l.294 ; CRB 038 l.13 */
    momentDeLaRecuperation: enumNomme({ apresLeSommeil: 'Après une nuit de sommeil', finDuJour: 'À la fin de chaque jour' }).optional(),
    /** CRB 038 l.27 */
    soinDesAnimauxParSoinAuxAnimaux: z.boolean().optional(),
    /** CRB 038 l.19 */
    maladresseDuSoin: z.boolean().optional(),
    /** CRB 038 l.31 */
    plaiesOuvertes: z.boolean().optional(),
    /** LDB 12 l.195 ; CRB 024 l.146 */
    augmentationExigee: enumNomme({ toujours: 'Toujours', competenceAvancee: 'Pour une Compétence avancée' }).optional(),
    /** LDB 18 l.327-340 ; CRB 037 l.57-67 */
    penaliteDEchec: enumNomme({ caracteristiques: 'Pénalité aux Caractéristiques', desavantage: 'Désavantage' }).optional(),
    /** LDB 18 l.328, l.332, l.338, l.340 ; CRB 037 l.57-67 */
    premierEchec: z.partialRecord(causeDePrivationSchema, z.array(charKeySchema).min(1)).optional(),
    /** LDB 18 l.328-340 */
    malusDEchec: z.number().int().negative().optional(),
    /** LDB 18 l.112 ; AA 46 l.49 ; CRB 038 l.132 */
    mainEnsanglantee: testDeCaracteristiqueSchema.optional(),
    /** CRB 037 l.57-67 */
    chuteSansCritique: z.boolean().optional(),
    /** LDB 15 l.82 ; CRB 032 l.43 */
    reductionDeChute: quantiteDuTestSchema.optional(),
    degatsDeChute: degatsDeChuteSchema.optional(),
    /** EDOC 047 l.19 */
    chuteDuSautManque: z.number().int().positive().optional(),
    /** CRB 032 l.23, l.39 */
    sautAuMouvement: sautAuMouvementSchema.optional(),
    /** LDB 09 l.370-374 ; CRB 032 l.45-49 */
    nage: nageSchema.optional(),
    /** LDB 51 l.197 ; CRB 032 l.69 ; CRB 076 l.175 */
    courant: courantSchema.optional(),
    /** CRB 032 l.69 */
    mouvementForce: mouvementForceSchema.optional(),
    /** AA 69 l.9, l.19-31 ; CRB 032 l.53 */
    desarconnement: desarconnementSchema.optional(),
    /** EDOC 043 l.45-47 */
    traine: traineSchema.optional(),
    /** LDB 15 l.80 */
    lachePrise: refs('etat', { min: 1 }).optional(),
    /** AA 67 l.25 */
    tirEnSelle: tirEnSelleSchema.optional(),
    /** AA 67 l.41-44 */
    elanEnSelle: elanEnSelleSchema.optional(),
    /** AA 68 l.23-25 */
    renversement: renversementSchema.optional(),
    /** AA 67 l.48 */
    calmeDeLaMonture: quantiteDuTestSchema.optional(),
    /** LDB 09 l.265 ; CRB 039 l.201 */
    plancherDuSoin: z.number().int().min(0).optional(),
    /** LDB 09 l.265 ; CRB 039 l.201 */
    protegesDuSoin: quantiteDuTestSchema.optional(),
    /** CRB 039 l.201 */
    soinAuRepos: z.literal(true).optional(),
    /** ADE II 21 l.94, l.98, l.369 ; ZI 49 l.17 */
    creationDArtefact: creationDArtefactSchema.optional(),
    /** DPG 33 l.17, l.37, l.43 */
    runesNaines: runesNainesSchema.optional(),
    /** LDB 23 l.74-93 ; CRB 048 l.100-127 */
    artisanat: baremeDArtisanatSchema.optional(),
    preparations: preparationsSchema.optional(),
    /** VDM 75 l.38-94, l.234-284 */
    brassage: brassageDePotionSchema.optional(),
    /** ADE II 21 l.276 */
    recuperationDeMunition: recuperationDeMunitionSchema.optional(),
    /** `null` : une variante qui n'en admet pas. LDB 08 l.46, l.59 */
    opinionsExtremes: opinionsExtremesSchema.nullable().optional(),
    /** LDB 46 l.31 ; VDM 10 l.55 ; CRB 070 l.16 */
    puissanceTotale: enumNomme({ lance: 'Lance le Sort', lanceEtDizaines: 'Lance le Sort, dizaines du dé en Surincantation' }).optional(),
    /** LDB 46 l.32 ; VDM 10 l.56 ; CRB 070 l.17 */
    forceIneluctableExigeLeNi: z.boolean().optional(),
    /** CRB 070 l.19, l.79 */
    magieMineureSimple: z.boolean().optional(),
    /** LDB 46 l.116 ; CRB 070 l.45 */
    composant: composantSchema.optional(),
    /** LDB 46 l.176 ; VDM 10 l.165 ; CRB 070 l.135 */
    malepierreEpuisable: z.boolean().optional(),
    /** CRB 070 l.139 */
    sansMalepierre: sansMalepierreSchema.optional(),
    /** LDB 46 l.159 ; VDM 10 l.178 ; CRB 070 l.149 */
    drApresContreSort: enumNomme({ net: 'Le DR net du Test opposé', incantation: 'Le DR du Test d’Incantation' }).optional(),
    /** LDB 47 l.21 ; VDM 76 l.22-23 ; CRB 070 l.121-123 */
    niDuGrimoire: z.array(castingNumberModSchema).optional(),
    /** CRB 070 l.123 */
    grimoireSurincante: z.boolean().optional(),
    /** `null` : une variante sans les règles des grimoires de VDM 76. VDM 76 l.30-31 */
    copieDeSort: copieDeSortSchema.nullable().optional(),
    /** LDB 46 l.92 ; VDM 10 l.157 ; CRB 070 l.127-129 */
    influenceCorruptrice: influenceCorruptriceSchema.optional(),
    contrecoupDuChaos: contrecoupSchema.optional(),
    /** `null` : une variante qui n'en ouvre aucune. VDM 19 l.71-87 */
    surincantationDesSorts: surincantationDesSortsSchema.nullable().optional(),
    /** VDM 10 l.205-215 ; CRB 070 l.81-91 */
    table: ref('tableDeSurincantation').optional(),
    /** CRB 070 l.75 */
    plafond: formuleSansTirageSchema.optional(),
    /** LDB 46 l.133-139 ; VDM 10 l.131-145 ; CRB 070 l.57-63 */
    reserve: enumNomme({
      parSort: 'D’un Sort, lancé au NI 0 une fois aboutie',
      parVentAuNi: 'D’un Vent, retranchée du NI',
      parVentAuDr: 'D’un Vent, ajoutée au DR du lancer',
    }).optional(),
    /** CRB 070 l.63, l.65 */
    perteDeFocalisation: perteDeFocalisationSchema.optional(),
    /** LDB 46 l.147 ; CRB 070 l.65 */
    etatInterrompt: z.boolean().optional(),
    /** VDM 10 l.186 ; CRB 070 l.155 */
    drDeSonPropreSort: z.number().int().nonnegative().optional(),
    /** LDB 10 l.19 ; CRB 021 l.5 */
    drParNiveau: z.number().int().positive().optional(),
    /** LDB 09 l.560-562 ; CRB 030 l.25, l.27 */
    fourrage: z.record(methodeDeFourrageSchema, quantiteDuTestSchema).optional(),
    vivreDuFourrage: ref('trapping').optional(),
    /** LDB 23 l.5 ; CRB 048 l.5 */
    rythmeDesActivites: rythmeDesActivitesSchema.optional(),
    /** ADE II 27 l.42 */
    joursSansSolde: z.number().int().positive().optional(),
    /** AA 19 l.11 */
    semainesPourDebaucher: z.number().int().nonnegative().optional(),
    /** AA 19 l.11 */
    appelDUnChef: appelDUnChefSchema.optional(),
    /** EERC 100 l.63 ; LDB 09 l.91 ; EDO 74 l.9 */
    valeursDuConseil: valeursDuConseilSchema.optional(),
    /** MSRC 40 l.267 */
    valeursDeLEscarmouche: valeursDeLEscarmoucheSchema.optional(),
    /** AA 21 l.261-263 ; ADE II 27 l.42 */
    valeursDuSiege: valeursDuSiegeSchema.optional(),
    /** LDB 54 l.84-86 */
    valeursDesAccords: valeursDesAccordsSchema.optional(),
    /** AA 21 l.5 */
    delaisDuContrat: delaisDuContratSchema.optional(),
    /** ADE II 28 l.21, l.46 */
    eclaireursDuTour: eclaireursDuTourSchema.optional(),
    /** DSLF 086 l.11 */
    captivite: captiviteSchema.optional(),
    /** MDG 75 l.29 */
    scorbut: scorbutSchema.optional(),
    /** ADE II 27 l.42 */
    hommesDuPartant: hommesDuPartantSchema.optional(),
    /** MyEdO/game#7672 */
    vacanceSemaines: z.number().int().nonnegative().optional(),
    /** LDB 15 l.90-94, l.115 ; CRB 032 l.83, l.112 ; AA 83 l.118-123 */
    valeursDeLaPoursuite: valeursDeLaPoursuiteSchema.optional(),
    /** LDB 15 l.76 */
    allongeDuSaut: allongeDuSautSchema.optional(),
    /** DSLF 084 l.9-22 */
    paliersDuGuet: paliersDuGuetSchema.optional(),
    /** DSLF 052 l.13-18 */
    seuilsDeQualite: seuilsDeQualiteSchema.optional(),
    /** DSLF 053 l.9 */
    evolutionJours: z.number().int().positive().optional(),
    /** CRB 101 l.13 */
    travauxParSemaine: z.number().int().positive().optional(),
    /** VDM 76 l.21 ; VDM 10 l.23 */
    sortsDuGrimoire: z.number().int().positive().optional(),
    /** LDB 66 l.5, l.28 ; TAV 18 l.29-31 */
    nuitALAuberge: nuitALAubergeSchema.optional(),
    /** LDB 15 l.18-31 ; CRB 035 l.13-25 */
    metresParPoint: metresParPointSchema.optional(),
    /** LDB 47 l.15 ; LDB 41 l.21-25 */
    beneficeDeSurincantation: beneficeDeSurincantationSchema.optional(),
    /** AA 55 l.15, l.17 */
    roundsDeRetenue: z.number().int().positive().optional(),
    /** CRB 037 l.67 */
    enduranceDeLaFaim: deDeTirageSchema.optional(),
    /** MDG 79 l.11 */
    joursEntreEvenements: deDeTirageSchema.optional(),
    /** MDG 79 l.50 */
    heuresAvantLEvenement: deDeTirageSchema.optional(),
    /** LDB 07 l.124-131 ; AA 10 l.30 ; VDM 14 l.37 */
    completerUneCarriere: completerUneCarriereSchema.optional(),
    /** ADE3 71 l.5 */
    pxDUnTrait: z.number().int().nonnegative().optional(),
    /** AA 84 l.51-63 */
    avantageInitial: avantageInitialSchema.optional(),
    /** EDOC 043 l.5-9 */
    alluresDeVoyage: alluresDeVoyageSchema.optional(),
    /** LDB 04 l.91 ; LDB 05 l.210-211 ; LDB 06 l.21-25, l.168, l.219 ; CRB 014 l.11-17 */
    creationDUnPersonnage: creationDUnPersonnageSchema.optional(),
    /** MSRC 43 l.70 */
    roundsDuRapprochement: z.number().int().positive().optional(),
    /** MyEdO/game#4188 */
    drDeChute: z.number().int().max(0).optional(),
    /** MDG 65 l.68 */
    planchesDAbordage: planchesDAbordageSchema.optional(),
    /** MyEdO/game#7801 */
    habitsDesVoix: habitsDesVoixSchema.optional(),
    /** LDB 09 l.552 ; CRB 030 l.31 */
    camp: campSchema.optional(),
    /** LSS 38 l.13-27 */
    passage: passageSchema.optional(),
    /** LSS 38 l.80-118 */
    integrite: integriteSchema.optional(),
    /** LSS 38 l.47, l.76 */
    tenebres: tenebresSchema.optional(),
    /** LDB 17 l.81-83 */
    acteReconnu: gainDActeReconnuSchema.optional(),
    /** LDB 40 l.29, l.95 */
    actesDeFoi: actesDeFoiSchema.optional(),
    /** `target` : la victime ; `caster` : l'auteur. LDB 40 l.25-31 */
    condition: conditionSurLaVue('Condition de la règle').superRefine((v, ctx) => walkConditionLeaves(v, (c) => {
      if (c.kind === 'legitimeDefense') ctx.addIssue({ code: 'custom', message: 'La Condition que la règle définit ne se lit pas elle-même.' });
    })).optional(),
    acteRuineux: echangeDActeRuineuxSchema.optional(),
    /** CRB 027 l.31 ; LDB 13 l.53 */
    geste: gesteDeRegleSchema.optional(),
    /** CRB 027 l.100-180 */
    pieges: piegesSchema.optional(),
    /** LDB 15 l.90-94 ; CRB 032 l.108-114 */
    obstaclesDePoursuite: ref('table', undefined, 'tiree').optional(),
    /** AA 83 l.3-48, AA 83 l.50-112 */
    courseComplexe: courseComplexeSchema.optional(),
    /** LDB 15 l.117 */
    epreuvesDePoursuite: epreuvesDePoursuiteSchema.optional(),
    /** LDB 19 l.35, l.48, l.58 ; CRB 043 l.26, l.33, l.40 */
    gains: gainsDeCorruptionSchema.optional(),
    /** HEPG 48 l.29 */
    faveurDuPacte: faveurDuPacteSchema.optional(),
    /** CRB 035 l.9 */
    allure: enumNomme({ course: 'Course' }).optional(),
    /** CRB 036 l.161 */
    avantLeTir: z.literal(true).optional(),
    /** CRB 036 l.175 */
    perdueATout: z.literal(true).optional(),
    /** CRB 036 l.175 */
    cibleRetenue: z.literal(true).optional(),
    /** CRB 036 l.187 */
    defenseRenoncable: z.literal(true).optional(),
    /** LDB 62 l.133 ; CRB 031 l.17 */
    reparation: reparationParUnHerosSchema.optional(),
    /** AA 77 l.38-41 */
    travauxSurStructure: travauxSurStructureSchema.optional(),
    /** LDB 46 l.108 */
    contactDeLAllie: z.boolean().optional(),
    /** CRB 070 l.35 */
    contactPar: refs('skill', { min: 1 }).optional(),
  },
  {
    rangees: { label: 'Valeurs chiffrées', hint: 'Les rangées que le livre chiffre, lues par le moteur' },
    tests: { label: 'Tests nommés', hint: 'Les Tests que la règle nomme, lus par le moteur' },
    groupesDeSymptomes: { label: 'Groupes de symptômes', hint: 'Le prix et la Difficulté des remèdes et des ingrédients de chaque groupe de symptômes' },
    exclusDeCorruption: { label: 'Profils exclus de la Corruption personnelle' },
    motifExclusionDeCorruption: { label: 'Motif de l’exclusion maison', texte: { regime: 'technique' } },
    montureNonDresseeSansTour: { label: 'Monture non dressée sans tour', hint: 'Vrai : chevauchée, la monture sans dressage de guerre n’agit que dirigée par son cavalier' },
    chargeAvecLaTailleDeLaMonture: { label: 'Charge avec la Taille de la monture', hint: 'Vrai : la Charge montée prend la Force et la Taille de la monture ; faux : le meilleur Bonus de Force du couple, la Taille du cavalier' },
    cibleEngageeExigee: { label: 'Cible engagée exigée', hint: 'Vrai : un attaquant Engagé ne frappe au Corps à corps qu’un de ses Engagés ; faux : toute cible à son Allonge' },
    resultatChoisi: { label: 'Résultat choisi', hint: 'Vrai : de corps à corps ou à bout portant, l’attaquant choisit le résultat de son jet contre une cible sans défense ; faux : le dé tiré réussit en Coup Critique, à toute portée' },
    peurInfligee: { label: 'Peur infligée', hint: 'L’Indice de la Peur que la règle fait subir, lu par le moteur' },
    difficulteDeReprise: { label: 'Difficulté de la reprise', hint: 'La Difficulté de l’action tentée à nouveau, dans la même rencontre, par qui a cessé d’y faire peur' },
    ordre: { label: 'Ordre dicté', hint: 'L’ordre que l’action dicte à qui a peur de son auteur' },
    ciblesDetournees: { label: 'Cibles détournées', hint: 'Les cibles de l’action n’attaquent plus son auteur jusqu’à la fin du Round' },
    rechargeParTestEtendu: { label: 'Rechargement par Test étendu', hint: 'Vrai : recharger est un Test étendu de Projectiles vers l’Indice de Recharge, interrompu par une blessure ; faux : autant d’Actions que l’Indice, sans Test' },
    momentDeLaRecuperation: { label: 'Moment de la récupération', hint: 'Quand se joue le Test de récupération des Blessures, lu par le calendrier' },
    soinDesAnimauxParSoinAuxAnimaux: { label: 'Soin aux animaux pour soigner un animal', hint: 'Vrai : tout soin d’un animal remplace Guérison par Soin aux animaux ; faux : Guérison soigne l’animal, Soin aux animaux seulement pour les actes qui le nomment' },
    maladresseDuSoin: { label: 'Maladresse du soin', hint: 'Vrai : un Test de soin maladroit inflige 1d10 Blessures, sans descendre sous 1 ; faux : sans effet' },
    plaiesOuvertes: { label: 'Plaies ouvertes', hint: 'Vrai : une perte de Blessures sans soin ni Bandage expose à l’Infection en fin de jour' },
    augmentationExigee: { label: 'Augmentation exigée pour soutenir', hint: 'Quand l’aidant d’un Soutien doit posséder une Augmentation dans la Compétence du Test' },
    penaliteDEchec: { label: 'Pénalité d’échec', hint: 'Ce qu’inflige un Test de privation échoué : −10 aux Caractéristiques nommées, ou le Désavantage aux Tests qu’elles fondent' },
    premierEchec: { label: 'Caractéristiques du premier échec', hint: 'Par cause, les Caractéristiques que touche le premier Test échoué ; le second touche les autres' },
    malusDEchec: { label: 'Malus d’échec', hint: 'Ce que perd chaque Caractéristique touchée, hors du Désavantage' },
    mainEnsanglantee: { label: 'Main ensanglantée', hint: 'Le Test qui précède une Action avec un objet tenu dans la main blessée' },
    chuteSansCritique: { label: 'Chute sans Coup critique', hint: 'Vrai : à 0 Blessure, la privation n’inflige aucun Coup critique mais sa conséquence propre, chaque échec retirant ses Blessures à mesure' },
    reductionDeChute: { label: 'Réduction de la chute', hint: 'Les mètres que retire de la hauteur effective le Test d’une chute volontaire' },
    degatsDeChute: { label: 'Dégâts de chute', hint: 'Les Dégâts d’une chute, réduits par le seul Bonus d’Endurance, et ce qui suit une perte plus grande que lui' },
    chuteDuSautManque: { label: 'Chute du saut manqué (m)', hint: 'La hauteur dont tombe qui manque son saut vers un véhicule ou une monture en marche, ou perd sa selle à qui l’y rejoint' },
    sautAuMouvement: { label: 'Saut au Mouvement', hint: 'La distance que couvre le Test de saut réussi et sa Difficulté selon le Mouvement ; vide : un tiers du Mouvement sans Test' },
    nage: { label: 'Nage', hint: 'Les eaux où l’on nage, ce que la nage y remplace et le sauvetage ; vide : l’eau n’est pas praticable' },
    courant: { label: 'Courant d’une rivière', hint: 'Ce que l’eau donne et prend à la vitesse d’un bateau' },
    mouvementForce: { label: 'Mouvement forcé', hint: 'Ce que le Test de rame ajoute au Mouvement de l’embarcation et ce qu’il coûte au rameur' },
    desarconnement: { label: 'Désarçonnement', hint: 'La hauteur dont tombe le cavalier, et les États qui le font tomber' },
    traine: { label: 'Traîné au sol', hint: 'Ce que subit le cavalier tombé le pied pris dans l’étrier' },
    lachePrise: { label: 'États qui font lâcher prise', hint: 'Qui en subit un sur une paroi ou une échelle tombe de la hauteur où il est' },
    tirEnSelle: { label: 'Tir en selle', hint: 'Les côtés où tire un cavalier, selon les mains de son arme' },
    elanEnSelle: { label: 'Avantage en selle', hint: 'Ce qu’il faut au cavalier pour combiner son Avantage à celui de sa monture dressée pour la guerre' },
    renversement: { label: 'Renversement', hint: 'Ce que subit une créature que renverse une Charge de cavalerie de choc' },
    calmeDeLaMonture: { label: 'Calme rendu à la monture', hint: 'Les niveaux de l’État que retire à sa monture le Test du cavalier' },
    plancherDuSoin: { label: 'Plancher de la Durée soignée (jours)', hint: 'Jours de Durée en deçà desquels le jour veillé par un soignant ne réduit plus la maladie' },
    protegesDuSoin: { label: 'Protégés du soin', hint: 'Le soignant à la réussite du Test de Guérison, et les autres personnages que ses DR protègent ce jour' },
    soinAuRepos: { label: 'Soin au repos', hint: 'Vrai : le jour veillé ne réduit la Durée que si le patient s’est reposé ce jour' },
    creationDArtefact: { label: 'Création d’un artefact', hint: 'Les DR du Test étendu, le Talent exigé, les capacités magiques au plus d’un objet et les issues du produit fini' },
    runesNaines: { label: 'Règles des runes', hint: 'Les runes naines, et parmi elles les runes maîtresses, qu’un même objet tient au plus, et l’écart où deux objets runiques se jugent' },
    artisanat: { label: 'Barème d’Artisanat', hint: 'Les DR par gamme de prix, les Difficultés par Disponibilité, les DR par Atout et la part du prix que coûtent les matériaux' },
    brassage: { label: 'Brassage des potions', hint: 'Les voies, le prix et l’âge des ingrédients, les DR ajoutés et le risque de la potion bue' },
    preparations: { label: 'Métiers des préparations', hint: 'Par forme de préparation, les Métiers qui la fabriquent et le modificateur de leur Test' },
    recuperationDeMunition: { label: 'Récupération d’une munition magique', hint: 'La chance de retrouver intacte celle qui a manqué sa cible, selon le sol' },
    obstaclesDePoursuite: { label: 'Obstacles d’une poursuite', hint: 'La table où chaque personnage tire son Obstacle, après un seul Test opposé des deux camps ; absente : la poursuite court par manches de Distance' },
    courseComplexe: { label: 'Poursuite complexe', hint: 'Les tableaux de la poursuite où chaque coureur compte sa Distance ; absents : la poursuite court par manches de Distance' },
    epreuvesDePoursuite: { label: 'Épreuves de la poursuite', hint: 'Ce que chaque manche fait tester selon le lieu ; absentes : chaque manche se court' },
    opinionsExtremes: { label: 'Opinions extrêmes', hint: 'Ce que devient la ligne de Statut face à un interlocuteur aux opinions extrêmes' },
    puissanceTotale: { label: 'Puissance totale', hint: 'Ce que donne cet effet d’une Incantation Critique' },
    forceIneluctableExigeLeNi: { label: 'Force inéluctable au NI', hint: 'Vrai : la Force inéluctable ne protège qu’un Sort dont le DR atteint le NI ; faux : le choix suffit' },
    magieMineureSimple: { label: 'Magie Mineure simple', hint: 'Vrai : un Sort de Magie Mineure n’a ni Incantation Critique ni Surincantation' },
    composant: { label: 'Composant', hint: 'Ce que coûte le composant d’un Sort' },
    malepierreEpuisable: { label: 'Malepierre épuisable', hint: 'Vrai : la malepierre se consume au DR qu’elle fournit ; faux : elle est inépuisable' },
    sansMalepierre: { label: 'Sans malepierre', hint: 'Le DR que perd un membre du Groupe qui incante ou focalise sans malepierre ; absent : rien' },
    drApresContreSort: { label: 'DR après un Contre-sort perdu', hint: 'Le DR que garde le Sort que le Contre-sort n’a pas dissipé' },
    niDuGrimoire: { label: 'NI au grimoire', hint: 'Les modificateurs du NI d’un Sort lu au grimoire' },
    grimoireSurincante: { label: 'Surincantation au grimoire', hint: 'Vrai : un Sort lu au grimoire se surincante' },
    copieDeSort: { label: 'Copie d’un Sort', hint: 'Ce que demande d’écrire un Sort ou un Rituel dans un grimoire' },
    contrecoupDuChaos: { label: 'Contrecoup des Sorts du Chaos', hint: 'Ce que lancer ou focaliser un Sort du Chaos fait risquer au lanceur, sous sa règle optionnelle' },
    surincantationDesSorts: { label: 'Options de Surincantation', hint: 'Celles que la règle ouvre à certains Sorts, et ce que joue leur Incantation Imparfaite' },
    influenceCorruptrice: { label: 'Influence corruptrice', hint: 'Ce que fait la proximité d’une Influence corruptrice au Test d’Incantation ou de Focalisation' },
    table: { label: 'Table de Surincantation', hint: 'La table où se dépense le surplus d’un Sort, colonne Dégâts comprise ; absente : un pas par +2 DR, et le DR s’ajoute aux Dégâts d’un Projectile magique' },
    plafond: { label: 'Plafond de Surincantation', hint: 'Le plus grand nombre de DR dépensés en Surincantation ; absent : sans plafond' },
    reserve: { label: 'Réserve de Focalisation', hint: 'Ce que sert la réserve de Focalisation, et comment' },
    perteDeFocalisation: { label: 'Perte de Focalisation', hint: 'Ce que la Maladresse ou l’interruption retire de la réserve ; absente : l’interruption la vide, la Maladresse la laisse' },
    etatInterrompt: { label: 'Interruption par un État', hint: 'Vrai : subir un État interrompt la Focalisation comme subir des Dégâts' },
    drDeSonPropreSort: { label: 'DR contre son propre Sort', hint: 'Le DR ajouté au Test de qui dissipe son propre Sort' },
    drParNiveau: { label: 'DR par Niveau de Talent', hint: 'Le DR qu’un Niveau de Talent ajoute au Test réussi que vise sa ligne « Tests » ; absent : aucun' },
    fourrage: { label: 'Rendement du fourrage', hint: 'Les personnes que nourrit le Test réussi, par méthode' },
    vivreDuFourrage: { label: 'Vivre rapporté', hint: 'Ce que rapporte le fourrage, une unité par personne nourrie' },
    camp: { label: 'Nuit au camp', hint: 'Le Test de Survie en extérieur de qui dort dehors, et ce qu’il procure' },
    condition: { label: 'Condition définie', hint: 'Ce que vérifient la victime (cible) et l’auteur (lanceur) pour que la règle s’applique' },
    actesDeFoi: { label: 'Actes de foi', hint: 'La période où un commandement enfreint et une pénitence ne comptent qu’une fois, et les pénitences de tous les cultes' },
    integrite: { label: 'Intégrité du lieu', hint: 'Ce que risque un lieu fragile et ce qui suit, lu sur les scènes et les temps d’Étape qui désignent la règle' },
    tenebres: { label: 'Ténèbres', hint: 'Ce qu’il en coûte de courir sans voir et de porter la seule lumière' },
    rythmeDesActivites: { label: 'Rythme des Activités', hint: 'Combien d’Activités un personnage entreprend par semaine, et au plus par période' },
    joursSansSolde: { label: 'Jours sans solde', hint: 'Les jours impayés au bout desquels la troupe part, si aucun Test ne la retient' },
    semainesPourDebaucher: { label: 'Prix d’un chef (semaines)', hint: 'Les semaines de sa paie et de la solde de ses hommes que coûte un chef qu’on débauche' },
    appelDUnChef: { label: 'Appel à un chef ami', hint: 'Ce qu’il donne de ses hommes, et ce que son poste doit garder' },
    valeursDuConseil: { label: 'Valeurs d’un conseil', hint: 'Ce que valent ses voix, et les délais de ses sièges' },
    valeursDeLEscarmouche: { label: 'Valeurs d’une escarmouche' },
    valeursDuSiege: { label: 'Valeurs d’un siège' },
    valeursDesAccords: { label: 'Valeurs d’un accord' },
    delaisDuContrat: { label: 'Délais d’un contrat de mercenaires' },
    eclaireursDuTour: { label: 'Éclaireurs et nouvelles d’une garnison' },
    captivite: { label: 'Captivité et rançon' },
    scorbut: { label: 'Scorbut', hint: 'La cadence du Test de contraction, et la soupe de chou fermenté qui le rend Facile' },
    hommesDuPartant: { label: 'Hommes qui suivent leur chef', hint: 'La part de ses hommes qui part avec un chef' },
    vacanceSemaines: { label: 'Poste sans chef (semaines)', hint: 'Les semaines au bout desquelles un poste sans chef en reçoit un' },
    valeursDeLaPoursuite: { label: 'Distances et DR de la poursuite', hint: 'Les Distances de départ, celle qui sème, et les DR qui pèsent sur la course' },
    allongeDuSaut: { label: 'Allonge du saut', hint: 'Ce qu’un Test réussi, puis chaque DR, ajoute au saut sans Test' },
    paliersDuGuet: { label: 'Paliers du Guet', hint: 'Les parts de son complet où la présence d’un Guet change' },
    seuilsDeQualite: { label: 'Seuils du D10', hint: 'Le plus haut D10 de chaque rang de qualité, du plus bas au plus haut' },
    evolutionJours: { label: 'Évolution d’un Contact (jours)', hint: 'Les jours d’une évolution à la suivante' },
    travauxParSemaine: { label: 'Travaux rapides par semaine', hint: 'Combien de fois son Statut un engagé reçoit chaque semaine' },
    sortsDuGrimoire: { label: 'Sorts d’un grimoire', hint: 'Combien de Sorts un grimoire contient' },
    nuitALAuberge: { label: 'Nuit à l’auberge', hint: 'Ce que la qualité change au prix et au risque, et les lits et le prix de chaque chambre' },
    metresParPoint: { label: 'Mètres par point de Mouvement', hint: 'Ce qu’un point de Mouvement fait parcourir en un tour' },
    beneficeDeSurincantation: { label: 'Bénéfice de Surincantation', hint: 'Ce que coûte un bénéfice sans table, et ce qu’il ajoute à une Bénédiction' },
    roundsDeRetenue: { label: 'Durée de la retenue (Rounds)', hint: 'Le Round en cours compris, quand rien ne la prolonge' },
    enduranceDeLaFaim: { label: 'Endurance perdue de faim', hint: 'Ce que perd pour toujours un affamé tombé à 0 Blessure' },
    joursEntreEvenements: { label: 'Jours entre deux événements' },
    heuresAvantLEvenement: { label: 'Heures avant l’événement', hint: 'Comptées depuis l’arrivée au port' },
    completerUneCarriere: { label: 'Pour compléter un Niveau' },
    pxDUnTrait: { label: 'Prix d’un Trait (PX)' },
    avantageInitial: { label: 'Avantages au début du combat', hint: 'Ce que chaque circonstance donne à la réserve du camp qui en profite' },
    alluresDeVoyage: { label: 'Allures de voyage', hint: 'La vitesse d’une bête à chaque allure, et les heures qu’elle la tient' },
    creationDUnPersonnage: { label: 'Valeurs de la création', hint: 'Ce que rapporte un tirage gardé, et ce qui se répartit, dans chaque édition' },
    roundsDuRapprochement: { label: 'Rounds avant le contact', hint: 'Ceux qu’il faut aux bateaux pour se réunir, à compter du début du combat' },
    drDeChute: { label: 'Chute à partir de (DR)', hint: 'Un Test d’Escalade raté à ce DR ou pire fait tomber' },
    planchesDAbordage: { label: 'Planches d’abordage' },
    habitsDesVoix: { label: 'Figurants du conseil', hint: 'La carrière sous laquelle une page montre chaque voix' },
    passage: { label: 'Passage étroit', hint: 'Les Tailles qui y tiennent et ce qu’y subit chaque occupant, lus sur les cases des terrains qui désignent la règle' },
    acteReconnu: { label: 'Acte reconnu', hint: 'Ce que rend un acte où le héros suit sa Motivation' },
    faveurDuPacte: { label: 'Faveur du Sombre Pacte', hint: 'Ce qu’un Sombre Pacte sur ces Compétences donne et coûte aux personnages de ces Groupes' },
    geste: { label: 'Geste en combat', hint: 'Ce que tout combattant peut faire à son Tour, sous sa condition' },
    pieges: { label: 'Pièges', hint: 'Ceux qu’un piégeur pose avant la bataille, ce qui les fait voir et ce qu’ils font' },
    acteRuineux: { label: 'Acte ruineux', hint: 'Ce que le joueur peut prendre de plus, et sa Corruption, quand la Motivation est ruineuse' },
    reparation: { label: 'Réparation par un héros (arme)', hint: 'Ce qu’il faut à un héros pour réparer lui-même une arme ; vide : aucun héros ne la répare' },
    travauxSurStructure: { label: 'Réparer une Structure', hint: 'Le Test du Métier de sa matière, au calme et dans le feu du combat, et ce qu’il rend' },
    contactDeLAllie: { label: 'Contact de l’allié', hint: 'Toucher un allié en combat demande le Test, sans opposition' },
    contactPar: { label: 'Contact par', hint: 'Les autres Compétences avec lesquelles toucher la cible d’un Sort' },
    gains: { label: 'Points de Corruption gagnés', hint: 'Par influence, à l’échec du Test d’Exposition et selon le DR de sa réussite' },
    allure: { label: 'Allure du Mouvement', hint: 'Course : le Mouvement du tour couvre sans Test la distance de Course de la table ; vide : celle de la Marche' },
    avantLeTir: { label: 'Seulement avant le tir', hint: 'Vrai : seul un déplacement parcouru avant le tir le gêne ; vide : tout déplacement du même Round' },
    perdueATout: { label: 'Visée perdue à tout geste', hint: 'Vrai : se déplacer, se défendre ou tout autre geste, même gratuit, gâche la visée ; vide : seule une autre Action la gâche' },
    cibleRetenue: { label: 'Visée sur une cible', hint: 'Vrai : la visée se prend contre un adversaire en vue et ne vaut que contre lui ; vide : elle vaut pour le prochain tir' },
    defenseRenoncable: { label: 'Défense renonçable', hint: 'Vrai : qui peut s’opposer à une attaque peut y renoncer, et compte alors sans défense ; vide : il se défend toujours' },
  },
  {
    codex: { keys: ['regles'] },
    edit: { dataset: 'regles' },
  },
  {
    exiges: ['desc', 'source'],
    variantes: VARIANT_RESOLVED_FIELDS,
    nullables: ['drParNiveau', 'copieDeSort'],
    affinerEntree: (entree) => entree.superRefine((regle, ctx) => {
      const duStatut = (regle.variantOf ?? regle.id) === REGLE_DU_STATUT;
      if (regle.opinionsExtremes && !duStatut) ctx.addIssue({ code: 'custom', path: ['opinionsExtremes'], message: `\`opinionsExtremes\` ne se lit que sur la règle « ${REGLE_DU_STATUT} ».` });
      for (const [i, r] of ((regle.rangees ?? []) as readonly z.output<typeof rangeeSchema>[]).entries()) {
        if (duStatut && !r.skills) ctx.addIssue({ code: 'custom', path: ['rangees', i, 'skills'], message: `rangée « ${r.id} » : une rangée du Statut nomme ses Compétences.` });
        for (const champ of duStatut ? [] : ['skills', 'when', 'mendicite'] as const)
          if (r[champ] !== undefined) ctx.addIssue({ code: 'custom', path: ['rangees', i, champ], message: `rangée « ${r.id} » : \`${champ}\` ne se lit que sur la règle « ${REGLE_DU_STATUT} ».` });
        if (regle.opinionsExtremes && r.value === undefined) ctx.addIssue({ code: 'custom', path: ['rangees', i, 'value'], message: `rangée « ${r.id} » : \`opinionsExtremes\` ne modifie qu’une \`valeur\`.` });
      }
      if ((regle.exclusDeCorruption === undefined) === (regle.motifExclusionDeCorruption === undefined)) return;
      ctx.addIssue({
        code: 'custom',
        path: [regle.motifExclusionDeCorruption === undefined ? 'motifExclusionDeCorruption' : 'exclusDeCorruption'],
        message: 'L’exclusion de Corruption personnelle exige les profils exclus et le motif maison.',
      });
    }),
    /** Une règle qui n'est qu'une ligne ou une case de table adresse le TABLEAU ENTIER :
     *  `user-doctrine-regle-ligne-de-tableau-adresse-le-tableau-entier`. */
    fragmentsAdmis: ['blocs'],
    /** Un registre de RENVOIS au livre, sans prose : #1887. */
    porteursDeProse: ['descRef'],
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

