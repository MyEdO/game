/**
 * ACCÈS RÉSERVÉ d'un porteur de la carte du monde — la route (`worldMap.routes[]`) et l'établissement d'un lieu
 * (`worldMap.places[].services[]`, `defs-scenes/worldmap.ts`) : la Condition qui l'ouvre (`when`) et la raison JOUEUR de
 * sa fermeture (`refus`), exigée dès que `when` est posé (`refuserLAccesMuet`). #684 #4277
 */
import { z } from 'zod';
import type { Condition } from './mecanique/conditions';
import { nommerChamps } from './meta';
import { proseNommee } from './prose';
import { conditionCondCtxSchema, conditionDuPorteurSchema } from './campagne';

/** `refus` d'un accès réservé : la raison du refus dite au joueur ; `cas`, celle de chaque cause que sa Condition
 *  reconnaît (`when`), la première vraie avant la raison commune (`refusDAcces`, `engine/flowCore.ts`). HEPG 52 l.13 ; DSLF 104 l.89-90 */
export const refusSelon = <C extends z.ZodType<Condition>>(when: C) => proseNommee(nommerChamps(z.strictObject({
  cas: z.array(proseNommee(nommerChamps(z.strictObject({ when }), { when: { label: 'condition' } }), 'acces.refus.texte')).min(1).optional(),
}), { cas: { label: 'raison par cause', hint: 'La première dont la condition est vraie remplace la raison du refus' } }), 'acces.refus.texte');

/** Le refus d'un accès réservé hors combat. */
export const refusDAccesSchema = refusSelon(conditionCondCtxSchema);

/** Les champs d'un accès réservé, que la route et l'établissement composent : absent, `when` laisse le porteur ouvert. */
export const champsDAcces = {
  when: conditionCondCtxSchema.optional(),
  refus: refusDAccesSchema.optional(),
};

/** L'accès réservé d'une entrée que prend un héros, jugé sur lui seul (`champsDAcces`). HEPG 38 l.15, l.21 */
export const champsDAccesDuPorteur = { ...champsDAcces, when: conditionDuPorteurSchema.optional() };

/** Les libellés des champs d'un accès réservé (`champsDAcces`). */
export const META_DE_L_ACCES = { when: { label: 'Condition' }, refus: { label: 'Refus' } } as const;

/** Refuse un accès réservé muet : `when` posé sans `refus`, le joueur ne saurait pas pourquoi `porteur` lui est fermé ; `cles`,
 *  les champs qui les portent. */
export function refuserLAccesMuet(acces: { when?: unknown; refus?: { texte: string } }, ctx: z.RefinementCtx, porteur: string, cles = { when: 'when', refus: 'refus' }): void {
  if (acces.when !== undefined && !acces.refus?.texte.trim()) {
    ctx.addIssue({ code: 'custom', path: [cles.refus], message: `« ${cles.when} » posé sans « ${cles.refus} » — ${porteur} fermable doit dire au JOUEUR pourquoi il l'est.` });
  }
}

/** L'ACCÈS RÉSERVÉ d'une route, d'un établissement ou d'une offre (`champsDAcces`, algèbre `Condition`) — pour la route,
 *  axe ARÊTE du gating narratif, indépendant de `MapPlace.when` : un tronçon se ferme sans que le lieu déjà visité cesse
 *  d'exister sur la carte. `when` absent = toujours ouvert ; posé, il vient avec `refus`, la raison JOUEUR de la
 *  fermeture (infobulle — arbitrage 2026-08-24, jamais inline par défaut). Jugé par `refusDAcces` (`engine/flowCore.ts`). */
export type Acces =
  | { when?: undefined; refus?: z.infer<typeof refusDAccesSchema> }
  | { when: NonNullable<z.output<typeof champsDAcces.when>>; refus: z.infer<typeof refusDAccesSchema> };
