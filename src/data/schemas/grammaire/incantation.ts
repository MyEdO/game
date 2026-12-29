/** L'incantation d'un Sort, par cœur : son composant, son tableau de Surincantation.
 *  LDB 46 l.116 ; VDM 10 l.198-215 ; CRB 070 l.45-91 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { diceSpecSchema } from './valeurs/des';
import { palierSchema } from './valeurs/plages';
import { idDe } from './ref';
import { chiffresDuTestSchema } from './sort';
import { structureDuDomaine } from './interne/domaine';

/** Le composant d'un Sort : son prix en sous de cuivre quand le NI est 0, la part du NI qu'il coûte au-delà en pistoles
 *  d'argent. LDB 46 l.116 ; CRB 070 l.45 */
export const composantSchema = structureDuDomaine(nommerChamps(z.strictObject({
  prixSansNi: z.number().int().positive().optional(),
  partDuNi: z.number().positive(),
}), {
  prixSansNi: { label: 'Prix au NI 0 (sous de cuivre)', hint: 'Absent : un Sort de Magie Mineure n’admet aucun composant' },
  partDuNi: { label: 'Part du NI', hint: 'Le prix en pistoles d’argent d’un Sort à NI, en part de ce NI' },
}), {
  raison: 'le prix d’un composant de Sort, que seule la fiche d’incantation compose', ticket: 7377,
});

/** Ce que le composant d'un Sort du Domaine a de propre : exigé pour lancer, son prix, le jet le plus haut dont il réduit
 *  l'Incantation Imparfaite. LDB 49 l.5 ; CRB 072 l.9-11, l.81 */
export const composantDuDomaineSchema = structureDuDomaine(nommerChamps(z.strictObject({
  requis: z.literal(true).optional(),
  price: z.number().int().positive().optional(),
  prixAuNi: z.literal(true).optional(),
  jetMax: z.number().int().min(1).max(100).optional(),
}), {
  requis: { label: 'requis', hint: 'Sans composant, aucun Sort du Domaine ne se lance' },
  price: { label: 'prix (sous de cuivre)', hint: 'Absent : le prix de la règle d’incantation' },
  prixAuNi: { label: 'le NI en sous de cuivre', hint: 'Le composant coûte le NI du Sort, en sous de cuivre' },
  jetMax: { label: 'jet le plus haut qu’il réduit', hint: 'Au-delà de ce jet sur la table, le composant ne réduit pas l’Incantation Imparfaite' },
}), { raison: 'le composant propre à un Domaine : seul le def des Domaines le compose', ticket: 7377 });

/** Les DR qu'une Focalisation perd, bornés à sa réserve, et ce que chaque DR perdu ajoute au jet d'Incantation Imparfaite. CRB 070 l.63 */
export const perteDeFocalisationSchema = structureDuDomaine(nommerChamps(z.strictObject({ de: diceSpecSchema, modParDR: z.number().int() }), {
  de: { label: 'dé de la perte' },
  modParDR: { label: 'ajout au jet par DR perdu' },
}), { raison: 'la perte de Focalisation : seul le def des règles la compose', ticket: 7377 });

/** Le DR que l'Incantation et la Focalisation coûtent aux membres de `groupe` sans malepierre, et les profils dont la
 *  malepierre n'est pas une Influence corruptrice (`accomplis`). CRB 070 l.139 */
export const sansMalepierreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  groupe: idDe('groupe'),
  dr: z.number().int(),
  accomplis: z.array(idDe('creature')),
}), {
  groupe: { label: 'Groupe' },
  dr: { label: 'DR sans malepierre' },
  accomplis: { label: 'profils accomplis', hint: 'Pour eux, la malepierre n’est pas une Influence corruptrice' },
}), { raison: 'la malepierre des Skavens : seul le def des règles la compose', ticket: 7377 });

/** Ce que fait la proximité d'une Influence corruptrice à un Test d'Incantation ou de Focalisation. LDB 46 l.92 ; VDM 10 l.157 ;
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
