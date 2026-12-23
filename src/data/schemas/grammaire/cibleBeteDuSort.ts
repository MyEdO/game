/**
 * LA CIBLE D'UN SORT QUI VISE UNE BÊTE DE SON LANCEUR (`spells.json › target`, `kind: 'bete'`). VDM 02 l.336
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { refs } from './ref';
import { structureDuDomaine } from './interne/domaine';

export const cibleBeteDuSortSchema = structureDuDomaine(nommerChamps(z.strictObject({
  kind: z.literal('bete'),
  traits: refs('trait', { min: 1 }),
  text: z.string(),
}), {
  kind: { label: 'Type' },
  traits: { label: 'Traits admis' },
  text: { label: 'Texte' },
}, { label: 'Bête du lanceur' }), { raison: 'une bête possédée du lanceur, désignée par ses Traits : seule la cible d’un Sort la compose', ticket: 7465 });
