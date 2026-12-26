/**
 * LES BUTS AU SOL DE L'OBJECTIF D'UNE RENCONTRE (`victoryConditionSchema`) : l'arrivée d'un camp (`reachZone`) et les
 * zones que deux camps se disputent (`tenirLesZones`). Lus par `noyau/objectifDeBataille.ts`. MyEdO/game#5215
 *
 * Structures du domaine (`structureDuDomaine`) : la rencontre de la scène seule les compose.
 */
import { z } from 'zod';
import { variante } from './mecanique';
import { nommerChamps } from './meta';
import { refs, type PorteeLocale } from './ref';
import { rectDeCasesSchema } from './valeurs';
import { structureDuDomaine } from './interne/domaine';

const DE_LA_RENCONTRE = { raison: 'l’objectif d’une rencontre, que seule la rencontre de la scène compose', ticket: 5215 } as const;

/** Les zones d'effet de la scène, que désigne l'objectif d'une rencontre. MyEdO/game#5215 */
export const ZONES_DE_LA_SCENE = { collection: 'effectZones', catalogue: 'zones d’effet de la scène' } as const satisfies PorteeLocale;

/** Camp d'un membre/d'une circonstance de rencontre. */
export const campSchema = z.enum(['groupe', 'ennemis']);

/** Une arrivée de `reachZone` : le camp qui gagne quand `nombre` de ses combattants tiennent `rect`, porteurs chacun d'un
 *  objet du scénario sous `avecLObjet`. MyEdO/game#5215 */
export const arriveeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  camp: campSchema,
  rect: rectDeCasesSchema,
  nombre: z.number().int().min(1),
  avecLObjet: z.literal(true).optional(),
}), { camp: { label: 'camp' }, rect: { label: 'rectangle' }, nombre: { label: 'combattants' }, avecLObjet: { label: 'porteurs d’un objet du scénario' } }), DE_LA_RENCONTRE);

/** Les zones de la scène que tient le camp qui y a le plus de combattants debout, à la fin du Round `auRound`.
 *  MyEdO/game#5215 */
export const tenirLesZonesSchema = structureDuDomaine(variante('Tenir des zones', nommerChamps(z.strictObject({
  type: z.literal('tenirLesZones'),
  zones: refs(ZONES_DE_LA_SCENE),
  auRound: z.number().int().min(1),
  egalite: campSchema,
}), { type: { label: 'type' }, zones: { label: 'zones' }, auRound: { label: 'dernier Round' }, egalite: { label: 'camp gagnant à égalité' } })), DE_LA_RENCONTRE);
