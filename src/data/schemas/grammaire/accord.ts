/**
 * Les CLAUSES d'un accord entre factions (`accords.json`, MyEdO/game#7712) : ce qui se dit, le dû, le mariage. Structures du domaine
 * (`structureDuDomaine`) : son catalogue seul les compose.
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { enumNomme } from './valeurs/enums';

const D_UN_ACCORD = { raison: 'une clause d’un accord : seul leur catalogue (`accords.json`) la compose', ticket: 7712 } as const;
/** L'entente d'une partie pour l'autre, telle qu'un accord la demande (`engine/entente.ts`). */
export const scoreDEntente = z.number().int().min(0).max(100);

/** Ce qu'il faut à qui exige un accord au lieu de le proposer. */
export const exigenceSchema = structureDuDomaine(nommerChamps(z.strictObject({ entente: scoreDEntente, rapport: z.number().int().min(1) }), {
  entente: { label: 'Entente demandée', hint: 'Ce que doit penser de l’autre celle à qui l’on demande de payer' },
  rapport: { label: 'Rapport de force', hint: 'Combien de fois plus forte doit être celle qui le demande' },
}), D_UN_ACCORD);

/** Ce que doit la première, et ce qu'il faut à la seconde pour l'exiger. LDB 54 l.86 */
export const redevableSchema = structureDuDomaine(nommerChamps(z.strictObject({
  verse: z.array(enumNomme({ verserEnArgent: 'De l’argent', verserEnHommes: 'Des hommes' })).min(1),
  exige: exigenceSchema.optional(),
}), {
  verse: { label: 'Verse' },
  exige: { label: 'Pour l’exiger', hint: 'Vide : cela ne s’exige pas' },
}), D_UN_ACCORD);

/** Ce que dit celle qui le propose, selon son rang : un rang sans parole ne le propose pas. */
export const direSchema = structureDuDomaine(nommerChamps(z.strictObject({ premiere: z.string().min(1).optional(), seconde: z.string().min(1).optional() }), {
  premiere: { label: 'Dit par la première', hint: 'Celle qui doit, s’il y a un dû ; vide : elle ne le propose pas', texte: { regime: 'designation' } },
  seconde: { label: 'Dit par la seconde', hint: 'Celle à qui l’on doit ; vide : elle ne le propose pas', texte: { regime: 'designation' } },
}), D_UN_ACCORD);

/** Ce que coûte un mariage. MSR 10 l.243 */
export const mariageSchema = structureDuDomaine(nommerChamps(z.strictObject({ dot: z.number().int().min(1) }), {
  dot: { label: 'Dot', hint: 'En semaines de solde' },
}), D_UN_ACCORD);
