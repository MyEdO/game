import { nommerChamps, metaDesChamps } from '../meta';
import { z } from 'zod';
import type { DiceSpec } from '../../../../engine/dice';
import { enumNomme } from './enums';

/** `DiceSpec` (`src/engine/dice.ts`) — jet `{n, sides, fois?, plus?, minimum?}`, partagé par `Formula.dice` et `details`. */
export const diceSpecSchema = nommerChamps(z.strictObject({ n: z.number(), sides: z.number(), fois: z.number().positive().optional(), plus: z.number().optional(), minimum: z.number().int().optional(), relanceAuMax: z.literal(true).optional() }).refine((d) => !d.relanceAuMax || (d.n === 1 && d.sides > 1), { path: ['relanceAuMax'], message: 'Un dé seul se relance.' }), { n: { label: "nombre" }, sides: { label: "faces" }, fois: { label: "multiplicateur" }, plus: { label: "ajout" }, minimum: { label: 'plancher du total' }, relanceAuMax: { label: 'un autre s’ajoute sur la plus haute face' } });

/** Ce qu'une perte de Caractéristique regagne, sans jamais dépasser la perte : par jour de repos complet, et au soin d'une Blessure
 *  critique (op `cureCriticalWound`). LRCC 23 l.303 */
export const regainDeCaracteristiqueSchema = nommerChamps(z.strictObject({ parJourDeRepos: z.number().int().positive().optional(), soinDeCritique: diceSpecSchema.optional() }), { parJourDeRepos: { label: "par jour de repos complet" }, soinDeCritique: { label: "au soin d’une Blessure critique" } });
export type RegainDeCaracteristique = z.infer<typeof regainDeCaracteristiqueSchema>;

/** Délai d'une maladie, en dés et unité : son Incubation, sa Durée, ce qui la prolonge. LDB 20 l.10-14 ; EDOC 08 l.122 */
export const delaiDeMaladieSchema = nommerChamps(z.strictObject({
  dice: diceSpecSchema,
  unite: enumNomme({ weeks: 'Semaines', days: 'Jours', hours: 'Heures', minutes: 'Minutes' }),
}), { dice: { label: 'dés' }, unite: { label: 'unité' } });

/** Des dés dont le nombre est le DR du Test courant, aucun sans DR positif (« SLd10 »). HEPG 45 l.69 */
export const desAuDRSchema = nommerChamps(z.strictObject({ n: nommerChamps(z.strictObject({ dr: z.literal(true) }), { dr: { label: "DR" } }), sides: diceSpecSchema.shape.sides }), { n: { label: "nombre, le DR" }, sides: { label: "faces" } });

/** Dé de TIRAGE d'une table à fourchettes (`die`) ou d'une quantité (`CountSpec.roll`) : le `DiceSpec` restreint
 *  à NdM, N et M entiers de 1. UNE déclaration pour la fabrique (`options.deDeTirage`, `grammaire/document.ts`),
 *  les tables de `arcane-phenomena.json`, les porteurs de N tables (
 *  `defs/lieux/tavernGames.ts`), l'op `rollTable` (`grammaire/mecanique/`) et
 *  `countSpecSchema`. #1669 #4056 */
const metaDuDe = metaDesChamps(diceSpecSchema, { exigees: true });
export const deDeTirageSchema = nommerChamps(
  z.strictObject({ n: diceSpecSchema.shape.n.int().min(1), sides: diceSpecSchema.shape.sides.int().min(1) }),
  { n: metaDuDe.n, sides: metaDuDe.sides },
) satisfies z.ZodType<DiceSpec>;

/**
 * TIRAGE — une valeur authorée TIRÉE au dé (`Tirage`, `src/engine/dice.ts`, lue par `tirer`) : prix du
 * Vin maritime (MDG 15 l.429), Blessures d'une avarie, jours d'un événement de mer… Le dé est le
 * `DiceSpec` unique du projet, jamais une expression en chaîne (`EXPRESSION_DE_DE`). #1652
 */
export const tirageSchema = nommerChamps(z.strictObject({ dice: diceSpecSchema }), { dice: { label: "dés" } });

/** Modificateur de dés SIGNÉ (`EffetSigne`, `src/engine/dice.ts`, lu par `totalSigne`) : MDG 14 (Moral),
 *  MDG 15 l.97-124 (Humeur de Manann). #1652 */
export const effetSigneSchema = nommerChamps(z.strictObject({ sign: z.union([z.literal(1), z.literal(-1)]), dice: diceSpecSchema }), { sign: { label: "signe" }, dice: { label: "dés" } });

/** Expression de dé écrite EN CHAÎNE (« 2d10 », « 1d10-4 », « 20+1d10 », « +2d10 ») : graphie hors
 *  grammaire dans la donnée authorée, où seule la clé `die` d'une table la porte. #1652 */
export const EXPRESSION_DE_DE = /^\s*[+-]?\s*(\d+\s*\+\s*)?\d*\s*d\s*\d+\s*([+-]\s*\d+)?\s*$/i;
