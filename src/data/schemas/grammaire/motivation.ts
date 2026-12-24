/**
 * LA MOTIVATION (MyEdO/game#7318) : l'acte où le jeu la reconnaît (`motivations.json`) et ce qu'il rend (la règle
 * `motivation` de `regles.json`). LDB 05 l.431-443 ; LDB 17 l.79-83
 */
import { z } from 'zod';
import { DECLENCHEURS_DE_L_ISSUE_D_UN_TEST } from '../../../engine/flowCore';
import { structureDuDomaine } from './interne/domaine';
import { champsDuTestVise, controlerLeTestVise, effectTriggerSchema, META_DU_TEST_VISE } from './mecanique';
import { nommerChamps } from './meta';
import { maisonSchema, periodeDHorlogeSchema } from './valeurs';

/** Le Test que l'acte exige : ce qu'il teste, son contexte, sa menace. */
const testDeLActeSchema = structureDuDomaine(nommerChamps(z.strictObject(champsDuTestVise).superRefine(controlerLeTestVise), META_DU_TEST_VISE), {
  raison: 'le Test visé d’un acte de Motivation ; le Talent, son autre porteur, l’étend de ses propres champs', ticket: 7318,
});

/** Un acte est un événement du porteur, borné au Test qu'il nomme (`test`) ; `parLieu` : le même acte compte à nouveau
 *  dans un autre lieu. LDB 17 l.81-83 */
export const acteDeMotivationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  trigger: effectTriggerSchema,
  test: testDeLActeSchema.optional(),
  parLieu: z.literal(true).optional(),
  maison: maisonSchema.optional(),
}).superRefine(({ trigger, test }, ctx) => {
  if (test && !(DECLENCHEURS_DE_L_ISSUE_D_UN_TEST as readonly string[]).includes(trigger))
    ctx.addIssue({ code: 'custom', path: ['test'], message: 'Seule l’issue d’un Test nomme le Test visé.' });
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  label: { label: 'Libellé', texte: { regime: 'designation' } },
  trigger: { label: 'Déclenchement', hint: 'Ce que fait ou vit le héros' },
  test: { label: 'Test', hint: 'Le Test que l’acte exige ; absent, tout Test' },
  parLieu: { label: 'Par lieu', hint: 'Le même acte compte à nouveau dans un autre lieu' },
  maison: { label: 'Arbitrage maison' },
}), { raison: 'l’acte où le jeu reconnaît une Motivation : seul le catalogue des Motivations en porte', ticket: 7318 });

/** La Détermination que rend un acte où le héros suit sa Motivation, et la période où le même acte ne paie qu'une fois.
 *  LDB 17 l.81-83 */
export const gainDActeReconnuSchema = structureDuDomaine(nommerChamps(z.strictObject({ determination: z.number().int().min(1), uneFoisPar: periodeDHorlogeSchema }), {
  determination: { label: 'Points de Détermination' },
  uneFoisPar: { label: 'Une fois par', hint: 'Le même acte ne paie qu’une fois dans la période' },
}), { raison: 'ce que rend un acte de Motivation, chiffré par sa seule règle', ticket: 7318 });

/** Ce que le joueur peut prendre de plus à un acte d'une Motivation ruineuse, et ce qu'il paie. GMB 30 l.129-131 */
export const echangeDActeRuineuxSchema = structureDuDomaine(nommerChamps(z.strictObject({ determination: z.number().int().min(1), corruption: z.number().int().min(1) }), {
  determination: { label: 'Points de Détermination' },
  corruption: { label: 'Points de Corruption' },
}), { raison: 'l’échange d’un acte de Motivation ruineuse, chiffré par la seule règle de la Motivation', ticket: 7495 });
