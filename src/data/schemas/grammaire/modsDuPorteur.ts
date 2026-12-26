/**
 * CE QU'UNE OP CHANGE À SON PORTEUR, sans référence à une autre op : ses réserves et ses Blessures (`attrMod`), la touche subie
 * (`mitigateIncoming`), le premier effet évité (`premierEvite`), sa Caractéristique perdue (`charDamage`), l'acquis perdu
 * (`perdreUnAcquis`), son Mouvement (`moveMod`) ; et les champs que plusieurs ops partagent, leur milieu et leur échéance. Lus par `mecanique.ts`.
 */
import { z } from 'zod';
import { ARG_TEMPLATE } from '../../../engine/indiceDeLInstance';
import { nommerChamps, variante } from './meta';
import {
  charKeySchema,
  diceSpecSchema,
  enumNomme,
  environnementDeSceneSchema,
  formulaSchema,
  formuleSansTirageSchema,
  motCleDAttaqueSchema,
  ouReserve,
  periodeDuPremierEviteSchema,
} from './valeurs';
import { idDe, ref } from './ref';
import { CIBLE_D_APPARTENANCE } from './sousListes';

const champsDuModDAttribut = { op: z.literal('attrMod'), mod: formuleSansTirageSchema };
const metaDuModDAttribut = {
  op: { label: 'opération' },
  attr: { label: 'attribut' },
  mod: { label: 'modificateur', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
} as const;
const autresModsDAttribut = [
  variante('Chance', nommerChamps(z.strictObject({ ...champsDuModDAttribut, attr: z.literal('fortune') }), metaDuModDAttribut)),
  variante('Détermination', nommerChamps(z.strictObject({ ...champsDuModDAttribut, attr: z.literal('resolve') }), metaDuModDAttribut)),
] as const;
/** Un modificateur EXÉCUTÉ peut valoir pour la prochaine aventure (`ActiveEffect` à `duration: { scale: 'adventure' }`,
 *  purgé à l'ouverture de l'intermède suivant) ; un passif dure ce que dure son porteur. `pendant` n'agit qu'en aventure,
 *  reporté à la clôture de l'intermède (`reporterALaProchaineAventure`) ; `jusquALaFin` agit dès sa pose.
 *  LDB 22 l.48 ; LDB 23 l.124 */
export const champsDuModExecute = {
  pourLaProchaineAventure: enumNomme({ pendant: 'pendant la prochaine aventure', jusquALaFin: 'jusqu’à la fin de la prochaine aventure' }).optional(),
};
const metaDuModExecute = { ...metaDuModDAttribut, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } };
const autresModsDAttributExecutes = [
  variante('Chance', nommerChamps(z.strictObject({ ...champsDuModDAttribut, ...champsDuModExecute, attr: z.literal('fortune') }), metaDuModExecute)),
  variante('Détermination', nommerChamps(z.strictObject({ ...champsDuModDAttribut, ...champsDuModExecute, attr: z.literal('resolve') }), metaDuModExecute)),
] as const;
const formeDuModDesBlessures = { ...champsDuModDAttribut, attr: z.literal('wounds') };
export const modDesBlessuresPassifSchema = variante('Blessures', nommerChamps(
  z.strictObject(formeDuModDesBlessures),
  metaDuModDAttribut,
));
const modDesBlessuresExecuteSchema = variante('Blessures', nommerChamps(
  z.strictObject({ ...formeDuModDesBlessures, ...champsDuModExecute, auTotal: z.literal(true).optional() }),
  { ...metaDuModExecute, auTotal: { label: 'au total de Blessures' } },
));
/** Ce que le porteur retranche d'une touche subie : tout (LDB 85 l.134), des Dégâts, des Blessures une fois comptées, ou une
 *  part des Blessures qu'inflige un membre d'un Groupe. ADE II 04 l.468, l.481, l.483 */
const champsDeLAttenuation = { op: z.literal('mitigateIncoming') };
const metaDeLAttenuation = { op: { label: 'opération' }, mode: { label: 'mode' } } as const;
export const attenuationSubieSchema = z.discriminatedUnion('mode', [
  variante('Annuler', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('nullify'), unlessKeyword: motCleDAttaqueSchema.optional(),
  }), { ...metaDeLAttenuation, unlessKeyword: { label: 'sauf mot-clé' } })),
  variante('Dégâts en moins', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('degats'), amount: z.int().refine((n) => n !== 0, 'un montant nul ne change rien'), coupNulSansBlessure: z.literal(true).optional(),
    /** DPG 34 l.149 */
    contre: enumNomme({ distanceOuSort: 'à distance ou par un Sort' }).optional(),
    /** DPG 34 l.201 */
    typeDeDegats: ref('damageType').optional(),
  }), { ...metaDeLAttenuation, amount: { label: 'Dégâts en moins', hint: 'Négatif : en plus' }, coupNulSansBlessure: { label: 'un coup à 0 Dégât ne blesse pas' }, contre: { label: 'contre ce qui blesse', hint: 'Absent : toute attaque' }, typeDeDegats: { label: 'Type de Dégâts', hint: 'Absent : tout Type' } })),
  variante('Blessures en moins', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('blessures'), dice: diceSpecSchema,
  }), { ...metaDeLAttenuation, dice: { label: 'Blessures en moins' } })),
  /** DPG 34 l.173 */
  variante('Blessures plafonnées', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('plafond'), blessures: z.int().min(1),
  }), { ...metaDeLAttenuation, blessures: { label: 'Blessures au plus, à chaque fois' } })),
  variante('Blessures divisées', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('diviser'), par: z.int().min(2), groupe: ref(ouReserve(idDe('groupe', CIBLE_D_APPARTENANCE, { nue: true }), ARG_TEMPLATE)),
  }), { ...metaDeLAttenuation, par: { label: 'Blessures divisées par' }, groupe: { label: 'infligées par' } })),
]);
/** Le premier État gagné, la première Blessure Critique subie, ou le premier Test de Psychologie, de la période : un de
 *  moins. CRB 021 l.624 ; ADE II 04 l.485, l.503 ; RM 48 l.153 */
const champsDuPremierEvite = { op: z.literal('premierEvite'), periode: periodeDuPremierEviteSchema };
const metaDuPremierEvite = { op: { label: 'opération' }, quoi: { label: 'ce qui est évité' }, periode: { label: 'période' } } as const;
export const premierEviteSchema = z.discriminatedUnion('quoi', [
  variante('État', nommerChamps(z.strictObject({
    ...champsDuPremierEvite, quoi: z.literal('etat'), etat: ref('etat'),
  }), { ...metaDuPremierEvite, etat: { label: 'État' } })),
  variante('Blessure Critique', nommerChamps(z.strictObject({
    ...champsDuPremierEvite, quoi: z.literal('blessureCritique'),
  }), metaDuPremierEvite)),
  /** Le Test qu'un Trait Psychologique impose, réussi d'office. RM 48 l.153 */
  variante('Test de Psychologie', nommerChamps(z.strictObject({
    ...champsDuPremierEvite, quoi: z.literal('testDePsy'), psych: ref('psychology'),
  }), { ...metaDuPremierEvite, psych: { label: 'Trait psychologique résisté' } })),
]);
/** Les Activités que le porteur prend de plus à chaque interlude. DPG 34 l.243 */
export const modDesActivitesSchema = variante('Activités', nommerChamps(z.strictObject({ ...champsDuModDAttribut, attr: z.literal('activites') }), metaDuModDAttribut));
export const modDAttributPassifSchema = z.discriminatedUnion('attr', [...autresModsDAttribut, modDesActivitesSchema, modDesBlessuresPassifSchema]);
export const modDAttributExecuteSchema = z.discriminatedUnion('attr', [...autresModsDAttributExecutes, modDesBlessuresExecuteSchema]);

/** Une perte PERMANENTE de Caractéristique. MSRC 16 l.94-103 */
export const perteDeCaracteristiqueSchema = nommerChamps(z.strictObject({ op: z.literal('charDamage'), characteristic: charKeySchema, amount: formulaSchema }), { op: { label: "opération"  }, characteristic: { label: "caractéristique" }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } });
export const sorteDAcquisSchema = enumNomme({ talent: 'un Talent', competence: 'une Compétence' });
export const metaDuModDeMouvement = { op: { label: 'opération' }, mod: { label: 'Mouvement (±)' } } as const;
/** Passif de trait, mutation, talent, État ou d'effet posé : un nombre déjà résolu, qui n'abaisse pas le Mouvement sous
 *  `plancher`. DPG 21 l.109 */
export const modDeMouvementPassifSchema = nommerChamps(z.strictObject({ op: z.literal('moveMod'), mod: z.number(), plancher: z.number().int().min(0).optional() }), { ...metaDuModDeMouvement, plancher: { label: 'Mouvement plancher' } });

/** Les environnements de Scène où l'op joue, tous sans eux. ADE II 04 l.504 */
export const champsDuMilieu = { environments: z.array(environnementDeSceneSchema).min(1).optional() };
export const META_DU_MILIEU = { environments: { label: 'environnements', hint: 'Absents : partout' } };

/** L'échéance qu'une op pose en donnée : ses Rounds, ou la fin du prochain Tour de son auteur ; aucune, celle de son
 *  porteur (`dureeDeclaree`, `engine/ops.ts`). CRB 021 l.63 ; CRB 021 l.199 ; CRB 021 l.592 */
export const CHAMPS_D_ECHEANCE = { durationRounds: formulaSchema.optional(), jusquALaFinDuProchainTour: z.literal(true).optional() };
export const META_D_ECHEANCE = {
  durationRounds: { label: 'durée en Rounds', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
  jusquALaFinDuProchainTour: { label: 'jusqu’à la fin du prochain Tour de son auteur' },
} as const;
export const uneSeuleEcheance = (o: { durationRounds?: unknown; durationMinutes?: unknown; durationHours?: unknown; penitences?: unknown; jusquALaFinDuProchainTour?: true; finDeRencontre?: true }): boolean =>
  [o.durationRounds, o.durationMinutes, o.durationHours, o.penitences, o.jusquALaFinDuProchainTour].filter((d) => d !== undefined).length <= 1
  && !(o.jusquALaFinDuProchainTour && o.finDeRencontre);
export const ECHEANCE_UNIQUE = { path: ['jusquALaFinDuProchainTour'], message: 'Une op a une seule échéance ; celle au Turn finit avec la rencontre.' };
