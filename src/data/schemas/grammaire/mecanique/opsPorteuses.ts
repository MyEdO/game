import { z } from 'zod';
import { nommerChamps } from '../meta';
import { enumNomme } from '../valeurs/enums';
import { plageSchema } from '../valeurs/plages';
import { deDeTirageSchema } from '../valeurs/des';
import { formulaSchema } from '../valeurs/formules';
import { listeSansCle } from '../liste-sans-cle';
import { marquerProduit } from '../interne/produits';
import { messageDeFormes } from '../formes';
import { nomDOpRollTable, nombreOuPecheSchema, brancheDeRollTable, diagnosticsDeCharge, REGIMES_DES_LISTES } from './valeursDOp';
import { drAjouteSchema, exigerLaCouvertureDuDe, tableDeTirageReferencee } from './renvoisDesOps';
import { gameOpSchema } from './declarationsRecursives';

/** L'op `rollTable`, ses rangées en ligne d'ops `opDeRangee`. */
export const rollTableDe = <O,>(opDeRangee: z.ZodType<O>) => z.union([
    marquerProduit(nommerChamps(z.strictObject({
      ...nomDOpRollTable,
      die: deDeTirageSchema,
      mod: nombreOuPecheSchema.optional(),
      drAjoute: drAjouteSchema.optional(),
      extraRollsPerStep: z.number().optional(),
      entries: z.array(marquerProduit(nommerChamps(z.strictObject({ ...plageSchema.shape, ops: executeesDe(opDeRangee) }), { min: { label: "minimum" }, max: { label: "maximum" }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'rollTable.entries[]')),
    }).superRefine(exigerLaCouvertureDuDe), { op: { label: "opération"  }, die: { label: "dé de tirage" , texte: { regime: "technique"} }, mod: { label: "modificateur" }, drAjoute: { label: "DR ajouté au dé" }, extraRollsPerStep: { label: "jets supplémentaires par cran" }, entries: { label: "rangées" } }), 'declarationsDOpsRecursives', 'rollTable.inline'),
    tableDeTirageReferencee,
  ], {
    error: (iss) => brancheDeRollTable(iss.input) === undefined
      ? 'table EXCLUSIVE : « entries » (rangées inline) OU « table » (tables.json) — exactement une des deux.'
      : messageDeFormes(iss),
  }).register(diagnosticsDeCharge, { branche: brancheDeRollTable });

/** L'op `delayed`, ses ops différées `opsDifferees`, programmées en feuille de scène (`scheduleDelayedOps`) ; `interruptible` : ce qui
 *  les perd (`ScheduledEffect.interruptible`), `soin`, un combat, une Blessure ou un départ, du lanceur ou de la cible, ou
 *  `priere`, un combat, un départ, ou une Blessure, une autre Action ou l'incapacité d'agir du seul lanceur. LDB 43 l.20, l.97 */
export const delayedDe = <O,>(opsDifferees: z.ZodType<O>) => marquerProduit(nommerChamps(z.strictObject({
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

/** Liste d'ops EXÉCUTÉE (`applyOps`, ou un interprète restreint : `appliquerLesOpsDeNaissance`, `applyOnFailInline`) : `auTotal` y
 *  marque, sous `applyOps`, les modificateurs de Caractéristique qu'elle porte (#3060). */
export function executeesDe(): z.ZodArray<typeof gameOpSchema>;

export function executeesDe<S extends z.ZodType>(op: S): z.ZodArray<S>;

export function executeesDe(op: z.ZodType = gameOpSchema): z.ZodArray<z.ZodType> {
  const liste = listeSansCle(z.array(op));
  REGIMES_DES_LISTES.set(liste, 'executee');
  return liste;
}
