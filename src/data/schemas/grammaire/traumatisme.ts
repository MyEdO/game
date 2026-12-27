/** Atteinte et effets propres à une fiche de séquelle sous les règles de blessures du CRB. */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { enumNomme } from './valeurs/enums';
import { passifsDe } from './mecanique/opsRecursives';
import { structureDuDomaine } from './interne/domaine';

// CRB 038 l.144+254-302. La fiche reste commune, les séquelles posées gardent
// leurs propres effets et la partie atteinte même si le régime change ensuite.
export const atteinteSchema = enumNomme({
  doigts: 'Doigts', main: 'Main', orteils: 'Orteils', pied: 'Pied', dents: 'Dents',
  parole: 'Parole', nez: 'Nez', yeux: 'Yeux', oreilles: 'Oreilles', cicatrice: 'Cicatrice visible',
});

export const effetCrbSchema = structureDuDomaine(nommerChamps(z.strictObject({
  atteinte: atteinteSchema.optional(),
  ops: passifsDe().optional(),
  seuilEscalade: z.number().int().positive().optional(),
}), {
  atteinte: { label: 'Atteinte fonctionnelle' },
  ops: { label: 'Effets passifs de remplacement' },
  seuilEscalade: { label: 'Seuil de remplacement du cumul' },
}), {
  raison: 'Seule la fiche de séquelle définit les effets et le seuil qui remplacent ceux de son cumul sous le CRB.',
  ticket: 6164,
});

/** Le Test étendu qui retire un corps étranger. RM 31 l.33 */
export const extractionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  drCible: z.number().int().positive(),
  minutes: z.number().int().positive(),
}), {
  drCible: { label: 'DR à atteindre' },
  minutes: { label: 'Minutes par Test' },
}), { raison: 'l’opération qui retire un corps étranger : seule la séquelle la compose', ticket: 7495 });
