import { verrouSchema } from '../arete';
import { nommerChamps, metaDesChamps, variante } from '../meta';
import { z } from 'zod';
import { listeCle } from '../collection-cle';
import { outillageSchema } from '../outillage';
import { cibleEtendueSchema } from '../valeurs/plages';
import { consumableDurationSchema, periodeDeDoseSchema } from '../valeurs/durees';
import { difficultySchema } from '../valeurs/difficulte';
import { fondsDeSortsSchema } from '../valeurs/fondsDeSorts';
import { castingNumberModSchema } from '../valeurs/incantation';
import { sourceRefSchema } from '../valeurs/source';
import { enumNomme, preparationSchema } from '../valeurs/enums';
import { formulaSinSchema, formuleSansTirageSchema } from '../valeurs/formules';
import { idDe, ref, refs, specDe } from '../ref';
import { CIBLE_D_APPARTENANCE } from '../sousListes';
import { conditionSurLaVue, conditionDeLectureSchema } from './conditions';
import { gameOpSchema, mecaniqueDe, flowSchema, FERMEE } from './declarationsRecursives';
import { opDeContrecoupSchema } from './opsRecursives';
import type { FlowAuteur, FlowDeConsommableAuteur, FlowDeManoeuvreAuteur, SchemaDEffetDeclencheHorsSourcesAuteur } from './typesDesOps';
import { noeudTestFixe, luSansStore, porteurDeTestFixe, testFixeSchema } from './tests';
import { REGIMES_DES_HEROS_VISES, REGIMES_DE_MANOEUVRE } from './regimes';
import type { effetDeclencheSur } from './fabrique';
import { executeesDe } from './opsPorteuses';

/** Durée commune des effets d'une rangée, tirée une fois à l'application (`dureeDuCtx`, `engine/ops/contexte.ts`). CRB 070 l.177 */
export const dureeDeRangeeSchema = nommerChamps(z.strictObject({
  durationRounds: formulaSinSchema.optional(),
  durationMinutes: formulaSinSchema.optional(),
  durationHours: formulaSinSchema.optional(),
}).refine((d) => Object.values(d).filter((v) => v !== undefined).length === 1, { message: 'une durée, dans une seule unité' }), {
  durationRounds: { label: 'en Rounds', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationMinutes: { label: 'en minutes', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationHours: { label: 'en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
});

/** L'aire autour du lanceur où se tire la cible du Sort que la rangée lance. TT 11 l.70 */
export const sortAuHasardSchema = nommerChamps(z.strictObject({ radiusM: formuleSansTirageSchema }), { radiusM: { label: 'rayon en mètres', hint: 'Lanceur compris' } });

/** Ce que le contrecoup lit du lieu de ceux de l'aire. LDB 46 l.50 */
const SUJETS_DE_L_AIRE: ReadonlySet<string> = new Set(['engaged']);
/** L'aire autour du lanceur où jouent les opérations et le Test de la rangée. CRB 070 l.173, l.196, l.207, l.209 ; TOS 27 l.40, l.43 ;
 *  TT 11 l.65, l.72-73, l.78, l.81, l.84 */
export const autourDuLanceurSchema = nommerChamps(z.strictObject({
  radiusM: formulaSinSchema,
  centreCompris: z.literal(true).optional(),
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
  parmi: conditionSurLaVue('Filtre de l’aire', SUJETS_DE_L_AIRE).optional(),
  auLanceur: executeesDe(opDeContrecoupSchema).optional(),
  siPersonne: executeesDe(gameOpSchema).optional(),
}), {
  radiusM: { label: 'rayon en mètres', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  centreCompris: { label: 'lanceur compris' },
  onlyGroups: { label: 'groupes concernés', hint: 'Vide : tous' },
  parmi: { label: 'parmi ceux où' },
  auLanceur: { label: 'opérations sur le lanceur', hint: 'Jouées d’abord, en plus de celles de l’aire' },
  siPersonne: { label: 'opérations sur le lanceur si personne n’est à portée' },
});
/** Le Flow que joue le symptôme d'une maladie : son `contractDisease` sans maladie vise la sienne (régime `maladieDuSymptome`). */
export const flowDuSymptomeSchema: z.ZodType<FlowAuteur> = mecaniqueDe({ maladieDuSymptome: 'admis' }).flow;
/** La perte d'une Localisation par une maladie : Test quotidien, conséquences à la Localisation et à la perte, symptômes de la
 *  Localisation. LDB 20 l.170 ; CRB 039 l.179-181 */
export const perteLocaliseeSchema = nommerChamps(z.strictObject({
  test: noeudTestFixe(flowSchema, { echecSeulServi: 'plat' }),
  aLaLocalisation: luSansStore(flowDuSymptomeSchema).optional(),
  aLaPerte: luSansStore(flowDuSymptomeSchema),
  symptomesDeLaLocalisation: z.array(nommerChamps(z.strictObject({
    symptom: idDe('symptome'),
    jusquALaPerte: z.literal(true).optional(),
  }), { symptom: { label: 'symptôme' }, jusquALaPerte: { label: 'Jusqu’à la perte' } })).optional(),
}), {
  test: { label: 'Test quotidien' },
  aLaLocalisation: { label: 'À la Localisation', hint: 'Joué une fois, quand la Localisation tombe' },
  aLaPerte: { label: 'À la perte', hint: 'Joué quand les échecs dépassent le Bonus d’Endurance ; sans effet à la Localisation, le symptôme tombe' },
  symptomesDeLaLocalisation: { label: 'Symptômes de la Localisation', hint: 'Rejoignent la maladie quand la Localisation tombe ; « jusqu’à la perte » survit à la guérison' },
});
/** Le Flow d'un consommable, joué par `runConsumable` (`noyau/consumableFlow.ts`) : l'op différée s'y programme à sa
 *  feuille, les ops des héros visés s'y jouent sur son buveur et celles du walker par ses crochets (`applyLeafOps`), en
 *  combat comme en scène, et son Test
 *  porte des voies au choix. #2967 #5676 */
export const flowDeConsommableSchema: z.ZodType<FlowDeConsommableAuteur> = mecaniqueDe({ ...REGIMES_DES_HEROS_VISES, opsDuWalkerDeCombat: 'admis', opsDifferees: 'admis', voiesDuTest: 'admis', dureeDeLaSource: 'admis' }).flow;
/** MSRC 09 l.7-23 ; ZI 47 l.19 */
export const preparationDObjetSchema = nommerChamps(z.strictObject({
  id: preparationSchema,
  consumable: flowDeConsommableSchema.optional(),
  consumableDuration: consumableDurationSchema.optional(),
  dose: periodeDeDoseSchema.optional(),
  /** ZI 47 l.147 */
  dosesParUsage: z.number().int().min(1).optional(),
}), {
  id: { label: 'Préparation' },
  consumable: { label: 'Effets à la consommation', hint: 'Vide : ceux de l’usage par défaut' },
  consumableDuration: { label: 'Durée de l’effet consommé' },
  dose: { label: 'Dose', hint: 'Période au cours de laquelle un même buveur ne prend qu’une dose de cette préparation' },
  dosesParUsage: { label: 'Doses par usage', hint: 'Les doses de l’unité que prend cet usage ; une par défaut' },
});
const effetsDeLaLectureSchema = flowDeConsommableSchema.optional();
const metaDesEffetsDeLaLecture = { effects: { label: 'Effets à l’usage réussi' } };
/** Le Sort que lance un objet : lu par un Test de Langue (parchemin), ou lancé `sansTest` (anneau de sort), celui de sa fiche
 *  (`spell`, ou l'un de ses `spells`) ou de sa spécialisation, d'un seul `domain` s'il en nomme un ; ou les runes d'une famille, frappées sur l'objet posé. ADE II 21 l.416-420, l.457-465 ;
 *  VDM 74 l.9-15 ; SHP 06 l.23 ; DPG 34 l.441-443 ; LRCC 21 l.334, l.342 */
export const lectureDeSortSchema = z.union([variante('Lu par un Test', nommerChamps(z.strictObject({
  talent: ref('talent'),
  langue: specDe('skill', 'langue'),
  difficulty: difficultySchema,
  difficulteDesAutresLangues: difficultySchema,
  effects: effetsDeLaLectureSchema,
}), {
  talent: { label: 'Talent requis', hint: 'Talent sans lequel personne ne lit l’objet' },
  langue: { label: 'Langue des mots de commande', texte: { regime: 'technique' }, hint: 'Spécialisation de Langue de l’objet qui n’en nomme pas une autre' },
  difficulty: { label: 'Difficulté du Test' },
  difficulteDesAutresLangues: { label: 'Difficulté dans une autre langue', hint: 'Quand l’exemplaire est écrit dans une autre langue' },
  ...metaDesEffetsDeLaLecture,
})), variante('Lancé sans Test', nommerChamps(z.strictObject({
  sansTest: z.literal(true),
  spell: ref('spell').optional(),
  spells: refs('spell', { min: 1 }).optional(),
  domain: ref('domain').optional(),
  when: conditionDeLectureSchema.optional(),
  imparfaite: enumNomme({ mineure: 'Mineure' }).optional(),
  /** PDTC 63 l.126 */
  dr: z.int().min(1).optional(),
  effects: effetsDeLaLectureSchema,
}), {
  sansTest: { label: 'Sans Test', hint: 'Le Sort part à +0 DR, ou au DR de l’objet' },
  spell: { label: 'Sort de l’objet', hint: 'Sans lui, le Sort est la spécialisation de l’exemplaire' },
  spells: { label: 'Sorts de l’objet', hint: 'Le lecteur choisit l’un d’eux, et la recharge de l’objet se compte pour chacun' },
  domain: { label: 'Domaine', hint: 'Le seul dont l’exemplaire porte un Sort' },
  when: { label: 'Condition de l’usage', hint: 'Hors d’elle, l’objet ne lance rien' },
  imparfaite: { label: 'Incantation Imparfaite à chaque usage' },
  dr: { label: 'DR de l’objet' },
  ...metaDesEffetsDeLaLecture,
})), variante('Frappé sur l’objet posé', nommerChamps(z.strictObject({
  famille: z.literal('runique'),
  talent: ref('talent'),
  skill: ref('skill'),
  difficulty: difficultySchema,
  outillage: outillageSchema,
}), {
  famille: { label: 'Famille', hint: 'Les runes de cette famille se frappent toutes sur l’objet, posé dans la scène' },
  talent: { label: 'Talent requis', hint: 'Talent sans lequel personne ne frappe l’objet' },
  skill: { label: 'Compétence' },
  difficulty: { label: 'Difficulté du Test' },
  outillage: { label: 'Outils en possession' },
}))]);
/** Un usage du prisme de pouvoir posé au lieu : le Test étendu de son porteur, et le Vent qu'il isole ; sans lui, il échange
 *  celui que le lieu favorise. VDM 21 l.154-166 */
export const refractionDObjetSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  voie: enumNomme({ attirer: 'Isoler un Vent d’une source de Dhar', alterer: 'Changer un Vent en un autre' }),
  test: testFixeSchema,
  ...cibleEtendueSchema.shape,
  de: ref('domain').optional(),
}), 'skill', 'difficulty'), {
  voie: { label: 'Usage' },
  test: { label: 'Test étendu' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
  de: { label: 'Vent réfracté', hint: 'Absent : celui que le lieu favorise, échangé contre celui du porteur' },
});
/** VDM 74 l.55-56 */
const ecritureDeRituelSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  ...cibleEtendueSchema.shape,
  ni: castingNumberModSchema,
}), 'skill', 'difficulty'), {
  test: { label: 'Test étendu' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
  ni: { label: 'Niveau d’Incantation', hint: 'De l’Incantation qui inscrit le Rituel' },
});
/** VDM 74 l.23-27 */
export const ecritureDeSortSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  talent: ref('talent'),
  outil: ref('trapping'),
  supports: listeCle(ref('trapping'), 'id', { min: { taille: 1, message: 'l’objet s’écrit sur au moins un support' } }),
  test: testFixeSchema,
  ...cibleEtendueSchema.shape,
  minutesParTest: z.number().int().positive(),
  rituel: ecritureDeRituelSchema.optional(),
}), 'skill', 'difficulty'), {
  talent: { label: 'Talent requis', hint: 'Talent sans lequel personne n’écrit l’objet' },
  outil: { label: 'Outil requis' },
  supports: { label: 'Supports vierges', hint: 'Les objets sur lesquels l’objet s’écrit ; un exemplaire est employé' },
  test: { label: 'Test étendu' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
  minutesParTest: { label: 'Durée de chaque Test, en minutes' },
  rituel: { label: 'Écriture d’un Rituel', hint: 'Absent : aucun Rituel ne s’y lie' },
});
/** Les Sorts d'un grimoire dont le livre dit le fonds et le nombre, et ceux qui y sont des pièges. VDM 76 l.21, l.54, l.76 */
export const contenuDuGrimoireSchema = nommerChamps(z.strictObject({
  fonds: fondsDeSortsSchema,
  count: z.number().int().positive(),
  lesPlusPuissants: z.literal(true).optional(),
  piegesAuPlus: z.number().int().min(2).optional(),
}), {
  fonds: { label: 'Sorts du grimoire' },
  count: { label: 'Nombre de Sorts' },
  lesPlusPuissants: { label: 'Les plus puissants', hint: 'Se tirent parmi les Sorts au NI le plus haut, ex æquo compris' },
  piegesAuPlus: { label: 'Sorts piégés au plus', hint: 'Un dé à autant de faces dit combien de ses Sorts sont des pièges' },
});
/** Ce que demande la copie d'un Sort ou d'un Rituel dans un grimoire. VDM 76 l.30-31 */
export const copieDeSortSchema = nommerChamps(z.strictObject({
  talent: ref('talent'),
  minutes: z.number().int().positive(),
  minutesParNi: z.number().int().positive(),
  enHate: nommerChamps(porteurDeTestFixe(z.strictObject({ test: testFixeSchema, minutesParDR: z.number().int().positive(), minutesAuMoins: z.number().int().positive() }), 'skill', 'difficulty'), {
    test: { label: 'Test' },
    minutesParDR: { label: 'Minutes gagnées par DR' },
    minutesAuMoins: { label: 'Durée la plus courte, en minutes' },
  }),
  profane: nommerChamps(porteurDeTestFixe(z.strictObject({ test: testFixeSchema, drParNi: z.number().int().positive() }), 'skill', 'difficulty'), {
    test: { label: 'Test étendu' },
    drParNi: { label: 'DR à atteindre par NI' },
  }),
  source: sourceRefSchema,
}), {
  talent: { label: 'Talent requis', hint: 'Talent sans lequel personne ne copie un Sort' },
  minutes: { label: 'Durée au NI 0, en minutes' },
  minutesParNi: { label: 'Minutes par NI' },
  enHate: { label: 'Copie en hâte', hint: 'Le Test que peut choisir un lanceur de Sorts d’Arcane ; raté, la durée passe et rien n’est écrit' },
  profane: { label: 'Copie par un profane', hint: 'Le Test étendu de qui ne lance aucun Sort d’Arcane' },
  source: { label: 'Source' },
});
/** Ce qui ferme un grimoire : le Test étendu qui en ouvre un à un les Sorts, ou la serrure qui les tient tous. VDM 76 l.86-87, l.92, l.94 */
export const sortsFermesSchema = z.union([variante('Sort par Sort', nommerChamps(porteurDeTestFixe(z.strictObject({
  test: testFixeSchema,
  drParSort: z.number().int().positive(),
  minutesParTest: z.number().int().positive(),
}), 'skill', 'difficulty'), {
  test: { label: 'Test étendu' },
  drParSort: { label: 'DR à atteindre par Sort' },
  minutesParTest: { label: 'Durée de chaque Test, en minutes' },
})), variante('Sous serrure', nommerChamps(z.strictObject({ serrure: verrouSchema.shape.qualite.unwrap() }), {
  serrure: { label: 'Qualité de la serrure', hint: 'La règle des serrures en donne le Test, qui ouvre tout le livre' },
}))]);
/** L'effet déclenché d'une manœuvre (`effetDeclencheHorsSourcesSchema`), dont l'auteur peut jeter le Test, et dont les ops de
 *  crochet se jouent par le walker de combat. #7491 #7526 */
export const effetDeclencheDeManoeuvreSchema: ReturnType<typeof effetDeclencheSur<z.ZodType<FlowDeManoeuvreAuteur>>> = mecaniqueDe(REGIMES_DE_MANOEUVRE).triggeredEffect;
/** L'effet déclenché d'un Domaine ou d'un Dieu, joué par `applyTriggeredEffects` hors de `effectSourcesOf` : ni zone
 *  ni attaque gratuite, ses ops de crochet au walker de combat (`exercerSurLaCible`). #5676 ; TOS 27 l.19 */
export const effetDeclencheHorsSourcesSchema: SchemaDEffetDeclencheHorsSourcesAuteur = mecaniqueDe({ opsDuWalkerDeCombat: 'admis' }).triggeredEffect;
export const shipCrewHitSchema = FERMEE.shipCrewHit;
export const shipCritEntrySchema = FERMEE.shipCritEntry;

/** Une entrée de trait ou de talent, lue pour son rendu de geste. */
export type EntreeAGeste = { effects?: readonly unknown[]; rendu?: unknown };

/** Une entrée dont un effet déclenché écrit son geste au journal (`effects`) déclare le rendu de sa vignette, `null`
 *  compris (#5876). La Psychologie d'un trait nomme la sienne (`psychology.json`). */
export function exigerLeRenduDuGeste(v: EntreeAGeste, ctx: z.RefinementCtx): void {
  if (v.effects?.length && v.rendu === undefined) {
    ctx.addIssue({ code: 'custom', path: ['rendu'], message: 'Une entrée à effets déclenchés déclare le rendu de son geste (vide : la vignette seule).' });
  }
}
