/** Le facteur d'une jauge (`jauges.json`, `src/engine/jauges.ts`). MDG 14 l.143 */
import { z } from 'zod';
import { conditionDuPorteurSchema } from './campagne';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { effetSigneSchema } from './valeurs/des';
import { sourceRefSchema } from './valeurs/source';

export const facteurDeJaugeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  effect: effetSigneSchema,
  groupe: z.string().min(1).optional(),
  /** SWC 03 l.418 ; HEPG 46 l.83 */
  aBord: structureDuDomaine(nommerChamps(z.strictObject({ quand: conditionDuPorteurSchema, min: z.number().int().min(1) }), {
    quand: { label: 'Condition de l’occupant' },
    min: { label: 'Effectif minimal' },
  }), { raison: 'les occupants comptés à bord : seul un facteur de jauge le demande', ticket: 7492 }).optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'Identifiant' },
  label: { label: 'Libellé' },
  effect: { label: 'Effet' },
  groupe: { label: 'Groupe non cumulatif', texte: { regime: 'technique' } },
  aBord: { label: 'Compté tant qu’il y a, à bord' },
  source: { label: 'Source' },
}), { raison: 'ce qui déplace une jauge : seul le catalogue des jauges (`jauges.json`) déclare des facteurs', ticket: 7488 });
