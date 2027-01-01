/** L'op `jauge` : une jauge varie, atteint un score ou se multiplie. */
import { z } from 'zod';
import { messageDeFormes } from '../formes';
import { marquerProduit } from '../interne/produits';
import { controleDuFacteurDeJauge, facteurDeLaJaugeSchema } from '../jauge';
import { nommerChamps, variante } from '../meta';
import { ref } from '../ref';
import { effetSigneSchema } from '../valeurs/des';
import { enumNomme } from '../valeurs/enums';
import { formuleNommee } from '../valeurs/formules';
import { nombreOuPecheSchema } from './valeursDOp';

const nomDOpJauge = { op: z.literal('jauge') };

/** La variation de l'op `jauge` : signée, ou `versZero`, contre le signe du score ; `moins` s'en retranche.
 *  MDG 50 l.55 ; MDG 53 l.26 */
const variationDeJaugeSchema = nommerChamps(z.strictObject({
  sign: z.union([...effetSigneSchema.shape.sign.options, enumNomme({ versZero: 'contre le signe du score' })]),
  dice: effetSigneSchema.shape.dice,
  moins: nombreOuPecheSchema.optional(),
}), { sign: { label: 'signe' }, dice: { label: 'dés' }, moins: { label: 'retranché' } });

/** L'op `jauge`, d'une jauge que tient `porteur`, de toute jauge sans lui. MDG 74 l.13-48 ; MDG 79 l.19-46 ; HEPG 09 l.143-150 */
export const opJaugeDe = <P extends 'personnage' | undefined = undefined>(porteur?: P) => z.union([
  variante('variation', marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), delta: z.union([variante('Dés signés', variationDeJaugeSchema), formuleNommee]) }), { op: { label: "opération"  }, jauge: { label: "jauge" }, delta: { label: "variation" } }), 'opJaugeDe', 'variation')),
  variante('score atteint', marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), score: z.number().int(), tenue: z.literal(true).optional() }), { op: { label: "opération"  }, jauge: { label: "jauge" }, score: { label: "score atteint" }, tenue: { label: "tenu le temps de la feuille" } }), 'opJaugeDe', 'score')),
  variante('facteur', marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), facteur: facteurDeLaJaugeSchema }).check(controleDuFacteurDeJauge), { op: { label: "opération"  }, jauge: { label: "jauge" }, facteur: { label: "facteur" , texte: { regime: "technique"} } }), 'opJaugeDe', 'facteur')),
], {
  error: (iss) => {
    const v = (iss.input ?? {}) as { delta?: unknown; facteur?: unknown; score?: unknown };
    return [v.delta, v.facteur, v.score].filter((x) => x !== undefined).length !== 1
      ? 'Jauge EXCLUSIVE : « delta » (variation tirée), « facteur » (facteur de la jauge) OU « score » (score atteint) — exactement un des trois.'
      : messageDeFormes(iss);
  },
});
