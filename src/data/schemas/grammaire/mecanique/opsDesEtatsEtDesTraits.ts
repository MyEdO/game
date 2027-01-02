/** Les ops des États, des Traits et de ce qu’un personnage sait. */
import { ARG_TEMPLATE, INDICE_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { nommerChamps, nommerNoeud, metaDesChamps } from '../meta';
import { z } from 'zod';
import {
  effetDurableSchema,
  contexteDeTestSchema,
  lesionEnConvalescenceSchema,
  enumNomme,
  gatingDeStatutSchema,
  conduiteDuCombattantSchema,
  prudenceDuConduitSchema,
  attaqueAIssueSchema,
  palierDuJetSchema,
  mauxTusSchema,
} from '../valeurs/enums';
import { ouReserve, perSLSchema } from '../valeurs/plages';
import { difficultySchema } from '../valeurs/difficulte';
import { charKeySchema } from '../valeurs/profil';
import { formulaSchema, formuleSansTirageSchema, messageDeTermeDeJet } from '../valeurs/formules';
import { champsDeCible, cibleUnique, CIBLE_UNIQUE, META_DE_CIBLE } from '../cibleDesignee';
import { listeSansCle } from '../liste-sans-cle';
import { entreeDe } from '../../catalogue/catalogue';
import { lireLesCiblesPsy, refuserLaFourchette, traitInstanceSchema } from '../reference';
import type { TraitPose } from '../reference';
import { idDe, marquerOpAtteinte, ref, refOuSpec, refs } from '../ref';
import { affinerAvecCatalogues, raffinementDeCatalogue } from '../raffinement';
import {
  CHAMPS_D_ECHEANCE,
  ECHEANCE_UNIQUE,
  META_D_ECHEANCE,
  champsDuModExecute,
  perteDeCaracteristiqueSchema,
  sorteDAcquisSchema,
  uneSeuleEcheance,
} from '../modsDuPorteur';
import { posteDuLieuSchema } from '../effectif';
import { CIBLE_D_APPARTENANCE } from '../sousListes';
import {
  senseSchema,
  declarerPayload,
  reserve,
  reserveVarieeSchema,
  formuleOuIndice,
  tirageDeCibleSchema,
  groupeTirableRefuse,
  sujetDuJetSchema,
  META_DE_DUREE_D_OBJET,
  executantSchema,
  controleDuTraitAIndice,
  loseTurnWhatSchema,
  loseTurnCauseSchema,
  soutienSchema,
  champsDePosePsy,
  ciblePsyDeGroupe,
  sourceDeLaPosePsy,
  refuserLaCibleHorsCiblage,
  metaDePosePsy,
  champsDIssueDeSeance,
  metaDIssueDeSeance,
  META_DE_PORTEE_DU_TEST,
  nomDOpTourImpose,
  nomDOpDeitySkillMod,
  deitySkillPickSchema,
  uniteDeDRSchema,
  MESSAGE_DUREE_DE_DIVINITE,
  nomDOpSkillDRBonus,
  aChoix,
  nomDOpLeverLEffetDurable,
  jetRelanceSchema,
  groupeDeLEffetSchema,
  META_DU_GROUPE_DE_L_EFFET,
} from './valeursDOp';
import { testDeReperageSchema, flowTestSchema, champsDePorteeDuTest, conditionDuTestSchema, menaceSchema } from './tests';
import type { TirageDeCible } from './valeursDOp';
import type { ConditionDuTest } from './tests';

/** Les ops des États, des Traits et de ce qu’un personnage sait. */
export const OPS_DES_ETATS_ET_DES_TRAITS = {
  healCaster: nommerChamps(z.strictObject({ op: z.literal('healCaster'), amount: formulaSchema }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 1 } }),
  gainAdvantage: nommerChamps(z.strictObject({ op: z.literal('gainAdvantage'), amount: formulaSchema, /** DPG 34 l.407 */ tantQuAuPoste: z.literal(true).optional() }), { op: { label: "opération"  }, tantQuAuPoste: { label: 'perdu en quittant la pièce', hint: 'Ou en devenant Engagé' }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  /** CRB 071 l.87 */
  gainFocus: nommerChamps(z.strictObject({ op: z.literal('gainFocus'), amount: formulaSchema }), { op: { label: "opération"  }, amount: { label: "DR gagnés" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 1 } }),
  topUpAdvantage: nommerChamps(z.strictObject({ op: z.literal('topUpAdvantage'), amount: formuleOuIndice }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  spendAdvantage: nommerChamps(z.strictObject({ op: z.literal('spendAdvantage'), amount: z.number().optional() }), { op: { label: "opération"  }, amount: { label: "quantité", neuve: 1 } }),
  /** Aucun Sort du Domaine `domain` ne vise plus le corps. Sans `domain`, le corps d'un mort est perdu, à jamais ou `jours` jours :
   *  aucun Sort ne le vise ni ne le relève, et rien ne le reconstitue. LDB 42 l.78, l.94, l.110 ; LDB 48 l.544 ; CRB 067 l.77, l.93, l.107 ; CRB 071 l.139 ;
   *  HEPG 42 l.151, l.213. `ame` : son âme est partie, et son corps reste. HEPG 42 l.201 */
  consacrerLeCorps: nommerChamps(z.strictObject({ op: z.literal('consacrerLeCorps'), domain: ref('domain').optional(), jours: z.number().int().positive().optional(), ame: z.literal(true).optional() })
    .refine((o) => !o.ame || (!o.domain && o.jours === undefined), { path: ['ame'], message: '`ame` ne touche pas au corps : sans `domain` ni `jours`.' })
    .refine((o) => !o.domain || o.jours === undefined, { path: ['jours'], message: '`jours` borne la perte du corps, sans `domain`.' }), { op: { label: "opération" }, domain: { label: "Domaine écarté", hint: 'Vide : le corps est perdu pour tout Sort', neuve: { id: '' } }, jours: { label: "jours" }, ame: { label: "âme partie", hint: 'Rien ne le reconstitue ; le corps reste' } }),
  /** `survie` : ce que le Point de Destin laisse à la place de la mort, au lieu de sortir de la rencontre ; sans
   *  Caractéristique, les seules Blessures. LRCC 23 l.301 ; EDO 51 l.52 */
  kill: nommerChamps(z.strictObject({
    op: z.literal('kill'),
    survie: nommerChamps(z.strictObject({ characteristic: charKeySchema.optional(), value: z.number().int().positive().optional(), blessures: z.number().int().min(0) })
      .refine((s) => (s.characteristic === undefined) === (s.value === undefined), { path: ['value'], message: 'La Caractéristique et sa valeur vont ensemble.' }), {
      characteristic: { label: 'Caractéristique' }, value: { label: 'valeur au profil' }, blessures: { label: 'Blessures restantes' },
    }).optional(),
  }), { op: { label: "opération"  }, survie: { label: 'sauvé par le Destin' } }),
  /** Le mort tué depuis `depuis` au plus revient à lui, `blessures` rendues ; un décapité reste mort. VDM 39 l.29 */
  ranimer: nommerChamps(z.strictObject({ op: z.literal('ranimer'), depuis: nommerChamps(z.strictObject({ minutes: z.number().int().positive() }), { minutes: { label: 'minutes' } }), blessures: formulaSchema }), {
    op: { label: "opération" }, depuis: { label: 'tué depuis au plus' }, blessures: { label: 'Blessures rendues', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 1 },
  }),
  /** LDB 09 l.260 */
  preventInfection: nommerChamps(z.strictObject({ op: z.literal('preventInfection') }), { op: { label: "opération"  } }),
  /** Retire `jours` jours à la convalescence de la plus longue lésion de l'une des sortes `lesions`. MSRC 10 l.23 */
  convalescenceAbregee: nommerChamps(z.strictObject({ op: z.literal('convalescenceAbregee'), lesions: listeSansCle(z.array(lesionEnConvalescenceSchema).min(1)), jours: z.number().int().positive() }), { op: { label: "opération" }, lesions: { label: "lésions", neuve: ['fracture'] }, jours: { label: "jours" } }),
  /** Ce que le porteur gagne à la guérison de la journée en cours : la Difficulté du Test de récupération, une journée de
   *  repos de plus. MSRC 10 l.177, l.201 */
  guerisonDuJour: nommerChamps(z.strictObject({ op: z.literal('guerisonDuJour'), difficulty: difficultySchema.optional(), repos: z.literal(true).optional() })
    .refine((o) => o.difficulty !== undefined || o.repos !== undefined, { message: 'La guérison de la journée change sa Difficulté ou son repos.' }), { op: { label: "opération" }, difficulty: { label: "Difficulté du Test de récupération" }, repos: { label: "journée de repos", neuve: true } }),
  /** LDB 18 l.309 */
  aideMedicale: nommerChamps(z.strictObject({ op: z.literal('aideMedicale') }), { op: { label: "opération"  } }),
  /** Ce que retire de se laver et de se changer (`faireLaToilette`). LDB 46 l.68 ; CRB 042 l.47 ; PDTC 27 l.69 */
  toilette: nommerChamps(z.strictObject({ op: z.literal('toilette') }), { op: { label: "opération" } }),
  /** LDB 18 l.340 ; TAV 16 l.89 */
  nourrir: nommerChamps(z.strictObject({ op: z.literal('nourrir'), enCas: z.literal(true).optional() }), { op: { label: "opération"  }, enCas: { label: "en-cas" } }),

  /** LDB 85 l.325, l.447 */
  damageWornGear: nommerChamps(z.strictObject({ op: z.literal('damageWornGear') }), { op: { label: "opération"  } }),
  /** `ceRound` : ce Round seul, l'actif perdant ce qui lui reste de son tour ; absent, le prochain tour. EERC 022 l.59 */
  loseTurn: nommerChamps(z.strictObject({ op: z.literal('loseTurn'), what: loseTurnWhatSchema.optional(), cause: loseTurnCauseSchema.optional(), ceRound: z.literal(true).optional(), count: z.number().int().positive().optional() }), { op: { label: "opération"  }, what: { label: "objet"  }, cause: { label: "cause"  }, ceRound: { label: "ce Round seulement" }, count: { label: "tours", hint: "S’ajoutent à ceux que le porteur perd déjà ; vide : son prochain tour" } }),

  /** Passif d'une aura : l'émetteur soutient qui la reçoit sur chacun de ces Tests (`assiste`, `engine/skills.ts`) ; une
   *  Compétence sans Spécialisation vaut pour toutes (`refCouvre`) ; `bonus` : son Soutien, au lieu de celui de tout aidant
   *  (`assistBonus`). ADE3 71 l.11 ; VDM 83 l.134 */
  assistance: nommerChamps(z.strictObject({ op: z.literal('assistance'), ...soutienSchema.shape }),
    { op: { label: 'opération' }, ...metaDesChamps(soutienSchema, { exigees: true }), tests: { label: 'Tests soutenus', neuve: [{ skill: { id: '' } }] } }),
  /** Passif : le porteur teste sa Compétence `skill` à la place de chacun de ces Tests (`competenceEmployee`,
   *  `engine/skills.ts`) ; `psychType` : celui d'une Caractéristique pour ce seul Trait Psychologique ; `etat` : celui qui retire
   *  cet État ; `characteristic` : une Caractéristique s'impose à la place, tant que le porteur a cet État. VDM 83 l.110-126 ; LDB 48 l.351 */
  competenceALaPlace: nommerChamps(z.strictObject({
    op: z.literal('competenceALaPlace'),
    skill: refOuSpec('skill').optional(),
    characteristic: charKeySchema.optional(),
    /** Les seuls Tests que l'auteur du Sort tente face au porteur : c'est lui qui emploie la Compétence. HEPG 37 l.101 */
    contreLePorteur: z.literal(true).optional(),
    tests: listeSansCle(z.array(nommerChamps(z.strictObject({ ...sujetDuJetSchema.shape, psychType: ref('psychology').optional(), etat: ref('etat').optional() })
      .refine((t) => (t.skill === undefined) !== (t.characteristic === undefined), 'Un Test remplacé nomme une Compétence ou une Caractéristique, l’une des deux.'),
    { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), psychType: { label: 'Trait Psychologique', hint: 'Absent : tout Test' }, etat: { label: 'État à retirer', hint: 'Absent : tout Test' } })).min(1)),
  }).refine((o) => (o.skill === undefined) !== (o.characteristic === undefined), 'Une Compétence ou une Caractéristique se teste à la place, l’une des deux.')
    .refine((o) => o.characteristic === undefined || (o.tests.length === 1 && o.tests[0].etat !== undefined), { path: ['tests'], message: 'Une Caractéristique ne s’impose qu’au Test qui retire un État (`etat`), tant que le porteur l’a.' }),
  { op: { label: 'opération' }, skill: { label: 'Compétence employée', neuve: { id: '' } }, characteristic: { label: 'Caractéristique imposée' }, contreLePorteur: { label: 'par l’auteur du Sort, face au porteur', hint: 'Absent : par le porteur, à tout Test' }, tests: { label: 'Tests remplacés', neuve: [{ skill: { id: '' } }] } }),
  /** LDB 10 l.860, l.911 ; CRB 021 l.270, l.324 */
  nourrirLesSiens: nommerChamps(z.strictObject({
    op: z.literal('nourrirLesSiens'), autres: formuleSansTirageSchema, milieux: refs('milieu', { min: 1 }), outils: refs('trapping', { min: 1 }), enRoute: z.literal(true).optional(),
  }), {
    op: { label: "opération" }, autres: { label: "autres personnes nourries", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 1 },
    milieux: { label: "milieux", texte: { regime: "technique" }, neuve: [''] }, outils: { label: "outils, l’un d’eux", texte: { regime: "technique" }, neuve: [''] }, enRoute: { label: "en route seulement, hors marche forcée" },
  }),
  /** `grantTrait` — le Trait OCTROYÉ est un Trait posé (`traitInstanceSchema`), son Indice lu sur le lanceur
   *  (LDB 47 l.439). Sa Cible est
   *  posée (`trait.arg`) ou TIRÉE (`cible`, `pick` tirages sur une table de Cibles) : EDOC 084 l.166, l.183.
   *  `indiceParDR` s'ajoute à l'Indice au DR du jet : LDB 47 l.418. */
  grantTrait: declarerPayload({
    op: z.literal('grantTrait'),
    trait: traitInstanceSchema,
    /** L'Indice du Trait est celui de l'instance porteuse (`opAvecLArgument`, `engine/flowCore`). RM 05 l.237 */
    indice: enumNomme({ [INDICE_TEMPLATE]: 'valeur de l’indice' }).optional(),
    choix: reserve(z.literal(true).optional()),
    /** DPG 34 l.33 */
    sAjoute: reserve(z.literal(true).optional()),
    /** Tant qu'il dure, seul cet octroi du Trait déclenche ses effets. TT 11 l.176 */
    remplace: z.literal(true).optional(),
    target: tirageDeCibleSchema.optional(),
    indiceParDR: perSLSchema.optional(),
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
    durationRounds: formulaSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    jusquALaFinDuProchainTour: CHAMPS_D_ECHEANCE.jusquALaFinDuProchainTour,
    finDeRencontre: z.literal(true).optional(),
    pourLaProchaineAventure: champsDuModExecute.pourLaProchaineAventure,
  }, { op: { label: "opération" }, trait: { label: "Trait" }, indice: { label: "Indice du porteur" }, choix: { label: "Choisir la spécialisation" }, sAjoute: { label: "s’ajoute", hint: "L’Indice s’ajoute à la Peur que le porteur inspire déjà" }, remplace: { label: "à la place du sien", hint: "Le même Trait déjà porté se tait tant que celui-ci dure" }, target: { label: "Cible tirée" }, indiceParDR: { label: "Indice par DR" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, durationRounds: { label: "durée en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationMinutes: { label: "durée en minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationHours: { label: "durée en heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jusquALaFinDuProchainTour: META_D_ECHEANCE.jusquALaFinDuProchainTour, finDeRencontre: { label: 'jusqu’à la fin de la rencontre' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }, raffinementDeCatalogue((lire) => {
    const { specAuCatalogue } = lire.specialisations('trait');
    const cat = lire.catalogueLu('trait', 'obsessions.json', 'tables.json');
    const lireLeTrait = (id: string) => entreeDe('traits', id, cat());
    return (o, ctx) => {
      if (!uneSeuleEcheance(o)) ctx.addIssue({ code: 'custom', ...ECHEANCE_UNIQUE });
      const { id, arg } = o.trait as TraitPose;
      refuserLaFourchette(o.trait as TraitPose, ctx, ['trait']);
      const cible = o.target as TirageDeCible | undefined;
      if (o.sAjoute && lireLeTrait(id)?.capabilities?.psychType !== 'peur') {
        ctx.addIssue({ code: 'custom', path: ['sAjoute'], message: `Trait « ${id} » : seul l’Indice de la Peur s’ajoute à celui que le porteur a déjà.` });
      }
      if (o.choix && (!lireLeTrait(id)?.capabilities?.spellcaster || arg !== undefined || cible)) {
        ctx.addIssue({ code: 'custom', path: ['choix'], message: `Trait « ${id} » : le choix exige un Trait de lanceur de sorts, sans argument déjà posé ni Cible tirée.` });
      }
      if (!cible) return;
      if (arg !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['target'], message: `Trait « ${id} » : sa Cible est posée (« trait.arg ») ou tirée (« target »), jamais les deux.` });
      }
      const refuse = groupeTirableRefuse(cible.table.id, id, specAuCatalogue, cat());
      if (refuse) {
        ctx.addIssue({ code: 'custom', path: ['target'], message: `Trait « ${id} » : la table de Cibles « ${cible.table.id} » tire un Groupe absent du catalogue de spécialisations de ce Trait (« ${refuse} »…).` });
      }
    };
  })),
  /** Pose d'AUTEUR d'un état psychologique ; celle d'une Peur ou d'une Terreur la fait éprouver à sa source (`OpsCtx.onFrayeur`). LDB 21 l.25, l.54-56 */
  beginPsych: nommerChamps(affinerAvecCatalogues(z.strictObject({
    ...champsDePosePsy,
    target: ciblePsyDeGroupe.optional(),
    /** Le lanceur lui-même, sinon le Sort (`OpsCtx.onFrayeur`). VDM 63 l.303 */
    source: sourceDeLaPosePsy.optional(),
  }), (lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    const psy = lire.catalogueLu('psychology');
    return (o, ctx) => {
      refuserLaCibleHorsCiblage(o.psychType.id, o.target, ctx, ciblage);
      const resolution = entreeDe('psychologies', o.psychType.id, psy())?.resolution;
      // LDB 21 l.25, l.54-56 ; R1 de #6901
      if (o.indice === undefined && (resolution === 'etendu' || resolution === 'terreur')) {
        ctx.addIssue({ code: 'custom', path: ['indice'], message: `« ${o.psychType.id} » se résout contre son Indice : « indice » est requis.` });
      }
      if (o.active !== undefined && resolution === 'terreur') {
        ctx.addIssue({ code: 'custom', path: ['active'], message: `« ${o.psychType.id} » se joue par son Test : « active » ne la pose pas telle quelle.` });
      }
      if (o.source !== undefined && resolution !== 'etendu' && resolution !== 'terreur') {
        ctx.addIssue({ code: 'custom', path: ['source'], message: `« ${o.psychType.id} » ne s'éprouve contre aucune source : « source » n'y a pas d'objet.` });
      }
    };
  }), { ...metaDePosePsy, target: { label: 'Cible', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, source: { label: 'causé par' } }),
  /** Fin des états d'un TYPE, de ceux d'un type qu'une action d'une source a causés (`sourceId` et `cause`, posés à
   *  l'exécution), ou de l'INSTANCE dont l'effet porte l'op (`instance`, réservé à la famille de `defs/sante/psychology.ts` :
   *  ailleurs aucune instance ne voyage dans le contexte). LDB 09 l.204, l.287 */
  endPsych: declarerPayload({
    op: z.literal('endPsych'),
    psychType: ref(idDe('psychology', undefined, { nue: true })).optional(),
    sourceId: reserve(z.string().optional()),
    cause: reserve(ref('action').optional()),
    instance: reserve(z.literal('courante').optional()),
  }, { op: { label: "opération" }, psychType: { label: "état psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" }, neuve: { id: '' } }, sourceId: { label: "source de l’état", texte: { regime: "technique", usage: "identifiant de la source à l’exécution" } }, cause: { label: "action qui l’a causé" }, instance: { label: "l’instance en cours" } }, z.superRefine((o, ctx) => {
    if ((o.psychType === undefined) === (o.instance === undefined)) ctx.addIssue({ code: 'custom', message: 'fin d’état psychologique : « psychType » (un état du catalogue) OU « instance » (celle de l’effet qui porte l’op), exactement l’un des deux.' });
    if ((o.sourceId === undefined) !== (o.cause === undefined) || (o.sourceId !== undefined && o.psychType === undefined)) ctx.addIssue({ code: 'custom', message: 'fin d’état psychologique : « sourceId » et « cause » visent ensemble les états d’un « psychType ».' });
  })),
  /** `envers` (sorts, Qualités, rangées d'une table d'accueil), `resistanceSiAmis` et les durées (sorts), et `auChoix`, le
   *  Trait que choisit la cible, ou l'auteur qui désigne aussi `envers` qui, sont réservés : une mutation ou une maladie, qui
   *  pose son Trait sans `applyOps`, les refuse au parse. Projeté par une aura, `envers: 'porteur'` vise qui la porte. VDM 63 l.78-81 ; GMB 33 l.27-31 ; TOS 28 l.133-136 ; LDB 40 l.80 */
  grantPsychTrait: declarerPayload({
    op: z.literal('grantPsychTrait'),
    psychType: ref(idDe('psychology', undefined, { nue: true })).optional(),
    target: ciblePsyDeGroupe.optional(),
    auChoix: reserve(listeSansCle(z.array(nommerChamps(z.strictObject({ psychType: ref(idDe('psychology', undefined, { nue: true })), target: ciblePsyDeGroupe.optional() }), { psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, target: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } })).min(2)).optional()),
    envers: reserve(enumNomme({ personneChoisie: 'une personne choisie', porteur: 'le porteur de l’effet' }).optional()),
    /** `figerLEvenement` en fait la `cible`. HEPG 49 l.45 */
    groupeAdverse: reserve(z.literal(true).optional()),
    /** HEPG 49 l.45 */
    remplacant: reserve(ref(idDe('psychology', undefined, { nue: true })).optional()),
    resistanceSiAmis: reserve(z.lazy(() => flowTestSchema).optional()),
    durationRounds: reserve(formulaSchema.optional()),
    durationHours: reserve(formulaSchema.optional()),
    durationWeeks: reserve(formulaSchema.optional()),
  }, { op: { label: "opération" }, psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" }, neuve: { id: '' } }, durationRounds: { label: "durée en Rounds", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, target: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, auChoix: { label: "au choix" }, envers: { label: "envers une personne" }, groupeAdverse: { label: "envers le Groupe adverse", hint: "Le Groupe que portent le plus d’adversaires debout, lu à l’événement" }, remplacant: { label: "Trait de remplacement", hint: "Donné à la place du premier quand la cible l’a déjà envers cette Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, resistanceSiAmis: { label: "résistance si amis" }, durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationWeeks: { label: "durée en semaines", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }, raffinementDeCatalogue((lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    return (o, ctx) => {
      if ((o.psychType === undefined) === (o.auChoix === undefined) || (o.auChoix !== undefined && o.target !== undefined)) {
        ctx.addIssue({ code: 'custom', message: 'octroi d’un Trait psychologique : un « psychType » et sa Cible, OU les Traits « auChoix », exactement l’un des deux.' });
        return;
      }
      if (o.durationHours !== undefined && o.durationWeeks !== undefined) ctx.addIssue({ code: 'custom', path: ['durationWeeks'], message: 'Une durée de Trait psychologique s’exprime en heures ou en semaines.' });
      if (o.resistanceSiAmis !== undefined && o.envers !== 'personneChoisie') ctx.addIssue({ code: 'custom', path: ['resistanceSiAmis'], message: '« resistanceSiAmis » suit la personne choisie : « envers » la désigne.' });
      for (const { psychType, target: cible } of (o.auChoix ?? []) as { psychType: { id: string }; target?: unknown }[]) {
        refuserLaCibleHorsCiblage(psychType.id, cible, ctx, ciblage);
        if (o.envers !== undefined && cible !== undefined) ctx.addIssue({ code: 'custom', path: ['envers'], message: '« envers » et « target » sont exclusifs : la Cible est un Groupe posé, ou une personne.' });
      }
      if (o.psychType === undefined) return;
      const type = (o.psychType as { id: string }).id;
      refuserLaCibleHorsCiblage(type, o.target, ctx, ciblage);
      if (o.envers !== undefined && o.target !== undefined) ctx.addIssue({ code: 'custom', path: ['envers'], message: '« envers » et « target » sont exclusifs : la Cible est un Groupe posé, ou une personne.' });
      if (o.groupeAdverse && (o.envers !== undefined || o.target !== undefined)) ctx.addIssue({ code: 'custom', path: ['groupeAdverse'], message: '« groupeAdverse », « envers » et « target » sont exclusifs : la Cible se lit à l’événement, ou se pose.' });
      for (const [champ, vise] of [['groupeAdverse', o.groupeAdverse ? type : undefined], ['remplacant', (o.remplacant as { id: string } | undefined)?.id]] as const)
        if (vise !== undefined && !ciblage.varianteAdmise(vise, 'groupe')) ctx.addIssue({ code: 'custom', path: [champ], message: `« ${vise} » ne vise pas un Groupe : voir ses « targets » (psychology.json).` });
      if (o.envers !== undefined && !ciblage.varianteAdmise(type, 'individu')) ctx.addIssue({ code: 'custom', path: ['envers'], message: `« ${type} » ne vise pas un individu : voir ses « targets » (psychology.json).` });
    };
  })),
  removePsychTrait: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('removePsychTrait'), psychType: ref(idDe('psychology', undefined, { nue: true })).optional(), target: ciblePsyDeGroupe.optional() }), (lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    return (o, ctx) => {
      if (o.target !== undefined && !o.psychType) ctx.addIssue({ code: 'custom', path: ['target'], message: '« target » vise une instance d’un Trait : « psychType » est requis.' });
      else if (o.psychType) refuserLaCibleHorsCiblage(o.psychType.id, o.target, ctx, ciblage);
    };
  }), { op: { label: "opération" }, psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, target: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
  removeTrait: nommerChamps(z.strictObject({ op: z.literal('removeTrait'), trait: ref('trait') }), { op: { label: "opération"  }, trait: { label: "Trait" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} } }),
  /** La bête possédée visée naît en Personnage et apprend le Trait du lien. ADE3 68 l.5-41 ; ADE3 70 l.11-21 */
  lierLaBete: nommerChamps(z.strictObject({ op: z.literal('lierLaBete'), trait: ref('trait') }), { op: { label: "opération"  }, trait: { label: "Trait" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} } }),
  /** Le lanceur visé crée un familier, qui naît en Personnage : sa fiche du bestiaire, le Domaine de sa création et les Traits que lui donne
   *  le Rituel (`creation`), que le Rituel écrit sur l'op, comme le Domaine d'un objet de `giveTrapping`. VDM 12 l.147-173 ;
   *  VDM 83 l.25-65 */
  naitreLeFamilier: nommerChamps(z.strictObject({
    op: z.literal('naitreLeFamilier'),
    creation: nommerChamps(z.strictObject({
      creature: ref('creature'),
      domain: ref('domain'),
      traits: listeSansCle(z.array(traitInstanceSchema)),
    }).superRefine((o, ctx) => o.traits.forEach((x, i) => {
      if (x.value !== undefined && typeof x.value !== 'number') ctx.addIssue({ code: 'custom', path: ['traits', i, 'value'], message: 'Un Trait de familier créé porte un Indice chiffré.' });
    })), {
      creature: { label: 'familier', hint: 'Fiche du familier créé' },
      domain: { label: 'Domaine', hint: 'Domaine du créateur : sa Focalisation et son Talent d’empreinte' },
      traits: { label: 'Traits du Rituel', hint: 'Sous une Taille du Rituel, les Blessures suivent la table des Tailles du Livre de base (valeur maison)' },
    }).optional(),
  }), { op: { label: 'opération' }, creation: { label: 'création', hint: 'Absente : le Rituel la fixe' } }),
  /** La bête possédée visée perd un Trait appris, et l'harmonie qui le lui avait appris. ADE3 70 l.17 */
  desapprendreLeTrait: nommerChamps(z.strictObject({ op: z.literal('desapprendreLeTrait'), trait: ref('trait') }), { op: { label: "opération"  }, trait: { label: "Trait" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} } }),
  /** `indiceMod` — l'Indice du Trait que le porteur a déjà change de `amount`, tiré à la pose, sans passer à la baisse sous
   *  `min` (0 sans lui) ni, à la hausse, au-dessus de `max`. LDB 85 l.98 ; Lustria 78 l.105 */
  indiceMod: declarerPayload({
    op: z.literal('indiceMod'),
    trait: ref('trait'),
    amount: formulaSchema,
    max: z.number().int().positive().optional(),
    min: z.number().int().positive().optional(),
    durationRounds: formulaSchema.optional(),
  }, {
    op: { label: 'opération' }, trait: { label: 'Trait' }, amount: { label: 'montant', neuve: 1 }, max: { label: 'plafond de l’Indice', hint: 'Borne une hausse ; absent : aucune' },
    min: { label: 'plancher de l’Indice', hint: 'Borne une baisse ; absent : 0' },
    durationRounds: { ...META_D_ECHEANCE.durationRounds, neuve: 1 },
  }, controleDuTraitAIndice),
  /** `domeWard` — le dôme OCTROIE un Trait à ceux qu'il couvre (`LDB 47 l.408`) : le Trait octroyé
   *  (`traitInstanceSchema`). AUCUNE zone : elle est déjà écrite par la ligne « Cible » du sort (ZdE,
   *  `LDB 47 l.28`) — l'op la LIT. */
  domeWard: nommerChamps(z.strictObject({ op: z.literal('domeWard'), trait: traitInstanceSchema }).superRefine((o, ctx) => {
    refuserLaFourchette(o.trait, ctx, ['trait']);
    if (o.trait.value === undefined) ctx.addIssue({ code: 'custom', path: ['trait', 'value'], message: `Dôme : le Trait octroyé « ${o.trait.id} » porte son Indice (LDB 47 l.408).` });
  }), { op: { label: "opération"  }, trait: { label: "Trait", neuve: { id: '', value: 1 } } }),
  // CRB 038 l.154
  suffocate: nommerChamps(z.strictObject({ op: z.literal('suffocate'), durationRounds: formulaSchema.optional() }), {
    op: { label: "opération" }, durationRounds: META_D_ECHEANCE.durationRounds,
  }),
  /** `offTerrainMod` — passif POSITIONNEL : hors de son terrain d'ÉLECTION, le porteur subit un M
   *  IMPOSÉ (`mSet`, Créature marine MDG 82 l.17 « son M tombe à 1 » ; Aquatique MSRC 52 l.9 → 0),
   *  un malus de DR à TOUS ses Tests (`testDR`) et/ou la suffocation (`suffocates`). Le terrain se
   *  désigne par `ref('terrain')` : un terrain inconnu est refusé AU PARSE. */
  offTerrainMod: nommerChamps(z.strictObject({
    op: z.literal('offTerrainMod'),
    terrain: ref('terrain'),
    mSet: z.number().optional(),
    testDR: z.number().optional(),
    suffocates: z.boolean().optional(),
    /** Il ne s'ouvre que sur une étendue de cette largeur au moins (m). LDB 42 l.33 */
    etendueMinM: z.number().positive().optional(),
  }), { op: { label: "opération"  }, terrain: { label: "terrain" , texte: { regime: "technique"} }, etendueMinM: { label: 'large d’au moins (m)' }, mSet: { label: "Mouvement imposé" }, testDR: { label: "DR de Test" }, suffocates: { label: "asphyxie" } }),
  /** `desertionALaRelache` — passif : à la relâche accordée, chaque membre d'équipage tire 1d100 et ne revient pas à
   *  `seuil` ou moins. MDG 74 l.65, l.71 */
  desertionALaRelache: nommerChamps(z.strictObject({
    op: z.literal('desertionALaRelache'), seuil: z.number().int().min(1).max(100),
  }), { op: { label: 'opération' }, seuil: { label: 'part au d100, à ce jet ou moins' } }),
  /** `etatTenace` — passif : le repos ne retire pas l'État `etat` au porteur (`pionsRetirables`), ni rien d'autre que sa
   *  source sous `verrou` (`raisonVerrouEtat`) ; `test` : une fois par nuit, sa réussite le rend au repos (`nuitDuDormeur`) ; `jusquAuJourDeRepos` : une
   *  journée de repos lève l'effet qui le porte (`applyRecoveryDay`). LSS 36 l.9 ; LSS 38 l.15 ; MDG 53 l.62 ; DSLF 113 l.45 */
  etatTenace: nommerChamps(z.strictObject({ op: z.literal('etatTenace'), etat: ref('etat'), test: testDeReperageSchema.optional(), jusquAuJourDeRepos: z.literal(true).optional(), verrou: z.literal(true).optional() }), { op: { label: 'opération' }, etat: { label: 'État' }, test: { label: 'sauf Test réussi' }, jusquAuJourDeRepos: { label: 'jusqu’à une journée de repos' }, verrou: { label: 'ne se retire d’aucune façon' } }),
  /** `marcheSousEtat` — passif : l'État `etat`, pris de plein gré pour tenir dans un passage, ne réduit pas la marche du
   *  porteur (`partSousLesEtats`). LSS 38 l.15, l.25 */
  marcheSousEtat: nommerChamps(z.strictObject({ op: z.literal('marcheSousEtat'), etat: ref('etat') }), { op: { label: 'opération' }, etat: { label: 'État' } }),
  /** `esquiveInterdite` — passif : le porteur ne peut pas esquiver (`sansEsquive`). LSS 38 l.17, l.27 */
  esquiveInterdite: nommerChamps(z.strictObject({ op: z.literal('esquiveInterdite') }), { op: { label: 'opération' } }),
  /** `refusDeServir` — passif d'un palier de jauge de lieu : les hommes de ces `postes` du lieu ne prennent ni les armes ni les
   *  outils. EERC 109 l.28 */
  refusDeServir: nommerChamps(z.strictObject({
    op: z.literal('refusDeServir'), postes: z.array(posteDuLieuSchema).min(1),
  }), { op: { label: 'opération' }, postes: { label: 'postes', neuve: ['milice'] } }),
  /** `jetDeTraitDivise` — passif : le dé que lance le Trait `trait` (op `rollThreshold`) vaut ⌊dé / `parTranche`⌋ pour les
   *  ops de ses seuils, que le dé lui-même départage. TT 10 l.167 */
  jetDeTraitDivise: nommerChamps(z.strictObject({
    op: z.literal('jetDeTraitDivise'),
    trait: ref('trait'),
    parTranche: z.number().int().min(2),
  }), { op: { label: "opération" }, trait: { label: "Trait", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, parTranche: { label: "diviseur du dé" } }),
  /** `issueDeSeance` — passif : une fois par séance, le porteur décide l'issue d'un Test contre la menace de l'instance
   *  (la spécialisation d'un Talent) ou de ce contexte (`issuesOffertes`, `engine/issueDeSeance.ts`). LDB 10 l.1012-1016 ;
   *  CRB 021 l.514 ; HEPG 17 l.21 */
  issueDeSeance: z.union([
    nommerChamps(z.strictObject({ ...champsDIssueDeSeance, menaceDeLInstance: z.literal(true) }), { ...metaDIssueDeSeance, menaceDeLInstance: { label: 'contre la menace de la spécialisation' } }),
    nommerChamps(z.strictObject({ ...champsDIssueDeSeance, contexte: contexteDeTestSchema }), { ...metaDIssueDeSeance, contexte: { label: 'contexte du Test' } }),
  ], { error: () => 'portée EXCLUSIVE : « menaceDeLInstance » (la menace de la spécialisation) OU « contexte » (le contexte du Test) — exactement une des deux.' }),
  /** `traitSuspendu` — passif : le Trait `trait` du porteur ne joue pas (`traitSuspendu`, `engine/suspension.ts`). TNP 23 l.25 */
  traitSuspendu: nommerChamps(z.strictObject({ op: z.literal('traitSuspendu'), trait: ref('trait') }),
    { op: { label: 'opération' }, trait: { label: 'Trait', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } } }),
  /** `severiteSubie` — passif : ce que le porteur ajoute au Tableau des Critiques qu'il subit (`severiteDuPorteur`,
   *  `engine/critical.ts`) ; `coupCritique` : d'un Coup Critique seul (`estUnCoupCritique`). RM 48 l.183, l.381 ; VDM 57 l.17 */
  severiteSubie: nommerChamps(z.strictObject({ op: z.literal('severiteSubie'), amount: z.number().int(), coupCritique: z.literal(true).optional() }),
    { op: { label: 'opération' }, amount: { label: 'ajout au Tableau des Critiques', neuve: 10 }, coupCritique: { label: 'sur un Coup Critique seul' } }),
  /** `issueDuTest` — passif : ce que devient l'issue du Test de sa portée, son dé inchangé (`issuesDuTest`,
   *  `engine/porteeDUnTest.ts`) : une réussite au DR `plancher` au moins, ou le palier que prennent sa réussite et son échec.
   *  LDB 43 l.162, l.204 ; VDM 57 l.125 ; DSLF 019 l.53 ; `rate` : il échoue d'office, VDM 78 l.35 ; `diseases` : ses seuls Tests de Contraction de ces maladies, dont une
   *  réussite d'office laisse le porteur indemne (`contractionSansObjet`, `engine/disease.ts`). CRB 070 l.475 */
  issueDuTest: nommerChamps(z.strictObject({
    op: z.literal('issueDuTest'),
    ...champsDePorteeDuTest,
    saufContexte: contexteDeTestSchema.optional(),
    diseases: refs('maladie', { min: 1 }).optional(),
    attaque: attaqueAIssueSchema.optional(),
    plancher: z.number().int().optional(),
    reussite: palierDuJetSchema.optional(),
    echec: palierDuJetSchema.optional(),
    rate: z.literal(true).optional(),
    usage: z.literal('auChoix').optional(),
    /** VDM 25 l.28 */
    relanceDeChance: z.literal(true).optional(),
    ...CHAMPS_D_ECHEANCE, durationHours: formulaSchema.optional(),
  }).refine((o) => o.plancher !== undefined || o.reussite !== undefined || o.echec !== undefined, { message: 'issueDuTest VIDE : nommer « plancher », « reussite » ou « echec ».' })
    .refine((o) => !(o.contexte && o.saufContexte), { path: ['saufContexte'], message: 'issueDuTest : `contexte` et `saufContexte` s’excluent.' })
    .refine((o) => !o.rate || (o.echec !== undefined && o.reussite === undefined), { path: ['rate'], message: 'issueDuTest : l’échec d’office nomme son palier « echec », et n’a pas de « reussite ».' })
    .refine((o) => o.plancher === undefined || o.echec === undefined, { path: ['echec'], message: 'issueDuTest : sous un `plancher`, le Test ne rate plus.' })
    .refine(uneSeuleEcheance, ECHEANCE_UNIQUE), {
    op: { label: 'opération' }, ...META_DE_PORTEE_DU_TEST, saufContexte: { label: 'sauf dans ce contexte' }, attaque: { label: 'Tests d’attaque seuls' }, relanceDeChance: { label: 'à la seule relance que paie un Point de Chance' }, plancher: { label: 'réussite d’office, au DR minimal', neuve: 0 }, reussite: { label: 'palier d’une réussite' },
    echec: { label: 'palier d’un échec' }, rate: { label: 'échec d’office' }, diseases: { label: 'maladies visées', texte: { regime: 'technique', usage: 'références mécaniques résolues au catalogue' } }, ...META_D_ECHEANCE, durationHours: { label: 'durée en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, usage: { label: 'au choix du porteur', hint: 'Absent : à chaque Test de sa portée' },
  }),
  /** `deuxJets` — passif : le Test de sa portée se jette deux fois, le moins bon dé gardé (`jeterLeD100`,
   *  `engine/tests.ts`). VDM 45 l.187 */
  deuxJets: nommerChamps(z.strictObject({ op: z.literal('deuxJets'), ...champsDePorteeDuTest }), { op: { label: 'opération' }, ...META_DE_PORTEE_DU_TEST }),
  /** `psychDevient` — passif : le Trait psychologique `de` du porteur se joue comme `vers` (`effectivePsychTraits`). RM 48 l.19 */
  psychDevient: nommerChamps(z.strictObject({ op: z.literal('psychDevient'), de: ref('psychology'), vers: ref('psychology') }), {
    op: { label: 'opération' },
    de: { label: 'Trait psychologique', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } },
    vers: { label: 'devient', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } },
  }),

  /** `jaugeSurete` — passif : le maximum de la plage sûre de `jauge` varie de `amount`, chaque pion compté d'un État `perStack` (`sureteDe`). EW 17 l.28 */
  jaugeSurete: nommerChamps(z.strictObject({ op: z.literal('jaugeSurete'), jauge: ref('jauge', undefined, 'vehicule'), amount: z.number().int() }), {
    op: { label: 'opération' }, jauge: { label: 'jauge' }, amount: { label: 'variation du maximum sûr', neuve: -1 },
  }),
  /** `reserveFermee` — passif : le porteur ne gagne aucun point de cette réserve (`varierLaReserve`). RM 48 l.313 */
  reserveFermee: nommerChamps(z.strictObject({ op: z.literal('reserveFermee'), reserve: reserveVarieeSchema }),
    { op: { label: 'opération' }, reserve: { label: 'réserve fermée' } }),
  /** `reserveDeChance` — passif : les porteurs du même Sort puisent leur Chance dans une réserve commune, partagée entre les
   *  vivants à sa fin (`noyau/reserveCommune.ts`). LDB 48 l.157 ; CRB 071 l.253 */
  reserveDeChance: nommerChamps(z.strictObject({ op: z.literal('reserveDeChance'), partage: z.literal('commune') }), { op: { label: 'opération' }, partage: { label: 'réserve commune' } }),
  /** `relanceImposee` — passif : le lanceur du Sort paie d'un Point de Chance la relance d'un Test du porteur, une fois par jet
   *  (`noyau/relanceImposee.ts`) ; sous `jusqua`, la relance est d'office. LDB 48 l.195 ; CRB 072 l.128 */
  relanceImposee: nommerChamps(z.strictObject({ op: z.literal('relanceImposee'), jusqua: z.int().min(1).optional() }), { op: { label: 'opération' }, jusqua: { label: 'dé le plus haut relancé', hint: 'Présent : tout dé jusqu’à lui se relance sans payeur, tant que le porteur est sans Chance' } }),
  /** `restriction` — passif : ce que l'effet ôte à son porteur (`conditionGating`, `engine/porteeDUnTest.ts`). LDB 48 l.35 ;
   *  LDB 51 l.49 ; VDM 27 l.242 ; LRCC 23 l.279 ; `sauf` : ceux que l'attaque interdite atteint encore (`detourneDe`, `engine/engagement.ts`). ADE3 56 l.75 */
  restriction: nommerChamps(z.strictObject({
    op: z.literal('restriction'),
    gating: gatingDeStatutSchema,
    sauf: nommerChamps(z.strictObject({ groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }), traits: refs('trait', { min: 1 }), invisible: z.literal(true).optional() }), {
      groupes: { label: 'ces Groupes', texte: { regime: 'technique' } }, traits: { label: 'les porteurs de ces Traits', texte: { regime: 'technique' } }, invisible: { label: 'qui est invisible' },
    }).optional(),
  }).refine((o) => !o.sauf || !!o.gating.interdit?.includes('all'), { path: ['sauf'], message: '« sauf » excepte des cibles de l’attaque interdite (`gating.interdit` à « all »).' }), { op: { label: 'opération' }, gating: { label: 'ce qui est interdit', neuve: { movement: 'half' } }, sauf: { label: 'attaques permises contre' } }),
  /** `allegeance` — le porteur passe au camp du lanceur (`campOf`) tant que l'effet dure ; `conduite` : le lanceur joue son
   *  tour, il agit de lui-même (`aiDriven`, `siegeDe`), ou son camp le reprend (`camp`) ; `prudent` : l'ordre qu'il refuse (`refusDuPrudent`) ; `portage` : une bête à la fois, qu'il
   *  emmène au sortir de la rencontre jusqu'au terme du voyage (`emmenerLesBetesDeCharge`, `noyau/lienDeLaBete.ts`) ; `service` : il suit le lanceur hors de la rencontre
   *  aussi (`Combatant.summon`) ; `contre` : au camp adverse, il l'attaque dès qu'il le peut (`attaquerLesMaitres`, `noyau/summonFlow.ts`). VDM 51 l.310 ; DSLF 022 l.13 ; LDB 47 l.61 ; LDB 48 l.68 ; ADE3 34 l.29 ; VDM 12 l.213, l.360-364 */
  allegeance: nommerChamps(z.strictObject({ op: z.literal('allegeance'), conduite: conduiteDuCombattantSchema, prudent: prudenceDuConduitSchema.optional(), portage: z.literal(true).optional(), service: z.literal(true).optional(), contre: z.literal(true).optional(), durationRounds: formulaSchema.optional() })
    .refine((o) => [o.portage, o.service, o.contre].filter(Boolean).length <= 1 && (o.contre ? o.conduite === 'soi' : !o.service || o.conduite === 'lanceur'), { path: ['conduite'], message: 'Une allégeance porte, sert ou se retourne ; qui sert est conduit par le lanceur, qui se retourne agit de lui-même.' }), { op: { label: 'opération' }, conduite: { label: 'conduite' }, prudent: { label: 'refuse' }, portage: { label: 'porte la charge du voyage' }, service: { label: 'le suit hors du combat' }, contre: { label: 'se retourne contre le lanceur' }, durationRounds: META_D_ECHEANCE.durationRounds }),
  /** `tourImpose` — passif : ce que l'effet impose au tour du porteur. `attaquer` : le plus proche, ou la `designee`
   *  (`ActiveEffect.cibleDesignee`, la personne `connu` ou la cible du Sort), seule cible ouverte (`cibleImposee`, `noyau/refusDuTour.ts`) ; `proiesDAbord` : la plus proche de ses proies avant toute autre (`estSaProie`) ; `acharne` : ses adversaires tombés, toute créature (`acharne`, `engine/psychology.ts`) ; `errer`, `rejoindre`, `fuir` : son Mouvement, `sansSorcier` : tant que nul lanceur de son camp n'est debout (`mouvementImpose`), joué à l'ouverture de son tour
   *  (`jouerLeMouvementImpose`, `noyau/combat/deplacementImpose.ts`). AA 40 l.69 ; PDTC 27 l.15, l.192, l.267, l.383 ; RM 48 l.261 ; VDM 51 l.107-108 ; LDB 85 l.140 ;
   *  VDM 69 l.40-41 ; MSR 54 l.183 */
  tourImpose: z.union([
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('attaquer'), parmi: enumNomme({ adversaires: 'le plus proche de ses adversaires', tous: 'la plus proche des créatures, alliées comprises', allies: 'le plus proche de ses alliés', designee: 'celle que son invocateur désigne' }), acharne: z.literal(true).optional(), proiesDAbord: z.literal(true).optional(), connu: z.string().min(1).optional(), durationRounds: formulaSchema.optional() }).refine((o) => !o.connu || o.parmi === 'designee', { path: ['connu'], message: 'La personne connue se désigne à `designee`.' }).refine((o) => !o.acharne || o.parmi === 'adversaires', { path: ['acharne'], message: 'Sans trêve, le porteur passe de ses adversaires à toute créature.' }).refine((o) => !o.proiesDAbord || o.parmi === 'tous', { path: ['proiesDAbord'], message: 'Une proie se préfère parmi toutes les créatures.' }), { acharne: { label: 'sans trêve', hint: 'Ses adversaires tombés, il attaque l’être conscient le plus proche, et le combat dure' }, proiesDAbord: { label: 'ses proies d’abord', hint: 'Les Groupes que sa fiche préfère passent avant la plus proche' }, connu: { label: 'personne connue désignée', hint: 'Vide : la cible du Sort', texte: { regime: 'technique' } }, op: { label: 'opération' }, geste: { label: 'geste' }, parmi: { label: 'cible' }, durationRounds: { label: 'durée en Rounds', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }), { label: 'attaquer' }),
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('errer'), sansSorcier: z.literal(true).optional(), durationRounds: formulaSchema.optional() }), { op: { label: 'opération' }, geste: { label: 'geste' }, sansSorcier: { label: 'tant qu’aucun sorcier de son camp ne tient debout' }, durationRounds: { label: 'durée en Rounds' } }), { label: 'errer au hasard' }),
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('rejoindre'), who: enumNomme({ plusProche: 'la créature la plus proche', lanceur: 'le lanceur', objet: 'qui tient l’objet du Sort', point: 'le point où se tient le Sort' }), durationRounds: formulaSchema.optional() }), { op: { label: 'opération' }, geste: { label: 'geste' }, who: { label: 'qui' }, durationRounds: { label: 'durée en Rounds' } }), { label: 'rejoindre quelqu’un' }),
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('fuir') }), { op: { label: 'opération' }, geste: { label: 'geste' } }), { label: 's’éloigner du lanceur' }),
  ]),
  /** `detourneDeLAuteur` — passif : le porteur n'attaque plus l'auteur de l'op, la cible du Sort s'il en est l'auteur, ou la personne `connu` (`detourneDe`, `engine/engagement.ts`) ;
   *  `effet` : l'effet durable qu'il porte alors ;
   *  `jusquALaChute` : l'auteur redevient sa cible quand tombe l'adversaire sur qui il s'est reporté ;
   *  `avertit` : son premier geste contre lui est refusé, les suivants non (`avertirLeDetourne`). LDB 09 l.219 ; RM 48 l.257-259, l.373 ;
   *  `manoeuvre` : il ne le vise plus de cette manœuvre, les autres lui restent. ZI 47 l.217 ;
   *  `permises` : les Rounds où il l'attaque encore. ADE3 34 l.37 */
  detourneDeLAuteur: nommerChamps(z.strictObject({ op: z.literal('detourneDeLAuteur'), connu: z.string().min(1).optional(), effet: effetDurableSchema.optional(), jusquALaChute: z.literal(true).optional(), avertit: z.literal(true).optional(), sansEcheance: z.literal(true).optional(), manoeuvre: ref('maneuver').optional(), finDeRencontre: z.literal(true).optional(), permises: formulaSchema.optional() }), {
    op: { label: 'opération' }, connu: { label: 'personne connue désignée', hint: 'Vide : l’auteur', texte: { regime: 'technique' } }, effet: { label: 'effet durable' }, jusquALaChute: { label: 'prend fin quand tombe sa nouvelle cible' }, avertit: { label: 'l’en avertit une fois, puis le laisse faire' }, sansEcheance: { label: 'jusqu’à ce qu’il soit levé' }, manoeuvre: { label: 'par cette seule manœuvre' }, finDeRencontre: { label: 'prend fin avec la rencontre' }, permises: { label: 'attaques encore permises', hint: 'Vide : aucune', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  }),
  /** `inattaquable` — passif : aucune attaque de qui est des `groupes`, ou de quiconque sans eux, ne prend le porteur pour cible (`inattaquable`,
   *  `engine/conditions.ts`) ; une zone le couvre encore. `sansEsprit` : qui a une Intelligence passe outre ; `saufRiposte` : ceux que le porteur
   *  a attaqués ce Round aussi ; `siAutreCible` : tant qu'un autre de ses adversaires se tient aussi près (`detourneDe`, `engine/engagement.ts`).
   *  MSR 54 l.183 ; ADE3 81 l.15 ; ADE3 87 l.11 */
  inattaquable: nommerChamps(z.strictObject({
    op: z.literal('inattaquable'), groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    sansEsprit: z.literal(true).optional(), saufRiposte: z.literal(true).optional(), siAutreCible: z.literal(true).optional(),
  }).refine((o) => !!o.groupes || !!o.siAutreCible, { path: ['groupes'], message: 'Inattaquable l’est pour des Groupes, ou tant qu’une autre cible s’offre.' }), {
    op: { label: 'opération' }, groupes: { label: 'pour ces Groupes', hint: 'Vide : pour tous', texte: { regime: 'technique' }, neuve: [''] },
    sansEsprit: { label: 'sauf qui a une Intelligence' }, saufRiposte: { label: 'sauf qui le porteur attaque', hint: 'Dans le Round' },
    siAutreCible: { label: 'tant qu’une autre cible est aussi proche' },
  }),
  /** `coupsMenages` — passif : qui est des `groupes` ne vise le porteur d'aucun tir ni Projectile magique, et retient ses coups contre lui
   *  (`estMenage`, `engine/conditions.ts`). VDM 95 l.95 */
  coupsMenages: nommerChamps(z.strictObject({ op: z.literal('coupsMenages'), groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }) }), {
    op: { label: 'opération' }, groupes: { label: 'Groupes qui le ménagent', texte: { regime: 'technique' }, neuve: [''] },
  }),
  /** `ignorerLesRegles` — passif : les lignes des `regles` chiffrées ne s'appliquent pas au porteur (`reglesIgnorees`). ADE3 87 l.15 */
  ignorerLesRegles: nommerChamps(z.strictObject({ op: z.literal('ignorerLesRegles'), regles: refs('regle', { min: 1 }) }), { op: { label: 'opération' }, regles: { label: 'règles ignorées', texte: { regime: 'technique' }, neuve: [''] } }),
  /** `taireLesMaux` — ce que les `maux` de la cible émettent ne joue pas le temps de l'effet (`suspendSource`, sans id : toute la catégorie).
   *  ADE3 81 l.15 ; ADE3 86 l.15 */
  taireLesMaux: nommerChamps(z.strictObject({ op: z.literal('taireLesMaux'), maux: z.array(mauxTusSchema).min(1) }), { op: { label: 'opération' }, maux: { label: 'maux tus', neuve: ['symptoms'] } }),
  /** `retraitDiffere` — passif : le porteur garde l'État `etat` la première fois qu'il devrait le perdre après chaque gain
   *  (`retirerLEtat`). CRB 115 l.62 ; ZI 47 l.163 */
  retraitDiffere: nommerChamps(z.strictObject({ op: z.literal('retraitDiffere'), etat: ref('etat') }), { op: { label: 'opération' }, etat: { label: 'État' } }),
  /** `statutDouble` — passif : la ligne de Statut de ses Tests, bonus ou pénalité, compte double (`modificateursDeStatut`,
   *  `engine/skills.ts`). ADE3 17 l.19 */
  statutDouble: nommerChamps(z.strictObject({ op: z.literal('statutDouble') }), { op: { label: "opération" } }),
  /** `reussiteDOffice` — passif : le porteur réussit d'office, opposé ou non, un Test des Compétences `skills`, ou qui s'oppose
   *  à celui d'une Compétence de `contre`, qu'il a raté ou n'a pas encore lancé, sans usage compté (`issuesOffertes`,
   *  `engine/issueDeSeance.ts`). ADE3 16 l.19 ; DSLF 024 l.27 ; PDTC 35 l.23
   *  `prochainTest` : posée, elle ne vaut que pour le premier Test qu'elle couvre, réussi avec son `dr`, une fois (`prochainTestDOffice`) :
   *  de ses `skills`, hors de `sauf`, ou du contexte `ouContexte`. HEPG 47 l.175, l.181 */
  reussiteDOffice: nommerChamps(z.strictObject({
    op: z.literal('reussiteDOffice'), skills: refs('skill', { min: 1 }).optional(), contre: refs('skill', { min: 1 }).optional(),
    /** Les Tests qui résistent à l'une de ces menaces (`FlowTest.menace`). ADE3 85 l.11 */
    menaces: listeSansCle(z.array(z.lazy(() => menaceSchema)).min(1)).optional(),
    when: z.lazy((): z.ZodType<ConditionDuTest> => conditionDuTestSchema).optional(),
    prochainTest: nommerChamps(z.strictObject({ dr: formulaSchema, sauf: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(), ouContexte: contexteDeTestSchema.optional() }), {
      dr: { label: 'DR de la réussite', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
      sauf: { label: 'sauf ces Compétences' }, ouContexte: { label: 'ou un Test de ce contexte' },
    }).optional(),
  }).refine((o) => o.skills || o.contre || o.menaces, { path: ['skills'], message: 'Une réussite d’office nomme les Compétences qu’elle teste, celles auxquelles elle s’oppose, ou les menaces auxquelles elle résiste.' })
    .refine((o) => !o.prochainTest || (o.skills && !o.contre && !o.when && !o.menaces), { path: ['prochainTest'], message: 'Le prochain Test réussi d’office se dit par ses Compétences (`skills`) seules.' }), {
    op: { label: "opération" }, skills: { label: "Compétences", hint: 'Absentes : toutes', texte: { regime: "technique" }, neuve: [''] },
    contre: { label: 'contre les Compétences', hint: 'Celles du Test adverse', texte: { regime: 'technique' } }, menaces: { label: 'contre les menaces', texte: { regime: 'technique' } }, when: { label: 'quand', hint: 'Absent : à tout Test de sa portée' }, prochainTest: { label: 'au prochain Test seulement' },
  }),
  /** `decalageDeMeteo` — passif : ce que le porteur ajoute à chaque dé des tables de météo, en mer comme à terre
   *  (`decalageDeMeteoDesVoyageurs`, `noyau/compagnies.ts`). HEPG 46 l.73 */
  decalageDeMeteo: nommerChamps(z.strictObject({ op: z.literal('decalageDeMeteo'), mod: z.number().int() }), { op: { label: "opération" }, mod: { label: "décalage du dé", neuve: 1 } }),
  /** `decalageDeSite` — passif : ce que le porteur debout ajoute au dé de la table de sites qu'ouvre sa compagnie
   *  (`decalageDuDeDeSite`, `noyau/sites.ts`). Lustria 84 l.11 ; Salzenmund 65 l.44 */
  decalageDeSite: nommerChamps(z.strictObject({ op: z.literal('decalageDeSite'), mod: z.number().int().positive() }), { op: { label: "opération" }, mod: { label: "décalage du dé", neuve: 10 } }),
  /** `trouvaillesAuMaximum` — passif : les dés de ce que rend une fouille du site de sa compagnie valent leur face haute
   *  (`trouvailleAuMaximum`). MyEdO/game#5215 */
  trouvaillesAuMaximum: nommerChamps(z.strictObject({ op: z.literal('trouvaillesAuMaximum') }), { op: { label: "opération" } }),
  /** `coursMajore` — passif : ce que le marché d'un bien à cours paie de plus à sa compagnie (`noyau/coursDesBiens.ts`). MyEdO/game#5215 */
  coursMajore: nommerChamps(z.strictObject({ op: z.literal('coursMajore'), pct: z.number().int().positive() }), { op: { label: "opération" }, pct: { label: "payé de plus (%)", neuve: 10 } }),
  /** `determinationAuTestEtendu` — passif : le porteur peut dépenser sa Détermination pour ignorer les pénalités de ses Blessures
   *  critiques à un Test étendu (`refusDeDepenserLaDetermination`, `noyau/determinationDuJet.ts`). HEPG 45 l.73 */
  determinationAuTestEtendu: nommerChamps(z.strictObject({ op: z.literal('determinationAuTestEtendu') }), { op: { label: "opération" } }),
  /** `disponibilite` — passif : ce modificateur s'ajoute aux Tests de Disponibilité que fait le groupe du porteur
   *  (`noyau/merchantFlow.ts`). ADE3 16 l.19 */
  disponibilite: nommerChamps(z.strictObject({ op: z.literal('disponibilite'), mod: z.number().int() }), { op: { label: "opération" }, mod: { label: "modificateur", neuve: 10 } }),
  /** `statutAuxTests` — passif : le Statut du porteur compte `echelons` Échelons de plus, au plus haut, aux Tests sociaux des
   *  `skills` (`statutAuTest`, `engine/social.ts`). Salzenmund 65 l.90 */
  statutAuxTests: nommerChamps(z.strictObject({
    op: z.literal('statutAuxTests'), skills: refs('skill', { min: 1 }), echelons: z.number().int().min(1),
  }), { op: { label: "opération" }, skills: { label: "Compétences", texte: { regime: "technique" }, neuve: [''] }, echelons: { label: "Échelons de plus" } }),
  /** `plus` : ce que le dé ajoute au modificateur, à la pose de l'effet qui le porte (`effetDurable`). TT 11 l.292 */
  skillMod: nommerChamps(z.strictObject({ op: z.literal('skillMod'), skill: refOuSpec('skill'), mod: z.number(), plus: formulaSchema.optional(), sense: senseSchema.optional(), ...champsDuModExecute }), { op: { label: "opération"  }, skill: { label: "Compétence" }, mod: { label: "modificateur", neuve: -10 }, plus: { label: "dé ajouté au modificateur", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, sense: { label: "sens"  }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Durée EXCLUSIVE, en heures OU en jours (`engine/ops/esprit.ts`, union `deitySkillMod`). */
  deitySkillMod: z.union([
    nommerChamps(z.strictObject({ ...nomDOpDeitySkillMod, pick: deitySkillPickSchema, mod: z.number(), unite: uniteDeDRSchema.optional(), durationHours: formulaSchema }), { op: { label: "opération" }, pick: { label: "Compétences frappées" }, mod: { label: "modificateur" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
    nommerChamps(z.strictObject({ ...nomDOpDeitySkillMod, pick: deitySkillPickSchema, mod: z.number(), unite: uniteDeDRSchema.optional(), durationDays: formulaSchema }), { op: { label: "opération" }, pick: { label: "Compétences frappées" }, mod: { label: "modificateur" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, durationDays: { label: 'durée en jours', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  ], { error: () => MESSAGE_DUREE_DE_DIVINITE }),
  /** Cible EXCLUSIVE, `skill` OU `crewTestType` (`engine/ops/fiche.ts`, union `skillDRBonus`). `durationRounds`, `durationHours` : CRB 070 l.165, l.177 */
  skillDRBonus: z.union([
    nommerChamps(z.strictObject({ ...nomDOpSkillDRBonus, skill: refOuSpec('skill'), domain: ref('domain').optional(), chaosMagic: z.literal(true).optional(), milieux: refs('milieu', { min: 1 }).optional(), indiceMin: z.number().int().positive().optional(), contexte: contexteDeTestSchema.optional(), bonus: formuleSansTirageSchema, surReussite: z.literal(true).optional(), ...champsDuModExecute, durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional() }).refine((o) => uneSeuleEcheance(o) && (!o.pourLaProchaineAventure || (o.durationRounds === undefined && o.durationHours === undefined)), { path: ['durationHours'], message: 'Une seule durée pour le modificateur de DR.' }), { op: { label: "opération"  }, skill: { label: "Compétence" }, domain: { label: "Domaine du sort" }, chaosMagic: { label: 'Magie du Chaos' }, milieux: { label: "terrain, l’un d’eux", texte: { regime: "technique" } }, indiceMin: { label: "Indice minimal du Trait porteur" }, contexte: { label: 'contexte du Test', hint: 'Absent : tout Test' }, surReussite: { label: 'sur un Test réussi seulement' }, bonus: { label: "bonus" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
    nommerChamps(z.strictObject({ ...nomDOpSkillDRBonus, crewTestType: z.union([nommerNoeud(ref('crewTestType'), { label: 'Un type de Test d’équipage' }), nommerNoeud(enumNomme({ tous: 'Tous les Tests d’équipage' }), { label: 'Tous les Tests d’équipage' })]), bonus: formuleSansTirageSchema }), { op: { label: "opération"  }, crewTestType: { label: "type de Test" , texte: { regime: "technique"} }, bonus: { label: "bonus" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { skill?: unknown; crewTestType?: unknown; bonus?: unknown };
      return (v.skill === undefined) === (v.crewTestType === undefined)
        ? 'cible EXCLUSIVE : « skill » (Compétence) OU « crewTestType » (type de Test d’équipage, crew-test-types.json) — exactement une des deux.'
        : messageDeTermeDeJet(v.bonus);
    },
  }),
  /** `durationRounds` : LRCC 23 l.183 ; MyEdO/game#5888 */
  charDRBonus: nommerChamps(z.strictObject({
    op: z.literal('charDRBonus'), characteristic: charKeySchema, bonus: formuleSansTirageSchema,
    durationRounds: formulaSchema.optional(), durationDays: formulaSchema.optional(), testBrut: z.literal(true).optional(),
    /** Prend fin hors de l'aire qui l'a posé (`OpsCtx.aire`). CRB 070 l.173 */
    dansLAire: z.literal(true).optional(),
    /** MDG 41 l.81 ; EER 039 l.19 */
    surReussite: z.literal(true).optional(),
    ...champsDuModExecute,
  }).refine((o) => o.durationDays == null || (o.durationRounds == null && !o.pourLaProchaineAventure), {
    path: ['durationDays'], message: 'Une seule durée pour le modificateur de DR.',
  }), {
    op: { label: 'opération' }, characteristic: { label: 'caractéristique', neuve: 'sociabilite' },
    bonus: { label: 'bonus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' }, neuve: 1 },
    durationRounds: META_D_ECHEANCE.durationRounds,
    dansLAire: { label: 'tant que la cible reste dans l’aire' },
    durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    testBrut: { label: 'Test de Caractéristique seule' },
    surReussite: { label: 'sur un Test réussi seulement' },
    pourLaProchaineAventure: { label: 'pour la prochaine aventure' },
  }),
  /** Aucun point de Chance dépensé, ou, avec `characteristic`, aucun aux Tests de cette Caractéristique (sa Compétence
   *  comprise). Lustria 83 l.126 ; CRB 047 l.77 */
  chanceInterdite: nommerChamps(z.strictObject({ op: z.literal('chanceInterdite'), characteristic: charKeySchema.optional(), ...champsDuModExecute }), { op: { label: "opération" }, characteristic: { label: "caractéristique" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le porteur use de la Compétence `skill` comme d'une Compétence de base (`possesses`), avec `augmentations`
   *  Augmentations quand il ne la porte pas (`augmentationsDe`). `skill.choix` : la Spécialisation que nomme l'argument de
   *  l'instance du Trait. `contexte` : aux seuls Tests de ce contexte. `desSortsAppris` : dans la seule Spécialisation du Domaine de
   *  chaque Sort connu d'un Domaine qu'il ne pratique pas. `contreLePorteur` : c'est l'auteur du Sort qui en use, aux Tests
   *  qu'il fait face au porteur. Lustria 86 l.82 ; CRB 115 l.33, l.280 ; CRB 021 l.688, l.744 ; TT 11 l.148 */
  competenceDeBase: declarerPayload({ op: z.literal('competenceDeBase'), skill: aChoix('skill'), augmentations: z.number().int().positive().optional(), contexte: contexteDeTestSchema.optional(), desSortsAppris: z.literal(true).optional(), contreLePorteur: z.literal(true).optional(), ...champsDuModExecute }, { op: { label: "opération" }, skill: { label: "Compétence" }, augmentations: { label: "Augmentations" }, contexte: { label: "contexte du Test" }, desSortsAppris: { label: "du Vent des Sorts appris" }, contreLePorteur: { label: 'pour l’auteur du Sort, face au porteur', hint: 'Absent : pour le porteur, à tout Test' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le porteur lance le sort `spell` sans le Talent de sa famille (`sortsDisponibles`, `prayerTalentMissing`), avec `mod`
   *  à ses Tests de lancement quand il le connaît hors de cet effet (`castPenaltyMod`), prié sous la divinité `dieu`
   *  (`diviniteDeLaPriere`) ; sans `spell`, la Bénédiction de l'établissement dont le séjour ou l'avantage le pose et sa divinité
   *  (`jouerLesSejours`, `avantagesDe`), ou son Miracle sous `duMiracle`, ou, `auChoix`, un Sort de n'importe quel Domaine. `canal` : un Vent de plus par lequel il le focalise, à son choix (`canauxOuverts`).
   *  `sansTest` : qui ne le connaît pas autrement le lance sans Test, contre `fortune` Points de Chance et l'Incantation Imparfaite `imparfaite` (`sortSansTest`).
   *  Lustria 86 l.82 ; ADE3 13 l.25-27 ; #6733 ; EDOC 104 l.25 ; EDOC 084 l.36 */
  sortOuvert: nommerChamps(z.strictObject({ op: z.literal('sortOuvert'), spell: ref('spell').optional(), mod: z.number().int().optional(), dieu: ref('god').optional(), duMiracle: z.literal(true).optional(), auChoix: z.literal(true).optional(), canal: ref('domain').optional(), sansTest: nommerChamps(z.strictObject({ fortune: z.number().int().positive(), imparfaite: z.literal('mineure') }), { fortune: { label: 'Points de Chance dépensés' }, imparfaite: { label: 'Incantation Imparfaite subie' } }).optional(), ...champsDuModExecute }).refine((o) => [o.duMiracle, o.spell, o.auChoix].filter((v) => v !== undefined).length <= 1, { path: ['duMiracle'], message: 'sortOuvert : le Miracle de l’établissement, `spell`, ou le choix du porteur, un seul des trois.' }).refine((o) => !o.sansTest || !!o.spell, { path: ['sansTest'], message: 'sortOuvert : le lancement sans Test nomme son `spell`.' }), { op: { label: "opération" }, sansTest: { label: 'sans Test', hint: 'Au lieu du Test, une dépense de Chance et une Incantation Imparfaite' }, duMiracle: { label: 'le Miracle de l’établissement' }, auChoix: { label: 'au choix du porteur', hint: 'Un Sort de n’importe quel Domaine' }, spell: { label: "sort" }, mod: { label: "modificateur s’il est connu" }, dieu: { label: "divinité" }, canal: { label: "Vent admis", hint: "Le porteur peut aussi focaliser ce sort par la Focalisation de ce Vent" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le point de Détermination dépensé à retirer l'État `etat` en retire tous les pions (`retireEtatParDetermination`).
   *  Lustria 86 l.90 */
  retraitParDetermination: nommerChamps(z.strictObject({ op: z.literal('retraitParDetermination'), etat: ref('etat'), ...champsDuModExecute }), { op: { label: "opération" }, etat: { label: "État" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le porteur ne prononce aucun mot : ni Sort, ni Prière, ni ordre (`sansVoix`, `engine/voix.ts`) ; `finDeRencontre` : au plus
   *  jusqu'à la fin de la rencontre. ZI 49 l.43 ; LDB 40 l.17 */
  sansVoix: nommerChamps(z.strictObject({ op: z.literal('sansVoix'), durationRounds: formulaSchema.optional(), finDeRencontre: z.literal(true).optional() }), { op: { label: "opération" }, durationRounds: META_D_ECHEANCE.durationRounds, finDeRencontre: { label: 'jusqu’à la fin de la rencontre' } }),
  /** Un temps que subit celui que l'aura couvre s'allonge ou s'abrège (`facteurDeTemps`, `engine/suspension.ts`). VDM 37 l.27 ; VDM 55 l.20 */
  facteurDeTemps: nommerChamps(z.strictObject({ op: z.literal('facteurDeTemps'), de: enumNomme({ incubation: 'l’incubation de ses maladies', duree: 'la Durée de ses maladies', vivres: 'la garde de ses vivres frais', vie: 'l’espérance de vie de l’enfant qu’elle met au monde' }), facteur: z.number().positive() }), { op: { label: "opération" }, de: { label: 'ce qui dure autrement', neuve: 'vivres' }, facteur: { label: 'temps multiplié par', hint: '0,5 : deux fois plus vite ; 2 : deux fois plus longtemps', neuve: 2 } }),
  /** Ce que l'aura fait du son : aucun ne s'en échappe, aucun n'y entre, aucun n'y naît ; lu par `sonParvient` (`engine/voix.ts`).
   *  VDM 51 l.63-65 */
  sonEtouffe: nommerChamps(z.strictObject({ op: z.literal('sonEtouffe'), sens: enumNomme({ sortie: 'aucun son ne s’en échappe', entree: 'aucun son n’y entre', interieur: 'aucun son n’y est produit' }) }), { op: { label: "opération" }, sens: { label: "sens", neuve: 'interieur' } }),
  /** Le porteur peut défendre une attaque de mêlée d'une créature de `contre` par la Caractéristique `characteristic` ; Critique, sa défense
   *  donne à l'attaquant autant d'États `etat` que la Blessure tirée à la tête fait perdre de Blessures (`noyau/combat/coup.ts`). VDM 67 l.19 */
  defenseParCaracteristique: nommerChamps(z.strictObject({ op: z.literal('defenseParCaracteristique'), characteristic: charKeySchema, contre: listeSansCle(z.array(ref('creature')).min(1)), etat: ref('etat').optional() }), { op: { label: "opération" }, characteristic: { label: 'Caractéristique qui défend', neuve: 'force-mentale' }, contre: { label: 'contre les attaques de', texte: { regime: 'technique' }, neuve: [{ id: '' }] }, etat: { label: 'État qu’inflige sa défense Critique', texte: { regime: 'technique' } } }),
  /** La voix du porteur porte à `facteur` fois sa portée, que rien n'étouffe dès 1 ; sous 1 il ne crie plus ; lu par `withinVoice` (`noyau/monde/commandTeam.ts`) et,
   *  dans le bruit, par `ceuxQuiEntendent` (`noyau/combat/voixDansLeBruit.ts`).
   *  HEPG 37 l.115 ; VDM 43 l.23 */
  porteeDeVoix: nommerChamps(z.strictObject({
    op: z.literal('porteeDeVoix'), facteur: z.number().positive(),
    dansLeBruit: nommerChamps(z.strictObject({ skill: refOuSpec('skill'), sense: senseSchema.optional(), difficulty: difficultySchema }), { skill: { label: 'Compétence' }, sense: { label: 'sens' }, difficulty: { label: 'Difficulté' } }).optional(),
  }), { op: { label: "opération" }, facteur: { label: 'portée multipliée par', neuve: 2 }, dansLeBruit: { label: 'Test pour l’entendre dans le bruit', hint: 'Absent : on l’entend sans Test' } }),
  /** Les sources de lumière à `radiusM` mètres du porteur éclairent `plusM` mètres plus loin, et celles à `radiusEnLumiereM` mètres quand un effet le fait
   *  luire lui-même ; lu par `sceneLightSources` (`noyau/visionState.ts`). VDM 25 l.22 */
  amplifieLesLumieres: nommerChamps(z.strictObject({ op: z.literal('amplifieLesLumieres'), radiusM: z.number().positive(), plusM: z.number().positive(), radiusEnLumiereM: z.number().positive().optional() }), { op: { label: "opération" }, radiusM: { label: 'autour de lui (m)', neuve: 10 }, plusM: { label: 'rayon ajouté (m)', neuve: 2 }, radiusEnLumiereM: { label: 'autour de lui quand il luit (m)', hint: 'Quand un effet lui fait émettre de la lumière ; vide : même distance' } }),
  /** Le lien du porteur avec ses bêtes liées tient à `metres` : leurs auras à leur maître l'atteignent jusque-là, sauf leur Assistance ;
   *  lu par `projeterLesAuras` (`noyau/monde/auras.ts`). HEPG 47 l.127 */
  porteeDuLien: nommerChamps(z.strictObject({ op: z.literal('porteeDuLien'), metres: formuleSansTirageSchema }), { op: { label: "opération" }, metres: { label: 'distance (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' }, neuve: 10 } }),
  /** Aucun pion de l'État `etat` ne se retire du porteur tant que l'effet dure (`raisonVerrouEtat`). ZI 47 l.185, ZI 49 l.109 */
  etatRetenu: nommerChamps(z.strictObject({ op: z.literal('etatRetenu'), etat: ref('etat'), durationRounds: formulaSchema.optional() }), { op: { label: "opération" }, etat: { label: "État" }, durationRounds: META_D_ECHEANCE.durationRounds }),
  /** Des pièces de créature du porteur, `enc` unités au plus, restent à jamais à leur état Conservé (`maintenirLesPieces`,
   *  `engine/items/inventaire.ts`). ZI 46 l.140 */
  piecesMaintenues: nommerChamps(z.strictObject({ op: z.literal('piecesMaintenues'), enc: z.number().int().positive() }), { op: { label: "opération" }, enc: { label: 'points d’Encombrement', hint: 'Le plus que le porteur garde ainsi, les pièces les plus précieuses d’abord' } }),
  /** Le porteur entre au premier Niveau de la première Carrière de `carrieres` propre à l'édition de la partie
   *  (`entreeDeLEdition`), sans PX, quelles que soient sa Classe et l'achèvement de la sienne ; au Niveau `plusHaut.niveau`
   *  quand il passe le premier et que le porteur a les PX `plusHaut.px`, qu'il dépense. LSS 42 l.122-128 */
  entrerEnCarriere: nommerChamps(z.strictObject({
    op: z.literal('entrerEnCarriere'), carrieres: refs('career', { min: 1 }),
    plusHaut: nommerChamps(z.strictObject({ niveau: formuleSansTirageSchema, px: z.int().positive() }), { niveau: { label: 'Niveau d’entrée' }, px: { label: 'PX dépensés' } }).optional(),
  }), { op: { label: "opération" }, carrieres: { label: 'Carrières, une par édition', texte: { regime: 'technique' }, neuve: [''] }, plusHaut: { label: 'entrée à un Niveau supérieur' } }),
  /** Quelqu'un reconnaît ce que le porteur a fait en jeu : le Niveau suivant de sa Carrière, quand elle est de l'une des
   *  `classes`, ou le premier de la Carrière de `carrieres` propre à l'édition de la partie, s'ouvre à lui
   *  (`passagesOuverts`) ; il le prend à son coût. MyEdO/game#7827 */
  ouvrirLePassage: nommerChamps(z.strictObject({
    op: z.literal('ouvrirLePassage'), carrieres: refs('career', { min: 1 }).optional(), classes: refs('classe', { min: 1 }).optional(),
  }).refine((o) => !o.carrieres || !o.classes, { path: ['classes'], message: 'La Carrière où entrer, ou les Classes reconnues.' }), {
    op: { label: 'opération' }, carrieres: { label: 'Carrière où entrer, une par édition', texte: { regime: 'technique' } }, classes: { label: 'Classes reconnues', texte: { regime: 'technique' } },
  }),
  /** Le groupe du porteur, héros et compagnons, se nourrit et s'abreuve sans entamer ses vivres (`vivresAssures`,
   *  `noyau/upkeep.ts`) ; en expédition, `etapes` Étapes seulement ; `eauSeule`, il s'abreuve seulement, `durationDays`
   *  jours. Lustria 88 l.68 ; LSS 36 l.15 */
  vivresAssures: nommerChamps(z.strictObject({ op: z.literal('vivresAssures'), etapes: z.int().positive().optional(), eauSeule: z.literal(true).optional(), durationDays: formulaSchema.optional(), ...champsDuModExecute })
    .refine((o) => o.durationDays == null || !o.pourLaProchaineAventure, { path: ['durationDays'], message: 'Une seule durée pour les vivres assurés.' })
    .refine((o) => !o.eauSeule || o.etapes == null, { path: ['etapes'], message: 'L’eau seule se compte en jours, pas en Étapes.' }), {
    op: { label: "opération" }, etapes: { label: 'Étapes d’une expédition couvertes' }, eauSeule: { label: 'l’eau seulement' },
    durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    pourLaProchaineAventure: { label: 'pour la prochaine aventure' },
  }),
  /** Op du MONDE jouée sur chaque héros visé (`noyau/opsDuMonde.ts`) : il connaît l'expert `personne`, à défaut celui de la
   *  rangée tirée sur la table des experts, à la place du précédent (`Combatant.expertConnu`), beau parleur sous `trompeur`. LDB 23 l.116-124 ;
   *  CRB 048 l.88-90 ; LSS 41 l.85 */
  expertTrouve: nommerChamps(z.strictObject({ op: z.literal('expertTrouve'), personne: executantSchema.optional(), trompeur: z.literal(true).optional() }), { op: { label: "opération" }, personne: { label: 'personne', hint: 'Vide : tirée sur la table des experts, à la taille du lieu' }, trompeur: { label: 'beau parleur', hint: 'Rien ne le dit au joueur' } }),
  /** Op du MONDE jouée pour chaque héros visé (`noyau/cibleDesignee.ts`) : il apprend de la cible ce que nomme `revele`, ou un
   *  mensonge du même genre sous `faux`, que rien ne dit au joueur. LDB 23 l.216 ; CRB 048 l.212 */
  renseignerSurLaCible: declarerPayload({
    op: z.literal('renseignerSurLaCible'),
    revele: enumNomme({ identite: 'qui elle est', force: 'sa force', faiblesse: 'sa faiblesse' }),
    faux: z.literal(true).optional(), ...champsDeCible,
  }, { op: { label: "opération" }, revele: { label: 'ce qu’elle révèle', hint: 'D’une personne : son métier ou sa nature, sa meilleure Caractéristique, la plus basse. D’un lieu : ses établissements, les factions présentes, qui le tient' }, faux: { label: 'mensonge', hint: 'Rien ne le dit au joueur' }, ...META_DE_CIBLE }),
  /** Op du MONDE (`noyau/pretDeTalent.ts`) : le héros visé prête un rang du Talent `talent` pour la prochaine aventure à un
   *  Personnage par DR, que multiplie son auditoire (`combat.auditoire`). AA 85 l.40 ; LDB 10 l.423 */
  preterUnTalent: declarerPayload({ op: z.literal('preterUnTalent'), talent: ref('talent') }, { op: { label: "opération" }, talent: { label: 'Talent prêté' } }),
  /** Lève du porteur, ou de l'objet en jeu (`objetVise`), l'effet durable `effet`, le seul qui désigne `surLeSort` ou `groupe` quand il est dit, celui de sa `cible` quand elle en nomme une, ou tout effet et tout État que l'objet `origine` lui a posés, hors les États
   *  `sauf`, ou tout effet que le Sort `sort` lui a posé. CRB 047 l.89 ; ZI 47 l.85 ; CRB 042 l.95 ; RM 48 l.261, l.273 */
  leverLEffetDurable: z.union([
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, effet: effetDurableSchema, surLeSort: ref('spell').optional(), objetVise: z.literal(true).optional(), groupe: groupeDeLEffetSchema.optional(), ...champsDeCible }).refine(cibleUnique, CIBLE_UNIQUE), { op: { label: "opération" }, effet: { label: "effet durable" }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } }, objetVise: { label: 'de l’objet que vise l’effet' }, groupe: META_DU_GROUPE_DE_L_EFFET, ...META_DE_CIBLE }),
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, origine: ref(ouReserve(idDe('trapping', undefined, { nue: true }), ARG_TEMPLATE)), sauf: listeSansCle(z.array(ref('etat')).min(1)).optional() }), { op: { label: "opération" }, origine: { label: "objet d’origine", texte: { regime: "technique" } }, sauf: { label: "États qui restent", texte: { regime: "technique" } } }),
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, spell: ref('spell'), unSeul: z.literal(true).optional() }), { op: { label: "opération" }, spell: { label: "Sort d’origine", texte: { regime: "technique" } }, unSeul: { label: "un seul exemplaire, le plus ancien" } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { effet?: unknown; origine?: unknown; spell?: unknown };
      return [v.effet, v.origine, v.spell].filter((x) => x !== undefined).length === 1 ? undefined : 'La levée vise un effet durable (« effet »), tout effet d’un objet (« origine ») OU tout effet d’un Sort (« spell ») — exactement un des trois.';
    },
  }),
  /** Les effets que l'objet `origine` a posés au porteur finissent tous ensemble, `heures` après l'échéance du premier posé.
   *  ZI 47 l.195 */
  prolongerLEffet: nommerChamps(z.strictObject({ op: z.literal('prolongerLEffet'), origine: ref(idDe('trapping', undefined, { nue: true })), heures: formulaSchema }), { op: { label: "opération" }, origine: { label: "objet d’origine", texte: { regime: "technique" } }, heures: { label: "heures ajoutées", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 1 } }),
  /** Le porteur ne regagne pas plus de `plafond` points de Chance à la fois, jusqu'à l'événement `jusqua` ; à `rendTout`, sa trahison
   *  les lui rend tous. CRB 070 l.206 ; CRB 065 l.67 ; LDB 46 l.79 */
  regainDeFortune: nommerChamps(z.strictObject({
    op: z.literal('regainDeFortune'),
    plafond: z.number().int().min(0).optional(),
    jusqua: enumNomme({ intermedeOuTrahison: 'au prochain intermède, ou à l’attaque d’un allié', prochainRegain: 'au prochain regain' }),
    rendTout: z.literal(true).optional(),
  }).refine((o) => (o.plafond === undefined) === (o.rendTout === true), { path: ['plafond'], message: 'Un regain se plafonne (« plafond ») ou se rend entier à la trahison (« rendTout »), l’un des deux.' })
    .refine((o) => !o.rendTout || o.jusqua === 'intermedeOuTrahison', { path: ['rendTout'], message: 'Seule la trahison rend toute la Chance (« jusqua » à « intermedeOuTrahison »).' }),
  { op: { label: "opération" }, plafond: { label: "points regagnés au plus", neuve: 0 }, jusqua: { label: "jusqu’à" }, rendTout: { label: "la trahison rend tous les points" } }),
  /** Chaque point de Chance dépensé par le porteur lui donne 1 Point de Corruption, jusqu'à la fin de la séance ; à `points`, il gagne
   *  ces points au-delà de son maximum, eux seuls corrompent, et ceux qui restent alors sont perdus. CRB 070 l.203 ; LDB 46 l.75 */
  fortuneCorruptrice: nommerChamps(z.strictObject({ op: z.literal('fortuneCorruptrice'), points: formulaSchema.optional() }), { op: { label: "opération" }, points: { label: "Points de Chance accordés", hint: "Eux seuls corrompent ; vide : tout Point de Chance dépensé", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** Le porteur mémorise le Sort du contrecoup (`OpsCtx.sortDuContrecoup`), sans frais ni Talent à prendre. VDM 76 l.40 */
  retenirLeSort: nommerChamps(z.strictObject({ op: z.literal('retenirLeSort') }), { op: { label: "opération" } }),
  /** Le porteur oublie un Sort qu'il connaît : celui qu'il lançait (`OpsCtx.sortDuContrecoup`), `sort`, ou l'un des siens tiré
   *  au sort (`auHasard`), à jamais ou pendant `durationDays` ; `page` : le Sort lancé quitte aussi le grimoire où il le lisait (`OpsCtx.grimoire`).
   *  CRB 070 l.208 ; EDOC 104 l.116 ; TT 11 l.80 ; VDM 10 l.262 ; VDM 76 l.43 */
  oublierLeSort: nommerChamps(z.strictObject({ op: z.literal('oublierLeSort'), spell: ref('spell').optional(), auHasard: z.literal(true).optional(), ecrits: z.literal(true).optional(), page: z.literal(true).optional(), durationDays: formulaSchema.optional() })
    .refine((o) => !o.auHasard || (!o.spell && !o.ecrits), { path: ['auHasard'], message: 'Un Sort tiré au sort (« auHasard ») ne se nomme pas (« spell ») et n’efface aucun écrit (« ecrits »)' })
    .refine((o) => o.durationDays === undefined || !o.ecrits, { path: ['durationDays'], message: 'Un écrit effacé (« ecrits ») l’est sans terme.' })
    .refine((o) => !o.page || (!o.spell && !o.auHasard && !o.ecrits && o.durationDays === undefined), { path: ['page'], message: 'La page qui brûle (« page ») est celle du Sort lancé, seule et sans terme.' }), {
    op: { label: "opération" }, spell: { label: 'Sort', hint: 'Absent : le Sort lancé' }, auHasard: { label: 'l’un des siens, au hasard' }, ecrits: { label: 'écrits compris', hint: 'Les écrits du porteur où ce Sort est inscrit sont détruits' }, page: { label: 'page du grimoire comprise', hint: 'Le grimoire où il lisait ce Sort le perd' },
    durationDays: { ...META_DE_DUREE_D_OBJET.durationDays, hint: 'Absente : à jamais' },
  }),
  /** Tout ce que l'objet `origine`, le Sort `sort` ou chacun des objets `magiques` du porteur a posé sur lui se tait pour la
   *  durée du contexte (`suspendSource`), et il n'incante plus ce Sort. `auChoix` : un seul de ses objets magiques, des Sorts
   *  qu'il porte ou de ceux qu'il connaît, au choix de l'auteur ; `armure` : les pièces qu'il porte ne le protègent plus (`armureOtee`) ;
   *  `enMain` : l'exemplaire d'où vient l'effet n'est plus maniable (`armeSuspendue`) ;
   *  `effetsDurables`, `sequels` : ses effets de ces genres et ses cicatrices de ces fiches n'agissent plus (`effetsAgissants`,
   *  `sequellesAgissantes`). MSRC 10 l.113 ; HEPG 42 l.81, l.95 ; VDM 63 l.202 ; VDM 75 l.379, VDM 78 l.76 */
  suspendreLObjet: nommerChamps(z.strictObject({ op: z.literal('suspendreLObjet'), origine: ref('trapping').optional(), spell: ref('spell').optional(), magiques: z.literal(true).optional(), qualities: refs('quality', { min: 1 }).optional(), auChoix: z.literal(true).optional(), armure: z.literal(true).optional(), enMain: z.literal(true).optional(), effetsDurables: listeSansCle(z.array(effetDurableSchema).min(1)).optional(), sequels: refs('trauma', { sousListe: 'cosmetic', min: 1 }).optional() })
    .refine((o) => o.magiques || !o.qualities, { path: ['qualities'], message: '« qualities » borne les objets magiques (« magiques »).' })
    .refine((o) => [o.origine, o.spell, o.magiques, o.auChoix, o.armure, o.enMain, o.effetsDurables, o.sequels].filter(Boolean).length === 1, { message: 'une suspension nomme son objet (« origine »), son sort (« spell »), vise les objets magiques (« magiques »), l’armure (« armure »), l’exemplaire qui la porte (« enMain »), des effets durables (« effetsDurables ») ou des cicatrices (« sequels »), ou laisse le choix à son auteur (« auChoix »).' }),
  { op: { label: "opération" }, origine: { label: "objet d’origine", texte: { regime: "technique" }, neuve: { id: '' } }, spell: { label: 'sort suspendu', texte: { regime: "technique" } }, magiques: { label: 'ses objets magiques' }, qualities: { label: 'de l’une de ces qualités', texte: { regime: "technique" } }, auChoix: { label: 'un objet magique ou un sort, au choix de l’auteur' }, armure: { label: 'l’armure qu’il porte' }, enMain: { label: 'l’arme d’où vient l’effet' }, effetsDurables: { label: 'effets durables qui disparaissent' }, sequels: { label: 'cicatrices qui disparaissent', texte: { regime: 'technique' } } }),
  /** Les zones du Sort qui offre le geste vont à la case que choisit son lanceur, à portée du Sort. LDB 48 l.100 ; LRCC 23 l.269 ;
   *  VDM 45 l.167 */
  deplacerLaZone: nommerChamps(z.strictObject({ op: z.literal('deplacerLaZone'), /** CRB 070 l.365 */ entendueAM: z.number().positive().optional() }), { op: { label: "opération" }, entendueAM: { label: 'sur place, entendue à (m)', hint: 'Vide : la zone change de place' } }),
  /** Le geste offert par l'origine est résolu : il ne se rejoue pas pendant la durée du contexte. MSRC 10 l.113 */
  fermerLeGesteOffert: nommerChamps(z.strictObject({ op: z.literal('fermerLeGesteOffert') }), { op: { label: "opération" } }),
  /** La première Maladresse que le porteur subirait est ignorée, puis l'effet tombe. CRB 047 l.21 */
  maladresseIgnoree: nommerChamps(z.strictObject({ op: z.literal('maladresseIgnoree'), ...champsDuModExecute }), { op: { label: "opération" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le premier coup qui touche le porteur compte deux fois son Bonus d'Endurance, puis l'effet tombe. LSS 42 l.65 */
  premierCoupAmorti: nommerChamps(z.strictObject({ op: z.literal('premierCoupAmorti'), durationHours: formulaSchema }), { op: { label: "opération" }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** Une ligne de Statut négative d'un Test du porteur tombe à 0 (`modificateursDeStatut`, `engine/skills.ts`). ADE3 17 l.33 */
  penalitesDeStatutIgnorees: nommerChamps(z.strictObject({ op: z.literal('penalitesDeStatutIgnorees'), ...champsDuModExecute }), { op: { label: "opération" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  charDamage: perteDeCaracteristiqueSchema,
  /** Le porteur relance, sans rien dépenser, un jet de chacun de ces genres, une fois par jet ; le second résultat tient.
   *  `skills` : le seul Test de ces Compétences ; `enCharge` : au tour où il a Chargé (`chargedThisTurn`). TT 11 l.96, l.100, l.104, l.294 ; MyEdO/game#5215 */
  relanceTenue: nommerChamps(z.strictObject({
    op: z.literal('relanceTenue'), jets: z.array(jetRelanceSchema).min(1),
    skills: refs('skill', { min: 1 }).optional(), surReussiteSeulement: z.literal(true).optional(), enCharge: z.literal(true).optional(),
  }), {
    op: { label: 'opération' }, enCharge: { label: 'au tour de sa Charge seulement' }, jets: { label: 'jets relancés', neuve: ['attaque'] }, skills: { label: 'Compétences relancées', texte: { regime: 'technique' } },
    surReussiteSeulement: { label: 'après une réussite seulement' },
  }),
  /** Le porteur compte pour sa magie des combattants que la scène n'a pas (`castBonus`, `contrecoup.imparfaites.foule`) : `nombre`
   *  membres du Groupe `groupe`, ajoutés tels quels au jet d'Imparfaite sous `brutAuxImparfaites` ; ou, sous `isole`, aucun de ceux
   *  qu'elle a. Sur un objet, `nombre` se tire une fois par exemplaire (`opAvecLArgument`). TT 11 l.92, l.112, l.276 */
  fouleComptee: nommerChamps(z.strictObject({
    op: z.literal('fouleComptee'), groupe: ref('groupe', undefined, CIBLE_D_APPARTENANCE).optional(), count: formulaSchema.optional(),
    brutAuxImparfaites: z.literal(true).optional(), isole: z.literal(true).optional(),
  }).refine((o) => (o.isole ? !o.groupe && o.count === undefined && !o.brutAuxImparfaites : !!o.groupe && o.count !== undefined), { path: ['isole'], message: 'L’isolé ne compte personne ; sinon, le Groupe et le nombre comptés.' }), {
    op: { label: 'opération' }, groupe: { label: 'Groupe' }, count: { label: 'membres comptés en plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    brutAuxImparfaites: { label: 'nombre ajouté tel quel aux Imparfaites', hint: 'Vide : ils y comptent comme des présents' }, isole: { label: 'toujours isolé', neuve: true },
  }),
  /** Le porteur perd un Talent, ou des Augmentations d'une Compétence : une à son choix, ou, `aNu`, toutes. `auHasard` : tiré
   *  parmi tout ce que `parmi` nomme ; sinon il le choisit dans la première sorte qui en a, `horsCarriere` hors de sa Carrière
   *  actuelle. `parDR` : un acquis par DR. Rien à perdre : `aDefaut`. `ouvreALAuteur` : l'auteur pourra l'acheter, ou l'a aussitôt s'il
   *  n'est pas un héros. Un Talent qu'une option de création octroie ne se perd pas. TOS 28 l.115-117 ; EDOC 103 l.34 */
  perdreUnAcquis: nommerChamps(z.strictObject({
    op: z.literal('perdreUnAcquis'),
    parmi: listeSansCle(z.array(sorteDAcquisSchema).min(1)),
    auHasard: z.literal(true).optional(),
    parDR: perSLSchema.optional(),
    aNu: z.literal(true).optional(),
    horsCarriere: z.literal(true).optional(),
    aDefaut: nommerChamps(perteDeCaracteristiqueSchema.superRefine((_v, ctx) => marquerOpAtteinte(ctx)), metaDesChamps(perteDeCaracteristiqueSchema, { exigees: true })).optional(),
    ouvreALAuteur: z.literal(true).optional(),
    /** L'acquis désigné, une fois le choix fait ou le dé tombé. */
    talent: refOuSpec('talent').optional(),
    skill: refOuSpec('skill').optional(),
  }).refine((o) => !o.parDR || o.auHasard, { path: ['parDR'], message: '« parDR » ôte plusieurs acquis tirés (« auHasard »)' })
    .refine((o) => !o.talent || !o.skill, { path: ['skill'], message: 'Un seul acquis se désigne : un Talent ou une Compétence' }), {
    op: { label: 'opération' }, parmi: { label: 'parmi', neuve: ['talent'] }, auHasard: { label: 'au hasard', neuve: true }, parDR: { label: 'par DR' }, aNu: { label: 'Compétence ramenée à sa Caractéristique' },
    horsCarriere: { label: 'hors de la Carrière actuelle' }, aDefaut: { label: 'à défaut' }, ouvreALAuteur: { label: 'l’auteur peut l’apprendre' }, talent: { label: 'Talent désigné' }, skill: { label: 'Compétence désignée' },
  }),
};
