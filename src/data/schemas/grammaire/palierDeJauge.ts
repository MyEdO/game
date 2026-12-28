/** Le palier d'une jauge (`jauges.json`, `palierDeLaJauge` de `src/engine/jauges.ts`) et ses effets passifs. MDG 14 l.187-202 */
import { z } from 'zod';
import { attitudeSchema } from './faction';
import { structureDuDomaine } from './interne/domaine';
import { listeSansCle } from './liste-sans-cle';
import { passifsDe } from './mecanique/opsRecursives';
import { metaDesChamps, nommerChamps } from './meta';
import { champAdapteDe, META_ADAPTE_DE, META_PROSE, proseAdressable, refineAdapteDe } from './prose';
import { ref } from './ref';
import { enumNomme } from './valeurs/enums';
import { plageOuverteSchema } from './valeurs/plages';
import { sourceRefSchema } from './valeurs/source';

/** MDG 14 l.188-189, l.192, l.199-200 */
const passifsDuRoleSchema = structureDuDomaine(nommerChamps(z.strictObject({ role: ref('crewRole'), passive: passifsDe() }), {
  role: { label: 'Rôle à bord' },
  passive: { label: 'Effets passifs' },
}), { raison: 'les effets d’un palier sur le titulaire d’un rôle : seul le catalogue des jauges (`jauges.json`) déclare des paliers', ticket: 7488 });

/** HEPG 16 l.56-74 */
const passifsDeLAgeSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...plageOuverteSchema.shape, passive: passifsDe() }), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  passive: { label: 'Effets passifs' },
}), { raison: 'les effets d’un palier selon l’âge du porteur : seul le catalogue des jauges (`jauges.json`) déclare des paliers', ticket: 7492 });

/** Ce que fait un chef à ce palier de sa loyauté, ou de son estime d'une compagnie (`noyau/chefs.ts`). AA 04 l.32 ; MyEdO/game#7711 */
export const conduiteDeChefSchema = enumNomme({
  rentreDansLeRang: 'Relevé de son poste, il rentre dans le rang',
  seVend: 'Se laisse débaucher',
  changeDeCamp: 'Se laisse débaucher, et change de camp à la fin du tour',
  donneDesHommes: 'Donne des hommes à qui l’appelle',
  nObeitPlus: 'Ses hommes n’obéissent plus à cette compagnie',
});
export type ConduiteDeChef = z.output<typeof conduiteDeChefSchema>;

/** Ce que la guerre fait d'un lieu à ce palier du pays qui l'entoure (`noyau/paysDuLieu.ts`). MSRC 13 l.52-60 ; EERC 107 l.13 ; MyEdO/game#7713 */
export const effetsDuPaysSchema = structureDuDomaine(nommerChamps(z.strictObject({
  richesse: z.number().int().min(0),
  habitants: z.number().int().min(0).max(100),
  price: z.number().int().min(0),
}), {
  richesse: { label: 'Richesse perdue', hint: 'En indices ; elle garde au moins 1' },
  habitants: { label: 'Habitants restés', hint: 'En pour cent : ils paient l’impôt et donnent des recrues, les autres se réfugient ailleurs' },
  price: { label: 'Hausse des prix d’achat', hint: 'En pour cent' },
}), { raison: 'ce que la guerre fait d’un lieu : seul le palier d’une jauge de pays le dit', ticket: 7713 });
export type EffetsDuPays = z.output<typeof effetsDuPaysSchema>;

export const palierDeJaugeSchema = structureDuDomaine(nommerChamps(proseAdressable(z.strictObject({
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
}), { raison: 'l’effet passif d’une jauge selon son score : seul le catalogue des jauges (`jauges.json`) déclare des paliers', ticket: 7488 });
