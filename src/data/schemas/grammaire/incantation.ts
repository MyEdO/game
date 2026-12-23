/** L'incantation d'un Sort, par cœur : son composant, ses tables d'Incantation Imparfaite, son tableau de Surincantation.
 *  LDB 46 l.34-113 ; VDM 02 l.198-263 ; CRB 070 l.45-91 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { castingKindSchema, diceSpecSchema, palierSchema } from './valeurs';
import { sujetDuJetSchema } from './mecanique';
import { ref } from './ref';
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

/** Les tables d'une Incantation Imparfaite, par gravité. LDB 46 l.34-80 ; VDM 02 l.218-263 */
export const tablesDImparfaiteSchema = structureDuDomaine(nommerChamps(z.strictObject({ mineure: ref('tableDImparfaite'), majeure: ref('tableDImparfaite') }), {
  mineure: { label: 'Table mineure' },
  majeure: { label: 'Table majeure' },
}), {
  raison: 'les deux tables d’une Incantation Imparfaite, que seule sa fiche compose', ticket: 7377,
});

/** Les DR qu'une Focalisation perd, bornés à sa réserve, et ce que chaque DR perdu ajoute au jet d'Incantation Imparfaite. CRB 070 l.63 */
export const perteDeFocalisationSchema = structureDuDomaine(nommerChamps(z.strictObject({ de: diceSpecSchema, modParDR: z.number().int() }), {
  de: { label: 'dé de la perte' },
  modParDR: { label: 'ajout au jet par DR perdu' },
}), { raison: 'la perte de Focalisation : seul le def des règles la compose', ticket: 7377 });

/** Le Test opposé par lequel un sort de Contact touche un adversaire : les familles de sorts qui le demandent, et les Tests
 *  au choix du lanceur. LDB 46 l.103-105 ; CRB 067 l.11-13 ; CRB 070 l.35 */
export const testDeContactSchema = structureDuDomaine(nommerChamps(z.strictObject({
  familles: z.array(castingKindSchema).min(1),
  voies: z.array(sujetDuJetSchema).min(1),
}), {
  familles: { label: 'Familles de sorts' },
  voies: { label: 'Tests au choix' },
}), { raison: 'le Test de contact d’un sort, que seul le def des règles compose', ticket: 7377 });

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
