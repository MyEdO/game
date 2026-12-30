/**
 * L'ÉTAT MAGIQUE D'UN LIEU : son palier de Saturation, ses Vents prépondérants et ses phénomènes arcaniques, que
 * la scène déclare (`Scene.magie`), ou le site d'une Activité (`ActivityDef.sites`), et que lit `engine/magicEnvironment.ts`. VDM 14 l.7-24 ; EER 084 l.7
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { idDe, ref, refs } from './ref';
import { structureDuDomaine } from './interne/domaine';
import { ptSchema } from '../defs-scenes/communs';

/** Un phénomène présent au lieu : `dr`, le DR retenu dans la fourchette `[dr, drMax]` du phénomène, absent = sa borne
 *  basse ; `ventsDeMagie`, les Vents que le site réfracte, qui restreignent les seuls modificateurs `windRestricted` ; `case`, où il se
 *  dresse, pour le `radiusM` du phénomène ; `pose`, posé en jeu, il se passe de la règle optionnelle de son entrée ; `des` et
 *  `jusquA`, les minutes de jeu où il naît et où il cesse ; `remplace`, à venir, il ne naît que si l'un d'eux dure jusque-là (`lieuChange`). VDM 14 l.223-229 */
const phenomeneDuLieuSchema = ref('phenomeneArcanique', {
  dr: nommerNoeud(z.number().int().optional(), { nom: 'DR retenu' }),
  ventsDeMagie: nommerNoeud(refs('domain').optional(), { nom: 'Vents réfractés' }),
  case: nommerNoeud(ptSchema.optional(), { nom: 'Case' }),
  pose: nommerNoeud(z.literal(true).optional(), { nom: 'Posé en jeu' }),
  des: nommerNoeud(z.number().int().optional(), { nom: 'Naît à la minute' }),
  jusquA: nommerNoeud(z.number().int().optional(), { nom: 'Cesse à la minute' }),
  remplace: nommerNoeud(refs('phenomeneArcanique', { min: 1 }).optional(), { nom: 'Naît de' }),
});

/** Le prisme de pouvoir posé au lieu : le Vent `vers` y reçoit ce que le lieu donne à `de`, et `de` ce qu'il donnait à
 *  `vers` quand il les échange. VDM 03 l.775-787 */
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

/** Un site où une Activité s'accomplit, et son état magique. VDM 02 l.775 */
export const siteDActiviteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  etatMagique: etatMagiqueSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  etatMagique: { label: 'État magique' },
}), { raison: 'le site d’un Rituel accompli entre deux aventures : seule une Activité le compose', ticket: 6925 });
