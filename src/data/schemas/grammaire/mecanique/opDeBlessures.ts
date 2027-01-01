import { z } from 'zod';
import { nommerChamps } from '../meta';
import { ref, refs } from '../ref';
import { CIBLE_D_APPARTENANCE } from '../sousListes';
import { hitLocationSchema } from '../valeurs/armure';
import { formulaSchema } from '../valeurs/formules';
import { perSLSchema } from '../valeurs/plages';
import { apFromSchema, armourBypassSchema } from './valeursDOp';

/** L'op `wounds` : la perte de Blessures, ce qu'elle ignore et la Localisation qu'elle touche. */
export const opDeBlessuresSchema = nommerChamps(z.strictObject({
  op: z.literal('wounds'),
  amount: formulaSchema,
  parDR: perSLSchema.optional(),
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
  ignoreTB: z.boolean().optional(),
  ignoreAP: z.boolean().optional(),
  bypassArmour: armourBypassSchema.optional(),
  apFrom: apFromSchema.optional(),
  /** La Localisation touchée, que l'op nomme. LSS 38 l.23, l.98-100 */
  localisation: hitLocationSchema.optional(),
  /** La Localisation touchée se tire au d100 (`hitLocationByShape`). LDB 13 l.137-145 ; Lustria 83 l.115 */
  localisationAuHasard: z.literal(true).optional(),
  min: z.number().optional(),
  extraAP: z.number().optional(),
  weaponHit: z.boolean().optional(),
  /** La touche est un Projectile magique du Sort qui joue l'op : ses Dégâts reçoivent DR et Bonus de Force Mentale, et se réduisent des PA et du BE. LDB 46 l.104 ; VDM 63 l.267 */
  projectile: z.literal(true).optional(),
  /** La perte qui mène à 0 Blessure ouvre la Blessure critique, et non la seule perte au-delà. CRB 042 l.41 */
  critiqueAZero: z.boolean().optional(),
  /** CRB 042 l.53 */
  jusquAZero: z.boolean().optional(),
  /** LDB 85 l.174 ; ADE II 21 l.364 ; HEPG 09 l.82 */
  typeDeDegats: ref('damageType').optional(),
  /** Des Dégâts qui ignorent le Bonus d'Endurance (`estUnDegat`). LDB 43 l.107, l.115 ; CRB 067 l.288 */
  enDegats: z.literal(true).optional(),
  /** Rien ne touche la Localisation nommée si la cible y a perdu le membre, prothèse ou non. LRCC 23 l.173 */
  epargneLeMembrePerdu: z.literal(true).optional(),
}).refine((o) => !(o.enDegats && o.ignoreTB === false), { path: ['enDegats'], message: 'Une op qui déduit le Bonus d’Endurance est déjà un Dégât.' })
  .refine((o) => !o.epargneLeMembrePerdu || o.localisation !== undefined, { path: ['localisation'], message: 'Le membre perdu qu’une touche épargne est à une Localisation nommée.' })
  .refine((o) => [o.localisationAuHasard, o.localisation, o.apFrom].filter((x) => x !== undefined).length <= 1, { path: ['localisation'], message: 'Une seule Localisation : nommée, tirée au hasard, ou celle dont on lit les PA.' })
  .refine((o) => !o.projectile || [o.weaponHit, o.apFrom, o.parDR, o.min, o.extraAP, o.critiqueAZero, o.jusquAZero, o.typeDeDegats, o.enDegats].every((x) => x === undefined), { path: ['projectile'], message: 'Un Projectile magique ne porte que ses Dégâts, ce qu’il ignore, sa Localisation et ses Groupes.' }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 5 }, parDR: { label: "par DR" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, ignoreTB: { label: "ignore le Bonus d’Endurance" }, ignoreAP: { label: "ignore les PA" }, bypassArmour: { label: "armure percée" }, apFrom: { label: "PA lus à" }, localisation: { label: "Localisation touchée" }, localisationAuHasard: { label: "Localisation tirée au hasard" }, min: { label: "minimum" }, extraAP: { label: "PA additionnels" }, weaponHit: { label: "coup d’arme" }, projectile: { label: "Projectile magique", hint: "DR et Bonus de Force Mentale s’ajoutent aux Dégâts, que l’Endurance et les PA réduisent" }, critiqueAZero: { label: "Critique dès 0 Blessure", hint: "La perte qui mène à 0 Blessure ouvre la Blessure critique" }, jusquAZero: { label: "s’arrête à 0 Blessure" }, typeDeDegats: { label: "Type de Dégâts", hint: "L’armure qui résiste à ce Type ou l’atténue en tient compte" }, enDegats: { label: "Dégâts qui ignorent le BE", hint: "Un Martyr les reçoit à la place de la cible" }, epargneLeMembrePerdu: { label: "épargne le membre perdu", hint: "Une prothèse n’en souffre pas" } });
