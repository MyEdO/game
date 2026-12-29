/**
 * Une TEMPÉRATURE de la météo (`weather.json › temperatures[]`), commune à la terre et à la mer : l'exigence de son
 * Test d'Exposition, sa porte optionnelle et la suite d'un échec (`consequence`), un Flow joué une fois sur le héros qui l'a raté
 * (`REGIMES_DES_HEROS_VISES`).
 *
 * Structure du domaine (`structureDuDomaine`) : la température, que seul `weather.json` compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { capaciteDObjetSchema } from './valeurs/armes';
import { difficultySchema } from './valeurs/difficulte';
import { genreDExpositionSchema } from './valeurs/enums';
import { sourceRefSchema } from './valeurs/source';
import { ref } from './ref';
import { mecaniqueDe } from './mecanique/opsRecursives';
import { REGIMES_DES_HEROS_VISES } from './mecanique/regimes';
import { structureDuDomaine } from './interne/domaine';

/** L'équipement qui protège d'une température, à l'Étape : les capacités d'objet que porte le héros (`capabilities`), l'abri
 *  que la route fournit (`abri`), la dispense quand rien ne manque et les crans de Difficulté qu'ajoute chaque pièce
 *  manquante. EDOC 08 l.90 ; LDB 65 l.44 */
const equipementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  capabilities: z.array(capaciteDObjetSchema),
  abri: z.boolean(),
  dispenseSiComplet: z.boolean(),
  cransParPieceManquante: z.number().int().min(0),
}).superRefine((e, ctx) => {
  const doublons = e.capabilities.filter((c, i) => e.capabilities.indexOf(c) !== i);
  if (doublons.length) ctx.addIssue({ code: 'custom', path: ['capabilities'], message: `l’équipement qui protège répète ${doublons.join(', ')}` });
  if (!e.capabilities.length && !e.abri) ctx.addIssue({ code: 'custom', path: ['capabilities'], message: 'l’équipement qui protège nomme une pièce : une capacité d’objet, ou l’abri' });
  if (!e.dispenseSiComplet && !e.cransParPieceManquante) ctx.addIssue({ code: 'custom', path: ['dispenseSiComplet'], message: 'l’équipement qui protège dispense du Test quand rien ne manque, ou coûte des crans par pièce manquante' });
}), {
  capabilities: { label: 'Capacités d’objet qui protègent' },
  abri: { label: 'Abri' },
  dispenseSiComplet: { label: 'Aucun Test si rien ne manque' },
  cransParPieceManquante: { label: 'Crans de Difficulté par pièce manquante' },
}), {
  raison: 'l’équipement qui protège d’une température, que seule la température compose : lu par la fabrique du Test d’Exposition à l’Étape (#6655)',
  ticket: 6498,
});

/** MDG 13 l.202-224 ; EDOC 08 l.90, l.92, l.122 ; LDB 18 l.328 ; LDB 65 l.44 */
export const temperatureSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  testEveryHours: z.number().min(1 / 60).optional(), // L’horloge avance à la minute. CRB 037 l.55
  difficulty: difficultySchema.optional(),
  exposure: genreDExpositionSchema.optional(),
  /** Son Test à l'Étape se fait à l'ouverture, non à la fin. Lustria 83 l.40 */
  aLOuverture: z.literal(true).optional(),
  litresParJour: z.number().optional(),
  equipement: equipementSchema.optional(),
  gatedByRule: ref('regleOptionnelle').optional(),
  consequence: mecaniqueDe(REGIMES_DES_HEROS_VISES).flow.optional(),
  source: sourceRefSchema,
}).superRefine((temp, ctx) => {
  if (temp.testEveryHours !== undefined && temp.exposure === undefined) ctx.addIssue({ code: 'custom', path: ['exposure'], message: 'un Test d’Exposition périodique (`testEveryHours`) nomme son volet (`exposure`)' });
  if (temp.aLOuverture && temp.exposure === undefined) ctx.addIssue({ code: 'custom', path: ['exposure'], message: 'un Test d’Exposition à l’ouverture de l’Étape (`aLOuverture`) nomme son volet (`exposure`)' });
  if (temp.equipement !== undefined && temp.exposure === undefined) ctx.addIssue({ code: 'custom', path: ['equipement'], message: 'l’équipement qui protège (`equipement`) protège d’un Test : la température nomme son volet (`exposure`)' });
  if (temp.consequence !== undefined && temp.exposure === undefined) ctx.addIssue({ code: 'custom', path: ['consequence'], message: 'la suite d’un échec d’Exposition (`consequence`) suit un Test : la température nomme son volet (`exposure`)' });
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  testEveryHours: { label: 'Périodicité du Test (heures)' },
  difficulty: { label: 'Difficulté' },
  exposure: { label: 'Exposition' },
  aLOuverture: { label: 'Test à l’ouverture de l’Étape', hint: 'Le Test d’Exposition de l’Étape se fait dès son ouverture, avant les Activités ; absent, à sa fin' },
  litresParJour: { label: 'Litres par jour' },
  equipement: { label: 'Équipement qui protège', hint: 'Présent, et sa règle optionnelle active quand la température en nomme une : il fixe, héros par héros, la dispense et la Difficulté du Test d’Exposition de l’Étape, et remplace la pénalité sans manteau quand il coûte des crans ; la nuit, la mer et les effets de scène ne le lisent pas' },
  gatedByRule: { label: 'Règle optionnelle requise', hint: 'Présente : le Test d’Exposition de l’Étape et la suite d’un échec ne se jouent que si cette règle optionnelle est active' },
  consequence: { label: 'Suite d’un échec', hint: 'Ce qu’un Test d’Exposition raté à cette température déclenche en plus de son escalade, joué sur le héros qui l’a raté' },
  source: { label: 'Source' },
}), {
  raison: 'une température de la météo, une seule collection pour la terre et la mer : référencée par les conditions de météo et par la table marine (#6655)',
  ticket: 6498,
});
