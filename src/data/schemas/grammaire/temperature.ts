/**
 * Une TEMPÉRATURE de la météo (`weather.json › temperatures[]`), commune à la terre et à la mer : l'exigence de son
 * Test d'Exposition, sa porte optionnelle et la suite d'un échec (`consequence`), un Flow joué une fois sur le héros qui l'a raté
 * (`REGIMES_DES_HEROS_VISES`).
 *
 * Structure du domaine (`structureDuDomaine`) : la température, que seul `weather.json` compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { capaciteDObjetSchema, difficultySchema, enumNomme, sourceRefSchema } from './valeurs';
import { ref } from './ref';
import { mecaniqueDe, REGIMES_DES_HEROS_VISES } from './mecanique';
import { structureDuDomaine } from './interne/domaine';

/** L'équipement qui protège d'une température : les capacités d'objet qui le font (`isShelter` : l'abri que la route
 *  fournit ; toute autre : portée par le héros), la dispense quand rien ne manque et les crans de Difficulté qu'ajoute
 *  chaque pièce manquante. EDOC 08 l.90 ; LDB 65 l.44 */
const equipementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  pieces: z.array(capaciteDObjetSchema).min(1),
  dispenseSiComplet: z.boolean(),
  cransParPieceManquante: z.number().int().min(0),
}), {
  pieces: { label: 'Pièces qui protègent' },
  dispenseSiComplet: { label: 'Aucun Test si rien ne manque' },
  cransParPieceManquante: { label: 'Crans de Difficulté par pièce manquante' },
}), {
  raison: 'l’équipement qui protège d’une température, que seule la température compose : lu par la fabrique du Test d’Exposition (#6655)',
  ticket: 6498,
});

/** MDG 13 l.203-225 ; EDOC 08 l.90, l.92, l.122 ; LDB 18 l.328 ; LDB 65 l.44 */
export const temperatureSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  testEveryHours: z.number().optional(),
  difficulty: difficultySchema.optional(),
  exposure: enumNomme({ chaleur: 'Chaleur', froid: 'Froid' }).optional(),
  litresParJour: z.number().optional(),
  equipement: equipementSchema.optional(),
  gatedByRule: ref('regleOptionnelle').optional(),
  consequence: mecaniqueDe(REGIMES_DES_HEROS_VISES).flow.optional(),
  source: sourceRefSchema,
}).superRefine((temp, ctx) => {
  if (temp.testEveryHours !== undefined && temp.exposure === undefined) ctx.addIssue({ code: 'custom', path: ['exposure'], message: 'un Test d’Exposition périodique (`testEveryHours`) nomme son volet (`exposure`)' });
  if (temp.equipement !== undefined && temp.exposure === undefined) ctx.addIssue({ code: 'custom', path: ['equipement'], message: 'l’équipement qui protège (`equipement`) protège d’un Test : la température nomme son volet (`exposure`)' });
  if (temp.consequence !== undefined && temp.exposure === undefined) ctx.addIssue({ code: 'custom', path: ['consequence'], message: 'la suite d’un échec d’Exposition (`consequence`) suit un Test : la température nomme son volet (`exposure`)' });
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  testEveryHours: { label: 'Périodicité du Test (heures)' },
  difficulty: { label: 'Difficulté' },
  exposure: { label: 'Exposition' },
  litresParJour: { label: 'Litres par jour' },
  equipement: { label: 'Équipement qui protège', hint: 'Présent, et sa règle optionnelle active quand la température en nomme une : il fixe, héros par héros, la dispense et la Difficulté du Test d’Exposition, à la place de la pénalité sans manteau ; absent : la pénalité sans manteau s’applique au froid' },
  gatedByRule: { label: 'Règle optionnelle requise', hint: 'Présente : le Test d’Exposition de fin d’Étape et la suite d’un échec ne se jouent que si cette règle optionnelle est active' },
  consequence: { label: 'Suite d’un échec', hint: 'Ce qu’un Test d’Exposition raté à cette température déclenche en plus de son escalade, joué sur le héros qui l’a raté' },
  source: { label: 'Source' },
}), {
  raison: 'une température de la météo, une seule collection pour la terre et la mer : référencée par les conditions de météo et par la table marine (#6655)',
  ticket: 6498,
});
