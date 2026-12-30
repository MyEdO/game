/**
 * MÉCANIQUE de la grammaire de document (#1466 L1a) — l'algèbre exécutable portée en donnée :
 * `GameOp`, `Condition`, `FlowTest`, `EffectOp`, `Flow`, `TriggeredEffect`, et les entrées de
 * table qui embarquent des ops (voyage, critiques de coque). Le registre `OP_DEFS` type le payload
 * op par op et porte la sortie TypeScript.
 */
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { nommerChamps, nommerNoeud, metaDesChamps, variante } from '../meta';
import { z } from 'zod';
import { tableTotale } from '../../../../lib/tableTotale';
import { contexteDeTestSchema, effetDurableSchema, polariteSchema, enumNomme, symptomSeveritySchema } from '../valeurs/enums';
import { OBJETS_DU_PROJET } from '../valeurs/objets';
import { magieDeLArmeSchema, matiereViseeSchema } from '../valeurs/armure';
import { cibleEtendueSchema, deDuParse, ouReserve, plageSchema, spellDurationSchema, perSLSchema } from '../valeurs/plages';
import { deDeTirageSchema, tirageSchema } from '../valeurs/des';
import { difficultySchema } from '../valeurs/difficulte';
import { formulaSchema, formuleSansTirageSchema } from '../valeurs/formules';
import { ecartsDeCouverture } from '../ecarts-de-couverture';
import { maisonSchema, sourceRefSchema } from '../valeurs/source';
import { reachSchema } from '../valeurs/armes';
import { hitLocationSchema } from '../valeurs/armure';
import { geoleSchema } from '../justice';
import { champsDeCible, cibleUnique, CIBLE_UNIQUE, META_DE_CIBLE } from '../cibleDesignee';
import { champsDeLArmeInvoquee, controleDeLaFormeInvoquee, metaDeLArmeInvoquee } from './armeInvoquee';
import { controlerSousPortee, ouvrirPortees } from '../collection-cle';
import { listeSansCle } from '../liste-sans-cle';
import { marquerProduit } from '../interne/produits';
import { structureDuDomaine } from '../interne/domaine';
import { entreeDe } from '../../catalogue/catalogue';
import type { Catalogue } from '../../catalogue/catalogue';
import { issueDeTable } from '../../catalogue/effectTables';
import { estOpDuMonde } from '../../../../engine/famillesDOps';
import { formatDice, totalDuDe } from '../../../../engine/dice';
import type { DiceSpec } from '../../../../engine/dice';
import { facesDuDe } from '../../../../engine/tables';
import { flowHasTest } from '../../../../engine/flowCore';
import type { Flow } from '../../../../engine/flowCore';
import { traitInstanceSchema } from '../reference';
import { affinerAvecCatalogues, idDe, messageDeFormes, ref, refs, refOuSpec } from '../ref';
import type { RegimeDePorteur } from '../ref';
import {
  CHAMPS_D_ECHEANCE,
  ECHEANCE_UNIQUE,
  META_D_ECHEANCE,
  champsDuModExecute,
  modDAttributPassifSchema,
  modDeMouvementPassifSchema,
  uneSeuleEcheance,
} from '../modsDuPorteur';
import { nombreDHommesSchema, troupeDeCreaturesSchema } from '../effectif';
import { CIBLE_D_APPARTENANCE, RACINE_D_APPARENCE } from '../sousListes';
import { META_PROSE, proseAdressable } from '../prose';
import {
  testDeSceneSansVoiesSchema,
  testFixeDEquipageSchema,
  flowTestSchema,
  nommerCeQueTesteLeJet,
  designeUneVoie,
  decisionDuTestSchema,
  stakeRefSchema,
  champsDuDRAjoute,
  metaDuDRAjoute,
  inversionPassiveSchema,
  flowTestDeSceneSchema,
  flowTestDuMondeSchema,
  flowTestAVoiesSchema,
  flowTestAJeteurSchema,
  noeudTest,
} from './tests';
import {
  nomDOpRollTable,
  nombreOuPecheSchema,
  brancheDeRollTable,
  diagnosticsDeCharge,
  champDEcheanceEnPenitences,
  metaDEcheanceEnPenitences,
  champDuDebutDAventure,
  metaDuDebutDAventure,
  refusDuDRPerduAuRound,
  refuserLesDes,
  refuserLesLecturesDuDR,
  coutDuGesteOffertSchema,
  termeDuRetraitSchema,
  META_DE_DUREE_D_OBJET,
  declarerPayload,
  corpsDAura,
  ciblesDAura,
  reserve,
  metaDAura,
  exigerUnePorteeDAura,
  montantSchema,
  formuleParDRSchema,
  sujetDuJetSchema,
  contreQuiSeTesterSchema,
  zoneShapeSchema,
  dimensionAuDRSchema,
  franchissementDeZoneSchema,
  armourBypassSchema,
  PayloadDeclare,
  ChampAChoixDeclare,
  ChampReserveDeclare,
  jetSchema,
  opJaugeDe,
  porteeDeCotisationSchema,
  cleRefuseeDuModPassif,
  suspensionDeTalentsPassiveSchema,
  coutDuChoixSchema,
  REGIMES_DES_LISTES,
  refuserLaRangeeInconnue,
  nomDOpGrantWeapon,
  groupeDeLEffetSchema,
  META_DU_GROUPE_DE_L_EFFET,
} from './valeursDOp';
import type { LiensChampsDOps, CoutDuChoix } from './valeursDOp';
import { conditionSchema, conditionAuxKinds, conditionSurLaVue, cibleDeFeuilleSchema, conditionDe } from './conditions';
import {
  KINDS_DU_TANT_QUE,
  REGIMES_DES_HEROS_VISES,
  DUREE_DE_LA_SOURCE,
  REGIMES_DES_EFFETS_DECLENCHES,
  QUANTITES,
  TEMOINS_DE_L_EVENEMENT,
  CIBLES_DU_SORT,
  SUSPENSIONS_PASSIVES,
  REGIMES_DE_SCENE,
  REGIMES_DU_MONDE,
  VOIES_DU_TEST,
  JETEUR_DU_TEST,
  PAR_ADVERSAIRE_ENGAGE,
  REPETITIONS,
  REPARTITIONS,
  CHOIX_DE_LA_CIBLE,
  CONDITIONS_RESERVEES,
  CLASSES_RESTREINTES,
  MALADIE_DU_SYMPTOME,
} from './regimes';
import { effetsDArmeDe, REGIMES_DU_WALKER, refuserCeQuUnPassifNeGardePas, REGIMES_DU_CONTRECOUP } from './familles';
import { DECLARATIONS_D_OPS } from './declarationsDOps';
import type { LienRecursif } from './conditions';
import type {
  GameOpAuteur,
  GameOpDesHerosVisesAuteur,
  PassifAuteur,
  FlowAuteur,
  FlowDeSceneAuteur,
  EffetDeclencheAuteur,
  EffetDeclencheDUnEffetActifAuteur,
  GameOpDeSceneAuteur,
  EffetDeclencheAuPeche,
  TestDeFluxLePlusLarge,
  SchemaDEffetDeclencheAuteur,
} from './typesDesOps';
import { REGIMES_DE_L_AURA } from './typesDesOps';
import type { ChampAChoix, ChampReserve, Regimes, OpsRefusees } from './regimes';
import {
  REGIMES_D_UNE_RANGEE_DU_NAVIRE,
  CLASSES_DES_RANGEES,
  JAUGE_DE_L_EFFET,
  feuilleAuPeche,
  payloadStrict,
  payloadAuPeche,
  controlerLaCibleDeLaFeuille,
  OPS_A_QUANTITE_FIGEE,
  unionDesOps,
  payloadFige,
  estDeLaFamille,
  arbreDeFlow,
  effetDeclencheSur,
  controlerLaJaugeDeLaCoque,
  FAMILLES,
} from './fabrique';
import type { CatalogueDePayloads, NoeudsDe, FamilleMecanique } from './fabrique';
import { OP_LABEL, REGIMES_DES_NOEUDS, regimesDuNoeud } from './libellesDesOps';
import { cibleDeRoleSchema, cibleDeVolontairesSchema, crewTargetSchema, DU_CRITIQUE_DE_COQUE } from './declencheurs';
import type { FormePassive } from './familles';

/** Ce que retient le bord d'une zone de scène : qui veut entrer, et sous `deuxSens` qui veut sortir. LDB 48 l.387-393 */
export const barriereDeSceneSchema = structureDuDomaine(nommerChamps(z.strictObject({
  deuxSens: z.literal(true).optional(),
  test: z.lazy(() => testDeSceneSansVoiesSchema).optional(),
  reussite: z.lazy(() => executeesDe()).optional(),
  echec: z.lazy(() => executeesDe()).optional(),
}).refine((b) => (b.reussite === undefined && b.echec === undefined) || b.test !== undefined, { path: ['test'], message: '« reussite » et « echec » sont les branches du Test de la barrière : écrire « test ».' }), {
  deuxSens: { label: "retient aussi qui veut sortir" }, test: { label: "Test pour la franchir", hint: "Vide : infranchissable" }, reussite: { label: "si le Test réussit" }, echec: { label: "si le Test échoue", hint: "Il n’est pas passé" },
}),
  { raison: 'la barrière d’une zone de scène : la scène seule la compose', ticket: 6255 });

/** Une op lue pour ses renvois de table : `rollTable` à table référencée, ou à rangées en ligne. */
type OpARenvois = { op: string; table?: { id: string }; entries?: readonly { ops: readonly OpARenvois[] }[] };
/** Les tables que renvoient les `rollTable` des ops `ops`, rangées en ligne comprises. */
const renvoisDesOps = (ops: readonly OpARenvois[]): string[] =>
  ops.flatMap((o) => (o.op !== 'rollTable' ? [] : o.table ? [o.table.id] : renvoisDesOps((o.entries ?? []).flatMap((r) => r.ops))));
/** Le tirage de la table `depart` ne finit-il jamais ? Une table finit quand l'une de ses rangées ne renvoie (`rollTable`)
 *  qu'à des tables qui finissent, une rangée sans renvoi comprise ; une relance sur la table même finit donc dès qu'une
 *  autre rangée s'arrête. Le tirage ne finit pas quand une table qu'il atteint ne finit pas ; une table absente, que la
 *  référence refuse, n'en décide pas. #6551 */
function neFinitPas(depart: string, cat: Catalogue): boolean {
  const atteintes = new Map<string, string[][]>();
  const pile = [depart];
  while (pile.length) {
    const id = pile.pop()!;
    if (atteintes.has(id)) continue;
    const table = entreeDe('effectTables', id, cat);
    const rangees = table ? table.entries.map((r) => renvoisDesOps(r.ops as readonly OpARenvois[])) : [[]];
    atteintes.set(id, rangees);
    pile.push(...rangees.flat());
  }
  const finissent = new Set<string>();
  for (let change = true; change;) {
    change = false;
    for (const [id, rangees] of atteintes) {
      if (!finissent.has(id) && rangees.some((renvois) => renvois.every((cible) => finissent.has(cible)))) {
        finissent.add(id);
        change = true;
      }
    }
  }
  return [...atteintes.keys()].some((id) => !finissent.has(id));
}

/** Ce que le DR du Test ajoute au dé d'un tirage : l'ampleur d'un DR négatif, ou le DR signé. RM 48 l.433 */
const drAjouteSchema = enumNomme({ negatif: 'l’ampleur d’un DR négatif', signe: 'le DR, en plus ou en moins' });

const tableDeTirageReferencee = nommerChamps(affinerAvecCatalogues(z.strictObject({
  ...nomDOpRollTable,
  mod: z.number().optional(),
  drAjoute: drAjouteSchema.optional(),
  extraRollsPerStep: z.number().optional(),
  table: ref('table'),
  memoriser: enumNomme({ destinee: 'Destinée', marque: 'Marque arcanique' }).optional(),
  /** Le dé tombé se divise, arrondi au supérieur, avant le modificateur. ADE II 04 l.293 */
  diviseur: z.number().int().min(2).optional(),
  sansMunitions: z.literal(true).optional(),
  /** Les objets que donne le tirage arrivent non identifiés. ADE II 04 l.41, l.154 */
  nonIdentifie: z.literal(true).optional(),
  /** La rangée jouée sans dé, que choisit celui qui tire. VDM 03 l.491, l.493 */
  rangee: z.string().min(1).optional(),
  /** Les modificateurs de Test de la rangée `rangee` au signe contraire, à la place de ceux qu'elle a posés. VDM 03 l.485 */
  inverse: z.literal(true).optional(),
  /** VDM 12 l.297 */
  differentes: z.number().int().min(2).optional(),
  /** Un tirage tombé sur l'une des `rangees` se rejoue une fois, son modificateur augmenté de `mod`, ADE II 04 l.112 ; ou
   *  `auChoix` : qui le subit peut rejouer tout tirage une fois, le second tient, DSLF 022 l.5 */
  relance: z.union([
    nommerNoeud(nommerChamps(z.strictObject({ rangees: z.array(z.string()).min(1), mod: z.number() }), { rangees: { label: 'rangées relancées', texte: { regime: 'technique' } }, mod: { label: 'modificateur ajouté' } }), { label: 'sur des rangées' }),
    nommerNoeud(nommerChamps(z.strictObject({ auChoix: z.literal(true) }), { auChoix: { label: 'au choix' } }), { label: 'au choix' }),
  ]).optional(),
}), (lire) => {
  const catalogue = lire.catalogueLu('table');
  return (o, ctx) => {
    const table = entreeDe('effectTables', o.table.id, catalogue());
    if (!table) return;
    if (table.kind !== 'tiree' && o.rangee === undefined) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: '« rollTable » ne tire que d’une table au dé : une table lue par une valeur veut sa rangée (`rangee`).',
    });
    // #5650
    if (table.nature !== 'deterioration' && table.entries.some((r) => (r.consequence !== undefined && !(o.memoriser === 'marque' && r.consequence.kind === 'test')) || r.ops.some(estOpDuMonde))) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: '« rollTable » ne joue que les opérations de ses rangées : cette table porte une op du monde ou une conséquence autre que le Test d’une Marque.',
    });
    if (neFinitPas(o.table.id, catalogue())) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: '« rollTable » renvoie à une table dont aucune rangée n’arrête les renvois : le tirage ne finirait pas.',
    });
    if (o.memoriser === 'destinee' && !issueDeTable(table)) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: 'La mémorisation exige une table avec un enjeu et des rangées identifiées.',
    });
    if (o.memoriser === 'marque' && table.entries.some((r) => r.id === undefined || r.label === undefined)) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: 'Une Marque se retient d’une table aux rangées identifiées et nommées.',
    });
    if (o.rangee !== undefined && o.rangee !== ARG_TEMPLATE) refuserLaRangeeInconnue(o.rangee, catalogue(), ctx);
    if (o.inverse && o.rangee === undefined) ctx.addIssue({ code: 'custom', path: ['inverse'], message: '« inverse » se joue sur la rangée choisie (`rangee`).' });
    if (o.relance && 'rangees' in o.relance && !issueDeTable(table)) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: 'La relance exige une table avec un enjeu et des rangées identifiées.',
    });
    for (const [i, id] of (o.relance && 'rangees' in o.relance ? o.relance.rangees : []).entries()) if (!table.entries.some((r) => r.id === id)) ctx.addIssue({
      code: 'custom', path: ['relance', 'rangees', i], message: `La table « ${o.table.id} » n’a pas de rangée « ${id} ».`,
    });
  };
}), {
  op: { label: 'opération' },
  mod: { label: 'modificateur' },
  drAjoute: { label: 'DR ajouté au dé' },
  extraRollsPerStep: { label: 'jets supplémentaires par cran' },
  table: { label: 'table', texte: { regime: 'technique' } },
  memoriser: { label: 'Mémoriser le résultat' },
  diviseur: { label: 'diviseur du dé' },
  sansMunitions: { label: 'Sans les munitions' },
  nonIdentifie: { label: 'objets non identifiés' },
  differentes: { label: 'rangées différentes', hint: 'Le nombre de tirages, chacun sur une autre rangée' }, rangee: { label: 'rangée choisie', texte: { regime: 'technique' } },
  inverse: { label: 'au signe contraire' },
  relance: { label: 'relance' },
});

/** Refuse les rangées en ligne qui ne couvrent pas d'un seul tenant leur dé, décalé de `mod` ; les DR négatifs ajoutés
 *  (`drAjoute`) et le Péché portent la dernière au-delà de ses faces. */
const exigerLaCouvertureDuDe = ({ die, mod: modifie = 0, drAjoute, entries }: { die: DiceSpec; mod?: z.output<typeof nombreOuPecheSchema>; drAjoute?: z.infer<typeof drAjouteSchema>; entries: { min: number; max: number }[] }, ctx: z.RefinementCtx): void => {
  const de = deDuParse({ die });
  if (!de) return;
  const mod = typeof modifie === 'number' ? modifie : 0;
  const faces = facesDuDe(de) + mod;
  const ecarts = ecartsDeCouverture(entries, totalDuDe(de, de.n) + mod, drAjoute === 'negatif' || typeof modifie !== 'number' ? Math.max(faces, ...entries.map((r) => r.max)) : faces, (r) => `la rangée ${r.min}–${r.max}`);
  if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `Les rangées ne couvrent pas le ${formatDice(die)} d'un seul tenant : ${ecarts.join(' ; ')}.` });
};

/** L'op `rollTable`, ses rangées en ligne d'ops `opDeRangee`. */
export const rollTableDe = <O,>(opDeRangee: z.ZodType<O>) => z.union([
    marquerProduit(nommerChamps(z.strictObject({
      ...nomDOpRollTable,
      die: deDeTirageSchema,
      mod: nombreOuPecheSchema.optional(),
      drAjoute: drAjouteSchema.optional(),
      extraRollsPerStep: z.number().optional(),
      entries: z.array(marquerProduit(nommerChamps(z.strictObject({ min: z.number(), max: z.number(), ops: executeesDe(opDeRangee) }), { min: { label: "minimum" }, max: { label: "maximum" }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'rollTable.entries[]')),
    }).superRefine(exigerLaCouvertureDuDe), { op: { label: "opération"  }, die: { label: "dé de tirage" , texte: { regime: "technique"} }, mod: { label: "modificateur" }, drAjoute: { label: "DR ajouté au dé" }, extraRollsPerStep: { label: "jets supplémentaires par cran" }, entries: { label: "rangées" } }), 'declarationsDOpsRecursives', 'rollTable.inline'),
    tableDeTirageReferencee,
  ], {
    error: (iss) => brancheDeRollTable(iss.input) === undefined
      ? 'table EXCLUSIVE : « entries » (rangées inline) OU « table » (tables.json) — exactement une des deux.'
      : messageDeFormes(iss),
  }).register(diagnosticsDeCharge, { branche: brancheDeRollTable });

/** L'op `effetsDeclenches`, ses effets déclenchés `declenche`. */
const effetsDeclenchesDe = <D,>(declenche: z.ZodType<D>) => marquerProduit(nommerChamps(z.strictObject({ op: z.literal('effetsDeclenches'), effects: z.array(declenche).min(1), effet: effetDurableSchema.optional(), commeLEffet: effetDurableSchema.optional(), durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional(), jusquALaFinDuTourDuPorteur: z.literal(true).optional(), sansEcheance: z.literal(true).optional(), degatsParRound: z.number().int().min(1).optional(), ...champDEcheanceEnPenitences, ...champsDuModExecute })
  .refine((o) => [o.durationRounds, o.durationHours, o.jusquALaFinDuTourDuPorteur, o.sansEcheance, o.penitences, o.pourLaProchaineAventure].filter((e) => e !== undefined).length <= 1, { path: ['sansEcheance'], message: 'Des effets déclenchés portent une seule échéance.' }), { op: { label: "opération" }, effects: { label: "effets déclenchés" }, effet: { label: "effet durable" }, commeLEffet: { label: "au Sort et à l’échéance de" }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, jusquALaFinDuTourDuPorteur: { label: "Jusqu’à la fin du Tour du porteur" }, sansEcheance: { label: "jusqu’à ce qu’on les lève" }, degatsParRound: { label: "Dégâts de plus à chaque Round écoulé" }, ...metaDEcheanceEnPenitences, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }), 'declarationsDOpsRecursives', 'effetsDeclenches');

/** L'op `delayed`, ses ops différées `opsDifferees`, programmées en feuille de scène (`scheduleDelayedOps`) ; `interruptible` : ce qui
 *  les perd (`ScheduledEffect.interruptible`), `soin`, un combat, une Blessure ou un départ, du lanceur ou de la cible, ou
 *  `priere`, un combat, un départ, ou une Blessure, une autre Action ou l'incapacité d'agir du seul lanceur. LDB 43 l.20, l.97 */
const delayedDe = <O,>(opsDifferees: z.ZodType<O>) => marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('delayed'),
    afterRounds: formulaSchema.optional(),
    afterMinutes: formulaSchema.optional(),
    afterHours: formulaSchema.optional(),
    afterDays: formulaSchema.optional(),
    forRounds: formulaSchema.optional(),
    forMinutes: formulaSchema.optional(),
    forHours: formulaSchema.optional(),
    forDays: formulaSchema.optional(),
    interruptible: enumNomme({ priere: 'Une prière', soin: 'Un soin au repos' }).optional(),
    ops: executeesDe(opsDifferees),
  }), { op: { label: "opération"  }, afterRounds: { label: "délai en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, afterMinutes: { label: "délai en minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, afterHours: { label: "délai en heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, afterDays: { label: "délai en jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, forRounds: { label: "durée en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, forMinutes: { label: "durée en minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, forHours: { label: "durée en heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, forDays: { label: "durée en jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, interruptible: { label: "ce que l’interruption perd" }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'delayed');

/** Les charges dont le schéma appelle une racine mécanique. Le lien est fermé à la famille générale. */
const declarationsDOpsRecursives = <O, V, P, F, D, FS, DA>(liens: LiensChampsDOps<O, V, P, F, D, FS, DA>) => ({
  aggravateSymptom: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('aggravateSymptom'),
    disease: ref('maladie').optional(),
    symptom: ref('symptome'),
    gravite: symptomSeveritySchema,
    sinon: executeesDe(liens.op()).optional(),
  }), { op: { label: "opération"  }, disease: { label: "maladie", hint: "Absente : la maladie qui porte le symptôme", texte: { regime: "technique"} }, symptom: { label: "symptôme" , texte: { regime: "technique"} }, gravite: { label: "gravité"  }, sinon: { label: "sinon" } }), 'declarationsDOpsRecursives', 'aggravateSymptom'),
  attenuateSymptom: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('attenuateSymptom'),
    disease: ref('maladie'),
    symptom: ref('symptome'),
    sinon: executeesDe(liens.op()).optional(),
  }), { op: { label: "opération"  }, disease: { label: "maladie", texte: { regime: "technique"} }, symptom: { label: "symptôme" , texte: { regime: "technique"} }, sinon: { label: "sinon" } }), 'declarationsDOpsRecursives', 'attenuateSymptom'),
  /** `infestation` — MDG 15 l.144, l.148 ; MDG 14 l.98-104 */
  infestation: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('infestation'),
    test: z.lazy(() => testFixeDEquipageSchema),
    ...cibleEtendueSchema.shape,
    chaqueNuit: liens.flowJoueEnScene(),
    /** MDG 15 l.144, l.148 */
    surDRNegatif: liens.flowJoueEnScene().optional(),
  }), { op: { label: "opération"  }, test: { label: "Test d’équipage" }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }), chaqueNuit: { label: "chaque nuit" }, surDRNegatif: { label: "sur une étape à DR négatif" } }), 'declarationsDOpsRecursives', 'infestation'),
  /** `combatEnMer` — MDG 15 l.135, l.137, l.145 */
  combatEnMer: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('combatEnMer'),
    adversaire: ref('creature', {
      count: nombreDHommesSchema,
      optionals: nommerNoeud(listeSansCle(z.array(traitInstanceSchema).min(1)).optional(), { nom: 'Traits facultatifs' }),
    }),
    repousseAPct: z.number().int().min(1).max(99).optional(),
    victoire: liens.flowJoueEnScene().optional(),
  }), { op: { label: "opération"  }, adversaire: { label: "adversaire" }, repousseAPct: { label: "repoussé à (% des Blessures)" }, victoire: { label: "sur la victoire" } }), 'declarationsDOpsRecursives', 'combatEnMer'),
  /** Le groupe fuit `nombre` poursuivants à pied sur la route du trajet terrestre en cours (`startGroundPursuit`) ; ceux
   *  qu'ils rattrapent tombent dans l'embuscade de la route, à défaut `rattrape` se joue à chacun, son porteur. LSS 35 l.77 ; LDB 15 l.88-94 */
  poursuiteDeRoute: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('poursuiteDeRoute'),
    distance: z.number().int().min(1),
    parDR: perSLSchema.optional(),
    skill: refOuSpec('skill'),
    poursuivants: ref('creature', { count: nommerNoeud(z.number().int().min(1), { nom: 'effectif' }) }),
    rattrape: liens.flowJoueEnScene(),
  }), { op: { label: "opération" }, distance: { label: "Distance de départ" }, parDR: { label: "Distance par DR" }, skill: { label: "Compétence de la course" }, poursuivants: { label: "poursuivants" }, rattrape: { label: "à chaque rattrapé, sans embuscade sur la route" } }), 'declarationsDOpsRecursives', 'poursuiteDeRoute'),
  /** Chacun des héros visés jette son Test étendu, sans aide ni renoncement ; sur une Maladresse il subit `maladresse` et recommence
   *  de zéro. Au bout de `tentativesMax` Rounds, il échoue : le Test du dernier joué, `echec` se joue une fois, sur le premier à avoir échoué.
   *  DSLF 113 l.54 ; LRC 093 l.61 */
  testEtenduDeChacun: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('testEtenduDeChacun'),
    ...jetSchema.shape,
    difficulty: difficultySchema,
    label: z.string(),
    ...cibleEtendueSchema.shape,
    stake: stakeRefSchema,
    maladresse: executeesDe(liens.opDesHerosVises()),
    tentativesMax: z.number().int().min(1).optional(),
    echec: executeesDe(liens.opDesHerosVises()).optional(),
  }).superRefine(nommerCeQueTesteLeJet).refine((o) => !o.tentativesMax === !o.echec, { path: ['echec'], message: 'Un nombre de Rounds au plus et ce que coûte l’échec se disent ensemble.' }), { op: { label: "opération" }, ...metaDesChamps(jetSchema, { exigees: true }), difficulty: { label: "Difficulté" }, label: { label: "libellé", texte: { regime: "designation" } }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }), stake: { label: "enjeu" }, maladresse: { label: "à la Maladresse" }, tentativesMax: { label: "Rounds au plus", hint: "Vide : chacun jette jusqu’à réussir" }, echec: { label: "si l’un échoue" } }), 'declarationsDOpsRecursives', 'testEtenduDeChacun'),
  /** `navireHostile` — MDG 15 l.141, l.147 ; `tributLivre` : MDG 14 l.170 */
  navireHostile: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('navireHostile'),
    navire: ref('vehicle'),
    crew: troupeDeCreaturesSchema,
    chef: ref('creature').optional(),
    grandsCanons: z.number().int().min(1).optional(),
    exigence: z.literal('fouille').optional(),
    tributLivre: liens.flowJoueEnScene().optional(),
  }), { op: { label: "opération"  }, navire: { label: "navire" , texte: { regime: "technique"} }, crew: { label: "équipage" }, chef: { label: "chef" , texte: { regime: "technique"} }, grandsCanons: { label: "grands canons" }, exigence: { label: "exigence" }, tributLivre: { label: "sur le tribut livré" } }), 'declarationsDOpsRecursives', 'navireHostile'),
  /** LDB 09 l.475 ; CRB 028 l.212 ; une durée propre, sans gueule de bois : DSLF 113 l.55 ; `ivre` : CRB 031 l.89, l.98 ; `reussi` : CRB 028 l.212-214 ; `boissons` : LSS 42 l.52-73 ; `table`, tirée à la place du
   *  Tableau d'Ivresse : HEPG 09 l.139 */
  intoxicate: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('intoxicate'),
    tantQuIvre: executeesDe(liens.op()).optional(),
    ivre: z.literal(true).optional(),
    table: ref('table', undefined, 'tiree').optional(),
    reussi: z.literal(true).optional(),
    boissons: refs('quality', { min: 1 }).optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    ...champDuDebutDAventure,
  }).refine((o) => !o.reussi || (o.durationMinutes === undefined && o.durationHours === undefined), { message: 'un verre réussi n’a pas de durée propre' })
    .refine((o) => !(o.ivre && o.reussi), { message: 'un Ivre d’emblée (`ivre`) ne suit aucun Test d’alcool (`reussi`)', path: ['reussi'] }), { op: { label: "opération"  }, tantQuIvre: { label: "tant qu’ivre" }, table: { label: "tableau tiré", hint: "Absent : le Tableau d’Ivresse", texte: { regime: "technique" } }, ivre: { label: "Ivre d’emblée, sans Test d’alcool" }, ...metaDuDebutDAventure, reussi: { label: "verre bu au Test d’alcool réussi" }, boissons: { label: "particularités de la boisson", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, durationMinutes: { label: "durée en minutes", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }), 'declarationsDOpsRecursives', 'intoxicate'),
  transform: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('transform'),
    tag: z.string(),
    ops: executeesDe(liens.op()),
    creature: ref('creature').optional(),
  }), { op: { label: "opération"  }, tag: { label: "marque" , texte: { regime: "technique"} }, ops: { label: "opérations" }, creature: { label: "forme transformée" , texte: { regime: "technique"} } }), 'declarationsDOpsRecursives', 'transform'),
  /** Table en ligne ou référencée. Une table référencée dont l'enjeu et toutes les rangées sont identifiés passe par la porte. */
  rollTable: rollTableDe(liens.op()),
  perRound: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('perRound'), ops: executeesDe(liens.op()) }).superRefine(refusDuDRPerduAuRound('ops')).superRefine((v, ctx) => refuserLesDes(v.ops, ctx, 'ops')), { op: { label: "opération"  }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'perRound'),
  /** Le Flow que joue la fin d'un effet : au terme de la durée du contexte, de `durationRounds` Rounds ou de `durationHours` heures ; `effet` : l'effet
   *  durable qui le porte, que `leverLEffetDurable` lève avant ce terme, une seule pose à la fois ; `surDissipation` : à la
   *  seule Dissipation du Sort. LDB 16 l.74 ; LDB 48 l.649 */
  atExpiry: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('atExpiry'), flow: liens.flowDuWalker(), durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional(), /** LSS 55 l.57-58 */ durationDays: formulaSchema.optional(), effet: effetDurableSchema.optional(), surDissipation: z.literal(true).optional() }).refine((o) => [o.durationRounds, o.durationHours, o.durationDays, o.surDissipation].filter((e) => e !== undefined).length <= 1, { path: ['durationRounds'], message: 'Une fin porte une seule échéance, celle de dissipation aucune.' }).superRefine((v, ctx) => refuserLesLecturesDuDR(ctx, 'flow', v.flow)), { op: { label: "opération" }, flow: { label: "à l’expiration" }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, effet: { label: "effet durable" }, surDissipation: { label: "seulement s’il est dissipé" } }), 'declarationsDOpsRecursives', 'atExpiry'),
  /** Le geste que l'effet offre à son porteur tant qu'il dure : `flow`, joué à son gré pour sa part du tour (`cout`, l'Action à
   *  défaut), sur lui-même ou sur l'adversaire (`viseUnAdversaire`) ou l'être (`viseUnEtre`) en vue qu'il choisit parmi ceux que retient `parmi`, celui-ci une fois par heure chacun, ou sur la flamme en vue du décor ou d'un porteur (`viseUneFlamme`, VDM 08 l.147) ; résolu, il ne se rejoue pas pendant
   *  `minutes`, que dure ce qu'il pose. Rien de ce qu'il pose ne survit à l'effet ; `cumul` : le Test du geste est étendu, en
   *  combat pour sa part du tour, hors combat pour ses `minutes` ; son DR s'ajoute au total que garde l'effet, et le total qui atteint `cible`, tirée à la
   *  pose, joue `atteint` et ferme le geste (RM 48 l.83) ; `effet` : l'effet durable que `leverLEffetDurable` lève ;
   *  `sequelle` : il ne s'offre qu'à qui la porte. MSRC 04 l.211 ; ZI 13 l.971 ; LDB 47 l.192 ; LDB 48 l.100 ; VDM 10 l.391 ; PDTC 27 l.234. Porté par une coque, il s'offre à son équipage, une fois par Round. MDG 02 l.204 */
  gesteOffert: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('gesteOffert'), flow: liens.flowDuWalker(), cout: coutDuGesteOffertSchema.optional(), viseUnAdversaire: z.literal(true).optional(), viseUnEtre: z.literal(true).optional(), viseUneFlamme: marquerProduit(nommerChamps(z.strictObject({ rangeM: z.number().positive(), max: z.number().positive(), feuMaxM: z.number().positive().optional() }), { rangeM: { label: 'à portée (m)' }, max: { label: 'rayon de lumière au plus (m)' }, feuMaxM: { label: 'largeur de la flamme au plus (m)', hint: 'Du décor ; vide : toute flamme' } }), 'declarationsDOpsRecursives', 'gesteOffert.viseUneFlamme').optional(), parmi: z.lazy(() => conditionSchema).optional(),
    minutes: z.number().int().positive().optional(), sansEcheance: z.literal(true).optional(), sequelle: ref('trauma').optional(),
    cumul: marquerProduit(nommerChamps(z.strictObject({ drCible: formulaSchema, atteint: liens.flowDuWalker() }), { drCible: { label: "DR à atteindre", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, atteint: { label: "une fois atteint" } }), 'declarationsDOpsRecursives', 'gesteOffert.cumul').optional(),
    durationRounds: formulaSchema.optional(), effet: effetDurableSchema.optional(),
  }).refine((o) => !(o.sansEcheance && o.durationRounds !== undefined), { path: ['durationRounds'], message: 'Un geste offert a une seule échéance.' })
    .refine((o) => [o.viseUnEtre, o.viseUnAdversaire, o.viseUneFlamme].filter(Boolean).length <= 1 && (!o.parmi || o.viseUnEtre || o.viseUnAdversaire), { path: ['parmi'], message: 'Un geste offert vise un adversaire, un être en vue ou une flamme, et `parmi` retient ces êtres.' })
    .refine((o) => !o.cumul || (!o.viseUnAdversaire && flowHasTest(o.flow as Flow)), { path: ['cumul'], message: 'Le cumul d’un geste offert exige un Test et aucun adversaire.' }).superRefine((v, ctx) => refuserLesLecturesDuDR(ctx, 'flow', v.flow)), {
    op: { label: "opération" }, flow: { label: "geste offert" }, cout: { label: "part du tour", hint: "Vide : l’Action" },
    viseUnAdversaire: { label: "vise un adversaire", hint: "Le porteur choisit l’adversaire en vue qui le subit" }, viseUnEtre: { label: "vise un être en vue", hint: "De l’un ou l’autre camp, une fois par heure chacun" }, viseUneFlamme: { label: "vise une flamme", hint: "Du décor, ou portée, lanterne comprise" }, parmi: { label: "seulement si", hint: "Jugée sur chaque être en vue" },
    minutes: { label: "durée en minutes", hint: "Durée de ce qu’il pose, pendant laquelle il ne se rejoue pas" }, sansEcheance: { label: "à volonté", hint: "Ouvert tant que dure ce qui l’offre ; sans durée en minutes, il se rejoue aussitôt" }, sequelle: { label: "tant qu’il garde la séquelle" },
    cumul: { label: "Test étendu", hint: "Les DR de chaque geste s’ajoutent jusqu’à la cible ; avec des minutes, hors combat seulement" },
    durationRounds: META_D_ECHEANCE.durationRounds, effet: { label: "effet durable" },
  }), 'declarationsDOpsRecursives', 'gesteOffert'),
  /** Le porteur quitte le jeu jusqu'à une seule échéance : ses Rounds, ses heures, ou `jusqua` ; il revient à sa place, puis `retour` se
   *  joue sur lui. `siLanceurMort` : ce qu'il subit à la place quand la mort du lanceur le rend. VDM 06 l.405 ; VDM 07 l.273 ;
   *  VDM 09 l.384-390 */
  retirerDuJeu: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('retirerDuJeu'), durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional(), jusqua: termeDuRetraitSchema.optional(),
    retour: liens.flowDuWalker().optional(), siLanceurMort: liens.flowDuWalker().optional(),
  }).refine((o) => [o.durationRounds, o.durationHours, o.jusqua].filter((x) => x !== undefined).length === 1, { path: ['jusqua'], message: 'Un retrait du jeu a une seule échéance : ses Rounds, ses heures ou « jusqua ».' })
    .refine((o) => o.siLanceurMort === undefined || o.jusqua === 'prochaineIncantation', { path: ['siLanceurMort'], message: '« siLanceurMort » accompagne un retrait tenu jusqu’à l’incantation suivante.' }), {
    op: { label: "opération" }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: META_DE_DUREE_D_OBJET.durationHours,
    jusqua: { label: "jusqu’à" }, retour: { label: "à son retour" }, siLanceurMort: { label: "à la mort du lanceur" },
  }), 'declarationsDOpsRecursives', 'retirerDuJeu'),
  /** Le porteur joue une fois la manœuvre `manoeuvre` sans dépenser d'Avantage (`freeAttackCost`) ; l'effet s'achève avec
   *  elle, puis le Flow se joue sur lui (`jouerLaManoeuvre`). ZI 13 l.619 */
  manoeuvreOfferte: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('manoeuvreOfferte'), manoeuvre: ref('maneuver'), flow: liens.flow() }), { op: { label: "opération" }, manoeuvre: { label: "manœuvre" }, flow: { label: "après la manœuvre" } }), 'declarationsDOpsRecursives', 'manoeuvreOfferte'),
  /** Le Flow joué sur le cavalier de la monture visée, ou sur la monture du cavalier visé ; sans effet sans l'autre. VDM 11 l.263, l.376 */
  aLAutreEnSelle: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('aLAutreEnSelle'), who: enumNomme({ cavalier: 'son cavalier', monture: 'sa monture' }), flow: liens.flowDuWalker() }), { op: { label: "opération" }, who: { label: "sur qui" }, flow: { label: "effet" } }), 'declarationsDOpsRecursives', 'aLAutreEnSelle'),
  /** `detournerLeSort` — le Sort que la cible vient de réussir (`onSortAdverse`) se lance au nom de ceux que nomme `par`, au DR acquis : l'auteur
   *  sans jet (`lancerLeSortGaranti`), la cible par son incantation, perdue quand `par` ne la nomme pas ; `puis` se joue sur la cible. VDM 15 l.218-230 */
  detournerLeSort: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('detournerLeSort'), par: enumNomme({ personne: 'personne', auteur: 'l’auteur seul', lesDeux: 'l’auteur et le lanceur' }), puis: liens.flowDuWalker().optional() }), { op: { label: "opération" }, par: { label: "lancé par" }, puis: { label: "puis, sur le lanceur" } }), 'declarationsDOpsRecursives', 'detournerLeSort'),
  /** CRB 048 l.76, l.96 : `skills`, la relance ne vaut que pour un Test de ces Compétences ; PDTC 35 l.13 : `attaque`,
   *  que pour une attaque ; HEPG 09 l.158 : `psychTypes`, contre ces Traits Psychologiques seulement. LDB 41 l.64 ; CRB 066 l.101 : `surEchecSeulement`, après un échec seulement, une attaque réussie
   *  qui manque comprise. LDB 23 l.118 ; CRB 048 l.90 : `trompeuse`, le conseil d'un beau parleur, le pire de deux dés
   *  (`opReroll`). PDTC 35 l.13 ; EDOC 13 l.481 ; HEPG 09 l.158 : `cadence`, la relance se rouvre au lieu de s'éteindre ; `cout`, ce que le
   *  porteur subit après chaque relance (`payerLaRelance`). DSLF 022 l.11 : `tables`, le tirage commun qu'il garde ou relance (`relanceDeTable`).
   *  DSLF 079 l.69 : `count`, la réserve de relances ; `enVoyage`, les Tests d'Activité de voyage de la compagnie du porteur. HEPG 40 :
   *  `domains`, un jet du lancer d'un
   *  Sort de ces Domaines : sa Focalisation, son Incantation, son Imparfaite, sa Corruption, son surmenage ; `max`, ce que
   *  le porteur en garde d'une même source ; `aPorteeDeBras`, perdue hors de portée de bras de l'endroit où elle est posée.
   *  HEPG 42 l.65 : `contreLui`, offerte à qui l'attaque, sans qu'elle se consomme. */
  freeReroll: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('freeReroll'), skills: z.array(ouReserve(idDe('skill'), ARG_TEMPLATE)).min(1).optional(), attaque: z.literal(true).optional(), psychTypes: refs('psychology', { min: 1 }).optional(),
    surEchecSeulement: z.literal(true).optional(), trompeuse: z.literal(true).optional(), cadence: enumNomme({ round: 'une fois par Round', illimitee: 'à chaque Test' }).optional(), cout: liens.flow().optional(),
    domains: refs('domain', { min: 1 }).optional(), max: formuleSansTirageSchema.optional(), aPorteeDeBras: z.literal(true).optional(), contreLui: enumNomme({ distance: 'à distance' }).optional(), tables: refs('table', { min: 1, sousListe: 'tiree' }).optional(),
    count: formulaSchema.optional(), enVoyage: z.literal(true).optional(), ...champsDuModExecute,
  }).superRefine((v, ctx) => {
    if (v.cadence && v.count !== undefined) ctx.addIssue({ code: 'custom', path: ['count'], message: 'Une relance qui se rouvre à cadence ne se compte pas.' });
    if (v.cout) refuserLesLecturesDuDR(ctx, 'cout', v.cout);
    if (v.tables && (v.skills || v.attaque || v.psychTypes || v.surEchecSeulement || v.trompeuse || v.cadence || v.cout || v.count !== undefined || v.enVoyage)) ctx.addIssue({ code: 'custom', path: ['tables'], message: 'Une relance de tables ne vaut pour aucun Test : ni Compétence, ni cadence, ni coût, ni nombre.' });
  }), {
    op: { label: "opération" }, skills: { label: "Compétences relancées", texte: { regime: "technique" } }, attaque: { label: 'attaques seules' }, psychTypes: { label: "psychologies résistées", hint: "Absent : tout Test", texte: { regime: "technique" } }, surEchecSeulement: { label: 'après un échec seulement' },
    trompeuse: { label: 'trompeuse', hint: 'Deux dés, le pire gardé ; rien ne la distingue en jeu' }, cadence: { label: 'cadence', hint: 'Absente : une seule relance' }, cout: { label: 'subi après chaque relance' },
    count: { label: 'nombre de relances', hint: 'Absent : une seule' }, enVoyage: { label: 'Activités de voyage seules', hint: 'Toute la compagnie du porteur y puise' },
    tables: { label: 'tables relancées', hint: 'Tout tirage sur elles se refait une fois, le second tient ; aucun Test', texte: { regime: 'technique' } },
    contreLui: { label: 'à qui l’attaque', hint: 'Toute attaque à distance qui le manque se relance, tant que l’effet dure' }, domains: { label: 'Domaines du Sort lancé', texte: { regime: 'technique' } }, max: { label: 'relances en réserve, au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, aPorteeDeBras: { label: 'perdue en s’éloignant' },
    pourLaProchaineAventure: { label: 'pour la prochaine aventure' },
  }), 'declarationsDOpsRecursives', 'freeReroll'),
  /** Les effets déclenchés que le porteur porte pour la durée du contexte, ou jusqu'à l'échéance que l'op dit (VDM 10 l.511 ;
   *  VDM 11 l.280) ; `effet` : l'effet durable qui les porte, que `leverLEffetDurable` lève, une seule pose à la fois ;
   *  `commeLEffet` : le Sort et l'échéance de cet effet qu'il porte déjà. LRCC 23 l.245 ; DSLF 059 l.29 ; HEPG 42 l.137-139 */
  effetsDeclenches: effetsDeclenchesDe(liens.declencheDUnEffetActif()),
  /** `gardeDesCommandements` — le Test que le porteur passe avant tout geste qui trahit un commandement de la divinité du
   *  lanceur, et ce que l'échec lui coûte en plus du geste. LDB 41 l.76 ; CRB 066 l.77 */
  gardeDesCommandements: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('gardeDesCommandements'), flow: liens.flow().refine((f: unknown) => (f as { kind: string }).kind === 'test', 'la garde s’ouvre par un Test') }).superRefine((v, ctx) => refuserLesLecturesDuDR(ctx, 'flow', v.flow)), { op: { label: "opération" }, flow: { label: "avant de trahir un commandement" } }), 'declarationsDOpsRecursives', 'gardeDesCommandements'),
  /** `rayonRunique` : son rayon est autant de fois celui du genre runique de la Qualité (`runique.radiusM`, doublé sur
   *  `supportsAuRayonDouble`). LRCC 23 l.411 ; DPG 21 l.91 ; DPG 34 l.265, l.355 */
  aura: declarerPayload({
    op: z.literal('aura'), ...corpsDAura, passive: liens.passifsDAura(),
    /** DPG 34 l.407, l.413, l.419 */
    affects: enumNomme({ ...ciblesDAura, servants: 'les servants de la pièce' }).optional(),
    rayonRunique: reserve(z.number().int().positive().optional()),
    groupes: listeSansCle(z.array(ouReserve(idDe('groupe', CIBLE_D_APPARTENANCE), ARG_TEMPLATE))).optional(),
    siEngage: z.literal(true).optional(),
    /** L'instance de qui l'aura part, où qu'elle soit ; absente, le porteur. PDTC 76 l.27 */
    objet: z.string().min(1).optional(),
  }, {
    op: { label: 'opération' }, ...metaDAura, rayonRunique: { label: 'fois le rayon du genre runique' },
    siEngage: { label: 'si le porteur est Engagé' }, objet: { label: 'instance désignée', texte: { regime: 'technique' } },
  }, exigerUnePorteeDAura),
  /** Passifs que le porteur ne tient que là où, ou tant que, `si` est vraie. LRCC 23 l.429 ; VDM 06 l.391 ; LDB 48 l.595-603 ; VDM 08 l.259-272 */
  tantQue: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('tantQue'),
    when: z.lazy(() => conditionAuxKinds(KINDS_DU_TANT_QUE, (hors) => `tantQue : la Condition « ${hors.join(' », « ')} » ne se juge ni sur le lieu du porteur ni sur ses effets durables. Admises : ${[...KINDS_DU_TANT_QUE].join(', ')}.`)),
    passive: liens.passifs(),
  }).superRefine((v, ctx) => {
    if ((v.passive as { op: string }[]).some((o) => o.op === 'tantQue')) ctx.addIssue({ code: 'custom', path: ['passive'], message: 'tantQue : deux Conditions se réunissent par `all`, jamais par un `tantQue` dans un autre.' });
  }), { op: { label: "opération" }, when: { label: "tant que" }, passive: { label: "passifs" } }), 'declarationsDOpsRecursives', 'tantQue'),
  /** `tirageDeDivinite` — op du MONDE : un dieu tiré UNE fois parmi `dieux` (dé demandé à la porte, `DES_DUNE_OP_DU_MONDE`,
   *  `engine/faitsDOp.ts`), puis `ops` jouées sur chaque héros visé voué à ce dieu (`priestCult`). CRB 046 l.9 */
  tirageDeDivinite: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('tirageDeDivinite'), dieux: refs('god', { min: 1 }), ops: executeesDe(liens.opDesHerosVises()) }), { op: { label: "opération"  }, dieux: { label: "dieux tirables", texte: { regime: "technique" } }, ops: { label: "opérations des dévots" } }), 'declarationsDOpsRecursives', 'tirageDeDivinite'),
  /** `parChance` — op du MONDE : un d100 tiré UNE fois (dé demandé à la porte, `DES_DUNE_OP_DU_MONDE`,
   *  `engine/faitsDOp.ts`) ; à `chance` ou moins, `ops` jouées sur chaque héros visé. Lustria 87 l.83 */
  parChance: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('parChance'), chance: z.number().int().min(1).max(99), ops: executeesDe(liens.opDesHerosVises()), sinon: executeesDe(liens.opDesHerosVises()).optional() }), { op: { label: "opération" }, chance: { label: "chance (%)" }, ops: { label: "opérations" }, sinon: { label: "sinon" } }), 'declarationsDOpsRecursives', 'parChance'),
  /** `emprisonner` — op du MONDE de la justice : chaque héros visé est gardé à la geôle la plus proche (`EtatDeJeu.detenus`),
   *  pour `jours`, jusqu'au paiement de l'`amende`, ou sans terme ; au terme, les ops `puis`. Détenu dont la détention court encore,
   *  il purge celle-ci à la suite ; échue, il change de geôle. DSLF 085 l.11 ; DSLF 090 ; DSLF 092 l.21 */
  emprisonner: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('emprisonner'),
    geole: geoleSchema,
    terme: z.union([
      variante('Une durée', marquerProduit(nommerChamps(z.strictObject({ jours: formulaSchema, puis: executeesDe(liens.opDesHerosVises()) }), { jours: { label: "jours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, puis: { label: "au terme" } }), 'declarationsDOpsRecursives', 'emprisonner.duree')),
      variante('Une amende', marquerProduit(nommerChamps(z.strictObject({ amende: montantSchema }), { amende: { label: "amende due" } }), 'declarationsDOpsRecursives', 'emprisonner.amende')),
    ]).optional(),
  }), { op: { label: "opération" }, geole: { label: "geôle" }, terme: { label: "jusqu’à", hint: "Absent : à vie" } }), 'declarationsDOpsRecursives', 'emprisonner'),
  delayed: delayedDe(liens.opDifferee()),
  /** LDB 47 l.517 ; LDB 48 l.679, l.725 ; CRB 071 l.319, l.563 */
  teleport: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('teleport'),
    metres: formulaSchema,
    parDR: formuleParDRSchema.optional(),
    terrain: z.literal(true).optional(),
    /** Les cases d'arrivée se comptent de la case du lanceur, pas de celle du téléporté. TT 11 l.418 */
    depuisLeLanceur: z.literal(true).optional(),
    auRoundSuivant: z.literal(true).optional(),
    /** Le Test par lequel une cible adverse, arrivée, change sa destination d'un mètre par DR, au cap de son choix. LRCC 23 l.117 */
    devie: z.lazy(() => flowTestSchema).optional(),
    /** La hauteur que le trajet survole ; un obstacle plus haut, un plancher ou un toit l'arrête (`trajetDegage`). VDM 08 l.486 */
    survolM: formuleSansTirageSchema.optional(),
    /** Les sols d'où il ne part ni ne surgit ; un mur debout ou un bloc plein de l'un d'eux arrête son trajet. LDB 48 l.725 */
    terrainsFermes: refs('terrain', { min: 1 }).optional(),
    surLOccupant: marquerProduit(nommerChamps(z.strictObject({ recul: z.number().min(0), etats: refs('etat', { min: 1 }) }), { recul: { label: "recul (m)" }, etats: { label: "États", texte: { regime: "technique" } } }), 'declarationsDOpsRecursives', 'teleport.surLOccupant').optional(),
    surLesEngages: marquerProduit(nommerChamps(z.strictObject({ depart: z.literal(true).optional(), arrivee: z.literal(true).optional(), etats: refs('etat', { min: 1 }) }), { depart: { label: "au départ" }, arrivee: { label: "à l’arrivée" }, etats: { label: "États", texte: { regime: "technique" } } })
      .refine((v) => v.depart || v.arrivee, { message: '« surLesEngages » dit « depart », « arrivee » ou les deux' }), 'declarationsDOpsRecursives', 'teleport.surLesEngages').optional(),
    /** Le Test de qui se tient à `radiusM` mètres du départ ou de l'arrivée, le téléporté excepté. TOS 28 l.206 */
    auxDeuxBouts: marquerProduit(nommerChamps(z.strictObject({ radiusM: formuleSansTirageSchema, test: z.lazy(() => flowTestSchema), echec: executeesDe(liens.op()) }), { radiusM: { label: 'rayon (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, test: { label: 'Test' }, echec: { label: 'opérations de l’échec' } }), 'declarationsDOpsRecursives', 'teleport.auxDeuxBouts').optional(),
  }).refine((v) => !v.surLOccupant || v.auRoundSuivant, { path: ['surLOccupant'], message: '« surLOccupant » exige « auRoundSuivant » : une arrivée immédiate vise une case libre' }), { op: { label: "opération"  }, metres: { label: "distance (m)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, parDR: { label: "par DR" }, terrain: { label: "gêné par le terrain" }, depuisLeLanceur: { label: "à cette distance du lanceur", hint: "Absent : du téléporté" }, auRoundSuivant: { label: "arrive au Round suivant" }, devie: { label: "Test de la cible adverse", hint: "Réussi, elle change sa destination de DR mètres" }, survolM: { label: "hauteur survolée (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, terrainsFermes: { label: "terrains fermés", hint: "Il n’en part ni n’y surgit, et ne traverse aucun mur", texte: { regime: "technique" } }, surLOccupant: { label: "sur qui occupe l’arrivée" }, surLesEngages: { label: "sur les ennemis Engagés" }, auxDeuxBouts: { label: "autour du départ et de l’arrivée" } }), 'declarationsDOpsRecursives', 'teleport'),
  /** Le Test qui ouvre au porteur son tour, l'un des `tests` au choix, ou, avec `contre`, tout acte hostile envers l'auteur de
   *  l'op (`auteur`), et de l'auteur envers lui (`lunLAutre`). Raté, `echec` s'applique au porteur, un tour perdu au sien ; sans
   *  elle, il choisit au tour entre son Action et son Mouvement, et renonce à l'acte. LDB 71 l.35 ; VDM 08 l.328, l.344 ;
   *  TOS 28 l.13, l.89, l.190 */
  testDAgir: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('testDAgir'),
    tests: listeSansCle(z.array(marquerProduit(nommerChamps(z.strictObject({ ...sujetDuJetSchema.shape, difficulty: difficultySchema }).superRefine((v, ctx) => {
      nommerCeQueTesteLeJet(v, ctx);
      designeUneVoie(v, ctx);
    }), { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), difficulty: { label: 'difficulté' } }), 'declarationsDOpsRecursives', 'testDAgir.tests')).min(1)),
    contre: contreQuiSeTesterSchema.optional(),
    echec: executeesDe(liens.op()).optional(),
    /** Hors combat, avant un Test que le porteur entreprend. VDM 12 l.189, l.318, l.498 */
    avantUnTest: nommerChamps(z.strictObject({ sauf: refs('skill', { min: 1 }).optional(), difficulty: difficultySchema.optional(), contexte: contexteDeTestSchema.optional() }), {
      sauf: { label: 'sauf ces Compétences', hint: 'Présentes : seuls les Tests de Compétence sont gardés' },
      difficulty: { label: 'à partir de cette Difficulté' }, contexte: { label: 'dans ce contexte' },
    }).optional(),
    durationRounds: formulaSchema.optional(),
  }).superRefine((o, ctx) => {
    if (o.avantUnTest && (o.contre || o.echec)) ctx.addIssue({ code: 'custom', path: ['avantUnTest'], message: '« avantUnTest » se joue seul : son échec fait manquer le Test, et il ne garde ni un tour ni un acte hostile.' });
  }), {
    op: { label: 'opération' }, tests: { label: 'Tests au choix' },
    contre: { label: 'avant un acte hostile', hint: 'Absent : au début du tour' },
    avantUnTest: { label: 'avant un Test hors combat', hint: 'Raté, il fait manquer le Test' },
    echec: { label: 'opérations de l’échec', hint: 'Absentes : l’Action ou le Mouvement, au choix' }, durationRounds: META_D_ECHEANCE.durationRounds,
  }), 'declarationsDOpsRecursives', 'testDAgir'),
  /** `vortex` : la zone se déplace, à sa pose puis à la fin du tour du lanceur, et ce qu'elle balaie subit les effets et les
   *  Dégâts du sort (`noyau/combat/vortex.ts`), pour la Durée `duration`, à défaut celle du sort. VDM 02 l.70-97 ; VDM 05 l.400
   *  `expulse` : elle projette hors d'elle, à sa pose, ceux qu'elle couvre. VDM 10 l.513 ; `duLanceur` : joué une fois par Round au
   *  nom de son lanceur, autour d'elle ; `quiLaVoit` : joué chaque Round sur qui la voit. EDOC 13 l.321-325 ; VDM 08 l.374 ; VDM 09 l.302 ;
   *  `passive` : projeté sur ceux qu'elle couvre (`aurasDuCombat`). VDM 02 l.349-351 ; `passiveDesPris` : sur ceux d'entre eux
   *  qui ont raté le Test de `onCross` (`BattleZone.pris`). LDB 49 l.31 ; `franchitAuDelaDe` : VDM 06 l.329-340 ;
   *  `vueMaxM` : à travers elle, la vue s'arrête à cette distance (`lineOfSight`). LDB 47 l.150-162 ; `lumiere` : elle éclaire, ou noircit ses
   *  cases (`entreesDeLaVue`). LDB 47 l.150-162 ; VDM 08 l.365-374 */
  zone: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('zone'),
    shape: zoneShapeSchema,
    radiusM: formuleSansTirageSchema.optional(),
    longueurM: formuleSansTirageSchema.optional(),
    longueurParDR: formuleParDRSchema.optional(),
    /** La hauteur au-dessus de laquelle on la survole, et d'un mur sa largeur et son sens. VDM 04 l.372 ; VDM 10 l.521 ; LDB 47 l.471 */
    hauteurM: dimensionAuDRSchema.optional(),
    largeurM: formuleSansTirageSchema.optional(),
    dansLAxe: z.literal(true).optional(),
    /** L'arc (degrés) que décrit le mur autour du lanceur, et ses ouvertures, une par section de 2 mètres au plus. VDM 04 l.372 */
    courbeDeg: formuleSansTirageSchema.optional(),
    ouvertures: formuleSansTirageSchema.optional(),
    /** Ce que vaut la zone sous les coups et le feu : abattue, elle se dissipe. VDM 04 l.376 ; VDM 06 l.335 */
    structure: ref('structure').optional(),
    /** Sans échéance quand la Condition tient, le groupe étant le camp du lanceur. VDM 04 l.374 */
    permanentSi: z.lazy(() => conditionSchema).optional(),
    /** `durationHours` : elle dure ce temps, et non celui du sort. ISS 12 l.27 */
    durationHours: formuleSansTirageSchema.optional(),
    /** Qui est à couvert total de son milieu n'en subit rien au Round. VDM 10 l.273 */
    abri: enumNomme({ couvertureTotale: 'la couverture totale' }).optional(),
    /** Ses portes valent celle qui renforce la leur (`structures.renforcee`). HEPG 45 l.217 */
    portes: enumNomme({ renforcees: 'renforcées' }).optional(),
    /** Les zones de vapeur qu'elle touche se dissipent. ISS 12 l.27 */
    chasse: enumNomme({ vapeurs: 'les vapeurs' }).optional(),
    /** Combien de zones le lancer pose, une à une. LDB 47 l.160 */
    count: formuleSansTirageSchema.optional(),
    blocksLoS: z.boolean().optional(),
    vapeur: z.literal(true).optional(),
    onCross: liens.flowDeTraversee().optional(),
    franchit: franchissementDeZoneSchema.optional(),
    franchitAuDelaDe: enumNomme({ moitieDuMouvement: 'la moitié de son Mouvement' }).optional(),
    perRound: liens.flow().optional(),
    parRoundDes: enumNomme({ pose: 'la pose', roundSuivant: 'le Round qui la suit' }).optional(), // LRCC 21 l.179 ; LRCC 23 l.347
    duLanceur: liens.flowDuWalker().optional(),
    quiLaVoit: liens.flow().optional(),
    /** Joué chaque Round sur qui se tient à `entendueAM` mètres au plus de son milieu. CRB 070 l.365 */
    quiLEntend: liens.flow().optional(),
    entendueAM: z.number().positive().optional(),
    expulse: z.literal(true).optional(),
    barriere: marquerProduit(nommerChamps(z.strictObject({
      when: z.lazy(() => conditionSurLaVue('Barrière de zone')).optional(),
      deuxSens: z.literal(true).optional(),
      test: z.lazy(() => flowTestSchema).optional(),
      reussite: liens.flow().optional(),
      /** VDM 02 l.579-583 */
      echec: liens.flow().optional(),
    }).refine((b) => (b.reussite === undefined && b.echec === undefined) || b.test !== undefined, { path: ['test'], message: '« reussite » et « echec » sont les branches du Test de la barrière : écrire « test ».' }), {
      when: { label: "ne tient que si", hint: "Vide : elle tient tous ceux que la zone concerne" }, deuxSens: { label: "retient aussi qui veut sortir" },
      test: { label: "Test pour la franchir", hint: "Vide : infranchissable" }, reussite: { label: "si le Test réussit" }, echec: { label: "si le Test échoue", hint: "Il n’est pas passé" },
    }), 'declarationsDOpsRecursives', 'zone.barriere').optional(),
    who: z.lazy(() => conditionSurLaVue('Zone')).optional(),
    noCorruption: z.boolean().optional(),
    lumiere: z.union([
      variante('Ténèbres', z.literal('tenebres')),
      variante('Lumière', marquerProduit(nommerChamps(z.strictObject({ radiusM: formuleSansTirageSchema, tone: ref('lightTone').optional() }), { radiusM: { label: "rayon (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, tone: { label: "ton", texte: { regime: "technique" } } }), 'declarationsDOpsRecursives', 'zone.lumiere')),
    ]).optional(),
    passive: liens.passifs().optional(),
    /** Ce qu'elle fait du sol de ses cases : son terrain, son élévation en mètres. VDM 04 l.275, l.342 */
    sol: marquerProduit(nommerChamps(z.strictObject({ terrain: ref('terrain').optional(), hauteurM: dimensionAuDRSchema.optional(), permanent: z.literal(true).optional(), /** VDM 07 l.415 */ sur: ref('terrain').optional(), /** Lustria 53 l.148 */ surEau: z.literal(true).optional(), apresRounds: z.number().int().min(1).optional() })
      .refine((s) => s.terrain !== undefined || s.hauteurM !== undefined, { message: '« sol » change le terrain ou la hauteur : écrire « terrain » ou « hauteurM ».' })
      .refine((s) => ((s.sur === undefined && !s.surEau) || s.terrain !== undefined) && !(s.sur && s.surEau) && (s.apresRounds === undefined || s.permanent), { path: ['apresRounds'], message: '« sur » ou « surEau », l’un des deux, change un terrain : écrire « terrain » ; « apresRounds » pose un sol qui reste : écrire « permanent ».' }), {
      terrain: { label: 'terrain' }, sur: { label: 'à la place du seul terrain', hint: 'Vide : tout terrain' }, surEau: { label: 'à la place de l’eau', hint: 'Toute eau, quel qu’en soit le terrain' }, apresRounds: { label: 'après, en Rounds au même endroit', hint: 'Vide : aussitôt' }, hauteurM: { label: 'élévation', hint: 'Négative : une fosse' }, permanent: { label: 'reste après la zone' },
    }), 'declarationsDOpsRecursives', 'zone.sol').optional(),
    passiveDesPris: liens.passifs().optional(),
    vueMaxM: formuleSansTirageSchema.optional(),
    /** Le tourbillon qu'elle fait de la mer : ce qu'il fait au Round à qui y navigue ou y nage. MDG 13 l.512-535 */
    tourbillon: ref('tourbillon').optional(),
    durationRounds: formulaSchema.optional(),
    rendu: ref('rendu').optional(),
    /** Les crans de Visibilité (positif : on y voit mieux) et de force du vent que lisent ceux qui s'en tiennent à `metres`
     *  (`cielAlentour`, `noyau/meteoDuLieu.ts`). HEPG 46 l.135 */
    cielAlentour: marquerProduit(nommerChamps(z.strictObject({ metres: z.number().positive(), visibilite: z.number().int().optional(), vent: z.number().int().optional() }), {
      metres: { label: 'à moins de (m)' }, visibilite: { label: 'crans de Visibilité', hint: 'Positif : on y voit mieux' }, vent: { label: 'crans de force du vent' },
    }), 'declarationsDOpsRecursives', 'zone.cielAlentour').optional(),
    /** Une seconde zone, la même, s'ouvre devant le lanceur : qui entre dans l'une ressort par l'autre. TOS 28 l.31 */
    jumelle: z.literal(true).optional(),
    vortex: marquerProduit(nommerChamps(z.strictObject({
      mouvements: ref('table').optional(),
      /** Son lanceur le mène à la fin de son Tour : `metres` au cap qu'il choisit, à chaque Round ou, `auxRoundsAjoutes`, à ceux seuls
       *  que la Surincantation ajoute à la Durée ; `balayage` : elle touche chacun sur son passage et qui y entre ; `effects` : ce que subit qui elle rejoint, à la place des effets du Sort. HEPG 46 l.133, l.243 ; Lustria 53 l.113 */
      dirige: marquerProduit(nommerChamps(z.strictObject({ metres: z.union([deDeTirageSchema, formuleSansTirageSchema]), /** LRCC 23 l.171 */ pendantRounds: formuleSansTirageSchema.optional(), auxRoundsAjoutes: z.literal(true).optional(), /** LRCC 23 l.497 */ balayage: z.literal(true).optional(), effects: liens.flow().optional() }), {
        pendantRounds: { label: 'pendant (Rounds)', hint: 'Passé ce temps, le Tableau de mouvements la mène ; vide : tant qu’elle dure', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, auxRoundsAjoutes: { label: 'aux seuls Rounds ajoutés', hint: 'Vide : à chaque Round' }, balayage: { label: 'touche qui elle croise', hint: 'Sur son passage, et qui y entre ; vide : qui elle rejoint' }, effects: { label: 'effets sur qui elle rejoint', hint: 'Vide : ceux du Sort' },
        metres: { label: 'mètres', hint: 'Zéro : il tient sur place tant que son lanceur peut agir', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
      }), 'declarationsDOpsRecursives', 'zone.vortex.dirige').optional(),
      duration: spellDurationSchema.optional(),
      count: z.number().int().min(2).optional(),
      /** Posé où le Sort est lancé, il ne se déplace qu'à la fin du tour. HEPG 42 l.225 */
      auPoint: z.literal(true).optional(),
      /** Une horde au sol, que son lanceur la mène ou non. LRCC 23 l.171-175 */
      horde: z.literal(true).optional(),
      evite: refs('etat', { min: 1 }).optional(),
      coeur: marquerProduit(nommerChamps(z.strictObject({ diametre: formuleSansTirageSchema, effects: liens.flow() }), { diametre: { label: "diamètre en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, effects: { label: "effets sur la cible touchée" } }), 'declarationsDOpsRecursives', 'zone.vortex.coeur').optional(),
      petits: marquerProduit(nommerChamps(z.strictObject({
        count: formuleParDRSchema,
        max: z.number().int().min(1),
        jusquA: z.number().min(0),
        diametre: formuleSansTirageSchema,
        damage: z.number(),
        effects: liens.flow(),
      }), {
        count: { label: "nombre par DR" }, max: { label: "nombre au plus" }, jusquA: { label: "après un déplacement d’au plus (m)" },
        diametre: { label: "diamètre en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
        damage: { label: "Dégâts (projectile magique)" }, effects: { label: "effets sur la cible touchée" },
      }), 'declarationsDOpsRecursives', 'zone.vortex.petits').optional(),
      maison: maisonSchema.optional(),
    }).refine((v) => v.mouvements !== undefined || (v.dirige !== undefined && !v.count && !v.duration && !v.coeur && !v.petits), 'Nommer le Tableau de mouvements, ou les seuls mètres dont le lanceur dirige la zone.')
      .refine((v) => !v.dirige?.pendantRounds || v.mouvements, { path: ['mouvements'], message: 'Une zone que son lanceur ne mène qu’un temps suit ensuite un Tableau : écrire « mouvements ».' })
      .refine((v) => !v.dirige || v.auPoint, { path: ['auPoint'], message: 'Une zone que son lanceur dirige est posée où le Sort est lancé : écrire « auPoint: true ».' }), {
      mouvements: { label: "Tableau de mouvements", texte: { regime: "technique" } }, dirige: { label: "dirigé par le lanceur" }, duration: { label: "Durée des effets", hint: "Absente : celle du sort" },
      count: { label: "nombre de vortex" }, auPoint: { label: "posé où le Sort est lancé", hint: "Absent : il part au contact du lanceur, dans la direction de sa trajectoire" }, horde: { label: 'horde au sol', hint: 'Un mur l’arrête, une attaque à Zone d’Effet la détruit, une flamme nue la détourne' }, evite: { label: 'n’approche pas de qui est', hint: 'Vide : elle s’en prend à tous', texte: { regime: 'technique' } }, coeur: { label: "cœur" }, petits: { label: "vortex plus petits" }, maison: { label: "Arbitrage maison", texte: { regime: "technique" } },
    }), 'declarationsDOpsRecursives', 'zone.vortex').optional(),
  }).superRefine(refusDuDRPerduAuRound('perRound')).superRefine(refusDuDRPerduAuRound('quiLaVoit', true)).superRefine(refusDuDRPerduAuRound('duLanceur', true)).superRefine((v, ctx) => {
    if (v.vortex && v.shape !== 'disc') ctx.addIssue({ code: 'custom', path: ['shape'], message: 'un vortex est un disque qui se déplace : écrire « shape: disc ».' });
  }).superRefine((v, ctx) => refuserLesLecturesDuDR(ctx, 'onCross', v.onCross, false, true))
    .refine((v) => v.franchit === undefined || v.onCross !== undefined, { path: ['franchit'], message: '« franchit » dit le sens de « onCross » : l’écrire.' })
    .refine((v) => v.franchitAuDelaDe === undefined || v.onCross !== undefined, { path: ['franchitAuDelaDe'], message: '« franchitAuDelaDe » dit de quel pas « onCross » prend : l’écrire.' })
    .refine((v) => (v.quiLEntend === undefined) === (v.entendueAM === undefined), { path: ['entendueAM'], message: '« quiLEntend » se joue à la distance « entendueAM » : écrire les deux.' })
    .refine((v) => v.passiveDesPris === undefined || (v.onCross != null && flowHasTest(v.onCross as Flow)), { path: ['passiveDesPris'], message: '« passiveDesPris » pèse sur qui rate le Test de « onCross » : l’écrire.' })
    .refine((v) => v.shape !== 'wall' || v.longueurM !== undefined, { path: ['longueurM'], message: '« wall » exige sa longueur' })
    .refine((v) => v.shape === 'wall' || (v.largeurM === undefined && !v.dansLAxe), { path: ['shape'], message: '« largeurM » et « dansLAxe » mesurent un mur : écrire « shape: wall ».' })
    .refine((v) => v.parRoundDes === undefined || v.perRound !== undefined, { path: ['parRoundDes'], message: '« parRoundDes » dit de quand joue l’effet par Round : écrire « perRound ».' })
    .refine((v) => !v.who || v.sol?.hauteurM === undefined, { path: ['sol', 'hauteurM'], message: 'un sol réservé à ceux que la zone concerne n’a pas d’élévation : retirer « hauteurM » ou « who ».' }), { op: { label: "opération"  }, shape: { label: "forme"  }, durationRounds: { label: "durée en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, rendu: { label: "rendu" }, radiusM: { label: "rayon en mètres" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, longueurM: { label: "longueur en mètres" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, longueurParDR: { label: "longueur par DR" }, hauteurM: { label: "hauteur du mur" }, largeurM: { label: "largeur du mur en mètres", hint: "Vide : un mètre", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, dansLAxe: { label: "dans l’axe du lanceur", hint: "Vide : en travers" }, courbeDeg: { label: 'courbure (degrés)', hint: 'Un mur, autour du lanceur' }, ouvertures: { label: 'ouvertures', hint: 'Un mur : une par section de 2 mètres au plus' }, structure: { label: "vaut la structure" }, permanentSi: { label: "sans échéance si" }, durationHours: { label: "durée en heures", hint: "Vide : celle du sort", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, abri: { label: "on s’en protège par" }, portes: { label: "ses portes sont" }, chasse: { label: "dissipe" }, count: { label: "nombre de zones", hint: "Vide : une", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, blocksLoS: { label: "bloquer la vue" }, vapeur: { label: "vapeur", hint: "Un regard peut la percer" }, onCross: { label: "à la traversée" }, franchit: { label: "seulement", hint: "Vide : à tout passage dans la zone" }, franchitAuDelaDe: { label: "si l’on y passe de plus de", hint: "Vide : quelle que soit l’allure" }, perRound: { label: "par Round" }, parRoundDes: { label: "par Round, dès", hint: "Vide : au premier passage de Round" }, duLanceur: { label: "par Round, au nom du lanceur" }, quiLaVoit: { label: "par Round, sur qui la voit" }, quiLEntend: { label: "par Round, sur qui l’entend" }, entendueAM: { label: "entendue à (m)" }, expulse: { label: "projeter hors de la zone" }, barriere: { label: "barrière" }, who: { label: "ne concerne que", hint: "Vide : tout le monde" }, noCorruption: { label: "sans Corruption" }, cielAlentour: { label: "temps qu’il fait alentour" }, jumelle: { label: "jumelle devant le lanceur", hint: "Qui entre dans l’une ressort par l’autre" }, lumiere: { label: "lumière", hint: "Une source à son centre, ou des ténèbres qu’aucune lumière ne perce" }, passive: { label: "tant qu’on y est" }, sol: { label: "change le sol" }, passiveDesPris: { label: "tant qu’on y est, Test d’entrée raté" }, vueMaxM: { label: "vue au plus (m)", hint: "À travers elle, on ne voit pas plus loin", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, tourbillon: { label: "tourbillon", hint: "Il aspire les navires vers son centre", texte: { regime: "technique" } }, vortex: { label: "vortex", hint: "La zone se déplace et le sort touche ce qu’elle balaie" } }), 'declarationsDOpsRecursives', 'zone'),
  /** Un effet durable nommé `effet` (id stable) posé sur le porteur, que la Condition `effetDurable` lit : sans échéance
   *  jusqu'à ce que `leverLEffetDurable` le lève, un Sort compris si `sansEcheance`, sinon pour `durationRounds` Rounds ou jusqu'à la fin du prochain Turn de
   *  l'auteur des ops (`jusquALaFinDuProchainTour`) ; le même effet de même échéance est remplacé. `finDeRencontre` : il
   *  ne sort pas de la rencontre, comme toute échéance au Turn. `finDeScene` : il ne sort pas de la scène. `surPlace` : il
   *  n'agit que sur la case où il fut posé. `dansLAire` : il prend fin hors de l'aire de son Sort. `passive` : ce que le porteur en tient tant qu'il dure. `objet` : il se pose sur l'exemplaire qu'a le
   *  porteur, sans échéance ni passif (`ItemInstance.effetsDurables`) ; `objetVise` : sur l'objet en jeu. `surLeSort`, `localisation`, `groupe` : le Sort, la Localisation, le Groupe que l'effet désigne ; chacun a le sien.
   *  `cumul` : chaque pose s'ajoute aux précédentes, et la levée les ôte toutes.
   *  CRB 047 l.89 ; TOS 20 l.9 ; DPG 26 l.31 ; CRB 021 l.63 ; CRB 021 l.199 ; LDB 10 l.364 ; Salzenmund 65 l.90 ; HEPG 44 l.195 ;
   *  HEPG 46 l.243 ; HEPG 47 l.59 ; CRB 072 l.114-120 ; ADE II 02 l.269 */
  effetDurable: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('effetDurable'), effet: effetDurableSchema, ...CHAMPS_D_ECHEANCE, ...champDEcheanceEnPenitences, durationMinutes: formulaSchema.optional(), durationHours: formulaSchema.optional(), sansEcheance: z.literal(true).optional(), finDeRencontre: z.literal(true).optional(), finDeScene: z.literal(true).optional(), surPlace: z.literal(true).optional(), dansLAire: z.literal(true).optional(), surLeSort: ref('spell').optional(), localisation: hitLocationSchema.optional(), groupe: groupeDeLEffetSchema.optional(), cumul: z.literal(true).optional(), passive: liens.passifs().optional(), objet: ref('trapping').optional(), objetVise: z.literal(true).optional(), remetEnEtat: z.literal(true).optional(),
    /** La mutation que l'effet porte, détachée avec lui ; `horsCompte`, elle n'en a que l'apparence (`mutationsComptees`). SKC 23 l.67 ; ADE2 02 l.863 */
    mutation: ref('mutation').optional(), horsCompte: z.literal(true).optional(), ...champsDuModExecute, ...champsDeCible,
  }).refine((o) => !o.horsCompte || !!o.mutation, { path: ['horsCompte'], message: 'Hors compte se dit de la mutation portée.' }).refine(uneSeuleEcheance, ECHEANCE_UNIQUE).refine(cibleUnique, CIBLE_UNIQUE).refine((o) => (o.objetVise ? Object.keys(o).every((k) => ['op', 'effet', 'objetVise'].includes(k)) : o.objet ? Object.keys(o).every((k) => ['op', 'effet', 'objet', 'remetEnEtat'].includes(k)) : !o.remetEnEtat), { path: ['objet'], message: 'L’effet durable d’un objet n’a ni échéance ni passif, et seul un objet se remet en état.' }), {
    op: { label: "opération" }, effet: { label: "effet durable" }, ...META_DE_CIBLE, mutation: { label: "mutation portée", texte: { regime: "technique" } }, horsCompte: { label: 'hors compte', hint: 'Une apparence, qui n’est une Mutation pour aucune règle' }, ...META_D_ECHEANCE, ...metaDEcheanceEnPenitences, durationMinutes: { label: 'durée en minutes', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, sansEcheance: { label: 'sans échéance', hint: 'Il survit à la Durée de ce qui le pose' }, finDeRencontre: { label: 'jusqu’à la fin de la rencontre' }, finDeScene: { label: 'jusqu’à la sortie de la scène' }, dansLAire: { label: 'tant que la cible reste dans l’aire' }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } }, localisation: { label: 'Localisation que l’effet désigne' }, groupe: META_DU_GROUPE_DE_L_EFFET, cumul: { label: 'se cumule', hint: 'Chaque pose s’ajoute aux précédentes au lieu de les remplacer' }, remetEnEtat: { label: 'remet l’objet en état', hint: 'Il lui rend ses Dégâts subis, sauf irréparables' }, surPlace: { label: 'sur place', hint: 'Il n’agit que tant que le porteur reste sur la case où il fut posé' }, passive: { label: "passifs" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, objet: { label: "sur l’objet", hint: "L’effet s’attache à l’exemplaire que possède la cible, et le suit" }, objetVise: { label: 'sur l’objet que vise l’effet' },
  }), 'declarationsDOpsRecursives', 'effetDurable'),
  augmentWeapon: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('augmentWeapon'),
    armes: refs('trapping', { min: 1 }).optional(),
    addQualities: z.array(ouReserve(idDe('quality'), ARG_TEMPLATE)).optional(),
    damage: formulaSchema.optional(),
    /** Une Qualité de cette liste que l'arme n'a pas, au choix du porteur (`onChoixDOp`). ADE II 04 l.249 */
    auChoix: refs('quality', { min: 2 }).optional(),
    /** ZI 13 l.475 ; LDB 42 l.145 */
    ...CHAMPS_D_ECHEANCE,
    damageBonus: formulaSchema.optional(),
    /** Ce que le jet du Tableau des Critiques ajoute aux Blessures critiques que l'arme inflige. HEPG 30 l.45 ; PDTC 35 l.59 */
    severiteDesCritiques: formulaSchema.optional(),
    bypass: armourBypassSchema.optional(),
    requiresWeapon: refs('apparence', { sousListe: RACINE_D_APPARENCE }).optional(),
    /** RM 48 l.103 */
    magie: magieDeLArmeSchema.optional(),
    /** VDM 05 l.339 */
    matiere: matiereViseeSchema.optional(),
    removeQualities: z.array(ouReserve(idDe('quality'), ARG_TEMPLATE)).optional(),
    removeType: polariteSchema.optional(),
    /** VDM 05 l.339 */
    empirerLesDefauts: z.literal(true).optional(),
    suppressEnchants: z.boolean().optional(),
    passive: liens.passifs().optional(),
    onHitEffects: effetsDArmeDe(liens.declenche()).optional(),
    /** L'instance désignée, tenue ou non ; absente, l'arme tenue. VDM 05 l.424 */
    objet: z.string().min(1).optional(),
    fragile: z.literal(true).optional(),
    /** Combien d'armes l'enchantement prend, celle qui est tenue d'abord. LRCC 23 l.449 */
    exemplaires: formuleSansTirageSchema.optional(),
  }).refine(uneSeuleEcheance, ECHEANCE_UNIQUE), { op: { label: "opération"  }, exemplaires: { label: 'nombre d’armes', hint: 'Vide : une ; au-delà de celles tenues, celles que le porteur a sur lui', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, armes: { label: "arme visée", hint: "Absente : l’arme tenue, ou toute arme du porteur pour un passif", texte: { regime: "technique" } }, objet: { label: 'instance désignée', texte: { regime: 'technique' } }, fragile: { label: 'brisé au premier Dégât' }, addQualities: { label: "qualités ajoutées" , texte: { regime: "technique"} }, auChoix: { label: "une qualité au choix" , texte: { regime: "technique"} }, damage: { label: "dégâts", hint: "Avec le Bonus de Force, à la place de ceux de l’arme", texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, ...META_D_ECHEANCE, severiteDesCritiques: { label: "sévérité des critiques infligées", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, damageBonus: { label: "bonus de dégâts" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, bypass: { label: "armure ignorée"  }, requiresWeapon: { label: "formes requises", texte: { regime: "technique" } }, magie: { label: "magie de l’arme" }, matiere: { label: "matière de l’arme" }, removeQualities: { label: "qualités retirées" , texte: { regime: "technique"} }, removeType: { label: "type retiré"  }, empirerLesDefauts: { label: "Défauts empirés" }, suppressEnchants: { label: "supprimer les enchantements" }, passive: { label: "passifs" }, onHitEffects: { label: "à la touche" } }), 'declarationsDOpsRecursives', 'augmentWeapon'),
  /** Le Groupe `subType` de l'arme invoquée fixe son registre : de mêlée (allonge, forme au choix) ou à distance
   *  (Portée exigée, résolue en mètres à la pose). LRCC 23 l.69 */
  grantWeapon: controlerSousPortee(z.union([
    nommerChamps(marquerProduit(z.strictObject({
      ...nomDOpGrantWeapon,
      label: z.string(),
      chooseForm: z.literal(true),
      /** CRB 070 l.415 */
      profilDeLaForme: z.literal(true),
      formesDe: sourceRefSchema,
      qualities: refs('quality').optional(),
      teinte: ref('material', undefined, 'objet').optional(),
      onHitEffects: effetsDArmeDe(liens.declenche(), () => ({ genre: 'melee' })).optional(),
    }), 'declarationsDOpsRecursives', 'grantWeapon.profil'), {
      op: metaDeLArmeInvoquee.op, qualities: metaDeLArmeInvoquee.qualities, teinte: metaDeLArmeInvoquee.teinte, onHitEffects: metaDeLArmeInvoquee.onHitEffects,
      label: { label: "libellé" , texte: { regime: "designation"} }, chooseForm: { label: "choisir la forme" },
      profilDeLaForme: { label: "profil de la forme", hint: "Dégâts, Allonge et Qualités de l’arme choisie" }, formesDe: { label: "armes proposées", hint: "Celles de mêlée que décrit cette page" },
    }),
    nommerChamps(marquerProduit(z.strictObject({
      ...champsDeLArmeInvoquee(),
      label: z.string(),
      subType: ref('weaponGroup', undefined, 'melee').optional(),
      reach: reachSchema.optional(),
      onHitEffects: effetsDArmeDe(liens.declenche(), () => ({ genre: 'melee' })).optional(),
      chooseForm: z.boolean().optional(),
      /** ADE3 56 l.21 */
      passifDArme: liens.passifs().optional(),
    }), 'declarationsDOpsRecursives', 'grantWeapon.melee'), { ...metaDeLArmeInvoquee, passifDArme: { label: "passifs de l’arme" }, label: { label: "libellé" , texte: { regime: "designation"} }, reach: { label: "allonge"  }, chooseForm: { label: "choisir la forme" } }),
    nommerChamps(marquerProduit(z.strictObject({
      ...champsDeLArmeInvoquee(),
      label: z.string(),
      subType: ref('weaponGroup', undefined, 'distance'),
      range: formuleSansTirageSchema,
      onHitEffects: effetsDArmeDe(liens.declenche(), () => ({ genre: 'distance' })).optional(),
    }), 'declarationsDOpsRecursives', 'grantWeapon.distance'), { ...metaDeLArmeInvoquee, label: { label: "libellé" , texte: { regime: "designation"} }, range: { label: "portée (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  ], { error: () => 'arme invoquée : un Groupe à distance (« subType ») exige sa Portée (« range »), un Groupe de mêlée ou l’absence de Groupe n’en porte pas.' }), OBJETS_DU_PROJET, controleDeLaFormeInvoquee),
  rollThreshold: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('rollThreshold'),
    sides: z.number(),
    seuils: z.array(marquerProduit(nommerChamps(z.strictObject({ atLeast: formuleSansTirageSchema, ops: executeesDe(liens.opALaDureeDeLaSource()) }).superRefine((v, ctx) => refuserLesDes(v.ops, ctx, 'ops')), { atLeast: { label: "minimum", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'rollThreshold.seuils[]')),
  }), { op: { label: "opération"  }, sides: { label: "faces" }, seuils: { label: "seuils" } }), 'declarationsDOpsRecursives', 'rollThreshold'),
});

export declare const PASSIFS_D_OP: unique symbol;
export declare const FLOW_D_OP: unique symbol;
export declare const FLOW_DE_SCENE_D_OP: unique symbol;
declare const LIEN_DES_HEROS_VISES: unique symbol;
export type LienDesHerosVises = typeof LIEN_DES_HEROS_VISES;
declare const LIEN_DU_NAVIRE: unique symbol;
export type LienDuNavire = typeof LIEN_DU_NAVIRE;
export type DeclarationsDuNavire = ReturnType<typeof listesDuNavire<LienDuNavire>>;
export declare const DECLENCHE_D_OP: unique symbol;
export declare const DECLENCHE_D_UN_EFFET_ACTIF: unique symbol;

export type DeclarationsDOps = typeof DECLARATIONS_D_OPS
  & ReturnType<typeof declarationsDOpsRecursives<LienRecursif, LienDesHerosVises, typeof PASSIFS_D_OP, typeof FLOW_D_OP, typeof DECLENCHE_D_OP, typeof FLOW_DE_SCENE_D_OP, typeof DECLENCHE_D_UN_EFFET_ACTIF>>;

const CATALOGUE_DES_DECLARATIONS_D_OPS = {
  ...DECLARATIONS_D_OPS,
  ...declarationsDOpsRecursives({
    op: () => z.lazy((): z.ZodType<GameOpAuteur> => gameOpSchema),
    opDesHerosVises: () => z.lazy((): z.ZodType<GameOpDesHerosVisesAuteur> => DES_HEROS_VISES.gameOp),
    opALaDureeDeLaSource: () => z.lazy((): z.ZodType<GameOpAuteur> => A_LA_DUREE_DE_LA_SOURCE.gameOp),
    opDifferee: () => z.lazy((): z.ZodType<GameOpDesHerosVisesAuteur> => DIFFEREES.gameOp),
    passifs: () => passifsDe(undefined, OBJETS_DU_PROJET),
    passifsDAura: (): z.ZodType<PassifAuteur[]> => listePassive(REGIMES_DE_L_AURA, OBJETS_DU_PROJET),
    flow: () => z.lazy((): z.ZodType<FlowAuteur> => flowSchema),
    flowJoueEnScene: () => z.lazy((): z.ZodType<FlowDeSceneAuteur> => DE_SCENE.flow),
    flowDuWalker: () => z.lazy((): z.ZodType<FlowAuteur> => DU_WALKER.flow),
    flowDeTraversee: () => z.lazy((): z.ZodType<FlowAuteur> => DE_TRAVERSEE.flow),
    declenche: () => z.lazy((): z.ZodType<EffetDeclencheAuteur> => triggeredEffectSchema),
    declencheDUnEffetActif: () => z.lazy((): z.ZodType<EffetDeclencheDUnEffetActifAuteur> => D_UN_EFFET_ACTIF.triggeredEffect as z.ZodType<EffetDeclencheDUnEffetActifAuteur>),
  }),
};

/** Les `<op>.<champ>` dont la déclaration est une instance de `classe`. */
function champsDeclares<T extends string>(classe: abstract new (...a: never[]) => object): readonly T[] {
  return Object.entries(CATALOGUE_DES_DECLARATIONS_D_OPS).flatMap(([op, d]) =>
    !(d instanceof PayloadDeclare) ? [] : Object.entries(d.champs).flatMap(([champ, v]) => (v instanceof classe ? [`${op}.${champ}` as T] : [])),
  );
}

/** Les champs à choix, dérivés du MÊME parcours que le type `ChampAChoix`. */
export const CHAMPS_A_CHOIX: readonly ChampAChoix[] = champsDeclares<ChampAChoix>(ChampAChoixDeclare);

/** Les champs réservés, dérivés du MÊME parcours que le type `ChampReserve`. */
export const CHAMPS_RESERVES: readonly ChampReserve[] = champsDeclares<ChampReserve>(ChampReserveDeclare);

/** LDB 12 l.172-174. L’effet compose le jet et `decisionDuTestSchema`. Le drapeau ouvre la suite à la réussite ; `reussite` :
 *  le porteur du Flow est seul à le jeter, et ses ops se jouent sur lui à la réussite. HEPG 47 l.59 */
export const extendedTestSchema = nommerChamps(z.strictObject({
  type: z.literal('extendedTest'),
  ...jetSchema.shape,
  ...decisionDuTestSchema.shape,
  label: z.string(),
  ...cibleEtendueSchema.shape,
  flag: z.string().optional(),
  /** ENJEU du Test (#1117) — l'enjeu d'un document (`stakeRefSchema`), résolu par `resolveStake` et
   *  affiché par la modale du Round. Authorable par site ; à défaut, l'applier pose celui du Test étendu. */
  stake: stakeRefSchema.optional(),
  ...champsDuDRAjoute,
  reussite: executeesDe(z.lazy((): z.ZodType<GameOpAuteur> => gameOpSchema)).optional(),
}).refine((e) => !e.flag || !e.reussite, { path: ['reussite'], message: 'le drapeau est au groupe, `reussite` au porteur : l’un ou l’autre' }).superRefine(nommerCeQueTesteLeJet), { reussite: { label: 'à la réussite' }, ...metaDuDRAjoute, type: { label: "type"  }, ...metaDesChamps(jetSchema, { exigees: true }), ...metaDesChamps(decisionDuTestSchema, { exigees: true }), label: { label: "libellé" , texte: { regime: "designation"} }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }), flag: { label: "drapeau" , texte: { regime: "technique"} }, stake: { label: "enjeu" } });

/** Les régimes d'une op différée : sa durée y est celle de la source (`refusSansDuree`). MSRC 04 l.211 */
const REGIMES_D_UNE_DIFFEREE = { ...REGIMES_DES_HEROS_VISES, [DUREE_DE_LA_SOURCE]: 'admis' } as const satisfies Regimes;
const REGIMES_D_UNE_DIFFEREE_DU_NAVIRE = { ...REGIMES_D_UNE_DIFFEREE, opsDuNavire: 'admis', critiquesDeCoque: 'admis', meteos: 'admis' } as const satisfies Regimes;
/** Les listes qu'une feuille à `on: 'navire'` joue EN PLACE (`opsJoueesEnPlace`, `engine/famillesDOps.ts`) : les rangées en
 *  ligne d'un `rollTable` et les ops d'un `delayed`. Une famille au régime `opsDuNavire` les ouvre aux ops de navire, et
 *  la rangée au `delayed` qu'une table du navire programme (`differeesDeRangeeInertes`, refusé ailleurs par
 *  `controlerLaCibleDeLaFeuille`) ; toute autre les garde fermées. #5663 #5676 */
const listesDuNavire = <O,>(liens: { rangee: () => z.ZodType<O>; differee: () => z.ZodType<O> }) => ({
  rollTable: rollTableDe(liens.rangee()),
  delayed: delayedDe(liens.differee()),
});
export const OPS_AU_REGIME_DU_NAVIRE = {
  jauge: opJaugeDe(),
  ...listesDuNavire({
    rangee: () => z.lazy((): z.ZodType<GameOpDeSceneAuteur> => mecaniqueDe(REGIMES_D_UNE_RANGEE_DU_NAVIRE).gameOp),
    differee: () => z.lazy((): z.ZodType<GameOpDeSceneAuteur> => mecaniqueDe(REGIMES_D_UNE_DIFFEREE_DU_NAVIRE).gameOp),
  }),
};
/** Les effets qu'une op au dialecte du Péché pose (`effetsDeclenches`) sont à ce dialecte. LDB 40 l.82 */
const EFFETS_POSES_AU_PECHE = effetsDeclenchesDe(z.lazy((): z.ZodType<EffetDeclencheAuPeche> => mecaniqueDe({ ...REGIMES_DES_EFFETS_DECLENCHES, formule: 'peche' }).triggeredEffect));

/** Les ops dont les listes jouées en place suivent le régime de leur conteneur : celles du navire, les rangées en ligne d'un
 *  `rollTable` pour les `CLASSES_DES_RANGEES` qu'il admet, les ops d'un `delayed` pour celles du walker (`applyLeafOps`), les effets posés au dialecte du Péché, et la `jauge` d'un effet
 *  sous `quantites`. */
function opsAuRegimeDuConteneur(regimes: Regimes): Readonly<Record<string, z.ZodType>> {
  const navire = regimes.opsDuNavire === 'admis';
  const admises = CLASSES_DES_RANGEES.filter((classe) => regimes[classe] === 'admis');
  const rangee: Regimes = { ...(navire ? REGIMES_D_UNE_RANGEE_DU_NAVIRE : {}), ...tableTotale(admises, () => 'admis') };
  return {
    ...(navire ? OPS_AU_REGIME_DU_NAVIRE : {}),
    ...(admises.length ? { rollTable: rollTableDe(z.lazy((): z.ZodType => mecaniqueDe(rangee).gameOp)) } : {}),
    ...(regimes.opsDuWalkerDeCombat === 'admis' ? { delayed: delayedDe(z.lazy((): z.ZodType => mecaniqueDe({ ...(navire ? REGIMES_D_UNE_DIFFEREE_DU_NAVIRE : REGIMES_D_UNE_DIFFEREE), opsDuWalkerDeCombat: 'admis' }).gameOp)) } : {}),
    ...(regimes[QUANTITES] === 'admis' ? { jauge: JAUGE_DE_L_EFFET } : {}),
    ...(regimes.formule === 'peche' ? { effetsDeclenches: EFFETS_POSES_AU_PECHE } : {}),
  };
}

function payloadsDe<R extends Regimes>(regimes: R): CatalogueDePayloads<typeof CATALOGUE_DES_DECLARATIONS_D_OPS, R> {
  const auPeche = regimes.formule === 'peche';
  const feuille = (noeud: z.ZodType): z.ZodType => auPeche ? feuilleAuPeche(noeud) : noeud;
  const ferme = (op: keyof DeclarationsDOps, d: PayloadDeclare) => {
    const admis = (champ: string, v: unknown): v is ChampReserveDeclare =>
      v instanceof ChampReserveDeclare && regimes[`${op}.${champ}` as ChampReserve] === 'admis';
    const entrees = Object.entries(d.champs);
    const champs = entrees.flatMap<readonly [string, z.ZodType]>(([champ, v]) =>
      v instanceof ChampAChoixDeclare ? [[champ, v.ouvrir(regimes[`${op}.${champ}` as ChampAChoix] ?? 'specSeule')]]
        : v instanceof ChampReserveDeclare ? (admis(champ, v) ? [[champ, feuille(v.noeud)]] : [])
          : [[champ, feuille(v)]],
    );
    const shape = Object.fromEntries<z.ZodType>(champs);
    const reservesAdmises = Object.fromEntries(entrees.flatMap(([champ, v]) => (admis(champ, v) ? [[champ, feuille(v.noeud)]] : [])));
    return payloadStrict(d, op, shape, reservesAdmises);
  };
  const duConteneur = opsAuRegimeDuConteneur(regimes);
  const catalogue = Object.entries(CATALOGUE_DES_DECLARATIONS_D_OPS).map(([op, declaree]) => {
    const cle = op as keyof DeclarationsDOps;
    const d = Object.prototype.hasOwnProperty.call(duConteneur, op) ? duConteneur[op] as typeof declaree : declaree;
    return [op, nommerNoeud(d instanceof PayloadDeclare ? ferme(cle, d) : auPeche ? payloadAuPeche(d, op) : d, { label: OP_LABEL[cle] })] as const;
  });
  // Object.fromEntries efface la correspondance entre chaque clé, sa forme et son régime.
  return Object.fromEntries<z.ZodType>(catalogue) as CatalogueDePayloads<typeof CATALOGUE_DES_DECLARATIONS_D_OPS, R>;
}

export function effetDOperations<S extends z.ZodType>(operations: S, regimes: Regimes) {
  return marquerProduit(nommerChamps(z.strictObject({
    type: z.literal('ops'),
    ops: executeesDe(operations),
    on: z.union([variante('Cible désignée', cibleDeFeuilleSchema), cibleDeRoleSchema, cibleDeVolontairesSchema]).optional(),
    heroId: z.string().optional(),
    portee: porteeDeCotisationSchema.optional(),
    untilTime: z.number().optional(),
    label: z.string().optional(),
    pendantJours: formulaSchema.optional(),
  }).refine((v) => v.untilTime === undefined || v.pendantJours === undefined, { message: 'durée EXCLUSIVE : « untilTime » (échéance bakée) OU « pendantJours » (jours tirés à l’application), jamais les deux.' })
    .refine((v) => v.on !== 'participants' || v.heroId === undefined, { path: ['heroId'], message: 'cible EXCLUSIVE : « participants » vise les héros qui ont participé au Test, sans « heroId ».' })
    .refine((v) => v.on !== TEMOINS_DE_L_EVENEMENT || regimes[TEMOINS_DE_L_EVENEMENT] === 'admis', { path: ['on'], message: 'cible « compagnonsTemoins » hors d’un effet déclenché : elle vise les compagnons qui voient l’événement.' })
    .refine((v) => v.on !== CIBLES_DU_SORT || regimes[CIBLES_DU_SORT] === 'admis', { path: ['on'], message: 'cible « ciblesDuSort » hors d’un Sort : elle vise la cible du Sort qui offre le geste.' })
    .check(controlerLaCibleDeLaFeuille(regimes)), { type: { label: "type"  }, ops: { label: "opérations" }, on: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} }, portee: { label: "Membres hors scène" }, untilTime: { label: "échéance" }, label: { label: "libellé" , texte: { regime: "designation"} }, pendantJours: { label: "pendant (jours)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }), 'construire', 'effectOp');
}

export function construire<R extends Regimes>(regimes: R) {
  const opDefs = payloadsDe(regimes);
  const condition = conditionDe(regimes);
  const { attrMod: _blessures, moveMod: _mouvement, suppressTalents: _suspension, grantReverseToken: _inversion, testMod: _test, charMod: _carac, grantTalent: _talent, light: _lumiere, altitude: _altitude, ...autresOps } = opDefs;
  const commun = { particulieres: ['attrMod', 'moveMod', 'suppressTalents', 'grantReverseToken', ...OPS_A_QUANTITE_FIGEE], ...unionDesOps(autresOps, regimes) } as const;
  const { schema: gameOp } = unionDesOps(opDefs, regimes, commun);
  const attrModPassif = regimes.formule === 'peche' ? payloadAuPeche(modDAttributPassifSchema, 'attrMod') : modDAttributPassifSchema;
  nommerNoeud(attrModPassif, { label: OP_LABEL.attrMod }).register(diagnosticsDeCharge, { cleRefusee: cleRefuseeDuModPassif });
  const moveModPassif = nommerNoeud(modDeMouvementPassifSchema, { label: OP_LABEL.moveMod });
  const inversionPassive = nommerNoeud(inversionPassiveSchema, { label: OP_LABEL.grantReverseToken });
  // Un passif ne se joue jamais en feuille : ni op de navire, ni attaques subies, ni op différée, ni zone, quel que soit le
  // régime. #5663 #5676
  const { opsDuNavire: _navire, critiquesDeCoque: _critiques, attaquesSubies: _attaques, opsDifferees: _differees, zones: _zones, reparations: _reparations, ...regimesDuPassif } = regimes;
  const { suppressTalents: _suspensionExecutee, ...opsDuPassif } = opDefs;
  const chargesDuPassif = {
    ...opsDuPassif, attrMod: attrModPassif, moveMod: moveModPassif, grantReverseToken: inversionPassive,
    testMod: payloadFige(opDefs.testMod, 'testMod'), charMod: payloadFige(opDefs.charMod, 'charMod'), grantTalent: payloadFige(opDefs.grantTalent, 'grantTalent'), light: payloadFige(opDefs.light, 'light'), altitude: payloadFige(opDefs.altitude, 'altitude'),
  };
  const { schema: gameOpPassif } = regimes[SUSPENSIONS_PASSIVES] === 'admis'
    ? unionDesOps({ ...chargesDuPassif, suppressTalents: nommerNoeud(suspensionDeTalentsPassiveSchema, { label: OP_LABEL.suppressTalents }) }, regimesDuPassif, commun)
    : unionDesOps(chargesDuPassif, regimesDuPassif, { ...commun, particulieres: ['attrMod', 'moveMod', 'grantReverseToken', ...OPS_A_QUANTITE_FIGEE] });
  const effectOp = effetDOperations(gameOp, regimes);

  // Coût LITTÉRAL, ou TEMPLATE `$indice` (`engine/indiceDeLInstance::INDICE_TEMPLATE`) — accepté AU PARSE
  // seulement : `avecLArgument` (`engine/flowCore`) le remplace par l'Indice de l'instance porteuse.
  // Le Test de flux de la famille, `chacun` à celle de scène seule, ses voies là où un régime les admet : la sortie de
  // l'arbre est la plus large.
  const testDeFlux: z.ZodType<TestDeFluxLePlusLarge> = estDeLaFamille(regimes, REGIMES_DE_SCENE) ? flowTestDeSceneSchema
    : estDeLaFamille(regimes, REGIMES_DU_MONDE) ? flowTestDuMondeSchema
      : regimes[VOIES_DU_TEST] === 'admis' ? flowTestAVoiesSchema
        : regimes[JETEUR_DU_TEST] === 'admis' ? flowTestAJeteurSchema : flowTestSchema;
  const enFile = regimes[PAR_ADVERSAIRE_ENGAGE] === 'admis';
  const flow = arbreDeFlow<z.output<typeof effectOp>, TestDeFluxLePlusLarge, CoutDuChoix, z.output<typeof condition>, NoeudsDe<R>>(effectOp, condition, coutDuChoixSchema, testDeFlux, {
    noeuds: [...(enFile ? ['pourChaque'] as const : []), ...(regimes[QUANTITES] === 'admis' ? ['quantite'] as const : []), ...(regimes[REPETITIONS] === 'admis' ? ['repeter'] as const : []), ...(regimes[REPARTITIONS] === 'admis' ? ['repartition'] as const : [])],
    parLaCible: regimes[CHOIX_DE_LA_CIBLE] === 'admis',
  });

  const triggeredEffect = effetDeclencheSur(flow, enFile);

  /**
   * `ShipCrewHit` (`src/data/schemas/catalogue/shipCriticals.ts`) — ce qu'un Critique de coque ou un Problème de véhicule
   * fait à ceux que la coque porte. Le porteur dit QUI encaisse (`crewTarget`, REQUIS) ; l'ISSUE est faite d'ops CERTAINES
   * (`ops` — MSRC 07 l.82), d'une épreuve (le nœud `test` du Flow, dont la branche d'échec porte la conséquence —
   * MDG 13 l.761, MSRC 07 l.78/l.94), ou des deux, les ops d'abord (SWC 05 l.95, l.173-174).
   */
  const shipCrewHit = marquerProduit(nommerChamps(z
    .strictObject({
      crewTarget: crewTargetSchema,
      test: noeudTest(flow, { difficulteRequise: true, echecSeulServi: 'plat' }).optional(),
      ops: executeesDe(gameOp).optional(),
    })
    .superRefine((v, ctx) => {
      if (!v.test && !v.ops?.length) {
        ctx.addIssue({
          code: 'custom',
          message: 'un coup à l’équipage porte une conséquence certaine (`ops`), une épreuve (`test`), ou les deux.',
        });
      }
    }), { crewTarget: { label: "cible d’équipage" }, test: { label: "Test" }, ops: { label: "opérations" } }), 'construire', 'shipCrewHit');

  /** Le Test d'une réparation : une Compétence, une Caractéristique, ou un Test d'équipage. MDG 13 l.690 ; MDG 14 l.116-120 */
  const testDeReparation = structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    ...jetSchema.shape,
    crewTestType: ref('crewTestType').optional(),
    difficulty: difficultySchema,
  }).refine((v) => (v.crewTestType === undefined) !== (v.skill === undefined && v.characteristic === undefined), { message: 'une réparation se joue par un Test d’équipage, ou par une Compétence ou une Caractéristique.' }), {
    ...metaDesChamps(jetSchema, { exigees: true }), crewTestType: { label: 'Test d’équipage' }, difficulty: { label: 'Difficulté' },
  }), 'construire', 'testDeReparation'), DU_CRITIQUE_DE_COQUE);

  /** La ligne « Réparation » d'un Critique de coque. MDG 13 l.690-764 ; MSRC 07 l.80-86 */
  const reparationDeCritique = z.union([
    variante('À remplacer', enumNomme({ remplacer: 'à remplacer' })),
    variante('Par des Tests', structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
      reperage: testDeReparation.optional(),
      essais: z.array(structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
        test: testDeReparation,
        dr: z.number().int().positive().optional(),
        /** EDOC 07 l.255 */
        materiel: ref('trapping').optional(),
      }), {
        test: { label: 'Test' }, dr: { label: 'DR à réunir', hint: 'Absent : un Test simple' },
        materiel: { label: 'pièce de rechange', hint: 'Usée par la réussite ; elle dispense d’outils et d’atelier' },
      }), 'construire', 'essaiDeReparation'), DU_CRITIQUE_DE_COQUE)).min(1),
      minutes: z.number().int().positive().optional(),
      lieu: enumNomme({ caleSeche: 'en cale sèche', atelier: 'à l’atelier d’une ville' }).optional(),
      fortune: passifsDe().optional(),
    }), {
      reperage: { label: 'repérage', hint: 'Le Test qui trouve l’avarie, avant de la réparer' },
      essais: { label: 'Tests au choix' },
      minutes: { label: 'minutes', hint: 'Le temps d’un essai hors du combat, réussi ou non ; absent : les heures de la rangée' },
      lieu: { label: 'lieu', hint: 'Absent : là où est la coque' },
      fortune: { label: 'réparation de fortune', hint: 'Ce que la rangée fait encore une fois réparée ; absente : la réparation la lève' },
    }), 'construire', 'reparationDeCritique'), DU_CRITIQUE_DE_COQUE)),
  ]);

  /** Ce qui aggrave la rangée au Test d'équipage manqué de `drDEchec` DR ou plus. MDG 13 l.725 */
  const ruptureDeCritique = structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    crewTestType: ref('crewTestType'),
    drDEchec: z.number().int().positive(),
    ops: executeesDe(gameOp),
  }), {
    crewTestType: { label: 'Test d’équipage' }, drDEchec: { label: 'DR d’échec' }, ops: { label: 'opérations' },
  }), 'construire', 'ruptureDeCritique'), DU_CRITIQUE_DE_COQUE);

  /** Ce que subit qui monte à la station que l'avarie menace. MDG 13 l.707 */
  const chuteALaMontee = structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    chance: z.number().int().min(1).max(99),
    coup: shipCrewHit,
  }), { chance: { label: 'chances sur cent' }, coup: { label: 'coup à qui monte' } }), 'construire', 'chuteALaMontee'), DU_CRITIQUE_DE_COQUE);

  /** EW 19 l.126-130 */
  const siVise = structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    localisation: ref('localisationDeCoque'),
    par: z.string().optional(),
    fois: z.literal(2).optional(),
  }).refine((v) => (v.par === undefined) !== (v.fois === undefined), { message: 'une visée remplace la rangée (`par`) ou la double (`fois`), l’un des deux.' }), {
    localisation: { label: 'Localisation visée' },
    par: { label: 'Rangée jouée à la place', texte: { regime: 'technique' } },
    fois: { label: 'Fois où la rangée se joue' },
  }), 'construire', 'siVise'), DU_CRITIQUE_DE_COQUE);

  /** `ShipCritEntry` (`src/data/schemas/catalogue/shipCriticals.ts`) — une rangée de Critique de coque, à fourchette quand
   *  sa table se tire. MDG 13 l.692-764 ; MSRC 07 l.72-94 */
  const shipCritEntry = structureDuDomaine(marquerProduit(nommerChamps(proseAdressable(z.strictObject({
    min: plageSchema.shape.min.optional(),
    max: plageSchema.shape.max.optional(),
    id: z.string(),
    label: z.string(),
    /** EW 19 l.126-130 */
    siVise: z.array(siVise).min(1).optional(),
    /** EW 17 l.32, l.36 */
    relanceSi: conditionSurLaVue('Relance d’un Critique de coque').optional(),
    /** EW 17 l.40 */
    ops: executeesDe(z.lazy((): z.ZodType<GameOpDeSceneAuteur> => mecaniqueDe({ [QUANTITES]: 'admis', opsDuNavire: 'admis' }).gameOp)).optional(),
    passive: passifsDe().optional(),
    /** MDG 13 l.690-764 ; MSRC 07 l.80-86 */
    reparation: reparationDeCritique.optional(),
    /** MDG 13 l.725 */
    rupture: ruptureDeCritique.optional(),
    /** MDG 13 l.707 */
    aLaMontee: chuteALaMontee.optional(),
    shrapnel: z.number().optional(),
    hullCrits: tirageSchema.optional(),
    /** MDG 12 l.349 ; MSRC 12 l.265 */
    critiquesA: refs('localisationDeCoque', { min: 1 }).optional(),
    /** MDG 12 l.349 ; MSRC 12 l.265 */
    detruitLeMoteur: z.literal(true).optional(),
    crewHit: shipCrewHit.optional(),
    /** MDG 13 l.760, l.762, l.764 */
    exige: refs('navalTrait', { min: 1 }).optional(),
    /** MDG 13 l.711, l.724, l.762, l.764 */
    prive: refs('navalTrait', { min: 1 }).optional(),
    /** Le problème que la coque en marche subit à la place des ops et du coup de la rangée. SWC 05 l.67 */
    problemeEnMarche: ref('problemeDeVehicule').optional(),
    /** MSRC 07 l.94 */
    sansAvarie: z.literal(true).optional(),
    note: z.string().optional(),
  }), { type: 'critiques-de-coque', exigeProse: false, porteurs: ['descRef'] }).superRefine((v, ctx) => {
    if ((v.note === undefined) === (v.descRef === undefined)) ctx.addIssue({ code: 'custom', path: ['note'], message: 'Un seul texte : la note du livre, ou l’adresse de son passage.' });
  }).check(controlerLaJaugeDeLaCoque), { ...metaDesChamps(plageSchema, { exigees: true }), id: { label: "identifiant"  , texte: { regime: "technique"} }, label: { label: "libellé"  , texte: { regime: "designation"} }, ...META_PROSE, siVise: { label: 'si le coup visait', hint: 'Ce que la visée du coup change à la rangée tirée, avant sa relance' }, relanceSi: { label: 'relancée si', hint: 'Jugée sur la coque quand la rangée tombe : le dé se rejette' }, ops: { label: "opérations" }, passive: { label: "modificateurs passifs" }, reparation: { label: "réparation" }, rupture: { label: "se brise au Test manqué" }, aLaMontee: { label: "à la montée" }, shrapnel: { label: "éclats" }, hullCrits: { label: "Critiques de coque"  , texte: { regime: "technique"} }, critiquesA: { label: "Critiques à d’autres localisations" }, detruitLeMoteur: { label: "détruit le moteur" }, crewHit: { label: "coup à l’équipage" }, exige: { label: "exige du navire", hint: 'Les Traits et Améliorations sans lesquels la rangée ne joue pas' }, prive: { label: "prive le navire de", hint: 'Les Traits et Améliorations sans effet tant que le Critique est au registre' }, problemeEnMarche: { label: "problème subi à la place, en marche" }, sansAvarie: { label: "sans avarie de la coque" }, note: { label: "note"  , texte: { regime: "narration",horsContrat: { motif: "catalogue",preuve: "src/data/schemas/defs/mer/critiques-de-coque.ts:schema"}} } }), 'construire', 'shipCritEntry'), DU_CRITIQUE_DE_COQUE);

  for (const noeud of [gameOp, gameOpPassif, effectOp, flow]) REGIMES_DES_NOEUDS.set(noeud, regimes);
  const catalogue: Readonly<Record<string, z.ZodType>> = opDefs;
  return { regimes, opDefs: catalogue, condition, gameOp, gameOpPassif, effectOp, flow, triggeredEffect, shipCrewHit, shipCritEntry, reparationDeCritique };
}

/**
 * La famille mécanique d'un porteur, au régime de ses champs à choix et réservés. Mémoïsée par la forme
 * canonique de `regimes` (entrées triées, `specSeule` retiré) : `mecaniqueDe({})` est la famille FERMÉE, dont les
 * exports ci-dessous sont l'instance.
 */
export function mecaniqueDe<R extends Regimes>(regimes: R): FamilleMecanique<R>;
export function mecaniqueDe(regimes: Regimes): FamilleMecanique {
  const entrees = (Object.entries(regimes) as [string, RegimeDePorteur | 'admis' | undefined][])
    .filter(([, r]) => r !== undefined && r !== 'specSeule')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const declares: readonly string[] = [...CHAMPS_A_CHOIX, ...CHAMPS_RESERVES, ...CONDITIONS_RESERVEES.map((k) => `condition.${k}`), 'formule', ...CLASSES_RESTREINTES, SUSPENSIONS_PASSIVES, VOIES_DU_TEST, JETEUR_DU_TEST, PAR_ADVERSAIRE_ENGAGE, QUANTITES, REPETITIONS, CHOIX_DE_LA_CIBLE, TEMOINS_DE_L_EVENEMENT, CIBLES_DU_SORT, DUREE_DE_LA_SOURCE, REPARTITIONS, MALADIE_DU_SYMPTOME];
  for (const [champ] of entrees) {
    if (!declares.includes(champ)) {
      throw new Error(`mecaniqueDe : « ${champ} » n'est aucun régime déclaré (${declares.join(', ')}).`);
    }
  }
  const cle = JSON.stringify(entrees);
  let famille = FAMILLES.get(cle);
  if (!famille) {
    famille = construire(Object.fromEntries(entrees) as Regimes);
    FAMILLES.set(cle, famille);
  }
  return famille;
}

export const FERMEE = mecaniqueDe({});
/** La famille des listes jouées une fois par héros visé (`REGIMES_DES_HEROS_VISES`). #5676 */
const DES_HEROS_VISES = mecaniqueDe(REGIMES_DES_HEROS_VISES);
/** La famille des ops d'un jet à seuils (op `rollThreshold`) : le document de sa source juge leur durée (`portesSansDuree`). AU2 24 l.90 */
const A_LA_DUREE_DE_LA_SOURCE = mecaniqueDe({ [DUREE_DE_LA_SOURCE]: 'admis' });
/** La famille des ops d'une op différée (`REGIMES_D_UNE_DIFFEREE`). */
const DIFFEREES = mecaniqueDe(REGIMES_D_UNE_DIFFEREE);
/** La famille des effets déclenchés d'un effet actif (op `effetsDeclenches`). DSLF 022 l.48 ; PDTC 27 l.63 */
const D_UN_EFFET_ACTIF = mecaniqueDe({ 'condition.cibleEnVue': 'admis', opsDesHerosVises: 'admis', ...REGIMES_DES_EFFETS_DECLENCHES });
/** La famille de la feuille de scène `ops` et des Flows que `runFlow` joue (`REGIMES_DE_SCENE`). #5663 */
const DE_SCENE = mecaniqueDe(REGIMES_DE_SCENE);
const DU_WALKER = mecaniqueDe(REGIMES_DU_WALKER);
const DE_TRAVERSEE = mecaniqueDe({ ...REGIMES_DU_WALKER, [DUREE_DE_LA_SOURCE]: 'admis' });
export const OP_DEFS: Readonly<Record<string, z.ZodType<unknown>>> = FERMEE.opDefs;
/** L'op qu'admet la famille fermée, à la sortie comme au parse : hors des classes à chemin restreint (`OPS_A_CHEMIN_RESTREINT`). */
export const gameOpSchema: z.ZodType<Exclude<GameOpAuteur, { op: OpsRefusees<Record<never, never>> }>> = FERMEE.gameOp;

export function passifsDe(op?: undefined, catalogueSeul?: typeof OBJETS_DU_PROJET): z.ZodType<PassifAuteur[]>;
export function passifsDe<O extends { op: string }>(op: z.ZodType<O>, catalogueSeul?: typeof OBJETS_DU_PROJET): z.ZodType<FormePassive<O>[]>;
export function passifsDe(op?: z.ZodType<{ op: string }>, catalogueSeul?: typeof OBJETS_DU_PROJET): z.ZodType<{ op: string }[]> {
  const regimes = regimesDuNoeud(op);
  if (op && !regimes) throw new Error('Une liste passive attend les opérations d’une famille mécanique.');
  return listePassive(regimes, catalogueSeul);
}

/** La liste passive de la famille `regimes`, sinon de la famille fermée. */
function listePassive<P>(regimes?: Regimes, catalogueSeul?: typeof OBJETS_DU_PROJET): z.ZodType<P> {
  // Les charges imbriquées peuvent construire leur liste avant la famille fermée.
  const liste = z.array(z.lazy(() => (regimes ? mecaniqueDe(regimes).gameOpPassif : FERMEE.gameOpPassif) as z.ZodType<{ op: string }>)).superRefine(refuserCeQuUnPassifNeGardePas);
  const passive = catalogueSeul ? ouvrirPortees(liste, [catalogueSeul], 'vide') : liste;
  REGIMES_DES_LISTES.set(passive, 'passive');
  return listeSansCle(passive) as unknown as z.ZodType<P>;
}

/** Le passif d'un symptôme ou d'une Qualité : il admet la suspension de Talents sans durée (régime `suspensionsPassives`).
 *  CRB 039 l.187 ; ZI 13 l.906 */
export const passifQuiSuspend = () => passifsDe(mecaniqueDe({ suspensionsPassives: 'admis' }).gameOp);

/** Liste d'ops EXÉCUTÉE (`applyOps`, ou un interprète restreint : `appliquerLesOpsDeNaissance`, `applyOnFailInline`) : `auTotal` y
 *  marque, sous `applyOps`, les modificateurs de Caractéristique qu'elle porte (#3060). */
export function executeesDe(): z.ZodArray<typeof gameOpSchema>;
export function executeesDe<S extends z.ZodType>(op: S): z.ZodArray<S>;
export function executeesDe(op: z.ZodType = gameOpSchema): z.ZodArray<z.ZodType> {
  const liste = listeSansCle(z.array(op));
  REGIMES_DES_LISTES.set(liste, 'executee');
  return liste;
}
/** Liste d'ops EXÉCUTÉE au dialecte du Péché (régime `formule: 'peche'`), portée par une rangée de `miscast.json`. LDB 40 l.46 */
export const opsAuPecheSchema = executeesDe(mecaniqueDe({ formule: 'peche', ...REGIMES_DU_CONTRECOUP }).gameOp);
/** Une op de rangée de contrecoup, le Péché lié (`lierLesOps`, `engine/miscast.ts`). */
export const opDeContrecoupSchema = mecaniqueDe(REGIMES_DU_CONTRECOUP).gameOp;
export const flowSchema: z.ZodType<FlowAuteur> = FERMEE.flow;
/** La feuille `ops` de scène : les GameOp ciblées, ops du monde, de navire et attaques subies comprises. #5650 #5663 */
export const effectOpDeSceneSchema = DE_SCENE.effectOp;
/** L'effet déclenché d'une source énumérée par `effectSourcesOf` (`REGIMES_DES_EFFETS_DECLENCHES`). #5676 */
export const triggeredEffectSchema: SchemaDEffetDeclencheAuteur = mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).triggeredEffect;
