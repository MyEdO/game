/**
 * LES BUTS AU SOL DE L'OBJECTIF D'UNE RENCONTRE (`victoryConditionSchema`) : l'arrivée d'un camp (`reachZone`) et les
 * zones que deux camps se disputent (`tenirLesZones`). Lus par `noyau/objectifDeBataille.ts`. MyEdO/game#5215
 *
 * Structures du domaine (`structureDuDomaine`) : la rencontre de la scène seule les compose.
 */
import { z } from 'zod';
import { moraleDeRencontreSchema } from './abordage';
import { conditionDeRencontreSchema, ZONES_DE_LA_SCENE } from './mecanique/conditions';
import { nommerChamps, variante } from './meta';
import { refs } from './ref';
import { campSchema } from './valeurs/enums';
import { rectDeCasesSchema } from './valeurs/plan';
import { structureDuDomaine } from './interne/domaine';

const DE_LA_RENCONTRE = { raison: 'l’objectif d’une rencontre, que seule la rencontre de la scène compose', ticket: 5215 } as const;

/** Ce qu'un camp d'une rencontre a en propre : son nom, son allié à l'ouverture (`avec`), et les Conditions qui lui donnent la
 *  victoire (`victoire`) ou le mettent en fuite (`fuite`), et sa morale (`deroute`). MyEdO/game#5210 ; MyEdO/game#5275 */
export const campDeRencontreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  camp: campSchema,
  label: z.string().min(1).optional(),
  avec: campSchema.optional(),
  victoire: conditionDeRencontreSchema.optional(),
  fuite: conditionDeRencontreSchema.optional(),
  deroute: moraleDeRencontreSchema.optional(),
}).superRefine((c, ctx) => {
  if (c.avec === c.camp) ctx.addIssue({ code: 'custom', path: ['avec'], message: 'un camp ne s’allie pas à lui-même' });
}), {
  camp: { label: 'camp' }, label: { label: 'nom du camp', texte: { regime: 'designation' } }, avec: { label: 'allié à l’ouverture' }, victoire: { label: 'gagne quand' }, fuite: { label: 'fuit quand' }, deroute: { label: 'morale du camp' },
}), DE_LA_RENCONTRE);

/** Une arrivée de `reachZone` : le camp qui gagne quand `count` de ses combattants tiennent `rect`, porteurs chacun d'un
 *  objet du scénario (`avecLObjet`), ou menant à leur côté la personne du scénario (`avecLaPersonne`). MyEdO/game#5215 */
export const arriveeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  camp: campSchema,
  rect: rectDeCasesSchema,
  count: z.number().int().min(1),
  avecLObjet: z.literal(true).optional(),
  avecLaPersonne: z.literal(true).optional(),
}), { camp: { label: 'camp' }, rect: { label: 'rectangle' }, count: { label: 'combattants' }, avecLObjet: { label: 'porteurs d’un objet du scénario' }, avecLaPersonne: { label: 'menant la personne du scénario' } }), DE_LA_RENCONTRE);

/** Les zones de la scène que tient le camp qui y a le plus de combattants debout, à la fin du Round `auRound`.
 *  MyEdO/game#5215 */
export const tenirLesZonesSchema = structureDuDomaine(variante('Tenir des zones', nommerChamps(z.strictObject({
  type: z.literal('tenirLesZones'),
  zones: refs(ZONES_DE_LA_SCENE),
  auRound: z.number().int().min(1),
  egalite: campSchema,
}), { type: { label: 'type' }, zones: { label: 'zones' }, auRound: { label: 'dernier Round' }, egalite: { label: 'camp gagnant à égalité' } })), DE_LA_RENCONTRE);

/** Les objets du scénario : gagne le camp dont les combattants debout en portent le plus à la fin du Round `auRound`.
 *  MyEdO/game#5215 */
export const tenirLesObjetsSchema = structureDuDomaine(variante('Tenir les objets du scénario', nommerChamps(z.strictObject({
  type: z.literal('tenirLesObjets'),
  auRound: z.number().int().min(1),
  egalite: campSchema,
}), { type: { label: 'type' }, auRound: { label: 'dernier Round' }, egalite: { label: 'camp gagnant à égalité' } })), DE_LA_RENCONTRE);
