import { z } from 'zod';
import { listeSansCle } from '../liste-sans-cle';
import { nommerChamps } from '../meta';
import { ref, refs } from '../ref';
import { hitLocationSchema } from '../valeurs/armure';
import { genreDExpositionSchema } from '../valeurs/enums';

/** Les payloads STRICTS des ops qui touchent au corps du porteur : ses Localisations, son souffle, sa faim, les intempéries, les
 *  États. Étalés dans `DECLARATIONS_D_OPS`. */
export const DECLARATIONS_DU_CORPS = {
  /** Les États que le porteur ne reçoit pas (`immuniseALEtat`). EERC 008 l.41 ; ZI 13 l.571, l.685 ; AA 06 l.519 */
  conditionWard: nommerChamps(z.strictObject({ op: z.literal('conditionWard'), etats: refs('etat', { min: 1 }) }), { op: { label: "opération" }, etats: { label: "États refusés", texte: { regime: "technique" } } }),
  /** Les Localisations que le porteur n'a pas : le coup d'arme qui y tombe rate (`localisationsAbsentes`). EERC 030 l.39 ; EDOC 12 l.102 */
  localisationAbsente: nommerChamps(z.strictObject({ op: z.literal('localisationAbsente'), localisations: listeSansCle(z.array(hitLocationSchema).min(1)) }), { op: { label: "opération" }, localisations: { label: "Localisations absentes" } }),
  /** `retire` : le dernier échec posé se retranche. LDB 18 l.330, l.334 ; SWC 06 l.109 ; TOS 21 l.7 */
  echecDExposition: nommerChamps(z.strictObject({ op: z.literal('echecDExposition'), volet: genreDExpositionSchema, remove: z.literal(true).optional() }), { op: { label: "opération"  }, volet: { label: "volet" }, remove: { label: "retranché", hint: "Le dernier Test d’Exposition raté ne compte plus" } }),
  /** DPG 34 l.201 */
  weatherWard: nommerChamps(z.strictObject({ op: z.literal('weatherWard'), volet: genreDExpositionSchema.optional() }), { op: { label: "opération" }, volet: { label: 'exposition', hint: 'Absente : au froid comme à la chaleur' } }),
  noBreath: nommerChamps(z.strictObject({ op: z.literal('noBreath') }), { op: { label: "opération"  } }),
  noHunger: nommerChamps(z.strictObject({ op: z.literal('noHunger') }), { op: { label: "opération"  } }),
  /** LDB 10 l.139 */
  subsisterAvecPeu: nommerChamps(z.strictObject({ op: z.literal('subsisterAvecPeu') }), { op: { label: "opération"  } }),
  /** CRB 021 l.618-620 */
  nourriParLeFourrage: nommerChamps(z.strictObject({ op: z.literal('nourriParLeFourrage') }), { op: { label: "opération"  } }),
  /** `gainMultiplie` — passif : chaque gain de l'État `etat` en pose `facteur` fois les pions (`pionsDuGain`), ou, sous `soin`, chaque
   *  regain de Blessures en rend `facteur` fois autant (`applyHealWounds`). RM 48 l.380 ; VDM 02 l.290 */
  gainMultiplie: nommerChamps(z.strictObject({ op: z.literal('gainMultiplie'), etat: ref('etat').optional(), soin: z.literal(true).optional(), facteur: z.number().int().min(2) })
    .refine((o) => (o.etat === undefined) !== (o.soin === undefined), { path: ['etat'], message: 'gainMultiplie : un État ou le soin, l’un des deux.' }), {
    op: { label: 'opération' }, soin: { label: 'Blessures regagnées' }, etat: { label: 'État gagné', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, facteur: { label: 'gain multiplié par' },
  }),
};
