import { z } from 'zod';
import { listeSansCle } from '../liste-sans-cle';
import { nommerChamps } from '../meta';
import { ref, refs } from '../ref';
import { hitLocationSchema } from '../valeurs/armure';
import { genreDExpositionSchema } from '../valeurs/enums';
import { charKeySchema } from '../valeurs/profil';

/** Les payloads STRICTS des ops qui touchent au corps du porteur : ses Localisations, son souffle, sa faim, les intempéries, les
 *  États. Étalés dans `DECLARATIONS_D_OPS`. */
export const DECLARATIONS_DU_CORPS = {
  /** Les États que le porteur ne reçoit pas (`immuniseALEtat`). EERC 008 l.41 ; ZI 47 l.135, l.239 ; AA 40 l.57 */
  conditionWard: nommerChamps(z.strictObject({ op: z.literal('conditionWard'), etats: refs('etat', { min: 1 }) }), { op: { label: "opération" }, etats: { label: "États refusés", texte: { regime: "technique" }, neuve: [''] } }),
  /** Les Localisations que le porteur n'a pas : le coup d'arme qui y tombe rate (`localisationsAbsentes`), ou porte au corps dès ce DR
   *  (`lieuDeLaTouche`). EERC 030 l.39 ; EDOC 084 l.51 ; PDTC 78 l.222 */
  localisationAbsente: nommerChamps(z.strictObject({ op: z.literal('localisationAbsente'), localisations: listeSansCle(z.array(hitLocationSchema).min(1)), auCorpsDes: z.number().int().min(1).optional() }), { op: { label: "opération" }, localisations: { label: "Localisations absentes", neuve: ['tete'] }, auCorpsDes: { label: "au corps dès ce DR", hint: "Absent : tout coup qui y tombe rate" } }),
  /** `retire` : le dernier échec posé se retranche. LDB 18 l.328, l.332 ; SWC 06 l.109 ; TOS 21 l.7 */
  echecDExposition: nommerChamps(z.strictObject({ op: z.literal('echecDExposition'), volet: genreDExpositionSchema, remove: z.literal(true).optional() }), { op: { label: "opération"  }, volet: { label: "volet", neuve: 'froid' }, remove: { label: "retranché", hint: "Le dernier Test d’Exposition raté ne compte plus" } }),
  /** DPG 34 l.201 */
  weatherWard: nommerChamps(z.strictObject({ op: z.literal('weatherWard'), volet: genreDExpositionSchema.optional(), tenue: z.literal(true).optional() }), { tenue: { label: 'le seul malus de qui est mal vêtu', hint: 'Absent : le Test entier est épargné' }, op: { label: "opération" }, volet: { label: 'exposition', hint: 'Absente : au froid comme à la chaleur' } }),
  noBreath: nommerChamps(z.strictObject({ op: z.literal('noBreath') }), { op: { label: "opération"  } }),
  noHunger: nommerChamps(z.strictObject({ op: z.literal('noHunger') }), { op: { label: "opération"  } }),
  /** LDB 10 l.137 */
  subsisterAvecPeu: nommerChamps(z.strictObject({ op: z.literal('subsisterAvecPeu') }), { op: { label: "opération"  } }),
  /** CRB 021 l.618-620 */
  nourriParLeFourrage: nommerChamps(z.strictObject({ op: z.literal('nourriParLeFourrage') }), { op: { label: "opération"  } }),
  /** `gainMultiplie` — passif : chaque gain de l'État `etat` en pose `facteur` fois les pions (`pionsDuGain`), ou, sous `soin`, chaque
   *  regain de Blessures en rend `facteur` fois autant (`applyHealWounds`), ou l'État `blessuresDe` lui en ôte `facteur` fois autant
   *  (`ops/blessures.ts`), ou chaque échec d'Exposition de volet `exposition` inflige `facteur` fois ses effets
   *  (`applyExposureFailure`). RM 48 l.380 ; VDM 11 l.27 ; Lustria 69 l.9 ; EDOC 084 l.42 */
  gainMultiplie: nommerChamps(z.strictObject({ op: z.literal('gainMultiplie'), etat: ref('etat').optional(), soin: z.literal(true).optional(), blessuresDe: ref('etat').optional(), exposition: genreDExpositionSchema.optional(), facteur: z.number().int().min(2) })
    .refine((o) => [o.etat, o.soin, o.blessuresDe, o.exposition].filter((x) => x !== undefined).length === 1, { path: ['etat'], message: 'gainMultiplie : un État gagné, le soin, les Blessures d’un État ou l’Exposition, l’un des quatre.' }), {
    op: { label: 'opération' }, soin: { label: 'Blessures regagnées' }, exposition: { label: 'effets de l’Exposition' }, etat: { label: 'État gagné', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' }, neuve: { id: '' } }, blessuresDe: { label: 'Blessures perdues de l’État', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, facteur: { label: 'gain multiplié par' },
  }),
  /** Passif : la Caractéristique du porteur vaut 0, quoi qui la hausse (`caracteristiqueTenueANul`). EDOC 084 l.20 */
  caracteristiqueNulle: nommerChamps(z.strictObject({ op: z.literal('caracteristiqueNulle'), characteristic: charKeySchema }), { op: { label: "opération" }, characteristic: { label: "caractéristique", neuve: 'dexterite' } }),
  /** Une moitié des coups qui tombent en `de` atteint `vers` (`localisationTouchee`). EDOC 084 l.58 */
  coupsDetournes: nommerChamps(z.strictObject({ op: z.literal('coupsDetournes'), de: hitLocationSchema, vers: hitLocationSchema }), { op: { label: "opération" }, de: { label: "Localisation touchée", neuve: 'corps' }, vers: { label: "atteinte une fois sur deux" } }),
  /** Les séquelles que le porteur ne garde jamais (`poserLesSequelles`). EDOC 084 l.53 */
  sequelleRefusee: nommerChamps(z.strictObject({ op: z.literal('sequelleRefusee'), traumas: refs('trauma', { min: 1 }) }), { op: { label: "opération" }, traumas: { label: "séquelles jamais gardées", texte: { regime: "technique" }, neuve: [''] } }),
};
