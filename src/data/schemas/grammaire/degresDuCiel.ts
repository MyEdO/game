/**
 * Les DEGRÉS du ciel que la mer tire à part (`weather.json › precipitations[]`, `visibilites[]`, `vents[]`), ce que tout degré ajoute
 * aux Tests, et ce qui décale les dés d'une table de météo. Une seule collection pour la terre et la mer (#6655).
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { idPropre, ref, refOuSpec } from './ref';
import { circonstanceDuVentSchema, META_DE_LA_CIRCONSTANCE } from './valeurs/circonstances';
import { sourceRefSchema } from './valeurs/source';
import { axeDuCielSchema, parSaison, windAspectSchema } from './valeurs/meteo';

/** Ce qu'un degré du ciel ajoute aux Tests, sa première rangée qui les désigne : des Compétences, les Tests physiques
 *  (`physicalTestChars`), ou tous. EDOC 052 l.33 ; MDG 63 l.28-41 */
const modSchema = nommerChamps(z.strictObject({
  skills: z.array(refOuSpec('skill')).min(1).optional(),
  physiques: z.literal(true).optional(),
  mod: z.number(),
}).refine((m) => !(m.skills && m.physiques), { message: 'une rangée de modificateur désigne des Compétences ou les Tests physiques, pas les deux.' }), {
  skills: { label: 'Compétences', hint: 'Absentes, avec les Tests physiques : tous les autres Tests' },
  physiques: { label: 'Tests physiques' },
  mod: { label: 'Modificateur' },
});
export const modsDuDegre = z.array(modSchema).min(1);
export const META_DES_MODS = { label: 'Modificateurs des Tests', hint: 'La première rangée qui désigne le Test s’y ajoute' };
export const META_DE_LA_TEMPETE = { label: 'Tempête', hint: 'Le Sort qui révèle les tempêtes la nomme' };

const celluleDuVent = nommerChamps(z.strictObject({
  pctSail: z.number().optional(),
  pctOther: z.number().optional(),
  encalmine: z.boolean().optional(),
  affaler: z.boolean().optional(),
  virement: z.boolean().optional(),
}), {
  pctSail: { label: 'Vitesse à la voile (%)' },
  pctOther: { label: 'Autres vitesses (%)' },
  encalmine: { label: 'Encalminé' },
  affaler: { label: 'Amener les voiles' },
  virement: { label: 'Virement' },
});
const effetDuVent = z.record(windAspectSchema, celluleDuVent);

/** MDG 63 l.24-41 */
export const precipitationSchema = nommerChamps(z.strictObject({
  id: idPropre('precipitation'),
  label: z.string().min(1),
  mods: modsDuDegre.optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  mods: META_DES_MODS,
  source: { label: 'Source' },
});

/** MDG 63 l.67-83 */
export const visibiliteSchema = nommerChamps(z.strictObject({
  id: idPropre('visibilite'),
  label: z.string().min(1),
  drPenalty: z.number().optional(),
  beyondM: z.number().optional(),
  /** VDM 47 l.23 */
  circonstance: circonstanceDuVentSchema,
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  drPenalty: { label: 'Pénalité de DR' },
  beyondM: { label: 'Au-delà de la portée (m)' },
  circonstance: META_DE_LA_CIRCONSTANCE,
  source: { label: 'Source' },
});

/** MDG 63 l.85-122 ; MDG 56 l.53-71 */
export const forceDeVentSchema = nommerChamps(z.strictObject({
  id: idPropre('forceDeVent'),
  label: z.string().min(1),
  /** HEPG 46 l.121 */
  tempete: z.literal(true).optional(),
  /** VDM 47 l.23 */
  circonstance: circonstanceDuVentSchema,
  attaque: ref('regle').optional(),
  effet: effetDuVent,
  effetClinfoc: effetDuVent,
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  tempete: META_DE_LA_TEMPETE,
  circonstance: META_DE_LA_CIRCONSTANCE,
  attaque: { label: 'Règle d’attaque' },
  effet: { label: 'Effet du vent' },
  effetClinfoc: { label: 'Effet du vent (clinfoc)' },
  source: { label: 'Source' },
});

/** Ce qui décale les dés d'une table de météo. MDG 63 l.5-7 */
export const decalagesSchema = nommerChamps(z.strictObject({
  saison: parSaison(z.number()),
  merChaude: z.partialRecord(axeDuCielSchema, z.number()),
}), {
  saison: { label: 'Saison du calendrier', hint: 'Ajouté à chaque dé de la table' },
  merChaude: { label: 'Mer plus chaude', hint: 'Ajouté au dé de ces axes sur une mer que sa région dit chaude' },
});
