/** Les ops du corps, des biens, de la compagnie et du décor. */
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { nommerChamps, nommerNoeud, variante } from '../meta';
import { z } from 'zod';
import { objetDonneSchema } from '../valeurs/objets';
import {
  effetDurableSchema,
  polariteSchema,
  settlementSchema,
  attackKindSchema,
  mutationKindSchema,
  chaosAlignSchema,
  dir8Schema,
  enumNomme,
  genreDExpositionSchema,
  exposureLevelSchema,
  genreDArmeSchema,
  natureDInfluenceSchema,
  symptomSeveritySchema,
  partDeMaledictionSchema,
} from '../valeurs/enums';
import { statutSchema } from '../valeurs/recolte';
import { perSLSchema, ouReserve } from '../valeurs/plages';
import { acteDeDeverrouillageSchema, difficultySchema } from '../valeurs/difficulte';
import { charKeySchema, sizeCategorySchema } from '../valeurs/profil';
import { formulaSchema, formuleNommee, formuleSansTirageSchema } from '../valeurs/formules';
import { hitLocationSchema, matiereDObjetSchema } from '../valeurs/armure';
import { proseNommee } from '../prose';
import { graviteSchema, issueDuDelitSchema } from '../justice';
import { hauteurDeChuteSchema } from '../hauteurDeChute';
import { issueDeDefautSchema } from '../fabrication';
import { facteurDeLaJaugeSchema, controleDuFacteurDeJauge } from '../jauge';
import { champsDuChangement, META_DU_CHANGEMENT } from './habitant';
import { departDuContactSchema } from '../contacts';
import { relationSchema } from '../faction';
import { idDeRegionSchema, refDeLieuSchema } from '../lieu';
import { listeSansCle } from '../liste-sans-cle';
import { verrouSchema } from '../arete';
import { entreeDe } from '../../catalogue/catalogue';
import { qualityRefSchema } from '../reference';
import { idDe, ref, refOuSpec, refs } from '../ref';
import { affinerAvecCatalogues, raffinementDeCatalogue } from '../raffinement';
import { CHAMPS_D_ECHEANCE, ECHEANCE_UNIQUE, META_D_ECHEANCE, champsDuModExecute, uneSeuleEcheance } from '../modsDuPorteur';
import { CIBLE_D_APPARTENANCE, SANS_CONVALESCENCE, HORS_DU_VOYAGE } from '../sousListes';
import {
  declarerPayload,
  reserve,
  CHAMPS_D_OBJET_AU_CHOIX,
  META_D_OBJET_AU_CHOIX,
  paNonMetalliquesSchema,
  formuleParDRSchema,
  banishNarrationSchema,
  paradeDeCorruptionSchema,
  champDuDebutDAventure,
  metaDuDebutDAventure,
  armourBypassSchema,
  reserveVarieeSchema,
  modDeMouvementExecuteSchema,
  refDEtatSchema,
  arrondiSchema,
  directionDePousseeSchema,
  formuleOuIndice,
  fenetreDeDeterminationSchema,
  refusDeLaPoseDEtat,
  montantSchema,
  porteeDeCotisationSchema,
  cibleObjetSchema,
  tirageDeCibleSchema,
  groupeTirableRefuse,
  montantSansTirageSchema,
  cransDeQualite,
  metaDeLaCotisation,
  tenantDesigneSchema,
  compagnieDeLaPartieSchema,
  champsDeLaPorteeDeLEntreprise,
  porteeDeLEntrepriseJugee,
  metaDeLaPorteeDeLEntreprise,
  champsDuModExecuteDeRevenus,
  sujetDuJetSchema,
  CHAMPS_DE_DUREE_D_OBJET,
  META_DE_DUREE_D_OBJET,
  encParRoundSchema,
  faisceauDeLampeSchema,
} from './valeursDOp';
import { testDeReperageSchema } from './tests';
import { porteUneOpSansMaladie } from './regimes';
import { conditionSurLaVue } from './conditions';
import { opDeBlessuresSchema } from './opDeBlessures';
import { LIEUX_DU_PROJET } from '../route';
import { nombreDHommesSchema, posteDuLieuSchema } from '../effectif';
import { slotSchema } from '../valeurs/apparence';

/** Les ops du corps, des biens, de la compagnie et du décor. */
export const OPS_DU_CORPS_ET_DES_BIENS = {
  /** LDB 47 l.17 */
  narrative: proseNommee(nommerChamps(z.strictObject({
    op: z.literal('narrative'),
    count: formulaSchema.optional(),
    parDR: formuleParDRSchema.optional(),
    max: formuleSansTirageSchema.optional(),
  }), {
    op: { label: 'opération' },
    count: { label: 'nombre', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    parDR: { label: 'par DR' },
    max: { label: 'au plus', hint: 'Borne le nombre que donnent la base et les DR', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  }), 'narrative.texte'),
  banish: nommerChamps(z.strictObject({ op: z.literal('banish'), narration: banishNarrationSchema.optional(), onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional() }), { op: { label: "opération"  }, narration: { label: "narration"  }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} } }),
  corruption: nommerChamps(z.strictObject({
    op: z.literal('corruption'),
    amount: formulaSchema,
    parDR: perSLSchema.optional(),
    align: chaosAlignSchema.optional(),
    /** La mutation qui suit ce gain est de cette nature, sans jet corps ou esprit. EDOC 104 l.78 */
    natureDeLaMutation: mutationKindSchema.optional(),
  }), { op: { label: "opération"  }, amount: { label: "quantité", neuve: 1 }, parDR: { label: "par DR" }, align: { label: "Puissance du Chaos"  }, natureDeLaMutation: { label: "nature de la mutation qui suit" } }),
  /** `min` et `max` : le plancher et le plafond de la valeur obtenue, résolus en delta à la pose (`modEntreBornes`,
   *  `engine/characteristics.ts`), réservés au `passive` de mutation (`min`) et aux effets d'un Sort. EDO 82 l.21 ;
   *  LDB 51 l.33 ; VDM 69 l.180 `sansCumul` : le modificateur prend la place de celui que la
 *  même source porte déjà (`applyActiveEffect`). DPG 21 l.127 */
  charMod: declarerPayload({
    op: z.literal('charMod'),
    characteristic: charKeySchema,
    mod: formulaSchema,
    /** Ce que la pose ajoute à `mod`, calculé sur le porteur (`passifPose`). TT 11 l.292 */
    plus: formulaSchema.optional(),
    min: reserve(z.number().optional()),
    max: reserve(z.number().optional()),
    durationRounds: formulaSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    pourLaProchaineAventure: champsDuModExecute.pourLaProchaineAventure,
    sansCumul: z.literal(true).optional(),
  }, { sansCumul: { label: 'remplace celui de la même source' }, op: { label: "opération" }, characteristic: { label: "caractéristique", neuve: 'force' }, mod: { label: "modificateur", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' }, neuve: -10 },
    plus: { label: "formule ajoutée au modificateur", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, min: { label: "minimum" }, max: { label: "maximum" }, durationRounds: { label: 'durée en Rounds' }, durationMinutes: { label: 'durée en minutes' }, durationHours: { label: 'durée en heures' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  corruptionExposure: nommerChamps(z.strictObject({
    op: z.literal('corruptionExposure'),
    niveau: exposureLevelSchema.optional(),
    nature: natureDInfluenceSchema.optional(),
    difficulty: difficultySchema.optional(),
    align: chaosAlignSchema.optional(),
    easeSteps: z.number().optional(),
    parade: paradeDeCorruptionSchema.optional(),
    /** Le Sort contient ses cibles : le Test qu'engendre leur exposition est à `difficulty`. VDM 27 l.254 */
    contenue: z.literal(true).optional(),
    /** Salzenmund 24 l.28 */
    surEchec: z.number().int().positive().optional(),
    /** La mutation que l'échec du Test de seuil impose, à la place des tables. SYL 35 l.97 */
    mutation: ref('mutation').optional(),
  }).superRefine((o, ctx) => {
    if (o.parade && Object.keys(o).length > 2) ctx.addIssue({ code: 'custom', path: ['parade'], message: '« parade » abrite des gains à venir : elle n’expose à rien et exclut les autres champs.' });
    if (o.contenue && !(o.difficulty && Object.keys(o).length === 3)) ctx.addIssue({ code: 'custom', path: ['contenue'], message: '« contenue » n’expose à rien : elle dit la seule « difficulty » du Test.' });
    // LDB 19 l.29 ; valeur maison MyEdO/game#7875
    if (!o.parade && !o.contenue && o.easeSteps === undefined) for (const champ of ['niveau', 'nature'] as const) if (!o[champ]) ctx.addIssue({ code: 'custom', path: [champ], message: `une Exposition dit « ${champ} » : ni le joueur ni le jeu n’en décident.` });
  }), { op: { label: "opération"  }, niveau: { label: "niveau", neuve: 'mineure'  }, nature: { label: "nature de l’Influence", neuve: 'physique' }, difficulty: { label: "difficulté" }, align: { label: "Puissance du Chaos" }, easeSteps: { label: "crans de facilité" }, surEchec: { label: "Points de Corruption en plus sur un échec" }, mutation: { label: "mutation imposée au seuil" }, contenue: { label: "contient les cibles du Sort", hint: "Le Test d’exposition à ce qu’elles corrompent prend la difficulté dite" }, parade: { label: "parade des gains", hint: "Le Test que la cible fait à chaque gain de Corruption, et dont la réussite l’annule" } }),
  /** Sans `disease`, le symptôme est octroyé le temps de sa durée (`ActiveEffect.grantedSymptom`) : son entrée ne porte rien
   *  que seule une maladie compte (capacité de maladie, passif visible, cycle à jours actifs). CRB 040 l.7 ; CRB 031 l.92-94 */
  grantSymptom: declarerPayload({
    op: z.literal('grantSymptom'),
    disease: ref('maladie').optional(),
    symptom: ref('symptome'),
    gravite: symptomSeveritySchema.optional(),
    /** AU2 24 l.90 */
    sansContagion: z.literal(true).optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
  }, { sansContagion: { label: 'sans contagion' }, op: { label: "opération"  }, disease: { label: "maladie", texte: { regime: "technique"} }, symptom: { label: "symptôme" , texte: { regime: "technique"} }, gravite: { label: "gravité"  }, durationMinutes: { label: "durée en minutes", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }, raffinementDeCatalogue((lire) => {
    const cat = lire.catalogueLu('symptome');
    return (o, ctx) => {
      const id = (o.symptom as { id: string }).id;
      if (o.disease !== undefined) {
        if (o.durationMinutes !== undefined || o.durationHours !== undefined) ctx.addIssue({ code: 'custom', path: ['disease'], message: `Symptôme « ${id} » : celui d’une maladie dure ce qu’elle dure, sans durée propre.` });
        return;
      }
      const sd = entreeDe('symptoms', id, cat());
      const caps = sd?.capabilities;
      const propresALaMaladie = [
        ...(['contagious', 'persistentActive'] as const).filter((cap) => caps?.[cap] && !(cap === 'contagious' && o.sansContagion)),
        ...(sd?.persistance ? ['persistance'] : []),
        ...(sd?.perteLocalisee ? ['perteLocalisee'] : []),
        ...(sd?.visiblePassive?.length ? ['visiblePassive'] : []),
        ...(porteUneOpSansMaladie([sd?.onTick, sd?.aLaFin]) ? ['une opération sur sa maladie'] : []),
        ...(sd?.onTick?.afterDays !== undefined || sd?.onTick?.once !== undefined ? ['onTick.afterDays/once'] : []),
      ];
      if (propresALaMaladie.length) ctx.addIssue({ code: 'custom', path: ['symptom'], message: `Symptôme « ${id} » octroyé sans maladie : il porte ce que seule une maladie compte (${propresALaMaladie.join(', ')}).` });
    };
  })),
  /** Pose la séquelle `trauma` à la Localisation du coup, hors Blessure critique. RM 31 l.33 */
  poserLaSequelle: nommerChamps(z.strictObject({ op: z.literal('poserLaSequelle'), trauma: ref('trauma') }), { op: { label: "opération" }, trauma: { label: "séquelle", texte: { regime: "technique" } } }),
  /** LDB 18 l.231-284. */
  amputer: nommerChamps(z.strictObject({
    op: z.literal('amputer'),
    sequels: refs('trauma', { sousListe: SANS_CONVALESCENCE }),
    partieDeJambe: enumNomme({ pied: 'pied', jambe: 'jambe' }).optional(),
    deuxJambes: z.literal(true).optional(),
    partieDuBras: enumNomme({ main: 'Main', bras: 'Bras' }).optional(),
    localisation: hitLocationSchema.optional(),
    unites: formulaSchema.optional(),
    unitesParDR: perSLSchema.optional(),
    /** Une perte que l'effet porte et emporte avec lui. RM 48 l.403-405 ; CRB 070 l.198 ; VDM 57 l.177 */
    passagere: z.literal(true).optional(),
    /** La séquelle se pose sans plaie à soigner. */
    cicatrisee: z.literal(true).optional(),
    /** VDM 57 l.179 */
    durationDays: formulaSchema.optional(),
  }).refine((o) => o.durationDays === undefined || o.passagere, { path: ['durationDays'], message: '« durationDays » borne une perte passagère : écrire « passagere ».' }).refine((o) => !o.deuxJambes || o.partieDeJambe === 'jambe', {
    path: ['deuxJambes'], message: 'La perte bilatérale porte sur les jambes.',
  }), { op: { label: "opération" }, partieDeJambe: { label: 'partie perdue' }, deuxJambes: { label: 'les deux jambes' }, partieDuBras: { label: "partie du membre perdue" }, sequels: { label: "séquelles" , texte: { regime: "technique"} }, localisation: { label: "localisation"  }, unites: { label: "unités" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, unitesParDR: { label: "unités par DR" }, passagere: { label: "le temps de l’effet" }, cicatrisee: { label: "plaie guérie", hint: "Aucune plaie à soigner, ses séquelles seules" }, durationDays: { label: "durée en jours", hint: "Vide : le temps de l’effet", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** MDG 70 l.33 ; LRCC 23 l.197 ; AA 77 l.33 */
  fall: nommerChamps(z.strictObject({
    op: z.literal('fall'),
    hauteur: hauteurDeChuteSchema,
  }), { op: { label: "opération" }, hauteur: { label: "hauteur", neuve: { table: { id: '' } } } }),
  /** `perdues` : les seules Blessures que l'Exposition de ce genre a coûtées (`blessuresDExposition`). MSRC 10 l.115. `saufLeFeu` : aucune de
   *  celles que le feu a prises (`blessuresDeFeu`). LDB 85 l.298 ; CRB 115 l.202. `ouvrage` : le travail d'un Métier, qui répare une Structure. AA 77 l.38-41 */
  heal: nommerChamps(z.strictObject({ op: z.literal('heal'), amount: formulaSchema, parDR: perSLSchema.optional(), perdues: genreDExpositionSchema.optional(), saufLeFeu: z.literal(true).optional(), ouvrage: z.literal(true).optional() }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 3 }, parDR: { label: "par DR" }, perdues: { label: "Blessures perdues par Exposition" }, saufLeFeu: { label: "sauf celles du feu" }, ouvrage: { label: "réparation d’une Structure" } }),
  /** Le héros visé guérit toutes ses Blessures par soin naturel (`applyHealWounds`). LDB 22 l.95 ; LDB 51 l.212 ;
   *  EDOC 054 l.19. `releve` : relève aussi un mort, qui porte cet effet durable le temps de la source. HEPG 42 l.19 */
  guerisonComplete: nommerChamps(z.strictObject({ op: z.literal('guerisonComplete'), releve: effetDurableSchema.optional(), ...champDuDebutDAventure }), { op: { label: "opération" }, releve: { label: "effet porté par le mort relevé" }, ...metaDuDebutDAventure }),
  wounds: opDeBlessuresSchema,
  ap: nommerChamps(z.strictObject({
    op: z.literal('ap'),
    localisation: hitLocationSchema.optional(),
    amount: formulaSchema,
    noDeviation: z.boolean().optional(),
    /** Aux seules Localisations que l’armure du porteur couvre à la pose. DPG 34 l.451 */
    surLArmure: z.literal(true).optional(),
    /** PA qui ne valent que contre ce type d'attaque (« contre les Attaques de Corps à corps », LDB 48 l.134). */
    attackType: genreDArmeSchema.optional(),
    /** CRB 071 l.229 */
    matiere: matiereDObjetSchema.optional(),
    /** HEPG 42 l.49 */
    nonCumules: z.literal(true).optional(),
    ...CHAMPS_D_ECHEANCE,
  }).refine(uneSeuleEcheance, ECHEANCE_UNIQUE).refine((o) => !o.surLArmure || o.localisation === undefined, { path: ['surLArmure'], message: 'Les PA de l’armure portée vont à toutes ses Localisations.' }), { ...META_D_ECHEANCE, op: { label: "opération"  }, surLArmure: { label: "à l’armure portée" }, localisation: { label: "localisation"  }, amount: { label: "PA (±)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 1 }, noDeviation: { label: "sans déviation" }, matiere: { label: 'contre une arme de cette matière' }, attackType: { label: "contre les attaques" }, nonCumules: { label: "non cumulés aux PA portés", hint: "Le plus haut des deux vaut à chaque Localisation" } }),
  /** CRB 071 l.408 */
  retirerLIvresse: nommerChamps(z.strictObject({ op: z.literal('retirerLIvresse') }), { op: { label: "opération" } }),
  /** `penitenceAchevee` — une Pénitence que la cible achève (`acheverUnePenitence`). LDB 40 l.75-85, l.95 */
  penitenceAchevee: nommerChamps(z.strictObject({ op: z.literal('penitenceAchevee') }), { op: { label: "opération" } }),
  /** `augmentationsPerdues` — toutes les Augmentations de la cible en `skill`. LDB 40 l.85 */
  augmentationsPerdues: nommerChamps(z.strictObject({ op: z.literal('augmentationsPerdues'), skill: ref('skill') }), { op: { label: "opération" }, skill: { label: "Compétence" } }),
  /** `difficulteEnversLesFideles` — passif : tout Test du porteur envers un fidèle de son dieu a cette Difficulté, sans rien
   *  qui l'améliore (`difficulteEnversLesFideles`, `engine/magic.ts`). LDB 40 l.83, l.85 */
  difficulteEnversLesFideles: nommerChamps(z.strictObject({ op: z.literal('difficulteEnversLesFideles'), difficulty: difficultySchema }), { op: { label: "opération" }, difficulty: { label: "Difficulté", neuve: 'intermediaire' } }),
  /** Une couleur du nuancier que prend l'apparence de la cible, à demeure. EDO 21 l.28, l.30 */
  teinter: nommerChamps(z.strictObject({ op: z.literal('teinter'), slot: slotSchema, couleur: ref('material', undefined, 'couleur') }), { op: { label: 'opération' }, slot: { label: 'emplacement', neuve: 'cheveux' }, couleur: { label: 'couleur' } }),
  sinMod: nommerChamps(z.strictObject({ op: z.literal('sinMod'), amount: z.number() }), { op: { label: "opération"  }, amount: { label: "Points de Péché (±)", neuve: 1 } }),
  gainResource: nommerChamps(z.strictObject({
    op: z.literal('gainResource'),
    resource: reserveVarieeSchema,
    amount: z.number(),
    parDR: perSLSchema.optional(),
    temporary: z.boolean().optional(),
    ...champDuDebutDAventure,
    /** Rendus, non dépensés, au début du prochain Tour de qui les gagne ; aucun ne se gagne hors d'une rencontre. CRB 071 l.219 */
    jusquAuDebutDuProchainTour: z.literal(true).optional(),
    /** Rendus, non dépensés, à la fin de la rencontre ; aucun ne se gagne hors d'elle. CRB 074 l.69 */
    finDeRencontre: z.literal(true).optional(),
  }).superRefine((o, ctx) => {
    const echeances = (['temporary', 'jusquAuDebutDuProchainTour', 'finDeRencontre'] as const).filter((e) => o[e]);
    if (echeances.length > 1) ctx.addIssue({ code: 'custom', path: [echeances[1]], message: 'Des Points accordés n’ont qu’une échéance.' });
    if (echeances.length && o.resource !== 'fortune' && o.resource !== 'fate' && o.resource !== 'determination') ctx.addIssue({ code: 'custom', path: [echeances[0]], message: 'Seuls des Points de Chance, de Destin ou de Détermination s’accordent le temps d’un effet.' });
    if (o.resource === 'resilience' && o.amount < 0) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Une perte de Résilience se paie par sa réserve `perteDeResilience`.' });
  }), { op: { label: "opération"  }, resource: { label: "ressource" }, amount: { label: "points", neuve: 1 }, parDR: { label: "par DR" }, temporary: { label: "le temps du Sort" }, jusquAuDebutDuProchainTour: { label: "jusqu’au début de son prochain Tour" }, finDeRencontre: { label: "jusqu’à la fin de la rencontre" }, ...metaDuDebutDAventure }),
  /** Ajoute au Bonus de la Caractéristique, sans la changer. LDB 21 l.33 ; LDB 48 l.733 ; CRB 071 l.305 */
  bonusMod: nommerChamps(z.strictObject({ op: z.literal('bonusMod'), characteristic: charKeySchema, amount: z.number() }), { op: { label: "opération"  }, characteristic: { label: "Caractéristique", neuve: 'force' }, amount: { label: "Bonus (±)", neuve: 1 } }),
  /** `subi` : la fraction ne porte que sur les déplacements qu'on lui impose, poussée, traction ou téléportation ; 0 : rien ne le déplace
   *  (`echelleDesDeplacementsSubis`). VDM 51 l.294 ; VDM 69 l.208 */
  moveScale: nommerChamps(z.strictObject({ op: z.literal('moveScale'), num: z.number().min(0), den: z.number().min(1), subi: z.literal(true).optional(), durationRounds: formulaSchema.optional(), jusquALaFinDuTourDuPorteur: z.literal(true).optional() }), { op: { label: "opération"  }, num: { label: "numérateur", neuve: 1 }, den: { label: "dénominateur", neuve: 2 }, subi: { label: 'déplacements subis', hint: 'Coché : les seuls déplacements qu’on lui impose' }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jusquALaFinDuTourDuPorteur: { label: 'jusqu’à la fin du Tour du porteur' } }),
  /** DPG 30 l.115 */
  remonterEnSurface: nommerChamps(z.strictObject({ op: z.literal('remonterEnSurface') }), { op: { label: "opération" } }),
  /** EER 014 l.66 */
  fuiteDeCargaison: nommerChamps(z.strictObject({ op: z.literal('fuiteDeCargaison'), encParRound: encParRoundSchema }), { op: { label: "opération" }, encParRound: { label: "Encombrement perdu par Round" } }),
  /** EER 014 l.103 */
  plafondDeVol: nommerChamps(z.strictObject({ op: z.literal('plafondDeVol'), num: z.number().min(1), den: z.number().min(1) }), { op: { label: "opération" }, num: { label: "numérateur de la part ôtée" }, den: { label: "dénominateur de la part ôtée", neuve: 4 } }),
  maxWeaponHands: nommerChamps(z.strictObject({ op: z.literal('maxWeaponHands'), hands: z.number().min(0), membreInutilisable: enumNomme({ main: 'Main', bras: 'Bras' }).optional(), durationRounds: formulaSchema.optional() }), { op: { label: "opération"  }, membreInutilisable: { label: 'membre inutilisable' }, hands: { label: "mains", neuve: 1 }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  moveMod: modDeMouvementExecuteSchema,
  grantNaturalWeapon: nommerChamps(z.strictObject({
    op: z.literal('grantNaturalWeapon'),
    label: z.string(),
    damage: formulaSchema,
    plusBF: z.boolean().optional(),
    bare: z.boolean().optional(),
    qualities: refs('quality').optional(),
    attackKind: attackKindSchema.optional(),
    subType: ref('weaponGroup').optional(),
    /** La valeur du Test d'attaque que le porteur compte au moins avec elle (`Weapon.valeurAuMoins`). TT 11 l.382 */
    value: z.number().int().positive().optional(),
  }), { value: { label: "valeur au Test d’attaque", hint: "Celle que le porteur compte au moins ; absente : la sienne" }, op: { label: "opération"  }, label: { label: "libellé" , texte: { regime: "designation"} }, damage: { label: "dégâts" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 3 }, plusBF: { label: "ajouter le Bonus de Force" }, bare: { label: "à mains nues" }, qualities: { label: "qualités" , texte: { regime: "technique"} }, attackKind: { label: "type d’attaque" }, subType: { label: "sous-type" , texte: { regime: "technique"} } }),
  /** `feu` : ISS 12 l.10-28 ; `perceLesTenebres` : VDM 45 l.106-119 */
  light: nommerChamps(z.strictObject({ op: z.literal('light'), radiusM: formuleSansTirageSchema, durationRounds: formulaSchema.optional(), faisceau: faisceauDeLampeSchema.optional(), feu: z.literal(true).optional(), abritee: z.literal(true).optional(), perceLesTenebres: z.literal(true).optional(), tone: ref('lightTone').optional() }), { op: { label: "opération"  }, durationRounds: { label: 'durée (Rounds)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, feu: { label: "flamme nue", hint: "Le vent et les sorts l’éteignent" }, abritee: { label: "flamme abritée", hint: "Celle d’une lanterne, hors du vent" }, perceLesTenebres: { label: "perce les ténèbres", hint: "Aucune zone de ténèbres n’obscurcit son rayon" }, radiusM: { label: "rayon (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 10 }, faisceau: { label: "faisceau", hint: "Ses obturateurs la dirigent ainsi, ou l’obscurcissent" }, tone: { label: "ton" , texte: { regime: "technique"} } }),
  /** `altitude` — passif : le porteur se tient à `m` mètres au-dessus du sol (`placeCombatant`), ou à la hauteur du lanceur (`comme`). VDM 39 l.150 ; VDM 27 l.65 */
  altitude: nommerChamps(z.strictObject({ op: z.literal('altitude'), m: formulaSchema.optional(), comme: enumNomme({ lanceur: 'le lanceur' }).optional() })
    .refine((o) => (o.m === undefined) !== (o.comme === undefined), { path: ['m'], message: 'altitude : une hauteur « m », ou « comme » qui.' }), { op: { label: "opération" }, comme: { label: "à la hauteur de" }, m: { label: "hauteur (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 2 } }),
  /** `visionNocturne` — passif : sous une lumière non nulle, le porteur voit clairement à `porteeM` mètres et étend de
   *  `extensionM` mètres le rayon de toute source de lumière, répété par Niveau ; `facteur` multiplie ce que ses autres
   *  sources lui en donnent. `LDB 11 l.176` ; `CRB 021 l.432` ; MSRC 61 l.27 */
  visionNocturne: nommerChamps(z.strictObject({ op: z.literal('visionNocturne'), rangeM: z.number().min(0).optional(), extensionM: z.number().min(0).optional(), facteur: z.number().int().min(2).optional() })
    .refine((o) => (o.facteur === undefined ? o.rangeM !== undefined && o.extensionM !== undefined : o.rangeM === undefined && o.extensionM === undefined), { path: ['facteur'], message: 'visionNocturne : une portée et une extension, ou un `facteur` seul.' }), { facteur: { label: 'portées multipliées par', hint: 'Sans portée à soi : multiplie la Vision nocturne déjà possédée' }, op: { label: "opération" }, rangeM: { label: "portée claire (m)", neuve: 20 }, extensionM: { label: "extension des lumières (m)", neuve: 20 } }),
  /** `visionLointaine` : passif, le porteur voit jusqu'à `porteeM` mètres sous une lumière ambiante pleine (`spectateurDe`).
   *  MDG 29 l.134 ; DPG 34 l.195 */
  visionLointaine: nommerChamps(z.strictObject({ op: z.literal('visionLointaine'), rangeM: z.number().min(1) }), { op: { label: "opération" }, rangeM: { label: "portée (m)", neuve: 2400 } }),
  /** `traverserLesObstacles` : passif, à la Marche, le porteur passe les obstacles solides (`moveEnv`). DPG 34 l.255 */
  traverserLesObstacles: nommerChamps(z.strictObject({ op: z.literal('traverserLesObstacles') }), { op: { label: "opération" } }),
  /** `ralentitLAssaut` : passif, qui Charge le porteur perd `metres` mètres de Course (`budgetDeCharge`). DPG 34 l.325 */
  ralentitLAssaut: nommerChamps(z.strictObject({ op: z.literal('ralentitLAssaut'), metres: z.number().min(1) }), { op: { label: "opération" }, metres: { label: "distance ôtée (m)", neuve: 4 } }),
  /** `invisibleJusquAuTir` : passif d'une pièce, invisible à ses ennemis jusqu'à son tir (`pieceInvisible`). DPG 34 l.425 */
  invisibleJusquAuTir: nommerChamps(z.strictObject({ op: z.literal('invisibleJusquAuTir') }), { op: { label: "opération" } }),
  /** `testInterdit` : passif, le porteur ne peut tenter aucun Test de `skill` (`peutTenter`). DPG 34 l.301 ; DSLF 019 l.19 */
  testInterdit: nommerChamps(z.strictObject({ op: z.literal('testInterdit'), skill: refOuSpec('skill'), ...CHAMPS_D_ECHEANCE }), { op: { label: "opération" }, skill: { label: "Compétence" }, ...META_D_ECHEANCE }),
  /** `serrureDuGraveur` : passif, la clé d'une serrure n'y fait rien pour le porteur, que seul le graveur de la rune ouvre à volonté
   *  (`noyau/monde/moyensDOuverture.ts`). DPG 34 l.301 */
  serrureDuGraveur: nommerChamps(z.strictObject({ op: z.literal('serrureDuGraveur') }), { op: { label: "opération" } }),
  /** `demasquerLeFaux` : passif, le porteur reconnaît la marchandise altérée et la fausse monnaie (`demasqueLeFaux`) ; `procede` : il apprend
   *  aussi le Sort de l'illusion qu'il perce (`direLesProcedes`). DPG 34 l.189 */
  demasquerLeFaux: nommerChamps(z.strictObject({ op: z.literal('demasquerLeFaux'), procede: z.literal(true).optional() }), { op: { label: "opération" }, procede: { label: "dit le procédé de l’illusion percée" } }),
  /** `chatieLesProfanateurs` : passif, le porteur qui dépouille un mort ou lance un Sort du Domaine `domaine` prend l'État
   *  `etat` (`chatierLeProfanateur`). DPG 34 l.313 */
  chatieLesProfanateurs: nommerChamps(z.strictObject({ op: z.literal('chatieLesProfanateurs'), etat: refDEtatSchema, domain: ref('domain') }), { op: { label: "opération" }, etat: { label: "État" }, domain: { label: "Domaine" } }),
  /** `maximum` : la cible perd autant de Blessures maximum que l'auteur en gagne. TOS 28 l.172 */
  lifeSteal: nommerChamps(z.strictObject({ op: z.literal('lifeSteal'), num: z.number().min(1), den: z.number().min(1), round: arrondiSchema.optional(), maximum: z.literal(true).optional() }), { maximum: { label: 'prend aussi le maximum' }, op: { label: "opération"  }, num: { label: "numérateur" }, den: { label: "dénominateur", neuve: 2 }, round: { label: "arrondi", neuve: 'floor' } }),
  /** `auChoix` : le cap se choisit au lancer, ou à la pose de l'effet déclenché ; `auChoixAChaqueFois` : quand l'op se joue, ou la
   *  cible reste sur place. LDB 47 l.477 ; VDM 39 l.186 ; VDM 45 l.230, l.256 ; HEPG 42 l.137 ; TOS 28 l.107 */
  push: nommerChamps(z.strictObject({
    op: z.literal('push'),
    metres: formulaSchema,
    parDR: formuleParDRSchema.optional(),
    /** `lanceur` : vers l'auteur ; `auHasard` : un cap tiré ; `versLePlusProche` : vers le personnage le plus proche ;
     *  `courant` : celui de la zone où se tient la cible (`BattleZone.courant`). VDM 69 l.35-36 ; ADE II 29 l.210 */
    direction: z.union([directionDePousseeSchema, dir8Schema]).optional(),
    /** Un adversaire au contact du décor poussé le retient par un Test de cette Caractéristique, opposé à la Force Mentale du lanceur.
     *  LDB 47 l.398 ; CRB 070 l.541 */
    retenuPar: charKeySchema.optional(),
    decor: z.string().min(1).optional(),
    /** Emporté jusqu'au plus proche sol de ce terrain, `meters` au-delà de son bord. HCVM p.503 */
    versTerrain: ref('terrain').optional(),
    /** CRB 070 l.559 */
    renverse: z.literal(true).optional(),
    impact: nommerChamps(z.strictObject({
      damage: z.union([z.literal('distance'), formulaSchema]),
      personnages: z.literal(true).optional(),
      /** VDM 69 l.35 */
      attaque: z.literal(true).optional(),
    }), { damage: { label: "Dégâts", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire, ou la distance parcourue" } }, personnages: { label: "contre un personnage" }, attaque: { label: "attaque le personnage heurté" } }).optional(),
  }), { op: { label: "opération"  }, metres: { label: "distance (m)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: { bonusOf: 'force-mentale' } }, parDR: { label: "par DR" }, direction: { label: "direction" }, retenuPar: { label: "retenu à la", hint: "Le Test d’un adversaire au contact du décor, opposé à la Force Mentale" }, decor: { label: "décor désigné", texte: { regime: "technique" } }, versTerrain: { label: 'emporté dans ce terrain', hint: 'La distance se compte depuis le bord du terrain' }, renverse: { label: 'renverse qui il heurte', hint: 'De sa Taille ou moins : À Terre, sans Dégâts' }, impact: { label: "impact" } }),
  /** LDB 47 l.338 ; CRB 070 l.467 */
  chain: nommerChamps(z.strictObject({
    op: z.literal('chain'),
    when: z.lazy(() => conditionSurLaVue('Rebond')),
    maxBounces: formuleSansTirageSchema,
    hopM: formuleSansTirageSchema,
    dansLaPortee: z.literal(true).optional(),
    /** LDB 48 l.43 */
    enLigne: z.literal(true).optional(),
    degatsParSaut: z.number().int().optional(),
    ciblesParDR: perSLSchema.optional(),
  }), { op: { label: "opération"  }, when: { label: "rebondit si", hint: "Lue sur la cible qui vient d’être touchée", neuve: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 0 } }, dansLaPortee: { label: "dans la portée du Sort", hint: "La cible du rebond est aussi à la portée initiale du Sort, depuis le lanceur" }, enLigne: { label: "en ligne droite", hint: "La touche suivante est la cible d’après sur la ligne du lanceur à la première, sans minimum de Blessures" }, degatsParSaut: { label: "Dégâts par saut", hint: "Ce que chaque saut ajoute aux Dégâts du précédent" }, ciblesParDR: { label: "rebonds en plus, par DR" }, maxBounces: { label: "rebonds max" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: { bonusOf: 'force-mentale' } }, hopM: { label: "saut (m)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: { bonusOf: 'force-mentale' } } }),
  armourPierce: nommerChamps(z.strictObject({ op: z.literal('armourPierce'), amount: z.number().min(0), bypass: z.union([armourBypassSchema, paNonMetalliquesSchema]).optional(), /** ACE 33 l.89 */ ignoreBE: z.literal(true).optional() }), { op: { label: "opération"  }, amount: { label: "PA retirés", neuve: 1 }, bypass: { label: "armure ignorée" }, ignoreBE: { label: "Bonus d’Endurance ignoré" } }),
  condition: nommerChamps(z.strictObject({
    op: z.literal('condition'),
    id: refDEtatSchema,
    value: formulaSchema.optional(),
    valueParDR: perSLSchema.optional(),
    /** L'État que donne une vapeur magique au regard qui ne la perce pas. MDG 29 l.130 ; DPG 34 l.183 */
    vapeur: z.literal(true).optional(),
    perRound: z.boolean().optional(),
    durationRounds: formulaSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    /** LDB 43 l.70 */
    jusquALAube: z.literal(true).optional(),
    finDeRencontre: z.literal(true).optional(),
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
    onlyIfCondition: refDEtatSchema.optional(),
    unlessCondition: refDEtatSchema.optional(),
    escapeStrength: formuleOuIndice.optional(),
    escapeThreshold: formulaSchema.optional(),
    entangleOnFail: z.boolean().optional(),
    struggleDamage: formulaSchema.optional(),
    difficulty: difficultySchema.optional(),
    argDifficulty: z.boolean().optional(),
    /** La partie de la coque que ces pions touchent. MDG 68 l.24 */
    emplacement: ref('localisationDeCoque').optional(),
    pionDistinct: z.literal(true).optional(),
    /** Rien ne se pose tant que la cible porte un pion de cet État venu de la même source. CRB 071 l.77 */
    uniqueParSource: z.literal(true).optional(),
    deverrouillerSeulement: z.literal(true).optional(),
    lockedUntil: z.lazy(() => conditionSurLaVue('Verrou d’État')).optional(),
    resolveWindow: fenetreDeDeterminationSchema.optional(),
    unlockBy: acteDeDeverrouillageSchema.optional(),
    grapple: z.boolean().optional(),
    carried: z.literal(true).optional(),
    /** CRB 070 l.347 */
    jusquALaFinDuProchainTour: CHAMPS_D_ECHEANCE.jusquALaFinDuProchainTour,
    /** Un État porté par un effet et dont la fin ne laisse pas de suite (`posesDeSortie`). RM 48 l.405 */
    sansSuite: z.literal(true).optional(),
    /** VDM 12 l.219 */
    malgreLImmunite: z.literal(true).optional(),
    /** ADE3 12 l.35 ; Lustria 88 l.17 */
    ...champDuDebutDAventure,
  }).superRefine(refusDeLaPoseDEtat), { op: { label: "opération"  }, ...metaDuDebutDAventure, id: { label: "État" }, emplacement: { label: "partie de la coque" }, value: { label: "pions" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 1 }, valueParDR: { label: "pions par DR" }, vapeur: { label: "par une vapeur magique" }, perRound: { label: "chaque Round" }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationMinutes: { label: 'durée en minutes', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationHours: { label: 'durée en heures', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jusquALAube: { label: 'jusqu’à l’aube' }, finDeRencontre: { label: "jusqu’à la fin de la rencontre" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, onlyIfCondition: { label: "si la cible porte" }, unlessCondition: { label: "sauf si la cible porte" }, escapeStrength: { label: "Force d’évasion" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, escapeThreshold: { label: "DR d’évasion" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, entangleOnFail: { label: "aggravé sur échec" }, struggleDamage: { label: "dégâts de lutte" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, difficulty: { label: "difficulté d’élimination" }, argDifficulty: { label: "difficulté de l’argument" }, pionDistinct: { label: "verrou ou échéance du seul pion posé" }, uniqueParSource: { label: 'un seul à la fois de la même source' }, deverrouillerSeulement: { label: "déverrouiller sans retirer" }, lockedUntil: { label: "verrouillé tant que" }, resolveWindow: { label: "fenêtre de Détermination" }, unlockBy: { label: "retiré seulement par" }, grapple: { label: "Empoignade" }, carried: { label: "porté par l’effet" }, jusquALaFinDuProchainTour: META_D_ECHEANCE.jusquALaFinDuProchainTour, sansSuite: { label: "sa fin ne laisse pas de suite" }, malgreLImmunite: { label: "même qui y est immunisé" } }),
  removeCondition: nommerChamps(z.strictObject({
    op: z.literal('removeCondition'),
    id: refDEtatSchema.optional(),
    value: formulaSchema.optional(),
    valueParDR: perSLSchema.optional(),
    all: z.boolean().optional(),
    /** Chaque pion retiré devient un pion de cet État. RM 48 l.285-287 */
    devient: refDEtatSchema.optional(),
    /** CRB 066 l.183 */
    sauf: refs('etat', { min: 1 }).optional(),
    /** Les seuls pions que ces symptômes ont posés, quel qu'en soit l'État. AU2 24 l.90 */
    desSymptomes: refs('symptome', { min: 1 }).optional(),
    /** Retire aussi les pions sous verrou : l'acte que nomme le verrou est ce Test, ou le verrou cède. CRB 065 l.56 ; LDB 40 l.69 */
    verrouCompris: z.literal(true).optional(),
    /** Rompt la prise qui lie la cible à l'auteur ; l'État part de qui n'a plus d'autre prise. LDB 14 l.159 ; VDM 63 l.93 */
    grapple: z.literal(true).optional(),
    /** LDB 22 l.95 */
    ...champDuDebutDAventure,
  }), { op: { label: "opération"  }, ...metaDuDebutDAventure, id: { label: "État" }, value: { label: "pions" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, valueParDR: { label: "pions par DR" }, all: { label: "tous les pions" }, devient: { label: "devient l’État" }, sauf: { label: 'États épargnés', texte: { regime: 'technique' } }, desSymptomes: { label: 'États de ces symptômes', texte: { regime: 'technique' } }, verrouCompris: { label: "verrou compris" }, grapple: { label: "lâche prise" } }),
  /** Sans `table`, la nature se tire d'abord au tableau de l'espèce de la cible (`tableDeMutationTiree`). LDB 19 l.76-83 ; EDOC 104 l.39.
   *  `parmi` : le joueur choisit parmi celles-ci ; `selonLaPlaie` : la première rangée qui tient à la Blessure critique que la
   *  Régénération va refermer donne la table, `table` sinon ; `tantQuePsych` : elle tombe quand cet état psychologique le quitte. MyEdO/game#5215 ; EDOC 084 l.84 */
  rollMutation: nommerChamps(z.strictObject({ op: z.literal('rollMutation'), parmi: refs('mutation', { min: 1 }).optional(), table: ref('mutationTable').optional(), selonLaPlaie: listeSansCle(z.array(nommerChamps(z.strictObject({ sequelles: refs('trauma', { min: 1 }).optional(), localisations: listeSansCle(z.array(hitLocationSchema).min(1)).optional(), table: ref('mutationTable') }), { sequelles: { label: 'séquelles', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, localisations: { label: 'localisations' }, table: { label: 'table de Corruption', texte: { regime: 'technique' } } })).min(1)).optional(), duration: z.literal('permanent').optional(), tantQuePsych: ref('psychology').optional(), horsCompte: z.literal(true).optional() }).refine((o) => !(o.duration && o.tantQuePsych), { message: "« duration » et « tantQuePsych » s’excluent." }).refine((o) => !o.parmi || Object.keys(o).length === 2, { path: ['parmi'], message: 'la mutation que choisit le joueur ne se tire pas et dure toujours.' }), { parmi: { label: 'au choix du joueur, parmi', hint: 'Permanente ; absent : tirée au sort', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, selonLaPlaie: { label: 'selon la plaie régénérée', hint: 'La première rangée qui y tient donne la table' }, tantQuePsych: { label: 'tant que l’emporte' }, horsCompte: { label: 'hors compte', hint: 'Ses effets jouent, sans être une Mutation pour aucune règle' }, op: { label: "opération"  }, table: { label: "table de Corruption", hint: 'Absente : corps ou esprit, tiré selon l’espèce', texte: { regime: "technique"}, neuve: { id: '' } }, duration: { label: "permanente" } }),
  /** `money` — mouvement de la bourse PERSONNELLE de la cible. La charge porte son NOM (`montant`),
   *  comme toute autre action du vocabulaire (`px.amount`, `givePossession.possession`) : elle n'est jamais
   *  étalée parmi les clés de l'op (garde `src/data/monnaie-forme-unique.test.ts`, sonde A). La seule
   *  dénomination chiffrable est `brass`, l'unité de compte de `engine/money.ts`. `groupe` en fait une op du MONDE
   *  (`estOpDeLaBourseDuGroupe`) : champ réservé, admis par `REGIMES_DU_MONDE`. */
  money: declarerPayload({ op: z.literal('money'), montant: montantSchema, diceParDR: perSLSchema.optional(), groupe: reserve(z.union([z.literal(true), porteeDeCotisationSchema]).optional()), jusquAuTerme: z.literal(true).optional(), ...champDuDebutDAventure }, { op: { label: "opération"  }, montant: { label: "montant", neuve: { brass: 1 } }, diceParDR: { label: 'dés par DR' }, jusquAuTerme: { label: 'reprise au terme de la Durée' }, groupe: { label: "bourse du groupe" }, ...metaDuDebutDAventure }),
  /** `px` — PX crédités aux héros visés, la moitié à leurs Hommes de main (op du monde, `crediterLesPx` du noyau).
   *  CRB 047 l.9 ; LDB 51 l.232-249 ; CRB 076 l.127-138 ; PDT 74 l.5 ; LDB 75 l.11 */
  px: nommerChamps(z.strictObject({ op: z.literal('px'), amount: formulaSchema }), { op: { label: "opération" }, amount: { label: "PX" , texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** CRB 047 l.41 */
  rabaisDIntermede: nommerChamps(z.strictObject({ op: z.literal('rabaisDIntermede') }), { op: { label: "opération" } }),
  /** `encGarde` : l'Encombrement total que le porteur garde quand il abandonne ses objets les plus lourds
   *  (`objetsADelester`, `engine/items/inventaire.ts`) ; `objet`, l'instance désignée, dont une unité part ;
   *  `cibleObjet`, tous les objets détruits d'un coup, hors l'armure portée. `encMax` : le tirage ne
   *  porte que sur les objets de cet Encombrement au plus. `aLaTire` : tiré des poches (`objetsDesPoches`), et reçu par
   *  l'auteur au lieu d'être perdu. TT 11 l.248 ; CRB 047 l.69 ; Lustria 83 l.120 ; VDM 33 l.179 ; SYL 09 l.141 ; VDM 69 l.269 */
  objetPerdu: nommerChamps(z.strictObject({
    op: z.literal('objetPerdu'),
    tirage: enumNomme({ plusPrecieux: 'le plus précieux', moinsPrecieux: 'le moins précieux qu’il ne porte pas', auHasard: 'au hasard', plusLourds: 'les plus lourds', reclames: 'ceux qu’un peuple réclame', auChoix: 'au choix de l’auteur', designe: 'l’objet désigné', vise: 'celui que vise le sort, détruit' }),
    encGarde: z.number().int().min(0).optional(),
    encMax: z.number().int().min(0).optional(),
    /** Le seul objet déjà dans cet état. ISS 10 l.35 */
    enEtat: ref('etatDObjet').optional(),
    peuple: ref('groupe').optional(),
    magiques: z.literal(true).optional(),
    /** Les objets de prix gardés hors du monde, qui doivent lui être rendus. DSLF 018 l.49 */
    gardes: z.literal(true).optional(),
    aLaTire: z.literal(true).optional(),
    objet: z.string().min(1).optional(),
    /** HEPG 45 l.55 */
    valeurMin: z.number().int().min(1).optional(),
    cibleObjet: cibleObjetSchema.optional(),
    /** En métal, il gagne ce Défaut au lieu d'être perdu. DSLF 113 l.23 */
    enMetal: ref('quality').optional(),
  }).refine((o) => (o.tirage === 'moinsPrecieux') === (o.valeurMin !== undefined), { path: ['valeurMin'], message: '`valeurMin` va avec le tirage `moinsPrecieux`, et lui seul.' })
    .refine((o) => !o.aLaTire || (!o.magiques && ['auChoix', 'designe'].includes(o.tirage)), { path: ['aLaTire'], message: '`aLaTire` va avec les tirages `auChoix` et `designe`, sans `magiques`.' })
    .refine((o) => (o.tirage === 'designe') === (o.objet !== undefined), { path: ['objet'], message: '`objet` va avec le tirage `designe`, et lui seul.' })
    .refine((o) => o.cibleObjet === undefined || o.tirage === 'vise', { path: ['cibleObjet'], message: '`cibleObjet` va avec le tirage `vise`, et lui seul.' })
    .refine((o) => o.enEtat === undefined || (o.tirage === 'vise' && !o.cibleObjet), { path: ['enEtat'], message: '`enEtat` va avec le tirage `vise`, sans `cibleObjet`.' })
    .refine((o) => !o.gardes || (o.tirage === 'auHasard' && !o.magiques), { path: ['gardes'], message: '`gardes` va avec le tirage `auHasard`, sans `magiques`.' })
    .refine((o) => !o.magiques || ['plusPrecieux', 'auHasard', 'auChoix'].includes(o.tirage), { path: ['magiques'], message: '`magiques` borne les seuls tirages `plusPrecieux`, `auHasard` et `auChoix`.' })
    .refine((o) => (o.tirage === 'plusLourds') === (o.encGarde !== undefined), { path: ['encGarde'], message: '`encGarde` va avec le tirage `plusLourds`, et lui seul.' })
    .refine((o) => o.encMax === undefined || o.tirage === 'auHasard', { path: ['encMax'], message: '`encMax` va avec le tirage `auHasard`, et lui seul.' })
    .refine((o) => o.enMetal === undefined || (o.tirage === 'auHasard' && !o.magiques && !o.gardes), { path: ['enMetal'], message: '`enMetal` va avec le tirage `auHasard`, sans `magiques` ni `gardes`.' })
    .refine((o) => (o.tirage === 'reclames') === (o.peuple !== undefined), { path: ['peuple'], message: '`peuple` va avec le tirage `reclames`, et lui seul.' }),
  { op: { label: "opération" }, tirage: { label: "objet perdu" }, encGarde: { label: "Encombrement gardé" }, encMax: { label: "Encombrement maximal de l’objet" }, enMetal: { label: "Défaut gagné s’il est en métal", hint: "Il n’est alors pas perdu", texte: { regime: "technique" } }, enEtat: { label: "s’il est déjà" }, peuple: { label: "peuple qui réclame" }, magiques: { label: 'parmi ses objets magiques' }, gardes: { label: 'parmi ses objets gardés hors du monde' }, valeurMin: { label: 'valeur minimale (sous de cuivre)' }, aLaTire: { label: 'volé dans ses poches', hint: 'Ni en main ni revêtu, sa bourse comprise ; l’auteur le reçoit' }, objet: { label: 'instance désignée', texte: { regime: 'technique' } }, cibleObjet: { label: 'tous ceux que ce filtre retient', hint: 'Vide : l’objet que vise le Sort ; l’armure portée est épargnée' } }),
  /** `poserDesQualites` — les Qualités posées sur l'objet en jeu (`OpsCtx.objet`), l'argument de la seule Qualité posé
   *  (`arg`) ou TIRÉ (`cible`, une pose par tirage, comme `grantTrait.cible`) ; ou, sous `auChoix`, celle de cette polarité
   *  que le porteur choisit parmi celles d'un ouvrage d'Artisanat (`qualitesDArtisanat`) qu'il n'a pas, ou la part d'une
   *  malédiction qui va à l'objet (`partsAuChoix`) ; `retire` passe avant la pose. `enMunitions` : sur
   *  `nombre` munitions neuves de la première sorte qui charge cet objet, s'il en est une.
   *  ADE II 21 l.109, l.113, l.118-133, l.150-181, l.248 ; VDM 12 l.52, l.334-346 */
  poserDesQualites: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('poserDesQualites'),
    qualities: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
    target: tirageDeCibleSchema.optional(),
    auChoix: z.union([variante('Un Atout ou un Défaut d’ouvrage', polariteSchema), variante('Une part d’une malédiction', partDeMaledictionSchema)]).optional(),
    /** VDM 12 l.334-346 */
    remove: nommerChamps(z.strictObject({ malediction: z.literal(true).optional(), qualities: refs('quality', { min: 1 }).optional() }), { malediction: { label: 'tout Bienfait et tout Méfait' }, qualities: { label: 'Qualités retirées', texte: { regime: 'technique' } } }).optional(),
    /** DPG 33 l.49 */
    defaut: z.literal('latent').optional(),
    jours: formulaSchema.optional(),
    enMunitions: nommerChamps(z.strictObject({ count: formulaSchema, objets: refs('trapping', { min: 1 }) }), { count: { label: "nombre", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, objets: { label: "munitions", texte: { regime: "technique" } } }).optional(),
  })
    .refine((o) => (o.remove && o.auChoix === undefined) || (o.qualities === undefined) !== (o.auChoix === undefined), { message: 'poserDesQualites : exactement l’une de `qualites` ou `auChoix`, ou un retrait.' }), (lire) => {
    const { specAuCatalogue } = lire.specialisations('quality');
    const cat = lire.catalogueLu('quality', 'obsessions.json', 'tables.json');
    return ({ qualities: qualites, target: cible }, ctx) => {
      if (!cible) return;
      const [q, ...autres] = qualites ?? [];
      if (!q || autres.length || q.arg !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['target'], message: 'La Cible tirée est l’argument d’une seule Qualité, posée sans argument.' });
        return;
      }
      const refuse = groupeTirableRefuse(cible.table.id, q.id, specAuCatalogue, cat());
      if (refuse) ctx.addIssue({ code: 'custom', path: ['target'], message: `Qualité « ${q.id} » : la table de Cibles « ${cible.table.id} » tire un Groupe absent de sa source d’arguments (« ${refuse} »…).` });
    };
  }), { op: { label: "opération" }, qualities: { label: "Qualités posées", neuve: [{ id: '' }] }, target: { label: "Cible tirée" }, auChoix: { label: "Qualité au choix" }, remove: { label: "Qualités retirées d’abord", hint: "Celles posées ensuite le sont si elles vont à l’objet" }, defaut: { label: "défaut de la rune posée" }, enMunitions: { label: "en munitions" }, jours: { label: "durée en jours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `revelerLeDefaut` — l'issue du défaut caché de la rune (`OpsCtx.source`) qu'a l'objet en jeu (`OpsCtx.objet`). DPG 33 l.51-60 */
  revelerLeDefaut: nommerChamps(z.strictObject({ op: z.literal('revelerLeDefaut'), issue: issueDeDefautSchema }), { op: { label: "opération" }, issue: { label: "issue du défaut", neuve: 'dissipee' } }),
  /** `taillerLObjet` — la Taille pour laquelle est fait l'objet en jeu (`OpsCtx.objet`), ou chaque armure du porteur qui
   *  n'est pas à la sienne (`armures`). ADE II 21 l.304, l.320-335 */
  taillerLObjet: nommerChamps(z.strictObject({ op: z.literal('taillerLObjet'), pour: sizeCategorySchema.optional(), armures: z.literal(true).optional(), remove: refs('quality', { min: 1 }).optional() }), {
    op: { label: "opération" }, pour: { label: "Taille", hint: "Absente : celle du porteur", neuve: 'moyenne' }, armures: { label: "ses armures", hint: "Chaque armure du porteur qui n’est pas à sa Taille, au lieu de l’objet en jeu" }, remove: { label: "Qualités retirées", texte: { regime: "technique" } },
  }),
  /** `confisquer` — la bourse de la cible et son objet le plus précieux, ou tout ce qu'elle possède (`tout`) ;
   *  `magiquesParPenitence` : ses objets magiques sont retenus (`ActiveEffect.objetsRetenus`), un rendu par Pénitence achevée ;
   *  `enDepot` : tout est retenu sous l'effet durable `affaires-saisies`, rendu quand il se lève.
   *  DSLF 085 l.9 ; DSLF 090 l.33 ; LDB 40 l.78 */
  confisquer: nommerChamps(z.strictObject({ op: z.literal('confisquer'), tout: z.literal(true).optional(), magiquesParPenitence: z.literal(true).optional(), enDepot: z.literal(true).optional() })
    .refine((o) => !(o.magiquesParPenitence || o.enDepot) || !!o.tout, { path: ['tout'], message: '`magiquesParPenitence` et `enDepot` rendent ce que `tout` a pris.' })
    .refine((o) => !o.magiquesParPenitence || !o.enDepot, { path: ['enDepot'], message: 'Des biens reviennent par Pénitence ou d’un dépôt, pas des deux.' }),
  { op: { label: "opération" }, tout: { label: "tous ses biens" }, magiquesParPenitence: { label: "un objet magique rendu par Pénitence" }, enDepot: { label: "gardés, à rendre", hint: "Lever l’effet « Affaires saisies » les rend" } }),
  /** `ecouler` — l'objet `objet` de la cible (`ItemInstance.uid`, écrit par `flowDeLActivite`), sinon celui qu'elle choisit (`OpAChoix`), part contre
   *  `pct` pour cent de sa valeur (`valeurDeLObjet`). `unSeulAchat` : d'une pile, un seul de ses achats. `clientele` : des seuls objets qui ont la leur,
   *  là où le lieu compte au moins cette Taille, à la Difficulté qu'elle dit. DSLF 040 l.11 ; VDM 21 l.60-84 ; CRB 047 l.29 */
  ecouler: declarerPayload({ op: z.literal('ecouler'), pct: formulaSchema, clientele: settlementSchema.optional(), unSeulAchat: z.literal(true).optional(), objet: reserve(z.string().optional()) }, { op: { label: "opération" }, unSeulAchat: { label: "un seul achat d’une pile" }, clientele: { label: "à sa clientèle", hint: "Dès cette Taille du lieu" }, pct: { label: "part de la valeur (%)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 50 }, objet: { label: "objet", texte: { regime: "technique" } } }),

  /** `identiteDEmprunt` — le Statut `statut` de l'identité que choisit la composition de l'Activité, qui l'écrit avec la
   *  région où elle s'établit (`flowDeLActivite`) : le porteur peut le compter aux Tests sociaux (`identitesDEmprunt`,
   *  `engine/social.ts`). DSLF 040 l.29 ; LDB 10 l.566-568 */
  identiteDEmprunt: declarerPayload({ op: z.literal('identiteDEmprunt'), statut: reserve(statutSchema.optional()), region: reserve(idDeRegionSchema.optional()), pourLaProchaineAventure: champsDuModExecute.pourLaProchaineAventure }, { op: { label: "opération" }, statut: { label: "Statut de l’identité" }, region: { label: "région", texte: { regime: "technique" } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure', neuve: 'pendant' } }),
  /** Ops du MONDE de la JUSTICE (famille `justice`), jouées sur chaque héros visé
   *  (`noyau/justiceFlow.ts`). `delit` — il répond d'un délit de cette gravité (`Combatant.casier`), le pire gardé ;
   *  `flagrant`, commis au grand jour ; `contrebande`, de contrebande (`avecLeDelit`). DSLF 084 l.37-41 ; DSLF 090 ; MyEdO/game#7473 */
  delit: nommerChamps(z.strictObject({ op: z.literal('delit'), gravite: graviteSchema.optional(), flagrant: z.literal(true).optional(), contrebande: z.literal(true).optional() }), { op: { label: "opération" }, gravite: { label: "gravité", neuve: 'mineur' }, flagrant: { label: "au grand jour" }, contrebande: { label: "de contrebande" } }),
  /** `delitSolde` — il ne répond plus de son délit, à l'`issue` dite : `coupable`, compté à ses condamnations ;
   *  `acquitte`, nul lieu ne le tient plus hors la loi ; `meconnu`, il en répond sans avoir été reconnu. DSLF 022 l.48 ; DSLF 085 l.11 ; DSLF 088 l.19 ; DSLF 097 l.9 */
  delitSolde: nommerChamps(z.strictObject({ op: z.literal('delitSolde'), issue: issueDuDelitSchema }), { op: { label: "opération" }, issue: { label: "issue", neuve: 'acquitte' } }),
  /** `horsLaLoi` — déclaré hors-la-loi au lieu où il se trouve. DSLF 090 l.27 ; DSLF 095 l.17 ; DSLF 097 l.17 */
  horsLaLoi: nommerChamps(z.strictObject({ op: z.literal('horsLaLoi') }), { op: { label: "opération" } }),
  /** `liberer` — sorti de sa geôle, rendu à sa compagnie ; `auTerme`, si sa détention est échue, et sauf une autre à purger. DSLF 095 l.15 */
  liberer: nommerChamps(z.strictObject({ op: z.literal('liberer'), auTerme: z.literal(true).optional() }), { op: { label: "opération" }, auTerme: { label: "si sa détention est échue" } }),
  /** `mandat` — recherché contre une prime : `vivant`, et `mort` s'il peut être rendu mort, à toucher au lieu du tableau
   *  d'annonces le plus proche par les routes, pour le délit dont il répond ; `poseur`, la faction qui paie, sans délit ; `placarde`, un avis affiché à
   *  tous ; sans tableau joignable, ou sans délit ni poseur, rien. DSLF 102 l.9, l.21-25 ; DSLF 104 l.67-90 ; MyEdO/game#7467 */
  mandat: nommerChamps(z.strictObject({ op: z.literal('mandat'), vivant: montantSansTirageSchema, mort: montantSansTirageSchema.optional(), poseur: ref('faction').optional(), placarde: z.literal(true).optional() }), { op: { label: "opération" }, vivant: { label: "prime, vivant", neuve: { brass: 240 } }, mort: { label: "prime, mort", hint: 'Absente : dû vivant' }, poseur: { label: "poseur", hint: 'Absent : le tribunal' }, placarde: { label: "placardé", hint: 'Avis affiché à tous, que la guilde de la ville réserve aux siens ; absent, un mandat remis au chasseur' } }),
  /** `pister` — sa compagnie avance d'un pas la chasse qu'elle joue ce tour contre un recherché caché (`Compagnie.cachee`) :
   *  elle apprend sa cachette, puis l'en débusque (`noyau/chasse.ts`). DSLF 104 l.7-13 ; MyEdO/game#7467 */
  pister: nommerChamps(z.strictObject({ op: z.literal('pister') }), { op: { label: "opération" } }),
  /** `alliePerdu` — op du MONDE : un allié du héros visé (`alliesDuHeros`, `noyau/compagnies.ts`) quitte la partie avec sa bourse
   *  et ses biens ; de plusieurs, le joueur désigne lequel. Lustria 83 l.116 ; MyEdO/game#7441 */
  alliePerdu: nommerChamps(z.strictObject({ op: z.literal('alliePerdu') }), { op: { label: "opération" } }),
  /** `leverDesCompagnies` — op du MONDE : `count` compagnies de la faction `faction`, plus son échelle `countParDR`, levées au
   *  réglage du tour de campagne (`ReglageDuTour.levees`), sous leur plafond ; cachées, à l'entour du lieu du héros visé.
   *  Rien sans levée de cette faction. DSLF 104 l.69 ; MyEdO/game#7467 */
  leverDesCompagnies: nommerChamps(z.strictObject({ op: z.literal('leverDesCompagnies'), faction: ref('faction'), count: z.number().int().min(1), countParDR: perSLSchema.optional() }), { op: { label: "opération" }, faction: { label: "faction" }, count: { label: "nombre" }, countParDR: { label: "nombre par DR" } }),
  /** `jaugeDeCampagne` — op du MONDE : la jauge de porteur `campagne` que tient la compagnie du porteur du Flow
   *  (`noyau/jaugesDeCampagne.ts`) varie de `delta`, atteint `score`, ou compte son `facteur`. EER 007 l.226-240 ; MyEdO/game#7486 */
  jaugeDeCampagne: nommerChamps(z.strictObject({ op: z.literal('jaugeDeCampagne'), jauge: ref('jauge', undefined, 'campagne'), delta: formuleNommee.optional(), score: z.number().int().optional(), facteur: facteurDeLaJaugeSchema.optional() })
    .refine((o) => [o.delta, o.score, o.facteur].filter((x) => x !== undefined).length === 1, { message: 'jaugeDeCampagne : « delta », « score » ou « facteur », exactement un des trois.' })
    .check(controleDuFacteurDeJauge), { op: { label: "opération" }, jauge: { label: "jauge" }, delta: { label: "variation" }, score: { label: "score atteint" }, facteur: { label: "facteur", texte: { regime: "technique" } } }),
  /** Ops du MONDE des CONTACTS (famille `contacts`), jouées sur chaque héros visé
   *  (`noyau/contacts.ts`). `etablirUnContact` — il établit un Contact de chaque sorte de `sortes` là où il se trouve, ses
   *  qualités tirées, ou resserre d'un cran la relation de celui qu'il y a ; la composition d'une Activité n'en garde
   *  qu'une (`flowDeLActivite`). DSLF 050 l.5-11 ; DSLF 052 l.7-9 */
  etablirUnContact: nommerChamps(z.strictObject({ op: z.literal('etablirUnContact'), sortes: refs('contact', { min: 1 }) }), { op: { label: "opération" }, sortes: { label: "sortes", texte: { regime: "technique" } } }),
  /** Ops du MONDE des AMBITIONS (famille `ambitions`), jouées sur chaque héros visé
   *  (`noyau/effets/`). `accorderUneAmbition` — le porteur que font les sortes `sortes` du héros reçoit une place
   *  de plus, à remplir au carnet d'une Ambition de l'une d'elles (`Jeu.placesDAmbition`). LSS 41 l.73 ; LSS 42 l.118 */
  accorderUneAmbition: nommerChamps(z.strictObject({ op: z.literal('accorderUneAmbition'), sortes: refs('sorteDAmbition', { min: 1 }) }), { op: { label: "opération" }, sortes: { label: "sortes d’Ambition", texte: { regime: "technique" } } }),
  /** `accomplirUneAmbition` — la plus ancienne Ambition en cours du héros parmi les sortes `sortes` s'accomplit, sans que ses
   *  étapes soient vraies ; `partout`, chez chacun de ceux qui la portent. LSS 41 l.105, l.133 */
  accomplirUneAmbition: nommerChamps(z.strictObject({ op: z.literal('accomplirUneAmbition'), sortes: refs('sorteDAmbition', { min: 1 }), partout: z.literal(true).optional() }), { op: { label: "opération" }, sortes: { label: "sortes d’Ambition", texte: { regime: "technique" } }, partout: { label: "chez tous ceux qui la portent" } }),
  /** `contactEvolue` — le Contact dont l'évolution se joue (`InterludeState.contactEnJeu`), ou, à `auHasard`, l'un des
   *  siens tiré : son `service` et sa `relation` décalés de tant de crans, son `absence` en jours, son `depart`.
   *  DSLF 053 l.11-29 ; LDB 22 l.20, l.79 */
  contactEvolue: nommerChamps(z.strictObject({
    op: z.literal('contactEvolue'), auHasard: z.literal(true).optional(), service: cransDeQualite.optional(), relation: cransDeQualite.optional(), absence: formulaSchema.optional(), depart: departDuContactSchema.optional(),
  }).refine((o) => o.service !== undefined || o.relation !== undefined || o.absence !== undefined || o.depart !== undefined, { message: 'contactEvolue : nommez ce qui change.' }), {
    op: { label: "opération" }, auHasard: { label: "l’un de ses Contacts, au hasard" }, service: { label: "crans de service" }, relation: { label: "crans de relation", neuve: 1 },
    absence: { label: "jours d’absence", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, depart: { label: "départ" },
  }),
  /** `rumeur` — op du MONDE : le héros visé rapporte une rumeur à sa compagnie (`entendreUneRumeur`, `noyau/rumeursFlow.ts`).
   *  EDOC 054 l.14 ; EDOC 055 l.15 */
  rumeur: nommerChamps(z.strictObject({ op: z.literal('rumeur') }), { op: { label: "opération" } }),
  /** `rangeeDeTable` — op du MONDE : la rangée que lit la valeur `value` dans la table `table`, sans dé, jouée pour chaque
   *  héros visé, ou, d'une table de rencontre, une fois sous le premier pour sa compagnie (`jouerLaRangee`). */
  rangeeDeTable: nommerChamps(z.strictObject({ op: z.literal('rangeeDeTable'), table: ref('table', undefined, HORS_DU_VOYAGE), value: z.number().int().min(1) }), { op: { label: "opération" }, table: { label: "table", texte: { regime: "technique" } }, value: { label: "valeur lue" } }),
  /** `payerEnObjets` — paiement en objets du groupe, tout ou rien : `count` unités du trapping `objet` prises dans les
   *  inventaires des héros (`payerEnObjets`, `noyau/bourseFlow.ts`). */
  payerEnObjets: nommerChamps(z.strictObject({ op: z.literal('payerEnObjets'), objet: objetDonneSchema, count: z.number().int().min(1), portee: porteeDeCotisationSchema.optional() }), { op: { label: "opération"  }, objet: { label: "objet" }, count: { label: "nombre" }, ...metaDeLaCotisation }),
  /** `apporterDuFret` — `enc` points d'Encombrement de la marchandise `cargo` apportés au fret du lieu `lieu` ; absent, celui où se tient la compagnie du porteur
   *  (`EtatDeJeu.fretDesLieux`, `noyau/etatsDesLieux.ts`) ; refusée sans position. Lustria 86 l.40 ; Lustria 88 l.15-19 */
  apporterDuFret: nommerChamps(z.strictObject({ op: z.literal('apporterDuFret'), cargo: ref('cargo'), enc: formuleSansTirageSchema, lieu: ref(LIEUX_DU_PROJET).optional() }), { op: { label: "opération" }, cargo: { label: "marchandise" }, enc: { label: "Encombrement", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, lieu: { label: "lieu", texte: { regime: "technique" } } }),
  /** `changerUnHabitant` — ce que la partie change, à sa minute, à l'habitant `habitant` d'une ville, par son id, au lieu `lieu` ; absent, celui où se tient la compagnie
   *  du porteur (`EtatDesPostes.habitants`, `noyau/habitantsDeVille.ts`) ; refusée sans position ; sans effet sur un mort. `poste` : le poste en armes du lieu dont il était ; l'effectif y perd un homme, mort, à remplacer. MyEdO/game#8169 */
  changerUnHabitant: nommerChamps(z.strictObject({ op: z.literal('changerUnHabitant'), lieu: ref(LIEUX_DU_PROJET).optional(), habitant: z.string().min(1), poste: posteDuLieuSchema.optional(), ...champsDuChangement })
    .refine((o) => o.fin !== undefined || o.ouvrage !== undefined || o.logis !== undefined, { message: 'changerUnHabitant : nommez ce qui change.' })
    .refine((o) => o.poste === undefined || o.fin !== undefined, { path: ['poste'], message: 'changerUnHabitant : un poste ne perd que celui qui n’est plus de la ville.' }), {
    op: { label: "opération" }, lieu: { label: "lieu", texte: { regime: "technique" } }, habitant: { label: "habitant", texte: { regime: "technique" } }, poste: { label: "poste en armes qu’il quitte", hint: "Son effectif y perd un homme" }, ...META_DU_CHANGEMENT,
  }),
  /** `echangerDuRavitaillement` — `n` (signé, non nul : un import, une vente) ajouté à l'échange de ravitaillement du lieu
   *  où se tient la compagnie du porteur (`EtatDeJeu.ravitaillementEchange`, `noyau/etatsDesLieux.ts`) ; refusée sans position.
   *  Lustria 86 l.37, l.40 */
  echangerDuRavitaillement: nommerChamps(z.strictObject({ op: z.literal('echangerDuRavitaillement'), n: z.number().int().refine((n) => n !== 0, 'un échange de ravitaillement nul ne change rien') }), { op: { label: "opération" }, n: { label: "fermes (signé)", neuve: 1 } }),
  /** Ops du MONDE des LIEUX (famille `lieux`), jouées au lieu où se tient la compagnie du porteur ; refusées sans
   *  position. `detruireDesStructures` — `n` établissements bâtis des `sortes` détruits, choisis par la règle
   *  `choix-des-destructions` ; une sorte qui se détruit à la place (`detruiteALaPlace`) s'y substitue au choix du joueur,
   *  une par structure, toutes d'une seule (`unique`) ou jamais (`aucune`) (`noyau/developpement.ts`). Lustria 86 l.48 ;
   *  Lustria 87 l.11, l.15-47 */
  detruireDesStructures: nommerChamps(z.strictObject({
    op: z.literal('detruireDesStructures'), n: z.number().int().min(1), sortes: refs('serviceDeLieu', { min: 1 }),
    substitution: enumNomme({ unique: 'Une seule à la place de toutes', aucune: 'Aucune à la place' }).optional(),
  }), { op: { label: "opération" }, n: { label: "structures" }, sortes: { label: "sortes", texte: { regime: "technique" } }, substitution: { label: "substitution" } }),
  /** `ravitaillementEnPlus` — le premier établissement bâti des `sortes` au lieu de la compagnie du porteur, dans l'ordre de bâtisse, dont
   *  le niveau apporte du ravitaillement et qui n'en apporte pas déjà en plus, en apporte 1 en plus
   *  (`PlaceService.ravitaillementEnPlus`) ; sans tel établissement, rien. Lustria 87 l.127 */
  ravitaillementEnPlus: nommerChamps(z.strictObject({ op: z.literal('ravitaillementEnPlus'), sortes: refs('serviceDeLieu', { min: 1 }) }), { op: { label: "opération" }, sortes: { label: "sortes", texte: { regime: "technique" } } }),
  /** `sinistreDesCoques` — chaque coque à quai au lieu de la compagnie du porteur (le navire de campagne en escale, les navires possédés au
   *  lieu) est détruite sur un d100 ≤ `chance`. Lustria 87 l.35 */
  sinistreDesCoques: nommerChamps(z.strictObject({ op: z.literal('sinistreDesCoques'), chance: z.number().int().min(1).max(100) }), { op: { label: "opération" }, chance: { label: "chance (%)", neuve: 50 } }),
  /** `peserSurLeLieu` — l'état `etatDuLieu` posé au lieu de la compagnie du porteur : la ruine, qui tombe à l'ouverture de la période suivante
   *  (`EtatDeJeu.ruinesAnnoncees`), le blocus de son port (`EtatDeJeu.blocus`), son Guet renforcé (`EtatDeJeu.guetRenforce`).
   *  Lustria 87 l.15, l.75 ; DSLF 084 l.18 */
  peserSurLeLieu: nommerChamps(z.strictObject({ op: z.literal('peserSurLeLieu'), etatDuLieu: enumNomme({ ruinesAnnoncees: 'Ruine annoncée', blocus: 'Port bloqué', guetRenforce: 'Guet renforcé' }) }), { op: { label: "opération" }, etatDuLieu: { label: "état" } }),
  /** `lotsIllicites` — op du MONDE : les lots illicites du groupe (`statuerSurLesLotsIllicites`, `noyau/carriers.ts`), saisis ou
   *  pourvus de papiers pour leur nature. Salzenmund 69 l.46 */
  lotsIllicites: nommerChamps(z.strictObject({ op: z.literal('lotsIllicites'), devenir: enumNomme({ saisis: 'Saisis', enRegle: 'Mis en règle' }) }), { op: { label: "opération" }, devenir: { label: "sort" } }),
  /** `jungleQuiAvance` — les Déforestations dues au lieu de la compagnie du porteur avant toute Construction (`EtatDeJeu.jungle`) portées à
   *  `deforestations`. Lustria 87 l.91 */
  jungleQuiAvance: nommerChamps(z.strictObject({ op: z.literal('jungleQuiAvance'), deforestations: z.number().int().min(1) }), { op: { label: "opération" }, deforestations: { label: "Déforestations dues" } }),
  /** `defricher` — une Déforestation due de moins au lieu de la compagnie du porteur (`EtatDeJeu.jungle`). Lustria 87 l.91 */
  defricher: nommerChamps(z.strictObject({ op: z.literal('defricher') }), { op: { label: "opération" } }),
  /** `tirageCommun` — op du MONDE : une rangée de la table `table` tirée UNE fois (dé à la porte), ses ops jouées sur
   *  chaque porteur du groupe, cible `porteurs`, ou jouée pour le seul héros que nomme `cible` (`noyau/opsDuMonde.ts`) ;
   *  sans `table`, la table des Événements de ce héros (`tableDuHeros`) ; `chance` : le tirage n'a lieu qu'à `chance` % ou
   *  moins. Lustria 87 l.51 ; ADE3 18 l.31 ; DSLF 060 l.27 ; PDTC 63 l.51 ; LRC 093 l.55 */
  tirageCommun: nommerChamps(z.strictObject({ op: z.literal('tirageCommun'), chance: z.number().int().min(1).max(99).optional(), table: ref('table', undefined, 'tiree').optional(), target: enumNomme({ heros: 'le héros visé', autreHeros: 'un autre héros, tiré au dé' }).optional(), mod: z.number().int().optional(), drAjoute: enumNomme({ negatif: 'l’ampleur d’un DR négatif' }).optional() }).refine((o) => o.table || o.target, { path: ['table'], message: 'tirageCommun : sans `table`, `cible` nomme le héros dont la table des Événements se tire.' }), { op: { label: "opération" }, chance: { label: "chance (%)", hint: "Absente : à coup sûr" }, table: { label: "table", hint: "Absente : la table des Événements du héros visé", texte: { regime: "technique" } }, target: { label: "cible" }, mod: { label: "modificateur du dé" }, drAjoute: { label: "DR ajouté au dé" } }),
  /** Ops du MONDE de la tenue (famille `tenue`) : jouées sur la carte et les attitudes de l'état
   *  (`noyau/tenueFlow.ts`). MSRC 40 l.178 ; #5473 */
  changerDeTenant: nommerChamps(z.strictObject({ op: z.literal('changerDeTenant'), lieu: refDeLieuSchema, sorte: ref('serviceDeLieu').optional(), tenant: tenantDesigneSchema.nullable() }).refine((o) => !(o.sorte && o.lieu.etablissement), { path: ['sorte'], message: 'changerDeTenant : l’établissement se désigne par lui-même ou par sa sorte, l’un ou l’autre.' }), { op: { label: "opération" }, lieu: { label: "lieu" }, sorte: { label: "ses établissements bâtis de cette sorte", hint: "Absente : le lieu, ou l’établissement désigné" }, tenant: { label: "tenant" } }),
  presenceDeFaction: nommerChamps(z.strictObject({ op: z.literal('presenceDeFaction'), lieu: refDeLieuSchema, faction: ref('faction'), presente: z.boolean() }), { op: { label: "opération" }, lieu: { label: "lieu" }, faction: { label: "faction" }, presente: { label: "présente" } }),
  /** `count` hommes du profil `profil` rejoignent le poste `poste` du lieu `lieu` (`MapPlace.effectif`), ou l'équipe que ce poste met au travail `travail`. MyEdO/game#7672 */
  peuplerLeLieu: nommerChamps(z.strictObject({ op: z.literal('peuplerLeLieu'), lieu: ref(LIEUX_DU_PROJET), poste: posteDuLieuSchema, profil: ref('creature'), count: nombreDHommesSchema, travail: ref('travail').optional() }), { op: { label: "opération" }, lieu: { label: "lieu" }, poste: { label: "poste" }, profil: { label: "profil" }, count: { label: "nombre" }, travail: { label: "au travail" } }),
  poserAttitude: nommerChamps(z.strictObject({ op: z.literal('poserAttitude'), faction: ref('faction'), relation: relationSchema }), { op: { label: "opération" }, faction: { label: "faction" }, relation: { label: "relation" } }),
  /** La faction de la compagnie `compagnie` (absente : la compagnie du groupe) ; `null` : elle quitte la sienne. #5474 ;
   *  #5753 */
  changerDeFaction: nommerChamps(z.strictObject({ op: z.literal('changerDeFaction'), compagnie: compagnieDeLaPartieSchema.optional(), faction: ref('faction').nullable() }), { op: { label: "opération" }, compagnie: { label: "compagnie" }, faction: { label: "faction" } }),
  /** Op du MONDE du déplacement (`estOpDeDeplacement`, `engine/famillesDOps.ts`) : la position de la compagnie `compagnie`
   *  (absente : la compagnie du groupe), `null` hors des lieux (`noyau/lieuFlow.ts`). #5474 ; #5753 */
  deplacerCompagnie: nommerChamps(z.strictObject({ op: z.literal('deplacerCompagnie'), compagnie: compagnieDeLaPartieSchema.optional(), vers: z.union([refDeLieuSchema, nommerNoeud(z.literal(ARG_TEMPLATE), { label: 'le lieu choisi au lancer' })]).nullable() }), { op: { label: "opération" }, compagnie: { label: "compagnie" }, vers: { label: "vers" } }),
  // Ops d'INTERMÈDE (famille `intermede`) : jouées sur l'état de l'intermède en cours
  // (`noyau/opsDuMonde.ts`), pour le héros visé ou, à `groupe`, pour tous les participants. LDB 22
  /** `prixDesMateriauxPct` : le prix des matériaux de l'Artisanat et des réparations. CRB 046 l.57, l.85, l.89 ;
   *  LDB 22 l.56, l.64 ; LSS 41 l.101 */
  modificateurDuMarche: nommerChamps(z.strictObject({
    op: z.literal('modificateurDuMarche'),
    prixDesAlimentsPct: z.number().int().positive().optional(),
    prixDesMateriauxPct: z.number().int().min(-100).refine((n) => n !== 0, 'une variation nulle ne change rien').optional(),
    disponibiliteNonExotique: z.literal(true).optional(),
    aLaRegionDuTirage: z.literal(true).optional(),
  }).refine((o) => o.prixDesAlimentsPct !== undefined || o.prixDesMateriauxPct !== undefined || o.disponibiliteNonExotique, {
    message: 'modificateurDuMarche : nommer les prix des aliments ou des matériaux, ou la Disponibilité.',
  }), { op: { label: 'opération' }, prixDesAlimentsPct: { label: 'hausse du prix des aliments (%)' }, prixDesMateriauxPct: { label: 'variation du prix des matériaux (%)' }, disponibiliteNonExotique: { label: 'améliorer la Disponibilité non exotique d’un cran', neuve: true }, aLaRegionDuTirage: { label: 'dans la région de l’événement' } }),
  perteDeBourse: nommerChamps(z.strictObject({ op: z.literal('perteDeBourse'), pct: z.number().int().min(1).max(100), groupe: z.literal(true).optional() }), { op: { label: "opération" }, pct: { label: "part de la bourse perdue (%)" }, groupe: { label: "tout le groupe" } }),
  /** `skills` : les seuls héros dont une Compétence de gain en est. LSS 41 l.97 */
  revenusDIntermede: nommerChamps(z.strictObject({ op: z.literal('revenusDIntermede'), pct: z.number().int().optional(), standing: z.number().int().optional(), meilleurDeDeux: z.literal(true).optional(), activitesComptees: refs('activity', { min: 1 }).optional(), classes: refs('classe', { min: 1 }).optional(), carrieres: refs('career', { min: 1 }).optional(), skills: refs('skill', { min: 1 }).optional(), groupe: z.literal(true).optional(), fois: z.number().int().min(1).optional(), fausseMonnaie: z.literal(true).optional(), ...champsDeLaPorteeDeLEntreprise })
    .refine((v) => !v.fois || (v.investisseurs && !v.pourLaProchaineAventure), { path: ['fois'], message: '`fois` compte les Revenus de tous les investisseurs (`investisseurs`), sans autre échéance.' })
    .refine((v) => v.pct !== undefined || v.standing !== undefined || v.meilleurDeDeux || v.activitesComptees !== undefined, { message: 'revenusDIntermede VIDE : nommer « pct » (variation du gain), « standing » (Standing compté au gain), « meilleurDeDeux » (deux tirages, le plus haut) ou « activitesComptees » (Activités que les Revenus valent aussi).' })
    .superRefine(porteeDeLEntrepriseJugee), { op: { label: "opération" }, pct: { label: "variation des Revenus (%)", neuve: -10 }, standing: { label: "Standing ajouté au calcul du gain" }, meilleurDeDeux: { label: "deux tirages, le plus haut gardé" }, activitesComptees: { label: "Activités que les Revenus valent aussi", texte: { regime: "technique" } }, classes: { label: "Classes visées", texte: { regime: "technique" } }, carrieres: { label: "Carrières visées", texte: { regime: "technique" } }, skills: { label: "Compétences de gain visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, fois: { label: "les prochains Revenus, au nombre de" }, fausseMonnaie: { label: "due à la fausse monnaie" }, ...metaDeLaPorteeDeLEntreprise }),
  /** `uneFois` : les Revenus par une Source de l'Entreprise refusés après le premier pris cet interlude
   *  (`refusDeRevenus`) ; `horsCarrieres` et `horsActivites`, les carrières et les Activités à Revenus laissées libres ;
   *  `auLieu` : tenu par le héros dans la ville où il se tient, au-delà de l'intermède, jusqu'à ses Revenus dans une autre
   *  (`Combatant.revenusInterditsAux`).
   *  ADE3 12 l.39 ; LSS 41 l.9, l.33 ; Salzenmund 71 l.96 */
  revenusInterdits: nommerChamps(z.strictObject({ op: z.literal('revenusInterdits'), classes: refs('classe', { min: 1 }).optional(), horsCarrieres: refs('career', { min: 1 }).optional(), horsActivites: refs('activity', { min: 1 }).optional(), groupe: z.literal(true).optional(), once: z.literal(true).optional(), auLieu: z.literal(true).optional(), ...champsDeLaPorteeDeLEntreprise })
    .refine((v) => !v.once || v.parLEntreprise, { path: ['once'], message: '`uneFois` exige `parLEntreprise`.' })
    .refine((v) => !v.auLieu || !(v.classes || v.horsCarrieres || v.horsActivites || v.groupe || v.parLEntreprise), { path: ['auLieu'], message: '`auLieu` vise le héros seul : ni `classes`, ni `horsCarrieres`, ni `horsActivites`, ni `groupe`, ni `parLEntreprise`.' })
    .superRefine(porteeDeLEntrepriseJugee), { op: { label: "opération" }, classes: { label: "Classes visées", texte: { regime: "technique" } }, horsCarrieres: { label: "Carrières épargnées", texte: { regime: "technique" } }, horsActivites: { label: "Activités épargnées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, once: { label: "après un premier pris" }, auLieu: { label: "dans la ville où il se tient" }, ...metaDeLaPorteeDeLEntreprise }),
  /** Les Revenus que le héros visé doit prendre pendant la période, s'il le peut, par une Source de son Entreprise à
   *  `parLEntreprise` ; à `toutes`, chacune des Activités qui lui restent (`obligationDeRevenus`). ADE3 09 l.31, l.55 ;
   *  ADE3 11 l.29 ; LSS 41 l.9 */
  revenusObliges: nommerChamps(z.strictObject({ op: z.literal('revenusObliges'), classes: refs('classe', { min: 1 }).optional(), groupe: z.literal(true).optional(), parLEntreprise: z.literal(true).optional(), toutes: z.literal(true).optional() }), { op: { label: "opération" }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, parLEntreprise: { label: "par une Source de son Entreprise" }, toutes: { label: "toutes ses Activités" } }),
  /** Aucun créancier ne finance le développement d'une Entreprise pendant la période (`refusDuFinancement`). ADE3 09 l.51 */
  financementInterdit: nommerChamps(z.strictObject({ op: z.literal('financementInterdit'), groupe: z.literal(true).optional() }), { op: { label: "opération" }, groupe: { label: "tout le groupe" } }),
  /** Ops de PÉRIODE DE L'ENTREPRISE (famille `periodeDeLEntreprise`) : posées sur l'Entreprise du héros
   *  visé (`Entreprise.periode`). Tous les avantages de son niveau suivant, sans en changer l'intérêt (`niveauxDe`).
   *  ADE3 09 l.115 */
  niveauProvisoire: nommerChamps(z.strictObject({ op: z.literal('niveauProvisoire'), ...champsDuModExecuteDeRevenus }), { op: { label: "opération" }, pourLaProchaineAventure: { label: "pour la prochaine aventure" } }),
  /** Aucun intérêt dû par l'Entreprise à la clôture de la période (`interetDu`). ADE3 09 l.135 */
  interetOffert: nommerChamps(z.strictObject({ op: z.literal('interetOffert') }), { op: { label: "opération" } }),
  depotsDIntermede: nommerChamps(z.strictObject({ op: z.literal('depotsDIntermede'), pct: z.number().int(), groupe: z.literal(true).optional(), fausseMonnaie: z.literal(true).optional() }), { op: { label: "opération" }, pct: { label: "variation des sommes déposées (%)" }, groupe: { label: "tout le groupe" }, fausseMonnaie: { label: "due à la fausse monnaie" } }),
  /** Op de la BÊTE (famille `bete`) : `issue`, ce que devient la bête sur un Échec, `deces` la cause d'une bête `morte` ; `skill` sans
   *  Spécialisation prend celle de la bête (`specialisationDeLaBete`) ; `convalescence`, une Réussite laisse la bête au
   *  lieu du groupe, rendue à l'intermède suivant (`rendreLesBetesGueries`). LDB 22 l.24, l.103 ; LDB 09 l.200 ; LSS 41 l.45 */
  incidentDeBete: nommerChamps(z.strictObject({
    op: z.literal('incidentDeBete'),
    target: enumNomme({ monture: 'monture', animal: 'animal possédé' }),
    ...sujetDuJetSchema.pick({ skill: true }).required().shape,
    difficulty: difficultySchema,
    issue: enumNomme({ perdue: 'perdue', morte: 'morte' }),
    deces: enumNomme({ maladie: 'maladie' }).optional(),
    convalescence: z.literal(true).optional(),
  }).refine((o) => (o.issue === 'morte') === (o.deces !== undefined), { path: ['deces'], message: 'incidentDeBete : une bête « morte » dit la cause de sa mort (`deces`), une bête perdue n’en a pas.' }), { op: { label: "opération" }, target: { label: "bête visée" }, skill: { label: "Compétence du Test" }, difficulty: { label: "Difficulté" }, issue: { label: "issue sur un Échec" }, deces: { label: "cause de la mort sur un Échec" }, convalescence: { label: "gardée au lieu jusqu’à l’intermède suivant" } }),
  /** Op de la BÊTE (famille `bete`) : la séquelle `incident` posée sur la bête liée, sans Test du
   *  cavalier. EDOC 043 l.22-39 */
  sequelleDeMonte: nommerChamps(z.strictObject({ op: z.literal('sequelleDeMonte'), incident: ref('incidentDeMonte') }), { op: { label: "opération" }, incident: { label: "Incident de monte", texte: { regime: "technique" } } }),
  activitesDIntermede: nommerChamps(z.strictObject({ op: z.literal('activitesDIntermede'), delta: z.number().int(), groupe: z.literal(true).optional() }), { op: { label: "opération" }, delta: { label: "variation des Activités" }, groupe: { label: "tout le groupe" } }),
  /** `objetSousLeButin` : sous ce butin (sous de cuivre), l'objet le plus précieux du héros est pris aussi. LDB 22 l.107 */
  planquePillee: nommerChamps(z.strictObject({ op: z.literal('planquePillee'), objetSousLeButin: z.number().int().min(1).optional() }), { op: { label: "opération" }, objetSousLeButin: { label: "objet le plus précieux pris sous ce butin (sous de cuivre)" } }),
  /** L'objet en jeu (`OpsCtx.objet`) paraît valoir `facteur` fois sa valeur à un acheteur, pour sa durée propre ou celle du
   *  contexte ; `reperage` : le Test du marchand qui s'y soustrait. ISS 13 l.37-39 */
  prixFeint: nommerChamps(z.strictObject({ op: z.literal('prixFeint'), facteur: formulaSchema, reperage: testDeReperageSchema.optional(), ...CHAMPS_DE_DUREE_D_OBJET }), {
    op: { label: "opération" }, facteur: { label: "facteur de prix", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 2 }, reperage: { label: "Test du marchand qui le repère" }, ...META_DE_DUREE_D_OBJET,
  }),
  /** L'objet en jeu (`OpsCtx.objet`) et ce qu'il contient quittent le monde (`ItemInstance.horsDuMonde`), pour la durée propre de
   *  l'op ou celle du contexte ; à la `fin`, perdus ou rendus. Son porteur l'en retire, ou le seul sort qui l'y a rangé (`reprise`), par sa
   *  forme `reprendre`. VDM 51 l.238-246 ; ISS 11 l.25 ; DSLF 018 l.49 */
  horsDuMonde: nommerChamps(z.strictObject({
    op: z.literal('horsDuMonde'), fin: enumNomme({ rendu: 'rendu' }).optional(), reprise: enumNomme({ sort: 'par le même sort' }).optional(), reprendre: z.literal(true).optional(), ...CHAMPS_DE_DUREE_D_OBJET,
  }).refine((o) => !o.reprendre || Object.keys(o).length === 2, { path: ['reprendre'], message: '« reprendre » rend tout ce que le sort garde : aucun autre champ.' }), {
    op: { label: "opération" }, fin: { label: "à l’échéance", hint: "Vide : perdu" }, reprise: { label: "retiré", hint: "Vide : par un geste du porteur" }, reprendre: { label: "rend tout ce que ce sort garde" }, ...META_DE_DUREE_D_OBJET,
  }),
  /** Un objet des possessions de la cible, seul de son lot, sort de son contenant et vient dans sa main (`prendreEnMain`), une lampe allumée, sans Action :
   *  celui que `cibleObjet` retient, au choix de la cible. `de: 'cible'` : des possessions de l'autre (`OpsCtx.victime`), à `porteeM` mètres au
   *  plus (`ciblesDuGesteOffert`). `de: 'sol'` : passif, la main du porteur atteint à `porteeM` mètres, et soulève `encMax` d'Encombrement au
   *  plus (`allongeDeLaPrise`). LDB 47 l.146 ; CRB 070 l.363 ; DSLF 018 l.23 */
  prendreEnMain: nommerChamps(z.strictObject({
    op: z.literal('prendreEnMain'), de: enumNomme({ sol: 'ce qui est posé alentour', cible: 'les possessions de l’autre' }).optional(),
    encMax: formuleSansTirageSchema.optional(), rangeM: formuleSansTirageSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }).refine((o) => (o.de === 'sol' ? o.rangeM !== undefined && o.encMax !== undefined && !o.cibleObjet : o.encMax === undefined && (o.de === 'cible' || o.rangeM === undefined)), { path: ['de'], message: 'prendreEnMain : `sol` exige `porteeM` et `encMax` ; `cible` admet `porteeM`, et borne l’objet par `cibleObjet`.' }), {
    op: { label: "opération" }, de: { label: 'pris parmi', hint: 'Vide : ses propres possessions' }, encMax: { label: 'Encombrement soulevé', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    rangeM: { label: 'portée (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, ...META_D_OBJET_AU_CHOIX, cibleObjet: { ...META_D_OBJET_AU_CHOIX.cibleObjet, neuve: { dans: 'possessions' } },
  }),
  /** L'état (`ItemInstance.etat`) de l'objet en jeu (`OpsCtx.objet`), ou de ceux que `cibleObjet` retient chez la cible : `nombre` unités au
   *  plus, tout le lot sans lui. Un état passager (`etats-d-objet.json`) vaut la durée du contexte ; les autres restent. LDB 47 l.97 ; ISS 14 l.19 ; RM 48 l.119, l.179 ; VDM 63 l.214 ; ADE3 64 l.11 */
  poserLEtatDeLObjet: nommerChamps(z.strictObject({
    op: z.literal('poserLEtatDeLObjet'), etat: ref('etatDObjet'), esprit: ref(ouReserve(idDe('creature'), ARG_TEMPLATE)).optional(), count: formulaSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }), {
    op: { label: "opération" }, etat: { label: "état" }, esprit: { label: "esprit lié", hint: "Celui qui habite l’objet" }, count: { label: "unités", hint: "Vide : tout le lot", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ...META_D_OBJET_AU_CHOIX,
  }),
  /** L'objet en jeu (`OpsCtx.objet`), ou ceux que `cibleObjet` retient chez la cible, change de nature ou de nombre : une unité du lot
   *  devient `objet`, ou la fiche `matierePremiere` au poids et au prix de l'objet fondu ; `memeObjet` multiplie tout le lot par
   *  `count` ; `matiere` en fait sa version métallique (`enVersionMetallique`) pour la durée du contexte, son origine gardée (`WeaponEnchant.origine`). ISS 10 l.31-35 ; LDB 47 l.228 ; CRB 071 l.444 ; VDM 33 l.84 ; ISS 11 l.45 ; ADE3 64 l.11 */
  transformerLObjet: nommerChamps(z.strictObject({
    op: z.literal('transformerLObjet'),
    en: z.union([
      variante('Un autre objet', nommerChamps(z.strictObject({ objet: ref('trapping') }), { objet: { label: "objet", texte: { regime: "technique" } } })),
      variante('Une matière première', nommerChamps(z.strictObject({ matierePremiere: ref('trapping') }), { matierePremiere: { label: "matière première", texte: { regime: "technique" } } })),
      variante('Le même objet, en nombre', nommerChamps(z.strictObject({ memeObjet: z.literal(true) }), { memeObjet: { label: "le même objet" } })),
      variante('Sa version métallique, le temps du Sort', nommerChamps(z.strictObject({ matiere: enumNomme({ metal: 'métal' }) }), { matiere: { label: "matière" } })),
    ]),
    count: formulaSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }), {
    op: { label: "opération" }, en: { label: "devient", neuve: { memeObjet: true } }, count: { label: "quantité", hint: "Vide : autant", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 2 }, ...META_D_OBJET_AU_CHOIX,
  }),
  /** La cible fait un bruit fort : crochet `onBruit` (`crochetDuBruit`). LDB 48 l.217 */
  bruit: nommerChamps(z.strictObject({ op: z.literal('bruit') }), { op: { label: 'opération' } }),
  /** Allume ou éteint les feux du décor (`props.light.feu`) des cases du sort, sinon de son point ou de la case de la cible
   *  (`noyau/feuDuDecor.ts`) ; `max` : ceux dont la lumière porte à ce rayon au plus ; `portes` : les flammes nues tenues aussi, et avec `abritees` celles des lanternes (VDM 49 l.28) ;
   *  `inextinguible` : le feu qui brûle est tenu pour la durée du sort (`BattleZone.feuTenu`), ou s'éteint même tenu ;
   *  `consumer` : les Influences corruptrices d'Exposition `influence` au plus brûlent, portées, posées ou de la scène.
   *  LDB 48 l.294 ; VDM 63 l.13-21, l.172-182 ; ISS 12 l.10-28 */
  feuDuDecor: nommerChamps(z.strictObject({
    op: z.literal('feuDuDecor'),
    geste: enumNomme({ allumer: 'allumer', eteindre: 'éteindre', consumer: 'consumer la corruption' }),
    influence: exposureLevelSchema.optional(),
    max: z.number().min(1).optional(),
    portes: z.literal(true).optional(),
    abritees: z.literal(true).optional(),
    inextinguible: z.literal(true).optional(),
  }).refine((o) => !o.portes || o.geste === 'eteindre', { path: ['portes'], message: '« portes » éteint les feux que l’on porte : écrire « geste: eteindre ».' })
    .refine((o) => !o.abritees || o.portes, { path: ['abritees'], message: '« abritees » s’ajoute à « portes ».' })
    .refine((o) => (o.influence !== undefined) === (o.geste === 'consumer') && (o.geste !== 'consumer' || (o.max === undefined && !o.inextinguible)), { path: ['influence'], message: '« influence » et « geste: consumer » vont ensemble, sans « max » ni « inextinguible ».' }), { op: { label: "opération" }, geste: { label: "geste" }, influence: { label: "Influence corruptrice au plus", hint: "Consumer : le plus haut degré d’Exposition qui brûle" }, max: { label: "rayon de lumière au plus (m)", hint: "Vide : tous les feux" }, portes: { label: "et ceux que l’on porte" }, abritees: { label: "lanternes comprises" }, inextinguible: { label: "feu inextinguible", hint: "Allumer : le feu qui brûle est tenu le temps du sort ; éteindre : même un feu tenu" } }),
  /** Le décor visé prend `facteur` fois sa hauteur naturelle, jamais moins que la sienne (`noyau/decorAgrandi.ts`). VDM 39 l.106 */
  agrandirLeDecor: nommerChamps(z.strictObject({ op: z.literal('agrandirLeDecor'), facteur: z.number().min(1) }), { op: { label: "opération" }, facteur: { label: "fois sa hauteur naturelle", neuve: 2 } }),
  /** La porte ou le contenant visé (`noyau/porteDuDecor.ts`) : `deverrouiller` défait `nombre` de ses verrous mis, plus `parDR`, un seul
   *  sans eux, des `genres` dits, le plus dur d'abord, et `saufMagique` laisse les magiques ; `fermer` referme la porte ouverte ; `briser` casse la Structure de `renverse` ou le décor d'`abat` le plus proche
   *  à portée de main du porteur.
   *  LDB 42 l.179 ; LDB 47 l.107, l.265 ; CRB 067 l.161 ; CRB 070 l.311-315 ; LSS 55 l.45 */
  porteDuDecor: nommerChamps(z.strictObject({
    op: z.literal('porteDuDecor'),
    geste: enumNomme({ deverrouiller: 'déverrouiller', fermer: 'fermer', briser: 'briser' }),
    renverse: refs('structure', { min: 1 }).optional(),
    abat: refs('prop', { min: 1 }).optional(),
    count: formulaSchema.optional(),
    parDR: formuleParDRSchema.optional(),
    genres: listeSansCle(z.array(verrouSchema.shape.genre).min(1)).optional(),
    saufMagique: z.literal(true).optional(),
  }).refine((o) => o.geste === 'deverrouiller' || (o.count === undefined && !o.parDR && !o.genres && !o.saufMagique), { path: ['geste'], message: '« fermer » et « briser » prennent la porte entière : retirer « count », « parDR », « genres » et « saufMagique ».' })
    .refine((o) => (o.geste === 'briser') === !!(o.renverse ?? o.abat), { path: ['geste'], message: '« briser » nomme les Structures (« renverse ») ou les décors (« abat ») qu’il brise ; lui seul en nomme.' }), {
    op: { label: "opération" }, geste: { label: "geste" }, count: { label: "verrous défaits", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, parDR: { label: "de plus par DR" }, genres: { label: "genres de verrou", hint: "Vide : tous" }, saufMagique: { label: "sauf les verrous magiques" },
    renverse: { label: "Structures brisées", texte: { regime: "technique" } }, abat: { label: "décors brisés", texte: { regime: "technique" } },
  }),
  /** Les pièges du champ de bataille (`noyau/pieges.ts`) : `chercher` montre à son camp ceux que la cible aperçoit alentour au DR de son
   *  Test, `desarmer` ôte celui de la zone `zone`. CRB 027 l.126-138 */
  piegeAlentour: nommerChamps(z.strictObject({
    op: z.literal('piegeAlentour'),
    geste: enumNomme({ chercher: 'chercher', desarmer: 'désarmer' }),
    zone: z.string().optional(),
  }).refine((o) => (o.geste === 'desarmer') === (o.zone !== undefined), { path: ['zone'], message: '« desarmer » nomme la zone du piège ; lui seul en nomme une.' }), {
    op: { label: 'opération' }, geste: { label: 'geste' }, zone: { label: 'zone du piège', texte: { regime: 'technique' } },
  }),
};
