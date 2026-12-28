/**
 * CE QU'UN TRAIT FAIT DE SON PORTEUR : la règle de ses têtes (`traits.json › capabilities.tetesMultiples`) et les effets
 * d'une rangée des Vents Tourbillonnants sur qui le porte (`vents-tourbillonnants.json › effects`). TOS 15 l.251 ;
 * CRB 115 l.154 ; SWC 06 l.69-79 ; #7494
 *
 * Structures du domaine (`structureDuDomaine`) : chacune n'a qu'un def.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { ref, refs } from './ref';
import { executeesDe } from './mecanique/opsRecursives';
import { structureDuDomaine } from './interne/domaine';

/** TOS 15 l.251 ; CRB 115 l.154 */
export const tetesMultiplesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  manoeuvres: refs('maneuver', { min: 1 }),
  etats: refs('etat', { min: 1 }),
}), {
  manoeuvres: { label: 'Attaques gratuites des têtes', hint: 'Autant par tour, toutes confondues, que de têtes en état ; la première seule se paie' },
  etats: { label: 'États parés par une tête', hint: 'Posés par un Critique à la tête, ils mettent une tête hors d’état à la place' },
}), { raison: 'la règle des têtes d’une créature : seul un Trait la compose', ticket: 7494 });

/** SWC 06 l.69-79 */
export const effetsSurLesPorteursSchema = structureDuDomaine(nommerChamps(z.strictObject({
  trait: ref('trait'),
  ops: executeesDe(),
}), {
  trait: { label: 'Trait des porteurs' },
  ops: { label: 'Effets' },
}), { raison: 'l’effet d’une rangée des Vents sur les porteurs d’un Trait : seule leur table le compose', ticket: 7494 });
