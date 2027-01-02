/** Le palier d'une jauge (`jauges.json`, `palierDeLaJauge` de `src/engine/jauges.ts`) et ses effets passifs. MDG 74 l.56-71 */
import { z } from 'zod';
import { attitudeSchema } from './faction';
import { listeSansCle } from './liste-sans-cle';
import { passifsDe } from './mecanique/declarationsRecursives';
import { metaDesChamps, nommerChamps } from './meta';
import { champAdapteDe, META_ADAPTE_DE, META_PROSE, proseAdressable, refineAdapteDe } from './prose';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';
import { plageOuverteSchema } from './valeurs/plages';
import { sourceRefSchema } from './valeurs/source';

/** MDG 74 l.57-58, l.61, l.68-69 */
const passifsDuRoleSchema = nommerChamps(z.strictObject({ role: ref('crewRole'), passive: passifsDe() }), {
  role: { label: 'Rôle à bord' },
  passive: { label: 'Effets passifs' },
});

/** HEPG 16 l.56-74 */
const passifsDeLAgeSchema = nommerChamps(z.strictObject({ ...plageOuverteSchema.shape, passive: passifsDe() }), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  passive: { label: 'Effets passifs' },
});

/** Ce que fait un chef à ce palier de sa loyauté, ou de son estime d'une compagnie (`noyau/chefs.ts`). AA 19 l.11 ; MyEdO/game#7711 */
export const conduiteDeChefSchema = enumNomme({
  rentreDansLeRang: 'Relevé de son poste, il rentre dans le rang',
  seVend: 'Se laisse débaucher',
  changeDeCamp: 'Se laisse débaucher, et change de camp à la fin du tour',
  donneDesHommes: 'Donne des hommes à qui l’appelle',
  nObeitPlus: 'Ses hommes n’obéissent plus à cette compagnie',
});
export type ConduiteDeChef = z.output<typeof conduiteDeChefSchema>;

/** Ce que la guerre fait d'un lieu à ce palier du pays qui l'entoure (`noyau/paysDuLieu.ts`). MSRC 40 l.49-57 ; EERC 107 l.13 ; MyEdO/game#7713 */
export const effetsDuPaysSchema = nommerChamps(z.strictObject({
  richesse: z.number().int().min(0),
  habitants: z.number().int().min(0).max(100),
  price: z.number().int().min(0),
}), {
  richesse: { label: 'Richesse perdue', hint: 'En indices ; elle garde au moins 1' },
  habitants: { label: 'Habitants restés', hint: 'En pour cent : ils paient l’impôt et donnent des recrues, les autres se réfugient ailleurs' },
  price: { label: 'Hausse des prix d’achat', hint: 'En pour cent' },
});
export type EffetsDuPays = z.output<typeof effetsDuPaysSchema>;

/** L’effet passif d’une jauge selon son score. */
export const palierDeJaugeSchema = nommerChamps(proseAdressable(z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string().min(1),
  label: z.string().min(1),
  passive: passifsDe().optional(),
  parRole: listeSansCle(z.array(passifsDuRoleSchema).min(1)).optional(),
  parAge: listeSansCle(z.array(passifsDeLAgeSchema).min(2)).optional(),
  conduite: conduiteDeChefSchema.optional(),
  attitude: attitudeSchema.optional(),
  pays: effetsDuPaysSchema.optional(),
  source: sourceRefSchema.optional(),
  ...champAdapteDe(),
}), { type: 'jauges', exigeProse: true }).superRefine((p, ctx) => {
  refineAdapteDe(p, ctx);
  if (!p.source && !p.adapteDe) ctx.addIssue({ code: 'custom', path: ['source'], message: 'Un palier cite sa source, ou le passage dont son texte est adapté.' });
}), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  ...META_PROSE,
  passive: { label: 'Effets passifs' },
  parRole: { label: 'Effets passifs du titulaire d’un rôle' },
  parAge: { label: 'Effets passifs selon l’âge' },
  conduite: { label: 'Conduite du chef' },
  attitude: { label: 'Attitude entre factions' },
  pays: { label: 'Ce que la guerre fait du lieu' },
  source: { label: 'Source' },
  ...META_ADAPTE_DE,
});
