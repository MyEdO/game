/**
 * CE QU'UN LIEU BÂTIT (MyEdO/game#6075) : ce qu'une sorte d'établissement coûte à qui tient le lieu, le temps de son chantier, où elle se
 * bâtit, ce qu'elle sert, et ce qu'elle fait au lieu une fois debout (`engine/constructions.ts`).
 */
import { z } from 'zod';
import { posteDuLieuSchema } from './effectif';
import { themesPesesSchema } from './gouvernement';
import { facteurDuneJaugeDeLieuSchema } from './jauge';
import { tailleDuLieuSchema } from './lieu';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { moneySchema } from './valeurs/monnaie';
import { maisonSchema, sourceRefSchema } from './valeurs/source';

/** Les hommes que lève une construction, à pourvoir au poste. */
const hommesLevesSchema = nommerChamps(z.strictObject({ poste: posteDuLieuSchema, count: z.number().int().min(1) }), {
  poste: { label: 'Poste' },
  count: { label: 'Hommes' },
});

export const constructionSchema = nommerChamps(z.strictObject({
  price: moneySchema.optional(),
  jours: z.number().int().min(1),
  taille: tailleDuLieuSchema.optional(),
  fleuve: z.literal(true).optional(),
  exige: refs('serviceDeLieu', { min: 1 }).optional(),
  themes: themesPesesSchema,
  clos: z.literal(true).optional(),
  puissance: z.number().int().min(1).optional(),
  revenu: z.number().int().refine((n) => n !== 0, { error: 'Un revenu nul ne s’écrit pas.' }).optional(),
  produit: ref('cargo', undefined, 'terre').optional(),
  vivres: z.number().int().min(1).optional(),
  humeur: facteurDuneJaugeDeLieuSchema.optional(),
  hommes: hommesLevesSchema.optional(),
  source: sourceRefSchema,
  maison: maisonSchema,
}).refine((c) => c.clos || c.puissance || c.revenu || c.produit || c.vivres || c.humeur || c.hommes, { error: 'Une construction fait quelque chose au lieu : écrivez au moins un effet.' }), {
  price: { label: 'Coût', hint: 'Absent : celui de son premier niveau' },
  jours: { label: 'Jours de chantier' },
  taille: { label: 'Taille au moins', hint: 'Absente : partout' },
  fleuve: { label: 'Au bord d’un fleuve' },
  exige: { label: 'Exige sur place', hint: 'L’un de ces établissements' },
  themes: { label: 'Ce qu’elle sert ou dessert' },
  clos: { label: 'Clôt le lieu' },
  puissance: { label: 'Puissance au siège', hint: 'Elle se bâtit derrière une enceinte' },
  revenu: { label: 'Revenu par jour', hint: 'En sous de cuivre ; négatif, elle coûte' },
  produit: { label: 'Cargaison produite' },
  vivres: { label: 'Jours de vivres de plus' },
  humeur: { label: 'Sur l’humeur des habitants', hint: 'Une fois, le chantier fini' },
  hommes: { label: 'Hommes à pourvoir', hint: 'Une fois, le chantier fini' },
  source: { label: 'source' },
  maison: { label: 'arbitrage maison' },
});

export type Construction = z.output<typeof constructionSchema>;
