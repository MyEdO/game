import { nommerChamps, metaDesChamps, variante } from '../meta';
import { z } from 'zod';
import { listeCle } from '../collection-cle';
import { outillageSchema } from '../outillage';
import { structureDuDomaine } from '../interne/domaine';
import { cibleEtendueSchema } from '../valeurs/plages';
import { consumableDurationSchema, periodeDeDoseSchema } from '../valeurs/durees';
import { difficultySchema } from '../valeurs/difficulte';
import { enumNomme, preparationSchema } from '../valeurs/enums';
import { formulaSinSchema, formuleSansTirageSchema } from '../valeurs/formules';
import { idDe, ref, refs, specDe } from '../ref';
import { CIBLE_D_APPARTENANCE } from '../sousListes';
import { conditionSurLaVue, conditionDeLectureSchema } from './conditions';
import { executeesDe, opDeContrecoupSchema, gameOpSchema, mecaniqueDe, flowSchema, FERMEE } from './opsRecursives';
import type { FlowAuteur, FlowDeConsommableAuteur, FlowDeManoeuvreAuteur, SchemaDEffetDeclencheHorsSourcesAuteur } from './typesDesOps';
import { noeudTestFixe, luSansStore, porteurDeTestFixe, testFixeSchema } from './tests';
import { REGIMES_DES_HEROS_VISES, REGIMES_DE_MANOEUVRE } from './regimes';
import type { effetDeclencheSur } from './fabrique';

/** Durée commune des effets d'une rangée, tirée une fois à l'application (`dureeDuCtx`, `engine/ops/contexte.ts`). CRB 070 l.177 */
export const dureeDeRangeeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  durationRounds: formulaSinSchema.optional(),
  durationMinutes: formulaSinSchema.optional(),
  durationHours: formulaSinSchema.optional(),
}).refine((d) => Object.values(d).filter((v) => v !== undefined).length === 1, { message: 'une durée, dans une seule unité' }), {
  durationRounds: { label: 'en Rounds', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationMinutes: { label: 'en minutes', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationHours: { label: 'en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
}), { raison: 'la durée d’une rangée de contrecoup : seul le def des tables d’Incantation Imparfaite la compose', ticket: 7377 });

/** L'aire autour du lanceur où se tire la cible du Sort que la rangée lance. TT 11 l.70 */
export const sortAuHasardSchema = structureDuDomaine(nommerChamps(z.strictObject({ radiusM: formuleSansTirageSchema }), { radiusM: { label: 'rayon en mètres', hint: 'Lanceur compris' } }),
  { raison: 'le Sort qu’un contrecoup détourne : seul le def des tables d’Incantation Imparfaite la compose', ticket: 7695 });

/** L'aire autour du lanceur où jouent les opérations et le Test de la rangée. CRB 070 l.173, l.196, l.207, l.209 ; TOS 27 l.40, l.43 ;
 *  TT 11 l.65, l.72-73, l.78, l.81, l.84 */
export const autourDuLanceurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  radiusM: formulaSinSchema,
  centreCompris: z.literal(true).optional(),
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
  parmi: conditionSurLaVue('Filtre de l’aire').optional(),
  auLanceur: executeesDe(opDeContrecoupSchema).optional(),
  siPersonne: executeesDe(gameOpSchema).optional(),
}), {
  radiusM: { label: 'rayon en mètres', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  centreCompris: { label: 'lanceur compris' },
  onlyGroups: { label: 'groupes concernés', hint: 'Vide : tous' },
  parmi: { label: 'parmi ceux où' },
  auLanceur: { label: 'opérations sur le lanceur', hint: 'Jouées d’abord, en plus de celles de l’aire' },
  siPersonne: { label: 'opérations sur le lanceur si personne n’est à portée' },
}), { raison: 'l’aire d’une rangée de contrecoup : seul le def des tables d’Incantation Imparfaite la compose', ticket: 7377 });
/** Le Flow que joue le symptôme d'une maladie : son `contractDisease` sans maladie vise la sienne (régime `maladieDuSymptome`). */
export const flowDuSymptomeSchema: z.ZodType<FlowAuteur> = mecaniqueDe({ maladieDuSymptome: 'admis' }).flow;
/** La perte d'une Localisation par une maladie : Test quotidien, conséquences à la Localisation et à la perte, symptômes de la
 *  Localisation. LDB 20 l.176 ; CRB 039 l.179-181 */
export const perteLocaliseeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  test: noeudTestFixe(flowSchema, { echecSeulServi: 'plat' }),
  aLaLocalisation: luSansStore(flowDuSymptomeSchema).optional(),
  aLaPerte: luSansStore(flowDuSymptomeSchema),
  symptomesDeLaLocalisation: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    symptom: idDe('symptome'),
    jusquALaPerte: z.literal(true).optional(),
  }), { symptom: { label: 'symptôme' }, jusquALaPerte: { label: 'Jusqu’à la perte' } }), { raison: 'les symptômes que pose la Localisation d’une perte localisée : seul le def des symptômes la compose', ticket: 7310 })).optional(),
}), {
  test: { label: 'Test quotidien' },
  aLaLocalisation: { label: 'À la Localisation', hint: 'Joué une fois, quand la Localisation tombe' },
  aLaPerte: { label: 'À la perte', hint: 'Joué quand les échecs dépassent le Bonus d’Endurance ; sans effet à la Localisation, le symptôme tombe' },
  symptomesDeLaLocalisation: { label: 'Symptômes de la Localisation', hint: 'Rejoignent la maladie quand la Localisation tombe ; « jusqu’à la perte » survit à la guérison' },
}), { raison: 'la perte d’une Localisation par la Gangrène d’une maladie : seul le def des symptômes la compose', ticket: 7310 });
/** Le Flow d'un consommable, joué par `runConsumable` (`noyau/consumableFlow.ts`) : l'op différée s'y programme à sa
 *  feuille, les ops des héros visés s'y jouent sur son buveur et celles du walker par ses crochets (`applyLeafOps`), en
 *  combat comme en scène, et son Test
 *  porte des voies au choix. #2967 #5676 */
export const flowDeConsommableSchema: z.ZodType<FlowDeConsommableAuteur> = mecaniqueDe({ ...REGIMES_DES_HEROS_VISES, opsDuWalkerDeCombat: 'admis', opsDifferees: 'admis', voiesDuTest: 'admis', dureeDeLaSource: 'admis' }).flow;
/** MSRC 04 l.77-93 ; ZI 13 l.450 */
export const preparationDObjetSchema = nommerChamps(z.strictObject({
  id: preparationSchema,
  consumable: flowDeConsommableSchema.optional(),
  consumableDuration: consumableDurationSchema.optional(),
  dose: periodeDeDoseSchema.optional(),
  /** ZI 13 l.586 */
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
 *  (`spell`, ou l'un de ses `spells`) ou de sa spécialisation, d'un seul `domain` s'il en nomme un ; ou les runes d'une famille, frappées sur l'objet posé. ADE II 04 l.418-422, l.459-467 ;
 *  VDM 12 l.61-67 ; SHP 06 l.23 ; DPG 34 l.441-443 ; LRCC 21 l.334, l.342 */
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
  effects: effetsDeLaLectureSchema,
}), {
  sansTest: { label: 'Sans Test', hint: 'Le Sort part à +0 DR' },
  spell: { label: 'Sort de l’objet', hint: 'Sans lui, le Sort est la spécialisation de l’exemplaire' },
  spells: { label: 'Sorts de l’objet', hint: 'Le lecteur choisit l’un d’eux, et la recharge de l’objet se compte pour chacun' },
  domain: { label: 'Domaine', hint: 'Le seul dont l’exemplaire porte un Sort' },
  when: { label: 'Condition de l’usage', hint: 'Hors d’elle, l’objet ne lance rien' },
  imparfaite: { label: 'Incantation Imparfaite à chaque usage' },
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
 *  celui que le lieu favorise. VDM 03 l.775-787 */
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
/** VDM 12 l.75-79 */
export const ecritureDeSortSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  talent: ref('talent'),
  outil: ref('trapping'),
  supports: listeCle(ref('trapping'), 'id', { min: { taille: 1, message: 'l’objet s’écrit sur au moins un support' } }),
  test: testFixeSchema,
  ...cibleEtendueSchema.shape,
  minutesParTest: z.number().int().positive(),
}), 'skill', 'difficulty'), {
  talent: { label: 'Talent requis', hint: 'Talent sans lequel personne n’écrit l’objet' },
  outil: { label: 'Outil requis' },
  supports: { label: 'Supports vierges', hint: 'Les objets sur lesquels l’objet s’écrit ; un exemplaire est employé' },
  test: { label: 'Test étendu' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
  minutesParTest: { label: 'Durée de chaque Test, en minutes' },
});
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
