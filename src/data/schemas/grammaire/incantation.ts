/** L'incantation d'un Sort, par cœur : son composant, son tableau de Surincantation.
 *  LDB 46 l.113 ; VDM 02 l.198-215 ; CRB 070 l.45-91 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { diceSpecSchema, palierSchema } from './valeurs';
import { chiffresDuTestSchema } from './sort';
import { structureDuDomaine } from './interne/domaine';

/** Le composant d'un Sort : son prix en sous de cuivre quand le NI est 0, la part du NI qu'il coûte au-delà en pistoles
 *  d'argent. LDB 46 l.113 ; CRB 070 l.45 */
export const composantSchema = structureDuDomaine(nommerChamps(z.strictObject({
  prixSansNi: z.number().int().positive().optional(),
  partDuNi: z.number().positive(),
}), {
  prixSansNi: { label: 'Prix au NI 0 (sous de cuivre)', hint: 'Absent : un Sort de Magie Mineure n’admet aucun composant' },
  partDuNi: { label: 'Part du NI', hint: 'Le prix en pistoles d’argent d’un Sort à NI, en part de ce NI' },
}), {
  raison: 'le prix d’un composant de Sort, que seule la fiche d’incantation compose', ticket: 7377,
});

/** Les DR qu'une Focalisation perd, bornés à sa réserve, et ce que chaque DR perdu ajoute au jet d'Incantation Imparfaite. CRB 070 l.63 */
export const perteDeFocalisationSchema = structureDuDomaine(nommerChamps(z.strictObject({ de: diceSpecSchema, modParDR: z.number().int() }), {
  de: { label: 'dé de la perte' },
  modParDR: { label: 'ajout au jet par DR perdu' },
}), { raison: 'la perte de Focalisation : seul le def des règles la compose', ticket: 7377 });

/** Ce que fait la proximité d'une Influence corruptrice à un Test d'Incantation ou de Focalisation. LDB 46 l.89 ; VDM 02 l.157 ;
 *  CRB 070 l.127-129 */
export const influenceCorruptriceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  chiffres: chiffresDuTestSchema.optional(),
  lanceurCompris: z.literal(true).optional(),
  tableRelevee: z.literal(true).optional(),
}), {
  chiffres: { label: 'Chiffres du dé', hint: 'Ce que déclenche le dé du Test' },
  lanceurCompris: { label: 'Le lanceur compris', hint: 'La Corruption que rayonne le lanceur compte pour lui' },
  tableRelevee: { label: 'Table relevée', hint: 'La table mineure devient la majeure' },
}), { raison: 'l’effet d’une Influence corruptrice sur l’incantation : seul le def des règles la compose', ticket: 7492 });

/** Un palier (`palierSchema`) : `seuil` = DR dépensés sur UNE colonne. */
export const rangeeDeSurincantationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  ...palierSchema.shape,
  targets: z.number().int().min(0),
  damage: z.number().int().min(0),
  range: z.number().int().min(1),
  zone: z.number().int().min(1),
  duration: z.number().int().min(1),
}).refine((r) => r.seuil >= 1, { path: ['seuil'], message: 'un palier de Surincantation coûte au moins 1 DR' }), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  seuil: { label: 'Degrés de Réussite' },
  targets: { label: 'Cibles' },
  damage: { label: 'Dégâts' },
  range: { label: 'Portée' },
  zone: { label: 'Zone' },
  duration: { label: 'Durée' },
}), {
  raison: 'la rangée du tableau de Surincantation, que seul ce document compose', ticket: 7377,
});
