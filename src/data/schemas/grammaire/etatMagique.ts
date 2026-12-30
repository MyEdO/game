/**
 * L'ÉTAT MAGIQUE D'UN LIEU : son palier de Saturation, ses Vents prépondérants et ses phénomènes arcaniques, que
 * la scène déclare (`Scene.magie`) et que lit `engine/magicEnvironment.ts`, et celui d'une région (`Region.magie`). VDM 14 l.7-24 ; EER 084 l.7
 *
 * Structures du domaine (`structureDuDomaine`) : la scène et la carte du monde seules les composent.
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { idDe, ref, refs } from './ref';
import { structureDuDomaine } from './interne/domaine';
import { ptSchema } from '../defs-scenes/communs';

const DU_LIEU = { raison: 'l’état magique d’un lieu, que seule la scène compose', ticket: 7422 } as const;

/** Un phénomène présent au lieu : `dr`, le DR retenu dans la fourchette `[dr, drMax]` du phénomène, absent = sa borne
 *  basse ; `ventsDeMagie`, les Vents que le site réfracte, qui restreignent les seuls modificateurs `windRestricted` ; `case`, où il se
 *  dresse, pour le `radiusM` du phénomène. */
const phenomeneDuLieuSchema = structureDuDomaine(ref('phenomeneArcanique', {
  dr: nommerNoeud(z.number().int().optional(), { nom: 'DR retenu' }),
  ventsDeMagie: nommerNoeud(refs('domain').optional(), { nom: 'Vents réfractés' }),
  case: nommerNoeud(ptSchema.optional(), { nom: 'Case' }),
}), DU_LIEU);

/** Le prisme de pouvoir posé au lieu : le Vent `vers` y reçoit ce que le lieu donne à `de`, et `de` ce qu'il donnait à
 *  `vers` quand il les échange. VDM 03 l.775-787 */
const refractionDuLieuSchema = structureDuDomaine(nommerChamps(z.strictObject({
  de: ref('domain'),
  vers: ref('domain'),
  echange: z.literal(true).optional(),
}), {
  de: { label: 'Vent réfracté' }, vers: { label: 'Vent obtenu' }, echange: { label: 'Échange', hint: 'Chacun des deux reçoit ce que le lieu donnait à l’autre' },
}), DU_LIEU);

/** L'état magique d'un lieu, chaque axe absent quand rien ne le pose ; un phénomène n'y est présent qu'une fois. */
export const etatMagiqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  saturationLevelId: idDe('palierDeSaturation', undefined, { nue: true }).optional(),
  dominantWinds: refs('domain').optional(),
  phenomena: listeCle(phenomeneDuLieuSchema, 'id').optional(),
  refraction: refractionDuLieuSchema.optional(),
}), {
  saturationLevelId: { label: 'palier de Saturation', texte: { regime: 'technique' } },
  dominantWinds: { label: 'Vents dominants', texte: { regime: 'technique' } },
  phenomena: { label: 'phénomènes arcaniques' },
  refraction: { label: 'prisme de pouvoir' },
}), DU_LIEU);

/** La magie d'une région : son palier de Saturation à la première minute du calendrier de la campagne, ses Vents prépondérants, et les
 *  phénomènes qui font évoluer ce palier (`saturationDeLaRegion`, `engine/magicEnvironment.ts`). VDM 14 l.13-24, l.137 */
export const magieDeRegionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  saturationLevelId: idDe('palierDeSaturation', undefined, { nue: true }),
  dominantWinds: refs('domain').optional(),
  phenomena: refs('phenomeneArcanique', { min: 1 }).optional(),
}), {
  saturationLevelId: { label: 'palier de Saturation au départ', texte: { regime: 'technique' } },
  dominantWinds: { label: 'Vents dominants', texte: { regime: 'technique' } },
  phenomena: { label: 'phénomènes de la région', hint: 'Ils ne jouent que sur la Saturation ; ceux qui aident ou gênent un Sort se posent à la scène' },
}), { raison: 'l’état magique d’une région, que seule la carte du monde compose', ticket: 5492 });
