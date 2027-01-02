/** Les casques d'Archives III : la visière que porte une Qualité (`qualities.json`), et ce que le modèle d'un casque apporte
 *  (`trappings.json`, objets d'un projet). ADE3 25 l.34 ; ADE3 27 l.5-34 */
import { z } from 'zod';
import { champsDAcces, META_DE_L_ACCES, refuserLAccesMuet } from './acces';
import { nommerChamps } from './meta';
import { ref, refOuSpec, refs } from './ref';
import { penaliteDePortSchema } from './reference';
import { difficultySchema } from './valeurs/difficulte';
import { maisonSchema } from './valeurs/source';

/** Ce que gagne et ce que coûte une pièce visière ouverte. ADE3 25 l.34 */
export const visiereSchema = nommerChamps(z.strictObject({
  qualities: refs('quality'),
  penalitesDePort: z.array(penaliteDePortSchema).min(1),
}), {
  qualities: { label: 'Qualités gagnées visière ouverte' },
  penalitesDePort: { label: 'Pénalités de port visière ouverte', hint: 'À la place de celles de la pièce pour les mêmes Compétences' },
});

/** Ce que demande à un héros le déblocage du mécanisme d'un casque. ADE3 27 l.28 */
const deblocageDuMecanismeSchema = nommerChamps(z.strictObject({ metier: refOuSpec('skill'), difficulty: difficultySchema, minutes: z.int().min(1), maison: maisonSchema.optional(), ...champsDAcces })
  .superRefine((d, ctx) => refuserLAccesMuet(d, ctx, 'un déblocage')), {
  metier: { label: 'Métier' }, difficulty: { label: 'Difficulté' }, minutes: { label: 'Minutes du Test' }, maison: { label: 'Arbitrage maison' }, ...META_DE_L_ACCES,
});

/** Le dé que tire chaque PA qu'un casque va perdre. ADE3 27 l.21-28 */
const usureDuModeleSchema = nommerChamps(z.strictObject({ table: ref('table', undefined, 'tiree'), deblocage: deblocageDuMecanismeSchema }), {
  table: { label: 'Table' }, deblocage: { label: 'Déblocage du mécanisme' },
});

/** Ce que le modèle d'un casque apporte à son porteur, visière fermée : des PA contre un tir venu de face, des Blessures en
 *  moins sur un Critique à ses Localisations, ou le dé que tire chaque PA qu'il va perdre. ADE3 27 l.5-34 */
export const avantagesDuModeleSchema = nommerChamps(z.strictObject({
  paDeFaceAuTir: z.int().min(1).optional(),
  blessuresDeCritiqueEnMoins: z.int().min(1).optional(),
  usure: usureDuModeleSchema.optional(),
}), {
  paDeFaceAuTir: { label: 'PA de plus contre un tir de face' },
  blessuresDeCritiqueEnMoins: { label: 'Blessures en moins sur un Critique' },
  usure: { label: 'Dé d’usure', hint: 'Tiré à chaque PA que la pièce va perdre' },
});
