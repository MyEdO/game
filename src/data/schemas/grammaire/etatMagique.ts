/**
 * L'ÉTAT MAGIQUE D'UN LIEU : son palier de Saturation, ses Vents prépondérants et ses phénomènes arcaniques, que
 * la scène déclare (`Scene.magie`), ou le site d'une Activité (`ActivityDef.sites`), et que lit `engine/magicEnvironment.ts`, et celui d'une région (`Region.magie`). VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { nommerChamps, nommerNoeud } from './meta';
import { domainCircumstanceSchema } from './valeurs/circonstances';
import { listeSansCle } from './liste-sans-cle';
import { idDe, ref, refs} from './ref';
import { findArcanePhenomenonById } from '../catalogue/arcanePhenomena';
import { ptSchema } from '../defs-scenes/communs';
import { affinerAvecCatalogues, type LecturesDuRaffinement } from './raffinement';

/** Un phénomène présent au lieu : `dr`, le DR retenu dans la fourchette `[dr, drMax]` du phénomène, absent = sa borne
 *  basse ; `ventsDeMagie`, les Vents que le site réfracte, qui restreignent les seuls modificateurs `windRestricted` ; `case`, où il se
 *  dresse, pour le `radiusM` du phénomène ; `pose`, posé en jeu, il se passe de la règle optionnelle de son entrée ; `des` et
 *  `jusquA`, les minutes de jeu où il naît et où il cesse ; `remplace`, à venir, il ne naît que si l'un d'eux dure jusque-là (`lieuChange`). VDM 87 l.20-26 */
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
 *  `vers` quand il les échange. VDM 21 l.154-166 */
const refractionDuLieuSchema = nommerChamps(z.strictObject({
  de: ref('domain'),
  vers: ref('domain'),
  echange: z.literal(true).optional(),
}), {
  de: { label: 'Vent réfracté' }, vers: { label: 'Vent obtenu' }, echange: { label: 'Échange', hint: 'Chacun des deux reçoit ce que le lieu donnait à l’autre' },
});

/** Les circonstances des Vents que le lieu a en propre, outre celles du mois, du ciel, du milieu et de sa Taille (`circonstancesDuVent`, `noyau/`). VDM 22-27 */
const circonstancesDuLieuSchema = listeSansCle(z.array(domainCircumstanceSchema).min(1)).optional();
const META_DES_CIRCONSTANCES = { label: 'circonstances des Vents', hint: 'Charnier, tour, mine, sommet… que lisent les Vents de magie. Le mois, le temps, l’eau, la ville et les feux s’y ajoutent d’eux-mêmes' };

/** L'état magique d'un lieu, chaque axe absent quand rien ne le pose ; un phénomène n'y est présent qu'une fois. */
export const etatMagiqueSchema = nommerChamps(z.strictObject({
  saturationLevelId: idDe('palierDeSaturation', undefined, { nue: true }).optional(),
  dominantWinds: refs('domain').optional(),
  phenomena: listeCle(phenomeneDuLieuSchema, 'id').optional(),
  refraction: refractionDuLieuSchema.optional(),
  circonstances: circonstancesDuLieuSchema,
}), {
  saturationLevelId: { label: 'palier de Saturation', texte: { regime: 'technique' } },
  dominantWinds: { label: 'Vents dominants', texte: { regime: 'technique' } },
  phenomena: { label: 'phénomènes arcaniques' },
  refraction: { label: 'prisme de pouvoir' },
  circonstances: META_DES_CIRCONSTANCES,
});

/** Refuse une nature de corruption, au champ `champ`, qui n'est pas un phénomène de type « corruption ». VDM 85 l.31 */
export const jugerLaNature = <C extends string>(champ: C) => (lire: LecturesDuRaffinement) => {
  const cat = lire.catalogueLu('phenomeneArcanique');
  return (porteur: { readonly [K in C]?: { readonly id: string } }, ctx: z.RefinementCtx): void => {
    const nature = porteur[champ];
    if (nature && findArcanePhenomenonById(nature.id, cat())?.kind !== 'corruption') ctx.addIssue({ code: 'custom', path: [champ], message: 'la nature d’une corruption est un phénomène de type « corruption ».' });
  };
};

/** Un site où une Activité s'accomplit, et son état magique. VDM 13 l.11 */
export const siteDActiviteSchema = nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  etatMagique: etatMagiqueSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  etatMagique: { label: 'État magique' },
});

/** La magie d'une région : son palier de Saturation à la première minute du calendrier de la campagne, ses Vents prépondérants, les
 *  phénomènes qui font évoluer ce palier (`palierDuLieu`, `engine/magicEnvironment.ts`), et la nature qu'y prend la corruption. VDM 85 l.3-14, l.31 ; VDM 86 l.22 */
export const magieDeRegionSchema = nommerChamps(affinerAvecCatalogues(z.strictObject({
  saturationLevelId: idDe('palierDeSaturation', undefined, { nue: true }),
  dominantWinds: refs('domain').optional(),
  phenomena: refs('phenomeneArcanique', { min: 1 }).optional(),
  corruption: ref('phenomeneArcanique').optional(),
  circonstances: circonstancesDuLieuSchema,
}), jugerLaNature('corruption')), {
  saturationLevelId: { label: 'palier de Saturation au départ', texte: { regime: 'technique' } },
  dominantWinds: { label: 'Vents dominants', texte: { regime: 'technique' } },
  phenomena: { label: 'phénomènes de la région', hint: 'Ils ne jouent que sur la Saturation ; ceux qui aident ou gênent un Sort se posent à la scène' },
  corruption: { label: 'nature de sa corruption', hint: 'Chaotique ou nécromantique ; vide : celle du palier corrompu' },
  circonstances: META_DES_CIRCONSTANCES,
});
