/**
 * L'ÉTAT MAGIQUE D'UN LIEU : son palier de Saturation, ses Vents prépondérants et ses phénomènes arcaniques, que
 * la scène déclare (`Scene.magie`) et que lit `engine/magicEnvironment.ts`. VDM 14 l.7-24 ; EER 084 l.7
 *
 * Structures du domaine (`structureDuDomaine`) : la scène seule les compose.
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
 *  dresse, pour le `radiusM` du phénomène ; `pose`, posé en jeu, il se passe de la règle optionnelle de son entrée ; `des` et
 *  `jusquA`, les minutes de jeu où il naît et où il cesse. VDM 14 l.223-229 */
const phenomeneDuLieuSchema = structureDuDomaine(ref('phenomeneArcanique', {
  dr: nommerNoeud(z.number().int().optional(), { nom: 'DR retenu' }),
  ventsDeMagie: nommerNoeud(refs('domain').optional(), { nom: 'Vents réfractés' }),
  case: nommerNoeud(ptSchema.optional(), { nom: 'Case' }),
  pose: nommerNoeud(z.literal(true).optional(), { nom: 'Posé en jeu' }),
  des: nommerNoeud(z.number().int().optional(), { nom: 'Naît à la minute' }),
  jusquA: nommerNoeud(z.number().int().optional(), { nom: 'Cesse à la minute' }),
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
