/** Les déclarations des ops récursives d'un voyage en route, que compose `opsRecursives.ts` : la victoire sur la bande qui attend, le Test étendu
 *  en chemin, la porte à enfoncer, la bête à céder. DSLF 114 l.7-75 ; EDO 80 l.11-17 */
import { z } from 'zod';
import { marquerProduit } from '../interne/produits';
import { metaDesChamps, nommerChamps } from '../meta';
import { difficultySchema } from '../valeurs/difficulte';
import { cibleEtendueSchema } from '../valeurs/plages';
import { sizeCategorySchema } from '../valeurs/profil';
import { luSansStore, nommerCeQueTesteLeJet, stakeRefSchema } from './tests';
import { jetSchema, type LiensChampsDOps } from './valeursDOp';

/** Les ops d'un voyage en route, aux `liens` de la famille ; `subies`, la liste d'ops jouée à chaque héros visé. */
export const declarationsDOpsEnRoute = <O, V, P, F, D, FS, DA>(liens: Pick<LiensChampsDOps<O, V, P, F, D, FS, DA>, 'flowJoueEnScene'>, subies: () => z.ZodArray<z.ZodType<V>>) => ({
  /** Une fois battue la bande qui attend les voyageurs du porteur (`embuscadeDeRoute`), `flow` se joue à eux ; aussitôt quand
   *  aucune ne les attend. DSLF 114 l.7-75 */
  aLaVictoireEnRoute: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('aLaVictoireEnRoute'),
    flow: luSansStore(liens.flowJoueEnScene()),
  }), { op: { label: "opération" }, flow: { label: "à la victoire" } }), 'declarationsDOpsEnRoute', 'aLaVictoireEnRoute'),
  /** Le Test étendu en chemin que mène un des voyageurs du porteur, aidé, et qu'il peut abandonner. `reussite` se joue à
   *  l'atteinte du DR, sous le meneur ; une Maladresse lui joue `maladresse.ops`, et peut remettre le cumul à zéro. DSLF 114 l.33-75 */
  testEtenduEnRoute: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('testEtenduEnRoute'),
    ...jetSchema.shape,
    difficulty: difficultySchema,
    label: z.string(),
    ...cibleEtendueSchema.shape,
    stake: stakeRefSchema,
    reussite: liens.flowJoueEnScene(),
    maladresse: marquerProduit(nommerChamps(z.strictObject({ ops: subies(), remetAZero: z.literal(true).optional() }), { ops: { label: "ce que subit le jeteur" }, remetAZero: { label: "le cumul repart de zéro" } }), 'declarationsDOpsEnRoute', 'maladresse').optional(),
  }).superRefine(nommerCeQueTesteLeJet), { op: { label: "opération" }, ...metaDesChamps(jetSchema, { exigees: true }), characteristic: { label: 'Caractéristique', neuve: 'force' }, difficulty: { label: "Difficulté", neuve: 'intermediaire' }, label: { label: "libellé", texte: { regime: "designation" }, neuve: 'Test étendu' }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }), drCible: { label: 'DR à atteindre', neuve: 10 }, stake: { label: "enjeu", neuve: { key: { dataset: 'flux', kind: 'test-etendu' } } }, reussite: { label: "à la réussite" }, maladresse: { label: "à la Maladresse" } }), 'declarationsDOpsEnRoute', 'testEtenduEnRoute'),
  /** Les voyageurs du porteur enfoncent une porte (étape `enfoncerLaPorte`), à leur gré ; `reussite` se joue quand elle cède.
   *  EDO 80 l.11-17 ; DSLF 114 l.69-72 */
  enfoncerEnRoute: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('enfoncerEnRoute'),
    label: z.string(),
    doorBE: z.number().int().min(0),
    doorB: z.number().int().min(1),
    reussite: liens.flowJoueEnScene(),
  }), { op: { label: "opération" }, label: { label: "libellé", texte: { regime: "designation" }, neuve: 'Porte' }, doorBE: { label: "Bonus d’Endurance de la porte", neuve: 3 }, doorB: { label: "Blessures de la porte", neuve: 10 }, reussite: { label: "quand elle cède" } }), 'declarationsDOpsEnRoute', 'enfoncerEnRoute'),
  /** Les voyageurs du porteur cèdent, à leur choix, une bête de Taille `taille` ou plus qui les accompagne ; `sinon` se joue
   *  à eux quand ils n'en cèdent aucune, ou n'en ont pas. DSLF 114 l.29 */
  cederUneBete: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('cederUneBete'),
    taille: sizeCategorySchema,
    sinon: liens.flowJoueEnScene(),
  }), { op: { label: "opération" }, taille: { label: "Taille au moins", neuve: 'moyenne' }, sinon: { label: "sans bête cédée" } }), 'declarationsDOpsEnRoute', 'cederUneBete'),
});
