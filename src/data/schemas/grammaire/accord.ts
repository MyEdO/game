/**
 * Les CLAUSES d'un accord entre factions (`accords.json`, MyEdO/game#7712) : ce qui se dit, le dû, le mariage.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { enumNomme } from './valeurs/enums';

/** L'entente d'une partie pour l'autre, telle qu'un accord la demande (`engine/entente.ts`). */
export const scoreDEntente = z.number().int().min(0).max(100);

/** Ce qu'il faut à qui exige un accord au lieu de le proposer. */
export const exigenceSchema = nommerChamps(z.strictObject({ entente: scoreDEntente, rapport: z.number().int().min(1) }), {
  entente: { label: 'Entente demandée', hint: 'Ce que doit penser de l’autre celle à qui l’on demande de payer' },
  rapport: { label: 'Rapport de force', hint: 'Combien de fois plus forte doit être celle qui le demande' },
});

/** Ce que doit la première, et ce qu'il faut à la seconde pour l'exiger. LDB 54 l.86 */
export const redevableSchema = nommerChamps(z.strictObject({
  verse: z.array(enumNomme({ verserEnArgent: 'De l’argent', verserEnHommes: 'Des hommes' })).min(1),
  exige: exigenceSchema.optional(),
}), {
  verse: { label: 'Verse' },
  exige: { label: 'Pour l’exiger', hint: 'Vide : cela ne s’exige pas' },
});

/** Ce que dit celle qui le propose, selon son rang : un rang sans parole ne le propose pas. */
export const direSchema = nommerChamps(z.strictObject({ premiere: z.string().min(1).optional(), seconde: z.string().min(1).optional() }), {
  premiere: { label: 'Dit par la première', hint: 'Celle qui doit, s’il y a un dû ; vide : elle ne le propose pas', texte: { regime: 'designation' } },
  seconde: { label: 'Dit par la seconde', hint: 'Celle à qui l’on doit ; vide : elle ne le propose pas', texte: { regime: 'designation' } },
});

/** Ce que coûte un mariage. MSR 80 l.73 */
export const mariageSchema = nommerChamps(z.strictObject({ dot: z.number().int().min(1) }), {
  dot: { label: 'Dot', hint: 'En semaines de solde' },
});
