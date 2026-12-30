/**
 * CE QU'UNE OP CHANGE À SON PORTEUR, sans référence à une autre op : ses réserves et ses Blessures (`attrMod`), le premier effet évité (`premierEvite`), sa Caractéristique perdue (`charDamage`), l'acquis perdu
 * (`perdreUnAcquis`), son Mouvement (`moveMod`) ; et les champs que plusieurs ops partagent, leur milieu et leur échéance. Lus par `mecanique/`.
 */
import { z } from 'zod';
import { nommerChamps, variante } from './meta';
import { charKeySchema } from './valeurs/profil';
import { enumNomme, environnementDeSceneSchema } from './valeurs/enums';
import { formulaSchema, formuleSansTirageSchema } from './valeurs/formules';
import { periodeDuPremierEviteSchema } from './valeurs/durees';
import { regainDeCaracteristiqueSchema } from './valeurs/des';
import { ref } from './ref';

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
 *  LDB 22 l.48 ; LDB 23 l.122 */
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
  z.strictObject({ ...formeDuModDesBlessures, mod: formulaSchema, ...champsDuModExecute, auTotal: z.literal(true).optional(), finDeRencontre: z.literal(true).optional() }),
  { ...metaDuModExecute, auTotal: { label: 'au total de Blessures' }, finDeRencontre: { label: 'jusqu’à la fin de la rencontre' } },
));
/** Le premier État gagné, la première Blessure Critique subie, ou le premier Test de Psychologie, de la période : un de
 *  moins. CRB 021 l.624 ; ADE II 21 l.483, l.501 ; RM 48 l.153 */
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
    ...champsDuPremierEvite, quoi: z.literal('testDePsy'), psychType: ref('psychology'),
  }), { ...metaDuPremierEvite, psychType: { label: 'Trait psychologique résisté' } })),
]);
/** Les Activités que le porteur prend de plus à chaque interlude. DPG 34 l.243 */
export const modDesActivitesSchema = variante('Activités', nommerChamps(z.strictObject({ ...champsDuModDAttribut, attr: z.literal('activites') }), metaDuModDAttribut));
export const modDAttributPassifSchema = z.discriminatedUnion('attr', [...autresModsDAttribut, modDesActivitesSchema, modDesBlessuresPassifSchema]);
export const modDAttributExecuteSchema = z.discriminatedUnion('attr', [...autresModsDAttributExecutes, modDesBlessuresExecuteSchema]);

/** Une perte de Caractéristique, définitive sauf `regain` (`Combatant.caracteristiquesPerdues`). MSRC 55 l.31-40 ; LRCC 23 l.303 */
export const perteDeCaracteristiqueSchema = nommerChamps(z.strictObject({ op: z.literal('charDamage'), characteristic: charKeySchema, amount: formulaSchema, regain: regainDeCaracteristiqueSchema.optional() }), { op: { label: "opération"  }, characteristic: { label: "caractéristique" }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, regain: { label: 'ce qu’elle regagne' } });
export const sorteDAcquisSchema = enumNomme({ talent: 'un Talent', skill: 'une Compétence' });
export const metaDuModDeMouvement = { op: { label: 'opération' }, mod: { label: 'Mouvement (±)' } } as const;
/** Passif de trait, mutation, talent, État ou d'effet posé : un nombre déjà résolu, qui n'abaisse pas le Mouvement sous
 *  `plancher`, et sous `sansHausse` le ferme à toute augmentation. DPG 21 l.109 ; EDOC 084 l.52 */
export const modDeMouvementPassifSchema = nommerChamps(z.strictObject({ op: z.literal('moveMod'), mod: z.number(), plancher: z.number().int().min(0).optional(), sansHausse: z.literal(true).optional() }), { ...metaDuModDeMouvement, sansHausse: { label: 'ne peut être augmenté' }, plancher: { label: 'Mouvement plancher' } });

/** Les environnements de Scène où l'op joue, tous sans eux. ADE II 21 l.502 */
export const champsDuMilieu = { environments: z.array(environnementDeSceneSchema).min(1).optional() };
export const META_DU_MILIEU = { environments: { label: 'environnements', hint: 'Absents : partout' } };

/** L'échéance qu'une op pose en donnée : ses Rounds, ou la fin du prochain Tour de son auteur ; aucune, celle de son
 *  porteur (`dureeDeclaree`, `engine/ops/contexte.ts`). CRB 021 l.63 ; CRB 021 l.199 ; CRB 021 l.592 */
export const CHAMPS_D_ECHEANCE = { durationRounds: formulaSchema.optional(), jusquALaFinDuProchainTour: z.literal(true).optional() };
export const META_D_ECHEANCE = {
  durationRounds: { label: 'durée en Rounds', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
  jusquALaFinDuProchainTour: { label: 'jusqu’à la fin du prochain Tour de son auteur' },
} as const;
export const uneSeuleEcheance = (o: { durationRounds?: unknown; durationMinutes?: unknown; durationHours?: unknown; penitences?: unknown; sansEcheance?: true; jusquALaFinDuProchainTour?: true; finDeRencontre?: true }): boolean =>
  [o.durationRounds, o.durationMinutes, o.durationHours, o.penitences, o.sansEcheance, o.jusquALaFinDuProchainTour].filter((d) => d !== undefined).length <= 1
  && !(o.jusquALaFinDuProchainTour && o.finDeRencontre);
export const ECHEANCE_UNIQUE = { path: ['jusquALaFinDuProchainTour'], message: 'Une op a une seule échéance ; celle au Turn finit avec la rencontre.' };
