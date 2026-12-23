/**
 * LA FABRICATION D'UN OUVRAGE (MyEdO/game#738) : ce que demande une Possession (`trappings.json`) à qui la fait, et les
 * Métiers de chaque forme de préparation (`regles.json`). ZI 13 l.437-468, l.761, l.864-884
 */
import { z } from 'zod';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { ref, refs, specDe } from './ref';
import { enumNomme } from './valeurs';

/** Ce que fabrique l'alchimiste, l'apothicaire, l'herboriste ou l'empoisonneur. ZI 13 l.443-468 */
export const formeDePreparationSchema = enumNomme({ potion: 'Potion', onguent: 'Onguent', poison: 'Poison' });

/** Le composant essentiel : des unités de pièces d'une des créatures, ou d'une créature de leur genre. ZI 13 l.761 */
const composantSchema = nommerChamps(z.strictObject({
  creatures: refs('creature', { min: 1 }),
  unites: z.number().int().positive(),
}), {
  creatures: { label: 'Créatures', inverseCodex: true, hint: 'La pièce d’une seule d’entre elles, ou d’une créature de leur genre, suffit' },
  unites: { label: 'Unités', hint: 'Points d’Encombrement de pièces que consomme l’ouvrage' },
});

export const fabricationSchema = nommerChamps(z.strictObject({
  composant: composantSchema.optional(),
  /** ZI 13 l.437-468 */
  formes: z.array(formeDePreparationSchema).min(1).optional(),
  /** ZI 13 l.884 */
  dr: z.number().int().positive().optional(),
  modele: ref('trapping').optional(),
}), {
  composant: { label: 'Composant essentiel', hint: 'Les pièces de créature que l’ouvrage exige en plus de ses matériaux' },
  formes: { label: 'Formes de préparation', hint: 'Présentes : une préparation, dont chaque forme ouvre ses Métiers ; elle se commande toute faite' },
  dr: { label: 'DR nécessaires', hint: 'Les DR du Test étendu de l’artefact, à la place de ceux de la règle' },
  modele: { label: 'Objet ordinaire', hint: 'L’objet dont le prix et la disponibilité cotent l’ouvrage quand sa fiche n’en imprime pas' },
});

/** Un Métier qui prépare une forme, et le modificateur de son Test. ZI 13 l.447, l.457, l.468 */
const voieDePreparationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  metier: specDe('skill', 'metier'),
  mod: z.number().int().multipleOf(10).optional(),
}), {
  metier: { label: 'Métier' },
  mod: { label: 'modificateur' },
}), { raison: 'un Métier d’une forme de préparation : seule sa fiche de `regles.json` les déclare', ticket: 738 });

/** Les Métiers de chaque forme de préparation. ZI 13 l.447, l.457, l.468 */
export const preparationsSchema = z.record(formeDePreparationSchema, z.array(voieDePreparationSchema).min(1));
