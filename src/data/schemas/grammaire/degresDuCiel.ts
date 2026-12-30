/**
 * Les DEGRÉS du ciel que la mer tire à part (`weather.json › precipitations[]`, `visibilites[]`, `vents[]`), ce que tout degré ajoute
 * aux Tests, et ce qui décale les dés d'une table de météo. Une seule collection pour la terre et la mer (#6655).
 *
 * Structures du domaine (`structureDuDomaine`) : seul `weather.json` les compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { idPropre, ref, refOuSpec } from './ref';
import { sourceRefSchema } from './valeurs/source';
import { axeDuCielSchema, parSaison, windAspectSchema } from './valeurs/meteo';
import { structureDuDomaine } from './interne/domaine';

/** Ce qu'un degré du ciel ajoute aux Tests, sa première rangée qui les désigne : des Compétences, les Tests physiques
 *  (`physicalTestChars`), ou tous. EDOC 08 l.82 ; MDG 13 l.187-200 */
const modSchema = structureDuDomaine(nommerChamps(z.strictObject({
  skills: z.array(refOuSpec('skill')).min(1).optional(),
  physiques: z.literal(true).optional(),
  mod: z.number(),
}).refine((m) => !(m.skills && m.physiques), { message: 'une rangée de modificateur désigne des Compétences ou les Tests physiques, pas les deux.' }), {
  skills: { label: 'Compétences', hint: 'Absentes, avec les Tests physiques : tous les autres Tests' },
  physiques: { label: 'Tests physiques' },
  mod: { label: 'Modificateur' },
}), {
  raison: 'un modificateur de Tests d’un degré du ciel, un temps comme des précipitations : seul `weather.json` les compose',
  ticket: 6655,
});
export const modsDuDegre = z.array(modSchema).min(1);
export const META_DES_MODS = { label: 'Modificateurs des Tests', hint: 'La première rangée qui désigne le Test s’y ajoute' };
export const META_DE_LA_TEMPETE = { label: 'Tempête', hint: 'Le Sort qui révèle les tempêtes la nomme' };

const celluleDuVent = structureDuDomaine(nommerChamps(z.strictObject({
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
}), {
  raison: 'ce qu’une force de vent fait à un navire sous un vent relatif, que seule la force de vent compose',
  ticket: 6655,
});
const effetDuVent = z.record(windAspectSchema, celluleDuVent);

/** MDG 13 l.183-200 */
export const precipitationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: idPropre('precipitation'),
  label: z.string().min(1),
  mods: modsDuDegre.optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  mods: META_DES_MODS,
  source: { label: 'Source' },
}), {
  raison: 'un degré de précipitations, que seul `weather.json` compose',
  ticket: 6655,
});

/** MDG 13 l.226-242 */
export const visibiliteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: idPropre('visibilite'),
  label: z.string().min(1),
  drPenalty: z.number().optional(),
  beyondM: z.number().optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  drPenalty: { label: 'Pénalité de DR' },
  beyondM: { label: 'Au-delà de la portée (m)' },
  source: { label: 'Source' },
}), {
  raison: 'un degré de visibilité, que seul `weather.json` compose',
  ticket: 6655,
});

/** MDG 13 l.245-285 ; MDG 12 l.248-266 */
export const forceDeVentSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: idPropre('forceDeVent'),
  label: z.string().min(1),
  /** HEPG 46 l.121 */
  tempete: z.literal(true).optional(),
  attaque: ref('regle').optional(),
  effet: effetDuVent,
  effetClinfoc: effetDuVent,
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  tempete: META_DE_LA_TEMPETE,
  attaque: { label: 'Règle d’attaque' },
  effet: { label: 'Effet du vent' },
  effetClinfoc: { label: 'Effet du vent (clinfoc)' },
  source: { label: 'Source' },
}), {
  raison: 'une force de vent, que seul `weather.json` compose',
  ticket: 6655,
});

/** Ce qui décale les dés d'une table de météo. MDG 13 l.164-166 */
export const decalagesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  saison: parSaison(z.number()),
  merChaude: z.partialRecord(axeDuCielSchema, z.number()),
}), {
  saison: { label: 'Saison du calendrier', hint: 'Ajouté à chaque dé de la table' },
  merChaude: { label: 'Mer plus chaude', hint: 'Ajouté au dé de ces axes sur une mer que sa région dit chaude' },
}), {
  raison: 'les décalages d’une table de météo, que seul `weather.json` compose',
  ticket: 6655,
});
