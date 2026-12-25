/**
 * Les CLAUSES d'un accord entre factions (`accords.json`, MyEdO/game#7712) : le dû, le mariage, le fief. Structures du domaine
 * (`structureDuDomaine`) : son catalogue seul les compose.
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { enumNomme } from './valeurs';

const D_UN_ACCORD = { raison: 'une clause d’un accord : seul leur catalogue (`accords.json`) la compose', ticket: 7712 } as const;
/** L'entente d'une partie pour l'autre, telle qu'un accord la demande (`engine/entente.ts`). */
export const scoreDEntente = z.number().int().min(0).max(100);

/** Ce que doit la redevable, et de qui on peut le demander. LDB 54 l.86 */
export const redevableSchema = structureDuDomaine(nommerChamps(z.strictObject({
  entente: scoreDEntente,
  verse: z.array(enumNomme({ verserEnArgent: 'De l’argent', verserEnHommes: 'Des hommes' })).min(1),
  rapport: z.number().int().min(1),
}), {
  entente: { label: 'Entente demandée', hint: 'Ce que doit penser de l’autre celle à qui l’on demande de payer' },
  verse: { label: 'Verse' },
  rapport: { label: 'Rapport de force', hint: 'Combien de fois plus forte doit être celle qui le demande' },
}), D_UN_ACCORD);

/** Ce que coûte un mariage. MSR 10 l.243 */
export const mariageSchema = structureDuDomaine(nommerChamps(z.strictObject({ dot: z.number().int().min(1) }), {
  dot: { label: 'Dot', hint: 'En semaines de solde' },
}), D_UN_ACCORD);

/** Ce qu'un vassal doit avoir fait pour qu'on lui remette un lieu. LDB 54 l.84 */
export const fiefSchema = structureDuDomaine(nommerChamps(z.strictObject({ versements: z.number().int().min(1), entente: scoreDEntente }), {
  versements: { label: 'Versements', hint: 'Combien de fois le vassal doit avoir versé son dû' },
  entente: { label: 'Entente demandée' },
}), D_UN_ACCORD);
