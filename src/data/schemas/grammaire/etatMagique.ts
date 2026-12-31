/**
 * L'ÉTAT MAGIQUE D'UN LIEU : son palier de Saturation, ses Vents prépondérants et ses phénomènes arcaniques, que
 * la scène déclare (`Scene.magie`) et que lit `engine/magicEnvironment.ts`, et celui d'une région (`Region.magie`). VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { idDe, ref, refs } from './ref';
import { ptSchema } from '../defs-scenes/communs';

/** Un phénomène présent au lieu : `dr`, le DR retenu dans la fourchette `[dr, drMax]` du phénomène, absent = sa borne
 *  basse ; `ventsDeMagie`, les Vents que le site réfracte, qui restreignent les seuls modificateurs `windRestricted` ; `case`, où il se
 *  dresse, pour le `radiusM` du phénomène. */
const phenomeneDuLieuSchema = ref('phenomeneArcanique', {
  dr: nommerNoeud(z.number().int().optional(), { nom: 'DR retenu' }),
  ventsDeMagie: nommerNoeud(refs('domain').optional(), { nom: 'Vents réfractés' }),
  case: nommerNoeud(ptSchema.optional(), { nom: 'Case' }),
});

/** Le prisme de pouvoir posé au lieu : le Vent `vers` y reçoit ce que le lieu donne à `de`, et `de` ce qu'il donnait à
 *  `vers` quand il les échange. VDM 21 l.154-166 */
const refractionDuLieuSchema = nommerChamps(z.strictObject({
  de: ref('domain'),
  vers: ref('domain'),
  echange: z.literal(true).optional(),
}), {
  de: { label: 'Vent réfracté' }, vers: { label: 'Vent obtenu' }, echange: { label: 'Échange', hint: 'Chacun des deux reçoit ce que le lieu donnait à l’autre' },
});

/** L'état magique d'un lieu, chaque axe absent quand rien ne le pose ; un phénomène n'y est présent qu'une fois. */
export const etatMagiqueSchema = nommerChamps(z.strictObject({
  saturationLevelId: idDe('palierDeSaturation', undefined, { nue: true }).optional(),
  dominantWinds: refs('domain').optional(),
  phenomena: listeCle(phenomeneDuLieuSchema, 'id').optional(),
  refraction: refractionDuLieuSchema.optional(),
}), {
  saturationLevelId: { label: 'palier de Saturation', texte: { regime: 'technique' } },
  dominantWinds: { label: 'Vents dominants', texte: { regime: 'technique' } },
  phenomena: { label: 'phénomènes arcaniques' },
  refraction: { label: 'prisme de pouvoir' },
});

/** La magie d'une région : son palier de Saturation à la première minute du calendrier de la campagne, ses Vents prépondérants, et les
 *  phénomènes qui font évoluer ce palier (`saturationDeLaRegion`, `engine/magicEnvironment.ts`). VDM 85 l.3-14 ; VDM 86 l.22 */
export const magieDeRegionSchema = nommerChamps(z.strictObject({
  saturationLevelId: idDe('palierDeSaturation', undefined, { nue: true }),
  dominantWinds: refs('domain').optional(),
  phenomena: refs('phenomeneArcanique', { min: 1 }).optional(),
}), {
  saturationLevelId: { label: 'palier de Saturation au départ', texte: { regime: 'technique' } },
  dominantWinds: { label: 'Vents dominants', texte: { regime: 'technique' } },
  phenomena: { label: 'phénomènes de la région', hint: 'Ils ne jouent que sur la Saturation ; ceux qui aident ou gênent un Sort se posent à la scène' },
});
