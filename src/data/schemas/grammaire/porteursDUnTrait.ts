/**
 * CE QU'UN TRAIT FAIT DE SON PORTEUR : la règle de ses têtes (`traits.json › capabilities.tetesMultiples`) et les effets
 * d'une rangée des Vents Tourbillonnants sur qui le porte (`vents-tourbillonnants.json › effects`). TOS 15 l.251 ;
 * CRB 115 l.154 ; SWC 06 l.69-79 ; #7494
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { opsExecutees } from './mecanique/opsExecutees';

/** TOS 15 l.251 ; CRB 115 l.154 */
export const tetesMultiplesSchema = nommerChamps(z.strictObject({
  manoeuvres: refs('maneuver', { min: 1 }),
  etats: refs('etat', { min: 1 }),
}), {
  manoeuvres: { label: 'Attaques gratuites des têtes', hint: 'Autant par tour, toutes confondues, que de têtes en état ; la première seule se paie' },
  etats: { label: 'États parés par une tête', hint: 'Posés par un Critique à la tête, ils mettent une tête hors d’état à la place' },
});

/** SWC 06 l.69-79 */
export const effetsSurLesPorteursSchema = nommerChamps(z.strictObject({
  trait: ref('trait'),
  ops: opsExecutees(),
}), {
  trait: { label: 'Trait des porteurs' },
  ops: { label: 'Effets' },
});
